import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.mjs';
import { audit } from '../src/audit.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NOW = new Date('2026-12-11T12:00:00Z');

const temps = [];
after(() => temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

/** The starter site (code + example content) with a fully configured site.config.json, in a temp dir. */
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'adsense-boost-'));
  temps.push(root);
  // The generic starter (finance example content), independent of the site's own content and data.
  for (const dir of ['src', 'public']) fs.cpSync(path.join(REPO, dir), path.join(root, dir), { recursive: true });
  fs.cpSync(path.join(REPO, 'test', 'fixtures', 'starter-content'), path.join(root, 'content'), { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(REPO, 'test', 'fixtures', 'starter-site.config.json'), 'utf8'));
  cfg.site.url = 'https://www.mysite.com/';
  cfg.site.contactEmail = 'me@mysite.com';
  cfg.adsense.client = 'ca-pub-1234567890123456';
  cfg.adsense.units.inArticle.slot = '1111111111';
  cfg.adsense.units.sidebar.slot = '2222222222';
  cfg.adsense.units.afterContent.slot = '3333333333';
  fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg));
  return root;
}

const read = (dir, p) => fs.readFileSync(path.join(dir, p), 'utf8');

test('production build with AdSense configured', () => {
  const root = fixture();
  const out = path.join(root, 'dist');
  build({ root, outDir: out, now: NOW, log: () => {} });

  assert.equal(read(out, 'ads.txt'), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');

  const article = read(out, 'compound-interest-calculator/index.html');
  assert.equal((article.match(/adsbygoogle\.js\?client=ca-pub-1234567890123456/g) || []).length, 1, 'loader once, in head');
  assert.match(article, /<meta name="google-adsense-account" content="ca-pub-1234567890123456">/);
  assert.match(article, /data-ad-slot="1111111111"/);
  assert.match(article, /data-ad-slot="2222222222"/);
  assert.match(article, /data-ad-slot="3333333333"/);
  assert.match(article, /q\.push\(\{\}\)/, 'push script present');
  assert.doesNotMatch(article, /ad--placeholder/);
  assert.match(article, /<link rel="canonical" href="https:\/\/www\.mysite\.com\/compound-interest-calculator\/">/);
  assert.match(article, /data-out="balance">\$144,573</, 'tool is server-rendered with default results');
  assert.match(article, /<script src="\/assets\/tools\.[0-9a-f]{10}\.js" defer><\/script>/);
  assert.match(article, /"@type":"FAQPage"/);

  const about = read(out, 'about/index.html');
  assert.doesNotMatch(about, /<ins class="adsbygoogle"/, 'no manual units on legal/about pages');
  assert.doesNotMatch(about, /tools\.[0-9a-f]+\.js/, 'no tool script where there is no tool');
  assert.match(read(out, 'privacy-policy/index.html'), /me@mysite\.com/, '{{site.contactEmail}} is filled in');

  const sitemap = read(out, 'sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/www\.mysite\.com\/rule-of-72\/<\/loc><lastmod>2026-12-11<\/lastmod>/);
  assert.doesNotMatch(sitemap, /404/);
  assert.match(read(out, 'robots.txt'), /Sitemap: https:\/\/www\.mysite\.com\/sitemap\.xml/);
});

test('publisher ID can be pasted as "pub-…" (as shown on Account information)', () => {
  const root = fixture();
  const cfg = JSON.parse(read(root, 'site.config.json'));
  cfg.adsense.client = ' pub-1234567890123456 ';
  fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg));
  const out = path.join(root, 'dist');
  build({ root, outDir: out, now: NOW, log: () => {} });
  assert.equal(read(out, 'ads.txt'), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
  assert.match(read(out, 'index.html'), /adsbygoogle\.js\?client=ca-pub-1234567890123456"/);
});

test('without a publisher ID: no ad code, no ads.txt; dev shows placeholders', () => {
  const root = fixture();
  const cfg = JSON.parse(read(root, 'site.config.json'));
  cfg.adsense.client = 'ca-pub-0000000000000000';
  fs.writeFileSync(path.join(root, 'site.config.json'), JSON.stringify(cfg));

  const prod = path.join(root, 'prod');
  build({ root, outDir: prod, now: NOW, log: () => {} });
  const html = read(prod, 'compound-interest-calculator/index.html');
  assert.doesNotMatch(html, /adsbygoogle/);
  assert.ok(!fs.existsSync(path.join(prod, 'ads.txt')));

  const dev = path.join(root, 'dev');
  build({ root, outDir: dev, dev: true, now: NOW, log: () => {} });
  assert.match(read(dev, 'compound-interest-calculator/index.html'), /ad--placeholder/);
});

test('drafts and future-dated articles are only published in dev', () => {
  const root = fixture();
  const article = (slug, extra) => `---\ntitle: ${slug}\ndescription: d\ndate: ${extra.date}\n${extra.draft ? 'draft: true\n' : ''}---\n\nBody.\n`;
  fs.writeFileSync(path.join(root, 'content/articles/a-draft.md'), article('a-draft', { date: '2026-12-01', draft: true }));
  fs.writeFileSync(path.join(root, 'content/articles/later.md'), article('later', { date: '2027-01-15' }));

  const { content } = build({ root, outDir: path.join(root, 'p'), now: NOW, log: () => {} });
  assert.deepEqual(content.articles.map((a) => a.slug).sort(), ['compound-interest-calculator', 'loan-payment-calculator', 'rule-of-72']);
  assert.ok(!fs.existsSync(path.join(root, 'p/a-draft')));

  const dev = build({ root, outDir: path.join(root, 'd'), dev: true, now: NOW, log: () => {} });
  assert.equal(dev.content.articles.length, 5);
});

test('duplicate slugs fail the build', () => {
  const root = fixture();
  fs.writeFileSync(path.join(root, 'content/articles/about.md'), '---\ntitle: Clash\ndate: 2026-12-01\n---\nx\n');
  assert.throws(() => build({ root, outDir: path.join(root, 'x'), now: NOW, log: () => {} }), /Duplicate slug "about"/);
});

test('audit: configured starter only fails on volume and the About placeholder', () => {
  const root = fixture();
  const result = audit({ root, outDir: path.join(root, 'dist'), now: NOW });
  const errors = result.issues.filter((i) => i.level === 'error').map((i) => i.msg);
  assert.equal(errors.length, 2, errors.join('\n'));
  assert.ok(errors.some((m) => /about\.md still contains "TODO"/.test(m)));
  assert.ok(errors.some((m) => /Only 3 published article/.test(m)));
});

test('audit: catches broken internal links and thin content', () => {
  const root = fixture();
  fs.writeFileSync(
    path.join(root, 'content/articles/thin.md'),
    '---\ntitle: Thin page\ndescription: A short description that is long enough to pass the length check, more or less.\ndate: 2026-12-01\ncategory: Misc\n---\n\nSee [this](/does-not-exist/).\n'
  );
  const errors = audit({ root, outDir: path.join(root, 'dist'), now: NOW }).issues.filter((i) => i.level === 'error').map((i) => i.msg).join('\n');
  assert.match(errors, /thin\.md: thin content/);
  assert.match(errors, /\/thin\/ → \/does-not-exist\//);
});
