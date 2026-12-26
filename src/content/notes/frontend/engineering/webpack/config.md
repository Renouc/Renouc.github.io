---
title: "给 webpack.config.js 补上类型提示"
summary: "配置文件继续写 JavaScript。导出对象和导出函数时，JSDoc 的类型标注要放在不同位置。"
category: "工程实践"
topic: "构建工具"
date: "2025-06-22"
---

有时只是想知道 `output` 下面能配哪些字段。项目里已经安装了 webpack，编辑器支持 TypeScript 的话，在配置文件里加一行 JSDoc 就可以了。

## 导出对象

```js
// webpack.config.js
// @ts-check

/** @type {import('webpack').Configuration} */
module.exports = {
  mode: 'development',
  entry: './src/index.js',
  output: {
    filename: '[name].js',
  },
};
```

在 `output` 里敲一下 `file`，编辑器会给出 `filename`。把它故意写成 `fileName`，上面的 `@ts-check` 也能帮忙检查出来。

这里使用 CommonJS。如果项目已经设置了 `"type": "module"`，可以把文件名改成 `webpack.config.cjs`，或者使用下面的 ESM 写法。

## 导出函数

有些配置要根据命令行参数生成。此时导出的是一个函数，真正需要类型提示的是它返回的配置对象。

```js
// webpack.config.mjs
// @ts-check

/**
 * @param {unknown} env
 * @param {{ mode?: 'development' | 'production' | 'none' }} argv
 * @returns {import('webpack').Configuration}
 */
export default function makeConfig(env, argv) {
  return {
    mode: argv.mode ?? 'development',
    devtool: argv.mode === 'production' ? false : 'source-map',
  };
}
```

`@type` 标注变量本身，`@returns` 标注返回值。把上一段的 `@type` 直接搬到函数上，编辑器会拿一个函数去匹配配置对象。

注释里的 `import('webpack')` 只用来查找类型。执行配置时不会因为这行注释多加载一个模块。
