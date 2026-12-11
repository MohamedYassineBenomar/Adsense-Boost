# Adsense-Boost

A fast, SEO-ready static site built to **get approved for Google AdSense and earn a high RPM**, plus the tools and plan to grow it:

- **[PROJECT-GUIDE.md](PROJECT-GUIDE.md)**: start here. How the whole project was built, the accounts and tools, how the repo is organized, current status and next steps.
- **[ADSENSE-SETUP.md](ADSENSE-SETUP.md)**: create your AdSense account correctly, step by step (including the settings you can't change later).
- **[STRATEGY.md](STRATEGY.md)**: the evidence. What Google's own numbers and current studies say AdSense pays, how long the first payout takes, which ideas fail and why, and the four checks to pass before buying a domain, with sources.
- **[PLAN-2027.md](PLAN-2027.md)**: the dated growth plan for 2027 (research, phases, decision gates, scorecard).
- **[OUTREACH.md](OUTREACH.md)**: how to earn links: who to write to, when, and three email templates built on the site's data study.
- **[PLAYBOOK.md](PLAYBOOK.md)**: the strategy. Which niches pay, the 90-day launch plan, how to get approved, how to place ads, and what gets accounts banned.
- **The site generator**: write Markdown, get a lightweight, policy-compliant site with ads placed where they earn without hurting the reader.
- **`npm run audit`**: an AdSense readiness check that tells you exactly what will get you rejected before you apply.
- **`npm run plan`**: how much traffic and content your income goal needs, based on Google's published estimates.

## The site: LawnWindow

The repository is set up as **LawnWindow**: lawn care dates for every US city. For each area it shows when to put down crabgrass preventer, fertilize, seed, aerate and treat for grubs, for cool-season or warm-season grass, with a live status ("opens in 6 days"), frost dates, a growing-degree-day chart and a calendar feed people can subscribe to. Why this niche: see [STRATEGY.md](STRATEGY.md).

| Data step | Command | How often | Output |
|---|---|---|---|
| Cities, NOAA stations, ZIP finder, forecast URLs | `npm run lawn:prepare` | Once a year | `data/lawn/areas.json`, `data/lawn/zips.json` (committed) |
| 25 years of daily temperatures per station: frost dates, normals, GDD curves | `npm run lawn:climate` | Once a year, in January | `data/lawn/climate/*.json` (committed) |
| This season's observed temperatures and the 7-day forecast | `npm run lawn:season` | Every day, before the build | `data/lawn/season/*.json` (not committed) |
| US base map and each area's position, for `/map/` | `npm run lawn:map` | After `lawn:prepare` | `public/img/us-base.svg`, `data/lawn/us-map.json` (committed). Uses the dev packages `us-atlas`, `d3-geo`, `topojson-client`; the site build does not. |

Sources: US Census (cities, ZIP areas), NOAA station records through the Regional Climate Centers' ACIS service, and the National Weather Service API. All are public and free to reuse. Timing rules are in `src/lawn/rules.mjs`, each with its source.

**Deploy (Cloudflare Pages):** build command `npm run build:live`, output directory `dist`, Node 22. `.github/workflows/daily-rebuild.yml` pushes a one-line commit to the Cloudflare production branch every morning, which starts a fresh build; set `PRODUCTION_BRANCH` in that file to match. No secret or deploy hook is needed. GitHub runs the schedule from the default branch, so the workflow file must be on it. The last build step (`src/freshness.mjs`) keeps each page's sitemap date until its dates really change and sends changed URLs to IndexNow; set `indexNow.productionBranch` in `site.config.json` to the same branch.

The generic starter (a finance calculator example) lives on in `test/fixtures/` and is what the build tests use.

## Quick start

```bash
npm install
npm run dev        # http://localhost:4321 with drafts and dashed boxes showing where ads go
```

Then:

1. Edit **`site.config.json`**: your domain, contact email and author.
2. Rewrite **`content/pages/about.md`** with your real story.
3. `npm run lawn:season && npm run dev` to see today's live dates.
4. `npm run audit` until it says **READY TO APPLY**, then deploy and apply (see PLAYBOOK.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local preview at http://localhost:4321; rebuilds when you save. Shows drafts and ad placeholders. |
| `npm run build` | Production build into `dist/`. |
| `npm run audit` | Production build, then the AdSense readiness audit. Exits non-zero if something would block approval. |
| `npm run plan -- --goal 1000` | Pageviews and pages needed for a monthly income goal, using Google's own RPM estimates by category and region (`data/adsense-rpm-estimates.json`). Options: `--goal`, `--category`, `--region` (AMER, EMEA, APAC), `--rpm` (your real RPM), `--views` (monthly pageviews per page), `--rate` (pages/week). |
| `npm run niche -- name1 name2 …` | Crowding check for a niche idea: which of its obvious .com names are registered, when, and whether they already host a live site with AdSense code. Options: `--file names.txt`, `--json`, `--no-probe`. Needs `curl`. |
| `npm run new -- "Title" --category X [--tool name]` | Creates a draft article with a structure that ranks. |
| `npm run art` | Renders the favicons and the 1200×630 share images into `public/` from the drawings in `src/lib/art.mjs`, the 1200×675 map cards for home, the map, the weekly page and each state page, and crops every photo in `photos-src/` into `public/photos/`. Needs Playwright with Chromium, so run it locally and commit the result; rerun after adding a guide with `art:`, changing its title, adding a photo or changing the list of areas. |
| `npm test` | Tests for the calculators, ad placement, build, audit and niche check. |

## What the site does for you

**Approval and policy**
- About, Contact, Privacy Policy (with the cookie and Google advertising disclosures AdSense requires), Terms and Disclaimer pages, linked in every footer.
- `ads.txt` generated from your publisher ID; the `google-adsense-account` meta tag for site verification.
- Ads are labelled "Advertisements" and kept off legal pages, and in-article ads are spaced by word count, never stacked.

**Speed (Core Web Vitals)**
- Static HTML with inlined CSS and no web fonts or frameworks; pages are ~20 KB.
- Ad slots reserve their space up front, so ads loading in never push content around (CLS). Unfilled slots collapse.
- The calculators are server-rendered with their default results, so numbers show instantly and Google can read them. A small deferred script makes them interactive.
- Ad units hidden at the current screen size (the desktop sidebar on phones) are removed instead of requested.

**SEO**
- Clean URLs, canonical tags, Open Graph, `max-image-preview:large` (for Google Discover), and JSON-LD (Article, BreadcrumbList, FAQPage, WebSite).
- `sitemap.xml`, `robots.txt`, an RSS feed, and breadcrumbs.
- Table of contents, author box, "Updated" dates, related-article links, category hubs and a sidebar tool list, which together mean more pages per visit and more ad impressions.

## Configuration: `site.config.json`

| Key | Notes |
|---|---|
| `site.name`, `tagline`, `description`, `headline`, `intro` | Branding, home page hero and meta description. |
| `site.url` | Your live domain, e.g. `https://www.yourdomain.com`. It must match exactly what you register in AdSense. |
| `site.language`, `locale`, `currency` | e.g. `fr`, `fr-FR`, `EUR` for a French site. Calculator labels are in `src/assets/tools.js`. |
| `site.contactEmail`, `site.author` | Shown on the Contact and About pages and in every article's author box. |
| `site.articleNote` | Optional note under every article (e.g. "not financial advice"). |
| `site.categoryDescriptions` | Intro text for category pages, keyed by category name. |
| `site.verification.google` / `.bing` | Optional Search Console / Bing meta-tag verification codes. |
| `adsense.client` | Your publisher ID, `pub-` + 16 digits (from AdSense → Account → Settings → Account information; `ca-pub-…` also works). Until it's set, no ad code is output. |
| `adsense.units.<position>.slot` | Optional manual ad unit IDs for `inArticle`, `sidebar`, `afterContent` and `listing`. Leave them empty to rely on Auto ads. |
| `adsense.inArticle` | In-article placement rules: `firstAfterParagraph`, `minWordsBetween`, `max`, `minWordsAfter`. |
| `adsense.adsTxtExtra` | Extra `ads.txt` lines if you add other ad partners later. |
| `analytics.ga4` | Optional Google Analytics 4 ID (`G-…`). |

Text in pages and articles can use `{{site.name}}`, `{{site.url}}`, `{{site.contactEmail}}`, `{{today}}` and `{{year}}`.

## Writing articles

Articles live in `content/articles/*.md`; the file name is the URL (`rule-of-72.md` → `/rule-of-72/`).

```yaml
---
title: Compound Interest Calculator          # H1 and default <title>
seoTitle: "Compound Interest Calculator (with Monthly Contributions)"   # optional <title> override
description: 70–160 characters for the search snippet.
date: 2026-12-11
updated: 2027-03-01         # optional; shown as "Updated"
category: Calculators
tags: [investing, savings]
tool: compound-interest      # optional: embeds a calculator at the top
featured: true               # optional
draft: true                  # optional: only visible in npm run dev
noads: true                  # optional: no manual ad units on this page
image: /images/cover.jpg     # optional: social/Discover image (1200px+ wide)
art: spring shield           # optional: banner drawn at build time, as <season> <icon>; see src/lib/art.mjs
photo: grass-cool            # optional: use this photo from data/photos.json (default: the one named like the article)
faq:                         # optional: rendered on the page and as FAQPage schema
  - q: A question people ask?
    a: A direct answer. **Markdown** and [links](/other-page/) work.
---
```

Articles dated in the future aren't published until a build runs on or after that date (the daily rebuild publishes them on the day). Files in `public/` are copied as-is, so put images in `public/images/`.

**Adding a photo:** search engines often show a page's photo next to its result, so each guide has one. Only use photos you are allowed to publish (your own, public domain, or Creative Commons with credit).

1. Save the original as `photos-src/<article-slug>.jpg`, at least 1200 pixels wide.
2. Add an entry with the same name to `data/photos.json`: `alt`, `author`, `license`, `licenseUrl`, `source` (the page it came from), `changes` (usually `cropped`), an optional `caption`, and `focus` (the part to keep when cropping, such as `50% 40%`).
3. Run `npm run art` and commit `public/photos/`.

The build then shows the photo at the top of the guide with its credit line, uses it as the share image, and lists it in the structured data and the sitemap. `grass-cool` and `grass-warm` are the photos shown on the city pages. A guide without a photo falls back to its `art:` drawing.

**Adding a calculator:** add an entry to `TOOLS` in `src/assets/tools.js` (fields, outputs and a `present` function), then use `tool: your-name` in an article. The build validates it and server-renders its default result.

## Deploy (Cloudflare Pages: free, fast)

1. Push this repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build command `npm run build`, output directory `dist`. (`.nvmrc` pins Node 22.)
4. **Custom domains** → add your domain. Use the same `www`/non-`www` form as `site.url`.

Every push to your production branch redeploys. Netlify, Vercel and any other static host work too: build with `npm run build` and serve `dist/`. The generated `_headers` file sets long-lived caching for `/assets/` on Cloudflare Pages and Netlify.

## Project layout

```
site.config.json       your settings
content/articles/      articles and tool pages (Markdown)
content/pages/         About, Contact, Privacy Policy, Terms, Disclaimer
public/                copied to the site root (favicon, images)
photos-src/            original photos; `npm run art` crops them into public/photos/
src/build.mjs          static site generator
src/audit.mjs          AdSense readiness audit
src/plan.mjs           revenue planner
src/niche-check.mjs    crowding check for a niche idea
data/                  snapshots: Google's official RPM estimates, niche crowding check; photos.json: photo credits
src/new.mjs            article scaffolder
src/serve.mjs          dev server
src/assets/tools.js    calculators (shared by the build and the browser)
src/assets/style.css   styles (inlined into each page)
src/lib/               markdown + ad placement, templates, ads, content loading
test/                  node:test suites
```

The legal page templates are a solid starting point, not legal advice. Review them for your country and situation.
