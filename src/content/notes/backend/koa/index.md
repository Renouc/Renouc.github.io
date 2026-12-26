---
title: "Koa 中间件为什么要 await next()？"
summary: "在每个中间件里各打印两行日志。顺着输出顺序看请求怎么往里走，响应又怎么一层层回来。"
category: "服务端"
topic: "Koa"
date: "2026-05-05"
---

如果一个请求依次经过三个中间件，哪一个最先执行完？

先把输出结果遮住，自己走一遍。

```js
// app.mjs
import Koa from 'koa';

const app = new Koa();
app.use(async (ctx, next) => {
  console.log(1);
  await next();
  console.log(6, ctx.status);
});

app.use(async (ctx, next) => {
  console.log(2);
  await next();
  console.log(5);
});

app.use(async (ctx) => {
  console.log(3);
  await new Promise(resolve => setTimeout(resolve, 50));
  ctx.body = 'ok';
  console.log(4);
});

app.listen(3000);
```

安装 `koa`，运行 `node app.mjs`。用 `curl http://localhost:3000` 发一次请求，避免浏览器顺手再请求一次图标。

```text
1
2
3
4
5
6 200
```

## next 返回了什么

第一个中间件调用 `next()`，进入第二个中间件。第二个继续往下走。最后一个给 `ctx.body` 赋值，执行结束，前面两个 `await` 才依次恢复。

如果想看接口一共花了多长时间，可以把计时放在最外层。

```js
app.use(async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.log(ctx.path, performance.now() - start);
  }
});
```

要把这段注册在其他中间件之前。它统计的是下游中间件执行的时间，客户端接收完响应还需要多久，单靠这里看不出来。

## 去掉 await 试试

把第二个中间件里的 `await next()` 改成 `next()`。第三个刚运行到定时器就暂停了，第二个已经开始打印 `5`，第一个也接着往下走。

这时 `ctx.body` 还没赋值，Koa 可能已经按默认的 404 把响应发出去了。过一会儿能看到控制台打印 `4`，浏览器却拿不到 `ok`。

如果后面没有别的逻辑，只想把执行结果传回上一层，写成 `return next()` 就可以。
