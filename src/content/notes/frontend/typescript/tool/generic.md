---
title: "泛型要保留的是哪一层关系？"
summary: "传入字符串数组，取出的第一项也应该是字符串。用类型参数把输入和输出连起来。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

写一个取数组第一项的函数，先从字符串数组开始。

```ts
function firstString(items: string[]): string | undefined {
  return items[0];
}
```

换成数组里放数字，函数体一行都不用动。变的只有参数里的元素类型，以及返回值里的那一部分。

## 把两处变化放在一起

```ts
function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}

const a = first(['a', 'b']); // string | undefined
const b = first([1, 2]);     // number | undefined
const c = first<number>([]); // number | undefined
```

`T` 在这里出现了两次。第一次从入参里推导，第二次把推导结果带到返回值里。如果只写 `unknown[]`，函数也能接收各种数组，拿出来的值就只能当 `unknown` 使用了。

空数组依然可能传进来，所以保留 `undefined`。如果调用前已经保证至少有一项，可以把参数写成 `readonly [T, ...T[]]`。

## 什么时候要加约束

```ts
function read<T, K extends keyof T>(item: T, key: K): T[K] {
  return item[key];
}

const article = { id: 1, title: '泛型' };
const id = read(article, 'id');       // number
const title = read(article, 'title'); // string
// read(article, 'name'); // 没有这个键
```

这里又多了一层关系。第二个参数必须是第一个参数的键，返回类型还要由这个键决定。要是把返回类型写成 `T[keyof T]`，上面两次调用拿到的都会是 `number | string`。

## 泛型放在哪一层

```ts
type Page<T> = { items: T[]; total: number };

class Store<T> {
  private data: T[] = [];

  add(item: T) {
    this.data.push(item);
  }

  page(): Page<T> {
    return { items: [...this.data], total: this.data.length };
  }
}

const posts = new Store<typeof article>();
posts.add(article);
```

`first` 每次调用都可以推导新的类型。`Store` 在创建实例时已经决定了元素类型，后面几次调用共用这一个约束。如果把泛型挪到 `add` 上，每次调用就能传进不同类型，`page` 也没法再按原来的约定返回数据。
