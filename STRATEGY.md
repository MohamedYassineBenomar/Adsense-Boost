# Strategy check: what the official data says

Checked on 11 December 2026 against Google's own pages, Alphabet's SEC filing and published studies. Every number below has a source in the last section.

## Verdict

- **Fast money from AdSense is not possible.** Google's own numbers rule it out: a typical site earns about $2–5 per 1,000 pageviews.
- **AdSense can still pay, slowly, with one kind of site:** free tools in the best-paying category.
- **Recommended:** a site of home-project calculators (Google category *Home & Garden*), in US English first, then your other languages.
- **Cost:** a domain is about $10 a year. The real investment is months of building before meaningful income.

## The evidence

| # | Fact | Source |
|---|---|---|
| 1 | Google's estimated earnings per 1,000 pageviews: median **$2.18–$2.66** across 25 categories. Finance: $3.34–$5.29. **Home & Garden: $13.37 (Americas), $5.16 (Europe/Middle East/Africa)**, the top category in both regions. | AdSense calculator data |
| 2 | Publishers keep 80% after the advertiser platform's fee, about 68% overall when ads are bought through Google Ads. AdSense moved to paying per impression in early 2024. | AdSense Help, Google blog |
| 3 | AdSense states no traffic minimum and no site-age rule on its eligibility pages. Stated rejection reasons: insufficient content, content quality, navigation, duplicate account. "Don't place the ad code on auto-generated pages or pages with little to no original content." | AdSense Help |
| 4 | No ads are allowed on screens "without publisher-content or with low-value content". A tool page needs real content around the tool. | Google Publisher Policies |
| 5 | Only **1.74%** of new pages reached Google's top 10 within a year (6.11% among pages with real English content). 72.9% of top-10 pages are over 3 years old. | Ahrefs, May 2025 |
| 6 | AI Overviews cut clicks to websites by **39.8%** on searches where they appear. Informational searches drive the loss; for transactional and navigational searches the effect was too small to measure. | Agarwal & Sen, 2026 (randomized study) |
| 7 | Top-ranked pages get a 58% lower click-through rate when an AI Overview is present. | Ahrefs, Feb 2026 |
| 8 | Google Network revenue (ads on publishers' sites through AdSense, AdMob and Ad Manager) was **$21.73B** in the first nine months of 2026, down from $21.96B a year earlier. Google's total advertising revenue in Q3 grew from $74.2B to $82.0B. | Alphabet 10-Q, Q3 2026 |
| 9 | YouTube ad revenue sharing needs 1,000 subscribers plus 4,000 watch hours or 10M Shorts views. **From 1 Feb 2027: 8,000 hours or 20M Shorts views** for new creators. Mass-produced AI content is not eligible. | YouTube Help |
| 10 | Generating many pages "without adding value for users" is spam (scaled content abuse), whether made by AI or people. | Google Search Central |
| 11 | A calculator site can succeed on AdSense: Omni Calculator grew from 20,000 to over 18 million monthly visits. | Google publisher story, 2024 |
| 12 | Home & Garden ad activity in the US ramps up from mid-February and stays high through mid-May. | Microsoft Advertising, 2025 |

## What it means

- **AdSense pays little per visit, so it needs large traffic.** $1,000 a month takes about 75,000 pageviews in the best case (Home & Garden, Americas) and about 400,000 in a typical category.
- **Article sites are the wrong bet now.** AI answers absorb informational clicks (6, 7), and new pages rarely rank in their first year (5).
- **Don't expect rates to rise.** The publisher side of Google's ad business is flat while Google's own properties grow (8).
- **The opening that remains is pages people must use, not read:** tools, in the best-paying category (1, 6, 11).
- **Your edge:** you are a developer with a product already running in 7 languages. Tools are code, and localised tools (metric units, local materials) are real work that most competitors skip.
- **For comparison:** one BookCi subscriber pays €120 a year, about what 9,000 (US) to 23,000 (Europe) Home & Garden pageviews earn.

## Recommended strategy

| Decision | Choice | Why |
|---|---|---|
| Site | Free home-project calculators (paint, tile, concrete, flooring, mulch, gravel, wallpaper, decking and more), each with a visual result and a real guide | Highest official RPM (1); tool pages (6); needs content around each tool (4) |
| First market | US English | $13.37 per 1,000 pageviews (1) |
| Next markets | Spanish, German, French, Danish, Catalan, Arabic, with local units | $5.16 in Europe (1), less competition, and you already run 7 languages |
| Timing | Launch in December–January | Pages need time to be indexed before the spring ramp (12) |
| AdSense | Apply at about 30 strong pages; start with Auto ads | No traffic minimum (3) |
| Extra traffic | Pinterest | A strong channel for home and garden content |
| Hosting | Cloudflare Pages (free); no VPS needed | Fast worldwide, and your BookCi server stays untouched |

## What it can earn

Pageviews × Google's estimated RPM (fact 1). These are estimates, not promises.

| Monthly pageviews | Mostly US visitors ($13.37) | Mostly European visitors ($5.16) |
|---|---|---|
| 10,000 | $134 | $52 |
| 50,000 | $669 | $258 |
| 100,000 | $1,337 | $516 |
| 500,000 | $6,685 | $2,580 |

A realistic path is first dollars 2–3 months after launch and hundreds of dollars a month within 6–12 months **if** the pages rank. Many new sites never get there (5).

## Risks that remain

- **Competition:** Omni Calculator, Inch Calculator, calculator.net and the big retailers already rank for the main searches. A new site has to win specific, long-tail calculators first.
- **Google answering directly:** simple calculations can be done inside search results. Calculators with visual plans, material lists and cut lists are harder to replace.
- **RPM:** Google's figure is a regional average, and "Americas" includes Latin America. Your real RPM may be higher or lower.
- **Approval:** AdSense approval is never guaranteed.
- **Season:** home and garden demand is weaker in winter.

## Not verified

- No study measures calculator sites specifically under AI Overviews. The claim that tools are less exposed is an inference from fact 6.
- Search volume for each calculator. Check each one in Google Ads → Keyword Planner before building it.
- Why Google Network revenue fell. The filing's table was read; its explanation section was not.

## Sources

1. [AdSense revenue calculator](https://adsense.google.com/start/), data file `calculator-data.json`, saved in `data/adsense-rpm-estimates.json`
2. [AdSense revenue share](https://support.google.com/adsense/answer/180195?hl=en); [Updates to how publishers monetize with AdSense](https://blog.google/products/adsense/evolving-how-publishers-monetize-with-adsense/) (Google, Nov 2023)
3. [Eligibility requirements for AdSense](https://support.google.com/adsense/answer/9724?hl=en); [Your AdSense account wasn't approved](https://support.google.com/adsense/answer/81904?hl=en); [Make sure your site's pages are ready for AdSense](https://support.google.com/adsense/answer/7299563?hl=en)
4. [Google Publisher Policies](https://support.google.com/adsense/answer/10502938?hl=en)
5. [How long does it take to rank in Google?](https://ahrefs.com/blog/how-long-does-it-take-to-rank/) (Ahrefs, May 2025)
6. [AI Overviews cut publisher clicks 39.8% in first randomized study](https://ppc.land/ai-overviews-cut-publisher-clicks-39-8-in-first-randomized-study/) (PPC Land report of Agarwal & Sen, SSRN, 2026)
7. [AI Overviews reduce clicks, update](https://ahrefs.com/blog/ai-overviews-reduce-clicks-update/) (Ahrefs, Feb 2026)
8. [Alphabet Form 10-Q, quarter ended 30 Sept 2026](https://www.sec.gov/Archives/edgar/data/0001652044/000165204426000084/goog-20260930.htm), Note 2
9. [YouTube Partner Program overview & eligibility](https://support.google.com/youtube/answer/72851?hl=en); [Changes to the YouTube Partner Program](https://support.google.com/youtube/answer/12843009?hl=en); [YouTube channel monetization policies](https://support.google.com/youtube/answer/1311392?hl=en)
10. [Spam policies for Google web search](https://developers.google.com/search/docs/essentials/spam-policies); [Guidance on generative AI content](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content)
11. [Omni Calculator publisher story](https://www.google.com/ads/publisher/stories/omni_calculator/) (Google)
12. [Home and Garden spring shopping trends](https://about.ads.microsoft.com/en/blog/post/february-2025/build-a-successful-home-and-garden-campaign-with-these-spring-shopping-trends) (Microsoft Advertising, Feb 2025)
