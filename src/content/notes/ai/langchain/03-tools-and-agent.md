---
title: "模型选了工具，谁来执行？"
summary: "模型返回工具名和参数，应用负责执行。把结果传回模型，才有了下一轮判断的依据。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-05"
---

模型回复了一句“正在为你查询订单”，后台就真的收到查询请求了吗？

不一定。最简单的验证方式，在查询函数的第一行打个断点。

## 先不接模型

拿一条测试数据模拟当前用户能看到的订单。工具只接收订单号，用户身份由服务端提供，示例里直接用已经筛选过的 `Map`。

```ts
import { tool } from 'langchain';
import { z } from 'zod';

const orders = new Map([['1001', '已发货']]);

const getOrder = tool(
  ({ orderId }) => {
    console.log('执行查询', orderId);
    return orders.get(orderId) ?? '没找到这笔订单';
  },
  {
    name: 'get_order',
    description: '用订单号查询当前用户的发货状态。',
    schema: z.object({ orderId: z.string().min(1) }),
  }
);

console.log(await getOrder.invoke({ orderId: '1001' }));
```

控制台先打印“执行查询 1001”，再打印“已发货”。换成 `1002`，返回“没找到这笔订单”。到这里，没用到模型，也不用配 API Key。

## 模型调用和工具执行隔了几步

下面接入支持工具调用的模型。和[上篇](/ai/langchain/02-model-message-prompt/)一样，服务端配置 `OPENAI_API_KEY` 和 `OPENAI_MODEL`。

```ts
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, type BaseMessage } from '@langchain/core/messages';

const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请配置 OPENAI_MODEL');

const model = new ChatOpenAI({ model: id });
const withTools = model.bindTools([getOrder]);
const messages: BaseMessage[] = [new HumanMessage('帮我查一下订单 1001 发货了没')];

const reply = await withTools.invoke(messages);
console.log(reply.tool_calls);
```

先只执行到这里。模型如果选择了 `get_order`，可以在 `tool_calls` 里看到工具名和 `{ orderId: '1001' }`。看看刚才那个断点，没进来。

`bindTools` 让模型知道有哪些工具可以用。要真正查到数据，还得执行这段代码。

```ts
messages.push(reply);
for (const call of reply.tool_calls ?? []) {
  if (call.name !== getOrder.name || !call.id) {
    throw new Error('工具或调用标识无效');
  }
  const result = await getOrder.invoke({ ...call, type: 'tool_call' });
  messages.push(result);
}

if (reply.tool_calls?.length) {
  const answer = await model.invoke(messages);
  console.log(answer.text);
} else {
  console.log(reply.text);
}
```

这里传给 `invoke` 的是完整的调用信息。返回的工具消息带着调用标识，模型能把它和上一步的请求对上。一次查两个订单时，光看工具名就分不出来了。

这段代码只处理一轮工具调用，最后用没绑定工具的 `model` 整理结果。

## 换成 Agent

假设用户接着又问“已经发货的那几笔，分别到哪了？”这次可能要先查订单列表，再根据结果决定查哪些物流单。

如果每次都要手写上面的循环，就可以交给 `createAgent`。

```ts
import { createAgent } from 'langchain';

const agent = createAgent({ model, tools: [getOrder] });
const result = await agent.invoke({
  messages: [{ role: 'user', content: '查询订单 1001 的发货状态。' }],
});

console.log(result.messages.at(-1)?.text);
```

例子里只注册了查发货状态的工具，查不到物流轨迹。想支持物流，还要单独接查询接口。

回到开头的断点。如果工具没执行，先看模型有没有返回调用请求，再看应用有没有处理它。如果进了断点但结果不对，直接拿同样的参数单独调工具。这样排查起来会简单很多。

查订单是读操作。换成取消订单、退款这些会改数据的工具，还要考虑重复执行和[人工确认](/ai/langchain/08-guardrails-and-hitl/)。

## 参考

- [Tools](https://docs.langchain.com/oss/javascript/langchain/tools)
- [Agents](https://docs.langchain.com/oss/javascript/langchain/agents)
- [Runtime](https://docs.langchain.com/oss/javascript/langchain/runtime)
