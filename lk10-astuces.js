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
      '<b>Chrome ou Edge</b> : l’extension <b>uBlock Origin Lite</b> ou <b>AdGuard</b>.', 'Ou le navigateur <b>' + brave + '</b>.']],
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
  D.head.appendChild(st);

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
      '<button data-a="ok">J’ai compris</button><button class="g" data-a="never">Ne plus me le rappeler</button></div>';
    w.onclick = function (e) {
      var a = e.target.getAttribute('data-a');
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
