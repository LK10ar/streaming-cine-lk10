/* Ciné LK10 — TV en direct : suivi, panel admin, carrousel populaire, nid d'abeille (ordinateur) */
(function () {
  'use strict';
  var D = document, cur = null;
  function $(q) { return D.querySelector(q); }
  function el(p, tag, cls, text) { var e = D.createElement(tag); e.className = cls || ''; if (text) e.textContent = text; p.appendChild(e); return e; }
  function api(path, body) {
    var o = { headers: { authorization: localStorage.getItem('monBadgeCineLK10') || '', 'Content-Type': 'application/json' } };
    if (body) { o.method = 'POST'; o.body = JSON.stringify(body); }
    return fetch(API_URL + path, o).then(function (r) { return r.json(); });
  }
  function send(tick) { if (cur) api('/api/track/tv', { slug: cur.slug, name: cur.nom || cur.name, logo: cur.logo, tick: tick }).catch(function () {}); }
  window.lk10TvPlay = function (c) { cur = c; send(false); };
  setInterval(function () {
    var p = $('#lk10-direct'), lec = $('#lk10-direct .ld-lecteur');
    if (!D.hidden && p && !p.hidden && p.offsetParent !== null && lec && !lec.hidden) send(true);
  }, 60000);

  var css = el(D.head, 'style');
  css.textContent = '@media (max-width:768px){#lkt-pop,#lkt-hex{display:none!important}}' +
    '.lkt-pen{position:absolute;top:8px;left:8px;width:28px;height:28px;line-height:28px;border-radius:50%;background:#000c;color:#ffde00;text-align:center;z-index:3}' +
    '#lkt-views{margin:16px 0;padding:14px;border:1px solid #333;border-radius:12px;color:#eee;max-height:340px;overflow:auto}' +
    '#lkt-views div{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #2a2a2e;font-size:13px}#lkt-views b{width:30%}#lkt-views span{flex:1}' +
    '@media (min-width:769px){' +
    '#lkt-hex{position:fixed;inset:0;pointer-events:none;z-index:5;opacity:.55;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'52\' height=\'90\'%3E%3Cpath fill=\'none\' stroke=\'%23ffde00\' d=\'M26 0 52 15V45L26 60 0 45V15ZM26 60V90\'/%3E%3C/svg%3E");' +
    '-webkit-mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent);mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent)}' +
    '#lkt-pop{padding:86px 3% 0}' +
    '.lkt-hero{display:flex;align-items:center;justify-content:space-between;gap:30px;min-height:420px;padding:40px 5%;border-radius:28px;border:1px solid #333;background:radial-gradient(circle at 75% 45%,#5a1218,transparent 55%),linear-gradient(100deg,#0d0d10,#1d1d22);color:#fff}' +
    '.lkt-hero em{font-style:normal;font-size:12px;font-weight:800;letter-spacing:2px;color:#fff;background:#e50914;border-radius:99px;padding:6px 14px}' +
    '.lkt-hero h2{font-size:clamp(34px,4.5vw,66px);margin:18px 0 8px}.lkt-hero p{color:#bbb;margin:0 0 24px}.lkt-hero small{display:block;margin-top:18px;color:#999}' +
    '.lkt-hero button{padding:15px 26px;margin-right:12px;border-radius:14px;border:1px solid #555;background:#ffffff14;color:#fff;font-weight:800;cursor:pointer}#lkt-pop .lkt-hero button.go{background:#e50914!important;border-color:#e50914!important;color:#fff!important}' +
    '.lkt-card{flex:0 0 34%;height:280px;border-radius:24px;border:1px solid #ffffff33;background:#ffffff14;display:flex;align-items:center;justify-content:center;font-size:30px}.lkt-card img{max-width:70%;max-height:65%;object-fit:contain}' +
    '.lkt-strip{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin-top:14px}.lkt-strip button{display:flex;align-items:center;gap:12px;min-width:0;padding:10px;border-radius:14px;border:1px solid #333;background:#232327;color:#fff;font-weight:800;cursor:pointer;text-align:left}.lkt-strip img{width:62px;height:44px;object-fit:contain}.lkt-strip button:hover{border-color:#e50914}' +
    '#lk10-direct .ld-hero,#lk10-direct .ld-une,#lk10-direct #ld-top,#lk10-direct #ld-catsel,#lk10-direct .ld-cats>.ld-menu{display:none!important}' +
    '#lk10-direct .ld-panneau{margin:24px 3% 0!important}#lk10-direct .ld-grille{padding:0 3%!important}' +
    '#lk10-direct .ld-cats{display:flex!important;margin:14px 3% 0}#lk10-direct #ld-puces{display:flex!important}#lk10-direct #ld-puces button{border-radius:99px!important;padding:11px 22px!important}#lk10-direct #ld-puces [aria-pressed="true"]{background:#e50914!important;border-color:#e50914!important;color:#fff!important}' +
    '#lk10-direct .ld-grille .ld-chaine{border-radius:18px!important;overflow:hidden;background:#1f1f23!important;transition:transform .2s,border-color .2s}#lk10-direct .ld-grille .ld-chaine:hover{transform:translateY(-5px);border-color:#e50914!important}' +
    '#lk10-direct .ld-grille .ld-badge{background:radial-gradient(circle at 50% 0,#5a1218,#1b1b1f 70%)!important}#lk10-direct .ld-grille img.ld-logo{object-fit:contain!important;padding:22px!important;box-sizing:border-box;width:100%!important;height:100%!important}' + '}';

  var popular = null, idx = 0;
  var VEDETTES = ['tf1', 'france2', 'm6', 'canalplussport', 'canalplusfoot', 'beinsports1', 'rmcsport1', 'bfmtv', 'canalplus', 'france3', 'arte', 'w9'];
  function featured() {
    var all = window.lk10Chaines ? window.lk10Chaines() : [], out = [], seen = {};
    function add(c) { if (c && !seen[key(c.nom)]) { seen[key(c.nom)] = 1; out.push(c); } }
    (popular || []).forEach(function (p) { add(all.filter(function (c) { return c.slug === p.slug; })[0]); });
    VEDETTES.forEach(function (v) { add(all.filter(function (c) { return key(c.nom) === v; })[0]); });
    all.slice(0, 12).forEach(add);
    return out.slice(0, 12);
  }
  function picture(parent, c) {
    var k = key(c.nom), url = (mine && mine[k]) || bank[k] || c.logo;
    if (url) { var i = el(parent, 'img'); i.src = url; i.onerror = function () { i.replaceWith(D.createTextNode(c.nom)); }; }
    else el(parent, 'b', '', c.nom);
  }
  function watch(c) { window.lk10Lire(c); var p = $('#lk10-direct'); if (p) p.scrollTop = 0; }
  function show(box, list) {
    var c = list[idx % list.length]; box.innerHTML = '';
    var main = el(box, 'div', 'lkt-hero'), txt = el(main, 'div');
    el(txt, 'em', '', '● EN DIRECT'); el(txt, 'h2', '', c.nom); el(txt, 'p', '', c.pays || "France");
    var go = el(txt, 'button', 'go', '▶ Regarder ' + c.nom); go.onclick = function () { watch(c); };
    var all = el(txt, 'button', '', 'Toutes les chaînes'); all.onclick = function () { var g = $('#lk10-direct .ld-panneau'); if (g) g.scrollIntoView({ behavior: 'smooth' }); };
    el(txt, 'small', '', window.lk10Chaines().length + ' chaînes en direct');
    var card = el(main, 'div', 'lkt-card'); picture(card, c);
    var strip = el(box, 'div', 'lkt-strip');
    for (var n = 1; n <= Math.min(6, list.length - 1); n++) (function (x) {
      var b = el(strip, 'button'); picture(b, x); el(b, 'span', '', x.nom); b.onclick = function () { watch(x); };
    })(list[(idx + n) % list.length]);
  }
  function carousel() {
    var hero = $('#lk10-direct .ld-hero');
    if (!hero || $('#lkt-pop') || window.innerWidth < 769 || !mine || !featured().length) return;
    var box = D.createElement('div'); box.id = 'lkt-pop'; hero.parentNode.insertBefore(box, hero);
    show(box, featured());
    var timer = setInterval(function () {
      if (!box.isConnected) return clearInterval(timer);
      if (!box.matches(':hover') && box.offsetParent) { idx++; show(box, featured()); }
    }, 7000);
  }

  /* ---------- Logos : ajoutés par l'admin, sinon banque publique tv-logo ---------- */
  var BANK = 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/';
  var FILES = "6ter ab1 ab3 abx action altice-studio animaux arte automoto-la-chaine b-smart bein-sports-1-french bein-sports-2-french bein-sports-3-french bein-sports bet bfm-business bfm-grand-lille bfm-grand-littoral bfm-lyon bfm-paris bfm-tv boing boomerang c-news c-news-prime c-star c8 canal-j canal-plus-box-office canal-plus-cinemas canal-plus-docs canal-plus-foot canal-plus-formula1 canal-plus canal-plus-grand-ecran canal-plus-hello canal-plus-kids canal-plus-ligue1 canal-plus-magic canal-plus-moto-gp canal-plus-outremer canal-plus-premier-league canal-plus-series canal-plus-sport-360 canal-plus-sport canal-plus-story canal-plus-top-14-rugby cartoon-network chasse-et-peche cine-plus-classic cine-plus-emotion cine-plus-family cine-plus-festival cine-plus-frisson cine-plus-ocs cine-plus-premier comedie-plus crime-district culturebox disney-channel disney-jr dreamsee drive-in-movie-channel equidia europe-2-pop-tv europe1-tv eurosport-1 eurosport-2 france-2 france-24 france-3 france-4 france-5 franceinfo game-one golf-plus gulli histoire-tv infosport-plus j-one kto la-chaine-meteo lci lcp lequipe ligue-1plus-10 ligue-1plus-2 ligue-1plus-3 ligue-1plus-4 ligue-1plus-5 ligue-1plus-6 ligue-1plus-7 ligue-1plus-8 ligue-1plus-9 ligue-1plus m6 m6-music mangas mcm mcm-pop mcm-top melody mezzo mezzo-live mgg-tv mon-nickelodeon-junior motorvision-plus motorvision-tv multisports-1 multisports-2 multisports-3 multisports-4 multisports-5 multisports-6 multisports nickelodeon nickelodeon-junior nickelodeon-plus nickelodeon-teen nolife non-stop-people novelas-tv novo19 nrj-12 nrj-hits ocs-choc ocs-city ocs ocs-geants ocs-max ocs-pulp ol-tv olympia-tv one-tv paramount-channel-decale paramount-channel paris-premiere pitchoun-tv piwi-plus planete-plus-aventure planete-plus-crime planete-plus polar-plus public-senat rfm-tv rmc-decouverte rmc-life rmc-sport-1 rmc-sport-2 rmc-sport-3 rmc-sport-4 rmc-sport-access-1 rmc-sport-access-2 rmc-sport-access-3 rmc-sport rmc-sport-live-10 rmc-sport-live-11 rmc-sport-live-12 rmc-sport-live-13 rmc-sport-live-14 rmc-sport-live-15 rmc-sport-live-16 rmc-sport-live-5 rmc-sport-live-6 rmc-sport-live-7 rmc-sport-live-8 rmc-sport-live-9 rmc-sport-news rmc-story rt-france rtl9 science-and-vie-tv seasons serie-club sport-en-france stingray-brava stingray-djazz t18 tcm-cinema teletoon-plus-1 teletoon-plus teva tf1 tf1-plus tf1-series-films tfx tiji tlc tmc tmc-plus toute-lhistoire trace-caribbean trace-latina trace-sport-stars trace-urban trek tv-breizh tv5-monde ultra-nature ushuaia-tv w9 warner-tv warner-tv-next".split(' '), bank = {}, mine = null, loading = false;
  function key(n) {
    return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\b(fhd|uhd|hd|sd|4k|hevc|h265|fr)\b/g, '').replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '');
  }
  FILES.forEach(function (f) { bank[key(f.replace(/-/g, ' '))] = BANK + f + '-fr.png'; });
  function setLogo(card, url) {
    var box = card.querySelector('.ld-badge') || card.firstElementChild, img = card.querySelector('img'), old = img && img.src;
    if (!img) { if (!box) return; img = el(box, 'img', 'ld-logo'); }
    img.onerror = function () { img.onerror = null; if (old) img.src = old; else img.remove(); };
    img.src = url;
  }
  function logos() {
    var p = $('#lk10-direct'); if (!p) return;
    if (!mine) {
      if (!loading) { loading = true; api('/api/tv-logos').then(function (d) { mine = d.logos || {}; logos(); }).catch(function () { mine = {}; logos(); }); }
      return;
    }
    var admin = false; try { admin = !!isAdminUnlocked; } catch (e) {}
    [].forEach.call(p.querySelectorAll('[data-slug]:not([data-lkl])'), function (card) {
      card.dataset.lkl = '1';
      var t = card.querySelector('.ld-txt > *'), name = t ? t.textContent.trim() : '', k = key(name); if (!k) return;
      var url = mine[k] || bank[k]; if (url) setLogo(card, url);
      if (!admin) return;
      var pen = el(card, 'span', 'lkt-pen', '✎'); pen.title = 'Changer le logo';
      pen.onclick = function (e) {
        e.stopPropagation(); e.preventDefault();
        var v = prompt('Adresse (https://…) du logo de ' + name + '\nLaisser vide pour retirer', mine[k] || '');
        if (v === null) return;
        api('/api/admin/tv-logo', { key: k, logo: v.trim() }).then(function (d) {
          if (!d.success) return alert(d.message || 'Refusé');
          if (v.trim()) { mine[k] = v.trim(); setLogo(card, v.trim()); } else { delete mine[k]; alert('Logo retiré, rechargez la page.'); }
        }).catch(function () { alert('Serveur injoignable.'); });
      };
    });
  }

  var asked = false;
  new MutationObserver(function () {
    var p = $('#lk10-direct');
    if (p && !$('#lkt-hex')) {
      var h = el(p, 'div'); h.id = 'lkt-hex';
      p.addEventListener('mousemove', function (e) { h.style.setProperty('--x', e.clientX + 'px'); h.style.setProperty('--y', e.clientY + 'px'); });
    }
    if (p && !p.hidden && !asked) {
      asked = true;
      api('/api/tv-popular').then(function (d) { popular = d.channels || []; carousel(); }).catch(function () { popular = []; carousel(); });
    }
    if (popular) carousel();
    if (p && !p.hidden) logos();

    var top = D.getElementById('l10l-top');
    if (top && !D.getElementById('lkt-views')) {
      var v = D.createElement('div'); v.id = 'lkt-views'; el(v, 'h3', '', '📺 TV en direct : qui a regardé quoi');
      top.parentNode.parentNode.insertBefore(v, top.parentNode.nextSibling);
      api('/api/admin/tv-views').then(function (d) {
        if (!d.views || !d.views.length) return el(v, 'p', '', 'Rien pour l’instant.');
        d.views.forEach(function (x) {
          var r = el(v, 'div'); el(r, 'b', '', x.username); el(r, 'span', '', x.name);
          el(r, 'small', '', x.minutes + ' min · ' + new Date(x.last).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }));
        });
      }).catch(function () { el(v, 'p', '', 'Indisponible (serveur à mettre à jour).'); });
    }
  }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style'] });
})();
