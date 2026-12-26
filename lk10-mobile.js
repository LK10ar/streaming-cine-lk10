/* Ciné LK10 — barre du bas, onglets et menus mobiles. À charger après lk10-nav.js */
(function () {
  'use strict';
  var D = document, header = D.querySelector('header'), home = D.getElementById('home-page');
  function make(tag, id) { var e = D.createElement(tag); e.id = id; return e; }
  function btn(box, html, fn, cls) {
    var b = D.createElement('button'); b.type = 'button'; b.innerHTML = html; b.className = cls || '';
    b.onclick = function () { fn(b); }; box.appendChild(b); return b;
  }
  function mark(box, b) { [].forEach.call(box.children, function (x) { x.classList.toggle('on', x === b); }); }
  function leave() {
    sheet.className = ''; page.className = ''; tabs.classList.remove('on');
    if (window.lk10Direct) window.lk10Direct.close();
    if (window.closeProfilePage) closeProfilePage();
  }

  var sheet = make('div', 'lkm-sheet'), bar = make('div', 'lkm-bar'), tabs = make('div', 'lkm-tabs'), type = 'film';
  sheet.onclick = function (e) { if (e.target === sheet) sheet.className = ''; };
  function openSheet(name, items, cls) {
    sheet.innerHTML = ''; var box = D.createElement('div'); sheet.appendChild(box);
    var top = D.createElement('header'), h = D.createElement('h3'); h.textContent = name; top.appendChild(h); box.appendChild(top);
    btn(top, '✕', function () { sheet.className = ''; }, 'x');
    var list = D.createElement('section'); box.appendChild(list);
    items.forEach(function (i) { btn(list, i[0], function () { sheet.className = ''; i[1](); }, i[2]); });
    sheet.className = 'open ' + (cls || '');
  }

  var head = D.createElement('div'), title = D.createElement('h2'), feature = make('div', 'lkm-feature');
  head.className = 'lkm-head'; head.appendChild(title); tabs.appendChild(head);
  btn(head, 'Genres ▾', function () {
    var word = { film: 'Film', serie: 'Série', anime: 'Animé' }[type], k = type === 'serie' ? 'serie' : 'film';
    var random = ['<i class="fas fa-random"></i> ' + word + ' aléatoire', function () {
      var list = moviesDB.filter(function (m) {
        return m.type === (type === 'film' ? 'film' : 'serie') && (type !== 'anime' || /anime/i.test(m.genre || ''));
      });
      if (list.length) { window.lkmPool = list; startRandomPicker(); }
    }, 'main'];
    openSheet('Genres', [random].concat(GENRES_LIST.map(function (g) { return [g, function () { category(k, g); }]; })), 'genres');
  });
  tabs.appendChild(feature);
  function hero(genre) {
    var all = []; try { all = moviesDB; } catch (e) {}
    var g = String(genre || (type === 'anime' ? 'anime' : '')).toLowerCase();
    var list = all.filter(function (m) {
      return m.type === (type === 'film' ? 'film' : 'serie') && m.poster && (!g || String(m.genre || '').toLowerCase().indexOf(g) > -1);
    });
    list.sort(function (a, b) { return (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0); });
    var m = list[Math.floor(Math.random() * Math.min(12, list.length))];
    feature.innerHTML = ''; feature.hidden = !m; if (!m) return;
    var img = D.createElement('img'); img.alt = ''; img.src = String(m.poster).split('|||')[0]; feature.appendChild(img);
    var box = D.createElement('div'); feature.appendChild(box);
    [['b', m.title], ['small', [String(m.genre || '').split(',')[0], m.year].filter(Boolean).join(' • ')], ['p', m.desc]].forEach(function (x) {
      var e = D.createElement(x[0]); e.textContent = x[1] || ''; box.appendChild(e);
    });
    btn(box, '<i class="fas fa-play"></i> Lecture', function () { openP(m.id); }, 'go');
    btn(box, 'Plus d’infos', function () { openP(m.id); });
  }
  function category(t, genre) {
    leave(); type = t;
    if (t === 'anime' && !genre) filterContent('anime'); else setFilter(t === 'anime' ? 'serie' : t, genre || 'all');
    title.textContent = { film: 'Films', serie: 'Séries', anime: 'Animés' }[t];
    tabs.classList.add('on'); hero(genre); window.scrollTo(0, 0);
  }

  /* ---------- Pages plein écran : Recherche, Profils et plus, Aide ---------- */
  var page = make('div', 'lkm-page');
  function el(parent, tag, cls, text) { var e = D.createElement(tag); e.className = cls || ''; if (text) e.textContent = text; parent.appendChild(e); return e; }
  function openPage(title) { leave(); page.innerHTML = ''; el(page, 'h1', '', title); page.className = 'open'; page.scrollTop = 0; }
  function user() { try { return currentUser || {}; } catch (e) { return {}; } }
  /* ouvre les Paramètres puis, si demandé, clique l'onglet ou le bouton qui porte ce texte */
  function settings(label) {
    var o = D.getElementById('settings-overlay'); o.style.display = 'flex';
    if (label) setTimeout(function () {
      var t = [].filter.call(o.querySelectorAll('button,a,[role=tab]'), function (x) { return x.textContent.trim() === label; })[0];
      if (t) t.click();
    }, 250);
  }
  function plain(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function searchPage() {
    openPage('Recherche');
    var input = el(page, 'input'); input.type = 'search'; input.placeholder = 'Film, série, animé, acteur…';
    var grid = el(page, 'div', 'lkm-grid');
    function render() {
      var q = plain(input.value.trim()), all = [];
      try { all = moviesDB; } catch (e) {}
      var found = all.filter(function (m) { return m.type !== 'saga' && (!q || plain([m.title, m.genre, m.cast].join(' ')).indexOf(q) > -1); }).slice(0, 60);
      grid.innerHTML = '';
      found.forEach(function (m) {
        var c = el(grid, 'button'); var img = el(c, 'img'); img.src = String(m.poster || '').split('|||')[0]; img.alt = ''; img.loading = 'lazy';
        el(c, 'span', '', m.title); c.onclick = function () { openP(m.id); };
      });
      if (!found.length) el(grid, 'p', '', 'Aucun résultat.');
    }
    input.oninput = render; render();
  }
  function rows(list) { list.forEach(function (r) { btn(page, r[0], r[1], 'lkm-row'); }); }
  function profilePage() {
    openPage('Profils et plus');
    var P = window.LK10Profiles, L = P && P.list(), u = user(), tiles = el(page, 'div', 'lkm-tiles');
    function tile(name, pic, cls, fn) {
      var b = btn(tiles, '', fn, cls), t = el(b, 'b', '', pic ? '' : name.charAt(0).toUpperCase());
      if (pic) el(t, 'img').src = pic;
      el(b, 'span', '', name === '+' ? 'Ajouter' : name);
    }
    ((L && L.profiles) || [{ id: 'main', name: u.profileName || u.username || 'Moi', pic: u.profilePic }]).forEach(function (p) {
      tile(p.name, p.pic, 'me', function () {
        if (p.locked) location.href = 'vip.html';
        else if (P && p.id !== (u.profileId || 'main')) P.switchTo(p.id);
        else { leave(); openProfilePage(); }
      });
    });
    tile('+', '', 'add', function () { if (P) P.manage(); else settings('Profils'); });
    rows([
      ['Ma liste', function () { leave(); openProfilePage(); }],
      ['Mon VIP', function () { settings('Détails VIP'); }],
      ['Paramètres', function () { settings(); }],
      ['Aide', helpPage],
      ['Déconnexion', function () { leave(); logoutUser(); }]
    ]);
  }
  function helpPage() {
    openPage('Astuces');
    [['Mes favoris', 'Touche l’étoile d’une chaîne pour la retrouver en premier.'],
     ['Mini-lecteur', 'Fais défiler : la chaîne continue en petit.'],
     ['Lier une télé', 'Saisis le code affiché sur la télé dans tes paramètres.'],
     ['Me prévenir', 'Coche l’e-mail sur ta demande pour être averti.']].forEach(function (a) {
      var c = el(page, 'div', 'lkm-tip'); el(c, 'b', '', a[0]); el(c, 'p', '', a[1]);
    });
    rows([['Wishboard', function () { leave(); showWishboard(); }], ['Suggestions', function () { location.href = 'suggestions.html'; }]]);
  }

  function tab(icon, label, fn) { return btn(bar, '<i class="fas fa-' + icon + '"></i>' + label, function (b) { fn(); mark(bar, b); }); }
  mark(bar, tab('home', 'Accueil', function () { leave(); showHome(); window.scrollTo(0, 0); }));
  tab('tv', 'TV direct', function () {
    leave();
    var li = D.getElementById('lk10-direct-nav');
    if (li && li.classList.contains('on') && window.lk10Direct) window.lk10Direct.open();
    else if (window.showToast) showToast('TV en direct non disponible sur ce compte', 'fa-lock', '#ffde00');
  });
  tab('search', 'Recherche', searchPage);
  tab('user', 'Profil', profilePage);
  /* bouton loupe dans le header, à côté de la cloche et de l'avatar */
  var right = D.querySelector('.header-right');
  if (right) {
    var loupe = make('button', 'lkm-loupe'); loupe.type = 'button'; loupe.setAttribute('aria-label', 'Recherche');
    loupe.innerHTML = '<i class="fas fa-search"></i>'; loupe.onclick = searchPage;
    right.insertBefore(loupe, right.firstChild);
  }

  /* bouton « Parcourir » comme Netflix */
  if (right) {
    var browse = make('button', 'lkm-browse'); browse.type = 'button'; browse.textContent = 'Parcourir';
    browse.onclick = function () {
      function go(icon, label, fn) { return ['<i class="fas fa-' + icon + '"></i>' + label, function () { leave(); fn(); }]; }
      openSheet('Parcourir', [
        go('tv', 'Séries', function () { category('serie'); }),
        go('film', 'Films', function () { category('film'); }),
        go('dragon', 'Animés', function () { category('anime'); }),
        go('fire', 'Nouveautés', function () { showCatalogue(); }),
        go('clock', 'Mon Ciné LK10', function () { openProfilePage(); }),
        go('star', 'Wishboard', function () { showWishboard(); })
      ]);
    };
    right.insertBefore(browse, right.firstChild);
  }
  /* retour à l'accueil par un autre chemin (logo, bouton Retour) : on retire le titre de catégorie */
  if (home) new MutationObserver(function () { if (home.style.display !== 'none') tabs.classList.remove('on'); }).observe(home, { attributes: true, attributeFilter: ['style'] });

  if (home) home.parentNode.insertBefore(tabs, home);
  D.body.appendChild(page); D.body.appendChild(sheet); D.body.appendChild(bar);

  /* après une pub qui remplace la page : on rouvre la fiche au lieu de l'accueil */
  var player = D.getElementById('player-overlay');
  var resume = null;   // fiche à rouvrir après un rechargement
  try {
    var last = JSON.parse(localStorage.getItem('lkm_watch') || 'null');
    if (last && Date.now() - last.t < 600000) resume = last.id;
    if (resume && !/[?&]watch=/.test(location.search)) history.replaceState(history.state, '', '?watch=' + encodeURIComponent(resume));
  } catch (e) {}
  if (resume && player && window.matchMedia('(max-width:768px)').matches) {
    /* voile « Reprise » : ni accueil, ni connexion, ni catalogue visibles pendant le rechargement */
    var veil = make('div', 'lkm-veil'), start = Date.now();
    veil.innerHTML = '<b>Reprise de votre film…</b>';
    var stop = function () { clearInterval(timer); resume = null; veil.remove(); };
    btn(veil, 'Annuler', function () { localStorage.removeItem('lkm_watch'); stop(); });
    D.body.appendChild(veil);
    var timer = setInterval(function () {
      try {
        if (getComputedStyle(player).display !== 'none') return stop();
        if (hasAccess && moviesDB.some(function (m) { return m.id === resume; })) openP(resume);
      } catch (e) {}
      /* pas connecté au bout de 8 s, ou catalogue trop long : on rend la main */
      var logged = false; try { logged = !!hasAccess; } catch (e) {}
      if (Date.now() - start > (logged ? 90000 : 8000)) stop();
    }, 700);
  }
  /* retour sur une fiche : on passe l'écran d'accueil, sinon il recouvre le film */
  if (/[?&]watch=/.test(location.search)) {
    var cover = D.getElementById('cover-page'), video = D.getElementById('cover-video');
    if (video) { video.pause(); video.remove(); }
    if (cover) { try { finishCover(); } catch (e) {} cover.style.display = 'none'; }
  }
  if (player) new MutationObserver(function () {
    try {
      var url = new URL(location.href);
      if (getComputedStyle(player).display !== 'none' && currentMovie) {
        url.searchParams.set('watch', currentMovie.id);
        localStorage.setItem('lkm_watch', JSON.stringify({ id: currentMovie.id, t: Date.now() }));
      } else if (!resume) { url.searchParams.delete('watch'); localStorage.removeItem('lkm_watch'); }
      history.replaceState(history.state, '', url);
    } catch (e) {}
  }).observe(player, { attributes: true, attributeFilter: ['style'] });

  /* guides anti-pub (lk10-astuces.js) : carte dans les Paramètres, pour les VIP */
  function guides() { var b = D.getElementById('lka-btn'); if (b) b.click(); }
  var reglages = D.getElementById('settings-overlay');
  if (reglages) new MutationObserver(function () {
    var vip = false; try { vip = isVipUser || isAdminUnlocked; } catch (e) {}
    var pane = reglages.querySelector('.lk-pane');
    if (!vip || !pane || D.getElementById('lkm-antipub')) return;
    var c = D.createElement('div'); c.id = 'lkm-antipub';
    btn(c, '🛡️ Astuces anti-pub : voir les guides', function () { reglages.style.display = 'none'; guides(); });
    pane.appendChild(c);
  }).observe(reglages, { childList: true, subtree: true, attributes: true });

  /* TV en direct : les menus déroulants s'ouvrent comme les autres panneaux */
  new MutationObserver(function () {
    if (!window.matchMedia('(max-width:768px)').matches) return;
    [].forEach.call(D.querySelectorAll('#lk10-direct select.ld-reste, #lk10-direct #ld-catsel'), function (sel) {
      if (sel.lkm || !sel.options.length) return;
      var b = D.createElement('button'); b.type = 'button'; b.className = 'lkm-select'; sel.lkm = b;
      function label() { b.textContent = (sel.selectedIndex > -1 ? sel.options[sel.selectedIndex].text : '') + ' ▾'; }
      b.onclick = function () {
        openSheet(sel.id === 'ld-catsel' ? 'Catégories' : 'Autres chaînes', [].filter.call(sel.options, function (o) {
          return sel.id === 'ld-catsel' || o.value;
        }).map(function (o) {
          return [o.text.replace(/</g, '&lt;'), function () { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); label(); }];
        }));
      };
      sel.addEventListener('change', function () { setTimeout(label, 0); });
      label(); sel.parentNode.insertBefore(b, sel);
    });
  }).observe(D.body, { childList: true, subtree: true });

  /* iPhone, site ouvert en « app » : une pub recharge la page. On explique comment l'ouvrir dans Safari. */
  if (window.navigator.standalone && !localStorage.getItem('lkm_pwa')) {
    var note = make('div', 'lkm-pwa');
    note.innerHTML = '<p><b>Pubs sur iPhone</b><br>Pour ne pas perdre ton film : supprime cette icône, ouvre le site dans Safari, « Sur l’écran d’accueil », puis désactive « Ouvrir comme app web ».</p>';
    btn(note, 'J’ai compris', function () { localStorage.setItem('lkm_pwa', '1'); note.remove(); });
    D.body.appendChild(note);
  }
})();
