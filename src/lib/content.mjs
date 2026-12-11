import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { listFiles, slugify, toDate, countWords, interpolate } from './util.mjs';

const RESERVED = new Set(['category', 'assets', 'feed.xml', 'sitemap.xml', 'robots.txt', 'ads.txt', '404', 'states', 'zip', 'this-week']);

function readDoc(file, vars) {
  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  const slug = String(data.slug || path.basename(file, '.md'));
  if (!data.title) throw new Error(`${file}: front matter needs a "title"`);
  if (slug !== slugify(slug)) throw new Error(`${file}: slug "${slug}" must be lowercase letters, numbers and dashes`);
  if (RESERVED.has(slug)) throw new Error(`${file}: slug "${slug}" is reserved`);
  const faq = Array.isArray(data.faq)
    ? data.faq.map((f) => ({ q: interpolate(String(f.q || ''), vars), a: interpolate(String(f.a || ''), vars) })).filter((f) => f.q && f.a)
    : [];
  const body = interpolate(content, vars);
  return {
    file,
    slug,
    url: `/${slug}/`,
    title: interpolate(String(data.title), vars),
    seoTitle: data.seoTitle ? interpolate(String(data.seoTitle), vars) : '',
    description: interpolate(String(data.description || ''), vars).trim(),
    date: toDate(data.date),
    updated: toDate(data.updated),
    category: data.category ? String(data.category) : '',
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    tool: data.tool ? String(data.tool) : '',
    featured: Boolean(data.featured),
    draft: Boolean(data.draft),
    noindex: Boolean(data.noindex),
    noads: Boolean(data.noads),
    image: data.image ? String(data.image) : '',
    art: data.art ? String(data.art) : '',
      photoKey: data.photo ? String(data.photo) : '',
    faq,
    body,
    words: countWords(body) + faq.reduce((n, f) => n + countWords(f.q) + countWords(f.a), 0),
  };
}

/**
 * Load articles and pages.
 * Drafts and future-dated articles are published only with { dev: true }.
 */
export function loadContent(root, cfg, { dev = false, now = new Date() } = {}) {
  const today = now.toISOString().slice(0, 10);
  const vars = { site: cfg.site, year: now.getUTCFullYear(), today };

  const all = listFiles(path.join(root, 'content', 'articles'), '.md').map((f) => readDoc(f, vars));
  for (const a of all) {
    if (!a.date) throw new Error(`${a.file}: front matter needs a valid "date" (YYYY-MM-DD)`);
    a.updated = a.updated && a.updated > a.date ? a.updated : a.date;
    a.categorySlug = a.category ? slugify(a.category) : '';
    a.scheduled = a.date > now;
  }
  const articles = all
    .filter((a) => dev || (!a.draft && !a.scheduled))
    .sort((a, b) => b.date - a.date || a.title.localeCompare(b.title));

  const pages = listFiles(path.join(root, 'content', 'pages'), '.md').map((f) => {
    const p = readDoc(f, vars);
    p.noads = true; // legal/about/contact pages stay ad-free: better UX, and they earn almost nothing
    return p;
  });

  const seen = new Map();
  for (const doc of [...all, ...pages]) {
    if (seen.has(doc.slug)) throw new Error(`Duplicate slug "${doc.slug}" in ${seen.get(doc.slug)} and ${doc.file}`);
    seen.set(doc.slug, doc.file);
  }

  const byCategory = new Map();
  for (const a of articles) {
    if (!a.category) continue;
    if (!byCategory.has(a.categorySlug)) byCategory.set(a.categorySlug, { name: a.category, slug: a.categorySlug, url: `/category/${a.categorySlug}/`, articles: [] });
    byCategory.get(a.categorySlug).articles.push(a);
  }
  const categories = [...byCategory.values()].sort((a, b) => b.articles.length - a.articles.length || a.name.localeCompare(b.name));

  return { articles, drafts: all.filter((a) => a.draft || a.scheduled), pages, categories };
}

/** Articles most related to `article`: same category first, then shared tags, then newest. */
export function related(article, articles, limit = 4) {
  return articles
    .filter((a) => a !== article)
    .map((a) => ({
      a,
      score: (a.categorySlug && a.categorySlug === article.categorySlug ? 3 : 0) + a.tags.filter((t) => article.tags.includes(t)).length,
    }))
    .sort((x, y) => y.score - x.score || y.a.date - x.a.date)
    .slice(0, limit)
    .map((x) => x.a);
}
