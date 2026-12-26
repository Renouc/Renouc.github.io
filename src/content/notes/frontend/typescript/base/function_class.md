---
title: "函数和类的两种签名"
summary: "一个函数可以直接调用，一个类要用 new。看清参数和返回值，再区分实例与构造函数。"
category: "类型系统"
topic: "TypeScript"
date: "2026-05-05"
---

有两个参数都叫 `User`，一个要传 `User`，另一个要传 `new User()`。这两个值的类型怎么写？

## 先看函数签名

```ts
type Format = (name: string, prefix?: string) => string;

const format: Format = (name, prefix = '') => prefix + name;

function join(separator: string, ...parts: string[]) {
  return parts.join(separator);
}
```

`prefix?` 表示调用时可以省略。默认值在实参缺失或传入 `undefined` 时生效。剩余参数 `parts` 收集后面的字符串，函数内部用起来就是数组。

如果一个回调只关心第一个参数，可以少写后面的参数。

```ts
const names = ['Ada', 'Lin'];
names.forEach(name => console.log(name));
```

`forEach` 还会传下标和数组。回调可以忽略它们，但定义 `forEach` 的人不用因此把下标声明成可选参数。那样反倒意味着调用回调时可能不传下标。

## 返回值跟着参数变

```ts
function read(id: number): string;
function read(ids: number[]): string[];
function read(input: number | number[]) {
  return Array.isArray(input) ? input.map(String) : String(input);
}

const one = read(1);
const many = read([1, 2]);
```

调用方能看到前两个重载签名。最后一行签名用于检查函数实现。要是两个分支返回同一种类型，通常直接把参数写成联合类型就够了。

异步函数还会多一层 `Promise`。例如把读取单条数据的方法改成 `async` 后，返回类型应写成 `Promise<string>`。

## 类同时有两个位置

```ts
interface Named {
  name: string;
}

class User implements Named {
  static table = 'users';
  constructor(public name: string, private id: number) {}

  label() {
    return this.name + ' #' + this.id;
  }
}

const user: User = new User('Ada', 1);
const Model: typeof User = User;
```

类型位置的 `User` 是实例，能访问 `name` 和 `label`。`typeof User` 是构造函数这一侧，能访问 `table`，也能用 `new` 创建实例。

构造参数前面加上 `public` 或 `private`，TypeScript 会把它声明为实例属性。`private` 限制类外的类型访问，`protected` 还允许子类访问。要在运行时真正限制访问，可以用 JavaScript 的 `#id` 私有字段。

## 只要求能创建实例

```ts
type Constructor<T> = new (name: string, id: number) => T;

function make<T>(Ctor: Constructor<T>): T {
  return new Ctor('Ada', 1);
}

const result = make(User);
```

这里没有用到静态字段 `table`，只保留构造签名就行。换个类，只要能按这两个参数创建实例，也能传给 `make`。抽象类本身不能直接 `new`，所以不能把它当作这里的具体构造函数。
