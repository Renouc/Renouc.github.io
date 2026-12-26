---
title: "发布一个前端库之前，先看它怎么被引入"
summary: "从使用方的 import 和 require 倒推构建产物、入口文件和依赖声明。"
category: "工程实践"
topic: "npm"
date: "2026-05-05"
---

一个包在 Vite 项目里能用，到了 Node 脚本里却找不到入口。排查时先看使用方写的是 `import` 还是 `require`，再对照包里实际发布的文件。

## 先从使用方看入口

假设工具库提供一个 `parse` 方法。使用方可能写成下面两种形式。

```js
// app.mjs
import { parse } from '@renouc/cookie-util';
```

```js
// app.cjs
const { parse } = require('@renouc/cookie-util');
```

需要同时支持这两个入口，就先确认构建能生成对应的 `.mjs` 和 `.cjs` 文件，再把它们写进 `package.json` 的 `exports`。如果包只打算给 ESM 项目用，就不必为了填一个字段再维护另一份产物。

## 本地能用，安装后就找不到

在 workspace 里调试，有时链接到的是包含完整源码的本地目录。真正发布时，`files` 和 `.npmignore` 会影响安装包里包含哪些文件。

```bash
npm run build
npm pack --dry-run
```

我会先找入口文件，再找它引用的样式、分包和类型声明。入口在，依赖的 CSS 没带上，消费方一样会报错。

确认列表以后，用 `npm pack` 打一份压缩包，在空项目里安装，分别跑一下上面的两段代码。这样能把工作区里碰巧存在的依赖排除掉。

## 版本

### 语义化版本控制

npm 包版本遵循 SemVer（语义化版本规范）：`<主版本号>.<次版本号>.<修订号>-<预发布标识>`

| 名称         | 描述                                  |
| ------------ | ------------------------------------- |
| `major`      | 不兼容 API 的变更                     |
| `minor`      | 向后兼容的新功能                      |
| `patch`      | 向后兼容的问题修复                    |
| `prerelease` | 添加预发布标签，如 alpha、beta、rc 等 |
| `prepatch`   | 预发布补丁版本，如 `1.0.1-beta.0`     |

### 使用命令

```bash
npm version patch      # 1.0.0 → 1.0.1
npm version minor      # 1.0.1 → 1.1.0
npm version major      # 1.1.0 → 2.0.0
npm version prerelease # 1.1.0 → 1.1.1-0
npm version prepatch --preid beta # 1.0.0 → 1.0.1-beta.0
```

在 Git 仓库里，`npm version` 默认还会创建提交和标签。只想调整本地版本文件时，可以加上 `--no-git-tag-version`。

## 发布

用于将当前包发布到 npm registry。

### 常用参数

| 参数               | 含义                                     |
| ------------------ | ---------------------------------------- |
| `--tag <tag>`      | 为该版本指定标签，如 `beta`、`latest` 等 |
| `--access public`  | 用于发布 scope 包（如 @scope/name）      |
| `--registry <url>` | 自定义 registry                          |

### 标签管理

- 默认发布会打上 `latest` 标签
- 使用 `--tag beta` 等可避免自动安装预发布版本

```bash
npm publish --tag beta --access public
```

安装 beta 版本：

```bash
npm install your-package@beta
```

### prepublishOnly 钩子

在执行 `npm publish` 前自动执行构建：

```json
"scripts": {
  "build": "rollup -c",
  "prepublishOnly": "npm run build"
}
```

## 示例配置（package.json 片段）

```json
{
  "name": "@renouc/cookie-util",
  "version": "0.0.2",
  "main": "dist/index.cjs",
  "module": "dist/index.mjs",
  "unpkg": "dist/index.umd.js",
  "browser": "dist/index.browser.mjs",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.mjs",
      "require": "./dist/index.cjs"
    }
  },
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org/"
  },
  "scripts": {
    "build": "rollup -c",
    "test": "jest",
    "prepublishOnly": "npm run build"
  }
}
```

> `exports` 提供更精细的导出控制。现代工具会优先读取 `exports`，`main/module/browser` 主要用于兼容旧解析器或浏览器构建约定。
