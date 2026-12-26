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
    sheet.className = ''; header.classList.remove('lkm-search');
    if (window.lk10Direct) window.lk10Direct.close();
    if (window.closeProfilePage) closeProfilePage();
  }

  var sheet = make('div', 'lkm-sheet'), bar = make('div', 'lkm-bar'), tabs = make('div', 'lkm-tabs'), type = 'film';
  sheet.onclick = function (e) { if (e.target === sheet) sheet.className = ''; };
  function openSheet(cls, items) {
    sheet.innerHTML = ''; var box = D.createElement('div'); sheet.appendChild(box);
    items.forEach(function (i) { btn(box, i[0], function () { leave(); i[1](); }, i[2]); });
    sheet.className = 'open ' + cls;
  }

  [['Films', 'film'], ['Séries', 'serie'], ['Animés', 'anime']].forEach(function (t) {
    btn(tabs, t[0], function (b) {
      leave(); mark(tabs, b); type = t[1];
      if (type === 'anime') filterContent('anime'); else setFilter(type, 'all');
    });
  });
  btn(tabs, 'Genres ▾', function () {
    var k = type === 'serie' ? 'serie' : 'film';
    openSheet('', [['<i class="fas fa-shuffle"></i> Contenu aléatoire', function () { startRandomPicker(); }, 'main']]
      .concat(GENRES_LIST.map(function (g) { return [g, function () { setFilter(k, g); }]; })));
  });

  function tab(icon, label, fn) { return btn(bar, '<i class="fas fa-' + icon + '"></i>' + label, function (b) { fn(); mark(bar, b); }); }
  mark(bar, tab('home', 'Accueil', function () { leave(); showHome(); mark(tabs, null); window.scrollTo(0, 0); }));
  tab('tv', 'TV direct', function () {
    leave();
    var li = D.getElementById('lk10-direct-nav');
    if (li && li.classList.contains('on') && window.lk10Direct) window.lk10Direct.open();
    else if (window.showToast) showToast('TV en direct non disponible sur ce compte', 'fa-lock', '#ffde00');
  });
  tab('search', 'Recherche', function () { leave(); header.classList.add('lkm-search'); D.getElementById('searchInput').focus(); });
  tab('user', 'Profil', function () {
    openSheet('profil', [
      ['Ma liste', function () { openProfilePage(); }],
      ['Wishboard', function () { showWishboard(); }],
      ['Suggestions', function () { location.href = 'suggestions.html'; }],
      ['Paramètres', function () { D.getElementById('settings-overlay').style.display = 'flex'; }],
      ['Déconnexion', function () { logoutUser(); }]
    ]);
  });

  if (home) home.parentNode.insertBefore(tabs, home);
  D.body.appendChild(sheet); D.body.appendChild(bar);
})();
