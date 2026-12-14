// Ticket click tracking for the public pages.
// - Loads the Meta Pixel (its ID comes from /api/meta, set as META_PIXEL_ID in Netlify).
// - Any link with data-show (the tour buttons) sends one ticket click to three places:
//   Google Analytics (event ticket_click), the Meta Pixel (TicketClick) and the Meta
//   Conversions API through /api/meta. Pixel and server share one event ID, so Meta counts it once.
// - ticketUrl() adds UTM tags to a venue link so the venue can see the visit came from this site.
(function () {
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);

  // Meta Test events: open the site with ?test_event_code=TEST12345 (the code shown in Events Manager)
  // and the server copy of each event from this tab shows up there right away.
  const testParam = new URLSearchParams(location.search).get('test_event_code');
  if (testParam && /^TEST\w{1,20}$/.test(testParam)) sessionStorage.setItem('af_test_event_code', testParam);
  const testCode = sessionStorage.getItem('af_test_event_code') || undefined;

  // Meta Pixel: only once the ID is known, and never on a local preview.
  if (!local) {
    fetch('/api/meta').then(r => r.ok ? r.json() : {}).then(cfg => {
      if (!cfg.pixelId) return;
      /* eslint-disable */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
      document,'script','https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      // No automatic button-click guesses (SubscribedButtonClick): TicketClick is the only click event.
      window.fbq('set', 'autoConfig', false, cfg.pixelId);
      window.fbq('init', cfg.pixelId);
      window.fbq('track', 'PageView');
    }).catch(() => {});
  }

  const slug = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Venue link plus UTM tags. Links that already carry their own utm_source are left alone.
  window.ticketUrl = function (show, url) {
    try {
      const u = new URL(url);
      if (u.searchParams.has('utm_source')) return url;
      u.searchParams.set('utm_source', 'theanthonyfuentes.com');
      u.searchParams.set('utm_medium', 'referral');
      u.searchParams.set('utm_campaign', 'storytime_tour');
      u.searchParams.set('utm_content', `${slug(show.city.split(',')[0])}-${show.start}`);
      return u.toString();
    } catch { return url; }
  };

  // The data-* attributes a tour button needs for tracking.
  window.ticketData = function (show, t) {
    return { 'data-show': show.start, 'data-venue': show.venue, 'data-city': show.city, 'data-label': (t && t.label) || '' };
  };

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));

  function ticketClick(a) {
    const d = a.dataset, link = a.href;
    const info = { venue: d.venue, city: d.city, show_date: d.show, label: d.label || '' };
    const eventId = newId();

    gtag('event', 'ticket_click', {
      link_url: link.split('?')[0], link_domain: new URL(link).hostname,
      show_venue: info.venue, show_city: info.city, show_date: info.show_date, ticket_label: info.label,
    });

    const custom = { content_name: `${info.venue}, ${info.city}`, content_category: 'tickets', show_date: info.show_date, venue: info.venue, city: info.city };
    if (window.fbq) window.fbq('trackCustom', 'TicketClick', custom, { eventID: eventId });

    if (!local) {
      const body = JSON.stringify({ event_name: 'TicketClick', event_id: eventId, event_source_url: location.href, custom_data: custom, test_event_code: testCode });
      const sent = navigator.sendBeacon && navigator.sendBeacon('/api/meta', new Blob([body], { type: 'application/json' }));
      if (!sent) fetch('/api/meta', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  }

  // Capture phase, so the event goes out even though the link opens a new tab.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-show]');
    if (a) ticketClick(a);
  }, true);
})();
