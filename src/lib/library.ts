import { getCollection, type CollectionEntry } from 'astro:content';
import type { Note } from './catalog';

export function meta({ id, data }: CollectionEntry<'notes'>): Note {
  return { id, ...data };
}

export async function library() {
  return (await getCollection('notes'))
    .map(meta)
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

// 专题只组织阅读顺序，同一篇笔记可以出现在不同专题里。
export const series = [
  {
    slug: 'streaming',
    spine: '流式对话',
    name: '一次流式对话',
    intro: '从按下回车到页面出现第一行字，跟着一条消息走一遍。',
    ids: [
      'frontend/practice/input-entry',
      'ai/langchain/02-model-message-prompt',
      'ai/langchain/04-streaming',
      'backend/node/sse-stream',
      'frontend/practice/monitor',
    ],
  },
  {
    slug: 'langchain',
    spine: 'LangChain',
    name: '给模型接上工具和知识库',
    intro: '先跑通一次调用，再处理检索、记忆、人工确认和回归测试。',
    ids: [
      '01-langchain-positioning',
      '02-model-message-prompt',
      '03-tools-and-agent',
      '04-streaming',
      '05-retrieval-rag',
      '06-memory-and-state',
      '07-middleware-context-engineering',
      '08-guardrails-and-hitl',
      '09-observability-and-evaluation',
    ].map((id) => 'ai/langchain/' + id),
  },
  {
    slug: 'rendering',
    spine: 'React',
    name: '一次点击之后',
    intro: '从 JSX 到状态更新，看看一个数字是怎么变到页面上的。',
    ids: ['jsx', 'useState', 'rendering', 'hoc', 'zustand'].map(
      (id) => 'frontend/react/' + id
    ),
  },
  {
    slug: 'types',
    spine: 'TypeScript',
    name: '从一个对象开始学 TypeScript',
    intro: '约束几个字段，给函数写签名，再把重复出现的关系抽成类型。',
    ids: [
      'base/original_object',
      'base/literal_enum',
      'base/function_class',
      'base/built_in_types',
      'tool/structured_type_system',
      'tips/extra_property_check',
      'tool/type_safety',
      'tool/type_hierarchy',
      'tool/generic',
      'tool/type_create',
      'tool/conditional_type_infer',
    ].map((id) => 'frontend/typescript/' + id),
  },
  {
    slug: 'publish',
    spine: '包发布',
    name: '一个包是怎么发布的',
    intro: '从本地的 workspace 出发，一路追到使用方的 import。',
    ids: [
      'engineering/monorepo',
      'frontend/engineering/babel/basic',
      'frontend/engineering/rollup',
      'engineering/library',
      'engineering/npm',
    ],
  },
];

export function volumes(notes: Note[]) {
  const byId = new Map(notes.map((note) => [note.id, note]));
  return series.map(({ slug, name, intro, ids }) => ({
    slug,
    name,
    intro,
    entries: ids.map((id) => {
      const entry = byId.get(id);
      if (!entry) throw new Error('专题找不到文章 ' + id);
      return entry;
    }),
  }));
}
