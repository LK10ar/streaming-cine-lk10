/* lk10-direct.js : « TV en direct » Fluxora (toutes les chaînes MongoDB, design à la une + rails + pagination).
   Ajouter AVANT lk10-nav.js : <script src="lk10-direct.js?v=13"></script> */
(function () {
  'use strict';
  var D = document;
  var DEFAULT_API = 'https://backend-cin-lk10-37dc.onrender.com';
  var FLUXORA_BASE = 'https://fluxora.sbs/embed/tv/';
  var FETCH_LIMIT = 120;      // plafond autorisé par server.js
  var PAGE_SIZE = 30;         // cartes par rangée (et par « Afficher plus »)
  var PUB_LIEN = 'https://www.effectivecpmnetwork.com/exh1ik3em3?key=a02d5dd03c41c4a47edc9531a22b8fb6';
  var PUB_SECONDES = 5;
  var lang = 'fr', pays = '', limiteGrille = 30, lecture = 0, minuteriePub = 0;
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
  function vip() { try { return !!isVipUser; } catch (e) { return false; } }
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
  var NOMS = { generaliste:'Généraliste', series:'Séries', seriesfilms:'Séries-Films', cinema:'Cinéma', societal:'Sociétal', regional:'Régional', economie:'Économie' };
  var vusCat = {};
  /* ordinateur : catégories rangées d'après le nom de la chaîne, grandes chaînes d'abord */
  var PC = window.matchMedia('(min-width:769px)').matches;
  var ORDRE = ['Généralistes','Info','Sport','Cinéma & séries','Jeunesse','Découverte','Musique','Autres'];
  var REGLES = [
    ['Sport', /sport|foot|rmc ?sport|bein|eurosport|equipe|golf|rugby|tennis|motor|auto moto|fight|combat/],
    ['Info', /news|info|bfm|lci|monde 24|france ?24|cnn|bbc world|i24|parlementaire|meteo/],
    ['Jeunesse', /gulli|disney|nick|cartoon|boomerang|boing|tiji|piwi|kids|junior|mangas|baby|teletoon|canal j/],
    ['Musique', /mtv|m6 music|trace|mezzo|music|nrj hits|mcm|melody|clubbing|stingray/],
    ['Cinéma & séries', /cine|ocs|paramount|serie|action|polar|warner|sy ?fy|tcm|tmc film|movie|film|13eme|comedie/],
    ['Découverte', /discovery|national geo|nat geo|histoire|science|planete|ushuaia|voyage|animaux|nature|chasse|peche|cuisine|arte/],
    ['Généralistes', /tf1|france [2-5o]\b|^m6\b|canal ?\+|w9|tmc|tfx|nrj ?12|c ?8|cstar|6ter|rtl|tv5|cherie/]
  ];
  var PRIO = ['tf1','france 2','france 3','canal+','france 5','m6','arte','c8','w9','tmc','bfm tv','c news','cnews','lci','france info','bein sports 1','bein sports 2','bein sports 3','canal+ sport','canal+ foot','rmc sport 1','eurosport 1'];
  function nomSimple(c) { return normaliser((c && (c.nom || c.slug)) || '').replace(/\b(fhd|uhd|hd|sd|4k|hevc)\b/g, '').replace(/\s+/g, ' ').trim(); }
  function rang(c) { var i = PRIO.indexOf(nomSimple(c)); return i < 0 ? 999 : i; }
  function groupeDe(c) {
    if (PC) {
      var n = nomSimple(c) , cat = normaliser((c && c.categorie) || '');
      for (var i = 0; i < REGLES.length; i++) if (REGLES[i][1].test(n)) return REGLES[i][0];
      for (var j = 0; j < REGLES.length; j++) if (cat !== 'iptv' && REGLES[j][1].test(cat)) return REGLES[j][0];
      return /generaliste/.test(cat) ? 'Généralistes' : 'Autres';
    }
    var brut = groupeBrut(c), cle = normaliser(brut).replace(/[^a-z0-9]/g, '');
    if (!cle || cle.indexOf('sanscategorie') !== -1) return 'Autres';
    return NOMS[cle] || vusCat[cle] || (vusCat[cle] = brut);
  }
  function groupeBrut(c) {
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
    if (PC) out.sort(function (a, b) { return ORDRE.indexOf(a) - ORDRE.indexOf(b); });
    return out;
  }
  window.lk10Chaines = function () { return cache || []; };
  window.lk10Lire = function (c) { lire(c); };
  function safeScrollIntoView(node) {
    if (!node || typeof node.scrollIntoView !== 'function') return;
    try { node.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    catch (e) { try { node.scrollIntoView(false); } catch (e2) {} }
  }

  var T = {
    fr: { cats:'Toutes les catégories', horsligne:'Favoris gardés sur cet appareil seulement : le compte est injoignable.', fav:'Mes favoris', ajouter:'Ajouter aux favoris', retirer:'Retirer des favoris', now:'En ce moment', live:'En direct', next:'Ensuite', watch:'Regarder en direct', all:'Voir toutes les chaînes', ch:'chaînes', top:'À la une', q:'Chercher une chaîne', pays:'Tous les pays', tout:'Toutes', voir:'Voir tout', moins:'Réduire', close:'Fermer', plus:'Afficher plus', none:'Aucune chaîne ne correspond. Essaie un autre nom.', load:'Chargement des chaînes…', login:'Connexion', compte:'Mon compte', pub:'Publicité', wait:'Lancement dans', go:'Lancer la chaîne', tab:'Ouvrir dans un onglet', del:'Retirer cette chaîne' },
    en: { cats:'All categories', horsligne:'Favourites saved on this device only: your account is unreachable.', fav:'My favourites', ajouter:'Add to favourites', retirer:'Remove from favourites', now:'On now', live:'Live', next:'Up next', watch:'Watch live', all:'See all channels', ch:'channels', top:'Featured', q:'Search channels', pays:'All countries', tout:'All', voir:'See all', moins:'Show less', close:'Close', plus:'Show more', none:'No matching channel. Try another name.', load:'Loading channels…', login:'Sign in', compte:'My account', pub:'Advert', wait:'Starting in', go:'Play channel', tab:'Open in a new tab', del:'Remove this channel' }
  };
  try { if (localStorage.getItem('lk10Lang') === 'en') lang = 'en'; } catch (e) {}
  function t(k) { return T[lang][k]; }
  function paysDe(c) { return String(c.pays || c.langue || '').trim(); }

  var P = '#lk10-direct ';
  var style = el('style', {},
    '#lk10-direct{position:fixed;inset:0;z-index:1050;background:var(--dark,#151515);color:#fff;overflow:auto;padding:0 40px 60px}' +
    '#lk10-direct[hidden],#lk10-direct [hidden]{display:none!important}' +
    P+'*{box-sizing:border-box}' +
    P+'button:where(:not(.btn-play-hero):not(.btn-info-hero)),'+P+'input,'+P+'select,'+P+'a{font:inherit;color:#fff;background:#1b1b21;border:2px solid transparent;border-radius:6px;padding:9px 16px;cursor:pointer;text-decoration:none}' +
    P+'button:focus-visible,'+P+'input:focus,'+P+'select:focus,'+P+'a:focus-visible{outline:none;border-color:#fff}' +
    P+'button:disabled{opacity:.4}' +
    P+'.rouge,'+P+'[aria-pressed="true"]{background:var(--primary,#ffde00);color:#000}' +
    P+'.verre{background:rgba(255,255,255,.1);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}' +
    '.ld-hero{position:relative;min-height:480px;border-radius:22px;padding:40px;display:flex;align-items:flex-end;justify-content:space-between;gap:30px;background:#151515 center/cover}' +
    P+'.ld-hero{margin:0 -40px;border-radius:0;min-height:70vh;padding:100px 40px 40px}' +
    P+'.btn-play-hero,'+P+'.btn-info-hero{cursor:pointer;margin:0}' +
    P+'.ld-chaine{border:1px solid #252525;border-radius:6px;background:#1a1a1a;transition:.3s}' +
    P+'.ld-chaine:hover,'+P+'.ld-chaine:focus-visible{border-color:var(--primary,#ffde00);transform:translateY(-4px);box-shadow:0 10px 25px rgba(0,0,0,.8)}' +
    P+'.ld-panneau{background:transparent;padding:0}' +
    'html.lk10-tvscroll header{background:#1b1b1b!important}' +
    '@media(max-width:700px){'+P+'{padding:0 12px 40px}'+P+'.ld-hero{margin:0 -12px;padding:80px 14px 20px}}' +
    '.ld-texte{max-width:620px;min-width:0}.ld-texte h2{font-size:clamp(2.2rem,6vw,4.6rem);line-height:1.02;margin:8px 0 12px;overflow-wrap:anywhere}' +
    '.ld-texte p{color:#ddd;margin:0 0 12px}.ld-pastille{display:inline-block;background:var(--primary,#ffde00);color:#000;border-radius:6px;padding:5px 12px;font-weight:700;font-size:.85rem;margin-right:10px}' +
    '.ld-barreprog{height:5px;max-width:420px;background:#ffffff33;border-radius:9px;margin-bottom:10px}.ld-barreprog i{display:block;height:100%;background:var(--primary,#ffde00);color:#000;border-radius:9px}' +
    '.ld-boutons{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 12px}' +
    '.ld-carte-verre{width:220px;flex-shrink:0;border-radius:20px;padding:24px;text-align:center}' +
    '.ld-logo{width:100%;height:80px;object-fit:contain;display:block}.ld-init{display:block;font-size:1.8rem;font-weight:900;line-height:80px;text-align:center}' +
    '.ld-texte .ld-pastille,.ld-carte-verre .ld-pastille{color:#000}' +
    '.ld-titre-section{margin:28px 0 12px;font-size:1.2rem}' +
    '.ld-une{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}' +
    P+'.ld-tuile{display:flex;align-items:center;gap:10px;text-align:left;border-radius:14px;padding:10px;min-width:0}' +
    '.ld-tuile .ld-badge{width:46px;flex-shrink:0}.ld-tuile .ld-logo{height:40px}.ld-tuile .ld-init{font-size:1rem;line-height:40px}' +
    '.ld-txt{min-width:0;flex:1}.ld-txt strong,.ld-txt small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ld-txt small{color:#aaa}' +
    '.ld-panneau{background:#141419;border-radius:20px;padding:18px;margin-top:24px}' +
    '.ld-recherche,.ld-cats,.ld-tete,.ld-barre,.ld-admin,.ld-actions{display:flex;gap:10px;align-items:center}' +
    P+'#ld-q{flex:1;min-width:0;padding:14px 20px}' +
    '.ld-cats{margin-top:14px}#ld-puces{display:flex;gap:8px;overflow-x:auto;flex:1}#ld-puces button{flex-shrink:0}' +
    '.ld-lecteur{margin-top:20px;border-radius:18px;overflow:hidden;background:#141419}' +
    '#ld-cadre{position:relative;padding-top:56.25%;background:#000}#ld-cadre iframe{position:absolute;inset:0;width:100%;height:100%;border:0}' +
    '.ld-pub{position:absolute;inset:0;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center}' +
    '.ld-barre{flex-wrap:wrap;padding:12px}.ld-barre .ld-badge{width:60px}.ld-barre .ld-logo{height:40px}.ld-barre .ld-init{font-size:1rem;line-height:40px}' +
    '.ld-tete{margin:30px 0 10px;flex-wrap:wrap}.ld-tete h3{margin:0}.ld-tete span{color:#999;margin-right:auto}' +
    '.ld-rail{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 14px;scroll-behavior:smooth}' +
    P+'.ld-chaine{flex:0 0 230px;min-width:0;padding:0;border-radius:16px;overflow:hidden;text-align:left;background:#15151a}' +
    P+'.ld-chaine[aria-pressed="true"]{border-color:var(--primary,#ffde00);background:#15151a}' +
    '.ld-chaine .ld-badge{display:block;padding:18px;background:radial-gradient(ellipse at top,rgba(255,222,0,.35),transparent 70%)}' +
    '.ld-chaine .ld-logo,.ld-chaine .ld-init{background:#08080a;border-radius:12px;padding:10px;height:100px}.ld-chaine .ld-init{line-height:80px}' +
    '.ld-chaine .ld-txt{display:block;background:#23232b;padding:10px 14px}' +
    P+'.ld-rail-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}' +
    '.ld-plus{text-align:center}.ld-admin{flex-wrap:wrap;margin-top:30px}' +
    '@media(max-width:1100px){.ld-une{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
    '@media(max-width:700px){.ld-hero{padding:20px;min-height:420px}.ld-carte-verre{display:none}.ld-une{grid-template-columns:repeat(2,minmax(0,1fr))}.ld-recherche{flex-wrap:wrap}'+P+'#ld-q{flex-basis:100%}'+P+'.ld-chaine{flex-basis:190px}}' +
    P+'.ld-chaine{position:relative}.ld-etoile{position:absolute;top:8px;right:8px;width:34px;height:34px;line-height:34px;text-align:center;border-radius:50%;background:#000a;font-size:20px}.ld-etoile.on{color:var(--primary,#ffde00)}' +
    '.ld-minibar{display:none}' +
    P+'#ld-flot.ld-mini{position:fixed;right:16px;bottom:16px;width:min(380px,70vw);z-index:20;border:2px solid var(--primary,#ffde00);border-radius:8px;overflow:hidden;background:#000;box-shadow:0 12px 30px #000c}' +
    P+'#ld-flot.ld-mini .ld-minibar{display:flex;justify-content:flex-end;gap:6px;padding:4px;background:#1b1b1b}' +
    P+'#ld-flot.ld-mini .ld-minibar button{padding:4px 12px}' +
    '#lk10-direct-nav{display:none}#lk10-direct-nav.on{display:flex}@media(max-width:992px){#lk10-direct-nav.on{display:block}}'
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
    page = el('div', { id:'lk10-direct', role:'dialog', 'aria-modal':'true', 'aria-label':'TV en direct' });
    page.hidden = true;
    page.innerHTML =
      '<div class="ld-hero"></div><h3 class="row-title ld-titre-section" id="ld-top"></h3><div class="ld-une"></div>' +
      '<div class="ld-panneau"><div class="ld-recherche"><input type="search" id="ld-q"><select id="ld-catsel" aria-label="Catégorie"></select><select id="ld-pays" aria-label="Pays"></select><button type="button" data-lang="fr">FR</button><button type="button" data-lang="en">EN</button><button type="button" id="ld-x" aria-label="Fermer la TV">✕</button></div>' +
      '</div><p id="ld-fav-msg" role="status"></p>' +
      '<div class="ld-lecteur" hidden><div id="ld-flot"><div id="ld-cadre"></div><div class="ld-minibar"><button type="button" id="ld-grand">⤢</button><button type="button" id="ld-stop">✕</button></div></div><div class="ld-barre"></div></div>' +
      '<p id="ld-info" role="status"></p><div class="ld-grille"></div>' +
      '<div class="ld-admin" hidden><input id="ld-nom" placeholder="Nom" maxlength="80"><input id="ld-langue" placeholder="Langue" maxlength="40">' +
        '<input id="ld-cat" placeholder="Catégorie" maxlength="40"><input id="ld-slug" placeholder="Slug ou lien Fluxora" maxlength="200">' +
        '<button type="button" id="ld-add">Ajouter</button><span id="ld-msg" role="status"></span></div>';
    D.body.appendChild(page);

    Array.prototype.forEach.call(page.querySelectorAll('[data-lang]'), function (b) {
      b.onclick = function () {
        lang = b.getAttribute('data-lang');
        try { localStorage.setItem('lk10Lang', lang); } catch (e) {}
        appliquerFiltre();
      };
    });
    $('#ld-x').onclick = function () { fermer(false); };
    $('#ld-grand').onclick = function () { $('.ld-lecteur').scrollIntoView({ block:'center' }); };
    $('#ld-stop').onclick = function () { arreter(); rangees(); };
    $('#ld-q').oninput = function () { limiteGrille = PAGE_SIZE; appliquerFiltre(); };
    $('#ld-pays').onchange = function () { pays = this.value; limiteGrille = PAGE_SIZE; appliquerFiltre(); };
    $('#ld-catsel').onchange = function () { filtre = this.value; limiteGrille = PAGE_SIZE; appliquerFiltre(); };
    $('#ld-add').onclick = ajouterChaine;
  }

  /* Favoris : un par compte (enregistrés sur cet appareil) */
  function cleFav() {
    var nom = '';
    try { nom = (currentUser && currentUser.username) || ''; } catch (e) {}
    return 'lk10Fav:' + nom;
  }
  function favoris() {
    try { var f = JSON.parse(localStorage.getItem(cleFav())); return Array.isArray(f) ? f : []; } catch (e) { return []; }
  }
  function apiFav(options) {
    options = options || {};
    options.headers = { 'Content-Type':'application/json', authorization:localStorage.getItem('monBadgeCineLK10') || '' };
    return fetch(API_URL + '/api/direct/favoris', options).then(function (r) { return r.json(); })
      .then(function (d) { if (!d.success) throw new Error(d.message); return d; });
  }
  function alerteFav() { $('#ld-fav-msg').textContent = t('horsligne'); }
  function envoyerFav(f) {
    apiFav({ method:'POST', body:JSON.stringify({ slugs:f }) }).then(function () { $('#ld-fav-msg').textContent = ''; }).catch(alerteFav);
  }
  /* Le compte fait foi ; au premier passage, on y envoie les favoris déjà présents sur l'appareil */
  function synchroFav() {
    var cle = cleFav();
    apiFav().then(function (d) {
      $('#ld-fav-msg').textContent = '';
      if (cle !== cleFav()) return;
      if (!d.existe) { if (favoris().length) envoyerFav(favoris()); return; }
      try { localStorage.setItem(cle, JSON.stringify(d.slugs)); } catch (e) {}
      if (cache) rangees();
    }).catch(alerteFav);
  }
  function estFav(c) { return favoris().indexOf(c.slug) !== -1; }
  function basculerFav(c) {
    var f = favoris(), i = f.indexOf(c.slug);
    if (i === -1) f.unshift(c.slug); else f.splice(i, 1);
    try { localStorage.setItem(cleFav(), JSON.stringify(f)); } catch (e) {}
    envoyerFav(f);
    rangees();
    var b = $('#ld-fav');
    if (b && courante && courante.slug === c.slug) b.textContent = estFav(c) ? '★ ' + t('retirer') : '☆ ' + t('ajouter');
  }

  /* Mini-lecteur quand on descend sous le grand lecteur */
  function miniLecteur() {
    var zone = $('.ld-lecteur'), flot = $('#ld-flot');
    if (!zone || !flot) return;
    var mini = !!courante && zone.getBoundingClientRect().top + zone.offsetHeight / 2 < 70;
    if (mini === flot.classList.contains('ld-mini')) return;
    zone.style.minHeight = mini ? zone.offsetHeight + 'px' : '';
    flot.classList.toggle('ld-mini', mini);
  }

  function logo(c) {
    var box = el('span', { class:'ld-badge' });
    var nom = String(c.nom || c.slug), g = normaliser(groupeDe(c));
    var icone = /sport/.test(g) ? '⚽' : /info/.test(g) ? '📰' : /musi/.test(g) ? '🎵' : /jeunes/.test(g) ? '🧸' : /cine|film|serie/.test(g) ? '🎬' : /docu|nature|science|voyage/.test(g) ? '🌍' : /jeu/.test(g) ? '🎮' : '📺';
    var init = el('span', { class:'ld-init' });
    init.appendChild(el('span', { class:'ld-court' }, nom.slice(0, 3).toUpperCase()));
    var long = el('span', { class:'ld-long' });
    long.appendChild(el('b', {}, icone));
    long.appendChild(el('span', {}, nom));
    init.appendChild(long);
    if (c.logo && /^https?:\/\//i.test(c.logo)) {
      var img = el('img', { class:'ld-logo', src:c.logo, alt:'', loading:'lazy' });
      img.onerror = function () { box.replaceChild(init, img); };
      box.appendChild(img);
    } else box.appendChild(init);
    return box;
  }
  function textes(c, sous) {
    var s = el('span', { class:'ld-txt' });
    s.appendChild(el('strong', {}, c.nom || c.slug));
    s.appendChild(el('small', {}, sous));
    return s;
  }
  function carte(c, classe, sous) {
    var b = el('button', { type:'button', class:classe, 'data-slug':c.slug });
    if (classe === 'ld-chaine') b.setAttribute('aria-pressed', String(!!(courante && courante.slug === c.slug)));
    b.appendChild(logo(c));
    b.appendChild(textes(c, sous));
    if (classe === 'ld-chaine') {
      var etoile = el('span', { class:'ld-etoile' + (estFav(c) ? ' on' : ''), title:t(estFav(c) ? 'retirer' : 'ajouter') }, estFav(c) ? '★' : '☆');
      etoile.onclick = function (e) { e.stopPropagation(); basculerFav(c); };
      b.appendChild(etoile);
    }
    b.onclick = function () { lire(c); };
    return b;
  }
  function bouton(texte, classe, action) {
    var b = el('button', { type:'button', class:classe }, texte);
    b.onclick = action;
    return b;
  }
  function heure(d) { return new Date(d).toLocaleTimeString(lang, { hour:'2-digit', minute:'2-digit' }); }

  /* Guide TV facultatif : c.programme = {titre, description, debut, fin, image}, c.suivant = {titre, debut} */
  function banniere() {
    var h = $('.ld-hero');
    vider(h);
    var c = cache.filter(function (x) { return x.programme; })[0] || cache[0];
    h.hidden = !c;
    if (!c) return;
    var p = c.programme || {}, image = p.image || c.image;
    h.style.backgroundImage = 'linear-gradient(90deg,#08080af2 25%,#08080a55)' +
      (image && /^https?:\/\/[^"\\]+$/.test(image) ? ',url("' + image + '")' : ',linear-gradient(120deg,#000,#4a4100)');
    var g = el('div', { class:'ld-texte' });
    var deb = Date.parse(p.debut), fin = Date.parse(p.fin), horaire = deb && fin;
    g.appendChild(el('span', { class:'ld-pastille' }, t('now') + (horaire ? ' · ' + heure(deb) + ' – ' + heure(fin) : '')));
    g.appendChild(el('span', {}, groupeDe(c)));
    g.appendChild(el('h1', { class:'hero-title' }, p.titre || c.nom || c.slug));
    if (p.description) g.appendChild(el('p', {}, p.description));
    if (horaire && fin > deb) {
      var barre = el('div', { class:'ld-barreprog' }), i = el('i');
      i.style.width = Math.max(0, Math.min(100, (Date.now() - deb) / (fin - deb) * 100)) + '%';
      barre.appendChild(i); g.appendChild(barre);
    }
    if (c.suivant && c.suivant.titre) g.appendChild(el('p', {}, t('next') + ' : ' + c.suivant.titre));
    var bs = el('div', { class:'ld-boutons' });
    bs.appendChild(bouton('▶ ' + t('watch'), 'btn-play-hero', function () { lire(c); }));
    bs.appendChild(bouton(t('all'), 'btn-info-hero', function () { safeScrollIntoView($('.ld-grille')); }));
    g.appendChild(bs);
    g.appendChild(el('small', {}, totalGlobal + ' ' + t('ch')));
    h.appendChild(g);
    var v = el('div', { class:'ld-carte-verre verre' });
    v.appendChild(logo(c));
    v.appendChild(el('span', { class:'ld-pastille' }, t('live')));
    h.appendChild(v);
  }

  function options() {
    var sel = $('#ld-pays'), vus = {};
    cache.forEach(function (c) { if (paysDe(c)) vus[paysDe(c)] = 1; });
    vider(sel);
    sel.appendChild(el('option', { value:'' }, t('pays')));
    Object.keys(vus).sort().forEach(function (v) { sel.appendChild(el('option', { value:v }, v)); });
    sel.value = pays;
    var cat = $('#ld-catsel'), nb = {};
    cache.forEach(function (c) { var g = groupeDe(c); nb[g] = (nb[g] || 0) + 1; });
    vider(cat);
    cat.appendChild(el('option', { value:'' }, t('cats')));
    Object.keys(nb).sort(function (x, y) { return x.localeCompare(y, 'fr'); }).forEach(function (g) {
      cat.appendChild(el('option', { value:g }, g + ' (' + nb[g] + ')'));
    });
    cat.value = filtre;
  }
  function choisir(g) {
    filtre = g; limiteGrille = PAGE_SIZE; appliquerFiltre();
    $('#ld-catsel').focus();
  }

  function rangees() {
    var q = normaliser($('#ld-q').value.trim());
    var liste = cache.filter(function (c) {
      return (!filtre || groupeDe(c) === filtre) && (!pays || paysDe(c) === pays) &&
        (!q || normaliser([c.nom, c.slug, c.langue, c.categorie, c.pays].join(' ')).indexOf(q) !== -1);
    });
    var grille = $('.ld-grille');
    vider(grille);
    if (!filtre && !pays && !q) {
      var mes = favoris().map(function (slug) { return cache.filter(function (c) { return c.slug === slug; })[0]; }).filter(Boolean);
      if (mes.length) {
        var titreFav = el('div', { class:'ld-tete' });
        titreFav.appendChild(el('h3', { class:'row-title' }, '★ ' + t('fav')));
        titreFav.appendChild(el('span', {}, mes.length + ' ' + t('ch')));
        var railFav = el('div', { class:'ld-rail' });
        mes.forEach(function (c) { railFav.appendChild(carte(c, 'ld-chaine', [groupeDe(c), paysDe(c)].filter(Boolean).join(' · '))); });
        grille.appendChild(titreFav);
        grille.appendChild(railFav);
      }
    }
    groupesUniques(liste).forEach(function (g) {
      var items = liste.filter(function (c) { return groupeDe(c) === g; });
      var tete = el('div', { class:'ld-tete' });
      if (PC) items.sort(function (a, b) { return rang(a) - rang(b); });
      var rail = el('div', { class:filtre ? 'ld-rail ld-rail-grid' : 'ld-rail' });
      tete.appendChild(el('h3', { class:'row-title' }, g));
      tete.appendChild(el('span', {}, items.length + ' ' + t('ch')));
      tete.appendChild(bouton(filtre ? t('moins') : t('voir'), '', function () { choisir(filtre ? '' : g); }));
      if (!filtre) [-1, 1].forEach(function (sens) {
        var b = bouton(sens < 0 ? '‹' : '›', '', function () { rail.scrollLeft += sens * rail.clientWidth * 0.8; });
        b.setAttribute('aria-label', g + (sens < 0 ? ' : précédent' : ' : suivant'));
        tete.appendChild(b);
      });
      items.slice(0, filtre ? limiteGrille : (window.matchMedia('(max-width:768px)').matches ? 3 : PAGE_SIZE)).forEach(function (c) {
        rail.appendChild(carte(c, 'ld-chaine', [g, paysDe(c)].filter(Boolean).join(' · ')));
      });
      /* mobile : 3 chaînes par catégorie, les autres dans un menu déroulant */
      if (!filtre && window.matchMedia('(max-width:768px)').matches && items.length > 3) {
        var menu = el('select', { class:'ld-reste' });
        menu.appendChild(el('option', { value:'' }, 'Voir les ' + (items.length - 3) + ' autres chaînes'));
        items.slice(3).forEach(function (c, n) { menu.appendChild(el('option', { value:String(n + 3) }, c.nom || c.name || c.titre)); });
        menu.onchange = function () {
          var c = items[menu.value]; menu.value = ''; if (!c) return;
          carte(c, 'ld-chaine', g).click();
          window.scrollTo(0, 0); var p = document.getElementById('lk10-direct'); if (p) p.scrollTop = 0;
        };
        rail.appendChild(menu);
      }
      grille.appendChild(tete);
      grille.appendChild(rail);
      if (filtre && items.length > limiteGrille) {
        var plus = el('div', { class:'ld-plus' });
        plus.appendChild(bouton(t('plus'), '', function () { limiteGrille += PAGE_SIZE; rangees(); }));
        grille.appendChild(plus);
      }
    });
    $('#ld-info').textContent = cacheCharging ? t('load') : (liste.length ? '' : t('none'));
  }

  function appliquerFiltre() {
    if (!cache || !page) return;
    totalGlobal = cache.length;
    Array.prototype.forEach.call(page.querySelectorAll('[data-lang]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    $('#ld-q').placeholder = t('q');
    $('#ld-top').textContent = t('top');
    banniere();
    var une = $('.ld-une');
    vider(une);
    cache.slice().sort(function (a, b) { return !!b.une - !!a.une; }).slice(0, 6).forEach(function (c) {
      une.appendChild(carte(c, 'ld-tuile', (c.programme && c.programme.titre) || groupeDe(c)));
    });
    options();
    rangees();
    $('.ld-admin').hidden = !admin();
  }

  /* Charge toutes les pages de l'API, et affiche au fur et à mesure */
  function charger() {
    var gen = ++cacheGen, tous = [], vus = {};
    cacheCharging = true;
    $('#ld-info').textContent = t('load');
    function lot(p) {
      fetchDirect(p, FETCH_LIMIT, '', null).then(function (d) {
        if (gen !== cacheGen) return;
        (d.channels || []).forEach(function (c) { if (c && c.slug && !vus[c.slug]) { vus[c.slug] = 1; tous.push(c); } });
        var fini = p >= (Number(d.totalPages) || 1);
        cacheCharging = !fini;
        cache = tous;
        if (p === 1 || fini) appliquerFiltre();
        if (!fini) lot(p + 1);
      }).catch(function (e) {
        if (gen !== cacheGen) return;
        cacheCharging = false;
        cache = null;
        $('#ld-info').textContent = 'Erreur de chargement : ' + e.message;
      });
    }
    lot(1);
  }
  function chargerServeur() { charger(); }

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

  /* Même publicité que le lecteur de l'index : pas de pub pour les VIP et l'admin */
  function publicite(cadre, suite) {
    if (vip() || admin()) { suite(); return; }
    var moi = lecture, reste = PUB_SECONDES;
    var boite = el('div', { class:'ld-pub' });
    boite.appendChild(el('strong', {}, t('pub')));
    var b = el('button', { type:'button', id:'ld-skip' });
    boite.appendChild(b);
    cadre.appendChild(boite);
    function tic() {
      if (reste > 0) { b.disabled = true; b.textContent = t('wait') + ' ' + reste + ' s…'; reste--; return; }
      clearInterval(minuteriePub);
      b.disabled = false;
      b.textContent = '▶ ' + t('go');
      b.className = 'rouge';
    }
    b.onclick = function () {
      if (moi !== lecture) return;
      window.open(PUB_LIEN, '_blank');
      vider(cadre);
      suite();
    };
    tic();
    minuteriePub = setInterval(tic, 1000);
  }

  function lire(c) {
    var etaitMini = $('#ld-flot').classList.contains('ld-mini'), pos = page.scrollTop;
    arreter();
    courante = c;
    if (window.lk10TvPlay) window.lk10TvPlay(c);
    var zone = $('.ld-lecteur'), cadre = $('#ld-cadre'), barre = $('.ld-barre');
    zone.hidden = false;
    vider(barre);
    barre.appendChild(logo(c));
    barre.appendChild(textes(c, sousTitre(c)));
    var fav = bouton(estFav(c) ? '★ ' + t('retirer') : '☆ ' + t('ajouter'), '', function () { basculerFav(c); });
    fav.id = 'ld-fav';
    barre.appendChild(fav);
    var ext = el('a', { href:urlLecteur(c.slug), target:'_blank', rel:'noopener' }, t('tab'));
    if (vip() || admin()) barre.appendChild(ext);
    if (admin()) barre.appendChild(bouton(t('del'), '', retirerChaine));
    var fermeture = bouton(t('close'), 'rouge', function () { arreter(); rangees(); });
    barre.appendChild(fermeture);
    publicite(cadre, function () {
      cadre.appendChild(el('iframe', { src:urlLecteur(c.slug), allow:'autoplay; fullscreen; encrypted-media; picture-in-picture', allowfullscreen:'', title:c.nom || c.slug }));
    });
    Array.prototype.forEach.call(page.querySelectorAll('.ld-chaine'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-slug') === c.slug));
    });
    fermeture.focus({ preventScroll:true });
    if (etaitMini) { page.scrollTop = pos; miniLecteur(); }
    else safeScrollIntoView(zone);
  }

  function arreter() {
    courante = null;
    lecture++;
    clearInterval(minuteriePub);
    if (!page) return;
    vider($('#ld-cadre'));
    $('#ld-flot').classList.remove('ld-mini');
    $('.ld-lecteur').style.minHeight = '';
    $('.ld-lecteur').hidden = true;
  }

  var actifAvant = null;
  function marquerMenu(tv) {
    var lien = D.querySelector('#lk10-direct-nav a');
    if (!lien) return;
    if (tv) {
      actifAvant = D.querySelector('#main-nav .nav-link.active');
      if (actifAvant) actifAvant.classList.remove('active');
      lien.classList.add('active');
    } else {
      lien.classList.remove('active');
      if (actifAvant) actifAvant.classList.add('active');
    }
  }
  /* Un clic dans le header du site ferme la TV, puis le site fait son action habituelle */
  D.addEventListener('click', function (e) {
    if (!page || page.hidden || !e.target.closest || !e.target.closest('header')) return;
    if (e.target.closest('#lk10-direct-nav,#nav-film,#nav-serie,.burger-menu')) return;
    if (e.target.closest('a,button,input,.logo,#user-profile-nav,#notif-bell-wrap,[onclick]:not(.nav-item)')) fermer(false);
  }, true);

  function ouvrir() {
    if (!acces()) return;
    if (!page) construire();
    retour = D.activeElement;
    try { if (typeof closeMobileMenu === 'function') closeMobileMenu(); } catch (e) {}
    if (page.hidden) marquerMenu(true);
    page.hidden = false;
    var h = D.querySelector('header');
    page.style.paddingTop = '0px';
    $('.ld-hero').style.paddingTop = ((h ? h.offsetHeight : 70) + 30) + 'px';
    page.onscroll = function () { D.documentElement.classList.toggle('lk10-tvscroll', page.scrollTop > 20); miniLecteur(); };
    page.scrollTop = 0;
    synchroFav();
    $('#ld-msg').textContent = '';
    if (cache) appliquerFiltre();
    else if (!cacheCharging) charger();
    $('#ld-x').focus({ preventScroll:true });
  }

  function fermer(depuisClavier) {
    if (!page || page.hidden) return;
    if (depuisClavier) window.__lk10DirectClosedAt = Date.now();
    arreter();
    page.hidden = true;
    D.documentElement.classList.remove('lk10-tvscroll');
    marquerMenu(false);
    if (retour && typeof retour.focus === 'function') retour.focus();
  }

  /* Télécommande : en phase de capture sur window (avant cine-plus.js), seulement quand la page est ouverte. */
  window.addEventListener('keydown', function (e) {
    if (!page || page.hidden) return;
    e.stopImmediatePropagation();
    var a = D.activeElement;
    var saisie = !!(a && (a.tagName === 'INPUT' || a.tagName === 'SELECT'));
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
    var zoneEls = page.querySelectorAll('.ld-minibar,.ld-hero,.ld-une,.ld-recherche,.ld-cats,.ld-barre,.ld-tete,.ld-rail,.ld-plus,.ld-admin');
    var zones = [];
    for (var zi = 0; zi < zoneEls.length; zi++) {
      var bruts = zoneEls[zi].querySelectorAll('input,button,a,select');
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

  /* ---------- Habillage « Ciné LK10 » et responsive ---------- */
  style.textContent += `
#lk10-direct{--j:var(--primary,#ffde00);overflow-x:hidden;padding:0 40px calc(60px + env(safe-area-inset-bottom,0px))}
#lk10-direct .ld-hero{margin:0 -40px;min-height:clamp(360px,58vh,560px);align-items:flex-end;background-color:#151515;background-image:radial-gradient(60% 80% at 80% 40%,rgba(255,222,0,.2),transparent 70%),linear-gradient(0deg,#151515,#0b0b0b)!important}
#lk10-direct .ld-texte .hero-title{font-size:clamp(30px,5vw,58px);margin:10px 0 0}
#lk10-direct .ld-boutons button{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 26px;border-radius:6px;font-weight:900;text-transform:uppercase;font-size:14px;box-shadow:none;opacity:1}
#lk10-direct .ld-boutons .btn-play-hero{background:var(--j)!important;color:#000!important;border:2px solid var(--j)!important}
#lk10-direct .ld-boutons .btn-info-hero{background:rgba(0,0,0,.5)!important;color:#fff!important;border:2px solid rgba(255,222,0,.55)!important}
#lk10-direct .ld-boutons button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#lk10-direct .ld-carte-verre{background:none;backdrop-filter:none;width:280px;align-self:center}
#lk10-direct .ld-carte-verre .ld-logo{height:180px;filter:drop-shadow(0 12px 30px #000)}
#lk10-direct .ld-carte-verre .ld-init{height:180px;line-height:180px;font-size:64px}
#lk10-direct .ld-une{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(190px,1fr);overflow-x:auto;scroll-snap-type:x proximity;padding:4px 2px}
#lk10-direct .ld-une>*{scroll-snap-align:start}
#lk10-direct .ld-une,#lk10-direct .ld-rail,#lk10-direct #ld-puces{scrollbar-width:none}
#lk10-direct .ld-une::-webkit-scrollbar,#lk10-direct .ld-rail::-webkit-scrollbar,#lk10-direct #ld-puces::-webkit-scrollbar{display:none}
#lk10-direct .ld-tuile{border:1px solid #262626;background:#1a1a1a}
#lk10-direct .ld-tuile:hover{border-color:var(--j)}
#lk10-direct .ld-panneau{margin-top:28px}
#lk10-direct .ld-recherche input,#lk10-direct .ld-recherche select,#lk10-direct .ld-recherche button{height:46px;background:#1a1a1a;border:1px solid #333}
#lk10-direct .ld-recherche :focus{border-color:var(--j)}
#lk10-direct .ld-cats #ld-puces button{font-size:13px;font-weight:700;background:#1a1a1a;border:1px solid #333;padding:8px 16px;white-space:nowrap}
#lk10-direct .ld-recherche [aria-pressed="true"],#lk10-direct .ld-cats #ld-puces [aria-pressed="true"]{background:var(--j);border-color:var(--j);color:#000}
#lk10-direct .ld-barre button.rouge,#lk10-direct #ld-skip.rouge{background:var(--j);color:#000}
#lk10-direct .ld-tete{margin:34px 0 12px;flex-wrap:nowrap}
#lk10-direct .ld-tete .row-title{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
#lk10-direct .ld-tete span{white-space:nowrap}
#lk10-direct .ld-tete button{flex-shrink:0;background:#1a1a1a;border:1px solid #333;padding:7px 14px}
#lk10-direct .ld-rail{gap:12px;scroll-snap-type:x proximity}
#lk10-direct .ld-chaine{flex:0 0 200px;scroll-snap-align:start;background:#1a1a1a}
#lk10-direct .ld-chaine .ld-badge{padding:0;background:#0c0c0c}
#lk10-direct .ld-chaine .ld-logo{height:118px;padding:18px;background:none;border-radius:0}
#lk10-direct .ld-chaine .ld-init{height:118px;line-height:118px;padding:0;background:none}
#lk10-direct .ld-chaine .ld-txt{background:#1a1a1a;border-top:1px solid #262626}
#lk10-direct .ld-rail-grid{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}
@media(max-width:900px){
#lk10-direct{padding-left:14px;padding-right:14px}
#lk10-direct .ld-hero{margin:0 -14px;padding-left:14px;padding-right:14px;padding-bottom:22px;min-height:340px}
#lk10-direct .ld-carte-verre{display:none}
#lk10-direct .ld-tete span,#lk10-direct .ld-tete button[aria-label]{display:none}
#lk10-direct .ld-tete .row-title{margin-right:auto;font-size:15px}
#lk10-direct #ld-suite{display:none}
}
@media(max-width:600px){
#lk10-direct .ld-boutons{display:grid;grid-template-columns:1fr}
#lk10-direct .ld-une{grid-auto-columns:72%}
#lk10-direct .ld-recherche{display:grid;grid-template-columns:1fr auto auto auto;gap:8px}
#lk10-direct #ld-q{grid-column:1/-1;width:100%}
#lk10-direct #ld-pays{min-width:0;width:100%}
#lk10-direct .ld-chaine{flex-basis:44%}
#lk10-direct .ld-rail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
#lk10-direct .ld-chaine .ld-logo,#lk10-direct .ld-chaine .ld-init{height:92px}
#lk10-direct .ld-chaine .ld-init{line-height:92px}
#lk10-direct .ld-barre .ld-txt{flex-basis:60%}
#lk10-direct .ld-barre>button,#lk10-direct .ld-barre>a{flex:1 1 auto}
#lk10-direct #ld-flot.ld-mini{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px))}
}
#lk10-direct :is(button,input,select,a):focus-visible{border-color:#fff!important}
#lk10-direct .ld-long{display:none}
#lk10-direct .ld-chaine .ld-court{display:none}
#lk10-direct .ld-chaine .ld-long{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:4px;padding:8px;line-height:1.2;font-size:14px;text-align:center;overflow:hidden;background:linear-gradient(140deg,#2b2800,#121212)}
#lk10-direct .ld-long b{font-size:30px}
#lk10-direct #ld-catsel,#lk10-direct #ld-pays{max-width:260px}
#lk10-direct #ld-fav-msg{color:var(--j);font-size:13px;margin:8px 0 0}
#lk10-direct #ld-fav-msg:empty{display:none}
@media(max-width:600px){
#lk10-direct .ld-recherche{grid-template-columns:1fr 1fr 1fr}
#lk10-direct #ld-catsel{grid-column:1/-1;width:100%;max-width:none}
#lk10-direct #ld-pays{grid-column:1/-1;max-width:none}
}`;
  /* Le header change de hauteur quand on tourne le téléphone */
  window.addEventListener('resize', function () {
    var h = D.querySelector('header');
    if (page && !page.hidden && h) $('.ld-hero').style.paddingTop = (h.offsetHeight + 30) + 'px';
  });

  D.head.appendChild(style);
  if (D.querySelector('#main-nav .nav-links')) installerMenu();
  else D.addEventListener('DOMContentLoaded', installerMenu);

  window.lk10Direct = { open: ouvrir, close: function () { fermer(false); } };
})();
