---
title: "process.env 读到的值是什么类型？"
summary: "配置里写了 false，判断时却进了 if。把字符串转换和校验放到启动阶段，后面就简单了。"
category: "服务端"
topic: "Node.js"
date: "2026-05-05"
---

在 `.env` 里关掉调试模式。

```dotenv
DEBUG=false
PORT=3000
```

这时执行下面这段代码，会打印什么？

```js
if (process.env.DEBUG) console.log('debug');
console.log(typeof process.env.PORT);
```

输出是 `debug` 和 `string`。`process.env.DEBUG` 的值是字符串 `'false'`。换成 `Boolean(process.env.DEBUG)` 也一样，非空字符串转换成布尔值都是 `true`。

## 值从哪来

Node.js 进程能读到启动时传进来的环境变量。在支持 `--env-file` 的版本里，可以直接指定文件。

```bash
node --env-file=.env app.mjs
```

也可以在入口引入 `dotenv/config`。有些项目的变量已经由部署环境注入，排查时先确认启动命令和工作目录，别急着改文件。

## 缺少配置和填错配置

`DEBUG` 没填，按默认值处理。填了 `flase`，我更希望它在启动时直接报错。

```js
// config.mjs
function readDebug(value = 'false') {
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('DEBUG 只能填写 true 或 false');
}

function readPort(value = '3000') {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error('PORT 应该是 1 到 65535 之间的整数');
  }
  return port;
}

export const config = {
  debug: readDebug(process.env.DEBUG),
  port: readPort(process.env.PORT),
};
```

这里约定服务有一个固定端口，所以排除了 `0`。如果测试服务希望操作系统分配一个空闲端口，就得允许 `0`。

## 为什么放到入口处理

业务里用到配置时，只需要写 `if (config.debug)`。以后想兼容 `DEBUG=1`，也只改一次判断。

再看一个容易忽略的情况。一个模块在顶层读取了配置，另一个模块随后才加载 `.env`。已经导出的 `config` 不会跟着更新。所以先把变量准备好，再加载依赖配置的代码。
