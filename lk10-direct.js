/* lk10-direct.js : « TV en direct » Fluxora (toutes les chaînes MongoDB, design à la une + rails + pagination).
   Ajouter AVANT lk10-nav.js : <script src="lk10-direct.js?v=6"></script> */
(function () {
  'use strict';
  var D = document;
  var DEFAULT_API = 'https://backend-cin-lk10.onrender.com';
  var FLUXORA_BASE = 'https://fluxora.sbs/embed/tv/';
  var FETCH_LIMIT = 120;      // plafond autorisé par server.js
  var PAGE_SIZE = 60;         // nb max de cartes affichées par page (fluide sur mobile/TV)
  var MAX_CACHE_PAGES = 20;   // jusqu'à 2 400 chaînes en cache local ; au-delà, pagination serveur

  var cache = null;           // toutes les chaînes une fois chargées
  var indexParSlug = {};      // slug -> numéro global (1..N)
  var listePage = [];         // chaînes affichées sur la page courante
  var totalGlobal = 0;        // total en base
  var totalFiltre = 0;        // total après recherche/filtre
  var pageNum = 1;
  var totalPages = 1;
  var filtre = '';            // '' = Toutes, sinon nom du groupe
  var filtreMeta = null;      // { field: 'categorie'|'langue', value: '...' } pour mode serveur
  var modeServeur = false;
  var cacheCharging = false;
  var cacheGen = 0;
  var reqSeq = 0;
  var searchTimer = 0;

  var page = null, courante = null, retour = null, enCours = false;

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

  function normaliser(s) {
    var t = String(s || '').toLowerCase();
    if (typeof t.normalize === 'function') {
      t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return t;
  }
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
  function groupeDe(c) {
    var cat = String((c && c.categorie) || '').trim();
    if (cat) return cat;
    var lang = String((c && c.langue) || '').trim();
    if (lang) return lang;
    return 'Autres';
  }
  function sousTitre(c) {
    return [c && c.langue, c && c.categorie].filter(Boolean).join(' · ') || 'TV en direct';
  }
  function padNum(n) {
    var w = totalGlobal >= 1000 ? 4 : (totalGlobal >= 100 ? 3 : 2);
    var s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }
  function indexerCache() {
    indexParSlug = {};
    if (!cache) return;
    for (var i = 0; i < cache.length; i++) {
      if (cache[i] && cache[i].slug) indexParSlug[cache[i].slug] = i + 1;
    }
  }
  function numeroDe(c, fallbackIdx) {
    if (c && c.slug && indexParSlug[c.slug]) return indexParSlug[c.slug];
    if (fallbackIdx >= 0) return (pageNum - 1) * PAGE_SIZE + fallbackIdx + 1;
    return 0;
  }
  function groupesUniques(arr) {
    var seen = {}, out = [];
    for (var i = 0; i < arr.length; i++) {
      var g = groupeDe(arr[i]);
      if (!seen[g]) { seen[g] = true; out.push(g); }
    }
    var idxAutres = out.indexOf('Autres');
    if (idxAutres > -1 && out.length > 1) {
      out.splice(idxAutres, 1);
      out.push('Autres');
    }
    return out;
  }
  function safeScrollIntoView(node) {
    if (!node || typeof node.scrollIntoView !== 'function') return;
    try { node.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    catch (e) { try { node.scrollIntoView(false); } catch (e2) {} }
  }

  var style = el('style', {},
    '#lk10-direct{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;background:#0d0d0f;color:#fff;overflow:auto;padding:20px 4vw 48px}' +
    '#lk10-direct[hidden],#lk10-direct [hidden]{display:none!important}' +
    '.ld-top,.ld-actions,.ld-admin,.ld-puces,.ld-pager{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}' +
    '.ld-top h2{margin:0 auto 0 0;font-size:1.7rem}' +
    '#lk10-direct button,#lk10-direct input,#lk10-direct a{font:inherit;border-radius:8px;border:2px solid transparent;background:#1c1c21;color:#fff;padding:10px 16px;text-decoration:none;cursor:pointer}' +
    '#lk10-direct button:disabled{opacity:.45;cursor:not-allowed}' +
    '#lk10-direct button:focus,#lk10-direct input:focus,#lk10-direct a:focus{outline:none;border-color:var(--primary,#ffde00)}' +
    '.ld-une{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(220px,1fr);gap:20px;margin-bottom:24px}' +
    '#ld-cadre{position:relative;width:100%;padding-top:56.25%;background:#000;border-radius:10px;overflow:hidden}' +
    '#ld-cadre iframe{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;border:0;background:#000}' +
    '.ld-play-wrap{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '#lk10-direct #ld-play{background:var(--primary,#ffde00);color:#000;font-weight:700;padding:16px 28px}' +
    '#lk10-direct #ld-play:focus{border-color:#fff}' +
    '.ld-fiche{align-self:center;min-width:0}' +
    '.ld-num{font-size:4.5rem;font-weight:900;line-height:1;color:var(--primary,#ffde00);font-variant-numeric:tabular-nums}' +
    '.ld-fiche h3{font-size:1.8rem;margin:8px 0 4px;word-wrap:break-word}' +
    '.ld-fiche p{margin:0 0 16px;color:#aaa}' +
    '#ld-info{font-size:.92rem;color:#aaa;margin:0 0 14px}' +
    '#lk10-direct .ld-puces button[aria-pressed="true"]{background:#fff;color:#000}' +
    '.ld-ligne h4{margin:0 0 10px;font-size:1.1rem}' +
    '.ld-rail{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 18px}' +
    '.ld-rail.ld-rail-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));overflow-x:visible}' +
    '#lk10-direct .ld-chaine{flex:0 0 210px;min-width:0;min-height:92px;display:flex;gap:12px;align-items:center;text-align:left;border-bottom-color:#333}' +
    '#lk10-direct .ld-rail-grid .ld-chaine{flex:none;width:100%}' +
    '.ld-badge{width:46px;flex-shrink:0;display:flex;align-items:center;justify-content:center}' +
    '.ld-chaine b{font-size:1.45rem;color:#777;font-variant-numeric:tabular-nums}' +
    '.ld-logo{width:44px;height:44px;object-fit:contain;border-radius:6px;background:#111;display:block}' +
    '.ld-chaine-txt{flex:1;min-width:0}' +
    '.ld-chaine strong,.ld-chaine small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.ld-chaine small{color:#aaa;margin-top:2px}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"]{border-bottom-color:var(--primary,#ffde00);background:#2a2a30}' +
    '#lk10-direct .ld-chaine:focus{border-color:var(--primary,#ffde00)}' +
    '.ld-pager{justify-content:center;margin-top:8px}' +
    '#ld-msg{font-size:.92rem;color:#ccc}' +
    '@media(max-width:800px){.ld-une{grid-template-columns:1fr}.ld-num{font-size:2.6rem}#lk10-direct .ld-chaine{flex-basis:175px}.ld-rail.ld-rail-grid{grid-template-columns:repeat(auto-fill,minmax(165px,1fr))}}' +
    '#lk10-direct-nav{display:none}#lk10-direct-nav.on{display:flex}' +
    '@media(max-width:992px){#lk10-direct-nav.on{display:block}}'
  );

  function setBusy(busy) {
    enCours = busy;
    var add = $('#ld-add'), del = $('#ld-del');
    if (add) add.disabled = busy;
    if (del) del.disabled = busy;
  }

  function fetchDirect(pageWanted, limitWanted, qWanted, chipWanted) {
    var qs = 'page=' + encodeURIComponent(pageWanted) + '&limit=' + encodeURIComponent(limitWanted);
    if (qWanted) qs += '&q=' + encodeURIComponent(qWanted);
    if (chipWanted && chipWanted.field && chipWanted.value) {
      qs += '&' + chipWanted.field + '=' + encodeURIComponent(chipWanted.value);
    }
    return fetch(api() + '/api/direct?' + qs, { cache: 'no-store' })
      .then(function (r) {
        return r.text().then(function (txt) {
          var d = {};
          try { d = JSON.parse(txt); } catch (e) {}
          if (!r.ok || !d.success) throw new Error(d.message || ('erreur ' + r.status));
          return d;
        });
      });
  }

  function construire() {
    page = el('div', { id: 'lk10-direct', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'TV en direct' });
    page.hidden = true;
    page.innerHTML =
      '<div class="ld-top"><h2>TV en direct</h2>' +
        '<input type="search" id="ld-q" placeholder="Chercher (nom, langue, catégorie)" aria-label="Chercher une chaîne">' +
        '<button type="button" id="ld-x">Fermer</button></div>' +
      '<div class="ld-une" hidden><div id="ld-cadre"></div>' +
        '<div class="ld-fiche"><div class="ld-num" id="ld-num"></div><h3 id="ld-titre"></h3><p id="ld-sous"></p>' +
          '<div class="ld-actions"><button type="button" id="ld-retry" hidden>Réessayer</button>' +
            '<a id="ld-ext" target="_blank" rel="noopener">Ouvrir dans un onglet</a>' +
            '<button type="button" id="ld-del" hidden>Retirer cette chaîne</button></div></div></div>' +
      '<div class="ld-puces" aria-label="Filtrer par catégorie ou langue" hidden></div>' +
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
      pageNum = 1;
      if (cache) {
        appliquerFiltre(true);
      } else {
        searchTimer = setTimeout(function () { chargerServeur(1, true); }, 300);
      }
    };
    $('#ld-prev').onclick = function () {
      if (pageNum <= 1) return;
      pageNum--;
      if (cache) appliquerFiltre(true);
      else chargerServeur(pageNum, true);
      page.scrollTop = 0;
    };
    $('#ld-next').onclick = function () {
      if (pageNum >= totalPages) return;
      pageNum++;
      if (cache) appliquerFiltre(true);
      else chargerServeur(pageNum, true);
      page.scrollTop = 0;
    };
    $('#ld-retry').onclick = function () { if (courante) lire(courante); };
    $('#ld-add').onclick = ajouterChaine;
    $('#ld-del').onclick = retirerChaine;
  }

  function fiche() {
    var c = courante || listePage[0] || null;
    $('.ld-une').hidden = !c;
    if (!c) return;
    var idxPage = -1;
    for (var i = 0; i < listePage.length; i++) {
      if (listePage[i].slug === c.slug) { idxPage = i; break; }
    }
    var num = numeroDe(c, idxPage);
    $('#ld-num').textContent = num > 0 ? padNum(num) : '--';
    $('#ld-titre').textContent = c.nom || c.slug;
    $('#ld-sous').textContent = (courante ? 'En direct · ' : 'À la une · ') + sousTitre(c);
    $('#ld-ext').href = urlLecteur(c.slug);
    $('#ld-retry').hidden = !courante;
    $('#ld-del').hidden = !admin() || !courante;
    if (!courante) {
      var existant = $('#ld-play');
      if (existant && existant.getAttribute('data-slug') === c.slug) return;
      var cadre = $('#ld-cadre');
      vider(cadre);
      var wrap = el('div', { class: 'ld-play-wrap' });
      var b = el('button', { type: 'button', id: 'ld-play', 'data-slug': c.slug }, 'Regarder en direct');
      b.onclick = function () {
        lire(c);
        majSelection();
        var retry = $('#ld-retry');
        if (retry) retry.focus();
      };
      wrap.appendChild(b);
      cadre.appendChild(wrap);
    }
  }

  function majSelection() {
    if (!page) return;
    var btns = page.querySelectorAll('.ld-chaine');
    for (var i = 0; i < btns.length; i++) {
      var slug = btns[i].getAttribute('data-slug');
      btns[i].setAttribute('aria-pressed', String(!!(courante && courante.slug === slug)));
    }
  }

  function afficherVue(sourceGroupes, estCache) {
    if (!page) return;
    var q = ($('#ld-q').value || '').trim();

    /* Puces de filtre */
    var groupesAll = groupesUniques(sourceGroupes);
    var afficherPuces = groupesAll.length > 1 || (groupesAll.length === 1 && groupesAll[0] !== 'Autres');
    var pucesWrap = $('.ld-puces');
    vider(pucesWrap);
    pucesWrap.hidden = !afficherPuces;
    if (afficherPuces) {
      var choix = [''].concat(groupesAll);
      if (filtre && choix.indexOf(filtre) === -1) choix.push(filtre);
      choix.forEach(function (g) {
        var b = el('button', { type: 'button', 'aria-pressed': String(g === filtre), 'data-filtre': g }, g || 'Toutes');
        b.onclick = function () {
          filtre = g;
          pageNum = 1;
          if (!estCache && g) {
            var champ = 'categorie';
            for (var i = 0; i < sourceGroupes.length; i++) {
              if (groupeDe(sourceGroupes[i]) === g) {
                champ = String(sourceGroupes[i].categorie || '').trim() ? 'categorie' : (String(sourceGroupes[i].langue || '').trim() ? 'langue' : '');
                break;
              }
            }
            filtreMeta = champ ? { field: champ, value: g } : null;
          } else {
            filtreMeta = null;
          }
          if (cache) appliquerFiltre(true);
          else chargerServeur(1, true);
          for (var j = 0; j < pucesWrap.children.length; j++) {
            if (pucesWrap.children[j].getAttribute('data-filtre') === g) {
              pucesWrap.children[j].focus();
              break;
            }
          }
        };
        pucesWrap.appendChild(b);
      });
    }

    /* Rails ou grille */
    var grille = $('.ld-grille');
    vider(grille);
    var groupesPage = groupesUniques(listePage);
    var enGrille = groupesPage.length <= 1 || !!filtre;

    groupesPage.forEach(function (g) {
      var items = [];
      for (var i = 0; i < listePage.length; i++) {
        if (groupeDe(listePage[i]) === g) items.push({ c: listePage[i], idx: i });
      }
      var ligne = el('section', { class: 'ld-ligne' });
      var titreLigne = (groupesPage.length === 1 && g === 'Autres')
        ? (q ? 'Résultats de recherche' : 'Toutes les chaînes')
        : g;
      ligne.appendChild(el('h4', {}, titreLigne));

      var rail = el('div', { class: enGrille ? 'ld-rail ld-rail-grid' : 'ld-rail' });
      items.forEach(function (entry) {
        var c = entry.c;
        var num = numeroDe(c, entry.idx);
        var b = el('button', {
          type: 'button',
          class: 'ld-chaine',
          'data-slug': c.slug,
          'aria-pressed': String(!!(courante && courante.slug === c.slug))
        });

        var badge = el('span', { class: 'ld-badge' });
        var numEl = el('b', {}, padNum(num));
        if (c.logo && /^https?:\/\//i.test(c.logo)) {
          var img = el('img', { class: 'ld-logo', src: c.logo, alt: '', loading: 'lazy' });
          img.onerror = function () {
            if (img.parentNode) img.parentNode.replaceChild(numEl, img);
          };
          badge.appendChild(img);
        } else {
          badge.appendChild(numEl);
        }

        var texte = el('span', { class: 'ld-chaine-txt' });
        texte.appendChild(el('strong', {}, c.nom || c.slug));
        texte.appendChild(el('small', {}, sousTitre(c)));
        b.appendChild(badge);
        b.appendChild(texte);
        b.onclick = function () {
          lire(c);
          majSelection();
          var retry = $('#ld-retry');
          if (retry) retry.focus();
        };
        rail.appendChild(b);
      });
      ligne.appendChild(rail);
      grille.appendChild(ligne);
    });

    /* Infos et pagination */
    var info = $('#ld-info');
    if (cacheCharging && !q && !filtre) {
      info.textContent = totalGlobal + ' chaînes en base — chargement complet…';
    } else {
      info.textContent = totalFiltre + ' chaîne' + (totalFiltre > 1 ? 's' : '') +
        (q || filtre ? ' trouvée(s)' : '') +
        (totalPages > 1 ? ' — Page ' + pageNum + ' / ' + totalPages : '');
    }

    var vide = $('#ld-vide');
    vide.textContent = (q || filtre)
      ? 'Aucune chaîne ne correspond. Essaie un autre nom.'
      : 'Aucune chaîne enregistrée dans MongoDB.';
    vide.hidden = listePage.length > 0;

    var pager = $('.ld-pager');
    pager.hidden = totalPages <= 1;
    $('#ld-prev').disabled = pageNum <= 1;
    $('#ld-next').disabled = pageNum >= totalPages;
    $('#ld-page-label').textContent = pageNum + ' / ' + totalPages;

    $('.ld-admin').hidden = !admin();
    fiche();
  }

  function appliquerFiltre(garderFocus) {
    if (!cache) return;
    var qNorm = normaliser(($('#ld-q').value || '').trim());
    var filtrees = [];
    for (var i = 0; i < cache.length; i++) {
      var c = cache[i];
      if (filtre && groupeDe(c) !== filtre) continue;
      if (qNorm) {
        var haystack = normaliser((c.nom || '') + ' ' + (c.slug || '') + ' ' + (c.langue || '') + ' ' + (c.categorie || ''));
        if (haystack.indexOf(qNorm) === -1) continue;
      }
      filtrees.push(c);
    }
    totalFiltre = filtrees.length;
    totalPages = Math.max(1, Math.ceil(totalFiltre / PAGE_SIZE));
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    var debut = (pageNum - 1) * PAGE_SIZE;
    listePage = filtrees.slice(debut, debut + PAGE_SIZE);
    afficherVue(cache, true);
    if (!garderFocus && page && !page.hidden) {
      var actif = D.activeElement;
      if (!actif || actif === D.body || actif === page || actif === $('#ld-x')) {
        var cible = $('#ld-play') || $('.ld-chaine') || $('#ld-x');
        if (cible) cible.focus();
      }
    }
  }

  function chargerServeur(p, garderFocus) {
    var cible = Math.max(1, p || 1);
    var q = ($('#ld-q').value || '').trim();
    var seq = ++reqSeq;
    var info = $('#ld-info');
    if (info) info.textContent = 'Chargement des chaînes…';

    fetchDirect(cible, PAGE_SIZE, q, filtreMeta)
      .then(function (d) {
        if (seq !== reqSeq) return;
        listePage = Array.isArray(d.channels) ? d.channels : [];
        totalFiltre = Number(d.total) || 0;
        if (!q && !filtreMeta) totalGlobal = totalFiltre;
        pageNum = Number(d.page) || 1;
        totalPages = Math.max(1, Number(d.totalPages) || 1);
        afficherVue(listePage, false);
        if (!garderFocus && page && !page.hidden) {
          var actif = D.activeElement;
          if (!actif || actif === D.body || actif === page || actif === $('#ld-x')) {
            var focusEl = $('#ld-play') || $('.ld-chaine') || $('#ld-x');
            if (focusEl) focusEl.focus();
          }
        }
      })
      .catch(function (e) {
        if (seq !== reqSeq) return;
        if (info) info.textContent = 'Erreur de chargement : ' + e.message;
      });
  }

  function chargerReste(nbPages, gen, premiers) {
    var tous = premiers.slice();
    var p = 2;
    function lotSuivant() {
      if (gen !== cacheGen) return;
      if (p > nbPages) {
        var vus = {}, uniques = [];
        for (var i = 0; i < tous.length; i++) {
          var ch = tous[i];
          if (ch && ch.slug && !vus[ch.slug]) {
            vus[ch.slug] = true;
            uniques.push(ch);
          }
        }
        cache = uniques;
        totalGlobal = uniques.length;
        indexerCache();
        cacheCharging = false;
        if (page && !page.hidden) appliquerFiltre(true);
        return;
      }
      var reqs = [];
      for (var k = 0; k < 2 && p <= nbPages; k++, p++) {
        reqs.push(fetchDirect(p, FETCH_LIMIT, '', null));
      }
      Promise.all(reqs)
        .then(function (reponses) {
          if (gen !== cacheGen) return;
          for (var r = 0; r < reponses.length; r++) {
            var list = (reponses[r] && Array.isArray(reponses[r].channels)) ? reponses[r].channels : [];
            for (var j = 0; j < list.length; j++) tous.push(list[j]);
          }
          if (page && !page.hidden && !($('#ld-q').value || '').trim() && !filtre) {
            var info = $('#ld-info');
            if (info) info.textContent = 'Chargement des chaînes… (' + Math.min(tous.length, totalGlobal) + ' / ' + totalGlobal + ')';
          }
          lotSuivant();
        })
        .catch(function () {
          if (gen !== cacheGen) return;
          cacheCharging = false;
          cache = null;
          modeServeur = true;
          if (page && !page.hidden) chargerServeur(pageNum, true);
        });
    }
    lotSuivant();
  }

  function chargerInitial() {
    if (cache) { appliquerFiltre(false); return; }
    if (cacheCharging) return;
    if (modeServeur) { chargerServeur(pageNum, false); return; }

    var gen = ++cacheGen;
    cacheCharging = true;
    var info = $('#ld-info');
    if (info) info.textContent = 'Chargement des chaînes…';

    fetchDirect(1, FETCH_LIMIT, '', null)
      .then(function (d) {
        if (gen !== cacheGen) return;
        var list = Array.isArray(d.channels) ? d.channels : [];
        var total = Number(d.total) || list.length;
        var nbPages = Math.max(1, Number(d.totalPages) || 1);
        totalGlobal = total;

        if (nbPages <= 1) {
          cache = list;
          indexerCache();
          cacheCharging = false;
          appliquerFiltre(false);
          return;
        }
        if (nbPages > MAX_CACHE_PAGES) {
          cacheCharging = false;
          modeServeur = true;
          chargerServeur(1, false);
          return;
        }

        /* Affiche immédiatement la page 1 pendant que le reste arrive */
        if (!($('#ld-q').value || '').trim() && !filtre) {
          listePage = list.slice(0, PAGE_SIZE);
          totalFiltre = total;
          pageNum = 1;
          totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
          afficherVue(list, false);
          var focusEl = $('#ld-play') || $('.ld-chaine') || $('#ld-x');
          if (focusEl && (D.activeElement === D.body || D.activeElement === page || D.activeElement === $('#ld-x'))) {
            focusEl.focus();
          }
        }
        chargerReste(nbPages, gen, list);
      })
      .catch(function (e) {
        if (gen !== cacheGen) return;
        cacheCharging = false;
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
      .then(function (d) {
        ['#ld-nom', '#ld-langue', '#ld-cat', '#ld-slug'].forEach(function (s) {
          var n = $(s); if (n) n.value = '';
        });
        var ch = d.channel || { nom: nom, slug: slug, langue: langue, categorie: categorie, logo: '' };
        $('#ld-msg').textContent = 'Chaîne enregistrée : ' + ch.nom;
        if (cache) {
          var maj = false;
          for (var i = 0; i < cache.length; i++) {
            if (cache[i].slug === ch.slug) { cache[i] = ch; maj = true; break; }
          }
          if (!maj) cache.push(ch);
          totalGlobal = cache.length;
          indexerCache();
          appliquerFiltre(true);
        } else {
          cacheGen++;
          cacheCharging = false;
          chargerServeur(pageNum, true);
        }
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
        if (cache) {
          cache = cache.filter(function (c) { return c.slug !== cible.slug; });
          totalGlobal = cache.length;
          indexerCache();
          appliquerFiltre(true);
        } else {
          cacheGen++;
          cacheCharging = false;
          chargerServeur(pageNum, true);
        }
      })
      .catch(function (e) {
        $('#ld-msg').textContent = 'Erreur suppression : ' + e.message;
      })
      .then(function () { setBusy(false); });
  }

  function lire(c) {
    courante = c;
    var cadre = $('#ld-cadre');
    vider(cadre);
    cadre.appendChild(el('iframe', {
      src: urlLecteur(c.slug),
      style: 'width:100%;height:100%;border:0',
      allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
      allowfullscreen: '',
      title: 'Lecteur TV Fluxora - ' + (c.nom || c.slug)
    }));
    fiche();
    page.scrollTop = 0;
  }

  function arreter() {
    courante = null;
    if (!page) return;
    vider($('#ld-cadre'));
  }

  function ouvrir() {
    if (!acces()) return;
    if (!page) construire();
    retour = D.activeElement;
    try { if (typeof closeMobileMenu === 'function') closeMobileMenu(); } catch (e) {}
    page.hidden = false;
    $('#ld-msg').textContent = '';
    $('.ld-admin').hidden = !admin();
    if (cache) {
      appliquerFiltre(false);
    } else {
      fiche();
      $('#ld-x').focus();
      chargerInitial();
    }
  }

  function fermer(depuisClavier) {
    if (!page || page.hidden) return;
    if (depuisClavier) window.__lk10DirectClosedAt = Date.now();
    arreter();
    page.hidden = true;
    if (retour && typeof retour.focus === 'function') retour.focus();
  }

  /* Télécommande : en phase de capture sur window (avant cine-plus.js), seulement quand la page est ouverte. */
  window.addEventListener('keydown', function (e) {
    if (!page || page.hidden) return;
    e.stopImmediatePropagation();
    var a = D.activeElement;
    var saisie = !!(a && a.tagName === 'INPUT');
    var k = e.keyCode || e.which;
    if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' ||
        k === 4 || k === 461 || k === 10009 || (k === 8 && !saisie)) {
      e.preventDefault();
      fermer(true);
      return;
    }
    if (!saisie && (k === 23 || k === 66)) {
      e.preventDefault();
      if (a && typeof a.click === 'function') a.click();
      return;
    }
    if (k < 37 || k > 40 || (saisie && (k === 37 || k === 39))) return;
    e.preventDefault();

    /* Navigation interne dans une grille multi-lignes (haut/bas par colonne) */
    if ((k === 38 || k === 40) && a && a.classList && a.classList.contains('ld-chaine')) {
      var parentRail = a.parentNode;
      if (parentRail && parentRail.classList && parentRail.classList.contains('ld-rail-grid')) {
        var gridItems = [];
        for (var gi = 0; gi < parentRail.children.length; gi++) {
          if (!parentRail.children[gi].disabled && parentRail.children[gi].getClientRects().length) {
            gridItems.push(parentRail.children[gi]);
          }
        }
        var cur = gridItems.indexOf(a);
        var cols = (getComputedStyle(parentRail).gridTemplateColumns || '').trim().split(/\s+/).filter(Boolean).length || 1;
        var next = cur + (k === 38 ? -cols : cols);
        if (next >= 0 && next < gridItems.length) {
          gridItems[next].focus();
          safeScrollIntoView(gridItems[next]);
          return;
        }
      }
    }

    /* Gauche/droite dans la rangée, haut/bas d'une zone à l'autre */
    var zoneEls = page.querySelectorAll('.ld-top,.ld-une,.ld-puces,.ld-rail,.ld-pager,.ld-admin');
    var zones = [];
    for (var zi = 0; zi < zoneEls.length; zi++) {
      var bruts = zoneEls[zi].querySelectorAll('input,button,a');
      var vis = [];
      for (var bi = 0; bi < bruts.length; bi++) {
        if (!bruts[bi].disabled && bruts[bi].getClientRects().length) vis.push(bruts[bi]);
      }
      if (vis.length) zones.push(vis);
    }
    if (!zones.length) return;

    var z = -1, i = 0;
    for (var f = 0; f < zones.length; f++) {
      var pos = zones[f].indexOf(a);
      if (pos !== -1) { z = f; i = pos; break; }
    }
    if (z < 0) z = 0;
    else if (k === 37 || k === 39) i += (k === 37 ? -1 : 1);
    else z += (k === 38 ? -1 : 1);

    var zone = zones[Math.max(0, Math.min(zones.length - 1, z))];
    var cible = zone[Math.max(0, Math.min(zone.length - 1, i))];
    cible.focus();
    safeScrollIntoView(cible);
  }, true);

  function installerMenu() {
    if (D.getElementById('lk10-direct-nav')) return;
    var ul = D.querySelector('#main-nav .nav-links');
    if (!ul) return;
    var li = el('li', { class: 'nav-item', id: 'lk10-direct-nav' });
    var a = el('a', { class: 'nav-link', href: '#' });
    a.innerHTML = '<i class="fas fa-satellite-dish"></i> TV EN DIRECT';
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
