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
  window.lk10TvPlay = function (c) { cur = c; send(false); setTimeout(underPlayer, 300); };
  setInterval(function () {
    var p = $('#lk10-direct'), lec = $('#lk10-direct .ld-lecteur');
    if (!D.hidden && p && !p.hidden && p.getClientRects().length && lec && !lec.hidden) send(true);
  }, 60000);

  var css = el(D.head, 'style');
  css.textContent = '#lk10-direct .ld-lecteur{max-width:min(960px,94%);margin-left:auto!important;margin-right:auto!important}' +
    '#lkt-guide{padding:14px 18px;color:#fff;border-top:1px solid #2a2a2e}#lkt-guide em{font-style:normal;font-size:12px;color:#ff6b70;font-weight:800}#lkt-guide h3{margin:6px 0 8px}#lkt-guide p{color:#bbb;font-size:13px;line-height:1.5;margin:8px 0}#lkt-guide small{color:#999}#lkt-guide progress{width:100%;height:4px}' +
    '.lkt-now{display:block;font-style:normal;font-size:12px;color:#ff6b70;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}#lk10-direct .ld-txt{min-width:0}' +
    '.lkt-pen{position:absolute;top:8px;left:8px;width:28px;height:28px;line-height:28px;border-radius:50%;background:#000c;color:#ffde00;text-align:center;z-index:3}' +
    '#lkt-views{margin:16px 0;padding:14px;border:1px solid #333;border-radius:12px;color:#eee;max-height:340px;overflow:auto}#lkt-views div{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #2a2a2e;font-size:13px}#lkt-views b{width:30%}#lkt-views span{flex:1}' +
    '#lkt-hex{position:fixed;inset:0;pointer-events:none;z-index:5;opacity:.55;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'52\' height=\'90\'%3E%3Cpath fill=\'none\' stroke=\'%23ffde00\' d=\'M26 0 52 15V45L26 60 0 45V15ZM26 60V90\'/%3E%3C/svg%3E");-webkit-mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent);mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent)}' +
    '#lkt-pop{padding:86px 3% 0;color:#fff}' +
    '.lkt-hero{position:relative;display:flex;align-items:center;justify-content:space-between;gap:30px;min-height:460px;padding:36px 5%;border-radius:26px;border:1px solid #333;background:#121215 center/cover;overflow:hidden}' +
    '.lkt-hero>div:first-child{max-width:600px;text-shadow:0 2px 8px #000}' +
    '.lkt-hero em{display:inline-block;font-style:normal;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;border:1px solid #e50914;background:#e5091433;border-radius:99px;padding:6px 14px}' +
    '.lkt-hero u{display:block;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-top:18px;color:#ddd}' +
    '.lkt-hero h2{font-size:clamp(28px,4vw,58px);line-height:1.08;margin:8px 0 14px}.lkt-hero p{color:#ddd;line-height:1.55;margin:0 0 18px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
    '.lkt-hero progress{display:block;width:100%;height:4px;appearance:none;border:0;background:#fff3}.lkt-hero progress::-webkit-progress-bar{background:#fff3}.lkt-hero progress::-webkit-progress-value{background:#e50914}.lkt-hero progress::-moz-progress-bar{background:#e50914}' +
    '.lkt-hero small{display:block;margin:10px 0 18px;color:#ccc}' +
    '#lkt-pop .lkt-hero button{padding:14px 24px;margin:0 10px 10px 0;border-radius:14px;border:1px solid #666;background:#ffffff1f;color:#fff;font-weight:800;cursor:pointer}#lkt-pop .lkt-hero button.go{background:#e50914;border-color:#e50914}' +
    '.lkt-card{flex:0 0 30%;height:240px;border-radius:24px;border:1px solid #ffffff33;background:#ffffff1f;backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center}.lkt-card img{max-width:66%;max-height:60%;object-fit:contain}' +
    '.lkt-strip{display:flex;gap:12px;margin-top:14px;overflow-x:auto;scrollbar-width:none}#lkt-pop .lkt-strip button{flex:1 0 220px;display:flex;align-items:center;gap:12px;min-width:0;padding:10px;border-radius:14px;border:1px solid #333;background:#232327;color:#fff;cursor:pointer;text-align:left}.lkt-strip img{width:62px;height:44px;object-fit:contain;flex:none}.lkt-strip span{min-width:0;font-weight:800;font-size:13px}.lkt-strip i{display:block;font-style:normal;font-weight:400;font-size:12px;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#lk10-direct .ld-hero,#lk10-direct .ld-une,#lk10-direct #ld-top{display:none!important}' +
    '#lk10-direct .ld-grille .ld-badge{background:radial-gradient(circle at 50% 0,#5a1218,#1b1b1f 70%)!important}#lk10-direct .ld-grille img.ld-logo{object-fit:contain!important;padding:14px!important;box-sizing:border-box;width:100%!important;height:100%!important}' +
    '@media (min-width:769px){' +
    '#lk10-direct #ld-catsel,#lk10-direct .ld-cats>.ld-menu{display:none!important}' +
    '#lk10-direct .ld-panneau{margin:24px 3% 0!important}#lk10-direct .ld-grille{padding:0 3%!important}' +
    '#lk10-direct .ld-cats{display:flex!important;margin:14px 3% 0}#lk10-direct #ld-puces{display:flex!important}#lk10-direct #ld-puces button{border-radius:99px!important;padding:11px 22px!important}#lk10-direct #ld-puces [aria-pressed="true"]{background:#e50914!important;border-color:#e50914!important;color:#fff!important}' +
    '#lk10-direct .ld-grille .ld-chaine{border-radius:18px!important;overflow:hidden;transition:transform .2s}#lk10-direct .ld-grille .ld-chaine:hover{transform:translateY(-5px);border-color:#e50914!important}' + '}' +
    '@media (max-width:768px){#lkt-hex{display:none}' +
    '#lkt-pop{padding:74px 12px 0}' +
    '.lkt-hero{flex-direction:column-reverse;align-items:stretch;justify-content:flex-end;gap:14px;min-height:0;padding:18px 16px 8px;border-radius:18px}' +
    '.lkt-card{flex:none;height:120px;border-radius:16px}' +
    '.lkt-hero h2{font-size:26px}.lkt-hero p{font-size:13px;-webkit-line-clamp:2}' +
    '#lkt-pop .lkt-hero button{width:100%;margin-right:0}' +
    '#lkt-pop .lkt-strip button{flex:0 0 200px}' +
    '#lk10-direct .ld-panneau{margin-top:14px!important}' +
    'html:not(.lk10-tv) #lk10-direct .ld-grille .ld-rail{flex-direction:row!important;overflow-x:auto!important;gap:10px}' +
    'html:not(.lk10-tv) #lk10-direct .ld-grille .ld-chaine{flex:0 0 142px!important;width:142px!important;height:auto!important;flex-direction:column!important;align-items:stretch!important;gap:8px;padding:0 0 10px!important;position:relative}' +
    'html:not(.lk10-tv) #lk10-direct .ld-grille .ld-chaine>:first-child{width:100%!important;height:96px!important;border-radius:0!important}' +
    'html:not(.lk10-tv) #lk10-direct .ld-grille .ld-txt{padding:0 8px!important;overflow:hidden}' +
    'html:not(.lk10-tv) #lk10-direct .ld-grille .ld-etoile{position:absolute!important;top:6px;right:6px}' + '}';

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
  var guide = {};
  function hm(t) { return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function show(box, list) {
    var c = list[idx % list.length], g = guide[c.nom], now = g && g.now; box.innerHTML = '';
    var main = el(box, 'div', 'lkt-hero'), txt = el(main, 'div');
    var back = 'linear-gradient(90deg,#000e 25%,#0008 60%,#0004),';
    main.style.backgroundImage = now && /^https:/.test(now.icon) ? back + 'url("' + encodeURI(now.icon) + '")' : 'radial-gradient(circle at 75% 45%,#5a1218,transparent 60%)';
    el(txt, 'em', '', now ? '● En ce moment sur ' + c.nom + ' · ' + hm(now.start) + ' – ' + hm(now.stop) : '● En direct');
    if (now && now.cat) el(txt, 'u', '', now.cat);
    el(txt, 'h2', '', now ? now.title : c.nom);
    if (now && now.desc) el(txt, 'p', '', now.desc);
    if (now) { var bar = el(txt, 'progress'); bar.max = now.stop - now.start; bar.value = Date.now() - now.start; }
    el(txt, 'small', '', g && g.next ? 'À suivre · ' + hm(g.next.start) + ' ' + g.next.title : '');
    var go = el(txt, 'button', 'go', '▶ Regarder ' + c.nom); go.onclick = function () { watch(c); };
    var all = el(txt, 'button', '', 'Toutes les chaînes'); all.onclick = function () { var a = $('#lk10-direct .ld-panneau'); if (a) a.scrollIntoView({ behavior: 'smooth' }); };
    el(txt, 'small', '', window.lk10Chaines().length + ' chaînes en direct');
    picture(el(main, 'div', 'lkt-card'), c);
    var strip = el(box, 'div', 'lkt-strip');
    for (var n = 1; n <= Math.min(6, list.length - 1); n++) (function (x) {
      var b = el(strip, 'button'); picture(b, x);
      var s = el(b, 'span', '', x.nom); el(s, 'i', '', guide[x.nom] ? guide[x.nom].now.title : 'En direct'); b.onclick = function () { watch(x); };
    })(list[(idx + n) % list.length]);
  }
  function carousel() {
    var hero = $('#lk10-direct .ld-hero');
    if (!hero || $('#lkt-pop') || !mine || !featured().length) return;
    var box = D.createElement('div'); box.id = 'lkt-pop'; hero.parentNode.insertBefore(box, hero);
    function load() {
      return api('/api/epg?n=' + encodeURIComponent(featured().map(function (c) { return c.nom; }).join('|')))
        .then(function (d) { guide = d.epg || {}; if (box.isConnected) show(box, featured()); }).catch(function () {});
    }
    show(box, featured()); load();
    var fresh = setInterval(load, 5 * 60000);
    var timer = setInterval(function () {
      if (!box.isConnected) { clearInterval(fresh); return clearInterval(timer); }
      if (!box.matches(':hover') && box.offsetParent) { idx++; show(box, featured()); }
    }, 8000);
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

  /* programme en cours sur les cartes visibles à l'écran, par paquets de 20 */
  var busy = false;
  setInterval(function () {
    var p = $('#lk10-direct'); if (!p || p.hidden || D.hidden || busy) return;
    var cards = [].filter.call(p.querySelectorAll('.ld-grille [data-slug]:not([data-epg])'), function (c) {
      var r = c.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    }).slice(0, 20);
    if (!cards.length) return;
    var names = cards.map(function (c) { var n = c.querySelector('.ld-txt > *'); return n ? n.textContent.trim() : ''; });
    busy = true;
    api('/api/epg?s=1&n=' + encodeURIComponent(names.join('|'))).then(function (d) {
      cards.forEach(function (c, i) {
        c.dataset.epg = '1';
        var g = d.epg && d.epg[names[i]], box = c.querySelector('.ld-txt');
        if (g && box) el(box, 'i', 'lkt-now', '▶ ' + g.now.title);
      });
    }).catch(function () {}).then(function () { busy = false; });
  }, 1200);
  /* toutes les 5 minutes, les titres sont rafraîchis */
  setInterval(function () {
    [].forEach.call(D.querySelectorAll('#lk10-direct [data-epg]'), function (c) {
      var i = c.querySelector('.lkt-now'); if (i) i.remove(); c.removeAttribute('data-epg');
    });
  }, 300000);

  /* sous le lecteur : programme en cours + bouton Partager */
  function share(c) {
    var url = location.origin + location.pathname + '?chaine=' + encodeURIComponent(c.slug);
    if (navigator.share) return navigator.share({ title: c.nom, url: url }).catch(function () {});
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(function () { if (window.showToast) showToast('Lien copié', 'fa-link', '#ffde00'); else alert('Lien copié'); })
      .catch(function () { prompt('Copie ce lien', url); });
  }
  function underPlayer() {
    var c = cur, lec = $('#lk10-direct .ld-lecteur'), bar = $('#lk10-direct .ld-barre');
    if (!c || !lec || lec.hidden || !bar) return;
    if (!bar.querySelector('.lkt-share')) { var b = el(bar, 'button', 'lkt-share', '🔗 Partager'); b.type = 'button'; b.onclick = function () { share(cur); }; }
    var box = $('#lkt-guide') || el(lec, 'div'); box.id = 'lkt-guide';
    if (box.dataset.slug !== c.slug) { box.dataset.slug = c.slug; box.innerHTML = ''; }
    api('/api/epg?n=' + encodeURIComponent(c.nom)).then(function (d) {
      if (cur !== c) return;
      var g = d.epg && d.epg[c.nom]; box.innerHTML = '';
      if (!g) return el(box, 'small', '', 'Pas de programme disponible pour cette chaîne.');
      el(box, 'em', '', 'En ce moment · ' + hm(g.now.start) + ' – ' + hm(g.now.stop));
      el(box, 'h3', '', g.now.title);
      var bar2 = el(box, 'progress'); bar2.max = g.now.stop - g.now.start; bar2.value = Date.now() - g.now.start;
      if (g.now.desc) el(box, 'p', '', g.now.desc);
      if (g.next) el(box, 'small', '', 'À suivre · ' + hm(g.next.start) + ' ' + g.next.title);
    }).catch(function () {});
  }
  setInterval(function () { if (!D.hidden) underPlayer(); }, 60000);
  /* lien partagé : ?chaine=… ouvre la TV sur cette chaîne une fois connecté */
  var wanted = new URLSearchParams(location.search).get('chaine');
  if (wanted) {
    var tries = 0, seek = setInterval(function () {
      var ok = false; try { ok = !!hasAccess; } catch (e) {}
      if (ok && window.lk10Direct) {
        var p = $('#lk10-direct'); if (!p || p.hidden) window.lk10Direct.open();
        var c = window.lk10Chaines && window.lk10Chaines().filter(function (x) { return x.slug === wanted; })[0];
        if (c) { clearInterval(seek); window.lk10Lire(c); }
      }
      if (++tries > 120) clearInterval(seek);
    }, 1000);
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
    var lec = $('#lk10-direct .ld-lecteur'), hex = $('#lkt-hex');
    if (hex) { var off = lec && !lec.hidden ? 'none' : ''; if (hex.style.display !== off) hex.style.display = off; }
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
          el(r, 'small', '', (x.minutes ? x.minutes + ' min' : 'moins d’1 min') + ' · ' + new Date(x.last).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }));
        });
      }).catch(function () { el(v, 'p', '', 'Indisponible (serveur à mettre à jour).'); });
    }
  }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style'] });
})();
