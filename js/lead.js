/* ============================================================================
   Lead — общая отправка события в Facebook Pixel / dataLayer.
   Используется на index.html и на get.html.

   К параметрам события добавляются UTM-метки из адреса страницы
   (utm_source / utm_medium / utm_campaign / utm_content / utm_term),
   чтобы в Events Manager / Custom Conversions было видно, из какой
   группы/креатива пришёл лид. Отключается: leadTracking.sendUtm = false.
   ========================================================================== */

(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};
  var defaults = {
    name: 'Lead',
    params: {
      content_name: 'Live TV Player — Android APK',
      content_category: 'download',
      content_type: 'product'
    },
    value: 0,
    currency: 'EUR',
    addToCart: false
  };

  var cfg = Object.assign({}, defaults, CFG.leadEvent || {});
  cfg.params = Object.assign({}, defaults.params, (CFG.leadEvent && CFG.leadEvent.params) || {});

  var leadTracking = Object.assign({ onLanding: false, onDownloadPage: true, sendUtm: true }, CFG.leadTracking || {});
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
  var STORE_KEY = 'ltp_utm_v1';

  function fbqReady() {
    return typeof window.fbq === 'function';
  }

  // UTM из адреса + из sessionStorage (чтобы не терялись при переходах внутри сайта)
  function readUtm() {
    var out = {};

    try {
      var stored = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || '{}');
      Object.keys(stored).forEach(function (k) { if (stored[k]) out[k] = stored[k]; });
    } catch (e) { /* private mode */ }

    try {
      var q = new URLSearchParams(window.location.search);
      UTM_KEYS.forEach(function (k) {
        var v = q.get(k);
        if (v) out[k] = v;
      });
    } catch (e) { /* ignore */ }

    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify(out));
    } catch (e) { /* private mode */ }

    return out;
  }

  function track(source) {
    var params = Object.assign({}, cfg.params);

    if (leadTracking.sendUtm !== false) {
      var utm = readUtm();
      UTM_KEYS.forEach(function (k) { if (utm[k]) params[k] = utm[k]; });
    }

    if (cfg.value) {
      params.value = cfg.value;
      if (cfg.currency) params.currency = cfg.currency;
    }

    var payload = {
      event: cfg.name || 'Lead',
      params: params,
      source: source || 'button',
      at: new Date().toISOString()
    };

    if (fbqReady()) {
      try {
        if (cfg.addToCart) window.fbq('track', 'AddToCart', params);
        window.fbq('track', cfg.name || 'Lead', params, { eventID: 'lead_' + Date.now() });
      } catch (e) {
        console.warn('[LTP] pixel error', e);
      }
    } else {
      console.info('[LTP] Lead (пиксель не подключён):', payload);
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'lead',
      lead_source: payload.source,
      lead_event: payload.event,
      utm_source: params.utm_source || '',
      utm_medium: params.utm_medium || '',
      utm_campaign: params.utm_campaign || '',
      utm_content: params.utm_content || ''
    });

    document.dispatchEvent(new CustomEvent('app:lead', { detail: payload }));
    return payload;
  }

  window.LTPLead = { track: track, event: cfg, readUtm: readUtm };
})();
