/* Ciné LK10 — lk10-astuces.js : astuces anti-pub (VIP et admin seulement)
   Rappel en fenêtre tous les 7 jours, réouvrable par le bouton bouclier du header. */
(function () {
  'use strict';
  var D = document, KEY = 'lk10_astuces', DAYS = 7;
  var $ = function (id) { return D.getElementById(id); };
  var vip = function () { try { return !!(hasAccess && isVipUser); } catch (e) { return false; } };
  var busy = function () {
    return ['player-overlay', 'cover-page', 'admin-overlay', 'settings-overlay'].some(function (id) {
      var e = $(id); return e && getComputedStyle(e).display !== 'none';
    });
  };
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return 'never'; } };
  var set = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };
  var link = function (url, text) { return '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>'; };

  var brave = link('https://brave.com/fr/download/', 'Brave');
  var firefox = link('https://www.mozilla.org/fr/firefox/new/', 'Firefox');
  var adguard = link('https://adguard.com/fr/welcome.html', 'AdGuard');
  var SECTIONS = [
    ['pc', '💻 Sur ordinateur', ['<b>' + firefox + '</b> avec l’extension <b>uBlock Origin</b> (le plus efficace).',
      '<b>Chrome ou Edge</b> : l’extension <b>uBlock Origin Lite</b> ou <b>AdGuard</b>.', 'Ou les navigateurs <b>' + brave + '</b> ou <b>Opera</b>.']],
    ['android', '🤖 Sur Android', ['<b>' + brave + '</b> : touche le lion et règle le blocage des pubs sur <b>Agressif</b>.',
      '<b>' + firefox + '</b> avec l’extension <b>uBlock Origin</b>.',
      'Pour tout le téléphone : Paramètres → Réseau → <b>DNS privé</b> → dns.adguard-dns.com']],
    ['ios', '🍎 Sur iPhone / iPad', ['<b>' + brave + '</b> avec le blocage des pubs sur <b>Agressif</b>.',
      'Ou l’application <b>' + adguard + '</b>, activée pour Safari.']]
  ];

  var st = D.createElement('style');
  st.textContent = '#lka{position:fixed;inset:0;z-index:100003;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;font-family:Arial}' +
    '#lka .b{background:#1a1b26;color:#ddd;width:560px;max-width:93vw;max-height:88vh;overflow:auto;border-radius:12px;border-top:3px solid #ffde00;padding:20px}' +
    '#lka h3,#lka h4{color:#ffde00;margin:0 0 8px}#lka h4{margin-top:16px}#lka li{margin:6px 0;line-height:1.4;font-size:14px}#lka a{color:#ffde00}' +
    '#lka p{font-size:13px;color:#aaa}#lka button{background:#ffde00;color:#000;border:0;border-radius:6px;padding:10px 14px;font-weight:900;cursor:pointer;margin:8px 8px 0 0}' +
    '#lka button.g{background:#333;color:#ddd}';
  st.textContent += '#lka .b.big{width:980px;max-width:95vw;height:88vh;position:relative}#lka .x{float:right;margin:0;background:#333;color:#fff}' +
    '#lka .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}' +
    '#lka .card{aspect-ratio:2/3;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;padding:12px;cursor:pointer;color:#fff;transition:transform .2s;border:1px solid #333}' +
    '#lka .card:hover{transform:scale(1.04);border-color:#ffde00}#lka .card i{font-style:normal;font-size:52px}#lka .card *{pointer-events:none}' +
    '#lka ol li{font-size:16px;margin:12px 0}#lka .yt{display:inline-block;background:#e00;color:#fff;border-radius:6px;padding:12px 18px;font-weight:900;text-decoration:none}';
  D.head.appendChild(st);

  /* ---------- Guides détaillés (grande fenêtre « Voir plus ») ----------
     Pour mettre TA vidéo : remplace yt(…) par 'https://www.youtube.com/watch?v=…' */
  var yt = function (q) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q); };
  var GUIDES = [
    ['android', '🦁', 'Brave sur Android', '#fb542b', yt('tuto Brave Android bloquer les pubs mode agressif'), [
      'Installe <b>Brave</b> depuis le Play Store.', 'Ouvre Ciné LK10 dans Brave et connecte-toi.',
      'Touche <b>l’icône du lion</b> à droite de la barre d’adresse.', 'Vérifie que les protections (Shields) sont <b>activées</b>.',
      'Ouvre les <b>réglages avancés</b>.', 'Sur <b>Blocage des pubs et des traqueurs</b>, choisis <b>Agressif</b>.',
      'Laisse <b>Bloquer les scripts</b> désactivé.', 'Recharge la page et relance ton film.']],
    ['android', '🦊', 'Firefox + uBlock Origin', '#7542e5', yt('tuto installer uBlock Origin Firefox Android'), [
      'Installe <b>Firefox</b> depuis le Play Store.', 'Ouvre le menu <b>⋮</b> puis <b>Extensions</b>.',
      'Cherche <b>uBlock Origin</b> et touche <b>+</b> ou <b>Ajouter</b>.', 'Confirme l’installation.',
      'Ouvre Ciné LK10 dans Firefox et connecte-toi.']],
    ['android', '🌐', 'DNS privé Android', '#1e9e6a', yt('tuto DNS privé AdGuard Android bloquer les pubs'), [
      'Ouvre les <b>Paramètres</b> du téléphone.', 'Va dans <b>Réseau et Internet</b> (ou <b>Connexions</b>).',
      'Touche <b>DNS privé</b> (parfois dans « Plus de paramètres »).', 'Choisis <b>Nom d’hôte du fournisseur DNS privé</b>.',
      'Écris <b>dns.adguard-dns.com</b> puis enregistre.', 'Si une application ou le Wi-Fi ne marche plus, remets <b>Automatique</b>.']],
    ['ios', '🦁', 'Brave sur iPhone', '#fb542b', yt('tuto Brave iPhone bloquer les pubs'), [
      'Installe <b>Brave</b> depuis l’App Store.', 'Ouvre Ciné LK10 et connecte-toi.', 'Touche <b>l’icône du lion</b>.',
      'Vérifie que les protections sont activées.', 'Règle le blocage des pubs sur <b>Agressif</b>.',
      'Laisse <b>Bloquer les scripts</b> désactivé.', 'Recharge la page.']],
    ['ios', '🛡️', 'AdGuard pour Safari', '#2f7d4f', yt('tuto AdGuard Safari iPhone activer'), [
      'Installe <b>AdGuard</b> depuis l’App Store.', 'Ouvre <b>Réglages</b> → <b>Apps</b> → <b>Safari</b> → <b>Extensions</b>.',
      'Active toutes les extensions <b>AdGuard</b>.', 'Ouvre l’application AdGuard et active la protection.',
      'Recharge Ciné LK10 dans Safari.']],
    ['android', '⭕', 'Opera sur Android', '#e0192d', yt('tuto Opera Android activer bloqueur de pub'), [
      'Installe <b>Opera</b> depuis le Play Store.', 'Touche le <b>menu ou l’icône Opera</b>, puis <b>Paramètres</b>.',
      'Active <b>Bloqueur de publicités</b>.', 'Ouvre Ciné LK10 dans Opera, connecte-toi et recharge la page.']],
    ['ios', '⭕', 'Opera sur iPhone', '#e0192d', yt('tuto Opera iPhone bloquer les pubs'), [
      'Installe <b>Opera</b> depuis l’App Store.', 'Ouvre le <b>menu</b>, puis <b>Paramètres</b>.',
      'Active le <b>blocage des publicités</b>.', 'Ouvre Ciné LK10 et recharge la page.']],
    ['pc', '⭕', 'PC : Opera', '#e0192d', yt('tuto Opera PC activer bloqueur de pub'), [
      'Installe <b>' + link('https://www.opera.com/fr', 'Opera') + '</b>.', 'Ouvre les <b>Paramètres</b> (Alt + P).',
      'Dans la partie protection de la vie privée, active <b>Bloquer les publicités</b>.', 'Recharge Ciné LK10.']],
    ['pc', '🦊', 'PC : Firefox + uBlock', '#7542e5', yt('tuto installer uBlock Origin Firefox PC'), [
      'Installe <b>' + firefox + '</b>.', 'Ouvre le menu <b>☰</b> → <b>Extensions et thèmes</b>.',
      'Cherche <b>uBlock Origin</b> (auteur : Raymond Hill).', 'Clique sur <b>Ajouter à Firefox</b>.', 'Recharge Ciné LK10.']],
    ['pc', '🧩', 'PC : Chrome ou Edge', '#2b6cd4', yt('tuto uBlock Origin Lite Chrome installer'), [
      'Ouvre la boutique d’extensions de ton navigateur.', 'Cherche <b>uBlock Origin Lite</b> ou <b>AdGuard</b>.',
      'Vérifie le nom de l’auteur, puis ajoute l’extension.', 'Dans ses réglages, choisis le filtrage le plus complet proposé.', 'Recharge Ciné LK10.']],
    ['pc', '🦁', 'PC : Brave', '#fb542b', yt('tuto Brave PC bloquer les pubs'), [
      'Installe <b>' + brave + '</b>.', 'Ouvre Ciné LK10.', 'Clique sur <b>le lion</b> à droite de la barre d’adresse.',
      'Règle le blocage des pubs et des traqueurs sur <b>Agressif</b>.', 'Laisse <b>Bloquer les scripts</b> désactivé.']]
  ];

  function more(mine) {
    var w = $('lka'), b = w.querySelector('.b');
    b.classList.add('big');
    var GROUPS = [['android', '🤖 Android'], ['ios', '🍎 iPhone / iPad (iOS)'], ['pc', '💻 Ordinateur']]
      .sort(function (x, y) { return (y[0] === mine) - (x[0] === mine); });
    function grid() {
      b.innerHTML = '<button class="x" data-a="ok">✕</button><h3>🛡️ Tous les guides anti-pub</h3><p>Choisis ton appareil et ton outil.</p>' +
        GROUPS.map(function (gr) {
          return '<h4>' + gr[1] + '</h4><div class="grid">' + GUIDES.map(function (g, i) {
            return g[0] !== gr[0] ? '' : '<div class="card" data-g="' + i + '" style="background:linear-gradient(160deg,' + g[3] + ',#111)"><i>' + g[1] + '</i><b>' + g[2] + '</b></div>';
          }).join('') + '</div>';
        }).join('');
      b.scrollTop = 0;
    }
    function detail(g) {
      b.innerHTML = '<button class="x" data-a="ok">✕</button><button class="g" data-back="1">← Retour</button><h3>' + g[1] + ' ' + g[2] + '</h3><ol>' +
        g[5].map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>' +
        '<a class="yt" href="' + g[4] + '" target="_blank" rel="noopener">▶ Voir des tutos sur YouTube</a>' +
        '<p>Les noms des menus peuvent changer un peu selon la version. Certaines pubs des lecteurs peuvent encore passer.</p>';
      b.scrollTop = 0;
    }
    b.onclick = function (e) {
      var c = e.target.closest('[data-g]');
      if (c) { e.stopPropagation(); detail(GUIDES[c.getAttribute('data-g')]); }
      else if (e.target.getAttribute('data-back')) { e.stopPropagation(); grid(); }
    };
    grid();
  }

  function open() {
    if ($('lka')) return;
    var ua = navigator.userAgent;
    var mine = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'pc';
    var order = SECTIONS.slice().sort(function (a, b) { return (b[0] === mine) - (a[0] === mine); });
    var w = D.createElement('div'); w.id = 'lka';
    w.innerHTML = '<div class="b"><h3>🛡️ Moins de pubs pendant tes films</h3>' +
      '<p>Certaines pubs viennent des lecteurs vidéo eux-mêmes. Ces outils en bloquent une bonne partie, sans garantie pour toutes.</p>' +
      order.map(function (s) { return '<h4>' + s[1] + '</h4><ul>' + s[2].map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>'; }).join('') +
      '<p>Laisse « Bloquer les scripts » désactivé : sinon le site et les lecteurs ne marchent plus.</p>' +
      '<button data-a="more">Voir plus : guides détaillés</button><button class="g" data-a="ok">J’ai compris</button><button class="g" data-a="never">Ne plus me le rappeler</button></div>';
    w.onclick = function (e) {
      var a = e.target.getAttribute('data-a');
      if (a === 'more') return more(mine);
      if (!a && e.target !== w) return;
      set(a === 'never' ? 'never' : String(Date.now()));
      w.remove();
    };
    D.body.appendChild(w);
  }

  function button() {
    var host = D.querySelector('.header-right'), b = $('lka-btn');
    if (!host) return;
    if (!b) {
      b = D.createElement('button'); b.id = 'lka-btn'; b.type = 'button'; b.title = 'Astuces anti-pub'; b.textContent = '🛡️';
      b.style.cssText = 'background:transparent;border:1px solid #555;border-radius:6px;padding:6px 9px;margin-right:8px;cursor:pointer;font-size:15px';
      b.onclick = open;
      host.insertBefore(b, host.firstChild);
    }
    b.style.display = vip() ? '' : 'none';
  }

  var ready = 0;
  setInterval(function () {
    if (D.hidden) return;
    button();
    var last = get();
    if (!vip() || busy() || last === 'never' || (last && Date.now() - last < DAYS * 864e5)) { ready = 0; return; }
    if (++ready >= 3) { ready = 0; open(); }   // quelques secondes après l'arrivée sur le site
  }, 2000);
})();
