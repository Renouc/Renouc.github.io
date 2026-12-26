---
title: "把方法赋给变量，this 为什么变了？"
summary: "同一个函数，直接调用、挂在对象上调用、传给回调，结果可能都不同。先看调用的那一行。"
category: "前端开发"
topic: "JavaScript"
date: "2026-05-05"
---

`user.getName()` 能拿到名字。把 `getName` 单独拿出来，函数没换，再执行一次就报错了。

```js
const user = {
  name: 'Renouc',
  getName() {
    'use strict';
    return this.name;
  },
};

const getName = user.getName;
console.log(getName === user.getName); // true
console.log(user.getName()); // Renouc
// getName(); // TypeError，读不到 undefined 上的 name
```

我一般先看报错的那一行。`user.getName()` 和 `getName()`，差的就是前面的 `user.`。还有一种写法也会碰到这个问题，`const { getName } = user`。

下面的代码块可以分开跑。涉及浏览器普通脚本的例子，放到没有 `type="module"` 的 `<script>` 里。

## 默认绑定

先把 `this.name` 换成 `this`，看看它到底拿到了什么。

```js
function readThis() {
  return this;
}

function readStrict() {
  'use strict';
  return this;
}

console.log(readThis() === globalThis); // true
console.log(readStrict()); // undefined
```

在浏览器的普通脚本里，直接调用上面两个函数，前一个拿到 `window`，后一个拿到 `undefined`。把这段代码挪进 ES 模块，两个函数都在严格模式下，第一行输出就变成了 `false`。

这里看的是函数定义时有没有处在严格模式下。只把调用它的那段代码改成严格模式，`readThis` 本身不会变。

## 隐式绑定

如果把同一个函数挂到两个对象上呢？

```js
function getName() {
  return this.name;
}

const author = { name: 'Renouc', getName };
const book = { name: 'JavaScript', getName, author };

console.log(author.getName()); // Renouc
console.log(book.getName()); // JavaScript
console.log(book.author.getName()); // Renouc
```

第三次调用虽然从 `book` 开始找，最后可以拆成两步。先拿到 `book.author`，再调用它的 `getName()`。所以函数里读到的是 `author.name`。

平时更容易漏掉的是回调。比如给一组编号加个前缀。

```js
const order = {
  prefix: 'NO.',
  format(id) {
    'use strict';
    return this.prefix + id;
  },
};

const ids = [1, 2];
// ids.map(order.format); // TypeError
console.log(ids.map((id) => order.format(id))); // ['NO.1', 'NO.2']
console.log(ids.map(order.format, order)); // ['NO.1', 'NO.2']
```

第一种能跑的写法把调用留在了 `order.format(id)` 这一行。第二种用到了 `map` 的第二个参数 `thisArg`，由 `map` 在执行回调时把 `order` 传进去。换一个接收回调的 API，就得看看它接不接受这个参数。

## 显式绑定

### call 和 apply

想借用别人的方法，只执行一次，可以用 `call` 或 `apply`。对普通函数来说，第一个参数指定这次调用的 `this`。后面的参数，`call` 挨个传，`apply` 可以直接传数组。

```js
function sum(a, b) {
  return this.total + a + b;
}

const cart = { total: 1 };
console.log(sum.call(cart, 2, 3)); // 6
console.log(sum.apply(cart, [2, 3])); // 6
```

那把第一个参数写成 `null`，`this` 就一定会指向 `window` 吗？把刚才的两个函数再跑一遍就知道了。

```js
function loose() {
  return this;
}

function strict() {
  'use strict';
  return this;
}

console.log(loose.call(null) === globalThis); // 普通脚本里为 true
console.log(strict.call(null)); // null
console.log(strict.apply(undefined, [])); // undefined
```

在非严格函数里，`null` 和 `undefined` 会被换成全局对象。[严格模式会保留传入的值](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/this)。

### bind

如果这个方法要传来传去，又希望每次都从同一个对象上读数据，我会在传出去之前先绑定一次。

```js
function format(prefix, id) {
  return this.name + ' ' + prefix + id;
}

const user = { name: 'Renouc' };
const label = format.bind(user, 'NO.');

console.log(label(1)); // Renouc NO.1
console.log(label.call({ name: 'Guest' }, 2)); // Renouc NO.2
```

`bind` 返回了一个新函数。后面用 `call` 再传一个对象，原来绑好的 `user` 仍然生效。

注意这里还提前传了 `'NO.'`，以后只用补一个 `id`。这种把一部分参数先固定下来的用法叫[偏应用](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Function/bind)。柯里化讨论的是把 `format(prefix, id)` 这样的多参数调用改写成 `format(prefix)(id)`。

## new 绑定

换成 `new` 调用，刚才绑好的对象还会被改掉吗？

```js
function User(name) {
  this.name = name;
}

const guest = { name: 'Guest' };
const BoundUser = User.bind(guest, 'Renouc');
const author = new BoundUser();

console.log(guest.name); // Guest
console.log(author.name); // Renouc
console.log(author instanceof User); // true
```

`new BoundUser()` 创建了一个新对象。`User` 里的 `this` 指向它，之前传给 `bind` 的名字也带了过来。看两个输出就能分清，`guest` 没动，预填的参数保留了。

对于这里的普通构造函数，新对象的原型是 `User.prototype`。如果函数显式返回另一个对象，[`new` 表达式](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/new)就会得到那个对象。

## 箭头函数

最后回到开头的例子。既然把方法拆出来会丢掉 `user`，把 `getName` 直接写成箭头函数能解决吗？

箭头函数沿用外层的 `this`。对象字面量本身没有给它提供一层新的 `this`，所以把方法改成 `getName: () => this.name`，并不能让它自动读到 `user.name`。

可以让一个普通方法返回箭头函数。

```js
const user = {
  name: 'Renouc',
  createReader() {
    return () => this.name;
  },
};

const read = user.createReader();
console.log(read()); // Renouc
console.log(read.call({ name: 'Guest' })); // Renouc
```

关键在 `user.createReader()` 这一次调用。外层方法拿到了 `user`，里面的箭头函数沿用了它。再对 `read` 调用 `call` 也改不了这个值。箭头函数本身也不能用 `new` 调用。

如果只是要把开头的 `getName` 当作回调传出去，写成 `() => user.getName()` 就够了。
