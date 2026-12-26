---
title: "管道接走了输出，为什么还能看到日志？"
summary: "把一个进程的输出交给下一个进程，分开看 stdin、stdout 和 stderr 各自流向哪里。"
category: "服务端"
topic: "Node.js"
date: "2026-05-05"
---

写一个脚本，把输入的文字转成 JSON。

```js
// format.mjs
process.stdin.setEncoding('utf8');
let text = '';
for await (const chunk of process.stdin) {
  text += chunk;
}
console.log('读取完成');
console.log(JSON.stringify({ text }));
```

单独执行没什么问题。

```bash
printf 'hello' | node format.mjs
```

```text
读取完成
{"text":"hello"}
```

再接一个程序解析这段 JSON 呢？

```bash
printf 'hello' | node format.mjs | node -p "JSON.parse(require('node:fs').readFileSync(0, 'utf8')).text"
```

`JSON.parse` 在第一个字就出错了。

## 管道接走了哪一部分

一个进程启动时，通常有三条标准流。

| 文件描述符 | Node.js | 上面的例子 |
| --- | --- | --- |
| 0 | `process.stdin` | 读到 `hello` |
| 1 | `process.stdout` | 两次 `console.log` 的输出 |
| 2 | `process.stderr` | 默认还能在终端看到的诊断信息 |

普通的 `|` 把左边的标准输出接到右边的标准输入。两次 `console.log` 都写到了同一处。

把第一条改成 `console.error('读取完成')`，再试一次。日志还能看到，右边的程序也能拿到 `hello`。

## 分开存就很直观了

```bash
printf 'hello' | node format.mjs > result.json 2> run.log
```

这时打开 `result.json`，里面只有一行 JSON。`run.log` 里是那句日志。

`console.error` 选的是输出通道。脚本执行失败时，还需要设置非零的 `process.exitCode`，调用方才能通过退出状态判断这次任务有没有成功。
