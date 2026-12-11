import { esc, formatDate, isoDate, jsonLd } from './util.mjs';
import { adHead, adUnit, AD_PUSH_SCRIPT } from './ads.mjs';
import { renderInline } from './markdown.mjs';
import { logoMark, iconSprite, useIcon } from './art.mjs';

const FOOTER_ORDER = ['about', 'contact', 'privacy-policy', 'terms', 'disclaimer'];

const abs = (cfg, p) => (/^https?:\/\//.test(p) ? p : cfg.site.url + p);

function analytics(cfg) {
  const id = cfg.analytics.ga4;
  if (!/^G-[A-Z0-9]+$/.test(id || '')) return '';
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');</script>`;
}

function verification(cfg) {
  const v = cfg.site.verification || {};
  return [
    v.google ? `<meta name="google-site-verification" content="${esc(v.google)}">` : '',
    v.bing ? `<meta name="msvalidate.01" content="${esc(v.bing)}">` : '',
  ].filter(Boolean).join('\n');
}

/** A credited photo: the picture with its author and license underneath. */
export function photoFigure(p, { cls = '', eager = false, sizes = '(min-width: 800px) 720px, 100vw' } = {}) {
  const license = p.licenseUrl ? `<a href="${esc(p.licenseUrl)}" rel="license noopener">${esc(p.license)}</a>` : esc(p.license);
  const credit = `Photo: <a href="${esc(p.source)}" rel="noopener">${esc(p.author)}</a>, ${license}${p.changes ? `, ${esc(p.changes)}` : ''}.`;
  return `<figure class="art art--photo${cls ? ` ${cls}` : ''}"><img src="${esc(p.url)}" srcset="${esc(p.small)} 640w, ${esc(p.url)} 1200w" sizes="${esc(sizes)}" alt="${esc(p.alt)}" width="1200" height="675" decoding="async"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}><figcaption>${p.caption ? `${esc(p.caption)} ` : ''}<span class="credit">${credit}</span></figcaption></figure>`;
}

/** Full HTML document around a page's main content. */
export function layout(ctx, page) {
  const { cfg } = ctx;
  const { site } = cfg;
  const url = abs(cfg, page.path);
  const fullTitle = page.fullTitle || `${page.title} | ${site.name}`;
  const image = page.image || site.image;
  const nav = ctx.categories.slice(0, 6).map((c) => `<a href="${c.url}">${esc(c.name)}</a>`);
  for (const x of ctx.extraNav || []) nav.push(`<a href="${esc(x.url)}">${esc(x.name)}</a>`);
  if (ctx.pages.some((p) => p.slug === 'about')) nav.push('<a href="/about/">About</a>');
  const rank = (p) => (FOOTER_ORDER.includes(p.slug) ? FOOTER_ORDER.indexOf(p.slug) : FOOTER_ORDER.length);
  const footerLinks = [...ctx.pages]
    .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))
    .map((p) => `<a href="${p.url}">${esc(p.title)}</a>`)
    .join('');
  const sidebar = page.sidebar ? sidebarHtml(ctx) : '';
  const hasAds = (page.main + sidebar).includes('class="adsbygoogle"');

  return `<!doctype html>
<html lang="${esc(site.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${page.noindex ? 'noindex' : 'max-image-preview:large'}">
<meta property="og:type" content="${page.ogType || 'website'}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:locale" content="${esc(site.locale.replace('-', '_'))}">
${image ? `<meta property="og:image" content="${esc(abs(cfg, image))}">\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="theme-color" content="${esc(site.themeColor || '#0b6e4f')}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${ctx.icons ? '<link rel="icon" href="/favicon-48.png" sizes="48x48" type="image/png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">' : ''}
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="/feed.xml">
${verification(cfg)}
<style>${ctx.css}</style>
${page.ld ? jsonLd(page.ld) : ''}
${adHead(cfg)}
${analytics(cfg)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${iconSprite(page.main)}
<header class="site-header"><div class="site-header__in"><a class="logo" href="/">${logoMark({ size: 28 })}<span>${wordmark(site.name)}</span></a><nav class="nav" aria-label="Main">${nav.join('')}</nav></div></header>
${ctx.dev ? '<div class="devbar">Dev preview: dashed boxes show where ad units will render once your publisher and slot IDs are set.</div>' : ''}
<div class="wrap${page.sidebar ? ' wrap--sidebar' : ''}">
<main id="main">${page.main}</main>
${page.sidebar ? `<aside class="sidebar">${sidebar}</aside>` : ''}
</div>
<footer class="site-footer"><div class="site-footer__in"><p>© ${new Date().getUTCFullYear()} ${esc(site.name)}</p><nav aria-label="Site">${footerLinks}</nav></div></footer>
${hasAds ? AD_PUSH_SCRIPT : ''}
${page.hasTool ? `<script src="${ctx.toolsSrc}" defer></script>` : ''}
${page.hasLawnJs && ctx.lawnSrc ? `<script src="${ctx.lawnSrc}" defer></script>` : ''}
</body>
</html>
`;
}

function sidebarHtml(ctx) {
  const tools = ctx.articles.filter((a) => a.tool).slice(0, 6);
  const toolList = tools.length
    ? `<h2>Free tools</h2><ul>${tools.map((a) => `<li><a href="${a.url}">${esc(a.title)}</a></li>`).join('')}</ul>`
    : '';
  const cats = ctx.categories.length
    ? `<h2>Topics</h2><ul>${ctx.categories.map((c) => `<li><a href="${c.url}">${esc(c.name)}</a></li>`).join('')}</ul>`
    : '';
  return `${toolList}${cats}<div class="sidebar__sticky">${adUnit(ctx.cfg, 'sidebar', ctx)}</div>`;
}

/** "LawnWindow" -> Lawn + Window in the accent color; any other name is shown as it is. */
function wordmark(name) {
  const m = /^([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(name);
  return m ? `${esc(m[1])}<b>${esc(m[2])}</b>` : esc(name);
}

export function card(a) {
  const icon = a.art ? useIcon(a.art.split(/\s+/)[1], 'ic ic--chip') : '';
  return `<li class="card"><a href="${a.url}">${icon}${a.tool ? '<span class="badge">Free tool</span>' : ''}<h3>${esc(a.title)}</h3><p>${esc(a.description)}</p></a></li>`;
}

function postList(ctx, articles) {
  return `<ul class="post-list">${articles
    .map(
      (a) => `<li><a href="${a.url}"><strong>${esc(a.title)}</strong></a><p>${esc(a.description)}</p><span class="meta">${formatDate(a.updated, ctx.cfg.site.locale)}${a.category ? ` · ${esc(a.category)}` : ''}</span></li>`
    )
    .join('')}</ul>`;
}

export function crumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb">${items
    .map((c, i) => (i < items.length - 1 ? `<a href="${c.url}">${esc(c.name)}</a>` : `<span aria-current="page">${esc(c.name)}</span>`))
    .join(' › ')}</nav>`;
}

export function breadcrumbLd(cfg, items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(cfg, c.url) })),
  };
}

export function articlePage(ctx, a, rendered, relatedArticles, toolHtml) {
  const { cfg } = ctx;
  const { site } = cfg;
  const trail = [{ name: 'Home', url: '/' }];
  if (a.category) trail.push({ name: a.category, url: `/category/${a.categorySlug}/` });
  trail.push({ name: a.title, url: a.url });

  const minutes = Math.max(1, Math.round(a.words / 230));
  const wasUpdated = isoDate(a.updated) !== isoDate(a.date);
  const shownDate = wasUpdated ? a.updated : a.date;
  const author = site.author;

  const toc =
    rendered.toc.filter((h) => h.depth === 2).length >= 3
      ? `<nav class="toc" aria-label="Table of contents"><details><summary>On this page</summary><ol>${rendered.toc
          .filter((h) => h.depth === 2)
          .map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`)
          .join('')}${a.faq.length ? '<li><a href="#faq">Frequently asked questions</a></li>' : ''}</ol></details></nav>`
      : '';

  const faq = a.faq.length
    ? `<section class="faq"><h2 id="faq">Frequently asked questions</h2>${a.faq
        .map((f) => `<details><summary>${esc(f.q)}</summary><p>${renderInline(f.a)}</p></details>`)
        .join('')}</section>`
    : '';

  const note = site.articleNote ? `<p class="note">${renderInline(site.articleNote)}</p>` : '';
  const authorBox = `<aside class="author"><div><strong>Written by <a href="${esc(author.url)}">${esc(author.name)}</a></strong>${author.bio ? `<p>${esc(author.bio)}</p>` : ''}</div></aside>`;
  const relatedHtml = relatedArticles.length
    ? `<section class="related"><h2>Keep reading</h2><ul class="cards">${relatedArticles.map(card).join('')}</ul></section>`
    : '';

  const main = `<article class="article">
${crumbs(trail)}
<h1>${esc(a.title)}</h1>
<p class="meta">By <a href="${esc(author.url)}">${esc(author.name)}</a> · ${wasUpdated ? 'Updated' : 'Published'} <time datetime="${isoDate(shownDate)}">${formatDate(shownDate, site.locale)}</time> · ${minutes} min read</p>
${a.photo ? photoFigure(a.photo, { eager: true }) : a.artUrl ? `<figure class="art"><img src="${esc(a.artUrl)}" alt="${esc(a.artAlt)}" width="1200" height="420" decoding="async"></figure>` : ''}
${toolHtml}
${toc}
<div class="prose">${rendered.html}</div>
${faq}
${note}
${authorBox}
</article>
${relatedHtml}
${a.noads ? '' : adUnit(cfg, 'afterContent', ctx)}`;

  const graph = [
    {
      '@type': 'Article',
      headline: a.title,
      description: a.description,
      datePublished: isoDate(a.date),
      dateModified: isoDate(a.updated),
      author: { '@type': 'Person', name: author.name, url: abs(cfg, author.url) },
      publisher: { '@type': 'Organization', name: site.name, url: site.url },
      mainEntityOfPage: abs(cfg, a.url),
      ...(a.images?.length ? { image: a.images.map((u) => abs(cfg, u)) } : a.image ? { image: abs(cfg, a.image) } : {}),
    },
    breadcrumbLd(cfg, trail),
  ];
  if (a.faq.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: a.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }

  return layout(ctx, {
    path: a.url,
    title: a.title,
    fullTitle: a.seoTitle || undefined,
    description: a.description,
    main,
    sidebar: true,
    ogType: 'article',
    image: a.image,
    noindex: a.noindex,
    hasTool: Boolean(a.tool),
    ld: { '@context': 'https://schema.org', '@graph': graph },
  });
}

export function homePage(ctx) {
  const { cfg, articles, categories } = ctx;
  const { site } = cfg;
  const tools = articles.filter((a) => a.tool);
  const guides = articles.filter((a) => !a.tool).slice(0, 30);
  const main = `<section class="hero"><h1>${esc(site.headline || site.tagline || site.name)}</h1>${site.intro ? `<p class="lede">${esc(site.intro)}</p>` : ''}</section>
${tools.length ? `<section><h2>Free tools</h2><ul class="cards">${tools.map(card).join('')}</ul></section>` : ''}
${adUnit(cfg, 'listing', ctx)}
${guides.length ? `<section><h2>Latest guides</h2>${postList(ctx, guides)}</section>` : ''}
${categories.length ? `<section><h2>Browse by topic</h2><p class="chips">${categories.map((c) => `<a href="${c.url}">${esc(c.name)} (${c.articles.length})</a>`).join('')}</p></section>` : ''}`;

  return layout(ctx, {
    path: '/',
    title: site.name,
    fullTitle: site.tagline ? `${site.name} – ${site.tagline}` : site.name,
    description: site.description || site.tagline || '',
    main,
    sidebar: false,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: site.name, url: site.url + '/', inLanguage: site.language },
        { '@type': 'Organization', name: site.name, url: site.url + '/' },
      ],
    },
  });
}

export function categoryPage(ctx, cat) {
  const { cfg } = ctx;
  const intro = (cfg.site.categoryDescriptions || {})[cat.name] || '';
  const trail = [{ name: 'Home', url: '/' }, { name: cat.name, url: cat.url }];
  const tools = cat.articles.filter((a) => a.tool);
  const guides = cat.articles.filter((a) => !a.tool);
  const main = `${crumbs(trail)}
<h1>${esc(cat.name)}</h1>
${intro ? `<p class="lede">${esc(intro)}</p>` : ''}
${tools.length ? `<ul class="cards">${tools.map(card).join('')}</ul>` : ''}
${guides.length && tools.length ? adUnit(cfg, 'listing', ctx) : ''}
${guides.length ? postList(ctx, guides) : ''}`;
  return layout(ctx, {
    path: cat.url,
    title: cat.name,
    description: intro || `${cat.name}: ${cat.articles.length} free guides and tools from ${cfg.site.name}.`,
    main,
    sidebar: false,
    ld: { '@context': 'https://schema.org', ...breadcrumbLd(cfg, trail) },
  });
}

export function staticPage(ctx, p, rendered) {
  return layout(ctx, {
    path: p.url,
    title: p.title,
    description: p.description,
    main: `<article class="page"><h1>${esc(p.title)}</h1><div class="prose">${rendered.html}</div></article>`,
    sidebar: false,
    noindex: p.noindex,
  });
}

export function notFoundPage(ctx) {
  const tools = ctx.articles.filter((a) => a.tool).slice(0, 6);
  return layout(ctx, {
    path: '/404.html',
    title: 'Page not found',
    description: 'The page you were looking for does not exist.',
    main: `<article class="page"><h1>Page not found</h1><p>That page doesn’t exist or has moved. Try the <a href="/">home page</a>${tools.length ? ' or one of these:' : '.'}</p>${tools.length ? `<ul class="cards">${tools.map(card).join('')}</ul>` : ''}</article>`,
    sidebar: false,
    noindex: true,
  });
}
