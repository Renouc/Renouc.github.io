---
title: "never、unknown 和 any 能赋给谁？"
summary: "把赋值方向调过来再试一次。能接收任意值，和能拿这个值做任意操作，是两件事。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

“能接收任何值”和“能赋给任何变量”是两个方向。把下面的箭头倒过来试一下，区别就出来了。

```ts
const title: string = '类型层级';
const input: unknown = title;
// const output: string = input; // 这里还不知道 input 是什么
```

## unknown 进来容易，出去要检查

```ts
function format(value: unknown) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return value.toFixed(2);
  return '';
}
```

两条分支分别排除了其他可能性。使用 `any` 也能写出 `value.trim()`，只是少了检查，碰上数字还是会在运行时报错。

| 源类型 | 赋给 string | 赋给 unknown | 赋给 never |
| --- | --- | --- | --- |
| string | 可以 | 可以 | 不可以 |
| unknown | 需要收窄 | 可以 | 不可以 |
| any | 可以 | 可以 | 不可以 |
| never | 可以 | 可以 | 可以 |

## 什么地方会出现 never

```ts
type Status = 'draft' | 'published';

function assertNever(value: never): never {
  throw new Error('没有处理的状态 ' + value);
}

function label(status: Status) {
  switch (status) {
    case 'draft': return '草稿';
    case 'published': return '已发布';
    default: return assertNever(status);
  }
}
```

两个分支都返回了，走到 `default` 时已经没有剩余的取值，`status` 的类型就是 `never`。

给 `Status` 补一个 `'archived'`，先别改 `switch`。这次走到最后还剩一个状态，传给 `assertNever` 就会报错。等把这个分支补齐，错误也跟着消失。

## 放进联合类型里

```ts
type A = string | never;   // string
type B = string | unknown; // unknown
type C = string & unknown; // string
type D = string & number;  // never
```

`never` 没有可以添加的值，所以从联合类型里消失了。[条件类型](/frontend/typescript/tool/conditional_type_infer/)经常用这个性质过滤不满足条件的成员。
