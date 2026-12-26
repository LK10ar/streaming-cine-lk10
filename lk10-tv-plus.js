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
  css.textContent = '#lkt-views{margin:16px 0;padding:14px;border:1px solid #333;border-radius:12px;color:#eee;max-height:340px;overflow:auto}' +
    '#lkt-views div{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #2a2a2e;font-size:13px}#lkt-views b{width:30%}#lkt-views span{flex:1}' +
    '@media (min-width:769px){' +
    '#lkt-hex{position:fixed;inset:0;pointer-events:none;z-index:5;opacity:.55;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'52\' height=\'90\'%3E%3Cpath fill=\'none\' stroke=\'%23ffde00\' d=\'M26 0 52 15V45L26 60 0 45V15ZM26 60V90\'/%3E%3C/svg%3E");' +
    '-webkit-mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent);mask:radial-gradient(230px at var(--x,-500px) var(--y,-500px),#000,transparent)}' +
    '#lk10-direct .ld-hero>:not(#lkt-pop){display:none!important}#lk10-direct .ld-une,#lk10-direct #ld-top,#lk10-direct #ld-catsel{display:none!important}' +
    '#lk10-direct .ld-hero{padding:90px 4% 10px!important;min-height:0!important;height:auto!important;display:block!important}' +
    '#lk10-direct .ld-panneau,#lk10-direct .ld-grille{padding-left:4%!important;padding-right:4%!important}' +
    '#lkt-pop h2{color:#fff;margin:0 0 14px;font-size:24px}#lkt-pop section{display:flex;gap:16px;overflow-x:auto;scroll-behavior:smooth;padding:6px 2px 14px;margin:0;scrollbar-width:none}' +
    '#lkt-pop button{flex:0 0 260px;height:160px;border:1px solid #333;border-radius:16px;background:linear-gradient(160deg,#2a2614,#141416);color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-weight:800;font-size:15px;transition:.2s}' +
    '#lkt-pop button:hover{border-color:#ffde00;transform:translateY(-4px)}#lkt-pop img{max-width:150px;height:70px;object-fit:contain}}';

  function play(c) {
    var q = $('#ld-q'); if (!q) return;
    q.value = c.name; q.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(function () {
      var card = $('#lk10-direct .ld-grille [data-slug="' + CSS.escape(c.slug) + '"]');
      if (card) card.click();
      q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true }));
    }, 450);
  }
  var popular = null;
  function carousel() {
    var hero = $('#lk10-direct .ld-hero');
    if (!hero || $('#lkt-pop') || window.innerWidth < 769) return;
    var list = popular && popular.length >= 4 ? popular : [].slice.call(D.querySelectorAll('#lk10-direct .ld-grille [data-slug]'), 0, 12).map(function (b) {
      var i = b.querySelector('img.ld-logo'), n = b.querySelector('.ld-txt > *');
      return { slug: b.dataset.slug, name: n ? n.textContent.trim() : b.dataset.slug, logo: i && i.src };
    });
    if (!list.length) return;
    var box = el(hero, 'div'); box.id = 'lkt-pop'; el(box, 'h2', '', 'En ce moment : chaînes populaires');
    var row = el(box, 'section');
    list.forEach(function (c) {
      var b = el(row, 'button'); b.type = 'button';
      if (c.logo) el(b, 'img').src = c.logo;
      el(b, 'span', '', c.name); b.onclick = function () { play(c); };
    });
    setInterval(function () {
      if (!row.matches(':hover') && row.offsetParent) row.scrollLeft = row.scrollLeft + row.clientWidth >= row.scrollWidth - 5 ? 0 : row.scrollLeft + 276;
    }, 3500);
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
