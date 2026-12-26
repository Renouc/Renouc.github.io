---
title: "Zustand 里，组件到底订阅了什么？"
summary: "从一个最小 store 开始，拆开看状态怎么更新、组件怎么选取数据，以及什么时候会重新渲染。"
category: "前端开发"
topic: "React"
date: "2026-05-05"
---

把计数器拆成两个组件，一个显示数字，另一个只放加号按钮。点击一次加号，哪个组件需要重新渲染？

## 先建一个 store

```ts
import { create } from 'zustand';

type Counter = {
  count: number;
  add: (amount: number) => void;
  reset: () => void;
};

export const useCounter = create<Counter>()(set => ({
  count: 0,
  add: amount => set(state => ({ count: state.count + amount })),
  reset: () => set({ count: 0 }),
}));
```

`add` 依赖上一次的值，用函数读取当前状态。重置时已经知道目标值，直接传入对象。

## 分别订阅两个字段

```tsx
function Count() {
  const count = useCounter(state => state.count);
  return <span>{count}</span>;
}

function Add() {
  const add = useCounter(state => state.add);
  return <button onClick={() => add(1)}>加一</button>;
}
```

`count` 变了，`Count` 订阅的值也变了。`Add` 取到的还是同一个函数，这次 store 更新不会单独触发它重新渲染。父组件更新引起的渲染另算。

下面这个写法看起来也只取了一个函数。

```ts
const { add } = useCounter();
```

但调用 `useCounter()` 时已经订阅了整个状态，解构发生在拿到结果之后。要缩小订阅范围，得把选择逻辑传进去。

## 一次取多个值

```tsx
import { useShallow } from 'zustand/react/shallow';

function Controls() {
  const { add, reset } = useCounter(
    useShallow(state => ({ add: state.add, reset: state.reset }))
  );

  return (
    <>
      <button onClick={() => add(5)}>加五</button>
      <button onClick={reset}>重置</button>
    </>
  );
}
```

对象字面量每次都会产生新的引用。`useShallow` 可以在第一层成员相等时复用上次的结果。这里只有两个字段，也可以拆成两次订阅。

## 组件外读一次

```ts
const current = useCounter.getState().count;
const stop = useCounter.subscribe((state, previous) => {
  console.log(previous.count, state.count);
});

useCounter.getState().add(1);
stop();
```

`getState()` 读取调用这一刻的值，不会帮组件订阅变化。只想在点击提交时读取最新状态，用它就够了。需要一直监听时再调用 `subscribe`，用完记得取消订阅。
