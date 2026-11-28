/* ============================================================================
   Live TV Player — лендинг
   • все кнопки скачивания ведут на страницу загрузки (downloadPage / get.html)
   • при клике из Facebook/Instagram пытаемся открыть её во внешнем браузере
   • Lead в Facebook Pixel, меню, sticky-бар, бегущие строки, reveal-анимации
   ========================================================================== */

(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};

  var config = {
    apkUrl: String(CFG.apkUrl || '').trim(),
    downloadPage: CFG.downloadPage === undefined ? 'get.html' : String(CFG.downloadPage).trim(),
    inAppFallback: CFG.inAppFallback !== false,
    inAppBrowserPackage: CFG.inAppBrowserPackage !== undefined ? String(CFG.inAppBrowserPackage) : '',
    leadTracking: Object.assign({ onLanding: false, onDownloadPage: true }, CFG.leadTracking || {}),
    openInNewTab: CFG.openInNewTab === true,
    headerCta: CFG.headerCta !== false
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ------------------------------------------------- детект in-app браузера */

  var inApp = (function () {
    var ua = navigator.userAgent || '';
    var social = /FBAN|FBAV|FB_IAB|FB4A|FBIOS|Instagram|Messenger/i.test(ua);
    var other = !social && /Line\/|TikTok|musical_ly|Snapchat|Pinterest|Twitter/i.test(ua);
    return {
      active: social || other,
      social: social,
      android: /Android/i.test(ua),
      ios: /iPhone|iPad|iPod/i.test(ua)
    };
  })();

  /* ---------------------------------------------------------------- utils */

  function toast(message) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('is-visible'); }, 4600);
  }

  function track(source) {
    if (window.LTPLead && typeof window.LTPLead.track === 'function') {
      return window.LTPLead.track(source);
    }
    return null;
  }

  /* -------------------------------------------------------------- ссылки */

  // метки, которые нужно протащить на страницу загрузки, чтобы Facebook
  // связал событие с рекламой (fbclid → cookie _fbc)
  var TRACKING_KEYS = ['fbclid', 'gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  function withTracking(url) {
    try {
      var out = new URL(url, window.location.href);
      var here = new URLSearchParams(window.location.search);
      TRACKING_KEYS.forEach(function (key) {
        var val = here.get(key);
        if (val && !out.searchParams.has(key)) out.searchParams.set(key, val);
      });
      return out.href;
    } catch (e) {
      return url;
    }
  }

  function landingTarget() {
    return config.downloadPage || config.apkUrl;
  }


  function applyLinks() {
    var url = landingTarget();
    var ready = !!url;
    var href = ready ? withTracking(url) : '#';

    $$('[data-download]').forEach(function (el) {
      el.setAttribute('href', href);
      if (!ready) el.setAttribute('aria-disabled', 'true');
      else el.removeAttribute('aria-disabled');

      if (config.openInNewTab) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener');
      } else if (el.getAttribute('target') === '_blank') {
        el.removeAttribute('target');
        el.removeAttribute('rel');
      }
    });
  }

  /* -------------------------------------- переход во внешний браузер (FB) */

  function buildIntent(url) {
    var u;
    try { u = new URL(url, window.location.href); } catch (e) { return url; }

    // ссылка на Google Play — открываем приложением Play Store
    if (/(^|\.)play\.google\.com$/i.test(u.hostname)) {
      var appId = u.searchParams.get('id');
      if (appId) return 'market://details?id=' + appId;
    }

    var pkg = config.inAppBrowserPackage;
    return 'intent://' + u.host + u.pathname + u.search +
      '#Intent;scheme=' + u.protocol.replace(':', '') +
      (pkg ? ';package=' + pkg : '') +
      ';S.browser_fallback_url=' + encodeURIComponent(u.href) + ';end';
  }

  function openExternal(url) {
    var abs = withTracking(url);

    // file:// и прочие не-http адреса: intent бессмысленен — обычный переход
    if (!/^https?:/i.test(abs)) {
      window.location.href = abs;
      return;
    }

    var started = Date.now();
    try {
      window.location.href = buildIntent(abs);
    } catch (e) {
      console.warn('[LTP] intent не сработал:', e && e.message);
    }

    // если внешний браузер не открылся (Facebook блокирует схему) —
    // всё равно уводим на страницу загрузки, чтобы клик не пропал
    setTimeout(function () {
      if (document.visibilityState === 'visible' && Date.now() - started < 6000) {
        window.location.href = abs;
      }
    }, 1400);
  }

  /* ------------------------------------------------------- кнопки скачать */

  function bindDownloadButtons() {
    $$('[data-download]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        var url = landingTarget();

        if (!url) {
          e.preventDefault();
          toast('Il download non è ancora disponibile. Riprova tra poco.');
          console.warn('[LTP] apkUrl/downloadPage не настроены — см. js/config.js');
          return;
        }

        if (config.leadTracking.onLanding) track(el.getAttribute('data-download') || 'landing');

        // из Facebook/Instagram APK в webview не скачивается — открываем
        // страницу загрузки во внешнем браузере
        if (config.inAppFallback && inApp.active) {
          e.preventDefault();
          openExternal(url);
        }
        // в обычном браузере переход идёт штатно по href
      });
    });
  }

  /* --------------------------------------------------------------- header */

  function initHeader() {
    var header = $('.site-header');
    if (!header) return;

    if (config.headerCta === false) {
      var cta = $('.site-header [data-download]');
      if (cta) cta.hidden = true;
    }

    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* --------------------------------------------------------- sticky bar */

  function initCtaBar() {
    var bar = $('#cta-bar');
    var anchor = $('[data-cta-anchor]');
    if (!bar || !anchor || !('IntersectionObserver' in window)) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        bar.classList.toggle('is-visible', !entry.isIntersecting && window.scrollY > 120);
      });
    }, { rootMargin: '-10% 0px 0px 0px', threshold: 0 });
    io.observe(anchor);
  }

  /* ------------------------------------------------------------- marquee */

  function initMarquees() {
    $$('.marquee__track, .ticker__track').forEach(function (trackEl) {
      if (trackEl.dataset.cloned === 'true') return;
      trackEl.innerHTML += trackEl.innerHTML;
      trackEl.dataset.cloned = 'true';
    });
  }

  /* ----------------------------------------------------------------- faq */

  function initFaq() {
    var items = $$('.faq details');
    items.forEach(function (item) {
      item.addEventListener('toggle', function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });
  }

  /* --------------------------------------------------------------- reveal */

  function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });

    // страховка: если отрисовка/IO не сработали — показываем контент
    setTimeout(function () {
      items.forEach(function (el) { el.classList.add('is-in'); });
    }, 6000);
  }

  /* -------------------------------------------------------------- miscell */

  function initMisc() {
    var year = $('#year');
    if (year) year.textContent = new Date().getFullYear();

    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (!id || id.charAt(0) !== '#' || id.length < 2) return;
        var target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: top, behavior: 'smooth' });
        if (target.hasAttribute('tabindex') === false) {
          target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
      });
    });
  }

  /* ---------------------------------------------------------------- boot */

  function boot() {
    document.documentElement.classList.add('js');
    applyLinks();
    bindDownloadButtons();
    initHeader();
    initCtaBar();
    initMarquees();
    initFaq();
    initReveal();
    initMisc();

    document.addEventListener('app:config', function (e) {
      if (!e.detail) return;
      if (e.detail.downloadPage !== undefined) config.downloadPage = String(e.detail.downloadPage);
      if (e.detail.apkUrl !== undefined) config.apkUrl = String(e.detail.apkUrl);
      applyLinks();
    });

    console.info('[LTP] config:', {
      downloadPage: config.downloadPage,
      apkUrl: config.apkUrl || '—',
      inApp: inApp.active
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // публичный API для тестов/аналитики
  window.LandingApp = {
    config: config,
    isInApp: function () { return inApp; },
    trackLead: track,
    landingTarget: landingTarget,
    openExternal: openExternal,
    buildIntent: buildIntent,
    setDownloadPage: function (url) {
      config.downloadPage = url;
      applyLinks();
    }
  };
})();
