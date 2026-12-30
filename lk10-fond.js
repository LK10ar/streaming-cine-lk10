/* lk10-fond.js : mur d'affiches qui défile derrière l'écran de connexion.
   À charger APRÈS le script principal : <script src="lk10-fond.js?v=1"></script> */
(function () {
  var ecran = document.getElementById('discord-overlay');
  if (!ecran) return;
  var css = document.createElement('style');
  css.textContent =
    '#lk10-mur{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;background:#08080a}' +
    '#lk10-mur .plan{position:absolute;left:-20%;top:50%;width:140%;transform:translateY(-50%) rotate(-8deg)}' +
    '#lk10-mur .rang{display:flex;width:max-content;margin-bottom:10px;animation:lk10-defile 90s linear infinite}' +
    '#lk10-mur .rang:nth-child(even){animation-direction:reverse}' +
    '#lk10-mur img{width:clamp(96px,11vw,170px);aspect-ratio:2/3;object-fit:cover;border-radius:12px;margin-right:10px;background:#17171c}' +
    '#lk10-mur::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(0,0,0,.75),rgba(0,0,0,.45) 60%,rgba(0,0,0,.85))}' +
    '#discord-overlay .discord-modal{position:relative;z-index:1}' +
    '@keyframes lk10-defile{to{transform:translateX(-50%)}}' +
    '@media(prefers-reduced-motion:reduce){#lk10-mur .rang{animation:none}}';
  document.head.appendChild(css);

  var fait = false;
  function visible() { var s = getComputedStyle(ecran); return s.display !== 'none' && s.visibility !== 'hidden'; }

  function construire() {
    if (fait || !visible()) return; /* rien n'est téléchargé si on est déjà connecté */
    fait = true;
    Promise.all(['movie/popular?page=1', 'tv/popular?page=1', 'movie/top_rated?page=1', 'tv/top_rated?page=1', 'movie/popular?page=2'].map(function (p) {
      return fetch('https://api.themoviedb.org/3/' + p + '&language=fr-FR&api_key=' + TMDB_API_KEY)
        .then(function (r) { return r.ok ? r.json() : { results: [] }; });
    })).then(function (listes) {
      var mur = document.createElement('div'), plan = document.createElement('div');
      mur.id = 'lk10-mur';
      mur.setAttribute('aria-hidden', 'true');
      plan.className = 'plan';
      var toutes = [];
      listes.forEach(function (l) {
        (l.results || []).forEach(function (x) { if (x.poster_path && !x.adult) toutes.push(x.poster_path); });
      });
      var taille = window.innerWidth < 768 ? 'w185' : 'w342';
      /* 7 rangées de 12 affiches */
      for (var i = 0; i < 7 && toutes.length; i++) {
        var affiches = [];
        for (var j = 0; j < 12; j++) affiches.push(toutes[(i * 12 + j) % toutes.length]);
        var rang = document.createElement('div');
        rang.className = 'rang';
        /* la série est répétée deux fois pour que la boucle soit invisible */
        affiches.concat(affiches).forEach(function (chemin) {
          var img = new Image();
          img.alt = '';
          img.src = 'https://image.tmdb.org/t/p/' + taille + chemin;
          rang.appendChild(img);
        });
        plan.appendChild(rang);
      }
      if (!plan.children.length) return;
      mur.appendChild(plan);
      ecran.insertBefore(mur, ecran.firstChild);
    }).catch(function () { fait = false; });
  }
  new MutationObserver(construire).observe(ecran, { attributes: true, attributeFilter: ['style', 'class'] });
  construire();
})();
