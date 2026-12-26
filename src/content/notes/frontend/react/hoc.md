---
title: "用高阶组件统一处理 loading"
summary: "给几个列表加上同一段加载逻辑。看一眼包装前后传入的 props，就知道哪些逻辑可以抽出来。"
category: "前端开发"
topic: "React"
date: "2025-09-16"
---

用户列表和文章列表都要在请求期间显示加载状态。把这段判断写进列表里，两个组件就各自多了一份和数据展示无关的逻辑。

## 先写一个只负责展示的列表

```jsx
function UserList({ users }) {
  return (
    <ul>
      {users.map(user => <li key={user.id}>{user.name}</li>)}
    </ul>
  );
}
```

这里连 `isLoading` 这个参数都没有。把判断放到外面，就能得到一个可以复用的包装函数。

```jsx
function withLoading(Component) {
  return function WithLoading({ isLoading, ...props }) {
    if (isLoading) return <p role="status">正在加载…</p>;
    return <Component {...props} />;
  };
}

const Users = withLoading(UserList);
```

这个函数接收组件，再返回一个新组件。通常把这类函数叫作高阶组件。`isLoading` 由外层消费，剩下的参数原样传给 `UserList`。

## 组件在哪里创建

```jsx
function Page({ loading, users }) {
  return <Users isLoading={loading} users={users} />;
}
```

注意 `withLoading(UserList)` 写在 `Page` 外面。如果每次执行 `Page` 都重新创建一个组件，React 看到的组件类型会发生变化，里面的本地状态也可能被重置。

还有一个细节。上面的实现会在加载时卸载整个列表。首次加载通常没问题，如果只是刷新列表，用户刚输入的内容还得保留，就让列表继续挂载，在旁边显示更新状态。

## 换成 Hook 呢

如果只需要共享请求状态，组件各自决定加载时显示什么，可以把请求逻辑放进自定义 Hook。如果连加载期间渲染哪个组件都相同，外面这一层包装仍然很直观。
