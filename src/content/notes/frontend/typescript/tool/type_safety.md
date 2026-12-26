---
title: "把 unknown 缩小到可以使用的类型"
summary: "从一个未知的值开始，用 typeof、属性检查和类型守卫逐步排除不可能的分支。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

从缓存里读出一篇文章，补一句 `as Article`，就能保证类型安全吗？

上个版本存的标题叫 `name`，这个版本改成了 `title`。加上断言，编辑器不报错了，页面上的标题还是空的。

## 从 unknown 开始

```ts
type Article = { id: number; title: string };

function isArticle(value: unknown): value is Article {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value && typeof value.id === 'number' &&
    'title' in value && typeof value.title === 'string'
  );
}
```

`typeof null` 也是 `'object'`，所以要单独排除。`in` 能说明这个键存在，至于值是不是字符串，还得继续检查。

返回类型 `value is Article` 告诉 TypeScript，在条件成立的分支里可以按 `Article` 使用这个值。这个判断是否可靠，取决于函数体有没有把需要的字段检查完。

```ts
function readTitle(value: unknown) {
  if (!isArticle(value)) return '缓存无效';
  return value.title;
}
```

## 无效时直接中断

```ts
function assertArticle(value: unknown): asserts value is Article {
  if (!isArticle(value)) throw new TypeError('文章格式错误');
}

function renderTitle(value: unknown) {
  assertArticle(value);
  return value.title.trim();
}
```

两种写法可以复用同一个判断。前一种把处理方式留给调用者，后一种约定校验失败就抛错，后续代码只处理成功路径。

## 已经知道有哪些情况时

```ts
type Result =
  | { ok: true; article: Article }
  | { ok: false; error: unknown };

function show(result: Result) {
  if (result.ok) return result.article.title;

  const error = result.error;
  return error instanceof Error ? error.message : '加载失败';
}
```

`ok` 的两个字面量把联合类型分成了两个分支。错误值依旧是 `unknown`，因为 JavaScript 抛出的值可以是字符串。最后用 `instanceof` 确认拿到的是当前环境里的 `Error` 实例，再去读 `message`。

[TypeScript Handbook · Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
