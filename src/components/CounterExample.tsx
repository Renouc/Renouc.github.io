import { useEffect, useState } from 'react';

export default function CounterExample() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [value, setValue] = useState(0);
  const [updated, setUpdated] = useState(0);

  function run() {
    for (let i = 0; i < 3; i++) {
      setValue(value + 1);
      setUpdated((prev) => prev + 1);
    }
  }

  function reset() {
    setValue(0);
    setUpdated(0);
  }

  return (
    <section className="counter-example" aria-label="对比两种状态更新方式">
      <div aria-live="polite" aria-atomic="true">
        <p>
          <code>setCount(count + 1)</code>
          <output>{value}</output>
        </p>
        <p>
          <code>setCount(prev =&gt; prev + 1)</code>
          <output>{updated}</output>
        </p>
      </div>
      <button type="button" onClick={run} disabled={!ready}>
        各执行三次
      </button>
      <button type="button" onClick={reset} disabled={value === 0}>
        重置
      </button>
    </section>
  );
}
