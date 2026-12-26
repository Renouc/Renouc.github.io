---
title: "用中文输入法选词，怎么就触发了搜索？"
summary: "选词和搜索都可能按回车。先分清这次按键交给输入法还是交给页面，再决定在哪里监听。"
category: "前端开发"
topic: "浏览器"
date: "2026-05-05"
---

输入框里打了一串拼音，按回车确认，搜索请求也跟着发出去了。

先看搜索是绑在哪个事件上的。只要代码里写了 `event.key === 'Enter'`，这次回车就有可能同时被输入法和页面处理。

## 普通搜索框

如果需求只有回车搜索和点击搜索，我会先用表单。两种操作都走 `onSubmit`，不用再给输入框单独绑一次回车。

```tsx
export function Search({ search }: { search: (value: string) => void }) {
  return (
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const value = String(data.get('keyword') ?? '').trim();
      if (value) search(value);
    }}>
      <label htmlFor="keyword">关键词</label>
      <input id="keyword" type="search" name="keyword" />
      <button type="submit">搜索</button>
    </form>
  );
}
```

如果输入法消费了这次回车，通常就不会触发表单的隐式提交。按钮上也不用再写一遍 `onClick`。

## 回车要打开当前选中项

搜索建议会多一个需求。上下键切换选项，回车直接打开选中项。这时才需要自己监听键盘事件。

```tsx
function Suggestions({ open }: { open: () => void }) {
  return (
    <input
      aria-label="搜索建议"
      onKeyDown={event => {
        const key = event.nativeEvent;
        if (key.key !== 'Enter') return;
        if (key.isComposing || key.keyCode === 229) return;
        event.preventDefault();
        open();
      }}
    />
  );
}
```

`isComposing` 表示当前按键还处于输入法组词过程中。部分浏览器在确认候选词时先结束组合输入，再派发回车事件。上面保留 `229` 作为兼容判断。`keyCode` 已废弃，其他按键判断仍然用 `key`。

## 怎么验证

点本站的放大镜，或者按 `⌘ K`、`Ctrl K` 打开搜索。先试着搜一下“订单”。

1. 切到拼音输入法，打出拼音，确认候选词。这时“订单”应该还在输入框里，页面没有跳走。
2. 等结果出现，再按一次回车。打开的是第一条结果。
3. 回来再搜一次，按两次 `↓` 选中第二条，回车打开。也可以用鼠标直接点第二条，对照一下标题。

这里的搜索用的是本地索引，打字时就会筛选结果。排查这个问题，我会先看确认候选词的那一下有没有触发跳转。
