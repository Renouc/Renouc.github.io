---
title: "跑了 Babel，代码为什么没变？"
summary: "解析、转换、生成是三步。对比配置插件前后的输出，就知道语法转换发生在哪一步。"
category: "工程实践"
topic: "构建工具"
date: "2025-11-13"
---

给 Babel 传一段箭头函数，拿到的返回值里怎么还是箭头函数？

```bash
npm install -D @babel/core @babel/plugin-transform-arrow-functions
```

把下面的代码存到 `demo.cjs`，用 `node demo.cjs` 跑一下。

```js
const { transformSync } = require('@babel/core');
const code = 'const add = (a, b) => a + b';

function compile(plugins) {
  return transformSync(code, {
    babelrc: false,
    configFile: false,
    plugins,
  }).code;
}

console.log(compile([]));
console.log(compile(['@babel/plugin-transform-arrow-functions']));
```

这里把配置文件关掉了，避免项目里的预设影响结果。

## 看一下两次输出

```js
// 第一次
const add = (a, b) => a + b;

// 第二次
const add = function (a, b) {
  return a + b;
};
```

第一次输出多了个分号。源码已经被解析，又重新生成了一遍。只是没有插件去改这个箭头函数。

## 插件在哪一步生效

1. 解析。把字符串变成抽象语法树，这里能找到一个 `ArrowFunctionExpression` 节点。
2. 转换。插件访问对应的节点，把它换成函数表达式。
3. 生成。根据修改后的树输出代码。

第二次输出里的 `const` 还在。我们只加了处理箭头函数的插件。

实际项目里可以用 `@babel/preset-env` 根据目标环境选取一组转换插件。如果目标浏览器已经支持某个语法，最终产物里保留这个语法也很正常。
