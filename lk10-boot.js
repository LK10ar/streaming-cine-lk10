/* Ciné LK10 — lk10-boot.js : chargement en étapes, liens à la demande, outils admin sur bouton */
(function () {
  'use strict';
  var W = window, D = document;
  var token = function () { return localStorage.getItem('monBadgeCineLK10') || ''; };
  var loaded = new Promise(function (ok) { if (D.readyState === 'complete') ok(); else W.addEventListener('load', ok); });

  function getJson(path, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(API_URL + path, { headers: { authorization: token() }, signal: c.signal })
      .then(function (r) { if (r.status === 503) return r.json().then(function (d) { var e = new Error('préparation'); e.preparing = d.preparing || 0; throw e; });
        if (!r.ok) throw new Error('erreur ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); });
  }

  /* ---------- Bandeau de chargement ---------- */
  var box;
  function status(msg, retry) {
    if (!box) {
      box = D.createElement('div');
      box.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:100000;background:#111;color:#fff;border:1px solid #ffde00;border-radius:10px;padding:12px 18px;font:700 14px Arial;text-align:center;max-width:90vw';
      D.body.appendChild(box);
    }
    box.textContent = msg; box.style.display = 'block';
    if (retry) {
      var b = D.createElement('button'); b.textContent = 'Réessayer';
      b.style.cssText = 'margin-left:12px;background:#ffde00;border:0;border-radius:6px;padding:6px 12px;font-weight:900;cursor:pointer';
      b.onclick = function () { W.loadSecureMovies(); }; box.appendChild(b);
    }
  }

  /* ---------- Catalogue : 3 étapes, automatiques ---------- */
  var busy = false;
  W.loadSecureMovies = function () {
    if (busy || !token()) return;
    busy = true;
    var slow = setTimeout(function () { status('1/3 · Réveil du serveur (jusqu’à 1 minute)…'); }, 1500);
    function attempt(n) {
      return getJson('/api/movies', 90000).catch(function (e) {
        if (e.preparing !== undefined) {
          clearTimeout(slow);
          status('Préparation du catalogue… ' + e.preparing + ' fiches');
          return new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return attempt(1); });
        }
        if (n >= 3 || /40[13]|429/.test(e.message)) throw e;
        status('2/3 · Nouvel essai ' + (n + 1) + '/3…');
        return new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return attempt(n + 1); });
      });
    }
    attempt(1).then(function (data) {
      if (!data.success) throw new Error(data.message || 'réponse refusée');
      clearTimeout(slow);
      moviesDB = nettoyerLiensUqload(nettoyerLiensAbyss(data.movies)).map(function (m) {
        if (m.poster && m.poster.indexOf('|||') > -1) { var p = m.poster.split('|||'); m.poster = p[0]; m.backdrop = p[1]; }
        return m;
      });
      computeNewBadges(); computePlatformCounts(); showHome();
      if (box) box.style.display = 'none';
      loaded.then(function () { openMovieFromUrlIfNeeded(); });
    }).catch(function (e) {
      clearTimeout(slow);
      status('Catalogue non chargé (' + (e.name === 'AbortError' ? 'délai dépassé' : e.message) + ')', true);
    }).finally(function () { busy = false; });
  };

  /* ---------- Liens : seulement pour la fiche ouverte, jamais enregistrés sur le PC ---------- */
  function fetchLinks(m) {
    if (!m || m._full || m.type === 'saga') return Promise.resolve();
    return getJson('/api/movie-links/' + encodeURIComponent(m.id), 30000).then(function (d) {
      if (!d.success) throw new Error(d.message);
      var f = nettoyerLiensUqload(nettoyerLiensAbyss(d.movie));
      Object.keys(f).forEach(function (k) { if (k.indexOf('iframe_') === 0 || k === 'episodes' || k === 'desc') m[k] = f[k]; });
      m._full = true;
    });
  }
  loaded.then(function () {
    var open = W.openP;
    W.openP = function (id) {
      var self = this, args = arguments, m = moviesDB.find(function (x) { return x.id === id; });
      if (!m || m._full || m.type === 'saga') return open.apply(self, args);
      return fetchLinks(m).then(function () { if (box) box.style.display = 'none'; open.apply(self, args); })
        .catch(function (e) { status('Lecteur non chargé (' + e.message + '), reclique sur le titre.'); });
    };
    /* Export admin : on reprend le catalogue complet */
    var exp = W.exportAllMovies;
    W.exportAllMovies = function () {
      getJson('/api/movies?full=1', 60000).then(function (d) {
        exp();
        D.getElementById('export-code').value = JSON.stringify(d.movies, null, 2);
      }).catch(function (e) { alert('Export impossible : ' + e.message); });
    };
    addAdminButton();
  });

  /* ---------- Outils admin : chargés seulement au clic ---------- */
  var ADMIN = ['suggestions-admin.js', 'avatar-banners-admin.js', 'lk10-vip-admin.js'];
  function addAdminButton() {
    var host = D.querySelector('.header-right'); if (!host) return;
    var b = D.createElement('button');
    b.className = 'analytics-btn-header admin-btn'; b.title = 'Charger les outils admin';
    b.textContent = 'Outils admin';
    b.onclick = function () {
      b.disabled = true;
      var i = 0;
      (function next() {
        if (i >= ADMIN.length) { b.textContent = 'Admin prêt ✔'; return; }
        var f = ADMIN[i]; b.textContent = 'Chargement ' + (i + 1) + '/' + ADMIN.length + '…';
        var s = D.createElement('script'); s.src = f;
        s.onload = function () { i++; next(); };
        s.onerror = function () { s.remove(); b.disabled = false; b.textContent = 'Échec, réessayer'; };
        D.body.appendChild(s);
      })();
    };
    host.appendChild(b);
  }
})();
