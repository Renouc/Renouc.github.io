---
title: "一次模型调用，实际传了什么？"
summary: "同一个问题，带不带上次对话，回答可能完全不同。拆开看 model、message 和 prompt 分别负责哪一部分。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-05"
---

在聊天框里问一句“我的订单发货了吗？”，客服回复“麻烦提供下订单号”。接着输入“1001”，它反过来问，“你想了解 1001 的什么信息？”

先把第二次请求发出去的内容打印出来看看。

```ts
const input = [{ role: 'user', content: '1001' }];
```

页面上有三条消息，接口只收到最后一条。换个模型，前面那两句话还是没传过去。

## 给同一次调用补上历史消息

这里用 Node.js 和 `@langchain/openai` 举例。把模型名放到 `OPENAI_MODEL`，凭证通过 `OPENAI_API_KEY` 传给 SDK。

```ts
import { ChatOpenAI } from '@langchain/openai';

const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请配置 OPENAI_MODEL');

const model = new ChatOpenAI({ model: id, maxRetries: 2 });
const messages = [
  { role: 'system', content: '提取用户意图和订单号。' },
  { role: 'user', content: '我的订单发货了吗？' },
  { role: 'assistant', content: '麻烦提供下订单号。' },
  { role: 'user', content: '1001' },
];

const reply = await model.invoke(messages);
console.log(reply.text);
```

这里的 `model` 决定调用谁。数组里的每个对象是一条 message，`role` 表示这句话是谁说的，`content` 里放具体内容。

`system` 放这次的任务要求，`user` 放用户输入，`assistant` 放之前的回复。后面接入工具，还会多一种 `tool` 消息，里面是工具的执行结果。

把这些内容按顺序组织起来，也就得到了这次调用的 prompt。

## 每次都要手写 messages 吗

如果只有最后一句在变，可以把这一句留成变量。

```ts
import { ChatPromptTemplate } from '@langchain/core/prompts';

const prompt = ChatPromptTemplate.fromMessages([
  ['system', '提取用户意图和订单号。'],
  ['human', '我的订单发货了吗？'],
  ['ai', '麻烦提供下订单号。'],
  ['human', '{answer}'],
]);

const formatted = await prompt.formatMessages({ answer: '1001' });
console.log(formatted);
```

这一段只做了一件事，把 `answer` 填到最后一条消息里。`formatMessages` 本身不会调用模型。改一下 `answer`，看看打印出来的 `formatted` 里哪一条变了。

例子里写死了两条历史消息，实际项目里从当前会话读取。输入有长度限制，历史记录太多时，要留出本轮问题和回答的空间。碰到工具调用，还要把调用和对应的结果一起保留。简单截取最后几条，有可能只留下一条来历不明的工具结果。

## 拿到回答以后怎么用

直接展示给用户，读 `reply.text` 就行。如果后面要根据意图调接口，我更希望拿到一个对象。

```ts
import { z } from 'zod';

const schema = z.object({
  intent: z.enum(['delivery', 'refund', 'unknown']),
  orderId: z.string().nullable(),
});

const classify = model.withStructuredOutput(schema);
const result = await classify.invoke(formatted);

if (result.intent === 'delivery' && result.orderId) {
  console.log('待查询的订单', result.orderId);
}
```

这里用支持结构化输出的模型。订单号用字符串，避免把 `0012` 变成 `12`。如果用户没提供订单号，就允许返回 `null`。

这一步只拿到了查询条件。用户到底有没有这笔订单、订单现在是否发货，都还得去查。

如果意图判断错了，可以分别打印 `formatted` 和 `result`。前者是传给 `classify` 的消息，后者是解析出来的结果。先确认输入，再去调提示词，能少绕一点路。

## 参考

- [Models](https://docs.langchain.com/oss/javascript/langchain/models)
- [ChatOpenAI](https://docs.langchain.com/oss/javascript/integrations/chat/openai)
- [Messages](https://docs.langchain.com/oss/javascript/langchain/messages)
- [Structured Output](https://docs.langchain.com/oss/javascript/langchain/structured-output)
- [Streaming](https://docs.langchain.com/oss/javascript/langchain/streaming)
