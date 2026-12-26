---
title: "JSX 编译以后是什么？"
summary: "把同一段 JSX 分别交给两种转换模式，看看组件、属性和 children 最终传给了哪个函数。"
category: "前端开发"
topic: "React"
date: "2025-08-05"
---

假设组件里只有一个按钮。

```jsx
const button = <button disabled>保存</button>;
```

把这段 JSX 编译成普通 JavaScript，看看 `disabled` 和“保存”分别去哪了。

## 经典转换

```js
const button = React.createElement(
  'button',
  { disabled: true },
  '保存'
);
```

第一个参数是元素类型，第二个是属性，后面是子节点。这里直接引用了 `React`，所以当前作用域里必须能拿到它。

## 自动转换

```js
import { jsx as _jsx } from 'react/jsx-runtime';

const button = _jsx('button', {
  disabled: true,
  children: '保存',
});
```

这次 `children` 放在属性对象里。编译器负责引入运行时函数，所以仅仅为了写 JSX，不用再手动引入 `React`。如果用到了 `useState`，依然要引入这个 Hook。

## 标签名为什么要大写

```jsx
const a = <button />;
const b = <Button />;
```

第一行转换后传进去的是字符串 `'button'`，第二行传的是当前作用域里的变量 `Button`。自定义组件用小写开头，编译器就可能把它当成原生标签。

这两个例子得到的都是 React 元素。可以在 [Babel REPL](https://babeljs.io/repl) 里切换 React 的 runtime，对照输出。

接下来给按钮加上 `onClick`，点一次，连调三次 `setCount`。页面上的数字会变成几？去[跑一下这个计数器](/frontend/react/useState/)。
