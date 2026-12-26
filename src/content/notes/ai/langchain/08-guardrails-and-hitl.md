---
title: "工具执行前，怎样停下来等人确认？"
summary: "用一个数组模拟发件箱。先看暂停时拿到了什么，再分别试试取消和批准，检查工具究竟在哪一步执行。"
category: "AI 应用"
topic: "LangChain"
date: "2026-05-17"
---

“帮我写封邮件，告诉他周五的会改到三点。”

写完先给我看一眼。这时如果模型已经调用了发邮件的接口，再回头问一句“是否确认发送”，还有什么用？

想看清楚暂停发生在哪儿，可以先把发邮件改成往数组里放一条数据。什么时候数组的长度从 0 变成 1，什么时候才算执行了这个工具。

## 先造一个发件箱

示例只允许一个测试地址。换成真实业务时，允许给谁发、能不能用这个账号发，要根据当前登录用户在服务端校验。

```ts
import { createAgent, humanInTheLoopMiddleware, tool } from 'langchain';
import { Command, MemorySaver } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { z } from 'zod';

const outbox: { to: string; body: string }[] = [];
const sendEmail = tool(
  ({ to, body }) => {
    outbox.push({ to, body });
    return '已放入测试发件箱';
  },
  {
    name: 'send_email',
    description: '把邮件放进测试发件箱',
    schema: z.object({
      to: z.literal('demo@example.com'),
      body: z.string().min(1),
    }),
  }
);
```

## 停在调用之前

跟前面一样，在服务端设置好 `OPENAI_MODEL` 和 `OPENAI_API_KEY`。这里用支持工具调用的模型。

```ts
const id = process.env.OPENAI_MODEL;
if (!id) throw new Error('请配置 OPENAI_MODEL');
const model = new ChatOpenAI({ model: id });
const agent = createAgent({
  model,
  tools: [sendEmail],
  checkpointer: new MemorySaver(),
  middleware: [
    humanInTheLoopMiddleware({
      interruptOn: {
        send_email: { allowedDecisions: ['approve', 'reject'] },
      },
    }),
  ],
});

const config = { configurable: { thread_id: 'mail-1' } };
const pending = await agent.invoke(
  {
    messages: [{
      role: 'user',
      content: '请调用一次 send_email，告诉 demo@example.com 周五的会改到下午三点。',
    }],
  },
  config
);

const interrupt = pending.__interrupt__?.[0];
console.log(interrupt?.value, outbox.length);
```

如果模型发起了工具调用，打开 `interrupt.value` 里的 `actionRequests`，就能看到工具名、收件人和正文。再看后面那个数字，还是 0。

页面上的确认框就用这份参数。拿模型在聊天里复述的一段话去展示，用户确认的内容可能和工具实际收到的对不上。

## 继续执行，或者取消

这次只处理一封邮件。收到用户的选择之后，用原来的 `thread_id` 恢复。

```ts
async function review(approved: boolean) {
  if (!interrupt) throw new Error('没有待确认的操作');

  const decision = approved
    ? { type: 'approve' as const }
    : { type: 'reject' as const, message: '用户取消了发送，请结束。' };

  return agent.invoke(
    new Command({ resume: { decisions: [decision] } }),
    config
  );
}
```

最后加上 `await review(false)`，再打印一次 `outbox`，数组还是空的。重新运行整个例子，这次改成 `await review(true)`，数组里就能看到那封邮件。两次实验分别从头跑，同一条待办只处理一次。

如果一开始就没有 `interrupt`，先看模型有没有提出调用工具。一次要确认多项操作时，也要按 `actionRequests` 的顺序为每一项给出决定。恢复后还可能遇到新的暂停。

上面用的 `MemorySaver` 存在内存里。真要把审核链接发给另一个人，等他第二天再点，得把检查点持久化，同时校验审核人和这条待办的关系。

## 参考

- [Guardrails](https://docs.langchain.com/oss/javascript/langchain/guardrails)
- [Human-in-the-loop](https://docs.langchain.com/oss/javascript/langchain/human-in-the-loop)
