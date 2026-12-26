---
title: "流式输出里，哪些内容该展示给用户？"
summary: "模型在生成文字，工具在执行任务。聊天窗口里的回答和进度提示，各自应该订阅哪一条流？"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-05"
---

聊天窗口先显示了一句“正在查询订单”，接着又冒出来半截 `{"orderId":"10`。

模型生成的参数也是分段返回的。如果把收到的东西一股脑拼在聊天气泡里，用户就能看到这些本来要交给工具的内容。

## 只需要显示一段话

先看最简单的情况。在 Node.js 里用 `@langchain/openai`，配置好 `OPENAI_API_KEY` 和 `OPENAI_MODEL`。

```ts
import { ChatOpenAI } from '@langchain/openai';

const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请配置 OPENAI_MODEL');

const model = new ChatOpenAI({ model: id });
const stream = await model.stream('用一句话解释什么是物流单号。');

for await (const chunk of stream) {
  if (chunk.text) process.stdout.write(chunk.text);
}
```

这里用 `write`，每次收到一小段就追加到末尾。换成 `console.log`，每一段都会换行，看起来就很奇怪。

## “正在查询”这几个字应该谁发

如果模型刚说完“正在查询”，参数校验就失败了，查询函数根本没执行。想知道什么时候真的开始查，直接在工具里发一条进度消息就可以了。

```ts
import { createAgent, tool } from 'langchain';
import { isAIMessage } from '@langchain/core/messages';
import type { LangGraphRunnableConfig } from '@langchain/langgraph';
import { z } from 'zod';

const getOrder = tool(
  async ({ orderId }, config: LangGraphRunnableConfig) => {
    config.writer?.({ step: 'querying' });
    const state = await Promise.resolve(orderId === '1001' ? '已发货' : '未找到');
    config.writer?.({ step: 'finished' });
    return state;
  },
  {
    name: 'get_order',
    description: '按订单号查询发货状态。',
    schema: z.object({ orderId: z.string().min(1) }),
  }
);

const agent = createAgent({ model, tools: [getOrder] });
```

这里的 `Promise.resolve` 只是代替一次接口请求。`writer` 发出的进度给页面用，`return` 的结果交回模型。

## 同一次请求，分开处理

| streamMode | 能拿到什么 | 这个例子里怎么用 |
| --- | --- | --- |
| `messages` | 消息片段和来源信息 | 取文字，追加到回答里 |
| `custom` | 工具主动发出的事件 | 更新查询进度 |
| `updates` | 每一步结束后的状态更新 | 调试时看执行到了哪一步 |

可以把几个模式一起传进去。这样，只需要跑一次 Agent。

```ts
const events = await agent.stream(
  { messages: [{ role: 'user', content: '查一下订单 1001 发货了没。' }] },
  { streamMode: ['messages', 'custom', 'updates'] }
);

for await (const [mode, data] of events) {
  if (mode === 'custom') {
    console.error('进度', data);
  }
  if (mode === 'updates') {
    console.error('步骤', Object.keys(data));
  }
  if (mode === 'messages') {
    const [message] = data;
    if (!isAIMessage(message) || message.tool_calls?.length) continue;
    for (const part of message.contentBlocks) {
      if (part.type === 'text') process.stdout.write(part.text);
    }
  }
}
```

把上面的代码放到同一个文件里运行，标准输出是文字，错误输出里可以看进度和步骤。模型没选工具时，`custom` 里也就没有查询进度。

工具执行的结果里也可能有文字，先用 `isAIMessage` 筛掉这些消息，再跳过带工具调用的片段。

这里只接了一个模型节点。项目里如果还有分类、改写问题等步骤，可以用 `const [message, metadata] = data` 打印 `metadata.langgraph_node`，按实际节点筛选。有些模型在调用工具之前也会说一句话。只想显示最后的回答，就把各轮文字分别暂存，等确认这一轮没有工具调用再展示。

## 收到最后一段文字，算完成了吗

假设现在已经收到了“订单 1001 已”，这时网络断开了。之前显示的几个字可以留着，但这一条得标成“回复中断”。如果直接把 loading 关掉，用户就分不清是回答结束了还是没传完。

前面讲的是服务里怎么消费 Agent 的事件。还有一段路要走，服务得把这些事件送到浏览器。我在[用 SSE 把模型回复一段段送到浏览器](/backend/node/sse-stream/)里单独写了这一段。

## 参考

- [LangChain Streaming](https://docs.langchain.com/oss/javascript/langchain/streaming)
- [LangGraph Streaming](https://docs.langchain.com/oss/javascript/langgraph/streaming)
