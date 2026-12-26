export const categories = [
  '前端开发',
  '类型系统',
  'AI 应用',
  '服务端',
  '工程实践',
] as const;
export type Category = (typeof categories)[number];
export type Note = {
  id: string;
  title: string;
  category: Category;
  topic: string;
  date: string;
  summary: string;
};
export const href = (note: Pick<Note, 'id'>) => '/' + note.id + '/';

export const seriesHref = (note: Note, series?: string) =>
  href(note) + (series ? '?series=' + encodeURIComponent(series) : '');
