/* Ciné LK10 — lk10-qualite.js : fiches incomplètes cliquables + remplissage automatique (admin) */
(function () {
  'use strict';
  var D = document;
  var TESTS = {
    'Sans affiche': ['poster', function (m) { return !m.poster; }],
    'Sans note': ['rating', function (m) { return !m.rating; }],
    'Sans description': ['desc', function (m) { return !(m.description || m.desc || m.synopsis); }],
    'Sans genre': ['genre', function (m) { return !m.genre || !String(m.genre).length; }]
  };
  var NAMES = Object.keys(TESTS);
  var st = D.createElement('style');
  st.textContent = '.fxd-q{cursor:pointer;border-radius:6px}.fxd-q:hover{background:rgba(255,222,0,.1)}' +
    '#lkq{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;font-family:Arial}' +
    '#lkq .b{background:#1a1b26;color:#ddd;width:720px;max-width:95vw;max-height:88vh;display:flex;flex-direction:column;border-radius:10px;border-top:3px solid #ffde00;padding:16px}' +
    '#lkq button{background:#ffde00;color:#000;border:0;border-radius:6px;padding:8px 12px;font-weight:900;cursor:pointer}' +
    '#lkq .l{overflow:auto;margin-top:12px}#lkq .r{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #333}#lkq .r span{flex:1}#lkq small{color:#999;display:block}';
  D.head.appendChild(st);

  var missing = function (m) { return NAMES.filter(function (n) { return TESTS[n][1](m); }); };
  var el = function (tag, text) { var e = D.createElement(tag); if (text) e.textContent = text; return e; };
  var running = false, stop = false;

  function close() { stop = true; var b = D.getElementById('lkq'); if (b) b.remove(); }

  function show(title, items, reasons, canFill) {
    var old = D.getElementById('lkq'); if (old) old.remove();
    var wrap = el('div'); wrap.id = 'lkq';
    var box = el('div'); box.className = 'b';
    var head = el('div'); head.className = 'r';
    var info = el('span', title + ' (' + items.length + ')');
    var x = el('button', 'Fermer'); x.onclick = close;
    head.appendChild(info);
    if (canFill) {
      var go = el('button', 'Tout remplir automatiquement');
      go.onclick = function () {
        if (running) { stop = true; return; }
        go.textContent = 'Arrêter';
        fill(items, info);
      };
      head.appendChild(go);
    }
    head.appendChild(x); box.appendChild(head);
    var list = el('div'); list.className = 'l'; box.appendChild(list);
    var shown = 0;
    (function more() {
      items.slice(shown, shown + 100).forEach(function (m) {
        var r = el('div'); r.className = 'r';
        var s = el('span', (m.title || '(sans titre)') + (m.year ? ' · ' + m.year : ''));
        s.appendChild(el('small', (reasons && reasons[m.id]) || missing(m).join(', ')));
        var b = el('button', 'Modifier'); b.onclick = function () { edit(m.id); };
        r.appendChild(s); r.appendChild(b); list.appendChild(r);
      });
      shown += 100;
      if (shown < items.length) { var b = el('button', 'Voir plus'); b.onclick = function () { b.remove(); more(); }; list.appendChild(b); }
    })();
    wrap.appendChild(box); D.body.appendChild(wrap);
  }

  function edit(id) {
    close();
    var a = D.getElementById('analytics-overlay'); if (a) a.style.display = 'none';
    openP(id);
    var n = 0, iv = setInterval(function () {
      try {
        if (currentMovie && currentMovie.id === id && (currentMovie._full || currentMovie.type === 'saga')) { clearInterval(iv); openEditMode(); }
      } catch (e) {}
      if (++n > 100) clearInterval(iv);
    }, 300);
  }

  /* ---------- TMDB ---------- */
  function tmdb(path, params) {
    return fetch('https://api.themoviedb.org/3' + path + '?api_key=' + TMDB_API_KEY + '&language=fr-FR' + (params || '')).then(function (r) {
      if (!r.ok) throw new Error('TMDB ' + r.status);
      return r.json();
    });
  }
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'et').replace(/[^a-z0-9\u3040-\u9fff]+/g, ''); };

  function find(m) {
    var kind = m.type === 'serie' ? 'tv' : 'movie';
    var s = /^(.*?)\s*[-–:]?\s*saison\s*(\d+)\s*$/i.exec(m.title || '');
    var name = s ? s[1] : m.title, season = s ? +s[2] : 0, year = parseInt(m.year, 10);
    var found = m.tmdb_id ? tmdb('/' + kind + '/' + m.tmdb_id) : tmdb('/search/' + kind, '&query=' + encodeURIComponent(name)).then(function (d) {
      var same = (d.results || []).filter(function (x) {
        if (norm(x.title || x.name) !== norm(name) && norm(x.original_title || x.original_name) !== norm(name)) return false;
        var y = parseInt(x.release_date || x.first_air_date, 10);
        return !year || season > 1 || Math.abs(y - year) <= 1;
      });
      if (same.length !== 1) throw new Error(same.length ? 'plusieurs titres possibles' : 'introuvable sur TMDB');
      return tmdb('/' + kind + '/' + same[0].id);
    });
    return found.then(function (f) {
      if (!season) return f;
      return tmdb('/tv/' + f.id + '/season/' + season).then(function (se) {
        if (se.poster_path) f.poster_path = se.poster_path;
        if (se.overview) f.overview = se.overview;
        return f;
      }).catch(function () { return f; });
    });
  }

  function genres(f) {
    var names = [];
    (f.genres || []).forEach(function (g) {
      String(g.name).replace('Action & Adventure', 'Action,Aventure').replace('Science-Fiction & Fantastique', 'Science-Fiction,Fantastique')
        .replace('War & Politics', 'Guerre').split(',').forEach(function (n) {
          var hit = GENRES_LIST.filter(function (x) { return norm(x) === norm(n); })[0];
          if (hit && names.indexOf(hit) < 0) names.push(hit);
        });
    });
    if (f.original_language === 'ja' && names.indexOf('Animation') > -1) names.push('Anime');
    return names.join(', ');
  }

  /* ---------- Remplissage : seuls les champs VIDES sont envoyés ---------- */
  function fillOne(m) {
    if (m.type === 'saga') return Promise.reject(new Error('saga'));
    return find(m).then(function (f) {
      var img = 'https://image.tmdb.org/t/p/', got = {};
      if (!m.poster && f.poster_path) got.poster = img + 'w500' + f.poster_path + (f.backdrop_path ? '|||' + img + 'original' + f.backdrop_path : '');
      if (!m.rating && f.vote_count > 0) got.rating = f.vote_average.toFixed(1);
      if (TESTS['Sans description'][1](m) && f.overview) got.desc = f.overview;
      if (TESTS['Sans genre'][1](m) && genres(f)) got.genre = genres(f);
      if (!Object.keys(got).length) throw new Error('rien sur TMDB');
      var body = Object.assign({ id: m.id }, got);
      return fetch(API_URL + '/api/admin/movies', { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: localStorage.getItem('monBadgeCineLK10') || '' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.success) { var e = new Error(d.message || 'refusé'); e.server = true; throw e; }
          if (got.poster) { var p = got.poster.split('|||'); got.poster = p[0]; if (p[1]) got.backdrop = p[1]; }
          Object.assign(m, got);
        }).catch(function (e) { e.server = true; throw e; });
    });
  }

  function fill(items, info) {
    running = true; stop = false;
    var i = 0, done = 0, errors = 0, manual = [], reasons = {};
    function end(text) {
      running = false;
      if (!D.getElementById('lkq')) return;
      show(text + ' ' + done + ' complétée(s). À remplir à la main', manual, reasons, false);
    }
    (function next() {
      if (stop) return end('Arrêté.');
      if (errors >= 5) return end('Arrêté : le serveur refuse.');
      if (i >= items.length) return end('Terminé.');
      var m = items[i++];
      info.textContent = i + ' / ' + items.length + ' · ' + done + ' complétée(s) · ' + manual.length + ' à la main';
      fillOne(m).then(function () {
        done++; errors = 0;
        var left = missing(m);
        if (left.length) { manual.push(m); reasons[m.id] = 'à remplir à la main : ' + left.join(', '); }
      }).catch(function (e) {
        if (e.server) errors++;
        manual.push(m); reasons[m.id] = 'à remplir à la main (' + e.message + ') : ' + missing(m).join(', ');
      }).then(function () { setTimeout(next, 300); });
    })();
  }

  D.addEventListener('click', function (e) {
    var row = e.target.closest && e.target.closest('.fxd-q'); if (!row) return;
    var label = row.querySelector('span').textContent, t = TESTS[label]; if (!t || running) return;
    show(label, moviesDB.filter(t[1]), null, true);
  });
})();
