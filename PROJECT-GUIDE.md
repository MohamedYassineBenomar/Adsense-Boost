# LawnWindow: the complete project guide

How this project was built from zero, which tools and services it uses, how the repository is organized, and how to keep working on it. Read this first in any new conversation.

Last updated: 11 December 2026.

---

## 1. The project in one page

| Item | Value |
|---|---|
| **Goal** | Earn money with Google AdSense: $200–$400 a month once AdSense pays (about 15,000–30,000 US pageviews a month). |
| **Site** | **LawnWindow**, https://www.lawnwindow.com |
| **What it does** | Lawn care dates for every US city: when to put down crabgrass preventer, fertilize, seed, spray weeds, dethatch, aerate, treat grubs and mow, for cool-season or warm-season grass. |
| **Why it is hard to copy** | Dates are computed from 25 years of NOAA weather records per city, updated daily with this season's temperatures and the National Weather Service forecast. |
| **Size** | 403 city/area pages (about 790 cities of 50,000+ people), 51 state pages, 12 guides, a weekly page, a ZIP finder (29,000+ ZIP codes), 806 calendar files. Sitemap: 474 URLs. |
| **Cost** | The domain only: about $11 a year (Cloudflare Registrar). Hosting, SSL and email forwarding are free. |
| **Author shown on the site** | **Lawn Farmer** (a pen name). The owner's real name must never appear on the site or in this public repository. |
| **Status** | Live. AdSense review requested and pending. Search Console and Bing set up. Daily rebuild running. |

---

## 2. How it was built, step by step

All of this happened on 11 December 2026, in one Claude Code cloud session working with the owner.

| # | Phase | What was done | Commit |
|---|---|---|---|
| 1 | Starter | A static site generator built for AdSense: legal pages, `ads.txt`, ad placement rules, SEO tags, a readiness audit (`npm run audit`), a revenue planner (`npm run plan`). Strategy in `PLAYBOOK.md`. | `5bac878` |
| 2 | AdSense account | The owner created the AdSense account (Individual) with no site yet. Steps in `ADSENSE-SETUP.md`. Publisher ID `pub-8607230510050151` added to the site. | `7499fbb`, `e3bf417` |
| 3 | Market research | Checked Google's own RPM data, payout timeline, AI Overviews studies and the .com registry. Rejected news/trends sites (lowest pay) and calculator sites (being cloned at scale). Chose lawn timing: top-paying category (Home & Garden, about $13 per 1,000 US pageviews), least copied, needs live local data. Evidence in `STRATEGY.md`. | `c689276` → `1f49232` |
| 4 | The site | Built LawnWindow: NOAA climate data for every area, timing rules from university extension services, city/state/home pages, ZIP finder, calendar feeds, six guides. | `877ac19`, `1c3d1bf` |
| 5 | Domain and hosting | The owner bought `lawnwindow.com` at Cloudflare Registrar and connected the repo to Cloudflare Pages. `www` is the main address; the bare domain redirects to it. | — (dashboard) |
| 6 | Email | Cloudflare Email Routing forwards `hello@lawnwindow.com` to the owner's inbox. | — (dashboard) |
| 7 | AdSense site | Site added in AdSense → Sites, verified with the code snippet already on every page, review requested. | — (dashboard) |
| 8 | Search engines | Google Search Console (Domain property, verified through Cloudflare, sitemap submitted). Bing Webmaster Tools (imported from Search Console, sitemap submitted). Cloudflare Crawler Hints switched on. | — (dashboard) |
| 9 | Daily rebuild | A GitHub Actions job pushes a one-line commit every morning, which makes Cloudflare rebuild the site with fresh weather. No secret or deploy hook needed. | `0c95d6c`, `d307d02` |
| 10 | More content | Weed killer, dethatching, dormant seeding, mowing and fall weed preventer dates, with five more guides. | `6fc4947`, `162fda4` |
| 11 | Link bait | A 25-year crabgrass timing study for 193 areas, a downloadable CSV, and outreach email templates (`OUTREACH.md`). | `1ba42c3` |
| 12 | Design | Logo icon, favicons, 12 task icons, a drawn illustration per guide, share images. | `8967da4` |
| 13 | Privacy | Byline changed to the pen name "Lawn Farmer". | `5dca04a` |
| 14 | Photos | A credited, freely licensed photo on every guide and city page, set up for image results in search. | `f1d35e0` |
| 15 | Handover | This guide and `CLAUDE.md`. | `24876a6` |
| 16 | State pages | The 51 state pages rebuilt as full calendars answering "when to … in <state>" searches. | `0b78857` |
| 17 | Live map | `/map/`: every area as a dot, coloured by whether each job is open, opening soon, later or done. Rebuilt daily. Link bait for news and forums. | see `git log` |
| 18 | Growth plan | Outside research turned into a dated plan for 2027: `PLAN-2027.md`. | `7cb8ab8` |
| 19 | City pages | A short answer at the top, the Illinois Extension note, two reminders in every calendar event, a "Pick your day" planner, and a days early/late line once this season's weather counts. | `ad2987a` |
| 20 | Search engines | Sitemap dates move only when a page really changes; changed pages are sent to IndexNow. | `808a2ca`, `4d28bfd` |
| 21 | Share images | 16:9 map cards for home, `/map/`, `/this-week/` and each state page. "Urban Honolulu" (the Census name) renamed Honolulu, with a 301 from the old address. | see `git log` |

---

## 3. Accounts and services

All accounts belong to the owner. Claude has no login to any of them; it works through the GitHub repository and the owner's screenshots.

| Service | Used for | Setup | Status |
|---|---|---|---|
| **GitHub** | Code, history, daily rebuild job | This repository. Production branch `ccr-0d7aaa7e-vtavy3`. | ✅ |
| **Cloudflare Registrar** | Domain `lawnwindow.com` | 1 year, auto-renew on. Renews each December: keep a valid card on file. | ✅ |
| **Cloudflare Pages** | Hosting, free SSL | Project `lawnwindow`, Git integration. Build command `npm run build:live`, output `dist`, variable `NODE_VERSION` = `22`, production branch `ccr-0d7aaa7e-vtavy3`. Custom domains `www.lawnwindow.com` and `lawnwindow.com`. | ✅ |
| **Cloudflare DNS and rules** | Redirect | Redirect rule: `lawnwindow.com` → `https://www.lawnwindow.com` (301). | ✅ |
| **Cloudflare Email Routing** | `hello@lawnwindow.com` | Forwards to the owner's inbox. | ✅ |
| **Cloudflare Crawler Hints** | Tells Bing and others when pages change | Caching → Configuration. | ✅ |
| **Google AdSense** | Ads and payments | Individual account. Payment profile done. Site connected with the code snippet; **review pending**. Auto ads only (no manual ad slots yet). | ⏳ |
| **Google Search Console** | Google indexing | Domain property `lawnwindow.com`, sitemap `https://www.lawnwindow.com/sitemap.xml`. | ✅ |
| **Bing Webmaster Tools** | Bing, DuckDuckGo, AI search | Imported from Search Console, sitemap submitted. | ✅ |
| **Cloudflare deploy hook `daily`** | Not used | Created earlier, then replaced by the commit-based rebuild. Can be deleted. | Unused |

**AdSense payment timeline (Google's own rules):** no payment below $100; a $10 balance triggers a PIN letter by post; a month's earnings are finalized on the 3rd and paid the 21st–26th of the next month.

---

## 4. Tools used

### In the code

| Tool | Role |
|---|---|
| **Node.js 22** (`.nvmrc`) | Runs everything. ES modules (`.mjs`). |
| **marked** | Markdown to HTML. |
| **gray-matter** | Front matter at the top of each article. |
| **us-atlas, d3-geo, topojson-client** (dev only) | Only for `npm run lawn:map`: Census state shapes and the map projection. |
| **Playwright + Chromium** | Only for `npm run art` (renders favicons, share images and photo crops). Run locally; the results are committed because the Cloudflare build has no browser. |
| **node:test** | Tests (`npm test`). |
| **GitHub Actions** | `.github/workflows/daily-rebuild.yml`. |

No framework, no database, no server. The site is plain HTML with inlined CSS and two small scripts.

### Data sources (all public and free to reuse)

| Source | What it gives |
|---|---|
| US Census (population estimates, Gazetteer, ZCTA) | Cities of 50,000+ people, their coordinates, ZIP code areas |
| NOAA station records via the Regional Climate Centers' **ACIS** service | 25 years of daily highs and lows per station, and this season's observations |
| **National Weather Service API** | The 7-day forecast for each area |
| University extension services (Michigan State, Purdue, Iowa State, Minnesota, Illinois, Texas A&M, Georgia, NC State, Clemson, Penn State, Nebraska and others) | The timing rules. Each is cited in `src/lawn/rules.mjs` and on the guide pages. |
| Google AdSense calculator data | RPM by category and region (`data/adsense-rpm-estimates.json`) |
| Wikimedia Commons | The 13 photos (public domain or Creative Commons, credited under each photo) |

### Used by Claude during the work

`gh api` (GitHub REST), `curl`, web search, Playwright screenshots for visual checks, and the repo's own `npm test` and `npm run audit`.

---

## 5. How the repository is organized

### Branches

| Branch | Role |
|---|---|
| **`ccr-0d7aaa7e-vtavy3`** | **Production.** Cloudflare Pages builds it. Every push goes live in about 2 minutes. All work is committed here. |
| `main` | The repository's default branch. GitHub runs the daily schedule from it. The daily job fast-forwards it to production, so it is never more than a day behind. |

### Files and folders

```
site.config.json          site name, URL, author (pen name), contact email, AdSense ID, ad rules
content/
  articles/               the 12 guides (Markdown + front matter)
  pages/                  About, Contact, Privacy Policy, Terms, Disclaimer
data/
  lawn/areas.json         the 405 areas: cities, NOAA station, forecast URL (committed)
  lawn/zips.json          ZIP code → area, for the ZIP finder (committed)
  lawn/us-map.json        each area's position on the US map (committed)
  lawn/climate/*.json     per-area frost dates, normals, degree-day curves (committed)
  lawn/season/            this season's weather, fetched at each build (NOT committed)
  photos.json             photo credits, licenses and crop focus points
  adsense-rpm-estimates.json, niche-crowding-*.json, demand-autocomplete-*.json   research snapshots
photos-src/               original photos; `npm run art` crops them into public/photos/
public/                   copied as-is to the site: favicons, manifest, share images (og/), photos/, data/*.csv,
                          _redirects (301s from old addresses, read by Cloudflare Pages)
src/
  build.mjs               the site generator: content + data → dist/
  audit.mjs               AdSense readiness audit
  plan.mjs, niche-check.mjs, new.mjs, serve.mjs   planner, crowding check, article scaffold, dev server
  make-art.mjs            renders favicons, share images, photo crops (needs Playwright)
  lib/                    templates, markdown, ads, content loading, artwork (art.mjs), utilities
  lawn/
    prepare.mjs           builds areas.json and zips.json (once a year)
    map-prepare.mjs       builds the US base map and area positions (after prepare)
    climate.mjs           builds climate/*.json from 25 years of NOAA data (once a year, in January)
    season.mjs            fetches this season's weather and the forecast (every build)
    rules.mjs             every timing rule, with its source and guards
    schedule.mjs          turns a rule + climate + season into a date window
    model.mjs, lib.mjs    degree days, dates, states
    pages.mjs             home, city, state and weekly pages; guide date tables
    render-parts.mjs      charts, calendar files, date labels
  assets/                 style.css (inlined into every page), lawn.js (ZIP finder, grass switch), tools.js
test/                     tests; test/fixtures/ holds the original generic starter used by the build tests
.github/workflows/daily-rebuild.yml   the daily rebuild
.last-rebuild             the timestamp the daily job commits
dist/                     build output (NOT committed)
```

### Documents in the repo

| File | What it is |
|---|---|
| **PROJECT-GUIDE.md** | This guide. |
| **CLAUDE.md** | Short working rules, loaded automatically by Claude Code. |
| **README.md** | Commands, configuration, how to write articles, deploy. |
| **STRATEGY.md** | The evidence behind the niche choice, revenue math, payout timeline, how each date rule was checked, risks. |
| **PLAYBOOK.md** | General AdSense playbook: niches, launch plan, ad optimization after approval, what gets accounts banned. |
| **ADSENSE-SETUP.md** | How the AdSense account was created and connected. |
| **OUTREACH.md** | How to earn links: who to write to, when, three email templates, a log table. |
| **PLAN-2027.md** | The dated growth plan for Dec 2026–Sep 2027, built from outside research: phases A–F (owner tasks vs code tasks), decision gates, scorecard, sources. |

---

## 6. How the site works

### Data pipeline

```
npm run lawn:prepare   (yearly)   Census + ACIS + NWS  →  data/lawn/areas.json, zips.json
npm run lawn:climate   (yearly)   25 years of NOAA     →  data/lawn/climate/<area>.json
npm run lawn:season    (daily)    this season + NWS     →  data/lawn/season/<area>.json
npm run lawn:map       (yearly)   Census state shapes   →  public/img/us-base.svg, data/lawn/us-map.json
npm run build                     everything above      →  dist/
```

`npm run build:live` = `lawn:season` then `build`. Cloudflare runs it on every push.

### Daily rebuild

1. At 10:23 UTC, GitHub Actions (on `main`) writes the time into `.last-rebuild` and pushes it to the production branch.
2. Cloudflare sees the push and rebuilds: fresh weather, fresh "open now" status.
3. The job then fast-forwards `main` to production.

**Sitemap dates and IndexNow** (`src/freshness.mjs`, last step of `npm run build:live`): the build hashes what each page says (its dates and statuses, plus the page code) into `dist/fingerprints.json`. On Cloudflare the script reads the live copy (the previous build): unchanged pages keep their sitemap date; changed or new pages get today's date and are sent to IndexNow (Bing, Yandex and others; Google does not use it). Pages that are gone (removed, or moved with a 301 in `public/_redirects`) are sent too, so the search engines find the redirect sooner. Pings go out only from production-branch builds. The key is public by design: `indexNow` in `site.config.json`, served at `/<key>.txt`. The step never fails a build.

If the workflow file is edited, push it to **both** branches by hand (GitHub does not let the job move a branch across a workflow change).

### Timing engine

Each task in `src/lawn/rules.mjs` is one rule. Rule types:

| Type | Meaning | Example |
|---|---|---|
| `gdd` | Growing degree days reach a range | Crabgrass preventer: 250–500 degree days (base 32°F) from Feb 15 |
| `frost` | Days before or after the area's frost dates | Cool-season seeding: 75–45 days before first fall frost |
| `normal` | The normal daily temperature crosses a value | First mowing: 4 weeks from a normal daily mean of 48°F |
| `fixed` | Fixed calendar dates | Used as a `fallback` where frost never comes, e.g. fall seeding Sep 15 – Oct 31 |
| `cold` | A cold spell long enough | Dormant seeding |

Guards (`applies`) hide a rule where it does not fit the climate, with a note (`naText`) instead. 20 rules in all. How each was checked against state calendars: `STRATEGY.md` → "How the dates were checked".

### Pages the build makes

| Page | Count | Notes |
|---|---|---|
| Home | 1 | ZIP finder, "open now" list, states, guides, seasonal illustration |
| City/area (`/chicago-il/`) | 403 | Schedule for both grass types, live status, crabgrass chart, frost dates, Q&A, grass photo, calendar buttons |
| State (`/states/illinois/`) | 51 | "Ohio lawn care calendar": one answer per searched question ("When should I plant grass seed in Ohio?") with the state's earliest and latest areas, a city-by-city table of the main jobs, frost dates. Targets state searches, the biggest local slice of demand (about 31% of suggestions name a state, 9% a city). |
| This week (`/this-week/`) | 1 | Jobs open now or within 7 days, across all areas |
| Map (`/map/`) | 1 | Live US map: 10 job buttons, dots coloured open / within 14 days / later / done / no date. In the header menu. |
| Guides | 12 | One per task, with sources, a date table for big cities, a photo |
| Legal | 5 | About, Contact, Privacy Policy, Terms, Disclaimer |
| Also | — | `ads.txt`, `sitemap.xml` (with images), `robots.txt`, `feed.xml`, `.ics` calendar files, `404.html` |

### The 12 guides (`content/articles/`)

| Slug | Topic |
|---|---|
| `when-to-apply-crabgrass-preventer` | Crabgrass preventer |
| `when-to-fertilize-your-lawn` | Fertilizer |
| `when-to-plant-grass-seed` | Seeding |
| `when-to-apply-grub-control` | Grub control |
| `when-to-aerate-your-lawn` | Aeration |
| `cool-season-vs-warm-season-grass` | Grass types |
| `when-to-apply-weed-killer` | Weed killer |
| `when-to-dethatch-your-lawn` | Dethatching |
| `dormant-seeding` | Seeding in winter |
| `fall-pre-emergent` | Fall weed preventer (warm-season) |
| `when-to-start-mowing` | First and last mowing |
| `crabgrass-timing-by-year` | 25-year data study (link bait), CSV at `/data/crabgrass-timing-2001-2025.csv` |

Guide front matter adds: `art: <season> <icon>` (drawn banner) and optionally `photo: <key>`. Shortcode `{{lawn-table rule-id … [dated]}}` inserts a date table for the largest cities.

### Images

| Kind | Where it comes from |
|---|---|
| Logo, 12 task icons, seasonal illustrations | Drawn as SVG in `src/lib/art.mjs` |
| Favicons, app icons, share images (`public/og/`) | Rendered by `npm run art`: 1200×630 for the guides; 1200×675 (16:9) map cards for home, `/map/`, `/this-week/` and each state page (`state-<slug>.png`, zoomed on the state with a dot per area). Rerun after changing the list of areas. |
| Photos (`public/photos/`) | Originals in `photos-src/`, credits in `data/photos.json`, cropped by `npm run art` into 4 sizes (16:9 at 1200 and 640 px, 4:3, 1:1) |

The photo is each page's share image and is listed in the structured data and the sitemap, so search engines can show it next to the result. `grass-cool` and `grass-warm` are the city-page photos.

### Ads

- Publisher ID in `site.config.json` → the AdSense script, the `google-adsense-account` meta tag and `ads.txt` on every page.
- **Auto ads only** for now. Manual slot IDs can be added later in `site.config.json` → `adsense.units`.
- `npm run dev` shows dashed boxes where ads would go; it never loads real ads.

---

## 7. How to make changes

### The routine

```bash
git fetch origin ccr-0d7aaa7e-vtavy3      # the daily bot also commits here
git merge --ff-only FETCH_HEAD            # if behind
# ... edit ...
npm test                                  # must pass
npm run audit                             # must say READY TO APPLY, 0 errors, 0 warnings
git add -A && git commit -m "…"           # end with the attribution lines the session gives
git push -u origin ccr-0d7aaa7e-vtavy3    # deploys live; retry up to 4 times on network errors
```

Then check the Cloudflare Pages check-run on the commit (`gh api repos/<owner>/<repo>/commits/<sha>/check-runs`) and test the live URLs.

### Common tasks

| Task | How |
|---|---|
| New guide | `npm run new -- "Title" --category "Lawn timing"`, write it, add `art:`, add a photo (below), run `npm run art`. Link it from 2+ other guides. |
| New timing rule | Add it to `src/lawn/rules.mjs` with its source, icon and guard; add a test in `test/lawn.test.mjs`; check the dates against the university's own calendar; add a row to `STRATEGY.md`. |
| New photo | Save as `photos-src/<slug>.jpg` (1200+ px wide, a license you may publish), add its entry in `data/photos.json` (alt, author, license, licenseUrl, source, changes, focus), run `npm run art`, commit `public/photos/`. |
| Change the look | `src/assets/style.css`, `src/lib/templates.mjs`, `src/lawn/pages.mjs`. Check desktop and mobile with Playwright: no horizontal overflow, no page errors. |
| Yearly data refresh (January) | `npm run lawn:climate` (and `lawn:prepare` if city lists changed), then commit `data/lawn/`. |

---

## 8. Rules to follow

### Privacy and security (strict)

- **The repository is public.** Never commit the owner's real name, email address, home address, country, phone, payment or ID details.
- The site's author is the pen name **Lawn Farmer**. Outreach emails are signed with a first name and "LawnWindow".
- Never ask the owner to paste passwords, API keys, deploy hooks or card details into the chat. Use the secure credential form for keys.
- Never put the owner's details in requests to outside services (use generic client names in User-Agents).
- Never mention unrelated sites or projects the owner may have.

### AdSense (an account ban loses all unpaid earnings)

- The owner never clicks their own ads.
- No bought traffic, click or traffic exchanges, bots, auto-refresh, or paid links.
- Keep the owner as the **only Admin** of AdSense.
- Do not change the ad code or site structure while the review is pending.

### Git and GitHub

- Commit and push only to `ccr-0d7aaa7e-vtavy3`. No force-push, no rebase of pushed history.
- If a push is rejected: `git fetch origin ccr-0d7aaa7e-vtavy3 && git merge --no-edit FETCH_HEAD`, push again.
- No pull requests unless the owner asks.
- Purchases and account changes are done by the owner; Claude gives exact steps.

### Content quality

- Every date rule comes from a named university source and is checked against that state's own calendar before publishing.
- Never cite a page that could not be read.
- Each guide needs real content, sources, and at least two internal links (the audit checks this).
- Photos: only public domain or Creative Commons, always credited.

### Talking with the owner

- Short, clear, organized answers: tables and bullets, no long text.
- The owner prefers action over questions ("You do it"): act where possible; ask only for things only the owner can do.
- The owner works from a phone and sends screenshots; give tap-by-tap steps for dashboards.

---

## 9. Status and next steps (as of 11 December 2026)

**The working plan is `PLAN-2027.md`.** Follow its phases and decision gates; the lists below are the short version.

### Waiting on others

| Item | Expected |
|---|---|
| AdSense review | Days to a few weeks. Google emails the result. If rejected, read the reason and fix it. |
| Google and Bing indexing | Home page indexed. Guides and city pages over 1–4 weeks. Logo replaces the grey globe in results after a re-crawl. |
| Traffic | Lawn season: mid-February to May, and early fall. Winter is quiet. |

### The owner's regular tasks

- About 10 outreach emails a week from `hello@lawnwindow.com`, mostly mid-February to mid-April (`OUTREACH.md`).
- A Search Console screenshot once a week (Pages and Performance).
- Forward the AdSense email when it arrives.
- Before December 2027: keep a valid card in Cloudflare for the domain renewal.
- Optional: make this repository private (GitHub → Settings → General → Danger Zone → Change visibility). The site and the daily rebuild keep working.
- Optional: delete the unused Cloudflare deploy hook `daily`.

### After AdSense approval

- Watch RPM and page RPM per page in AdSense reports.
- Test manual ad slots (in-article, after content) against Auto ads; see `PLAYBOOK.md` section 3.
- Set up the consent message for European visitors if AdSense asks.

### Ideas not built yet

- More guides chosen from Search Console queries once data exists: lawn care calendar hub, winterizer fertilizer, sod.
- Small data fixes: `coeur-d-alene-id` and `enid-ok` have no climate data (so 403 of 405 areas have pages); Victorville's frost count looks off; the Los Angeles warm-season first-fertilizer fallback lands in June.

---

## 10. Quick reference

| What | Where |
|---|---|
| Live site | https://www.lawnwindow.com |
| Preview address | https://lawnwindow.pages.dev |
| Sitemap | https://www.lawnwindow.com/sitemap.xml |
| ads.txt | https://www.lawnwindow.com/ads.txt |
| Production branch | `ccr-0d7aaa7e-vtavy3` |
| Daily rebuild | 10:23 UTC, `.github/workflows/daily-rebuild.yml` |
| AdSense publisher ID | `pub-8607230510050151` (public by design) |
| Contact email | `hello@lawnwindow.com` |

| Command | Does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Local preview at http://localhost:4321 |
| `npm run build` / `npm run build:live` | Build / fetch today's weather and build |
| `npm test` | Run the tests |
| `npm run audit` | AdSense readiness audit |
| `npm run art` | Favicons, share images, photo crops (needs Playwright) |
| `npm run lawn:prepare` / `lawn:climate` / `lawn:season` / `lawn:map` | Data steps |
| `npm run plan -- --goal 400 --category "Home & Garden" --region AMER` | Traffic needed for an income goal |
| `npm run niche -- name1 name2 …` | Is a niche already being copied? |
