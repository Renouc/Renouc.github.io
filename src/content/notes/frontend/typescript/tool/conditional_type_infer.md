---
title: "用条件类型和 infer 拆出返回值"
summary: "先判断输入能否匹配一个函数签名，匹配成功再把返回类型取出来。联合类型还会多一步分发。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

一个函数已经把返回值写清楚了，其他地方还要再维护一次同样的类型吗？

```ts
async function loadArticle(id: number) {
  return { id, title: '条件类型' };
}

type Article = Awaited<ReturnType<typeof loadArticle>>;
```

这里有三个步骤。`typeof` 取出函数类型，`ReturnType` 取出返回类型，`Awaited` 再把外面的 `Promise` 拆开。中间这一步可以自己写一遍。

## extends 检查能不能赋值

```ts
type IsText<T> = T extends string ? true : false;
type A = IsText<'hello'>; // true
type B = IsText<42>;      // false
```

`'hello'` 比 `string` 更具体，也能进入第一个分支。这里判断的是兼容性。

## 把想知道的位置留给 infer

```ts
type Result<T> = T extends (...args: infer Args) => infer R
  ? R
  : never;

type RequestResult = Result<typeof loadArticle>;
// Promise<{ id: number; title: string }>

type Invalid = Result<42>; // never
```

当 `T` 能匹配函数签名，`R` 就是返回类型。`Args` 是这次匹配拿到的参数列表，换成返回 `Args`，就能得到类似 `Parameters` 的效果。

数组也一样。

```ts
type Item<T> = T extends readonly (infer U)[] ? U : never;
type Name = Item<string[]>; // string
```

## 联合类型为什么拆开算了

```ts
type KeepString<T> = T extends string ? T : never;
type Names = KeepString<'Ada' | 1 | 'Lin'>; // 'Ada' | 'Lin'
```

条件左侧直接写类型参数 `T` 时，这里会把联合类型拆成三份，分别得到 `'Ada'`、`never`、`'Lin'`。再合并，`never` 自动消失了。

有时想问的是“这一整组值是否都能当成字符串”。把两边都包到元组里就行。

```ts
type AllStrings<T> = [T] extends [string] ? true : false;
type Mixed = AllStrings<'Ada' | 1>; // false
type IsNever<T> = [T] extends [never] ? true : false;
```

最后一个例子也是一样的道理。直接写 `T extends never` 时，传入 `never` 没有成员可以参与分发，得到的仍然是 `never`。用元组包起来，才能得到需要的布尔值。

[TypeScript Handbook · Conditional Types](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html)
