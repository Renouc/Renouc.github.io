---
title: "一次状态更新，React 做了什么？"
summary: "组件函数重新执行，页面上的节点可能原封不动。顺着一次更新，分清渲染、调度和提交。"
category: "前端开发"
topic: "React"
date: "2026-05-05"
---

继续用[这个计数器](/frontend/react/useState/)做个实验。这次在按钮前面放一个输入框，先在里面随便打几个字，再点按钮。

```tsx
import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  console.log('执行 Counter', count);

  return (
    <section>
      <input aria-label="随便写点什么" />
      <button onClick={() => setCount(n => n + 1)}>
        点了 {count} 次
      </button>
    </section>
  );
}
```

控制台里又多了一条记录，按钮上的数字变了，刚才打的字还在。

这里没有写 `onChange`，也没用另一个 state 去保存输入框的内容。那几个字是怎么留下来的？

## 虚拟 DOM

把开发者工具切到 Elements，选中那个 `input`。在控制台里执行 `const before = $0`，再点几次按钮。回到控制台看一下 `before.isConnected`。

还是 `true`。再选中输入框，比较 `before === $0`，结果也是 `true`。输入框始终是同一个节点。

[JSX 编译后](/frontend/react/jsx/)得到一份界面描述。执行 `Counter`，会重新计算这份描述。两次返回的第一个孩子都在同一个位置，类型都是 `input`，也没改它的 `key`。React 可以复用现有节点。输入框的值就保留在这个节点里。

给它加上 `key={count}` 再跑一遍。每点一次，输入框的身份都变了，刚才输入的内容也跟着消失了。

所以我在排查“输入框怎么突然清空了”时，会先看它有没有被换掉。用随机数做 `key`、在组件里面定义另一个组件，都可能让人遇到这个问题。

## Fiber

上面说的是渲染结果。那 React 怎么知道这次执行 `Counter`，要把哪份状态交给 `useState`？

看 React DOM 的源码，会看到 `FiberNode`。每个组件实例对应的工作节点，可以和上一次提交的结果关联起来。读代码时可以先认几个字段。

| 字段 | 在这个例子里看什么 |
| --- | --- |
| `type` | 组件函数 `Counter` 或者原生标签名 |
| `child`、`sibling`、`return` | 怎么走到子节点、下一个兄弟节点和父节点 |
| `pendingProps`、`memoizedProps` | 这次传入的属性和已经处理过的属性 |
| `memoizedState` | 函数组件的 Hook 链表从这里开始 |
| `flags` | 这一轮有哪些工作需要处理 |

这是实现细节。业务里要拿到输入框，用 `ref` 就可以了。还有个区别，`Counter` 有自己的 Fiber，却没有一个叫 `Counter` 的 DOM 节点。

## 调度与优先级

如果开了 [Strict Mode](https://react.dev/reference/react/StrictMode)，开发环境里点一次，可能打印两次日志。控件上的数字加了几次呢？

还是一次。组件函数在渲染阶段执行，得出下一次界面应该是什么样。等 React 选定了这次结果，到了[提交阶段](https://react.dev/learn/render-and-commit)才把差异写入页面。只数 `console.log` 的次数，算不出来 DOM 改了几次。

换个例子。输入关键词时，一边要让输入框立即显示新字符，一边要更新一长列搜索结果。可以把控制输入框的状态同步更新，把结果列表用到的状态放进 [`startTransition`](https://react.dev/reference/react/startTransition)。下一个字符进来时，React 可以先处理新的输入，再重新计算列表。

这也是为什么发请求、写数据这类操作不能随便放在渲染过程中。一次渲染可能执行到一半就被放弃了。

## 最小堆在调度中的作用

如果继续往 `scheduler` 包里看，会遇到另一个问题。很多任务都在等，下一次应该先取哪个？

在这个[调度器的实现](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)里，还没到开始时间的任务按开始时间排。已经可以执行的任务，按过期时间排。两个队列都要频繁取最小值。为了拿到第一项，每插入一次就把整个数组重新排序，没这个必要。

假设只存一组数字，最小堆把最小的那个放在数组的第 0 项。父子节点的位置这样算。

```txt
parent(i) = Math.floor((i - 1) / 2)
left(i) = 2 * i + 1
right(i) = 2 * i + 2
```

读取堆顶是 `O(1)`。插入时从末尾往上比，取出时用最后一项补到堆顶，再往下比。这两个操作最多走过树的高度，都是 `O(log n)`。

把比较对象简化为数字，可以自己写一个试试。

```ts
class MinHeap {
  private heap: number[] = [];

  push(value: number) {
    this.heap.push(value);
    this.siftUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return undefined;
    if (this.heap.length === 1) return this.heap.pop();

    const value = this.heap[0];
    this.heap[0] = this.heap.pop()!;
    this.siftDown(0);
    return value;
  }

  peek() {
    return this.heap[0];
  }

  private siftUp(index: number) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.heap[parent] <= this.heap[index]) break;
      [this.heap[parent], this.heap[index]] = [
        this.heap[index],
        this.heap[parent],
      ];
      index = parent;
    }
  }

  private siftDown(index: number) {
    while (true) {
      const left = index * 2 + 1;
      const right = index * 2 + 2;
      let smallest = index;

      if (left < this.heap.length && this.heap[left] < this.heap[smallest]) {
        smallest = left;
      }

      if (right < this.heap.length && this.heap[right] < this.heap[smallest]) {
        smallest = right;
      }

      if (smallest === index) break;
      [this.heap[index], this.heap[smallest]] = [
        this.heap[smallest],
        this.heap[index],
      ];
      index = smallest;
    }
  }
}

const tasks = new MinHeap();
tasks.push(30);
tasks.push(10);
tasks.push(25);
console.log(tasks.peek()); // 10
console.log(tasks.pop(), tasks.pop(), tasks.pop()); // 10 25 30
```

这里的数字只代表排序依据。真正的任务还要带上回调、到期时间等信息。堆解决的是先取谁的问题。回到最开始的输入框，它能把字留下来，靠的是 React 复用了原来的 DOM 节点。
