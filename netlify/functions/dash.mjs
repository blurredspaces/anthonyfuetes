// /api/dash: pulls the dashboard numbers from the Google Analytics Data API.
// Needs these Netlify environment variables:
//   GA4_PROPERTY_ID          the numeric GA4 property ID
//   GA_SERVICE_ACCOUNT_JSON  the full JSON key of a service account with Viewer access to the property
//   DUB_API_KEY              optional, a Dub workspace API key for short link clicks
//   DASH_USER, DASH_PASSWORD the dashboard login (checked again here, not only at the edge)
import crypto from 'node:crypto';

const COOKIE = 'af_dash';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const b64url = buf => Buffer.from(buf).toString('base64url');

function signedIn(req) {
  const user = process.env.DASH_USER, pass = process.env.DASH_PASSWORD;
  if (!user || !pass) return false;
  const raw = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [exp, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const want = crypto.createHmac('sha256', user + ':' + pass).update('af-dash:' + exp).digest('hex');
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}

// Service account to short-lived access token (JWT bearer flow). Cached while the function stays warm.
let cached = { token: null, until: 0 };
async function accessToken(key) {
  if (cached.token && Date.now() < cached.until) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claims}`).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${sig}` }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error('Google sign-in failed: ' + (out.error_description || out.error || res.status));
  cached = { token: out.access_token, until: Date.now() + (out.expires_in - 120) * 1000 };
  return cached.token;
}

async function ga(path, token, body) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const out = await res.json();
  if (!res.ok) throw new Error('Google Analytics: ' + (out.error?.message || res.status));
  return out;
}

// Reads the service account key, forgiving the usual paste damage:
// surrounding quotes, real line breaks inside the private key, or a base64-encoded file.
// Error messages name what is wrong without ever echoing the key.
function readKey(raw) {
  let text = (raw || '').trim();
  if (!text) return { problem: 'GA_SERVICE_ACCOUNT_JSON is empty in Netlify. Paste the whole key file, then redeploy.' };
  if (/^['"`]/.test(text) && text.at(-1) === text[0]) text = text.slice(1, -1).trim();
  if (!text.startsWith('{')) {
    try { const decoded = Buffer.from(text, 'base64').toString('utf8').trim(); if (decoded.startsWith('{')) text = decoded; } catch {}
  }
  if (!text.startsWith('{')) return { problem: 'GA_SERVICE_ACCOUNT_JSON does not look like the key file. Open the .json file, copy everything from { to }, paste it as the value, then redeploy.' };
  let key;
  try { key = JSON.parse(text); } catch {
    try { key = JSON.parse(text.replace(/\r?\n/g, '\\n')); } catch {
      return { problem: 'GA_SERVICE_ACCOUNT_JSON is not complete JSON (it may be cut off). Paste the whole key file again, from { to }, then redeploy.' };
    }
  }
  if (!key.client_email) return { problem: 'GA_SERVICE_ACCOUNT_JSON has no client_email. Make sure it is the service account key file.' };
  if (!key.private_key) return { problem: 'GA_SERVICE_ACCOUNT_JSON has no private_key. Make sure it is the service account key file.' };
  key.private_key = key.private_key.replace(/\\n/g, '\n');
  return { key };
}

// GA rows to plain objects: { dims: [...], vals: [...] }
const rows = r => (r.rows || []).map(x => ({ dims: (x.dimensionValues || []).map(d => d.value), vals: x.metricValues.map(m => Number(m.value)) }));

async function gaReport(days) {
  const property = (process.env.GA4_PROPERTY_ID || '').trim().replace(/^properties\//, '');
  if (!property) throw new Error('GA4_PROPERTY_ID is missing in Netlify. Add it, then redeploy.');
  const { key, problem } = readKey(process.env.GA_SERVICE_ACCOUNT_JSON);
  if (problem) throw new Error(problem);

  const current = { startDate: `${days - 1}daysAgo`, endDate: 'today', name: 'current' };
  const previous = { startDate: `${days * 2 - 1}daysAgo`, endDate: `${days}daysAgo`, name: 'previous' };
  const top = (dimensions, metric, limit) => ({
    dateRanges: [current], dimensions: dimensions.map(name => ({ name })), metrics: [{ name: metric }],
    orderBys: [{ metric: { metricName: metric }, desc: true }], limit,
  });

  const token = await accessToken(key);
  const base = `properties/${property}`;
  const [a, b, live] = await Promise.all([
    ga(`${base}:batchRunReports`, token, { requests: [
      { dateRanges: [current, previous], metrics: ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'averageSessionDuration'].map(name => ({ name })) },
      { dateRanges: [current], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 100 },
      top(['pagePath'], 'screenPageViews', 8),
      top(['sessionSource'], 'sessions', 8),
      top(['city', 'region'], 'activeUsers', 10),
    ] }),
    ga(`${base}:batchRunReports`, token, { requests: [
      top(['deviceCategory'], 'activeUsers', 5),
      { ...top(['linkUrl'], 'eventCount', 10), dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'click' } } } },
    ] }),
    ga(`${base}:runRealtimeReport`, token, { metrics: [{ name: 'activeUsers' }] }),
  ]);

  const [totals, daily, pages, sources, cities] = a.reports;
  const [devices, clicks] = b.reports;
  const byRange = Object.fromEntries(rows(totals).map(r => [r.dims[0], r.vals]));
  const names = ['users', 'newUsers', 'sessions', 'pageViews', 'avgSessionSeconds'];
  const pick = v => Object.fromEntries(names.map((n, i) => [n, v ? v[i] : 0]));
  return {
    liveUsers: rows(live)[0]?.vals[0] || 0,
    totals: { current: pick(byRange.current), previous: pick(byRange.previous) },
    daily: rows(daily).map(r => ({ date: r.dims[0], users: r.vals[0] })),
    pages: rows(pages).map(r => ({ label: r.dims[0], value: r.vals[0] })),
    sources: rows(sources).map(r => ({ label: r.dims[0], value: r.vals[0] })),
    cities: rows(cities).filter(r => r.dims[0] !== '(not set)').map(r => ({ label: `${r.dims[0]}, ${r.dims[1]}`, value: r.vals[0] })),
    devices: rows(devices).map(r => ({ label: r.dims[0], value: r.vals[0] })),
    clicks: rows(clicks).map(r => ({ label: r.dims[0], value: r.vals[0] })),
  };
}

// Dub short links (links.theanthonyfuentes.com, dub.sh): clicks from the Dub analytics API.
// Needs DUB_API_KEY (a workspace key starting dub_, read-only is enough). Dub analytics requires a Pro plan.
const COUNTRY = new Intl.DisplayNames(['en'], { type: 'region' });
const wait = ms => new Promise(r => setTimeout(r, ms));
// Dub rate-limits analytics calls, so results are kept for 5 minutes per range while the function stays warm.
const dubCache = new Map();
async function dubReport(days) {
  const apiKey = (process.env.DUB_API_KEY || '').trim();
  if (!apiKey) return null;
  const hit = dubCache.get(days);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.data;
  try {
    const data = await dubFetch(apiKey, days);
    dubCache.set(days, { at: Date.now(), data });
    return data;
  } catch (err) {
    if (hit) return { ...hit.data, stale: true }; // older numbers beat an error
    throw err;
  }
}

async function dubFetch(apiKey, days) {
  const day = 86400000, now = Date.now();
  // Midnight Eastern, n days ago, as a UTC timestamp (matches the Eastern daily buckets).
  const startOf = n => {
    const t = new Date(now - n * day);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', timeZoneName: 'shortOffset' }).formatToParts(t).map(x => [x.type, x.value]));
    const off = Number((parts.timeZoneName.match(/GMT([+-]\d+)/) || [0, -5])[1]);
    return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, -off)).toISOString();
  };
  const range = { start: startOf(days - 1), end: new Date(now).toISOString() };
  const before = { start: startOf(days * 2 - 1), end: startOf(days - 1) };
  const get = async (groupBy, r = range) => {
    const q = new URLSearchParams({ event: 'clicks', groupBy, timezone: 'America/New_York', ...r });
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`https://api.dub.co/analytics?${q}`, { headers: { authorization: `Bearer ${apiKey}` } });
      const out = await res.json().catch(() => ({}));
      if (res.ok) return out;
      if (res.status === 429 && attempt < 3) {
        const after = Number(res.headers.get('retry-after'));
        await wait(Math.min(after > 0 ? after * 1000 : 700 * (attempt + 1), 2500));
        continue;
      }
      const msg = out.error?.message || `status ${res.status}`;
      if (res.status === 401) throw new Error('Dub rejected DUB_API_KEY. Create a new key in Dub (Settings, API Keys) and update it in Netlify.');
      if (res.status === 403) throw new Error('Dub says: ' + msg + ' (link analytics needs a Dub Pro plan and a key that can read analytics).');
      if (res.status === 429) throw new Error('Dub is limiting requests right now. Reload in a minute.');
      throw new Error('Dub: ' + msg);
    }
  };
  // One at a time: Dub turns away bursts of parallel analytics calls.
  const count = await get('count');
  const prior = await get('count', before);
  const series = await get('timeseries');
  const links = await get('top_links');
  const cities = await get('cities');
  const referers = await get('referers');
  // Every short link and where it points, so /dash can match a link to a tour date by destination.
  let known = [];
  try {
    const res = await fetch('https://api.dub.co/links?pageSize=100', { headers: { authorization: `Bearer ${apiKey}` } });
    if (res.ok) known = (await res.json()).map(l => ({ shortLink: l.shortLink, url: l.url }));
  } catch {}
  const country = c => { try { return COUNTRY.of(c); } catch { return c; } };
  // US and Canada: "City, ST". Elsewhere: "City, Country".
  const place = c => {
    const real = v => v && v !== '*' && v !== 'Unknown';
    if (!real(c.city)) return country(c.country);
    const state = real(c.region) ? c.region.replace(/^\w+-/, '') : '';
    return `${c.city}, ${['US', 'CA'].includes(c.country) && state ? state : country(c.country)}`;
  };
  return {
    clicks: count.clicks || 0,
    prior: prior.clicks || 0,
    daily: (series || []).map(p => ({ date: p.start, clicks: p.clicks })),
    links: (links || []).slice(0, 10).map(l => ({ label: l.shortLink || `${l.domain}/${l.key}`, value: l.clicks, url: l.url, title: l.title || '' })),
    cities: (cities || []).slice(0, 10).map(c => ({ label: place(c), value: c.clicks })),
    referers: (referers || []).slice(0, 8).map(r => ({ label: r.referer, value: r.clicks })),
    known,
  };
}

export default async (req) => {
  if (!signedIn(req)) return json({ error: 'Sign in at /dash first.' }, 401);
  const asked = Number(new URL(req.url).searchParams.get('days'));
  const days = [7, 28, 90].includes(asked) ? asked : 28;

  // Each source fails on its own, so a Dub problem never hides the Google numbers and vice versa.
  const [g, d] = await Promise.allSettled([gaReport(days), dubReport(days)]);
  return json({
    days,
    updated: new Date().toISOString(),
    ...(g.status === 'fulfilled' ? g.value : { gaError: g.reason.message }),
    dub: d.status === 'fulfilled' ? d.value : { error: d.reason.message },
  });
};

export const config = { path: '/api/dash' };
