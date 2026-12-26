---
title: "多写一个字段，换成变量就能通过检查？"
summary: "同一个对象直接传入时报错，先存到变量里却通过了。把两段代码放在一起看额外属性检查。"
category: "类型系统"
topic: "TypeScript"
date: "2025-08-05"
---

同一个对象，直接传给函数报错，提成变量就不报错了。

```ts
type Article = { title: string; content: string };

function printArticle(article: Article) {
  console.log(article.title, article.content);
}

printArticle({
  title: 'Hello',
  content: 'World',
  // @ts-expect-error Article 没有 author 属性
  author: 'John',
});

const article = { title: 'Hello', content: 'World', author: 'John' };
printArticle(article);
```

## 这两次分别检查了什么

直接写对象字面量时，TypeScript 知道这里期望得到 `Article`，会额外检查有没有写错属性。比如本来要传 `content`，手滑写成了 `contnet`。

第二次传入的是一个已经推断出类型的变量。它有 `title` 和 `content`，两个属性的类型也都符合要求，所以可以传给 `printArticle`。删掉 `content` 再试一次，依然会报错。

## 在哪里检查更合适

如果这个变量创建出来就是一篇文章，可以在声明时用 `satisfies`。

```ts
const draft = {
  title: 'Hello',
  content: 'World',
} satisfies Article;
```

现在把 `author` 写进 `draft`，错误会出现在定义数据的地方。如果确实需要作者字段，就把类型补全。

```ts
type SignedArticle = Article & { author: string };
const signed = { ...draft, author: 'John' } satisfies SignedArticle;
printArticle(signed);
```

最后一个容易忽略的地方，额外属性检查不会过滤字段。发请求时只允许提交标题和内容，就要显式取出这两个字段再序列化。

[TypeScript Handbook · Excess Property Checks](https://www.typescriptlang.org/docs/handbook/2/objects.html#excess-property-checks)
