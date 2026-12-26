import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { href, type Note } from '../lib/catalog';
import { search, type SearchEntry } from '../lib/search';
type Article = Note & { text: string };

export default function Search({ topics }: { topics: SearchEntry[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [docs, setDocs] = useState<Article[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);
  const [shortcutLabel, setShortcutLabel] = useState('');

  function open() {
    if (document.querySelector('dialog[open]')) return;
    dialog.current?.showModal();
    loadIndex();
  }

  async function loadIndex() {
    input.current?.focus();
    // 弹窗关掉又立即打开时，继续等待同一份索引。
    if (docs || loading.current) return;
    loading.current = true;
    setFailed(false);
    try {
      const data = await fetch('/search.json');
      if (!data.ok) throw new Error();
      setDocs(await data.json());
    } catch {
      setFailed(true);
    } finally {
      loading.current = false;
    }
  }

  useEffect(() => {
    setShortcutLabel(
      /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'
    );
    function shortcut(e: KeyboardEvent) {
      if (
        !e.isComposing &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault();
        dialog.current?.open ? dialog.current.close() : open();
      }
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [docs]);
  const { matches, marker, status } = search(
    docs ? [...topics, ...docs] : [],
    query
  );
  function highlight(text: string) {
    return text
      .split(marker)
      .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
  }
  return (
    <>
      <button
        type="button"
        className="icon open-search"
        disabled={!shortcutLabel}
        aria-label="搜索文章和专题"
        aria-keyshortcuts="Meta+k Control+k"
        title={
          shortcutLabel
            ? '搜索文章和专题 (' + shortcutLabel + ')'
            : '搜索文章和专题'
        }
        onClick={open}
      >
        <Icon name="search" size={20} />
      </button>
      <dialog
        className="search-dialog panel"
        ref={dialog}
        onClose={() => setQuery('')}
        aria-label="搜索文章和专题"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div>
          <search>
            <label htmlFor="query">
              <Icon name="search" />
              <span className="sr">搜索文章和专题</span>
            </label>
            <input
              ref={input}
              id="query"
              type="search"
              name="q"
              value={query}
              autoCapitalize="off"
              spellCheck={false}
              placeholder="搜索文章、专题或正文…"
              enterKeyHint="search"
              onChange={(e) => {
                dialog.current?.scrollTo(0, 0);
                setQuery(e.target.value);
              }}
              onKeyDown={(e) => {
                // 部分输入法在最后一次确认时会先结束 composition，再派发回车。
                if (
                  e.nativeEvent.isComposing ||
                  Reflect.get(e.nativeEvent, 'keyCode') === 229
                )
                  return;
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  dialog.current?.close();
                }
                if (e.key === 'Enter' && matches[0])
                  window.location.assign(href(matches[0].note));
                if (e.key === 'ArrowDown' && matches.length) {
                  e.preventDefault();
                  dialog.current?.querySelector('a')?.focus();
                }
              }}
            />
            <button
              className="cancel"
              aria-label="取消搜索"
              onClick={() => dialog.current?.close()}
            >
              取消
            </button>
          </search>
          <div
            className="matches"
            onKeyDown={(e) => {
              if (!(e.target instanceof HTMLAnchorElement)) return;
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
              e.preventDefault();
              const next =
                e.key === 'ArrowDown'
                  ? e.target.nextElementSibling
                  : e.target.previousElementSibling;
              if (next instanceof HTMLAnchorElement) next.focus();
              else if (e.key === 'ArrowUp') {
                dialog.current?.scrollTo(0, 0);
                input.current?.focus();
              }
            }}
          >
            {failed ? (
              <div role="alert" className="suggestions">
                暂时无法载入搜索内容。
                <button type="button" onClick={loadIndex}>
                  重新加载
                </button>
                <a href="/articles/">浏览全部文章</a>
              </div>
            ) : !query.trim() ? (
              <div className="suggestions">
                试试这些关键词{' '}
                {['React', 'RAG', 'TypeScript', 'Node.js'].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      setQuery(k);
                      input.current?.focus();
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
            ) : !docs ? (
              <p>正在读取笔记…</p>
            ) : (
              <>
                <p role="status">
                  {matches.length
                    ? '找到 ' + status
                    : '没有找到结果，换个词试试。'}
                </p>
                {matches.map(({ note, snippet, label }) => (
                  <a key={note.id} href={href(note)}>
                    <small>{highlight(label)}</small>
                    <strong>{highlight(note.title)}</strong>
                    <span>{highlight(snippet)}</span>
                  </a>
                ))}
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
