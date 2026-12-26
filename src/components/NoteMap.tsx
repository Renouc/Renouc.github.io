import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { href, type Note } from '../lib/catalog';
import Icon from './Icon';

type Entry = Pick<Note, 'id' | 'category' | 'title'>;

interface Props {
  notes: Entry[];
  initialId: string;
  children: ReactNode;
}

export default function NoteMap({ notes, initialId, children }: Props) {
  const [active, setActive] = useState(
    () => notes.find((note) => note.id === initialId) ?? notes[0]
  );
  const [preview, setPreview] = useState<Entry | null>(null);
  const [ready, setReady] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const pinned = useRef(false);

  useEffect(() => {
    // 后退时，浏览器可能已恢复单选框，但 React 正在重新挂载。
    const restore = () => {
      const id =
        grid.current?.querySelector<HTMLInputElement>('input:checked')?.value;
      const restored = notes.find((n) => n.id === id);
      if (restored) setActive(restored);
      setPreview(null);
      pinned.current = false;
    };
    restore();
    setReady(true);
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [notes]);

  function navigate(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      event.preventDefault();
      location.assign(href(notes[index]));
      return;
    }
    if (
      !grid.current ||
      !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)
    )
      return;
    event.preventDefault();
    // WebKit 原生横移会丢失可见焦点。左右仍首尾相接，上下保留所在列。
    let next: number;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      next = (index + step + notes.length) % notes.length;
    } else {
      const columns = getComputedStyle(grid.current).gridTemplateColumns.split(
        ' '
      ).length;
      next = index + (event.key === 'ArrowUp' ? -columns : columns);
    }
    const cell = grid.current.querySelectorAll('input')[next];
    if (cell) {
      cell.focus();
      cell.click();
    }
  }

  return (
    <section className="tile note-map visits" aria-label="文章索引">
      <a className="map-heading" href="/articles/">
        <h2>文章索引</h2>
        <small>{active.category}</small>
        <span>
          {notes.length} 篇 <Icon name="arrow" size={16} />
        </span>
      </a>
      <div
        className="squares"
        ref={grid}
        inert={!ready}
        role="radiogroup"
        aria-label="每格一篇，选中后打开下方标题，或按回车阅读"
        onPointerLeave={() => {
          pinned.current = false;
          setPreview(null);
        }}
      >
        {notes.map((note, index) => (
          <input
            type="radio"
            name="note"
            key={note.id}
            value={note.id}
            data-category={note.category}
            aria-label={note.title}
            checked={active.id === note.id}
            onPointerEnter={(event) => {
              if (!pinned.current && event.pointerType === 'mouse')
                setPreview(note);
            }}
            onKeyDown={(event) => navigate(event, index)}
            onClick={(event) => {
              pinned.current = event.detail > 0;
              setPreview(null);
            }}
            onChange={() => {
              setPreview(null);
              setActive(note);
            }}
          />
        ))}
      </div>
      {preview && preview !== active && (
        <div className="map-preview" aria-hidden="true">
          <span>{preview.title}</span>
          <small>点击选中</small>
        </div>
      )}
      <a className="map-note" href={href(active)} aria-live="polite">
        <span className="map-title">{active.title}</span>
        {children}
        <Icon name="arrow" size={16} />
      </a>
    </section>
  );
}
