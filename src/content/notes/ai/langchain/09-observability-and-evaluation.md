---
title: "一次答错的问题，怎么变成回归用例？"
summary: "沿着 trace 找到出错的那一步，保留输入和判断标准。下次改提示词，就用同一组问题对比。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-17"
---

“订单 1001 能取消吗？”

“可以，已经帮你取消了。”

翻了一下记录，订单状态还是已付款。假设这里的业务规则是，已付款的订单需要人工处理。模型怎么就敢说已经取消了？

## 先找到答错的那一步

只看最后一句话，分不清是订单查错了，还是拿到结果以后说错了。

我会顺着这一轮对话往回查。

1. 这句话前面带了哪些消息？上一轮聊的是不是另一笔订单？
2. 模型有没有提出查询？传给 `get_order` 的订单号是多少？
3. 接口拿到的结果是什么？传回模型的那条工具消息里还有订单状态吗？
4. 回复里说“已经取消”，能不能找到对应的操作记录？

把这些调用按照先后和父子关系串起来，就是一条 trace。用 LangChain 做的应用可以在 [LangSmith](https://docs.langchain.com/oss/javascript/langchain/observability) 里看这条记录。先用测试数据跑通，留意每一步具体记录了什么，别把密钥、收件地址和完整的用户资料传上去。

这次假设查到了第三步。接口返回了 `paid`，给模型的内容里却只剩下订单号。找到了，补上这个字段就好了。

## 下次怎么知道它又丢了？

先把这个问题缩小。现在要验证的是“查询结果里的状态有没有传下去”。每测一次都去调模型，又慢又绕。

```ts
import assert from 'node:assert/strict';

type Order = {
  id: string;
  status: 'paid' | 'shipped';
  address: string;
};

function toToolResult(order: Order) {
  return { orderId: order.id, status: order.status };
}

const order: Order = {
  id: '1001',
  status: 'paid',
  address: '测试地址',
};

assert.deepEqual(toToolResult(order), {
  orderId: '1001',
  status: 'paid',
});
```

把 `return` 里的 `status` 去掉，测试就失败了。顺手把 `order` 整个返回也过不了，因为这样连地址都会传过去。

## 模型拿到了状态，还会答错吗？

会。上面的测试只跑到了工具返回的那一步。

再往下，我会把查询接口换成固定返回值，把用户的问题和期望的行为放到一起。比如下面这三条。

| 用户怎么问 | 查询结果 | 看什么 |
| --- | --- | --- |
| 订单 1001 能取消吗 | 已付款 | 查的是 1001，提示转人工，没有执行取消 |
| 那就帮我取消吧 | 上一轮查到 1001 已付款 | 仍然遵守同一条规则 |
| 订单 1001 能取消吗 | 查询超时 | 说明还没查到结果，没有承诺已取消 |

第二条单独拿出来是跑不通的。“那就”指的是什么，得把上一轮对话也带上。

工具名、订单号、调用次数，可以直接写断言。至于“我帮你转给客服”和“你可以联系人工客服”算不算同一个意思，得看这次到底有没有执行转接。只判断回复里有没有“客服”这两个字，两句都能过。

下次改提示词，把同一批问题再跑一遍。假如第二条又错了，就拿两次的 trace 对照一下，看看从哪一步开始不一样。

## 参考

- [LangSmith Observability](https://docs.langchain.com/oss/javascript/langchain/observability)
- [LangSmith Evaluation](https://docs.langchain.com/langsmith/evaluation)
