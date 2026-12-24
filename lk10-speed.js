/* Ciné LK10 — lk10-speed.js : RAPIDITÉ DU SITE (surtout téléphone)
   Ce qui ralentissait le plus :
     1) toutes les affiches (200+) se téléchargeaient d'un coup, en taille d'origine (AlloCiné, Amazon : 200 à 800 Ko chacune) ;
     2) l'écran d'accueil attendait 2 vidéos (press-start + loading, jusqu'à 5 s) avant de montrer le site, même pour un membre déjà connecté ;
     3) le catalogue (360 Ko+) était retéléchargé à chaque ouverture, et le serveur Render « dort » quand personne ne vient ;
     4) Chart.js (outil admin) et la bande-annonce du grand carrousel se chargeaient chez tout le monde.
   Ce script corrige ces 4 points sans rien enlever. Réglages dans CFG juste en dessous.
   À ajouter dans index.html AVANT lk10-resume.js :  <script src="lk10-speed.js"></script> */
(function () {
  'use strict';
  var CFG = {
    SKIP_COVER_IF_LOGGED_IN: true,   // membre déjà connecté : pas d'écran d'attente (l'écran « Press start » reste pour les nouveaux visiteurs)
    LIGHT_COVER_ON_PHONE: true,      // nouveau visiteur sur téléphone : logo + barre (pas de vidéo de plusieurs Mo)
    LAZY_POSTERS: true,              // les affiches ne se chargent que quand elles approchent de l'écran
    IMAGE_PROXY: true,               // affiches hébergées ailleurs (AlloCiné, Amazon…) : miniature légère via wsrv.nl (repli automatique sur l'original)
    PROXY: 'https://wsrv.nl/',
    CATALOG_CACHE: true,             // catalogue mémorisé sur l'appareil : affichage immédiat, mise à jour en arrière-plan
    NO_HERO_TRAILER_ON_PHONE: true,  // pas de bande-annonce automatique dans le grand carrousel sur téléphone
    LAZY_CHART: true                 // Chart.js (tableau de bord admin) chargé seulement à l'ouverture du tableau de bord
  };

  var W = window, D = document;
  var $ = function (id) { return D.getElementById(id); };
  var LS = (function () { try { W.localStorage.setItem('_t', '1'); W.localStorage.removeItem('_t'); return W.localStorage; } catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; } })();
  var mm = function (q) { try { return W.matchMedia(q).matches; } catch (e) { return false; } };
  var conn = navigator.connection || {};
  var saveData = !!conn.saveData, slowNet = /(^|-)(2g|3g)$/.test(conn.effectiveType || '');
  var phone = mm('(max-width: 820px)') || (mm('(pointer: coarse)') && !mm('(min-width: 1100px)'));
  var lowEnd = phone || saveData || slowNet || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  var TOKEN = 'monBadgeCineLK10';
  var isTv = function () { try { if (D.documentElement.classList.contains('lk10-tv') || LS.getItem('lk10_tv') === '1') return true; } catch (e) {} return /SmartTV|SMART-TV|Tizen|Web0S|WebOS|NetCast|HbbTV|VIDAA|BRAVIA|AFT[A-Z0-9]+|Android ?TV|Google ?TV|CrKey|Roku|PlayStation|Xbox|AppleTV|Viera|Fire ?TV|MiTV|MiBOX/i.test(navigator.userAgent || ''); };

  /* =====================================================================================
     1. ÉCRAN D'ACCUEIL : plus d'attente inutile
     ===================================================================================== */
  function killCoverVideo() {
    var v = $('cover-video');
    if (v) { try { v.pause(); v.removeAttribute('autoplay'); v.removeAttribute('src'); v.load(); } catch (e) {} v.remove(); }
  }
  function coverInit() {
    var c = $('cover-page'); if (!c || c.dataset.lk10) return; c.dataset.lk10 = '1';
    var logged = !!LS.getItem(TOKEN);
    if (CFG.SKIP_COVER_IF_LOGGED_IN && logged) {
      killCoverVideo(); c.style.transition = 'none'; c.classList.add('is-loading');
      setTimeout(function () { try { finishCover(); } catch (e) { c.style.display = 'none'; } }, 0);
      return;
    }
    if (CFG.LIGHT_COVER_ON_PHONE && lowEnd && !isTv()) {
      killCoverVideo();
      var st = D.createElement('style');
      st.textContent = '#lk10-sp{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;height:100%;text-align:center;padding:20px}' +
        '#lk10-sp img{width:min(52vw,300px);height:auto;max-height:36vh;object-fit:contain}' +
        '#lk10-sp-bar{width:min(60vw,320px);height:6px;border-radius:6px;background:#222;overflow:hidden}' +
        '#lk10-sp-bar i{display:block;height:100%;width:0;background:var(--primary,#ffde00);border-radius:6px;transition:width .9s ease-out}' +
        '#cover-page.is-loading #lk10-sp-bar i{width:100%}';
      D.head.appendChild(st);
      var b = D.createElement('div'); b.id = 'lk10-sp';
      b.innerHTML = '<img alt="Ciné LK10" src="asset/logolk10.png"><div id="lk10-sp-bar"><i></i></div>';
      c.appendChild(b);
      W.closeCover = function () {
        if (c.classList.contains('is-loading')) return;
        c.classList.add('is-loading');
        setTimeout(function () { try { finishCover(); } catch (e) { c.style.display = 'none'; } }, 900);
      };
      setTimeout(function () { try { W.closeCover(); } catch (e) {} }, 350);   // démarre tout seul, pas besoin de toucher l'écran
    }
  }
  coverInit();

  /* =====================================================================================
     2. AFFICHES : chargées seulement quand elles arrivent à l'écran + miniatures légères
     ===================================================================================== */
  var POSTER_W = lowEnd ? 342 : 500, THUMB_W = lowEnd ? 320 : 400, THUMB_H = Math.round(THUMB_W * 1.5);
  var proxyDead = false; try { proxyDead = sessionStorage.getItem('lk10_px_dead') === '1'; } catch (e) {}
  var proxyFails = 0;
  function proxyFail() { if (++proxyFails >= 3 && !proxyDead) { proxyDead = true; try { sessionStorage.setItem('lk10_px_dead', '1'); } catch (e) {} } }

  /* URL d'une miniature adaptée aux cartes (rend l'URL d'origine si on ne sait pas / ne doit pas la réduire) */
  function thumb(u) {
    if (!u || typeof u !== 'string') return u;
    var m = /^(https?:\/\/image\.tmdb\.org\/t\/p\/)(original|w\d+)(\/.+)$/i.exec(u);
    if (m) {                                                    // TMDB : on change juste la taille demandée (jamais agrandir)
      var cur = /^original$/i.test(m[2]) ? 99999 : parseInt(m[2].slice(1), 10) || 0;
      return cur <= POSTER_W ? u : m[1] + 'w' + POSTER_W + m[3];
    }
    if (!CFG.IMAGE_PROXY || proxyDead) return u;
    if (!/^https?:\/\//i.test(u) || /^https?:\/\/(wsrv\.nl|images\.weserv\.nl)\//i.test(u)) return u;
    if (/\.(gif|svg)(\?|#|$)/i.test(u) || u.indexOf(location.hostname) > -1) return u;   // GIF animés / SVG / même site : intacts
    return CFG.PROXY + '?url=' + encodeURIComponent(u) + '&w=' + THUMB_W + '&h=' + THUMB_H + '&fit=cover&a=attention&output=webp&q=72&we=1';
  }

  var SEL = '.netflix-poster,.poster,.wish-poster,.pro-sg-poster,.top-10-poster';
  var io = null;
  function urlOf(bg) { var m = /url\((['"]?)(.*?)\1\)/.exec(bg || ''); return m ? m[2] : ''; }
  function show(el) {
    var u = el._lk10u; if (!u || el._lk10d) return; el._lk10d = 1;
    var t = thumb(u), set = function (x) { el.style.backgroundImage = 'url("' + String(x).replace(/"/g, '%22') + '")'; };
    if (t === u) return set(u);
    var im = new Image();
    im.onload = function () { set(t); };
    im.onerror = function () { proxyFail(); set(u); };      // la miniature a échoué : on remet l'image d'origine
    im.src = t;
  }
  function onSeen(entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target); show(e.target);
      var card = e.target.closest ? e.target.closest('.netflix-card,.movie-card,.wish-card') : null, n = card;   // on prépare les 4 suivantes
      for (var i = 0; i < 4 && n; i++) { n = n.nextElementSibling; var p = n && n.querySelector && n.querySelector(SEL); if (p && p._lk10u && !p._lk10d) { io.unobserve(p); show(p); } }
    });
  }
  function prep(el) {
    if (el._lk10u !== undefined) return;
    var bg = el.style && el.style.backgroundImage; if (!bg || bg === 'none') return;
    var u = urlOf(bg); if (!/^https?:\/\//i.test(u)) return;
    el._lk10u = u; el.style.backgroundImage = 'none'; io.observe(el);
  }
  function lazyPosters() {
    if (!CFG.LAZY_POSTERS || !('IntersectionObserver' in W)) return;
    io = new IntersectionObserver(onSeen, { rootMargin: '250px 250px 250px 250px' });
    var scan = function (n) { if (n.nodeType !== 1) return; if (n.matches && n.matches(SEL)) prep(n); if (n.querySelectorAll) n.querySelectorAll(SEL).forEach(prep); };
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) ms[i].addedNodes.forEach(scan); }).observe(D.documentElement, { childList: true, subtree: true });
    D.querySelectorAll(SEL).forEach(prep);
    /* filet de sécurité : si quelque chose empêche l'observateur de répondre, tout est chargé au bout de 12 s */
    setTimeout(function () { D.querySelectorAll(SEL).forEach(function (el) { if (el._lk10u && !el._lk10d) show(el); }); }, 12000);
  }
  lazyPosters();

  /* =====================================================================================
     3. CATALOGUE : mémorisé sur l'appareil (affichage immédiat) + mise à jour en arrière-plan
     ===================================================================================== */
  var T0 = Date.now(), firstCat = true, origFetch = W.fetch ? W.fetch.bind(W) : null;
  function uidOf(init) {
    try {
      var h = init && init.headers, t = h && (h.authorization || h.Authorization || (h.get && h.get('authorization')));
      var p = JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return String(p.userId || p.id || p._id || p.sub || '');
    } catch (e) { return ''; }
  }
  function sig(s) { var h = 5381, n = s.length; for (var i = 0; i < n; i += 3) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return n + ':' + h; }
  function resp(text) { return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json' } }); }
  /* IndexedDB : accepte des dizaines de Mo (le localStorage est limité à environ 5) */
  function idb(mode, fn) {
    return new Promise(function (ok) {
      try {
        var o = W.indexedDB.open('lk10', 1);
        o.onupgradeneeded = function () { o.result.createObjectStore('cat'); };
        o.onerror = function () { ok(null); };
        o.onsuccess = function () {
          try {
            var tx = o.result.transaction('cat', mode), rq = fn(tx.objectStore('cat'));
            tx.oncomplete = function () { o.result.close(); ok(rq.result || null); };
            tx.onerror = tx.onabort = function () { o.result.close(); ok(null); };
          } catch (e) { ok(null); }
        };
      } catch (e) { ok(null); }
    });
  }
  function readCache(k) { return idb('readonly', function (s) { return s.get(k); }); }
  function saveCache(k, text) { return idb('readwrite', function (s) { return s.put({ text: text }, k); }); }
  function verOf(text) { var m = /"v":(\d+)/.exec(text.slice(0, 80)); return m ? m[1] : ''; }
  function fresh(input, init) { return origFetch(input, init).then(function (r) { return r.ok ? r.text() : null; }); }
  function applyFresh(text) {
    try {
      var d = JSON.parse(text); if (!d || !d.success) return;
      var raw = nettoyerLiensUqload(nettoyerLiensAbyss(d.movies));
      moviesDB = raw.map(function (m) { if (m.poster && m.poster.indexOf('|||') > -1) { var p = m.poster.split('|||'); m.poster = p[0]; m.backdrop = p[1]; } return m; });
      computeNewBadges(); computePlatformCounts();
      var home = $('home-page'), pl = $('player-overlay');
      var idle = home && getComputedStyle(home).display !== 'none' && !(pl && getComputedStyle(pl).display !== 'none') && W.scrollY < 250 && Date.now() - T0 < 20000;
      if (idle) showHome();                 // sinon : les données sont à jour pour la prochaine page, sans rien bousculer
    } catch (e) {}
  }
  function catalogFetch(input, init) {
    var uid = uidOf(init), key = 'cat_' + uid, first = firstCat;
    firstCat = false;
    function network() {
      return origFetch(input, init).then(function (r) {
        if (!r.ok || !uid) return r;
        return r.clone().text().then(function (txt) { if (verOf(txt)) saveCache(key, txt); return r; });
      });
    }
    if (!CFG.CATALOG_CACHE || !uid || !first) return network();
    return readCache(key).then(function (c) {
      if (!c || !c.text) return network();
      /* On demande d'abord au serveur si la liste a changé : jamais de liste périmée à l'écran.
         Inchangée = réponse minuscule et on garde le cache ; serveur injoignable = cache. */
      return origFetch(input + '&v=' + verOf(c.text), init).then(function (r) {
        if (!r.ok) return resp(c.text);
        return r.text().then(function (txt) {
          if (!verOf(txt)) return resp(c.text);
          saveCache(key, txt); return resp(txt);
        });
      }, function () { return resp(c.text); });
    });
  }
  try { Object.keys(W.localStorage).forEach(function (k) { if (k.indexOf('lk10_cat') === 0) LS.removeItem(k); }); } catch (e) {}
  if (origFetch) {
    W.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        if (/\/api\/movies(\?|$)/.test(url) && (!init || !init.method || String(init.method).toUpperCase() === 'GET')) return catalogFetch(url.indexOf('?') < 0 ? url + '?light=1' : url, init);
      } catch (e) {}
      return origFetch(input, init);
    };
  }

  /* =====================================================================================
     4. Chart.js à la demande · pas de bande-annonce automatique sur téléphone
     ===================================================================================== */
  var chartP = null;
  function loadChart() {
    if (W.Chart) return Promise.resolve();
    if (chartP) return chartP;
    chartP = new Promise(function (res) {
      var s = D.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.5.1/dist/chart.umd.min.js';
      s.integrity = 'sha384-jb8JQMbMoBUzgWatfe6COACi2ljcDdZQ2OxczGA3bGNeWe+6DChMTBJemed7ZnvJ'; s.crossOrigin = 'anonymous';
      s.onload = function () { res(); }; s.onerror = function () { chartP = null; res(); };
      D.head.appendChild(s);
    });
    return chartP;
  }
  function wireLater() {
    if (CFG.LAZY_CHART && typeof W.openAnalytics === 'function' && !W.openAnalytics._lk10c) {
      var oa = W.openAnalytics;
      W.openAnalytics = function () { var a = arguments, self = this; return loadChart().then(function () { return oa.apply(self, a); }); };
      W.openAnalytics._lk10c = 1;
    }
    if (CFG.NO_HERO_TRAILER_ON_PHONE && (phone || saveData || slowNet) && typeof W.scheduleHeroTrailer === 'function' && !W.scheduleHeroTrailer._lk10) {
      var sh = W.scheduleHeroTrailer;
      W.scheduleHeroTrailer = function () { try { W.clearHeroTrailer && W.clearHeroTrailer(); } catch (e) {} };
      W.scheduleHeroTrailer._lk10 = 1; W.scheduleHeroTrailer._orig = sh;
    }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wireLater); else wireLater();
  W.addEventListener('load', wireLater);

  W.LK10Speed = { thumb: thumb, cfg: CFG, lowEnd: lowEnd, loadChart: loadChart };
})();
