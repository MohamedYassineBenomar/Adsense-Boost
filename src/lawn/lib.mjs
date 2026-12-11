// Shared helpers for the lawn data pipeline (Node only).
import zlib from 'node:zlib';

export const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

/** Great-circle distance in km between two [lat, lon] points. */
export function haversineKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Nearest item to `point` among `items` (each with .lat/.lon). Returns { item, km } or null. */
export function nearest(point, items) {
  let best = null;
  for (const item of items) {
    const km = haversineKm(point, [item.lat, item.lon]);
    if (!best || km < best.km) best = { item, km };
  }
  return best;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** fetch with retries and exponential backoff. Returns parsed JSON (or text with {text:true}). */
export async function fetchRetry(url, { method = 'GET', body, headers = {}, retries = 4, text = false, timeoutMs = 60000 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { 'content-type': 'application/json', ...headers } : headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 404) throw Object.assign(new Error(`404 ${url}`), { fatal: true });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return text ? await res.arrayBuffer() : await res.json();
    } catch (err) {
      lastErr = err;
      if (err.fatal) break;
      await sleep(1000 * 2 ** attempt);
    }
  }
  throw lastErr;
}

/** Run fn over items with at most `size` in flight. */
export async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i], i);
      }
    })
  );
  return results;
}

/** Extract the first file of a .zip archive (stored or deflated), as a Buffer. */
export function unzipFirst(buf) {
  if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error('not a zip file');
  const method = buf.readUInt16LE(8);
  const nameLen = buf.readUInt16LE(26);
  const extraLen = buf.readUInt16LE(28);
  // Sizes in the local header can be zero when a data descriptor is used; read them from the central directory.
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const compSize = buf.readUInt32LE(cdOffset + 20);
  const start = 30 + nameLen + extraLen;
  const data = buf.subarray(start, start + compSize);
  if (method === 0) return Buffer.from(data);
  if (method === 8) return zlib.inflateRawSync(data);
  throw new Error(`unsupported zip method ${method}`);
}

/** Parse a tab- or comma-separated text with a header row into objects. */
export function parseTable(text, sep) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const split = sep === ',' ? splitCsvLine : (l) => l.split(sep);
  const head = split(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = split(line);
    return Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? '').trim()]));
  });
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/** "Columbus city" -> "Columbus"; "Nashville-Davidson metropolitan government (balance)" -> "Nashville". */
export function cleanPlaceName(name) {
  let n = name.replace(/\s*\(balance\)$/i, '');
  n = n.replace(/\s+(city and borough|consolidated government|metropolitan government|metro government|unified government|urban county|municipality|borough|city|town|village|CDP)$/i, '');
  n = n.replace(/\/.*$/, ''); // "Louisville/Jefferson County" -> "Louisville"
  n = n.replace(/-(Davidson|Fayette|Bibb County|Clarke County|Richmond County|Muscogee|Cusseta-Chattahoochee County)$/i, '');
  n = n.replace(/^.*\((.+)\)$/, '$1'); // "San Buenaventura (Ventura)" -> "Ventura"
  return (NAME_FIXES[n.trim()] || n).trim();
}

// Official names that differ from what people search for.
const NAME_FIXES = { 'Boise City': 'Boise', 'Urban Honolulu': 'Honolulu' };

/** Station names arrive in capitals: "DALLAS FAA AP" -> "Dallas FAA AP". */
export function titleCaseStation(s) {
  return String(s)
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\bMc([a-z])/g, (m, c) => 'Mc' + c.toUpperCase())
    .replace(/\b(Ap|Intl|Afb|Nas|Wfo|Wso|Faa|Ny|Nws|Us|Ii)\b/g, (m) => m.toUpperCase());
}
