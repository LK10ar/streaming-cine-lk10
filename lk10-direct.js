/* lk10-direct.js : « TV en direct » (directs officiels YouTube uniquement), liste stockée sur MongoDB.
   Ajouter AVANT lk10-nav.js : <script src="lk10-direct.js?v=3"></script> */
(function () {
  'use strict';
  var D = document;
  var DEFAULT_API = 'https://backend-cin-lk10.onrender.com';
  var chaines = [ // affiché tant que MongoDB n'a pas encore répondu ou n'a pas été initialisé
    { nom: 'France 24', langue: 'Français', youtube: 'UCCCPCZNChQdGa9EkATeye4g' },
    { nom: 'France 24 English', langue: 'English', youtube: 'UCQfwfsi5VrQ8yKZ-UWmAEFg' },
    { nom: 'Euronews', langue: 'Français', youtube: 'UCW2QcKZiU8aUGg4yxCIditg' }
  ];
  var page = null, courante = null, retour = null, charge = false, enCours = false;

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

  function extraireIdYt(v) {
    var s = String(v || '').trim();
    if (/^UC[\w-]{22}$/.test(s)) return s;
    var m = s.match(/(?:\/channel\/|[?&]channel=)(UC[\w-]{22})(?:[/?&#]|$)/i);
    return m ? m[1] : '';
  }

  var style = el('style', {},
    '#lk10-direct{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;background:#0d0d0f;color:#fff;overflow:auto;padding:24px 5vw}' +
    '#lk10-direct[hidden],#lk10-direct [hidden]{display:none!important}' +
    '.ld-top,.ld-actions,.ld-admin{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}' +
    '.ld-top h2{margin:0 auto 0 0}' +
    '#lk10-direct button,#lk10-direct input,#lk10-direct a{font:inherit;border-radius:8px;border:2px solid transparent;background:#1c1c21;color:#fff;padding:10px 16px;text-decoration:none;cursor:pointer}' +
    '#lk10-direct button:disabled{opacity:.55;cursor:not-allowed}' +
    '#lk10-direct button:focus,#lk10-direct input:focus,#lk10-direct a:focus{outline:none;border-color:var(--primary,#ffde00)}' +
    '.ld-lecteur{max-width:960px;margin:0 auto 20px}' +
    '#ld-cadre{position:relative;width:100%;padding-top:56.25%;background:#000;border-radius:8px;overflow:hidden}' +
    '#ld-cadre iframe{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;border:0;background:#000}' +
    '.ld-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-bottom:24px}' +
    '#lk10-direct .ld-chaine{min-height:90px;text-align:left}' +
    '.ld-chaine strong,.ld-chaine small{display:block}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"]{background:var(--primary,#ffde00);color:#000}' +
    '#lk10-direct .ld-chaine[aria-pressed="true"]:focus{border-color:#fff}' +
    '#ld-msg{font-size:14px;color:#ccc}' +
    '#lk10-direct-nav{display:none}#lk10-direct-nav.on{display:block}'
  );

  function setBusy(busy) {
    enCours = busy;
    var add = $('#ld-add'), del = $('#ld-del');
    if (add) add.disabled = busy;
    if (del) del.disabled = busy;
  }

  function charger(cb) {
    fetch(api() + '/api/direct', { cache: 'no-store' })
      .then(function (r) {
        return r.text().then(function (txt) {
          var d = {};
          try { d = JSON.parse(txt); } catch (e) {}
          if (!r.ok || !d.success) throw new Error(d.message || ('erreur ' + r.status));
          return d;
        });
      })
      .then(function (d) {
        charge = true;
        if (Array.isArray(d.channels)) {
          chaines = d.channels;
          if (courante) {
            var match = null;
            for (var i = 0; i < chaines.length; i++) {
              if (chaines[i].youtube === courante.youtube) { match = chaines[i]; break; }
            }
            courante = match;
          }
        }
        if (page && !page.hidden) {
          var actif = D.activeElement;
          afficher();
          if (actif === page || actif === $('#ld-x') || actif === D.body) {
            var premiere = $('.ld-chaine');
            if (premiere) premiere.focus();
          }
        }
        if (cb) cb(true);
      })
      .catch(function () {
        if (cb) cb(false);
      });
  }

  function enregistrer(liste) {
    if (enCours) return;
    var tok = getToken();
    if (!tok) {
      $('#ld-msg').textContent = 'Non enregistré : connecte-toi en admin.';
      return;
    }
    setBusy(true);
    $('#ld-msg').textContent = 'Enregistrement…';
    fetch(api() + '/api/admin/direct', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': /^Bearer\s+/i.test(tok) ? tok : ('Bearer ' + tok)
      },
      body: JSON.stringify({ channels: liste })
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
        chaines = Array.isArray(d.channels) ? d.channels : [];
        charge = true;
        arreter();
        ['#ld-nom', '#ld-langue', '#ld-id'].forEach(function (s) { var n = $(s); if (n) n.value = ''; });
        $('#ld-msg').textContent = 'Liste enregistrée sur MongoDB';
        afficher();
        var focusable = $('.ld-chaine') || $('#ld-nom') || $('#ld-x');
        if (focusable) focusable.focus();
      })
      .catch(function (e) {
        $('#ld-msg').textContent = 'Non enregistré : ' + e.message;
      })
      .then(function () { setBusy(false); });
  }

  function ajouterChaine() {
    var nom = $('#ld-nom').value.trim();
    var langue = $('#ld-langue').value.trim();
    var id = extraireIdYt($('#ld-id').value);
    if (!nom || !id) {
      $('#ld-msg').textContent = 'Il faut un nom et un ID de 24 caractères commençant par UC (ou un lien /channel/UC…).';
      return;
    }
    var exec = function () {
      for (var i = 0; i < chaines.length; i++) {
        if (chaines[i].youtube === id) {
          $('#ld-msg').textContent = 'Cette chaîne est déjà dans la liste.';
          return;
        }
      }
      enregistrer(chaines.concat([{ nom: nom, langue: langue, youtube: id }]));
    };
    if (!charge) {
      $('#ld-msg').textContent = 'Chargement de la liste MongoDB…';
      charger(function (ok) {
        if (!ok) { $('#ld-msg').textContent = 'Impossible de charger la liste MongoDB.'; return; }
        exec();
      });
      return;
    }
    exec();
  }

  function retirerChaine() {
    if (!courante) return;
    if (!charge) {
      $('#ld-msg').textContent = 'Chargement de la liste MongoDB…';
      charger(function (ok) {
        $('#ld-msg').textContent = ok ? 'Liste chargée, reclique pour retirer.' : 'Impossible de charger la liste MongoDB.';
      });
      return;
    }
    if (confirm('Retirer ' + courante.nom + ' ?')) {
      var cible = courante.youtube;
      enregistrer(chaines.filter(function (c) { return c.youtube !== cible; }));
    }
  }

  function construire() {
    page = el('div', { id: 'lk10-direct', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'TV en direct' });
    page.hidden = true;
    page.innerHTML =
      '<div class="ld-top"><h2>TV en direct</h2>' +
        '<input type="search" id="ld-q" placeholder="Chercher une chaîne" aria-label="Chercher une chaîne">' +
        '<button type="button" id="ld-x">Fermer</button></div>' +
      '<div class="ld-lecteur" hidden><div id="ld-cadre"></div>' +
        '<div class="ld-actions"><button type="button" id="ld-retry">Réessayer</button>' +
          '<a id="ld-yt" target="_blank" rel="noopener">Ouvrir sur YouTube</a>' +
          '<button type="button" id="ld-del" hidden>Retirer cette chaîne</button></div></div>' +
      '<div class="ld-grille"></div>' +
      '<p id="ld-vide" hidden>Aucune chaîne ne correspond. Essaie un autre nom.</p>' +
      '<div class="ld-admin" hidden>' +
        '<input id="ld-nom" placeholder="Nom" maxlength="40" aria-label="Nom">' +
        '<input id="ld-langue" placeholder="Langue" maxlength="20" aria-label="Langue">' +
        '<input id="ld-id" placeholder="ID UC… ou lien /channel/UC…" maxlength="120" aria-label="ID YouTube">' +
        '<button type="button" id="ld-add">Ajouter</button><span id="ld-msg" role="status"></span></div>';
    D.body.appendChild(page);
    $('#ld-x').onclick = function () { fermer(false); };
    $('#ld-q').oninput = afficher;
    $('#ld-retry').onclick = function () { if (courante) lire(courante); };
    $('#ld-add').onclick = ajouterChaine;
    $('#ld-del').onclick = retirerChaine;
  }

  function afficher() {
    if (!page) return;
    var qEl = $('#ld-q');
    var q = (qEl ? qEl.value : '').trim().toLowerCase();
    var liste = chaines.filter(function (c) {
      var texte = ((c.nom || '') + ' ' + (c.langue || '')).toLowerCase();
      return !q || texte.indexOf(q) !== -1;
    });
    var grille = $('.ld-grille');
    vider(grille);
    liste.forEach(function (c) {
      var actif = !!(courante && courante.youtube === c.youtube);
      var b = el('button', { type: 'button', class: 'ld-chaine', 'aria-pressed': String(actif) });
      b.appendChild(el('strong', {}, c.nom || ''));
      b.appendChild(el('small', {}, c.langue || ''));
      b.onclick = function () {
        lire(c);
        afficher();
        var retry = $('#ld-retry');
        if (retry) retry.focus();
      };
      grille.appendChild(b);
    });
    var vide = $('#ld-vide');
    vide.textContent = q ? 'Aucune chaîne ne correspond. Essaie un autre nom.' : 'Aucune chaîne enregistrée pour le moment.';
    vide.hidden = liste.length > 0;
    $('.ld-admin').hidden = !admin();
    $('#ld-del').hidden = !admin();
  }

  function lire(c) {
    courante = c;
    var id = encodeURIComponent(c.youtube);
    var cadre = $('#ld-cadre');
    vider(cadre);
    cadre.appendChild(el('iframe', {
      src: 'https://www.youtube.com/embed/live_stream?channel=' + id + '&autoplay=1',
      title: 'Direct ' + (c.nom || ''),
      allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
      allowfullscreen: '',
      referrerpolicy: 'strict-origin-when-cross-origin'
    }));
    $('#ld-yt').href = 'https://www.youtube.com/channel/' + id + '/live';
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
    var premier = $('.ld-chaine') || $('#ld-x');
    if (premier) premier.focus();
    charger();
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
