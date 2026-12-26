---
title: "换一个会话，Agent 还记得什么？"
summary: "同一个 thread 里保留执行状态，跨会话再读取用户偏好。两类信息怎么存，什么时候放回上下文？"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-17"
---

在一个聊天窗口里说“示例都用 TypeScript”。接着问“再举一个”，它知道要举什么例子。刷新页面以后呢？点“新建会话”呢？

先把这两个操作分开看。

## 刷新页面，还是原来的对话

开一个最简单的 Agent，给它传一个 `checkpointer`。和前面的例子一样，用 `OPENAI_MODEL` 指定模型，`OPENAI_API_KEY` 放在服务端。

```ts
import { createAgent } from 'langchain';
import { InMemoryStore, MemorySaver } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';

const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请指定模型');

const agent = createAgent({
  model: new ChatOpenAI({ model: id }),
  tools: [],
  checkpointer: new MemorySaver(),
});

const thread = { configurable: { thread_id: 'demo-1' } };

await agent.invoke(
  { messages: [{ role: 'user', content: '用 TypeScript 举个泛型的例子。' }] },
  thread
);

const result = await agent.invoke(
  { messages: [{ role: 'user', content: '换成数组再举一个。' }] },
  thread
);

console.log(result.messages.map((m) => m.text));
```

第二次调用只传了一条新的用户消息。打印时却能看到上次的问题和回答。把第二次的 `thread_id` 改成 `demo-2` 试试，消息列表里就没有前面的内容了。

所以，刷新后还能不能接上，要看能否找到原来的会话状态。这里用的 `MemorySaver` 把状态放在服务进程里。浏览器刷新，服务还在。服务重启，这份数据就丢了。

## 新建会话，还想沿用 TypeScript

新话题是“怎么处理一个接口超时”。之前讲泛型的几段聊天记录用不上了，只想保留代码示例的语言。

```ts
const store = new InMemoryStore();
const userId = 'demo-user';
const scope = ['preferences', userId];

await store.put(scope, 'example', { language: 'TypeScript' });
const preference = await store.get(scope, 'example');

console.log(preference?.value.language);
```

这次读取用的是用户和偏好名称，跟 `thread_id` 没关系。实际项目里，用户身份从登录会话中获取。

光把偏好存下来，模型就能读到吗？不能。还得在准备本轮输入的时候把它带进去。

```ts
const language = preference?.value.language;
const prompt = language === 'TypeScript'
  ? '需要写代码时，请用 TypeScript 举例。'
  : '按用户问题选择示例语言。';

const next = await agent.invoke(
  { messages: [
    { role: 'system', content: prompt },
    { role: 'user', content: '接口请求超时怎么处理？' },
  ] },
  { configurable: { thread_id: 'demo-2' } }
);

console.log(next.messages.at(-1)?.text);
```

`InMemoryStore` 同样是内存实现。想跨服务重启保留偏好，就要把数据写到持久化存储里。

## 什么时候把记录放回去

同一次对话，优先恢复当前会话需要的状态。要写代码了，再取示例语言。用户只问订单有没有发货，就不用特地告诉模型“他习惯写 TypeScript”。

如果每个入口都得先做这一遍判断，可以放到[模型调用前的中间件](/ai/langchain/07-middleware-context-engineering/)里。

## 参考

- [Short-term memory](https://docs.langchain.com/oss/javascript/langchain/short-term-memory)
- [Long-term memory](https://docs.langchain.com/oss/javascript/langchain/long-term-memory)
