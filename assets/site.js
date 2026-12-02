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
