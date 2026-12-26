---
title: "让下划线从中间展开"
summary: "给链接加一个伪元素，只改横向缩放比例，划过、聚焦和选中都能复用同一段样式。"
category: "前端开发"
topic: "浏览器"
date: "2026-05-05"
---

做一个从中间向两侧展开的下划线动画。导航里的“文章”只有两个字，换成“全部文章”以后，起点要重新算吗？

下划线本身已经有完整宽度了。把横向缩放比例从 0 改成 1，再让它围绕中心缩放，两端就会同时向外移动。

## 给当前链接一个标记

```html
<nav aria-label="主导航">
  <a href="/" aria-current="page">首页</a>
  <a href="/articles/">文章</a>
  <a href="/topics/">专题</a>
</nav>
```

把鼠标移到本站主导航的「专题」上试试。再移开鼠标，用 Tab 切到这个链接，看看线从哪里开始出现。

当前页面由路由决定。把状态写到 `aria-current` 上，样式和辅助技术都能用到。

## 只改变 transform

```css
nav {
  display: flex;
  gap: 24px;
}

nav a {
  position: relative;
  text-decoration: none;
  padding-block: 8px;
}

nav a::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 2px;
  background: currentColor;
  transform-origin: center;
  transform: scaleX(0);
  transition: transform 180ms ease-out;
}

nav a:is(:hover, :focus-visible, [aria-current="page"])::after {
  transform: scaleX(1);
}

@media (prefers-reduced-motion: reduce) {
  nav a::after { transition: none; }
}
```

`inset: auto 0 0` 把伪元素贴在链接底边，左右都是 0。文字长度变了，下划线宽度也会跟着变。

想让它从左往右展开，只改 `transform-origin: left` 就够了。保留 `:focus-visible`，键盘切换链接时也能看见反馈。
