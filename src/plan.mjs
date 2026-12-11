#!/usr/bin/env node
// Revenue planner: how much traffic and content you need to hit a monthly AdSense income goal.
//
//   npm run plan -- --goal 1000 --rpm 12 --views 300
//
//   --goal   monthly income target in USD                       (default 1000)
//   --rpm    your page RPM: earnings per 1,000 pageviews        (default: show a range)
//   --views  average monthly pageviews per article once ranked  (default 300)
//   --rate   articles you can publish per week                  (default 5)

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), [])
);
const num = (v, d) => (v != null && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);

const goal = num(args.goal, 1000);
const views = num(args.views, 300);
const rate = num(args.rate, 5);
const rpms = args.rpm ? [num(args.rpm, 10)] : [2, 5, 10, 20, 30];

const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
const int = (n) => Math.ceil(n).toLocaleString('en-US');
const pad = (s, w) => String(s).padStart(w);

console.log(`\nGoal: ${usd(goal)}/month · each article averages ${views.toLocaleString('en-US')} pageviews/month · you publish ${rate}/week\n`);
console.log(`${pad('Page RPM', 9)} ${pad('Pageviews/mo', 14)} ${pad('Per day', 9)} ${pad('Articles', 9)} ${pad('Weeks to write', 15)}`);
for (const rpm of rpms) {
  const pv = (goal / rpm) * 1000;
  const articles = pv / views;
  console.log(`${pad('$' + rpm, 9)} ${pad(int(pv), 14)} ${pad(int(pv / 30), 9)} ${pad(int(articles), 9)} ${pad(int(articles / rate), 15)}`);
}
console.log(`
How to read this:
  • Page RPM = AdSense earnings per 1,000 pageviews. Find yours in AdSense → Reports once you have data.
    Rough guide: entertainment/general $1–5, tech/home/travel $3–10, finance/insurance/legal/B2B in US/UK/CA/AU $10–30+.
    These are wide ballparks, not promises: geography, season and layout move RPM a lot.
  • New pages typically take 3–9 months to reach steady traffic, so the weeks to write are not weeks to earn.
  • Raising RPM (niche, geography, layout) and pageviews per visit (internal links, tools) cuts the articles you need.
`);
