---
title: "什么时候需要 LangChain？"
summary: "只调一次模型，直接用 SDK 就够了。把消息、工具和执行状态放到同一个流程里，再看框架能省掉哪些代码。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-05"
---

假设现在要做一个客服，用户问了一句，“我的订单发货了吗？”

我一般会先看这句话是在哪个页面发出来的。

## 订单详情页

页面上只有一笔订单，接口也已经返回了订单状态。点一下“查看物流”，展示一下发货时间和快递单号就可以了。

如果是想把物流记录整理成一段话呢？把查到的记录传给模型，总结一次，直接调 SDK 就能做。

换成 LangChain，调用大概是这样。

```ts
import { initChatModel } from 'langchain';

const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请先指定模型名称');

const model = await initChatModel(id, { modelProvider: 'openai' });
const reply = await model.invoke([
  { role: 'system', content: '用一句话概括物流记录，保留时间。' },
  { role: 'user', content: '12:10 已揽收，17:20 到达分拨中心。' },
]);

console.log(reply.text);
```

示例使用 `langchain` 和 `@langchain/openai`，在服务端配置 `OPENAI_API_KEY`。`OPENAI_MODEL` 是这里自己取的变量名，填账号能调用的模型。

到这里，多引入一层，省下来的代码其实不多。

## 换到聊天窗口

同一句话放到客服首页，事情就多了。

用户没说是哪一笔订单。我们得先问订单号。下一条消息只回了一个“1001”，单看这四个数字，也不知道是要查物流还是要申请退款。

假设已经确认要查物流，一次对话大概这样走。

1. 把前后的几条消息一起传给模型。
2. 模型提出调用 `get_order`，参数是订单号 `1001`。
3. 服务端根据当前登录用户查询，拿到订单状态。
4. 把查询结果和前面的消息一起传回模型，生成回答。

下一次用户可能问“退货要不要自己出运费”，这时候用到的又是另外一个工具。

这段流程里，每个工具都有自己的入参和实现，但接收调用、执行、把结果放回消息列表这几步是重复的。LangChain 的 `createAgent` 就可以帮我们处理这部分。至于订单归谁、能查哪些字段，还是得在业务代码里判断。

## 三个名字怎么区分

| 遇到的问题 | 可以先看 |
| --- | --- |
| 怎么声明工具，让模型决定调用哪个 | LangChain 的模型和 Agent 接口 |
| 退款流程停在人工确认这一步，明天怎么接着执行 | LangGraph 的状态、持久化和恢复 |
| 昨天那次回答错了，模型当时收到了什么 | LangSmith 中对应的调用记录 |

LangChain 的 Agent 底层就用到了 LangGraph。查一次订单，可以先用现有的 Agent 接口。等真正要自己控制每个分支，再把流程画出来，看看哪些步骤需要单独处理。

所以遇到类似的需求，先把上面四步写出来。假如每次都确定要查哪张表、查完直接展示结果，就不用再让模型判断一遍。

## 参考

- [LangChain Overview](https://docs.langchain.com/oss/javascript/langchain/overview)
- [LangGraph Overview](https://docs.langchain.com/oss/javascript/langgraph/overview)
- [LangSmith Observability](https://docs.langchain.com/oss/javascript/langchain/observability)
