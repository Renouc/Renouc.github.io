---
title: "npm 安装的包去哪了？"
summary: "本地依赖、全局命令、私有仓库分别管什么？从安装位置和 registry 配置查起。"
category: "工程实践"
topic: "npm"
date: "2026-05-05"
---

明明已经装了 TypeScript，直接在终端里执行 `tsc`，却提示找不到命令。换成 `npm run check` 又能跑。

先看看这个包到底装在哪。

## 项目里的依赖

```bash
npm ls typescript
npm root
```

第一条看当前项目依赖了哪个版本，第二条看本地 `node_modules` 的路径。包提供可执行文件时，npm 会在对应的 `.bin` 目录里建立入口。

```json
{
  "scripts": {
    "check": "tsc --noEmit"
  }
}
```

执行 `npm run check` 时，npm 会把本地命令所在的目录加入这个脚本的 `PATH`。退出脚本以后，终端本身的环境没有变。

## 全局命令

```bash
npm root -g
npm prefix -g
npm ls -g --depth=0
```

`root` 看全局包目录，`prefix` 看安装前缀。macOS 和 Linux 上可执行文件通常在前缀下面的 `bin` 目录。

如果换了 Node.js 版本管理工具，之前全局装过的命令突然找不到，可以对照一下前后的 `npm prefix -g`。项目编译依赖的工具，我一般直接放到 `devDependencies`，让大家用同一个版本。

## 包是从哪里下载的

```bash
npm config get registry
npm config get @team:registry
```

第一条查默认仓库，第二条查 `@team` 这个作用域有没有单独指定仓库。

例如，本地起了一个 [Verdaccio](https://verdaccio.org/zh-CN/) 服务，只想让团队的包走它，可以在项目的 `.npmrc` 里加一行。

```ini
@team:registry=http://localhost:4873/
```

再试一下 `npm view @team/ui version`。查不到版本时，先看包名、仓库和访问权限。能查到版本，安装后却提示入口不存在，就得去看[包里实际发布了哪些文件](/engineering/library/)。
