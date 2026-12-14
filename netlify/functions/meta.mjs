// /api/meta: Meta Pixel setup and the Conversions API.
//   GET  returns the Pixel ID for assets/track.js (public, it is in every page that loads the Pixel anyway).
//   POST takes one ticket click from assets/track.js and sends it to Meta from the server,
//        with the same event ID the browser Pixel used, so Meta counts the click once.
// Needs these Netlify environment variables:
//   META_PIXEL_ID          the Pixel (dataset) ID from Meta Events Manager
//   META_CAPI_TOKEN        a Conversions API access token for that Pixel (Events Manager, Settings)
//   META_TEST_EVENT_CODE   optional, shows server events under Test events while checking the setup
//                          (or open the site with ?test_event_code=TEST... for one browser tab only)
const GRAPH = 'https://graph.facebook.com/v25.0';
const EVENTS = new Set(['TicketClick']);
const SITE = /(^|\.)theanthonyfuentes\.com$|\.netlify\.app$/;

const cookie = (req, name) => {
  const hit = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : undefined;
};
const clip = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : undefined);
const done = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });

export default async (req, context) => {
  const pixelId = (process.env.META_PIXEL_ID || '').trim();

  if (req.method === 'GET') {
    return Response.json(pixelId ? { pixelId } : {}, { headers: { 'cache-control': 'public, max-age=300' } });
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  // Only clicks sent from the site itself.
  let from = '';
  try { from = new URL(req.headers.get('origin') || req.headers.get('referer') || '').hostname; } catch {}
  if (!SITE.test(from)) return new Response('Forbidden', { status: 403 });

  const token = (process.env.META_CAPI_TOKEN || '').trim();
  if (!pixelId || !token) return done(); // not set up yet: nothing to send

  let body;
  try { body = JSON.parse((await req.text()).slice(0, 4000)); } catch { return new Response('Bad request', { status: 400 }); }
  if (!EVENTS.has(body.event_name) || typeof body.event_id !== 'string') return new Response('Bad request', { status: 400 });

  const c = body.custom_data || {};
  const event = {
    event_name: body.event_name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: clip(body.event_id, 64),
    action_source: 'website',
    event_source_url: clip(body.event_source_url, 500),
    user_data: {
      client_ip_address: context.ip,
      client_user_agent: clip(req.headers.get('user-agent'), 500),
      fbp: cookie(req, '_fbp'),
      fbc: cookie(req, '_fbc'),
    },
    custom_data: {
      content_name: clip(c.content_name), content_category: 'tickets',
      venue: clip(c.venue), city: clip(c.city), show_date: clip(c.show_date, 20),
    },
  };
  const payload = { data: [event] };
  const test = (typeof body.test_event_code === 'string' && /^TEST\w{1,20}$/.test(body.test_event_code)) ? body.test_event_code : (process.env.META_TEST_EVENT_CODE || '').trim();
  if (test) payload.test_event_code = test;

  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    const out = (await res.text()).slice(0, 300);
    if (!res.ok) console.error('Meta Conversions API', res.status, out);
    else console.log('Meta Conversions API ok', body.event_name, event.event_id, out);
  } catch (err) {
    console.error('Meta Conversions API', err.message);
  }
  return done();
};

export const config = { path: '/api/meta' };
