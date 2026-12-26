/* lk10-direct.js : « TV en direct » Fluxora (paginé, stocké sur MongoDB).
   Ajouter AVANT lk10-nav.js : <script src="lk10-direct.js?v=4"></script> */
(function () {
  'use strict';
  var D = document;
  var DEFAULT_API = 'https://backend-cin-lk10.onrender.com';
  var FLUXORA_BASE = 'https://fluxora.sbs/embed/tv/';
  var LIMIT = 60;

  var chaines = [];
  var total = 0, pageNum = 1, totalPages = 1, reqSeq = 0;
  var page = null, courante = null, retour = null, enCours = false, searchTimer = 0;

  function api() {
    var base = DEFAULT_API;
    try { if (typeof API_URL !== 'undefined' && API_URL) base = String(API_URL); } catch (e) {}
    return base.replace(/\/+$/, '');
  }
  function getToken() {
    try { return localStorage.getItem('monBadgeCineLK10') || ''; } catch (e) { return ''; }
  }
  function admin() { try { return !!isAdminUnlocked; } catch (e) { return false; } }
  function acces() { try { return !!hasAccess; } catch (e) { return false; } }

  function el(tag, attrs, texte) {
    var n = D.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
      }
    }
    if (texte !== undefined && texte !== null) n.textContent = texte;
    return n;
  }
  function vider(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
  function $(s) { return page ? page.querySelector(s) : null; }

  function extraireSlug(v) {
    var s = String(v || '').trim();
    var m = s.match(/(?:fluxora\.sbs)?\/embed\/tv\/([^/?#\s"'<>]+)/i);
    if (m) {
      try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; }
    }
    s = s.trim();
    if (!/^[A-Za-z0-9._~+@:-]{1,160}$/.test(s) || s.indexOf('..') !== -1) return '';
    return s;
  }

  function urlLecteur(slug) {
    return FLUXORA_BASE + encodeURIComponent(slug);
  }

  var style = el('style', {},
    '#lk10-direct{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;background:#0d0d0f;color:#fff;overflow:auto;padding:24px 5vw}' +
    '#lk10-direct[hidden],#lk10-direct [hidden]{display:none!important}' +
    '.ld-top,.ld-actions,.ld-admin,.ld-pager{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}' +
    '.ld-top h2{margin:0 auto 0 0}' +
    '#ld-info{font-size:14px;color:#bbb;margin:0 0 12px}' +
    '#lk10-direct button,#lk10-direct input,#lk10-direct a{font:inherit;border-radius:8px;border:2px solid transparent;background:#1c1c21;color:#fff;padding:10px 16px;text-decoration:none;cursor:pointer}' +
    '#lk10-direct button:disabled{opacity:.45;cursor:not-allowed}' +
    '#lk10-direct button:focus,#lk10-direct input:focus,#lk10-direct a:focus{outline:none;border-color:var(--primary,#ffde00)}' +
    '.ld-lecteur{max-width:960px;margin:0 auto 20px}' +
    '#ld-cadre{position:relative;width:100%;padding-top:56.25%;background:#000;border-radius:8px;overflow:hidden}' +
    '#ld-cadre iframe{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;border:0;background:#000}' +
    '.ld-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px;margin-bottom:20px}' +
    '#lk10-direct .ld-chaine{min-height:84px;text-align:left;display:flex;align-items:center;gap:10px}' +
    '.ld-logo{width:40px;height:40px;object-fit:contain;border-radius:6px;background:#111;flex-shrink:0}' +
    '.ld-meta{min-width:0}' +
    '.ld-chaine strong,.ld-chaine small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.ld-chaine small{color:#bbb;margin-top:2px}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"]{background:var(--primary,#ffde00);color:#000}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"] small{color:#222}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"]:focus{border-color:#fff}' +
    '.ld-pager{justify-content:center;margin-top:4px}' +
    '#ld-msg{font-size:14px;color:#ccc}' +
    '#lk10-direct-nav{display:none}#lk10-direct-nav.on{display:block}'
  );

  function setBusy(busy) {
    enCours = busy;
    var add = $('#ld-add'), del = $('#ld-del');
    if (add) add.disabled = busy;
    if (del) del.disabled = busy;
  }

  function charger(p, garderFocus) {
    var cible = p || 1;
    var qEl = $('#ld-q');
    var q = qEl ? qEl.value.trim() : '';
    var seq = ++reqSeq;
    var info = $('#ld-info');
    if (info) info.textContent = 'Chargement des chaînes…';

    var url = api() + '/api/direct?page=' + encodeURIComponent(cible) +
      '&limit=' + encodeURIComponent(LIMIT) +
      (q ? '&q=' + encodeURIComponent(q) : '');

    fetch(url, { cache: 'no-store' })
      .then(function (r) {
        return r.text().then(function (txt) {
          var d = {};
          try { d = JSON.parse(txt); } catch (e) {}
          if (!r.ok || !d.success) throw new Error(d.message || ('erreur ' + r.status));
          return d;
        });
      })
      .then(function (d) {
        if (seq !== reqSeq) return;
        chaines = Array.isArray(d.channels) ? d.channels : [];
        total = Number(d.total) || 0;
        pageNum = Number(d.page) || 1;
        totalPages = Math.max(1, Number(d.totalPages) || 1);
        afficher();
        if (!garderFocus && page && !page.hidden) {
          var actif = D.activeElement;
          if (!actif || actif === D.body || actif === page || actif === $('#ld-x')) {
            var premiere = $('.ld-chaine');
            if (premiere) premiere.focus();
          }
        }
      })
      .catch(function (e) {
        if (seq !== reqSeq) return;
        if (info) info.textContent = 'Erreur de chargement : ' + e.message;
      });
  }

  function ajouterChaine() {
    if (enCours) return;
    var tok = getToken();
    if (!tok) { $('#ld-msg').textContent = 'Connecte-toi en admin.'; return; }

    var nom = $('#ld-nom').value.trim();
    var langue = $('#ld-langue').value.trim();
    var categorie = $('#ld-cat').value.trim();
    var slug = extraireSlug($('#ld-slug').value);
    if (!nom || !slug) {
      $('#ld-msg').textContent = 'Il faut un nom et un slug (ou lien https://fluxora.sbs/embed/tv/...).';
      return;
    }

    setBusy(true);
    $('#ld-msg').textContent = 'Enregistrement…';
    fetch(api() + '/api/admin/direct/add', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': /^Bearer\s+/i.test(tok) ? tok : ('Bearer ' + tok)
      },
      body: JSON.stringify({ nom: nom, slug: slug, langue: langue, categorie: categorie })
    })
      .then(function (r) {
        return r.text().then(function (txt) {
          var d = {};
          try { d = JSON.parse(txt); } catch (e) {}
          if (!r.ok || !d.success) throw new Error(d.message || ('refusé (' + r.status + ')'));
          return d;
        });
      })
      .then(function () {
        ['#ld-nom', '#ld-langue', '#ld-cat', '#ld-slug'].forEach(function (s) {
          var n = $(s); if (n) n.value = '';
        });
        $('#ld-msg').textContent = 'Chaîne enregistrée : ' + nom;
        charger(pageNum, true);
      })
      .catch(function (e) {
        $('#ld-msg').textContent = 'Non enregistré : ' + e.message;
      })
      .then(function () { setBusy(false); });
  }

  function retirerChaine() {
    if (!courante || enCours) return;
    var tok = getToken();
    if (!tok) { $('#ld-msg').textContent = 'Connecte-toi en admin.'; return; }
    if (!confirm('Retirer ' + courante.nom + ' ?')) return;

    var cible = courante;
    setBusy(true);
    $('#ld-msg').textContent = 'Suppression…';
    fetch(api() + '/api/admin/direct/' + encodeURIComponent(cible.slug), {
      method: 'DELETE',
      headers: { 'Authorization': /^Bearer\s+/i.test(tok) ? tok : ('Bearer ' + tok) }
    })
      .then(function (r) {
        return r.text().then(function (txt) {
          var d = {};
          try { d = JSON.parse(txt); } catch (e) {}
          if (!r.ok || !d.success) throw new Error(d.message || ('refusé (' + r.status + ')'));
          return d;
        });
      })
      .then(function () {
        arreter();
        $('#ld-msg').textContent = 'Chaîne retirée.';
        charger(pageNum, true);
      })
      .catch(function (e) {
        $('#ld-msg').textContent = 'Erreur suppression : ' + e.message;
      })
      .then(function () { setBusy(false); });
  }

  function construire() {
    page = el('div', { id: 'lk10-direct', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'TV en direct' });
    page.hidden = true;
    page.innerHTML =
      '<div class="ld-top"><h2>TV en direct</h2>' +
        '<input type="search" id="ld-q" placeholder="Chercher (nom, langue, catégorie, slug)" aria-label="Chercher une chaîne">' +
        '<button type="button" id="ld-x">Fermer</button></div>' +
      '<div class="ld-lecteur" hidden><div id="ld-cadre"></div>' +
        '<div class="ld-actions"><button type="button" id="ld-retry">Réessayer</button>' +
          '<a id="ld-ext" target="_blank" rel="noopener">Ouvrir dans un onglet</a>' +
          '<button type="button" id="ld-del" hidden>Retirer cette chaîne</button></div></div>' +
      '<p id="ld-info"></p>' +
      '<div class="ld-grille"></div>' +
      '<p id="ld-vide" hidden>Aucune chaîne ne correspond. Essaie un autre nom.</p>' +
      '<div class="ld-pager" hidden>' +
        '<button type="button" id="ld-prev">Précédent</button>' +
        '<span id="ld-page-label"></span>' +
        '<button type="button" id="ld-next">Suivant</button></div>' +
      '<div class="ld-admin" hidden>' +
        '<input id="ld-nom" placeholder="Nom" maxlength="80" aria-label="Nom">' +
        '<input id="ld-langue" placeholder="Langue" maxlength="40" aria-label="Langue">' +
        '<input id="ld-cat" placeholder="Catégorie" maxlength="40" aria-label="Catégorie">' +
        '<input id="ld-slug" placeholder="Slug ou lien Fluxora" maxlength="200" aria-label="Slug Fluxora">' +
        '<button type="button" id="ld-add">Ajouter</button><span id="ld-msg" role="status"></span></div>';
    D.body.appendChild(page);

    $('#ld-x').onclick = function () { fermer(false); };
    $('#ld-q').oninput = function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { charger(1, true); }, 300);
    };
    $('#ld-prev').onclick = function () {
      if (pageNum > 1) { charger(pageNum - 1, true); page.scrollTop = 0; }
    };
    $('#ld-next').onclick = function () {
      if (pageNum < totalPages) { charger(pageNum + 1, true); page.scrollTop = 0; }
    };
    $('#ld-retry').onclick = function () { if (courante) lire(courante); };
    $('#ld-add').onclick = ajouterChaine;
    $('#ld-del').onclick = retirerChaine;
  }

  function afficher() {
    if (!page) return;
    var grille = $('.ld-grille');
    vider(grille);

    chaines.forEach(function (c) {
      var actif = !!(courante && courante.slug === c.slug);
      var b = el('button', { type: 'button', class: 'ld-chaine', 'aria-pressed': String(actif) });
      if (c.logo && /^https?:\/\//i.test(c.logo)) {
        var img = el('img', { class: 'ld-logo', src: c.logo, alt: '', loading: 'lazy' });
        img.onerror = function () { img.style.display = 'none'; };
        b.appendChild(img);
      }
      var meta = el('div', { class: 'ld-meta' });
      meta.appendChild(el('strong', {}, c.nom || c.slug));
      var sous = [c.langue, c.categorie].filter(Boolean).join(' · ');
      if (sous) meta.appendChild(el('small', {}, sous));
      b.appendChild(meta);
      b.onclick = function () {
        lire(c);
        afficher();
        var retry = $('#ld-retry');
        if (retry) retry.focus();
      };
      grille.appendChild(b);
    });

    var q = ($('#ld-q').value || '').trim();
    var info = $('#ld-info');
    info.textContent = total + ' chaîne' + (total > 1 ? 's' : '') + (q ? ' trouvée(s)' : '') +
      (totalPages > 1 ? ' — Page ' + pageNum + ' / ' + totalPages : '');

    var vide = $('#ld-vide');
    vide.textContent = q ? 'Aucune chaîne ne correspond. Essaie un autre nom.' : 'Aucune chaîne enregistrée dans MongoDB.';
    vide.hidden = chaines.length > 0;

    var pager = $('.ld-pager');
    pager.hidden = totalPages <= 1;
    $('#ld-prev').disabled = pageNum <= 1;
    $('#ld-next').disabled = pageNum >= totalPages;
    $('#ld-page-label').textContent = pageNum + ' / ' + totalPages;

    $('.ld-admin').hidden = !admin();
    $('#ld-del').hidden = !admin();
  }

  function lire(c) {
    courante = c;
    var url = urlLecteur(c.slug);
    var cadre = $('#ld-cadre');
    vider(cadre);
    cadre.appendChild(el('iframe', {
      src: url,
      style: 'width:100%;aspect-ratio:16/9;border:0',
      allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
      allowfullscreen: '',
      title: 'Lecteur TV Fluxora - ' + (c.nom || c.slug)
    }));
    $('#ld-ext').href = url;
    $('.ld-lecteur').hidden = false;
    page.scrollTop = 0;
  }

  function arreter() {
    courante = null;
    if (!page) return;
    vider($('#ld-cadre'));
    $('.ld-lecteur').hidden = true;
  }

  function ouvrir() {
    if (!acces()) return;
    if (!page) construire();
    retour = D.activeElement;
    try { if (typeof closeMobileMenu === 'function') closeMobileMenu(); } catch (e) {}
    page.hidden = false;
    $('#ld-msg').textContent = '';
    afficher();
    $('#ld-x').focus();
    charger(pageNum, false);
  }

  function fermer(depuisClavier) {
    if (!page || page.hidden) return;
    if (depuisClavier) window.__lk10DirectClosedAt = Date.now();
    arreter();
    page.hidden = true;
    if (retour && typeof retour.focus === 'function') retour.focus();
  }

  window.addEventListener('keydown', function (e) {
    if (!page || page.hidden) return;
    e.stopImmediatePropagation();
    var a = D.activeElement;
    var saisie = !!(a && a.tagName === 'INPUT');
    var code = e.keyCode || e.which;
    if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' ||
        code === 4 || code === 461 || code === 10009 || (code === 8 && !saisie)) {
      e.preventDefault();
      fermer(true);
      return;
    }
    if (!saisie && (code === 23 || code === 66)) {
      e.preventDefault();
      if (a && typeof a.click === 'function') a.click();
      return;
    }
    var pas = ({ 37: -1, 38: -1, 39: 1, 40: 1 })[code];
    if (!pas || (saisie && (code === 37 || code === 39))) return;
    e.preventDefault();
    if ((code === 38 || code === 40) && a && a.classList && a.classList.contains('ld-chaine')) {
      var cols = (getComputedStyle($('.ld-grille')).gridTemplateColumns || '').trim().split(/\s+/).filter(Boolean).length;
      pas *= cols > 0 ? cols : 1;
    }
    var bruts = page.querySelectorAll('input,button,a');
    var els = [];
    for (var i = 0; i < bruts.length; i++) {
      if (!bruts[i].disabled && bruts[i].getClientRects().length) els.push(bruts[i]);
    }
    if (!els.length) return;
    var cible = Math.max(0, Math.min(els.length - 1, els.indexOf(a) + pas));
    els[cible].focus();
  }, true);

  function installerMenu() {
    if (D.getElementById('lk10-direct-nav')) return;
    var ul = D.querySelector('#main-nav .nav-links');
    if (!ul) return;
    var li = el('li', { class: 'nav-item', id: 'lk10-direct-nav' });
    var a = el('a', { class: 'nav-link', href: '#' }, 'TV en direct');
    a.onclick = function (e) { e.preventDefault(); ouvrir(); };
    li.appendChild(a);
    ul.appendChild(li);
    var maj = function () {
      var ok = acces();
      li.classList.toggle('on', ok);
      if (!ok && page && !page.hidden) fermer(false);
    };
    maj();
    setInterval(maj, 2000);
  }

  D.head.appendChild(style);
  if (D.querySelector('#main-nav .nav-links')) installerMenu();
  else D.addEventListener('DOMContentLoaded', installerMenu);

  window.lk10Direct = { open: ouvrir, close: function () { fermer(false); } };
})();
