/* Ciné LK10 — lk10-membres.js : clic sur un membre = sa fiche (admin) */
(function () {
  'use strict';
  var D = document, MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var st = D.createElement('style');
  st.textContent = '#lkm{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;font-family:Arial}' +
    '#lkm .b{background:#1a1b26;color:#ddd;width:600px;max-width:95vw;max-height:90vh;overflow:auto;border-radius:10px;border-top:3px solid #ffde00;padding:18px}' +
    '#lkm button{background:#ffde00;color:#000;border:0;border-radius:6px;padding:8px 12px;font-weight:900;cursor:pointer;margin:4px 6px 4px 0}' +
    '#lkm button.r{background:#e74c3c;color:#fff}#lkm img{width:64px;height:64px;border-radius:50%;object-fit:cover}' +
    '#lkm h4{color:#ffde00;margin:14px 0 6px}#lkm p{margin:3px 0;font-size:14px}';
  D.head.appendChild(st);

  var el = function (tag, text, cls) { var e = D.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  var date = function (d) { return d ? new Date(d).toLocaleDateString('fr-FR') : ''; };

  function call(path, body) {
    var o = { headers: { authorization: localStorage.getItem('monBadgeCineLK10') || '' } };
    if (body) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch(API_URL + path, o).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.success) throw new Error(d.message || 'refusé');
      return d;
    });
  }

  function box() {
    var old = D.getElementById('lkm'); if (old) old.remove();
    var w = el('div'); w.id = 'lkm';
    var b = el('div', '', 'b'); w.appendChild(b); D.body.appendChild(w);
    w.onclick = function (e) { if (e.target === w) w.remove(); };
    var x = el('button', 'Fermer'); x.style.float = 'right'; x.onclick = function () { w.remove(); }; b.appendChild(x);
    return b;
  }

  function titles(b, label, list) {
    b.appendChild(el('h4', label + ' (' + list.length + ')'));
    list.slice(0, 50).forEach(function (i) {
      var id = typeof i === 'string' ? i : i.id, m = moviesDB.find(function (x) { return x.id === id; });
      b.appendChild(el('p', (i && i.title) || (m && m.title) || id));
    });
  }

  function render(m) {
    var b = box();
    if (m.pic) { var img = el('img'); img.src = m.pic; b.appendChild(img); }
    b.appendChild(el('h3', m.username + (m.banned ? ' (suspendu)' : '')));
    b.appendChild(el('p', m.email));
    b.appendChild(el('p', 'Inscrit le ' + date(m.created) + ' · ' + (m.minutes / 60).toFixed(1) + ' h regardées · suit ' + m.following + ' membre(s)'));
    b.appendChild(el('p', !m.vip ? 'Compte gratuit' : m.lifetime ? 'VIP illimité · Duo' : 'VIP jusqu’au ' + date(m.expires) + (m.duo ? ' · Duo' : '')));
    if (m.profiles.length) b.appendChild(el('p', 'Autres profils : ' + m.profiles.join(', ')));

    b.appendChild(el('h4', 'VIP'));
    var duo = el('input'); duo.type = 'checkbox';
    var lab = el('label', ' Formule Duo (1 mois / 1 an)'); lab.insertBefore(duo, lab.firstChild);
    var p = el('p'); p.appendChild(lab); b.appendChild(p);
    function action(text, question, path, body, cls) {
      var btn = el('button', text, cls);
      btn.onclick = function () {
        if (!confirm(question + ' ' + m.username + ' ?')) return;
        btn.disabled = true;
        call(path, typeof body === 'function' ? body() : body).then(function () { open(m.email, m.username); })
          .catch(function (e) { btn.disabled = false; alert('Erreur : ' + e.message); });
      };
      b.appendChild(btn);
    }
    var vip = function (plan) { return function () { return { email: m.email, user: m.username, plan: plan, duo: duo.checked }; }; };
    action('+ 1 mois', 'Ajouter 1 mois de VIP à', '/api/admin/member/vip', vip('month'));
    action('+ 1 an', 'Ajouter 1 an de VIP à', '/api/admin/member/vip', vip('year'));
    action('Illimité', 'Donner le VIP illimité à', '/api/admin/member/vip', vip('life'));
    if (m.vip) action('Retirer le VIP', 'Retirer le VIP de', '/api/admin/member/vip', vip('none'), 'r');

    if (!m.isAdmin) {
      b.appendChild(el('h4', 'Compte'));
      var u = '/api/admin/users/' + encodeURIComponent(m.username);
      action('Déconnecter partout', 'Déconnecter', u + '/revoke', {});
      action(m.banned ? 'Réactiver' : 'Suspendre', m.banned ? 'Réactiver' : 'Suspendre', u + '/ban', { banned: !m.banned }, 'r');
    }
    titles(b, 'Historique', m.history);
    titles(b, 'Favoris', m.favorites);
    titles(b, 'À voir plus tard', m.watchlater);
  }

  function open(email, user) {
    box().appendChild(el('p', 'Chargement…'));
    call('/api/admin/member?email=' + encodeURIComponent(email || '') + '&user=' + encodeURIComponent(user || '')).then(function (d) { render(d.member); })
      .catch(function (e) { box().appendChild(el('p', 'Erreur : ' + e.message)); });
  }

  /* La ligne cliquée = le plus petit bloc qui contient « inscrit le » ; on y lit l'adresse e-mail */
  D.addEventListener('click', function (e) {
    if (!D.body.classList.contains('admin-active') || (e.target.closest && e.target.closest('#lkm, button, a, input'))) return;
    var row = e.target;
    for (var i = 0; row && row !== D.body && i < 5; i++, row = row.parentElement) {
      var text = row.textContent || '';
      if (text.indexOf('inscrit le') < 0) continue;
      if (text.split('inscrit le').length !== 2) return;       // clic sur la liste entière, pas sur un membre
      /* 1er texte de la ligne = le pseudo ; l'e-mail n'existe pas sur les anciens comptes */
      var walk = D.createTreeWalker(row, NodeFilter.SHOW_TEXT), texts = [], node;
      while ((node = walk.nextNode())) { var v = node.textContent.trim(); if (v) texts.push(v); }
      var mail = texts.filter(function (v) { return MAIL.test(v); }).pop() || '';
      if (texts.length) { e.stopPropagation(); open(mail, texts[0]); }
      return;
    }
  }, true);
})();
