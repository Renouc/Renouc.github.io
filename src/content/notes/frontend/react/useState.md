---
title: "连调三次 setCount，为什么只加了 1？"
summary: "把下一次的值直接传给 setCount，再换成更新函数。同样调用三次，放进队列的内容不同。"
category: "前端开发"
topic: "React"
date: "2026-05-05"
---

先看一段代码。假设 `count` 的初始值是 0，点击一次按钮，页面上会显示几？

```tsx
import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);

  function handleClick() {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
    console.log(count);
  }

  return <button onClick={handleClick}>{count}</button>;
}
```

控制台打印 0，页面显示 1。

这里有两个问题。为什么打印的还是 0？剩下两次更新去哪了？

## 先把 count 换成这次渲染的值

第一次执行 `Counter`，`useState` 返回的 `count` 是 0。此时创建的 `handleClick` 读取的也是这个值。

把上面几行代码展开就很直观了。

```ts
setCount(0 + 1);
setCount(0 + 1);
setCount(0 + 1);
console.log(0);
```

三次传进去的都是 1。React 处理这批更新时，先把值设为 1，接着又设了两次 1。下次执行 `Counter`，拿到的 `count` 才是 1。

所以，即使把 `console.log(count)` 放到 `setTimeout` 里，这个回调读到的依然是本次渲染的值。延迟执行改变了打印的时间，闭包引用的变量没变。

## 想让它累加三次呢？

可以给 `setCount` 传一个函数。

```ts
setCount(prev => prev + 1);
setCount(prev => prev + 1);
setCount(prev => prev + 1);
```

处理更新队列时，上一个函数的返回值会作为下一个函数的入参。

| 更新 | 传入的 prev | 返回值 |
| --- | --- | --- |
| 第一次 | 0 | 1 |
| 第二次 | 1 | 2 |
| 第三次 | 2 | 3 |

页面显示 3。

如果需求只是点击一次加 3，写成 `setCount(prev => prev + 3)` 就可以了。这里拆成三次，是为了看清楚 `prev` 从哪来。

## 两种写法放在一起

还是从 0 开始，试着交换这两行的顺序。

```ts
setCount(count + 5);
setCount(prev => prev + 1);
```

先把值设为 5，再加 1，结果是 6。

```ts
setCount(prev => prev + 1);
setCount(count + 5);
```

这次先得到 1。第二行的 `count` 还是 0，传给 `setCount` 的值是 5，所以最后显示 5。

这里容易把两个值混在一起。事件处理函数里的 `count` 来自本次渲染。更新函数里的 `prev` 来自队列里上一步的计算结果。

## 同一个组件里写了多个 useState 呢？

```tsx
const [keyword, setKeyword] = useState('');
const [page, setPage] = useState(1);
```

变量名是我们自己取的。换成 `text` 和 `current`，React 一样能对应上这两份状态。

可以把它想成按顺序读两项数据。组件再次执行时，第一次调用取到搜索词，第二次调用取到页码。如果把第一次调用放进 `if`，下次条件不成立，第一次调用就变成了读取页码。这也是 `useState` 要放在组件或自定义 Hook 顶层的原因。

调用顺序用来区分是哪一份状态。更新队列决定这一份状态下一次的值。把这两个问题拆开看，就没必要拿一个全局数组去模拟整个 React 了。

## 参考

- [React · State as a Snapshot](https://react.dev/learn/state-as-a-snapshot)
- [React · Queueing a Series of State Updates](https://react.dev/learn/queueing-a-series-of-state-updates)
- [React · useState](https://react.dev/reference/react/useState)
