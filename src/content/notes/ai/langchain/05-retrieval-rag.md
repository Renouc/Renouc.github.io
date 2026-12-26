---
title: "从一份文档到一次 RAG 问答"
summary: "把文档切成片段，交给检索器。再看一次回答里，什么时候检索、由谁决定、资料不够怎么办。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-17"
---

假设我们手上有一份 `langchain.txt`，想让模型根据里面的内容回答问题。文件比较大，每次只取和问题有关的几段。

这里有两个动作。先把问题交给检索器，拿到相关文档。再把文档和问题一起交给模型，让它在这些资料的范围内生成回答。前一步是 Retrieval，两步放在一起就是一个最小的 RAG 流程。

## 基本流程

```text
用户问题 → 检索相关文档 → 组装上下文 → 调用模型 → 返回答案
```

常见组件：

| 组件            | 作用                         |
| --------------- | ---------------------------- |
| Document loader | 把外部资料转成文档对象       |
| Text splitter   | 把长文档切成可检索片段       |
| Embedding model | 把文本转成向量               |
| Vector store    | 存储向量并做相似度检索       |
| Retriever       | 根据 query 返回相关文档      |

下面先把检索器单独跑一次。假如这一步取回来的就是无关内容，先别急着调 prompt。

## 从文档到 Retriever

在项目里建一个 `docs/langchain.txt`，先写一句“门店自提订单保留三天，超过三天未取会自动取消”。待会儿就用这句话验证检索结果。

这里在 Node.js 里运行。下面的示例会把文本发给配置的向量和对话模型，拿这句测试数据跑就够了。把凭证放在 `OPENAI_API_KEY`，对话模型名放在 `OPENAI_MODEL`。

```bash
npm install langchain @langchain/classic @langchain/openai @langchain/textsplitters zod
```

```ts
import { TextLoader } from '@langchain/classic/document_loaders/fs/text';
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai';
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

const question = '自提订单可以保留几天？';
const loader = new TextLoader('./docs/langchain.txt');
const rawDocs = await loader.load();

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 150,
});

const documents = await splitter.splitDocuments(rawDocs);

const vectorStore = new MemoryVectorStore(
  new OpenAIEmbeddings({
    model: 'text-embedding-3-small',
  }),
);

await vectorStore.addDocuments(documents);

const retriever = vectorStore.asRetriever({
  k: 4,
});
```

这里的 `retriever` 就是后面 2-Step RAG 示例里使用的检索器。`k: 4` 表示每次最多取回 4 个相关片段。

如果项目已经有搜索服务、数据库或内部知识库，也可以把查询逻辑包装成同样的检索接口。后面的 RAG 代码只关心一件事：`retriever.invoke(question)` 能返回和问题相关的文档。

## 2-Step RAG

先看看取回的文档里有没有“三天”这两个字，再把它交给模型。

```ts
const docs = await retriever.invoke(question);
console.log(docs.map((doc) => doc.pageContent));
const modelName = process.env.OPENAI_MODEL;
if (!modelName) throw new Error('请配置 OPENAI_MODEL');
const model = new ChatOpenAI({ model: modelName });

const context = docs
  .map((doc, index) => `[${index + 1}] ${doc.pageContent}`)
  .join('\n\n');

const response = await model.invoke([
  {
    role: 'system',
    content: '只根据给定资料回答。资料不够就说不知道。',
  },
  {
    role: 'user',
    content: `上下文：\n${context}\n\n问题：${question}`,
  },
]);
console.log(response.text);
```

这种方式适合 FAQ、文档问答、内部知识库等路径清晰的场景。它的优点是延迟和成本更可控，缺点是模型不能决定是否需要继续检索。

## Agentic RAG

Agentic RAG 是把检索能力暴露成 tool，让 agent 自己判断什么时候检索。

```ts
import { createAgent, tool } from 'langchain';
import * as z from 'zod';

const searchDocs = tool(
  async ({ query }) => {
    const docs = await retriever.invoke(query);

    return docs
      .map((doc, index) => `[${index + 1}] ${doc.pageContent}`)
      .join('\n\n');
  },
  {
    name: 'search_docs',
    description: 'Search internal documents for information relevant to the query.',
    schema: z.object({
      query: z.string(),
    }),
  },
);

const agent = createAgent({
  model,
  tools: [searchDocs],
  systemPrompt: '回答前如果缺少依据，先调用 search_docs 检索资料。',
});
```

这种方式适合问题不稳定、资料来源较多、需要多轮查询的场景。代价是执行路径更不确定，必须设置工具权限、调用次数和 tracing。

## Hybrid RAG

Hybrid RAG 介于固定流程和 agent 自主检索之间。它通常仍然有明确流程，但会加入查询改写、检索结果校验、答案校验等中间步骤。

典型流程：

```text
用户问题
→ 改写或扩展 query
→ 检索文档
→ 判断文档是否足够
→ 生成答案
→ 校验答案是否基于来源
```

它适合这些情况：

- 用户问题经常模糊，需要先改写 query
- 检索结果可能不足，需要二次检索
- 答案必须经过引用、事实或格式校验

最小示例：

```ts
async function hybridRag(question: string) {
  const rewritten = await model.invoke([
    {
      role: 'system',
      content: '把用户问题改写成适合检索的简洁 query。只返回 query。',
    },
    { role: 'user', content: question },
  ]);

  let docs = await retriever.invoke(rewritten.text);

  if (docs.length < 2) {
    docs = await retriever.invoke(question);
  }

  const context = docs
    .map((doc, index) => `[${index + 1}] ${doc.pageContent}`)
    .join('\n\n');

  const answer = await model.invoke([
    {
      role: 'system',
      content: '只根据给定上下文回答，并在必要时引用来源编号。',
    },
    {
      role: 'user',
      content: `上下文：\n${context}\n\n问题：${question}`,
    },
  ]);

  const check = await model.invoke([
    {
      role: 'system',
      content: '判断答案是否完全基于上下文。只返回 PASS 或 FAIL。',
    },
    {
      role: 'user',
      content: `上下文：\n${context}\n\n答案：${answer.text}`,
    },
  ]);

  if (check.text.trim() !== 'PASS') {
    return '当前资料不足，无法给出可靠答案。';
  }

  return answer.text;
}
```

这里的 `docs.length < 2` 只是为了演示重试。拿到四段无关文档也回答不了问题。实际判断得回到检索结果本身，看看有没有支持答案的内容。

这段代码的执行顺序是固定的。模型只参与 query 改写、答案生成和答案校验，不负责自主决定整个执行路径。

如果流程开始出现多次循环、分支和状态恢复，就应考虑用 LangGraph 表达，而不是继续堆普通函数。

## 选择方式

| 场景                         | 更适合             |
| ---------------------------- | ------------------ |
| 每次回答都必须基于知识库     | 2-Step RAG         |
| 是否检索取决于用户问题       | Agentic RAG        |
| 需要检索后校验、改写、再检索 | Hybrid RAG / Graph |

最后再把问题改成“自提订单可以代领吗？”原文只提到了保留时间。如果这次也能得到一个很肯定的答案，就得检查模型到底依据了哪句话。

## 参考

- [LangChain Retrieval](https://docs.langchain.com/oss/javascript/langchain/retrieval)
- [Document loaders](https://docs.langchain.com/oss/javascript/integrations/document_loaders)
- [Text splitters](https://docs.langchain.com/oss/javascript/integrations/splitters)
- [Vector stores](https://docs.langchain.com/oss/javascript/integrations/vectorstores)
