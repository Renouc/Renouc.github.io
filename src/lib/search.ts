import type { Note } from './catalog';

export type SearchEntry = Pick<Note, 'id' | 'title' | 'topic' | 'summary'> & {
  category: string;
  text?: string;
  count?: number;
};

function wordPattern(word: string) {
  // 常用缩写也能找到专题。其余词保留字面量，包括 .ts 和 C++。
  if (word === 'ts') return /(?:typescript|\bts\b)/iu;
  if (word === 'js') return /(?:javascript|\bjs\b)/iu;
  const literal = word.replace(/[.*+?^${}()|[\]\\]/g, (char) => '\\' + char);
  // 避免 RAG 命中 Storage。
  return new RegExp(
    /^[a-z]{1,3}$/.test(word) ? '\\b' + literal : literal,
    'iu'
  );
}

export function search(entries: SearchEntry[], query: string) {
  const words = [
    ...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean)),
  ];
  const terms = words.map((word) => ({ word, re: wordPattern(word) }));
  const marker = new RegExp(
    '(' + terms.map(({ re }) => re.source).join('|') + ')',
    'iu'
  );
  const matches = !terms.length
    ? []
    : entries
        .flatMap((note) => {
          const slug = note.id.split('/').at(-1)!;
          const title = note.title.toLowerCase();
          const text = note.text ?? '';
          let score = 0;
          let start = -1;
          let matchedSlug = false;
          for (const { word, re } of terms) {
            if (title === word || slug.toLowerCase() === word) score += 8;
            const tag = note.topic.match(re)?.[0];
            // 搜 JS 时，完整匹配的 JavaScript 标签排在 Node.js 前面。
            if (tag) score += note.count ? 6 : tag === note.topic ? 5 : 4;
            else if (re.test(title)) score += 3;
            else if (re.test(note.category) || re.test(note.summary))
              score += 1;
            else if (re.test(slug)) matchedSlug = true;
            else {
              const index = text.search(re);
              if (index < 0) return [];
              if (start < 0) start = Math.max(0, index - 20);
            }
          }
          const label = [
            note.category,
            note.topic,
            matchedSlug ? slug : '',
            note.count ? note.count + ' 篇' : '',
          ]
            .filter(Boolean)
            .join(' · ');
          const snippet =
            start < 0
              ? note.summary
              : (start ? '…' : '') +
                text.slice(start, start + 100) +
                (start + 100 < text.length ? '…' : '');
          return [{ note, score, snippet, label }];
        })
        .sort((a, b) => b.score - a.score);
  const topics = matches.filter((hit) => hit.note.count).length;
  const articles = matches.length - topics;
  const status = [
    topics ? topics + ' 个专题' : '',
    articles ? articles + ' 篇笔记' : '',
  ]
    .filter(Boolean)
    .join('，');
  return { matches, marker, status };
}
