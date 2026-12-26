---
title: "页面出了问题，前端能收集到什么？"
summary: "一次页面访问里，脚本报错、资源加载失败和接口异常走的是几条不同的路径。"
category: "前端开发"
topic: "浏览器"
date: "2026-05-05"
---

“点了发送，一直没反应。”

问题出在前端还是接口？打开控制台，没看到红色报错。再看 Network，`/chat` 返回了 200。

这样就能说明接口正常吗？做前端监控的时候，我更想知道，用户点了发送以后，消息究竟卡在哪一步。

## 先分清楚卡在哪

还拿[流式对话](/backend/node/sse-stream/)举例。一次发送，至少能找到下面几个时间点。

| 事件 | 什么时候记 |
| --- | --- |
| `submit` | 输入框确认提交 |
| `headers` | 收到响应头 |
| `firstText` | 解析到第一段非空正文 |
| `done` | 收到约定的结束消息 |

`fetch` 返回了 Response，只说明浏览器已经收到了响应头。这时候正文可能一个字都没回来。即使返回 404 或者 500，`fetch` 也能正常返回 Response，要自己判断 `res.ok`。

把下面这段函数放在浏览器里试一下。

```js
function startTrace() {
  const start = performance.now();
  const id = crypto.randomUUID();

  return (step, status) => {
    console.log({
      id,
      step,
      status,
      elapsed: Math.round(performance.now() - start),
    });
  };
}
```

每次提交创建一次 `trace`。这样，同一页里连续发了两个问题，也能区分这条记录属于哪次请求。

```js
async function send(onText, signal) {
  const trace = startTrace();
  trace('submit');
  let first = true;

  try {
    await chat((text) => {
      if (first && text.length) {
        trace('firstText');
        first = false;
      }
      onText(text);
    }, signal, trace);
    trace('done');
  } catch (error) {
    trace(signal?.aborted ? 'cancelled' : 'failed');
    throw error;
  }
}
```

这里的 `chat` 沿用上篇的实现，参数里加上第三个参数 `trace`，在 `await fetch(...)` 后面紧接着补一句 `trace('headers', res.status)`。调用 `send` 的地方还得捕获错误，给页面一个失败或重试的状态。

假设某一次的记录是这样。

```text
submit        0 ms
headers     168 ms    200
firstText  4620 ms
done       6840 ms
```

拿到响应头只花了 168 毫秒，第一段正文却等了四秒多。接下来可以对比服务端第一次写数据的时间，检查中间环节有没有把数据攒起来一起发。

这里记的 `firstText` 是代码拿到文字的时间。假设组件把所有片段存在数组里，结束后才一次性更新页面，那用户看到第一个字还得再等两秒多。

## 连 submit 都没有呢

先确认点击事件有没有执行。输入法还在选词时，回车可能已经被[输入框的逻辑](/frontend/practice/input-entry/)拦住了。再往前，脚本都没加载成功，点击事件也就没注册上。

下面几类异常可以分开看。

```js
window.addEventListener('error', (event) => {
  if (event instanceof ErrorEvent) {
    console.log('脚本执行失败', event.lineno, event.colno);
    return;
  }

  if (event.target instanceof Element) {
    console.log('资源加载失败', event.target.tagName);
  }
}, true);

window.addEventListener('unhandledrejection', () => {
  console.log('有 Promise 被拒绝，调用方没有处理');
});
```

最后那个 `true` 表示在捕获阶段监听，资源加载失败时也能收到事件。假如要判断入口脚本有没有加载成功，就得把监听代码放在它前面。把两段代码打进同一个加载失败的文件，当然什么也收不到。

已经被 `catch` 处理掉的接口异常，也别指望 `unhandledrejection` 再帮忙报一次。在哪里处理，就在哪里记录。

## 还需要收集什么

如果只在某一个版本出错，发布版本号和对应的 Source Map 很有用。单页应用可以在路由切换成功后，记下页面名称。看首屏、操作响应和布局变化时，再分别看 LCP、INP 和 CLS。

回到这个问题，我先要知道哪次提交卡在哪一步。订单号、聊天全文、带参数的完整地址，这几项都用不上，记录里就不放了。

## 参考

- [MDN · Fetch 的响应处理](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- [MDN · error 事件](https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event)
- [MDN · unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [MDN · performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)
- [Web Vitals](https://web.dev/articles/vitals)
