---
title: "typeof 能判断哪些值？"
summary: "null、数组和普通对象都得到 object。把返回值摆在一起，再看哪些地方需要补一次判断。"
category: "前端开发"
topic: "JavaScript"
date: "2025-08-05"
---

有个接口返回 `data`，约定它是一个对象。于是先加了个判断。

```js
if (typeof data === 'object') {
  console.log(data.name);
}
```

结果还是报错。看了下响应，`data` 是 `null`。

## 把常用值都试一遍

```js
for (const value of [
  undefined, null, true, 1, 1n, '1',
  Symbol(), {}, [], new Date(), () => {},
]) {
  console.log(typeof value);
}
```

前七项依次得到 `undefined`、`object`、`boolean`、`number`、`bigint`、`string`、`symbol`。最后四项得到三个 `object` 和一个 `function`。这些结果本身都是字符串。

## 到底要判断什么

如果接下来要调用数组的 `map`，直接用 `Array.isArray(data)`。

如果接下来要把名字显示在页面上，可以检查实际要用的字段。

```js
function readName(data) {
  if (
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    typeof data.name === 'string'
  ) {
    return data.name;
  }
  return '匿名';
}
```

这里没有判断它是不是某个类的实例。只要拿到名字就够了。

## 变量还没声明呢

```js
console.log(typeof neverDeclared); // 'undefined'
```

假设作用域里没有 `neverDeclared` 这个名字，直接读取它会抛出 `ReferenceError`，放在 `typeof` 后面可以得到字符串 `'undefined'`。

再试一下这段。

```js
{
  console.log(typeof user);
  const user = { name: 'Renouc' };
}
```

这次会抛出 `ReferenceError`。当前作用域里有 `user` 这个绑定，只是还没初始化。`typeof` 同样受暂时性死区的限制。
