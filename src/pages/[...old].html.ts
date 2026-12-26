import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';

// VitePress 的无后缀文章也曾以 .html 形式被分享。
export async function getStaticPaths() {
  return (await getCollection('notes'))
    .filter((n) => !n.filePath?.endsWith('/index.md'))
    .map((n) => ({ params: { old: n.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const url = '/' + params.old + '/';
  return new Response(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>文章已迁移</title><link rel="canonical" href="${url}"><script>location.replace('${url}'+location.search+location.hash)</script><meta http-equiv="refresh" content="0;url=${url}"><a href="${url}">继续阅读</a></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
};
