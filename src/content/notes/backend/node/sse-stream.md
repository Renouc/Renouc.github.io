---
title: "用 SSE 把模型回复一段段送到浏览器"
summary: "一次 read 可能只读到半个字，也可能读到两条消息。先解码字节，再按事件边界拆分。"
category: "服务端"
topic: "Node.js"
date: "2026-05-05"
---

假设模型先返回 `"Hello"`，第二次返回 `" world"`。把两次收到的内容拼起来，页面却显示 `Helloworld`。

空格去哪了？

```js
const line = 'data:  world';
line.slice(5).trimStart(); // 'world'
```

冒号后面有两个空格。第一个是协议允许省略的分隔空格，第二个属于正文。这里调用一次 `trimStart()`，就把两者一起删了。

## 先约定一条消息怎么结束

SSE 用空行分隔事件。聊天接口通常还得提交问题，所以这里用 `fetch` 发 POST，响应按 [SSE 格式](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)输出。

为了方便观察，把模型换成一个数组。每次写入一行 JSON，正文里的换行、空格原样留着。

```js
// server.mjs
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';

createServer(async (req, res) => {
  req.resume();
  if (req.method !== 'POST' || req.url !== '/chat') {
    res.writeHead(404).end();
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
  });

  const controller = new AbortController();
  const { signal } = controller;
  res.once('close', () => controller.abort());

  try {
    for (const text of ['Hello', ' world', '\n', '你好']) {
      await wait(200, undefined, { signal });
      const data = JSON.stringify({ text });
      if (!res.write('data: ' + data + '\n\n')) {
        await once(res, 'drain', { signal });
      }
    }
    res.end('data: {"done":true}\n\n');
  } catch (err) {
    if (!signal.aborted) res.destroy(err);
  }
}).listen(3000);
```

执行 `node server.mjs`，再开一个终端试一下。

```bash
curl -N -X POST http://localhost:3000/chat
```

写入速度超过下游的读取速度时，`write` 会返回 `false`。等到 `drain` 再继续写。浏览器中途关掉页面，监听[响应的 close 事件](https://nodejs.org/api/http.html#event-close_2)，把取消信号传给上游。换成模型 SDK 时，也要把这个信号传到实际生成内容的请求里。

## 调了四次 write，前端会读到四次吗

不一定。一次读取可能包含好几个事件，也可能截在一个汉字的中间。

这两件事分开处理。`TextDecoderStream` 负责把连续字节解码成字符串，`buffer` 保存还没遇到空行的那段字符串。

```js
async function chat(onText, signal) {
  const res = await fetch('/chat', { method: 'POST', signal });
  if (!res.ok || !res.body) throw new Error('请求失败 ' + res.status);

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error('回复中途断开');

      const events = (buffer + value).split(/\r?\n\r?\n/);
      buffer = events.pop();

      for (const event of events) {
        if (!event.startsWith('data:')) continue;
        const data = JSON.parse(event.slice(5));
        if (data.done) return;
        onText(data.text);
      }
    }
  } finally {
    await reader.cancel();
  }
}
```

在同源页面里，把 `onText` 换成 `text => output.append(text)`，`output` 用一个 `pre` 标签就行。

## 断开和结束有什么区别

收到 `{"done":true}`，说明服务端已经把这次回答发完了。如果刚读到 `Hello` 就断了，输入流一样会结束。单看 `reader.read()` 返回的 `done`，分不清这两种情况。

上面的拆分只处理约定好的一行 JSON。接第三方服务时，先确认它会不会发多行 `data`、注释和自定义事件。普通 GET 订阅可以直接交给 `EventSource`，需要 POST 时也可以配合现成的 SSE 解析器。
