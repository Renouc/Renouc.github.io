---
title: "两个类型名字不同，为什么还能赋值？"
summary: "类型是否兼容，先看调用方实际需要哪些成员。再看什么场景下要刻意区分结构相同的值。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

下面这段代码可以通过类型检查。

```ts
type User = { id: number; name: string };
type Author = { id: number; name: string; bio: string };

function display(user: User) {
  return user.name;
}

const author: Author = { id: 1, name: 'Ada', bio: '写点代码' };
display(author);
```

`display` 对传入参数的要求只有两个，`id` 是数字，`name` 是字符串。`Author` 满足这两个条件，额外的 `bio` 没有影响。这就是结构化类型。

## 交换方向再试一次

```ts
const user: User = author;
// const another: Author = user; // 缺少 bio
```

第一行没有复制对象，也没有删除 `bio`。只是通过 `user` 这个变量访问时，类型里已经看不到 `bio` 了。

如果把对象字面量直接放到函数里，还会触发[额外属性检查](/frontend/typescript/tips/extra_property_check/)。

## 有些值就是不能混着用

```ts
type UserId = number;
type OrderId = number;

function getOrder(id: OrderId) {}
const userId: UserId = 7;
getOrder(userId); // 通过
```

给 `number` 起两个别名，类型之间并没有多出可以区分的成员。希望调用方显式区分它们时，可以给类型加一个标记。

```ts
declare const brand: unique symbol;
type Id<T extends string> = number & { readonly [brand]: T };

function parseOrderId(value: number): Id<'order'> {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError('订单号无效');
  }
  return value as Id<'order'>;
}

const orderId = parseOrderId(12);
```

这样 `Id<'user'>` 和 `Id<'order'>` 的标记不同，不能直接互相赋值。这个写法借用了标称类型的思路。运行时两个值依旧都是数字，订单号到底属于谁，还是要查业务数据。
