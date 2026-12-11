import { createRequire } from 'node:module';
import { esc } from './util.mjs';

const require = createRequire(import.meta.url);
const tools = require('../assets/tools.js');

export const TOOL_NAMES = Object.keys(tools.TOOLS);

function currencySymbol(locale, currency) {
  const part = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0).find((p) => p.type === 'currency');
  return part ? part.value : currency;
}

function field(name, f, symbol) {
  const id = `${name}-${f.name}`;
  if (f.kind === 'select') {
    const options = f.options
      .map(([value, label]) => `<option value="${esc(value)}"${value === f.value ? ' selected' : ''}>${esc(label)}</option>`)
      .join('');
    return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.name}">${options}</select></div>`;
  }
  const attrs = [
    `id="${id}"`,
    `name="${f.name}"`,
    'type="number"',
    'inputmode="decimal"',
    `value="${esc(f.value)}"`,
    `step="${f.step ?? 'any'}"`,
    f.min != null ? `min="${f.min}"` : '',
    f.max != null ? `max="${f.max}"` : '',
  ].filter(Boolean).join(' ');
  const prefix = f.kind === 'money' ? `<span aria-hidden="true">${esc(symbol)}</span>` : '';
  const suffix = f.kind === 'percent' ? '<span aria-hidden="true">%</span>' : '';
  return `<div class="field"><label for="${id}">${esc(f.label)}</label><div class="input">${prefix}<input ${attrs}>${suffix}</div></div>`;
}

/** Server-render a tool with its default values already calculated. */
export function renderTool(name, cfg) {
  const def = tools.TOOLS[name];
  if (!def) throw new Error(`Unknown tool "${name}". Available tools: ${TOOL_NAMES.join(', ')}`);
  const { locale, currency } = cfg.site;
  const values = Object.fromEntries(def.fields.map((f) => [f.name, f.value]));
  const res = tools.present(name, values, tools.makeFmt(locale, currency));
  if (res.error) throw new Error(`Tool "${name}" default values are invalid: ${res.error}`);
  const out = res.out;
  const symbol = currencySymbol(locale, currency);

  const stats = def.outputs
    .map((o) => `<div class="stat${o.main ? ' stat--main' : ''}"><span class="stat__label">${esc(o.label)}</span><span class="stat__value" data-out="${o.key}">${esc(out[o.key])}</span></div>`)
    .join('');
  const table = def.table
    ? `<details class="tool__table"><summary>${esc(def.table.summary)}</summary><div class="table-wrap"><table><thead><tr>${def.table.head
        .map((h) => `<th scope="col">${esc(h)}</th>`)
        .join('')}</tr></thead><tbody data-out="rows">${out.rows}</tbody></table></div></details>`
    : '';

  return `<section class="tool" data-tool="${name}" data-locale="${esc(locale)}" data-currency="${esc(currency)}">
<form class="tool__form" novalidate>${def.fields.map((f) => field(name, f, symbol)).join('')}</form>
<div class="tool__results" aria-live="polite">${stats}</div>
<p class="tool__error" data-out="error" role="alert" hidden></p>
${table}
</section>`;
}
