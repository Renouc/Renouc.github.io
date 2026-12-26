# Renouc

个人主页和技术笔记。Astro 负责静态页面与代码高亮，React 负责首页文章索引、搜索、分类筛选和文章里的交互示例。阅读正文无需登录，也不依赖外部接口。

## 本地运行

推荐用 Node.js 24，与 GitHub Actions 保持一致。依赖版本由 `package-lock.json` 锁定。

```sh
npm ci
npm run dev
```

默认在 [localhost:4321](http://localhost:4321/) 预览。下面这组命令可以验证准备发布的文件。

```sh
npm run check
npm run build
npm test
npm run preview
```

测试会读取 `dist/`，所以要先构建。它覆盖首页文章索引、书架、音频加载方式、文章、搜索索引、站内链接、旧书签、分类与专题阅读顺序和 TypeScript 栏目的示例。

## 写一篇笔记

在 `src/content/notes/` 里添加 Markdown 文件。比如 `frontend/react/effects.md` 会生成 `/frontend/react/effects/`。既有文件名的大小写和下划线直接用于网址，改标题时保留文件名。

```md
---
title: "Effect 什么时候执行清理函数？"
summary: "切换两次房间，看看上一次连接在哪一步断开。"
category: "前端开发"
topic: "React"
date: "2026-05-18"
---

用一个最小的例子复现问题。

## 切换房间

记录建立连接和断开连接的顺序。
```

- `title` 用作一级标题，正文从二级标题开始，自动生成目录。
- `category` 从 `src/lib/catalog.ts` 定义的分类中选择。`topic` 是文章列表里的短标签。`date` 使用带引号的年月日。
- 文章列表按日期倒序排列，筛选后只在当前列表内随机选文。搜索支持专题名、分类、标签和正文，多个关键词用空格隔开。文章索引 `/search.json` 在打开搜索时才加载。
- 首页选读在 `src/pages/index.astro` 的 `picks` 里调整。首页方格会自动包含新文章。鼠标悬停预览标题，点击或触摸方格选定，再点下方标题阅读。键盘可用方向键选文，按回车阅读。
- 专题和篇目顺序在 `src/lib/library.ts` 的 `series` 里调整。`spine` 是书脊上的简写，`name` 是专题全名。同一篇文章可收录在多个专题里。直接访问文章时按分类翻篇，带有 `?series=专题标识` 的链接沿该专题翻篇。正文中指向同一专题其他篇目的链接会保留当前专题，写 Markdown 时用普通文章路径即可。

## 网址与发布

旧目录继续提供文章索引，旧版的 `.html` 地址会转到对应文章。`src/lib/legacy-sections.json` 记录更名的小节和旧稿位置。字符串指向新标题的 ID，数字指向迁移前那一版 Markdown 的行号。重命名已收录的章节后，运行测试检查映射。

`npm run build` 生成 `dist/`。推送到 `main` 或在 GitHub Actions 手动启动工作流会构建并发布到 Pages。Vercel 使用 `vercel.json` 里同一份构建产物。

## 视觉与声音

- 首页的青蛙帽取自我的头像。池塘用的整幅原画放在 `src/assets/mascot/pond.webp`，`Swimmer.astro` 每次显示一格。点击时，青蛙帽会潜到水下换动作，船留在水面。湖景、等高线、图案和站标在 `public/` 的 SVG 文件里。
- 五张卡片共用 `parts.webp`。`parts.json` 中的 `poses` 按顺序记录整幅人物的取图位置和画布落点，两组坐标都是左、上、宽、高，单位为像素。`art` 收录纸船、蜻蜓等独立道具。`src/lib/mascot.ts` 里的 `scenes` 指定画布大小和总时长，`cues` 记录每幅原画从第几毫秒开始显示。`Frog.astro` 按经过的时间播放，停在最后一幅。关闭脚本或开启「减少动态效果」时改用 `stills.webp`。
- 桌面上把鼠标移到导航站、GitHub、文章索引、唱机或专题书架，或用 Tab 移到这些卡片，青蛙帽会潜入水中，留下纸船，在当前格子里出现。移回湖面就能再次看到自我介绍。触屏上每个角色进入视野时播放一次，滚出画面会暂停，回来继续，链接和控件仍然点一下就能用。
- 点一下池塘里的青蛙帽，等它打完招呼再点，能依次看到挥手、吹泡泡、递信、读书和举放大镜。开启「减少动态效果」后保留表情切换，关闭动画和视线跟随。
- 英文字体 Newsreader 随站点加载，许可见 [SIL Open Font License](public/fonts/newsreader-LICENSE.txt)。中文采用本机宋体，缺少宋体时回退到系统衬线字体。
- 唱机 A 面是原创纯音乐《纸船夜航》（`public/paper-boat.mp3`），B 面是 80 秒的《窗边雨声》（`public/rain.mp3`）。点击播放才加载，切换唱片时沿用当前的播放或暂停状态，离开首页时停止。
- 首次点播雨声时，`src/lib/rain.ts` 下载并解码整段录音（约 1.6 MB），用 Web Audio 连续循环。暂停后保留进度，不支持 Web Audio 时使用浏览器原生播放器。
- 雨声取自 [Blanket](https://github.com/rafaelmardojai/blanket/blob/master/SOUNDS_LICENSING.md) 的 `rain.ogg`，由 alex36917 录制（[rain ambience](https://freesound.org/people/alex36917/sounds/524605/)），Porrumentzio 剪辑，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。本站选取其中两段，调整频响和音量，交叉淡化后转成 MP3。
