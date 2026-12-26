import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { performer, scenes } from '../src/lib/mascot.ts';
import { search } from '../src/lib/search.ts';

test('内容能在搜索和文章列表中找到，原有路径仍有静态文件', () => {
  const docs = JSON.parse(readFileSync('dist/search.json', 'utf8'));
  const archive = readFileSync('dist/articles/index.html', 'utf8');
  const sources = readdirSync('src/content/notes', { recursive: true }).filter(
    (p) => p.endsWith('.md')
  );
  assert.equal(docs.length, sources.length);
  for (const note of docs) {
    assert.doesNotMatch(note.text, /\]\((?:https?:\/\/|\/)/, note.id);
  }
  for (const file of sources) {
    const route = file.replaceAll('\\', '/').replace(/(?:\/index)?\.md$/, '');
    assert.ok(
      docs.some((n) => n.id === route),
      route
    );
    assert.ok(archive.includes('href="/' + route + '/"'), route);
    assert.ok(existsSync('dist/' + route + '/index.html'), route);
    assert.ok(existsSync('dist/' + file.replace(/\.md$/, '.html')), file);
  }
});
test('构建后的站内链接、资源和目录锚点有效', () => {
  for (const page of readdirSync('dist', { recursive: true }).filter((p) =>
    p.endsWith('.html')
  )) {
    const html = readFileSync(join('dist', page), 'utf8');
    for (const [, url] of html.matchAll(/(?:href|src)="([/#][^"]*)"/g)) {
      if (url.startsWith('#')) {
        if (url.length > 1)
          assert.ok(
            html.includes('id="' + decodeURIComponent(url.slice(1)) + '"'),
            page + ' ' + url
          );
        continue;
      }
      if (url.startsWith('//')) continue;
      const route = decodeURIComponent(
        new URL(url, 'http://localhost').pathname
      );
      assert.ok(
        existsSync(
          join('dist', route, route.endsWith('/') ? 'index.html' : '')
        ),
        page + ' ' + url
      );
    }
  }
});
test('旧书签对应现有章节或原稿行号', () => {
  const map = JSON.parse(readFileSync('src/lib/legacy-sections.json', 'utf8'));
  for (const [id, aliases] of Object.entries(map)) {
    const html = readFileSync(join('dist', id, 'index.html'), 'utf8');
    assert.ok(html.includes('data-bookmarks='), id);
    for (const [old, value] of Object.entries(aliases)) {
      const valid =
        typeof value === 'number'
          ? Number.isInteger(value) && value > 0
          : html.includes('id="' + value + '"');
      assert.ok(valid, id + '#' + old);
    }
  }
});

test('上一篇、下一篇与进入时选择的专题一致', () => {
  const root = 'dist/topics';
  const list = readdirSync(root, { withFileTypes: true }).filter((d) =>
    d.isDirectory()
  );
  assert.ok(list.length > 0);
  for (const { name } of list) {
    const html = readFileSync(join(root, name, 'index.html'), 'utf8');
    const entries = [
      ...html.matchAll(/<a href="(\/[^"]+?\?series=[^"]+)"/g),
    ].map((m) => m[1]);
    assert.ok(entries.length > 1, name);
    assert.equal(new Set(entries).size, entries.length, name);
    entries.forEach((url, i) => {
      const { pathname, searchParams } = new URL(url, 'http://localhost');
      assert.equal(searchParams.get('series'), name);
      const page = readFileSync(join('dist', pathname, 'index.html'), 'utf8');
      const nav = [
        ...page.matchAll(
          /<nav [^>]*data-series="([^"]+)"[^>]*>([\s\S]*?)<\/nav>/g
        ),
      ].find((m) => m[1] === name);
      assert.ok(nav, url);
      const members = nav[0].match(/data-members="([^"]+)"/)?.[1].split(' ');
      assert.deepEqual(
        members,
        entries.map((item) => item.split('?')[0]),
        '正文互链范围 ' + url
      );
      const links = [...nav[2].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(
        links,
        [entries[i - 1], entries[i + 1]].filter(Boolean),
        url
      );
    });
  }
});

test('分类内按列表顺序翻篇，直接打开文章也能原路返回', () => {
  const docs = JSON.parse(readFileSync('dist/search.json', 'utf8'));
  const archive = readFileSync('dist/articles/index.html', 'utf8');
  const order = [...archive.matchAll(/<\/time><a href="\/([^"]+)\/"/g)].map(
    (m) => m[1]
  );
  assert.equal(order.length, docs.length);
  const category = new Map(docs.map((d) => [d.id, d.category]));
  for (const id of order) {
    const group = order.filter(
      (other) => category.get(id) === category.get(other)
    );
    const i = group.indexOf(id);
    const html = readFileSync(join('dist', id, 'index.html'), 'utf8');
    const nav = html.match(
      /<nav class="neighbors"(?![^>]*data-series)[^>]*>([\s\S]*?)<\/nav>/
    );
    assert.ok(nav, id);
    const urls = [...nav[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(
      urls,
      [group[i - 1], group[i + 1]]
        .filter(Boolean)
        .map((entry) => '/' + entry + '/'),
      id
    );
  }
});

test('搜索能区分专题、文章、分类和缩写，保留特殊字符', () => {
  const docs = JSON.parse(readFileSync('dist/search.json', 'utf8'));
  const topic = {
    id: 'topics/rendering',
    title: '一次点击之后',
    topic: 'React',
    category: '专题',
    summary: '从 JSX 到状态更新',
    count: 5,
  };
  const entries = [topic, ...docs];
  for (const q of [topic.title, 'react']) {
    assert.equal(search(entries, q).matches[0]?.note.id, topic.id, q);
  }
  for (const [q, id] of Object.entries({
    'React JSX': 'frontend/react/jsx',
    '中文 输入法': 'frontend/practice/input-entry',
    useState: 'frontend/react/useState',
    国际化: 'frontend/practice/i18n',
    前端监控: 'frontend/practice/monitor',
    文件系统: 'backend/node/filesystem',
    下划线动画: 'frontend/practice/underline-animation',
    类型安全: 'frontend/typescript/tool/type_safety',
  }))
    assert.equal(search(entries, q).matches[0]?.note.id, id, q);
  assert.equal(search(entries, 'TS').matches[0]?.note.topic, 'TypeScript');
  assert.equal(search(entries, 'JS').matches[0]?.note.topic, 'JavaScript');
  assert.match(search(entries, '类型系统').matches[0].label, /类型系统/);
  assert.match(search(entries, 'useState').matches[0].label, /useState/);
  const sample = [
    {
      id: 'demo',
      title: 'Storage',
      summary: 'C++ .ts []',
      category: 'Demo',
      topic: 'Demo',
    },
  ];
  assert.equal(search(sample, 'RAG').matches.length, 0);
  assert.equal(search(sample, 'C++ [] .ts').matches.length, 1);
  assert.equal(search(entries, '   ').matches.length, 0);
});

test('交互脚本就绪前保留静态阅读入口，避免点到未绑定的控件', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  const about = readFileSync('dist/about/index.html', 'utf8');
  const archive = readFileSync('dist/articles/index.html', 'utf8');
  const story = readFileSync('dist/frontend/react/useState/index.html', 'utf8');
  assert.match(home, /class="squares"[^>]*\binert\b/);
  assert.match(home, /class="map-note"[^>]+href="\/[^"]+\/"/);
  assert.match(home, /class="icon open-search"[^>]*\bdisabled\b/);
  for (const page of [home, about]) {
    assert.match(
      page,
      /<button[^>]*\bhidden\b[^>]*aria-label="和青蛙帽打个招呼"/
    );
  }
  assert.match(archive, /class="filters"[^>]*><button[^>]*\bdisabled\b/);
  assert.doesNotMatch(archive, /class="random-note"[^>]*data-notes=/);
  assert.match(
    story,
    /class="counter-example"[\s\S]*?<button[^>]*\bdisabled\b/
  );
  assert.match(story, /href="#contents">跳到本文目录/);
});

test('同一篇 TypeScript 笔记中的代码可以一起通过严格检查', () => {
  const root = 'src/content/notes/frontend/typescript';
  const settings = {
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    types: [],
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
  };
  const host = ts.createCompilerHost(settings);
  const original = host.getSourceFile.bind(host);
  const examples = new Map();
  for (const file of readdirSync(root, { recursive: true }).filter((f) =>
    f.endsWith('.md')
  )) {
    const md = readFileSync(join(root, file), 'utf8');
    const snippets = [...md.matchAll(/```ts\n([\s\S]*?)\n```/g)].map(
      (match) => match[1]
    );
    if (snippets.length)
      examples.set(file + '.ts', 'export {};\n' + snippets.join('\n'));
  }
  host.getSourceFile = (name, version, ...args) =>
    examples.has(name)
      ? ts.createSourceFile(name, examples.get(name), version, true)
      : original(name, version, ...args);
  const program = ts.createProgram([...examples.keys()], settings, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, host));
});

test('首页首屏样式和湖景随 HTML 一起返回', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  assert.doesNotMatch(home, /<link\b[^>]*\brel="stylesheet"/);
  assert.match(home, /\.landscape\s*\{[^}]*url\(["']?data:image\/svg\+xml/);
});

test('首页和关于页只预加载水面角色，文章页不预加载图集', () => {
  const pages = ['index.html', 'about/index.html', 'articles/index.html'];
  for (const page of pages) {
    const html = readFileSync(join('dist', page), 'utf8');
    const head = html.split('</head>')[0];
    const pond = html.match(/<image id="pond-sheet" href="([^"]+)"/)?.[1];
    const images = [...head.matchAll(/<link\b[^>]*rel="preload"[^>]*>/g)]
      .map(([tag]) => tag.match(/href="([^"]+\.webp)"/)?.[1])
      .filter(Boolean);
    assert.equal(Boolean(pond), page !== 'articles/index.html', page);
    assert.deepEqual(images, pond ? [pond] : [], page);
  }
});

test('首页索引覆盖所有文章，随机阅读只保留在纯文字文章列表', () => {
  const home = readFileSync('dist/index.html', 'utf8').split('</head>')[1];
  const archive = readFileSync('dist/articles/index.html', 'utf8');
  const docs = JSON.parse(readFileSync('dist/search.json', 'utf8'));
  assert.doesNotMatch(home, /random-note|随机读一篇|data-notes=|欸，立住了/);
  assert.match(home, /<div class="tile tokens" aria-hidden="true"><\/div>/);
  assert.match(archive, /<button [^>]*class="random-note"[^>]*>/);
  assert.equal(
    [...home.matchAll(/<input [^>]*type="radio"/g)].length,
    docs.length
  );
  const rows = archive.match(/<ol class="rows">([\s\S]*?)<\/ol>/)[1];
  assert.doesNotMatch(rows, /<(?:picture|img)\b/);
  const latest = rows.match(/<a href="([^"]+)"/)[1];
  const feature = home.match(/<a class="[^"]*\bfeature\b[^"]*" href="([^"]+)"/);
  assert.equal(feature?.[1], latest);
  assert.match(home, /<a class="tile feature" href="[^"]+">/);
  assert.doesNotMatch(home, /data-scene="(?:coin|write)"/);
});

test('只有 GitHub 卡片搭边，五处角色和气泡不重复朗读', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  const profile = home.match(
    /<a [^>]*href="https:\/\/github.com\/Renouc"[^>]*>([\s\S]*?)<\/a>/
  );
  assert.match(profile[1], /class="visitor"[\s\S]*class="grip"/);
  assert.match(
    profile[1],
    /class="visitor" aria-hidden="true"[^>]*>[\s\S]*class="aside"/
  );
  assert.equal([...home.matchAll(/class="grip"/g)].length, 1);
  assert.doesNotMatch(home, /frog-outline|empty-pond/);
  for (const name of ['boat', 'visitor', 'sleuth', 'nap', 'bookworm']) {
    const illustration = [
      ...home.matchAll(/<(?:svg|span) class="([^"]+)"[^>]*>/g),
    ].filter((m) => m[1] === name);
    assert.equal(illustration.length, 1, name);
    assert.match(illustration[0][0], /aria-hidden="true"/);
  }
});

test('五个角色依序绘制整幅原画，动作不越界，停下后可独立绘制', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  const mounted = Array.from(
    home.matchAll(/<canvas [^>]*data-scene="([^"]+)"/g),
    (m) => m[1]
  );
  assert.deepEqual(mounted.sort(), [
    'detective',
    'github',
    'listen',
    'sail',
    'shelf',
  ]);
  assert.deepEqual(mounted, Object.keys(scenes).sort());

  const { poses } = JSON.parse(
    readFileSync('src/assets/mascot/parts.json', 'utf8')
  );
  assert.deepEqual(mounted, Object.keys(poses).sort());
  // 记录绘图指令，不依赖不同平台的像素插值。允许停顿，但不能漏掉人物原画。
  const noop = () => {};
  let calls = [];
  const draw = performer(
    {
      save: noop,
      restore: noop,
      clip: noop,
      rect: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      closePath: noop,
      translate: noop,
      rotate: noop,
      drawImage: (_, ...args) => calls.push(args),
    },
    null
  );

  for (const name of mounted) {
    const [width, height, duration] = scenes[name];
    const expected = poses[name];
    const keys = new Set(expected.map(([x, y]) => x + ',' + y));
    const at = (time) => {
      calls = [];
      draw[name](time);
      assert.ok(calls.length && calls.flat().every(Number.isFinite), name);
      return calls;
    };
    const last = at(1);
    const seen = [];
    const steps = Math.ceil((duration * 60) / 1000);
    for (let i = 0; i <= steps; i++) {
      const frame = at(i / steps);
      const bodies = frame.filter(([x, y]) => keys.has(x + ',' + y));
      assert.equal(bodies.length, 1, name + ' 每次只应绘制一幅完整人物');
      const [body] = bodies;
      const [, , , , x, y, w, h] = body;
      assert.ok(
        x >= 0 && y >= 0 && x + w <= width && y + h <= height,
        name + ' 人物越界'
      );
      if (seen.at(-1)?.[0] !== body[0] || seen.at(-1)?.[1] !== body[1])
        seen.push(body);
    }
    assert.deepEqual(seen, expected, name + ' 的原画顺序或落点错误');
    assert.deepEqual(calls, last, name + ' 的终点必须可以单独绘制');
  }
});

test('首页书脊可以直达每个专题，音乐和雨声均由访客主动加载', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  const books = home.match(/<div class="books">([\s\S]*?)<\/div>/)[1];
  const slugs = readdirSync('dist/topics', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  assert.deepEqual(
    [...books.matchAll(/href="\/topics\/([^/]+)\/"/g)].map((m) => m[1]).sort(),
    slugs.sort()
  );
  const labels = [
    ...books.matchAll(/aria-label="([^"]+)"[^>]*>\s*<span>([^<]+)<\/span>/g),
  ];
  assert.equal(labels.length, slugs.length);
  for (const [, name, spine] of labels) assert.ok(name.includes(spine), name);
  const tracks = home.match(/<audio\b[^>]*>/g);
  assert.equal(tracks.length, 2);
  const files = ['paper-boat.mp3', 'rain.mp3'];
  for (const [i, track] of tracks.entries()) {
    assert.match(track, /preload="none"/);
    assert.doesNotMatch(track, /\bautoplay\b/);
    assert.equal(track.match(/src="\/([^"]+)"/)[1], files[i]);
    assert.ok(readFileSync('dist/' + files[i]).length > 0);
  }
  assert.match(home, /aria-label="播放纸船夜航"/);
  assert.match(home, /aria-label="切换到窗边雨声"/);
});
