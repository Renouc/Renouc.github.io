---
title: "内置类型和断言能保证什么？"
summary: "接口返回了一份数据，写上 as 之后编辑器安静了。运行时拿到的值有没有变化？"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

拿到接口返回值后，编辑器提示不能直接读 `title`。加一句 `as Article`，报错就消失了。那接口少返回一个字段会怎样？

```ts
type Article = { title: string };
const data: unknown = { name: 'TypeScript' };
const article = data as Article;

// article.title.toUpperCase(); // 运行时会报错
```

编译成 JavaScript 后，赋值这行只剩下 `const article = data`。没有校验，也没有补上 `title`。

## any 和 unknown

把 `data` 写成 `any`，可以直接访问任何属性，也很容易让后面的变量都变成 `any`。换成 `unknown`，任意值都能传进来，但取字段之前要先说明它有什么结构。

```ts
function parseArticle(input: unknown): Article {
  if (
    typeof input !== 'object' ||
    input === null ||
    !('title' in input) ||
    typeof input.title !== 'string'
  ) {
    throw new TypeError('缺少文章标题');
  }
  return { title: input.title };
}
```

如果有十个地方需要用这个接口，我会把检查放在请求结果进入业务代码的地方。后面传的都是 `Article`，就不用每个组件再判断一遍。

## 断言和转换

```ts
const raw: unknown = '42';
const a = raw as number;
const b = Number(raw);

console.log(typeof a, typeof b); // string number
```

`as number` 只影响类型检查，`Number` 才会做转换。转换也可能得到 `NaN`，后面能否使用要看业务要求。

非空断言 `!` 同理。`document.getElementById('root')!` 在取不到节点时依然返回 `null`。如果节点可能稍后才挂载，就在使用前判断。

## as const 和 satisfies

```ts
const paths = {
  home: '/',
  notes: '/articles/',
} as const satisfies Record<string, string>;

type Home = typeof paths.home; // '/'
```

这里想保留路径字面量，同时约束所有值都是字符串。`as const` 保留值的精确类型，`satisfies` 负责检查结构。两者都不会为接口数据添加运行时校验。

如果是一个分支在类型上已经没有可能的取值，TypeScript 会把它收窄到 [never](/frontend/typescript/tool/type_hierarchy/)。
