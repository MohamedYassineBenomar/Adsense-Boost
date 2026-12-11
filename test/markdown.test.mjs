import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../src/lib/markdown.mjs';

const para = (n, words = 100) => Array.from({ length: n }, (_, i) => `Paragraph ${i} ` + 'word '.repeat(words - 2).trim()).join('\n\n');
const ad = (i) => `<AD${i}>`;
const adCount = (html) => (html.match(/<AD\d>/g) || []).length;

test('first ad goes after the configured paragraph, then spaced by word count', () => {
  const { html, ads } = renderMarkdown(para(12), { ad, rules: { firstAfterParagraph: 2, minWordsBetween: 350, max: 3, minWordsAfter: 150 } });
  assert.equal(ads, 3);
  const blocks = html.split('\n').filter(Boolean);
  assert.equal(blocks[2], '<AD0>');
  // 350 words between ads = 4 paragraphs of 100 words
  assert.equal(blocks[7], '<AD1>');
  assert.equal(blocks[12], '<AD2>');
});

test('never more than max ads, and none right before the end', () => {
  assert.equal(renderMarkdown(para(40), { ad, rules: { max: 2 } }).ads, 2);
  // 3 paragraphs of 100 words: after paragraph 2 only 100 words remain (< minWordsAfter 150)
  assert.equal(renderMarkdown(para(3), { ad }).ads, 0);
});

test('ads are never placed inside lists or tables', () => {
  const md = `${para(2)}\n\n- one\n- two\n- three\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n${para(3)}`;
  const { html } = renderMarkdown(md, { ad, rules: { firstAfterParagraph: 1, minWordsBetween: 1, max: 10, minWordsAfter: 0 } });
  for (const m of html.matchAll(/<AD\d>/g)) {
    const before = html.slice(0, m.index);
    assert.equal((before.match(/<ul>/g) || []).length, (before.match(/<\/ul>/g) || []).length);
    assert.equal((before.match(/<table>/g) || []).length, (before.match(/<\/table>/g) || []).length);
  }
  assert.ok(adCount(html) > 0);
});

test('no ad function means no ads', () => {
  assert.equal(adCount(renderMarkdown(para(20)).html), 0);
});

test('headings get unique ids and h2/h3 go into the TOC', () => {
  const { html, toc } = renderMarkdown('## Fees & taxes\n\ntext\n\n## Fees & taxes\n\n### Small *print*');
  assert.match(html, /<h2 id="fees-and-taxes">/);
  assert.match(html, /<h2 id="fees-and-taxes-2">/);
  assert.match(html, /<h3 id="small-print">Small <em>print<\/em><\/h3>/);
  assert.deepEqual(toc.map((t) => t.id), ['fees-and-taxes', 'fees-and-taxes-2', 'small-print']);
});

test('external links open safely in a new tab; internal links and images are handled', () => {
  const { html } = renderMarkdown('[a](https://other.com) [b](/x/) [c](https://me.com/y) ![pic](/i.png)', { siteUrl: 'https://me.com' });
  assert.match(html, /<a href="https:\/\/other\.com" target="_blank" rel="noopener">a<\/a>/);
  assert.match(html, /<a href="\/x\/">b<\/a>/);
  assert.match(html, /<a href="https:\/\/me\.com\/y">c<\/a>/);
  assert.match(html, /<img src="\/i\.png" alt="pic" loading="lazy" decoding="async">/);
});
