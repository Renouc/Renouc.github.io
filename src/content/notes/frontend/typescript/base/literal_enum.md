---
title: "用字面量、联合类型和枚举约束取值"
summary: "一个状态字段只有几个合法值。把它定义成 string，会丢掉哪些原本能在编译时发现的问题？"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

文章只有草稿、已发布和已归档三种状态。如果直接写成 `string`，把 `published` 拼成 `publised`，编辑器也看不出来。

## 从一个值到一组值

```ts
type Status = 'draft' | 'published' | 'archived';

function changeStatus(status: Status) {
  console.log(status);
}

changeStatus('draft');
// changeStatus('publised'); // 拼错了
```

`'draft'` 既是一个字符串值，也可以出现在类型的位置。写在 `Status` 里时，它代表唯一一个允许的值。用 `|` 把几个值放在一起，就得到一个联合类型。

## 放到对象里，怎么又变成 string 了

```ts
const draft = 'draft';
const article = { status: 'draft' };

changeStatus(draft);
// changeStatus(article.status); // string 不能直接传给 Status
```

`const` 限制的是变量重新赋值。`article.status` 依然可以修改，所以这个属性被推导成了 `string`。

这个对象如果需要继续编辑，可以把允许的取值写清楚。

```ts
const editable: { status: Status } = { status: 'draft' };
editable.status = 'published';
```

如果还要渲染一组选项，可以先把值列出来，再从里面取类型。

```ts
const statuses = ['draft', 'published', 'archived'] as const;
type ArticleStatus = (typeof statuses)[number];
```

这样下拉选项和函数参数用的就是同一份数据。`as const` 在类型层面保留字面量，运行时不会冻结数组。

## 什么时候用枚举

```ts
enum Stage {
  Draft = 'draft',
  Published = 'published',
  Archived = 'archived',
}
const stage: Stage = Stage.Draft;
```

普通枚举编译后有对应的运行时对象，可以通过 `Stage.Draft` 访问。字符串联合类型编译后会被擦除。接入已有接口时，先看它实际传的是字符串还是数字，再决定要不要引入这层映射。
