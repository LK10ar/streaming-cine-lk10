/* Ciné LK10 — lk10-nav.js : BOUTON RETOUR du navigateur / du téléphone / de la télécommande
   À ajouter dans index.html, TOUT EN DERNIER (après lk10-direct.js et lk10-vip-admin.js) :
   <script src="lk10-nav.js?v=2"></script> */
(function () {
  'use strict';
  if (!window.history || !history.pushState) return;
  var de = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var vis = function (id) { var e = $(id); return !!e && getComputedStyle(e).display !== 'none'; };
  var hasCls = function (id, c) { var e = $(id); return !!e && e.classList.contains(c); };
  var call = function (name) { try { if (typeof window[name] === 'function') { window[name](); return true; } } catch (e) { console.warn('lk10-nav', name, e); } return false; };
  var hide = function (id) { var e = $(id); if (e) e.style.display = 'none'; };
  var findId = function (arr, id) { for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return i; } return -1; };

  /* ---------- Les « couches » qu'on peut fermer, de la plus haute à la plus basse ---------- */
  var LAYERS = [
    { open: function () { var e = $('lkm-sheet'); return !!e && e.classList.contains('open') && getComputedStyle(e).display !== 'none'; }, close: function () { $('lkm-sheet').className = ''; } },
    {
      open: function () { var e = $('lk10-direct'); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; },
      close: function () {
        if (window.lk10Direct && typeof window.lk10Direct.close === 'function') window.lk10Direct.close();
        else { var e = $('lk10-direct'); if (e) e.hidden = true; }
      }
    },
    { open: function () { return hasCls('wl-modal', 'open'); }, close: function () { $('wl-modal').classList.remove('open'); } },
    { open: function () { return hasCls('vipk-modal', 'open'); }, close: function () { $('vipk-modal').classList.remove('open'); } },
    { open: function () { return !!$('pf-edit'); }, close: function () { var e = $('pf-edit'); if (e) e.remove(); } },
    { open: function () { return hasCls('pf-manage', 'open'); }, close: function () { $('pf-manage').classList.remove('open'); } },
    { open: function () { return hasCls('dc-modal', 'open'); }, close: function () { $('dc-modal').classList.remove('open'); } },
    { open: function () { return vis('trailer-overlay'); }, close: function () { call('closeTrailer') || hide('trailer-overlay'); } },
    { open: function () { return vis('notifications-overlay'); }, close: function () { call('closeNotifications') || hide('notifications-overlay'); } },
    { open: function () { return vis('settings-overlay'); }, close: function () { hide('settings-overlay'); } },
    { open: function () { return vis('wb-request-modal') || vis('wb-details-modal'); }, close: function () { call('closeWbModals'); } },
    { open: function () { return vis('report-overlay'); }, close: function () { call('closeReportModal') || hide('report-overlay'); } },
    { open: function () { return vis('admin-overlay'); }, close: function () { call('closeAdmin') || hide('admin-overlay'); } },
    { open: function () { return vis('analytics-overlay'); }, close: function () { call('closeAnalytics') || hide('analytics-overlay'); } },
    { open: function () { return vis('actor-overlay'); }, close: function () { call('closeActor') || hide('actor-overlay'); } },
    { open: function () { return vis('player-overlay'); }, close: function () { call('closeP') || hide('player-overlay'); } },
    { open: function () { var e = $('lkm-page'); return !!e && e.classList.contains('open') && getComputedStyle(e).display !== 'none'; }, close: function () { $('lkm-page').className = ''; } },
    { open: function () { var n = $('main-nav'); return !!n && n.classList.contains('active') && window.innerWidth <= 992; }, close: function () { call('closeMobileMenu'); } }
  ];

  function pageKey() {
    if (vis('profile-page')) return 'profile';
    if (vis('wishboard-page')) return 'wish';
    if (vis('saga-details-page')) return 'saga';
    if (vis('sagas-page')) return 'sagas';
    if (vis('home-page')) return 'home';
    return 'catalogue';
  }
  var seenHome = false;
  function access() { try { return !!hasAccess; } catch (e) { return false; } }
  var PAGE = {
    close: function () {
      if (pageKey() === 'saga' && call('closeSaga')) { if (pageKey() !== 'saga') return; }
      call('closeProfilePage'); call('showHome');
    }
  };
  function openLayers() {
    var r = [];
    LAYERS.forEach(function (l) { try { if (l.open()) r.push(l); } catch (e) {} });
    if (access()) {
      var k = pageKey();
      if (k === 'home') seenHome = true;
      else if (seenHome) r.push(PAGE);
    }
    return r;
  }

  /* ---------- Suivi de l'historique du navigateur ---------- */
  var uid = 0, ents = [], fwd = [], quiet = false, quietTimer = 0, armed = false, armTimer = 0, asOwn = false, asGuard = false;
  var origPush = history.pushState;
  history.pushState = function (st, t, u) {
    var id = ++uid;
    ents.push({ id: id, own: asOwn, guard: asGuard });
    fwd = [];
    var s = {}; if (st && typeof st === 'object') for (var k in st) s[k] = st[k];
    s.lk10id = id;
    return origPush.call(history, s, t, u);
  };
  function pushOwn(guard) { asOwn = true; asGuard = !!guard; try { history.pushState({ lk10nav: guard ? 'guard' : 'layer' }, ''); } catch (e) {} asOwn = false; asGuard = false; }
  var ownLayerCount = function () { return ents.filter(function (e) { return e.own && !e.guard; }).length; };
  var cinemaOn = function () { return de.classList.contains('lk10-cinema'); };

  function toast(msg) {
    try { if (typeof window.showToast === 'function') return window.showToast(msg, 'fa-door-open', '#ffde00'); } catch (e) {}
    var d = $('lk10-nav-toast');
    if (!d) {
      d = document.createElement('div'); d.id = 'lk10-nav-toast';
      d.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483000;background:#111;color:#fff;border:1px solid #ffde00;border-radius:999px;padding:12px 22px;font:700 14px system-ui,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.7);pointer-events:none;transition:opacity .3s';
      document.body.appendChild(d);
    }
    d.textContent = msg; d.style.opacity = '1';
    clearTimeout(d._t); d._t = setTimeout(function () { d.style.opacity = '0'; }, 2300);
  }

  function sync() {
    if (quiet || cinemaOn()) return;
    var n = openLayers().length, own = ownLayerCount();
    if (n > own) { for (var i = own; i < n; i++) pushOwn(false); }
    else if (n < own) {
      var k = own - n, tail = ents.slice(-k);
      if (tail.length === k && tail.every(function (e) { return e.own && !e.guard; })) {
        quiet = true; clearTimeout(quietTimer); quietTimer = setTimeout(function () { quiet = false; }, 600);
        try { history.go(-k); } catch (e) { quiet = false; }
      }
    }
  }
  function closeTop() {
    var l = openLayers()[0];
    if (l) { try { l.close(); } catch (e) { console.warn('lk10-nav close', e); } }
  }

  window.addEventListener('popstate', function () {
    var id = (history.state && history.state.lk10id) || 0;
    var idx = id === 0 ? -1 : findId(ents, id);
    if (id !== 0 && idx < 0) {
      var fi = findId(fwd, id);
      if (fi >= 0) ents = ents.concat(fwd.splice(0, fi + 1));
      setTimeout(sync, 0); return;
    }
    var removed = ents.splice(idx + 1);
    if (!removed.length) return;
    fwd = removed.concat(fwd).slice(0, 30);
    if (quiet) {
      quiet = false;
      clearTimeout(quietTimer);
      window.__lk10DirectClosedAt = 0;
      setTimeout(sync, 60);
      return;
    }
    var layers = removed.filter(function (e) { return e.own && !e.guard; }).length;
    if (layers > 0 && window.__lk10DirectClosedAt && Date.now() - window.__lk10DirectClosedAt < 350) {
      window.__lk10DirectClosedAt = 0;
      layers--;
    }
    for (var i = 0; i < layers; i++) closeTop();
    if (removed.some(function (e) { return e.guard; })) {
      if (!layers && armed) { armed = false; clearTimeout(armTimer); try { history.back(); } catch (e) {} return; }
      if (!layers) { armed = true; toast('Appuie encore une fois sur Retour pour quitter'); clearTimeout(armTimer); armTimer = setTimeout(function () { armed = false; }, 2500); }
      pushOwn(true);
    }
    setTimeout(sync, 60);
  });

  /* ---------- Démarrage ---------- */
  try { history.replaceState({ lk10id: 0 }, ''); } catch (e) {}
  pushOwn(true);
  setInterval(function () { if (!document.hidden) sync(); }, 900);
  ['click', 'keyup', 'touchend'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(sync, 60); setTimeout(sync, 400); }, true); });
})();
