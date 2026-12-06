// Phone menu: the button opens and closes the main nav below 1024px.
(function () {
  const head = document.querySelector('.site-head');
  const btn = head && head.querySelector('.menu-btn');
  if (!btn) return;
  const label = btn.querySelector('.menu-label');
  const set = open => {
    head.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
  };
  btn.addEventListener('click', () => set(!head.classList.contains('is-open')));
  head.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && head.classList.contains('is-open')) { set(false); btn.focus(); }
  });
})();

// Join my FAM pop-up: the Laylo sign-up opens once a visitor has looked around
// (12 seconds in, or halfway down the page), then stays away for 14 days after it is closed.
(function () {
  const KEY = 'af-fam-closed';
  const WAIT = 14 * 864e5;
  let closedAt = 0;
  try { closedAt = Number(localStorage.getItem(KEY)) || 0; } catch (e) {}
  if (Date.now() - closedAt < WAIT) return;

  const box = document.createElement('dialog');
  if (!box.showModal) return;
  box.className = 'fam-pop';
  box.setAttribute('aria-labelledby', 'fam-title');
  box.innerHTML =
    '<div class="fam-art"><img src="assets/viste-sticker.png" alt="Viste! sticker of Anthony on stage with a mic" width="738" height="1012"></div>' +
    '<div class="fam-body">' +
      '<svg class="fam-mark" viewBox="0 0 212 212" aria-hidden="true" focusable="false"><circle cx="106" cy="106" r="106" fill="currentColor" mask="url(#af-cut)"/></svg>' +
      '<h2 id="fam-title">Join my FAM</h2>' +
      '<div class="fam-embed"></div>' +
    '</div>' +
    '<button class="fam-close" type="button"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>Close</button>';
  document.body.append(box);

  let opened = false;
  const open = () => {
    if (opened || document.querySelector('dialog[open]')) return;
    opened = true;
    window.removeEventListener('scroll', onScroll);
    clearTimeout(timer);
    box.querySelector('.fam-embed').innerHTML =
      '<iframe id="laylo-drop-U7CwK" title="Join Anthony Fuentes on Laylo" frameborder="0" scrolling="no" allow="web-share" allowtransparency="true" ' +
      'src="https://embed.laylo.com?dropId=U7CwK&color=F2561F&minimal=false&theme=light"></iframe>';
    const sdk = document.createElement('script');
    sdk.src = 'https://embed.laylo.com/laylo-sdk.js';
    document.body.append(sdk);
    box.showModal();
  };
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max > 0 && scrollY / max > 0.5) open();
  };
  const timer = setTimeout(open, 12000);
  window.addEventListener('scroll', onScroll, { passive: true });

  box.querySelector('.fam-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  box.addEventListener('close', () => { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} });
})();
