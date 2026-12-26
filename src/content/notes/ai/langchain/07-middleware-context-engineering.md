---
title: "用中间件控制传给模型的上下文"
summary: "普通用户能查订单，管理员多一个工具。同一段代码跑两次，看看传给模型的工具列表有什么变化。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-17"
---

继续用订单的例子。

查订单，普通用户和管理员都可以。预览取消订单的影响，这个操作只开放给管理员。两个入口用的又是同一个 Agent，怎么处理？

最容易想到的办法是，给普通用户多写一句提示词，“你只能查询订单”。不过，既然已经知道他用不上第二个工具，为什么还要把这个工具发给模型呢？

## 先准备两个工具

这里用固定数据，方便看日志。两个工具都只返回字符串。

```ts
import { createAgent, createMiddleware, tool } from 'langchain';
import { ChatOpenAI } from '@langchain/openai';
import { z } from 'zod';

const schema = z.object({ orderId: z.string().min(1) });
const getOrder = tool(
  ({ orderId }) => '订单 ' + orderId + ' 待发货',
  { name: 'get_order', description: '查询订单状态', schema }
);
const previewCancel = tool(
  ({ orderId }) => '取消订单 ' + orderId + ' 后会释放库存',
  { name: 'preview_cancel', description: '预览取消订单的影响', schema }
);
```

## 在调用模型前看一眼 tools

`createAgent` 的时候还不知道是谁在用。等到 `invoke` 的时候，服务端已经能从登录态里拿到用户角色了。把它放到这一次调用的 `context` 里。

```ts
const contextSchema = z.object({
  userRole: z.enum(['admin', 'viewer']),
});

const orderTools = createMiddleware({
  name: 'OrderTools',
  contextSchema,
  wrapModelCall(request, handler) {
    const { userRole } = contextSchema.parse(request.runtime.context);
    const tools = userRole === 'admin'
      ? request.tools
      : request.tools.filter((t) => t.name === 'get_order');

    console.log(userRole, tools.map((t) => t.name));
    return handler({ ...request, tools });
  },
});
```

`wrapModelCall` 包在每一次模型调用的外面。把挑好的工具交给 `handler`，原来的工具列表还在，下一次请求可以重新选。

## 换两个角色试试

沿用前面几篇的 `OPENAI_MODEL` 和 `OPENAI_API_KEY`，选择支持工具调用的模型。

```ts
const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请配置 OPENAI_MODEL');
const model = new ChatOpenAI({ model: id });
const agent = createAgent({
  model,
  tools: [getOrder, previewCancel],
  contextSchema,
  middleware: [orderTools],
});

for (const userRole of ['viewer', 'admin'] as const) {
  await agent.invoke(
    { messages: [{ role: 'user', content: '取消订单 1001 会怎样？' }] },
    { context: { userRole } }
  );
}
```

看控制台。`viewer` 那几行应该只有 `get_order`。到 `admin` 时就多了一个 `preview_cancel`。

如果你看到两行一模一样的 `admin`，工具就执行了两次吗？

在 `previewCancel` 里也打个日志就清楚了。模型先提出调用，工具跑一次，Agent 再把结果交回模型。前后两次模型调用都会经过 `wrapModelCall`。

还有个容易漏的地方。就算这里只给了 `get_order`，用户也可能填别人的订单号。订单归谁、能不能查，仍然要在真正读数据时校验。

## 参考

- [Middleware](https://docs.langchain.com/oss/javascript/langchain/middleware/overview)
- [Context engineering](https://docs.langchain.com/oss/javascript/langchain/context-engineering)
