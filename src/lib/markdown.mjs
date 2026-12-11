import { Marked } from 'marked';
import { esc, slugify, stripTags, countWords } from './util.mjs';

const isWordless = (tok) => tok.type === 'space' || tok.type === 'def';

/**
 * Render markdown to HTML.
 *
 * - Headings get stable ids; h2/h3 are returned as `toc`.
 * - Images are lazy-loaded; external links open in a new tab with rel="noopener".
 * - If `ad(index)` is given, in-article ads are inserted between top-level blocks, but only
 *   after paragraphs, never inside lists/tables, following `rules`:
 *     firstAfterParagraph  first ad goes after this many paragraphs
 *     minWordsBetween      words of content between two ads
 *     max                  most in-article ads on one page
 *     minWordsAfter        don't place an ad if fewer words than this follow it
 */
export function renderMarkdown(md, { ad = null, rules = {}, siteUrl = '' } = {}) {
  const toc = [];
  const used = new Map();
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading(tok) {
        const inner = this.parser.parseInline(tok.tokens);
        let id = slugify(stripTags(inner)) || `section-${used.size + 1}`;
        const seen = used.get(id) || 0;
        used.set(id, seen + 1);
        if (seen) id = `${id}-${seen + 1}`;
        if (tok.depth === 2 || tok.depth === 3) toc.push({ depth: tok.depth, id, text: stripTags(inner) });
        return `<h${tok.depth} id="${id}">${inner}</h${tok.depth}>\n`;
      },
      image(tok) {
        const title = tok.title ? ` title="${esc(tok.title)}"` : '';
        return `<img src="${esc(tok.href)}" alt="${esc(tok.text)}"${title} loading="lazy" decoding="async">`;
      },
      link(tok) {
        const inner = this.parser.parseInline(tok.tokens);
        const title = tok.title ? ` title="${esc(tok.title)}"` : '';
        const external = /^https?:\/\//i.test(tok.href) && !(siteUrl && tok.href.startsWith(siteUrl));
        const extra = external ? ' target="_blank" rel="noopener"' : '';
        return `<a href="${esc(tok.href)}"${title}${extra}>${inner}</a>`;
      },
    },
  });

  const tokens = marked.lexer(md);
  const r = { firstAfterParagraph: 2, minWordsBetween: 350, max: 3, minWordsAfter: 150, ...rules };
  const totalWords = tokens.reduce((n, t) => n + (isWordless(t) ? 0 : countWords(t.raw)), 0);

  let html = '';
  let paragraphs = 0;
  let wordsSoFar = 0;
  let sinceAd = 0;
  let ads = 0;
  for (const tok of tokens) {
    html += marked.parser(Object.assign([tok], { links: tokens.links }));
    if (isWordless(tok)) continue;
    const w = countWords(tok.raw);
    wordsSoFar += w;
    sinceAd += w;
    if (tok.type !== 'paragraph') continue;
    paragraphs++;
    if (!ad || ads >= r.max) continue;
    const ready = ads === 0 ? paragraphs >= r.firstAfterParagraph : sinceAd >= r.minWordsBetween;
    if (ready && totalWords - wordsSoFar >= r.minWordsAfter) {
      const unit = ad(ads);
      if (!unit) continue;
      html += unit + '\n';
      ads++;
      sinceAd = 0;
    }
  }

  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
  return { html, toc, words: totalWords, ads };
}

export function renderInline(md) {
  return new Marked({ gfm: true }).parseInline(md);
}
