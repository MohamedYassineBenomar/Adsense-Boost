#!/usr/bin/env node
// Scaffold a new article as a draft:
//   npm run new -- "How to pay off a car loan early" --category Loans [--tool loan-payment]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugify } from './lib/util.mjs';
import { TOOL_NAMES } from './lib/tools.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? '' : argv.splice(i, 2)[1] || '';
};
const category = flag('category');
const tool = flag('tool');
const title = argv.join(' ').trim();

if (!title) {
  console.error('Usage: npm run new -- "Article title" [--category Name] [--tool name]');
  process.exit(1);
}
if (tool && !TOOL_NAMES.includes(tool)) {
  console.error(`Unknown tool "${tool}". Available: ${TOOL_NAMES.join(', ')}`);
  process.exit(1);
}

const slug = slugify(title);
const file = path.join(ROOT, 'content', 'articles', `${slug}.md`);
if (fs.existsSync(file)) {
  console.error(`${path.relative(ROOT, file)} already exists.`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const q = (s) => JSON.stringify(s);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  `---
title: ${q(title)}
description: "TODO: 120–155 characters that answer the search query and give a reason to click."
date: ${today}
category: ${q(category || 'TODO')}
tags: []
${tool ? `tool: ${tool}\n` : ''}draft: true
faq:
  - q: "TODO: A real question people ask about this (check Google's 'People also ask')"
    a: "TODO: A direct 1–3 sentence answer."
---

TODO: Answer the main question in the first two or three sentences. Searchers decide in seconds whether a page helps them.

TODO: Say who this is for and what they'll be able to do after reading.

## TODO: The direct answer, in detail

TODO: Steps, numbers, examples. Add something a generic AI answer can't: your own test, data, photos, a worked example or a tool.

## TODO: The most common follow-up question

TODO: Check the "People also ask" box and related searches for the query.

## TODO: Mistakes to avoid / what most guides get wrong

TODO: Experience-based advice is what makes a page worth ranking.

TODO: Link to at least two related pages on this site, e.g. [a related guide](/some-slug/).
`
);
console.log(`Created ${path.relative(ROOT, file)} (draft: true, visible in npm run dev).`);
console.log('Replace every TODO, then remove "draft: true" to publish. `npm run audit` flags anything left.');
