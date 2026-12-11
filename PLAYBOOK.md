# The AdSense Playbook: the fastest way that actually pays

AdSense income is one formula:

```
Monthly earnings = Pageviews × Page RPM ÷ 1,000
```

**Page RPM** is what you earn per 1,000 pageviews. Everything below is about pushing one of three levers, in this order:

1. **RPM**: pick a niche and an audience that advertisers pay a lot to reach.
2. **Pageviews**: publish pages people search for, and get them indexed and found.
3. **Pages per visit**: every extra page a visitor opens is another set of ad impressions.

Run `npm run plan -- --goal 1000` to see what your goal means in traffic and articles.

---

## 0. The shortcuts that end at $0

There is no hack. Everything sold as "AdSense boost", "safe traffic" or "CTR tricks" gets accounts banned, and **a banned account forfeits its unpaid earnings and you can't open another**. Google's invalid-traffic detection is very good. Never:

- click your own ads, or ask friends, family, groups or "click exchanges" to click them;
- buy traffic from bots, traffic exchanges, pop-under networks or "AdSense-safe traffic" sellers;
- use auto-refresh, hidden ads, or ads placed right next to buttons or download links to get accidental clicks;
- label ads with anything other than "Advertisements" or "Sponsored links", or write "click here" / "support us" near them;
- publish copied, spun or mass-generated pages with no real value (rejected as "low value content", and Google Search demotes it as *scaled content abuse*).

Since 2024 AdSense pays publishers **per impression**, not per click. Even in theory, chasing clicks is the wrong game. Real pageviews from real search visitors are the game.

---

## 1. Choose the niche: this sets your RPM

Advertisers bid more where a customer is worth more. Google publishes its own estimate of earnings per 1,000 pageviews for 25 content categories and 3 regions (the calculator on adsense.google.com/start). By those numbers, the same 10,000 pageviews earn about **$9** (News) or about **$134** (Home & Garden, Americas).

| Category | Americas | Europe, Middle East, Africa | Asia Pacific |
|---|---|---|---|
| **Home & Garden** | **$13.37** | **$5.16** | $4.11 |
| Finance | $3.34 | $4.29 | $5.29 |
| Computers & Electronics | $4.34 | $2.60 | $4.04 |
| Health | $3.41 | $3.25 | $3.23 |
| Business & Industrial | $3.39 | $2.32 | $3.28 |
| Travel & Transportation | $2.95 | $3.25 | $2.08 |
| Median of all 25 categories | $2.66 | $2.28 | $2.18 |
| Sports / Books / News | about $1 | about $1 | $0.81–$1.66 |

These are Google's estimates per 1,000 pageviews, retrieved 11 Dec 2026, and Google says they are not a guarantee. The full table is in `data/adsense-rpm-estimates.json`, and `npm run plan` turns it into the traffic you need. See **[STRATEGY.md](STRATEGY.md)** for what this means for your choice.

**Pick a niche where four things overlap:** the category pays, people search for it, it is not already being copied, and you have something a copy would lack (your own data, local knowledge, customers or an audience). People should also have to *use* the page rather than just read an answer (see "Why tools" below).

### Check the crowd before you buy a domain

The best-paying category is public, so it attracts the most copies. On 11 Dec 2026, 15 of 31 obvious .com names for a home-project calculator site already hosted one, 13 of them on domains registered in 2026 (details in [STRATEGY.md](STRATEGY.md)). Run the same check on your own idea:

```bash
npm run niche -- name1 name2 name3   # 20 or more obvious brand names for the idea, without ".com"
```

It shows which names are registered, when, and whether they already host a live site with AdSense code. Many recent registrations with live look-alike sites means you would start as one more copy.

### Readers' country matters as much as the topic

RPM follows the **visitor's country**, not yours. Traffic from the US, UK, Canada, Australia and Western Europe typically pays several times more than traffic from most other regions. Write in the language of the highest-paying audience you can serve well. English reaches the biggest high-RPM markets. French content aimed at France, Belgium, Switzerland and Québec faces less competition and still pays reasonably.

### Check the money before you write: free CPC research

In **Google Ads → Keyword Planner** (free with a Google Ads account, no need to run ads), look at **"Top of page bid (high range)"** for your target keywords. High CPC topics produce high RPM pages. If the bids are pennies, the ads on that page will pay pennies too.

### Why tools, not articles

Since Google's AI Overviews, articles that only answer a question lose a large share of their clicks. In a 2026 randomized study (Agarwal & Sen), AI Overviews cut clicks to websites by 39.8% on searches where they appeared; informational searches drove the loss, and the effect on transactional and navigational searches was too small to measure. A tool page is something the visitor has to *use*, so it is less exposed, although no study has measured calculator sites directly.

Free tools also suit AdSense for older reasons:

- people use them repeatedly and stay on the page, so more ad impressions are actually seen;
- other sites link to them naturally, which builds the authority every new domain lacks;
- Google itself presents a calculator site (Omni Calculator: from 20,000 to over 18 million monthly visits) as an AdSense success story;
- they are genuinely useful, provided each tool page also carries real explanatory content. AdSense does not allow ads on screens with "low-value content".

A tool alone is no longer an edge: a calculator site can now be built in a day, and many are (see the check above). The tool has to rest on something a copy would lack.

Pair every tool with 5–10 supporting articles that answer related questions and link back to it. Add new tools to `src/assets/tools.js`.

---

## 2. The 90-day launch plan

### Days 1–3: set up

- [ ] Buy a domain (≈$10/year; Cloudflare Registrar sells at cost). AdSense only approves domains you own, not `*.github.io` or `*.pages.dev` subdomains.
- [ ] Deploy this repo on Cloudflare Pages (free, fast global CDN). See the README.
- [ ] Fill in `site.config.json`: name, real domain, contact email, author name and bio.
- [ ] Rewrite `content/pages/about.md` with your real story and expertise.
- [ ] Add the site to **Google Search Console** and **Bing Webmaster Tools**, verify it, and submit `/sitemap.xml` to both.

### Days 3–21: publish 20–30 strong pages, then apply

- [ ] Plan **topic clusters**: one pillar or tool page plus 5–10 supporting articles that link to it and to each other.
- [ ] Target **long-tail questions** a new site can win. Sources: Google autocomplete, "People also ask", related searches, Reddit/Quora threads, and Keyword Planner.
- [ ] Each page should be the best answer on the internet for its exact question: answer in the first two sentences, then go deeper. Include worked examples, tables, original data, photos you took, and mistakes to avoid. AI can help you draft, but every page needs facts you checked and experience you added.
- [ ] `npm run new -- "Title" --category Name` for each article; `npm run audit` until it says **READY TO APPLY**.
- [ ] Create your AdSense account and connect the site: follow **[ADSENSE-SETUP.md](ADSENSE-SETUP.md)** step by step (some settings can't be changed later). Paste your `pub-…` ID into `site.config.json` and redeploy (this adds the verification meta tag and `ads.txt`), then **Request review** once the audit passes.
- [ ] In AdSense → **Privacy & messaging**, publish a **European regulations (GDPR) message**. Google requires a certified consent tool for visitors from the EEA, UK and Switzerland, and AdSense's own tool is free and works with this site without code changes.

Approval usually takes from a few days to about four weeks. **Keep publishing while you wait.** Common rejections and fixes:

| Rejection | Fix |
|---|---|
| Low value content | More pages, longer and more original answers, no thin or near-duplicate pages. Wait for some pages to be indexed. |
| Site down or unavailable | The domain in AdSense must exactly match the live site (www vs non-www). Check that it loads for Google (Search Console → URL Inspection). |
| Policy violations | Remove copyrighted material, adult or shocking content, and anything AdSense prohibits. |
| ads.txt / verification | Redeploy after setting `adsense.client`; check `https://yourdomain/ads.txt`. |

### Days 21–90: build traffic

- **Search (main engine):** 3–5 new pages a week, every one internally linked. Use Search Console → URL Inspection → *Request indexing* for each new page. After 4–6 weeks, read **Search Console → Performance** and write more about the queries you're already getting impressions for.
- **Earn a few real links:** share your tools where they genuinely help (relevant subreddits that allow it, forums, Q&A answers), and offer them to bloggers who write about the topic.
- **Fast non-Google traffic:** Pinterest works very well for finance, home and DIY (pin infographics of your tables). Reddit and Quora work if you answer properly and link only when it adds value. Social traffic usually has a lower RPM than search, but it brings early visitors and links.

---

## 3. Optimize ads after approval

**Week 1: turn on Auto ads.** AdSense → Ads → By site → enable Auto ads with **anchor** and **vignette** formats on. It takes no code (the loader is already on every page) and Google's machine learning finds placements quickly.

**Once you have ~10,000 pageviews a month, test a hybrid layout.** Create units in AdSense → Ads → By ad unit, then paste the slot IDs into `site.config.json → adsense.units`:

| Position | Unit type | Why |
|---|---|---|
| `inArticle` | In-article | After the intro, then every ~350 words: high viewability |
| `sidebar` | Display | Sticky on desktop, so it stays in view the whole visit |
| `afterContent` | Multiplex | "Related content" style unit at the end of the article |
| `listing` | Display | Home and category pages |

Then, in Auto ads, reduce the in-page ad load and keep the anchor and vignette formats. Use AdSense's **Experiments** feature (under Optimization) to compare layouts properly instead of guessing.

**Rules that protect RPM:**

- Space beats quantity. Too many ads lower viewability and the price of every ad. Keep ads under 30% of the page height on mobile (Better Ads Standards).
- Keep pages fast. This starter has no web fonts, inlined CSS, and reserved ad space so ads never shift content (Core Web Vitals).
- Don't over-block ad categories in AdSense's blocking controls. Every blocked category is fewer bidders.

**Weekly, check these in AdSense → Reports:**

| Metric | What it tells you |
|---|---|
| **Page RPM** by page | Which topics pay. Write more like your top earners. |
| **Page RPM** by country | Whether your audience is where the money is. |
| **Impressions per pageview** | Ad load. Very low means Auto ads is too conservative or units are missing. |
| **Active View viewable %** | Share of ads actually seen. Above ~70% is healthy; low means ads are where people don't look. |

---

## 4. Scale

- **Refresh winners.** Every 3–6 months, update your top 20 pages: new numbers, new sections for new queries, a new `updated:` date.
- **More tools.** Every tool can be a traffic hub with its own cluster.
- **Pages per session.** Related links, in-text links and the sidebar tool list are built in; keep using them.
- **Outgrow AdSense when you qualify.** Managed ad networks such as Ezoic, Mediavine (including its Journey program for smaller sites) and Raptive run AdSense/Ad Manager demand alongside other bidders, and publishers often report noticeably higher RPMs. Each has its own traffic minimum, so check their current requirements once you have steady traffic.

## 5. Other channels that pay into the same AdSense account

- **YouTube Partner Program:** ad revenue sharing opens at 1,000 subscribers plus 4,000 qualified watch hours in 12 months, or 10 million qualified Shorts views in 90 days. **From 1 February 2027 the bar for new creators rises to 8,000 hours or 20 million Shorts views.** Mass-produced or templated AI content is not eligible. Videos about your niche can send viewers to your tools, and both pay through AdSense.

## 6. Getting paid

- Payments are issued monthly once your balance reaches the payment threshold (US$100 or the local equivalent).
- At about $10 of earnings Google mails a **PIN** to verify your address. Enter it promptly or payments are held.
- Submit your **tax information** (for most non-US publishers, the W-8BEN form) and complete **identity verification** in AdSense → Payments.
- One AdSense account per person. Use your real legal name; it must match your bank account.

---

## Realistic expectations

A new domain usually needs **3–9 months** before search traffic becomes steady, and most first-year sites earn modest amounts while the content compounds. Ahrefs found that only 1.74% of new pages reached Google's top 10 within a year (6.11% among pages with real English content), so plan for many pages and for patience. The sites that win publish genuinely useful pages consistently for a year, in a niche that pays, and keep improving what already works. This repo handles the technical side (speed, SEO, policy pages, ad placement, readiness checks). The content and the consistency are yours.
