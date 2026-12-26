---
title: "从已有类型里取出几个字段"
summary: "用 keyof 取键，用索引访问取值。再用映射类型批量修改一组字段的约束。"
category: "类型系统"
topic: "TypeScript"
date: "2025-08-05"
---

列表里只用到文章的 `id` 和 `title`。如果再手写一个 `ListItem`，后面 `id` 从数字换成字符串，就得记得改两个地方。

```ts
type Article = {
  id: number;
  title: string;
  content: string;
  publishedAt?: string;
};

type ListItem = Pick<Article, 'id' | 'title'>;
```

把 `Pick` 拆开看，用到了三个操作。

## 先取键，再取值

```ts
type Keys = keyof Article;
// 'id' | 'title' | 'content' | 'publishedAt'

type Id = Article['id']; // number
type PreviewValue = Article['id' | 'title']; // number | string
```

`PreviewValue` 只保留了值的类型，已经看不出哪个字段是数字。想把键和值的对应关系一起留下来，还要把它们装回对象。

## 用映射类型组装结果

```ts
type SelectFields<T, K extends keyof T> = {
  [P in K]: T[P];
};

type Preview = SelectFields<Article, 'id' | 'title'>;
```

`K` 限制能传哪些键。`P` 每次表示其中一个，`T[P]` 刚好取到这个键对应的类型。

改动冒号左边的部分，还能调整每个属性的修饰符。

```ts
type Draft<T> = { [P in keyof T]?: T[P] };
type Complete<T> = { [P in keyof T]-?: T[P] };

type ArticleDraft = Draft<Article>;
type Published = Complete<Article>;
```

平时直接用内置的 `Partial` 和 `Required` 即可。把几个工具类型串起来也很常见。

```ts
type Edit = Pick<Article, 'id'> & Partial<Pick<Article, 'title' | 'content'>>;

const patch: Edit = { id: 1, title: '改过的标题' };
```

这里用交叉类型 `&`，要求同时满足两部分约束。合并同名字段时要小心，`{ id: number } & { id: string }` 里的 `id` 需要同时满足这两种类型，最后得到 `never`。

## 回到实际数据

```ts
function toItem(article: Article): ListItem {
  const { id, title } = article;
  return { id, title };
}
```

`Pick` 只描述调用方能依赖哪些字段。要让接口少返回一些数据，还需要像这里一样显式构造结果。
