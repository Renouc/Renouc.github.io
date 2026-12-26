import { getCollection } from 'astro:content';
import { meta } from '../lib/library';

export async function GET() {
  const notes = (await getCollection('notes')).map((entry) => ({
    ...meta(entry),
    text: (entry.body ?? '')
      // 搜索链接的可见文字，去掉路径和 URL，避免把其他笔记的网址当成本篇正文。
      .replace(/\[([^\]\n]+)\]\((?:https?:\/\/|\/)[^\s)]+\)/g, '$1')
      .replace(/^```\w*/gm, '')
      .replace(/[`#*|]/g, '')
      .replace(/\s+/g, ' '),
  }));
  return Response.json(notes);
}
