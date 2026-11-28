/* ============================================================================
   Facebook Pixel — общий загрузчик для index.html и get.html.
   ID берётся из js/config.js (ключ fbPixelId). Грузится сразу, без баннеров.
   ========================================================================== */

window.__ltpPixelStart = function () {
  if (window.__ltpPixelOn) return true;

  var cfg = window.APP_CONFIG || {};
  var id = String(cfg.fbPixelId || '').trim();
  if (!/^\d{6,20}$/.test(id)) {
    if (id) console.warn('[LTP] fbPixelId выглядит некорректно:', id);
    return false;
  }

  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v;
    s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

  window.fbq('init', id);
  window.fbq('track', 'PageView');
  window.fbq('track', 'ViewContent', {
    content_name: (document.documentElement.getAttribute('data-page') === 'download')
      ? 'Download page Live TV Player'
      : 'Landing Live TV Player',
    content_category: 'sports_app'
  });
  window.__ltpPixelOn = true;
  return true;
};

window.__ltpPixelStart();
