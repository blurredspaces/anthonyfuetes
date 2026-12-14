// /api/dash: pulls the dashboard numbers from the Google Analytics Data API.
// Needs these Netlify environment variables:
//   GA4_PROPERTY_ID          the numeric GA4 property ID
//   GA_SERVICE_ACCOUNT_JSON  the full JSON key of a service account with Viewer access to the property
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
const TICKET = { filter: { fieldName: 'eventName', stringFilter: { value: 'ticket_click' } } };
// Ticket clicks from visits that came in on a Meta ad (utm_source meta, facebook or instagram with a paid utm_medium).
const META_AD = { andGroup: { expressions: [
  TICKET,
  { filter: { fieldName: 'sessionSource', stringFilter: { matchType: 'FULL_REGEXP', value: '.*(meta|facebook|fb|instagram|ig).*', caseSensitive: false } } },
  { filter: { fieldName: 'sessionMedium', stringFilter: { matchType: 'FULL_REGEXP', value: '.*(paid|cpc|ppc|ads?).*', caseSensitive: false } } },
] } };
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
  const [a, b, live, t] = await Promise.all([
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
    // Ticket clicks: the ticket_click event sent by assets/track.js.
    ga(`${base}:batchRunReports`, token, { requests: [
      { dateRanges: [current, previous], metrics: [{ name: 'eventCount' }], dimensionFilter: TICKET },
      { dateRanges: [current], dimensions: [{ name: 'date' }], metrics: [{ name: 'eventCount' }], dimensionFilter: TICKET, orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 100 },
      { ...top(['linkUrl'], 'eventCount', 25), dimensionFilter: TICKET },
      { ...top(['sessionCampaignName', 'sessionSourceMedium'], 'eventCount', 10), dimensionFilter: TICKET },
      { dateRanges: [current, previous], metrics: [{ name: 'eventCount' }], dimensionFilter: META_AD },
    ] }),
  ]);

  const [totals, daily, pages, sources, cities] = a.reports;
  const [devices, clicks] = b.reports;
  const [tTotals, tDaily, tLinks, tCampaigns, tMeta] = t.reports;
  const mRange = Object.fromEntries(rows(tMeta).map(r => [r.dims[0], r.vals[0]]));
  const tRange = Object.fromEntries(rows(tTotals).map(r => [r.dims[0], r.vals[0]]));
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
    tickets: {
      clicks: tRange.current || 0,
      prior: tRange.previous || 0,
      meta: mRange.current || 0,
      metaPrior: mRange.previous || 0,
      daily: rows(tDaily).map(r => ({ date: r.dims[0], clicks: r.vals[0] })),
      links: rows(tLinks).map(r => ({ label: r.dims[0], value: r.vals[0] })),
      campaigns: rows(tCampaigns).map(r => ({ label: r.dims[0], source: r.dims[1], value: r.vals[0] })),
    },
  };
}

export default async (req) => {
  if (!signedIn(req)) return json({ error: 'Sign in at /dash first.' }, 401);
  const asked = Number(new URL(req.url).searchParams.get('days'));
  const days = [7, 28, 90].includes(asked) ? asked : 28;

  try {
    return json({ days, updated: new Date().toISOString(), ...(await gaReport(days)) });
  } catch (err) {
    return json({ days, updated: new Date().toISOString(), gaError: err.message });
  }
};

export const config = { path: '/api/dash' };
