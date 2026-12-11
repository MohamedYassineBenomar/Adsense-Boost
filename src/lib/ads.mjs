import { esc } from './util.mjs';

const KEBAB = { inArticle: 'in-article', sidebar: 'sidebar', afterContent: 'after-content', listing: 'listing' };

function insAttributes(type) {
  switch (type) {
    case 'in-article':
      return 'style="display:block;text-align:center" data-ad-layout="in-article" data-ad-format="fluid"';
    case 'multiplex':
      return 'style="display:block" data-ad-format="autorelaxed"';
    case 'vertical':
      return 'style="display:block" data-ad-format="vertical"';
    default:
      return 'style="display:block" data-ad-format="auto" data-full-width-responsive="true"';
  }
}

/**
 * Markup for one manual ad unit at `position`.
 * - Real unit: publisher ID is valid and the position has a numeric slot ID.
 * - Dev placeholder: in `npm run dev`, so you can see where ads will go.
 * - Otherwise: nothing (Auto ads, if enabled in AdSense, can still place ads).
 */
export function adUnit(cfg, position, { dev = false } = {}) {
  const unit = cfg.adsense.units[position];
  if (!unit) return '';
  const cls = `ad ad--${KEBAB[position] || position}`;
  if (cfg.adsense.valid && /^\d+$/.test(unit.slot)) {
    return `<div class="${cls}"><span class="ad__label">Advertisements</span><ins class="adsbygoogle" ${insAttributes(unit.type)} data-ad-client="${esc(cfg.adsense.client)}" data-ad-slot="${esc(unit.slot)}"></ins></div>`;
  }
  if (dev) {
    return `<div class="${cls} ad--placeholder"><span class="ad__label">Advertisements</span><div class="ad__ph">${esc(position)} · ${esc(unit.type)}</div></div>`;
  }
  return '';
}

/** <head> tags: AdSense loader (also powers Auto ads) and the account meta tag used for site verification. */
export function adHead(cfg) {
  if (!cfg.adsense.valid) return '';
  const client = esc(cfg.adsense.client);
  return `<meta name="google-adsense-account" content="${client}">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`;
}

/**
 * Fills manual units once layout is known. Units hidden at the current screen size
 * (e.g. the desktop sidebar on a phone) are removed instead of requested, which avoids
 * "availableWidth=0" errors and wasted requests.
 */
export const AD_PUSH_SCRIPT = `<script>(function(){var q=window.adsbygoogle=window.adsbygoogle||[];document.querySelectorAll('ins.adsbygoogle:not([data-adsbygoogle-status])').forEach(function(el){if(!el.offsetWidth){el.parentNode.remove();return;}q.push({});});})();</script>`;

export function adsTxt(cfg) {
  if (!cfg.adsense.valid) return null;
  const lines = [`google.com, ${cfg.adsense.pubId}, DIRECT, f08c47fec0942fa0`, ...cfg.adsense.adsTxtExtra];
  return lines.join('\n') + '\n';
}
