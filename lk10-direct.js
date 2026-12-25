/* lk10-direct.js : « TV en direct » (directs officiels YouTube uniquement), liste gérée par l'admin.
   Ajouter AVANT lk10-nav.js : <script src="lk10-direct.js?v=2"></script> */
(() => {
  'use strict';
  const D = document;
  let chaines = [ // liste par défaut tant que l'admin n'a rien enregistré
    { nom: 'France 24', langue: 'Français', youtube: 'UCCCPCZNChQdGa9EkATeye4g' },
    { nom: 'France 24 English', langue: 'English', youtube: 'UCQfwfsi5VrQ8yKZ-UWmAEFg' },
    { nom: 'Euronews', langue: 'Français', youtube: 'UCW2QcKZiU8aUGg4yxCIditg' }
  ];
  let page, courante = null, retour = null;
  const admin = () => { try { return !!isAdminUnlocked; } catch (e) { return false; } };
  const acces = () => { try { return !!hasAccess; } catch (e) { return false; } };
  const el = (tag, attrs = {}, texte = '') => {
    const n = D.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    n.textContent = texte;
    return n;
  };
  const $ = s => page.querySelector(s);

  const style = el('style', {}, `
  #lk10-direct{position:fixed;inset:0;z-index:100000;background:#0d0d0f;color:#fff;overflow:auto;padding:24px 5vw}
  #lk10-direct[hidden],#lk10-direct [hidden]{display:none!important}
  .ld-top,.ld-actions,.ld-admin{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}
  .ld-top h2{margin:0 auto 0 0}
  #lk10-direct :is(button,input,a){font:inherit;border-radius:8px;border:2px solid transparent;background:#1c1c21;color:#fff;padding:10px 16px;text-decoration:none;cursor:pointer}
  #lk10-direct :focus{outline:none;border-color:var(--primary,#ffde00)}
  .ld-lecteur{max-width:960px;margin:0 auto 20px}
  .ld-lecteur iframe{width:100%;aspect-ratio:16/9;border:0;background:#000}
  .ld-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-bottom:24px}
  #lk10-direct .ld-chaine{min-height:90px;text-align:left}
  .ld-chaine strong,.ld-chaine small{display:block}
  #lk10-direct .ld-chaine[aria-pressed="true"]{background:var(--primary,#ffde00);color:#000}
  #lk10-direct .ld-chaine[aria-pressed="true"]:focus{border-color:#fff}
  #lk10-direct-nav{display:none}#lk10-direct-nav.on{display:block}`);

  function construire() {
    page = el('div', { id: 'lk10-direct', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'TV en direct' });
    page.hidden = true;
    page.innerHTML = `
      <div class="ld-top"><h2>TV en direct</h2>
        <input type="search" id="ld-q" placeholder="Chercher une chaîne" aria-label="Chercher une chaîne">
        <button type="button" id="ld-x">Fermer</button></div>
      <div class="ld-lecteur" hidden><div id="ld-cadre"></div>
        <div class="ld-actions"><button type="button" id="ld-retry">Réessayer</button>
          <a id="ld-yt" target="_blank" rel="noopener">Ouvrir sur YouTube</a>
          <button type="button" id="ld-del" hidden>Retirer cette chaîne</button></div></div>
      <div class="ld-grille"></div>
      <p id="ld-vide" hidden>Aucune chaîne ne correspond. Essaie un autre nom.</p>
      <div class="ld-admin" hidden>
        <input id="ld-nom" placeholder="Nom" maxlength="40" aria-label="Nom">
        <input id="ld-langue" placeholder="Langue" maxlength="20" aria-label="Langue">
        <input id="ld-id" placeholder="ID de chaîne officielle (UC…)" maxlength="24" aria-label="ID YouTube">
        <button type="button" id="ld-add">Ajouter</button><span id="ld-msg" role="status"></span></div>`;
    D.body.appendChild(page);
    $('#ld-x').onclick = fermer;
    $('#ld-q').oninput = afficher;
    $('#ld-retry').onclick = () => courante && lire(courante);
    $('#ld-add').onclick = () => {
      const c = { nom: $('#ld-nom').value.trim(), langue: $('#ld-langue').value.trim(), youtube: $('#ld-id').value.trim() };
      if (!c.nom || !/^UC[\w-]{22}$/.test(c.youtube)) { $('#ld-msg').textContent = 'Il faut un nom et un ID de 24 caractères commençant par UC.'; return; }
      enregistrer([...chaines, c]);
    };
    $('#ld-del').onclick = () => {
      if (courante && confirm('Retirer ' + courante.nom + ' ?')) enregistrer(chaines.filter(c => c !== courante));
    };
  }

  function enregistrer(liste) {
    fetch(API_URL + '/api/admin/direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', authorization: localStorage.getItem('monBadgeCineLK10') || '' },
      body: JSON.stringify({ channels: liste })
    }).then(r => r.json()).then(d => {
      if (!d.success) throw new Error(d.message || 'refusé');
      chaines = d.channels; arreter();
      ['#ld-nom', '#ld-langue', '#ld-id'].forEach(s => { $(s).value = ''; });
      $('#ld-msg').textContent = 'Liste enregistrée'; afficher();
    }).catch(e => { $('#ld-msg').textContent = 'Non enregistré : ' + e.message; });
  }

  function afficher() {
    const q = $('#ld-q').value.trim().toLowerCase();
    const liste = chaines.filter(c => c.nom.toLowerCase().includes(q));
    $('.ld-grille').replaceChildren(...liste.map(c => {
      const b = el('button', { type: 'button', class: 'ld-chaine', 'aria-pressed': String(c === courante) });
      b.append(el('strong', {}, c.nom), el('small', {}, c.langue));
      b.onclick = () => { lire(c); afficher(); $('#ld-retry').focus(); };
      return b;
    }));
    $('#ld-vide').hidden = liste.length > 0;
    $('.ld-admin').hidden = !admin();
    $('#ld-del').hidden = !admin();
  }

  function lire(c) {
    courante = c;
    const id = encodeURIComponent(c.youtube);
    $('#ld-cadre').replaceChildren(el('iframe', {
      src: `https://www.youtube.com/embed/live_stream?channel=${id}&autoplay=1`, title: 'Direct ' + c.nom,
      allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', allowfullscreen: '',
      referrerpolicy: 'strict-origin-when-cross-origin'
    }));
    $('#ld-yt').href = `https://www.youtube.com/channel/${id}/live`;
    $('.ld-lecteur').hidden = false;
    page.scrollTop = 0;
  }
  function arreter() { courante = null; $('#ld-cadre').replaceChildren(); $('.ld-lecteur').hidden = true; }

  function ouvrir() {
    if (!acces()) return;
    if (!page) construire();
    retour = D.activeElement;
    try { closeMobileMenu(); } catch (e) {}
    page.hidden = false;
    $('#ld-msg').textContent = '';
    afficher();
    ($('.ld-chaine') || $('#ld-x')).focus();
    fetch(API_URL + '/api/direct').then(r => r.json()).then(d => {
      if (d.success && d.channels && !courante) { chaines = d.channels; afficher(); $('.ld-chaine')?.focus(); }
    }).catch(() => {});
  }
  function fermer() { if (!page || page.hidden) return; arreter(); page.hidden = true; retour?.focus?.(); }

  /* Télécommande : sur window, donc avant cine-plus.js, seulement quand la page est ouverte.
     Le bouton Retour du navigateur est géré par lk10-nav.js. */
  addEventListener('keydown', e => {
    if (!page || page.hidden) return;
    e.stopImmediatePropagation();
    const a = D.activeElement, saisie = a?.tagName === 'INPUT';
    if (['Escape', 'GoBack', 'BrowserBack'].includes(e.key) || [4, 461, 10009].includes(e.keyCode) || (e.keyCode === 8 && !saisie)) {
      e.preventDefault(); fermer(); return;
    }
    if ([23, 66].includes(e.keyCode)) { e.preventDefault(); a?.click(); return; }
    let pas = { 37: -1, 38: -1, 39: 1, 40: 1 }[e.keyCode];
    if (!pas || (saisie && (e.keyCode === 37 || e.keyCode === 39))) return;
    e.preventDefault();
    if ((e.keyCode === 38 || e.keyCode === 40) && a?.classList.contains('ld-chaine')) {
      pas *= getComputedStyle($('.ld-grille')).gridTemplateColumns.split(' ').length;
    }
    const els = [...page.querySelectorAll('input,button,a')].filter(n => n.getClientRects().length);
    els[Math.max(0, Math.min(els.length - 1, els.indexOf(a) + pas))]?.focus();
  }, true);

  D.head.appendChild(style);
  const ul = D.querySelector('#main-nav .nav-links');
  if (ul) {
    const li = el('li', { class: 'nav-item', id: 'lk10-direct-nav' });
    const a = el('a', { class: 'nav-link', href: '#' }, 'TV en direct');
    a.onclick = e => { e.preventDefault(); ouvrir(); };
    li.appendChild(a); ul.appendChild(li);
    const maj = () => li.classList.toggle('on', acces());
    maj(); setInterval(maj, 2000);
  }
  window.lk10Direct = { open: ouvrir, close: fermer };
})();
