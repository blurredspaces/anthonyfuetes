// Password gate for the analytics dashboard.
// Runs on Netlify's edge before /dash or /api/dash is served.
// Needs DASH_USER and DASH_PASSWORD in Netlify's environment variables.
// A signed cookie keeps you signed in for 7 days; changing the password signs everyone out.

const COOKIE = 'af_dash';
const WEEK = 7 * 24 * 60 * 60;
const enc = new TextEncoder();

async function sign(value, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function validSession(request, secret) {
  const raw = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [exp, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return same(sig, await sign('af-dash:' + exp, secret));
}

const page = (body, status = 200) => new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Sign in | AF Dashboard</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=League+Gothic&family=Karla:wght@400;700;800&family=Space+Mono:wght@700&display=swap">
<link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/dash.css">
</head><body class="dash-login on-dark">
<main class="login-card">
  <svg class="af-mark login-mark" viewBox="0 0 212 212" aria-hidden="true"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="212" height="212"><rect width="212" height="212" fill="#fff"/><path fill="#000" d="M-30 27L77 57L99 158L70 158L61 142L45 158L44 166L20 182L-30 182ZM104 58L165 73L164 82L128 82L128 94L162 94L151 110L128 110L128 143L104 152Z"/><path fill="#fff" d="M56 74L64 121L49 121Z"/></mask><circle cx="106" cy="106" r="106" fill="currentColor" mask="url(#m)"/></svg>
  <h1>Dashboard</h1>
  ${body}
</main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

const form = (error = '') => page(`
  <form method="post" action="/dash/login">
    ${error ? `<p class="login-error" role="alert">${error}</p>` : ''}
    <label for="u">Username</label>
    <input id="u" name="user" autocomplete="username" required autofocus>
    <label for="p">Password</label>
    <input id="p" name="password" type="password" autocomplete="current-password" required>
    <button class="btn" type="submit">Sign in</button>
  </form>`, error ? 401 : 200);

export default async (request, context) => {
  const url = new URL(request.url);
  const user = Netlify.env.get('DASH_USER');
  const pass = Netlify.env.get('DASH_PASSWORD');
  const isApi = url.pathname.startsWith('/api/');

  if (!user || !pass) {
    if (isApi) return Response.json({ error: 'Dashboard login is not set up yet.' }, { status: 503 });
    return page('<p class="login-note">Add DASH_USER and DASH_PASSWORD in Netlify, under Site configuration, Environment variables, then redeploy.</p>', 503);
  }
  const secret = user + ':' + pass;

  if (url.pathname === '/dash/logout') {
    return new Response(null, { status: 303, headers: { location: '/dash', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` } });
  }

  if (url.pathname === '/dash/login' && request.method === 'POST') {
    const data = await request.formData();
    const ok = same(String(data.get('user') || ''), user) & same(String(data.get('password') || ''), pass);
    if (!ok) {
      await new Promise(r => setTimeout(r, 800)); // slows down guessing
      return form('That username and password don’t match.');
    }
    const exp = Math.floor(Date.now() / 1000) + WEEK;
    const token = exp + '.' + (await sign('af-dash:' + exp, secret));
    return new Response(null, { status: 303, headers: { location: '/dash', 'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${WEEK}; HttpOnly; Secure; SameSite=Strict` } });
  }

  if (await validSession(request, secret)) {
    const res = await context.next();
    res.headers.set('cache-control', 'no-store');
    res.headers.set('x-robots-tag', 'noindex');
    return res;
  }

  if (isApi) return Response.json({ error: 'Sign in at /dash first.' }, { status: 401 });
  return form();
};

export const config = { path: ['/dash', '/dash/', '/dash.html', '/dash/*', '/api/dash'] };
