import type { APIRoute } from 'astro';
import { DOC_GROUPS } from '../lib/docs';
import { modelPages } from '../lib/model-pages';
import changed from '../data/lastmod.json';

// The day a model's own data last changed (scripts/lastmod.ts). The two pages that list every model change with
// the newest of them. The others say no day, since nothing keeps one for them
const days = changed as Record<string, { date: string }>;
const newest = Object.values(days).map(({ date }) => date).sort().at(-1);
const dayOf = (path: string) => (path === '/' || path === '/models/' ? newest : days[path.match(/^\/models\/(.+)\/$/)?.[1] ?? '']?.date);

// List only public, canonical HTML pages. Notes depend on a query string and review is marked noindex.
export const GET: APIRoute = ({ site }) => {
  const paths = [
    '/', '/models/', '/firmware/', '/docs/',
    ...DOC_GROUPS.flatMap((group) => group.pages.map((page) => `${page.href}/`)),
    ...modelPages.map((model) => `/models/${model.id}/`),
  ];
  const urls = paths.map((path) => {
    const url = new URL(path, site).href.replaceAll('&', '&amp;');
    const day = dayOf(path);
    return `  <url><loc>${url}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
