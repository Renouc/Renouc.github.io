---
title: "对象、数组和元组该怎么写类型？"
summary: "数组的每一项都一样吗？位置有没有含义？从数据长什么样出发，选一个能表达约束的类型。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

假设有个接口返回文章列表。拿第一篇文章的标题，写起来很简单。

```ts
declare const articles: { title: string }[];
const title = articles[0].title;
```

有两个地方需要确认。列表可能是空的吗？每篇文章一定有标题吗？如果接口允许这两种情况，类型里也要体现出来。

## 先把一条数据写清楚

```ts
type Article = {
  id: number;
  title: string;
  published: boolean;
  summary?: string;
  cover: string | null;
};
```

`summary?` 表示可以没有这个属性。`cover` 是必填的，没有封面时接口返回 `null`。这两个字段读取时都要处理空值，构造对象时要求却不同。

这里用的是小写的 `string`、`number` 和 `boolean`。大写的 `String`、`Number`、`Boolean` 还允许对应的包装对象，平时声明原始值用不到它们。

## 数组和元组

```ts
function firstTitle(articles: Article[]) {
  return articles[0]?.title ?? '暂无文章';
}

type Page = [items: Article[], total: number];

function readPage([items, total]: Page) {
  return { total, first: firstTitle(items) };
}
```

`Article[]` 和 `Array<Article>` 表达的是同一件事。至于 `Page`，第一个位置放文章列表，第二个位置放总数。要是写成 `(Article[] | number)[]`，交换前后位置也能通过检查。

开启 `noUncheckedIndexedAccess` 后，普通数组通过下标读取的值还会包含 `undefined`。如果业务已经保证至少有一项，可以把这个条件写进元组。

```ts
type NonEmpty<T> = readonly [T, ...T[]];

function first<T>(list: NonEmpty<T>) {
  return list[0];
}
```

## object、Object 和 {}

打开 `strictNullChecks` 后，`{}` 可以接收数字、字符串等非空值。它并不表示“一个没有属性的对象”。`Object` 也能接收不少原始值。只想排除原始值，用 `object`。

知道具体字段时，直接写出需要的那几个。比如列表项只显示标题，就可以把参数收窄到 `{ title: string }`。至于用 `type` 还是 `interface`，这个例子两种都可以。需要同名声明合并时用 `interface`，需要联合类型或元组时用 `type`。

## 顺便说一下 void

```ts
const titles: string[] = [];
const collect: (name: string) => void = name => titles.push(name);
```

`push` 实际返回新长度。这里的 `void` 说明调用方不使用返回值，运行时也不会帮我们把返回值改成 `undefined`。
