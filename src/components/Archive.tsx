import { useEffect, useState } from 'react';
import { categories, seriesHref, type Note } from '../lib/catalog';
import Icon from './Icon';

export default function Archive({
  notes,
  filter = false,
  series,
}: {
  notes: Note[];
  filter?: boolean;
  series?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!filter) return;
    const sync = () => {
      const active = new URLSearchParams(location.search).get('category');
      setSelected(categories.find((c) => c === active) ?? '全部');
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [filter]);
  function change(cat: string) {
    setSelected(cat);
    const url = new URL(location.href);
    if (cat === '全部') url.searchParams.delete('category');
    else url.searchParams.set('category', cat);
    history.replaceState(null, '', url);
  }
  const visible =
    !selected || selected === '全部'
      ? notes
      : notes.filter((n) => n.category === selected);
  return (
    <>
      {filter && (
        <div className="filters" role="group" aria-label="文章分类">
          {['全部', ...categories].map((cat) => (
            <button
              key={cat}
              onClick={() => change(cat)}
              disabled={selected === null}
              aria-pressed={(selected ?? '全部') === cat}
            >
              {cat}
            </button>
          ))}
          <small role="status">{visible.length} 篇</small>
        </div>
      )}
      <ol className="rows">
        {visible.map((n, i) => (
          <li key={n.id}>
            {series ? (
              <span className="index-no">{String(i + 1).padStart(2, '0')}</span>
            ) : (
              <time dateTime={n.date}>{n.date.replaceAll('-', '.')}</time>
            )}
            <a href={seriesHref(n, series)}>{n.title}</a>
            <span className="topic">{n.topic}</span>
            <details>
              <summary aria-label={'导读 · ' + n.title} title="展开导读">
                <Icon name="down" size={18} />
              </summary>
              <p>{n.summary}</p>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
