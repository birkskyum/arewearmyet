// Run after pnpm build. Use the emitted HTML so a new route or a client-only link cannot
// disappear from the site's navigation unnoticed.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const origin = 'https://arewearmyet.com';
const read = (path: string) => readFileSync('dist' + path, 'utf8');
const paths = globSync('**/index.html', { cwd: 'dist' })
  .map((file) => '/' + file.slice(0, -'index.html'.length))
  .filter((path) => !['/review/', '/note/'].includes(path));
const models = paths.filter((path) => path.startsWith('/models/') && path !== '/models/');

test('robots advertises a sitemap containing each canonical public page once', () => {
  assert.ok(read('/robots.txt').includes(`Sitemap: ${origin}/sitemap.xml`));
  const urls = [...read('/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(urls.sort(), paths.map((path) => origin + path).sort());
});

test('the home page and directory expose the models without running JavaScript', () => {
  const home = read('/index.html');
  assert.ok(Buffer.byteLength(home) < 2_000_000, 'Keep the home page below the Googlebot fetch limit');
  assert.match(home, /<a [^>]*href="\/models\/"/);
  assert.match(home, /<a [^>]*href="\/models\/[^/"]+\/"/);
  const links = [...read('/models/index.html').matchAll(/<a [^>]*href="(\/models\/[^/"]+\/)"/g)].map((m) => m[1]);
  assert.deepEqual(links.sort(), models.sort());
  const board = home.match(/href="(\/data\/board-[a-f0-9]+\.json)"/);
  assert.ok(board);
  const { tables } = JSON.parse(read(board[1]));
  const rows = Object.values(tables).flat() as { href: string }[];
  assert.deepEqual(rows.map((row) => row.href).sort(), models.sort());
});

test('titles are distinct and structured data points to canonical URLs', () => {
  const titles = new Set<string>();
  for (const path of paths) {
    const html = read(path + 'index.html');
    assert.ok(html.includes(`rel="canonical" href="${origin}${path}"`), path);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), `Missing or duplicate title on ${path}`);
    titles.add(title);
    const script = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
    assert.ok(script, path);
    const schema = JSON.parse(script[1]);
    if (path === '/') {
      assert.equal(schema['@type'], 'WebSite');
      assert.equal(schema.url, origin + '/');
      continue;
    }
    assert.equal(schema['@type'], 'BreadcrumbList', path);
    const trail = schema.itemListElement.map((item: { item: string }) => item.item);
    assert.equal(trail[0], origin + '/');
    assert.equal(trail.at(-1), origin + path);
    if (models.includes(path)) {
      assert.match(title, /Linux Support/);
      assert.equal(trail[1], origin + '/models/');
    }
  }
});

test('every page describes itself in its own words, short enough for a search result', () => {
  const seen = new Map<string, string>();
  for (const path of paths) {
    const description = read(path + 'index.html').match(/<meta name="description" content="([^"]+)"/)?.[1].replaceAll('&#34;', '"').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
    assert.ok(description, `No description on ${path}`);
    assert.ok(!seen.has(description), `${path} is described like ${seen.get(description)}`);
    seen.set(description, path);
    if (models.includes(path)) assert.ok(description.length <= 160, `${path} has ${description.length} characters`);
  }
});

test('the sitemap says the day each model last changed, and none for pages nothing keeps a day for', () => {
  const entries = [...read('/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)];
  const days = new Map(entries.map(([, url, day]) => [url.slice(origin.length), day]));
  const today = new Date().toISOString().slice(0, 10);
  for (const path of models) assert.ok(/^\d{4}-\d\d-\d\d$/.test(days.get(path) ?? '') && days.get(path)! <= today, `${path} has the day ${days.get(path)}`);
  const newest = models.map((path) => days.get(path)!).sort().at(-1);
  assert.equal(days.get('/'), newest);
  assert.equal(days.get('/models/'), newest);
  assert.equal(days.get('/firmware/'), undefined);
});

test('only files with a hash in their name are used without asking first, and a 404 is not kept for long', () => {
  const headers = read('/_headers');
  for (const [, age] of headers.matchAll(/max-age=(\d+)/g)) assert.ok(Number(age) <= 600, 'The rule also applies to a 404');
  const rules = headers.split('\n').filter((line) => line.startsWith('/'));
  assert.deepEqual(rules, ['/_astro/*', '/data/board-*']);
  for (const file of globSync('_astro/**/*.*', { cwd: 'dist' })) assert.match(file, /\.[\w-]{8,}\.\w+$/, file);
});
