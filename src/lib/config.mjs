import fs from 'node:fs';
import path from 'node:path';

export const PLACEHOLDER_CLIENT = 'ca-pub-0000000000000000';

/** Ad positions the templates know about, and the AdSense unit type each uses by default. */
export const AD_POSITIONS = {
  inArticle: 'in-article',
  sidebar: 'display',
  afterContent: 'multiplex',
  listing: 'display',
};

export function loadConfig(root) {
  const file = path.join(root, 'site.config.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

  const site = { ...raw.site };
  site.url = String(site.url || 'http://localhost:4321').replace(/\/+$/, '');
  site.language ||= 'en';
  site.locale ||= 'en-US';
  site.currency ||= 'USD';
  site.author = { name: 'Editorial team', bio: '', url: '/about/', ...site.author };

  const adsense = { ...raw.adsense };
  // Accept the ID as AdSense shows it on Account information ("pub-…") or in ad code ("ca-pub-…").
  adsense.client = String(adsense.client || '').trim().replace(/^pub-/, 'ca-pub-');
  adsense.valid = /^ca-pub-\d{16}$/.test(adsense.client) && adsense.client !== PLACEHOLDER_CLIENT;
  adsense.pubId = adsense.client.replace(/^ca-/, '');
  adsense.units = { ...adsense.units };
  for (const [pos, type] of Object.entries(AD_POSITIONS)) {
    const u = adsense.units[pos];
    const unit = typeof u === 'string' ? { slot: u } : { ...u };
    unit.slot = String(unit.slot || '').trim();
    unit.type ||= type;
    adsense.units[pos] = unit;
  }
  adsense.inArticle = { firstAfterParagraph: 2, minWordsBetween: 350, max: 3, minWordsAfter: 150, ...adsense.inArticle };
  adsense.adsTxtExtra = Array.isArray(adsense.adsTxtExtra) ? adsense.adsTxtExtra : [];

  // IndexNow: the key (also served at /<key>.txt) and the branch whose builds may send pings.
  const indexNow = { key: String(raw.indexNow?.key || ''), productionBranch: String(raw.indexNow?.productionBranch || '') };
  return { site, adsense, analytics: { ...raw.analytics }, indexNow };
}
