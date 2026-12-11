import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, restamp } from '../src/freshness.mjs';

test('unchanged pages keep their date; changed and new pages get today', () => {
  const current = { built: '2027-03-10', pages: { '/a/': { h: '1', managed: true }, '/b/': { h: '2', managed: true }, '/c/': { h: '3' } } };
  const previous = { pages: { '/a/': { h: '1', lastmod: '2027-03-01', managed: true }, '/b/': { h: 'x', lastmod: '2027-03-01' } } };
  const { pages, changed } = merge(current, previous, '2027-03-10');
  assert.equal(pages['/a/'].lastmod, '2027-03-01');
  assert.equal(pages['/b/'].lastmod, '2027-03-10');
  assert.deepEqual(changed, ['/b/', '/c/']);
  assert.equal(merge(current, null, '2027-03-10').changed.length, 3, 'no earlier build: every page is new');
  const moved = merge(current, { pages: { ...previous.pages, '/old/': { h: '9', lastmod: '2027-03-01' } } }, '2027-03-10');
  assert.deepEqual(moved.removed, ['/old/'], 'a page that is gone is reported, so search engines see its redirect');
  assert.equal(moved.pages['/old/'], undefined, 'and it leaves the sitemap');
});

test('sitemap dates follow the fingerprints for managed pages only', () => {
  const xml = '<url><loc>https://x.com/a/</loc><lastmod>2027-03-10</lastmod></url>\n<url><loc>https://x.com/c/</loc><lastmod>2026-12-11</lastmod></url>\n<url><loc>https://x.com/d/</loc></url>';
  const out = restamp(xml, 'https://x.com', { '/a/': { lastmod: '2027-03-01', managed: true }, '/c/': { lastmod: '2027-03-10' }, '/d/': { lastmod: '2027-03-10', managed: true } });
  assert.match(out, /<loc>https:\/\/x\.com\/a\/<\/loc><lastmod>2027-03-01<\/lastmod>/);
  assert.match(out, /<loc>https:\/\/x\.com\/c\/<\/loc><lastmod>2026-12-11<\/lastmod>/, 'unmanaged pages keep their own date');
  assert.match(out, /<loc>https:\/\/x\.com\/d\/<\/loc><lastmod>2027-03-10<\/lastmod><\/url>/);
});
