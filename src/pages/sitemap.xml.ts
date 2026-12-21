import type { APIRoute } from 'astro';
import { DOC_GROUPS } from '../lib/docs';
import { modelPages } from '../lib/model-pages';

// List only public, canonical HTML pages. Notes depend on a query string and review is marked noindex.
export const GET: APIRoute = ({ site }) => {
  const paths = [
    '/', '/models/', '/firmware/', '/docs/',
    ...DOC_GROUPS.flatMap((group) => group.pages.map((page) => `${page.href}/`)),
    ...modelPages.map((model) => `/models/${model.id}/`),
  ];
  const urls = paths.map((path) => {
    const url = new URL(path, site).href.replaceAll('&', '&amp;');
    return `  <url><loc>${url}</loc></url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
