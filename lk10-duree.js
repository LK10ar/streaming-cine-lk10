/* lk10-duree.js : affiche la durée (ex. 2h10) à côté de l'année sur la fiche d'un film.
   À charger APRÈS le script principal : <script src="lk10-duree.js?v=1"></script> */
(function () {
  var annee = document.getElementById('dp-year');
  var titre = document.getElementById('dp-title');
  if (!annee || !titre) return;
  var zone = document.createElement('span');
  zone.id = 'dp-duree';
  zone.className = annee.className; /* même style que l'année */
  annee.parentNode.insertBefore(zone, annee.nextSibling);
  var cache = {}, demande = 0;

  function tmdb(path) {
    return fetch('https://api.themoviedb.org/3/' + path + (path.indexOf('?') < 0 ? '?' : '&') + 'api_key=' + TMDB_API_KEY)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); }

  function duree(m) {
    if (cache[m.id]) return cache[m.id];
    var id = m.tmdb_id ? Promise.resolve(m.tmdb_id) :
      tmdb('search/movie?language=fr-FR&query=' + encodeURIComponent(m.title)).then(function (d) {
        /* titre identique et année proche, pour ne pas afficher la durée d'un autre film */
        var r = (d.results || []).filter(function (x) {
          var an = parseInt(x.release_date, 10);
          return norm(x.title) === norm(m.title) && (!an || !parseInt(m.year, 10) || Math.abs(an - parseInt(m.year, 10)) <= 1);
        })[0];
        return r && r.id;
      });
    cache[m.id] = id.then(function (i) {
      return i ? tmdb('movie/' + i).then(function (d) { return d.runtime || 0; }) : 0;
    }).catch(function () { delete cache[m.id]; return 0; });
    return cache[m.id];
  }

  function texte(min) {
    var h = Math.floor(min / 60), r = min % 60;
    return h ? h + 'h' + (r < 10 ? '0' : '') + r : r + ' min';
  }

  function maj() {
    var n = ++demande;
    zone.textContent = '';
    var m = currentMovie;
    if (!m || m.type !== 'film') return;
    duree(m).then(function (min) {
      if (n !== demande || !min) return; /* une autre fiche a été ouverte entre-temps */
      zone.textContent = ' · ' + texte(min);
    });
  }
  var obs = new MutationObserver(maj);
  obs.observe(titre, { childList: true });
  obs.observe(annee, { childList: true });

  /* petite fiche au survol d'une affiche */
  function majPopup(popup) {
    var t = popup.querySelector('.netflix-preview-title');
    var media = popup.querySelector('.netflix-preview-media');
    var genres = popup.querySelector('.netflix-preview-genres');
    if (!t || !media || !genres) return;
    var memes = moviesDB.filter(function (x) { return x.title.trim() === t.textContent.trim(); });
    /* deux films du même nom : l'affiche les départage */
    var m = memes.filter(function (x) { return x.poster && media.style.backgroundImage.indexOf(x.poster) >= 0; })[0] || memes[0];
    if (!m || m.type !== 'film') return;
    duree(m).then(function (min) {
      if (!min || !genres.isConnected) return;
      var span = document.createElement('span');
      span.textContent = texte(min);
      genres.insertBefore(span, genres.firstChild);
    });
  }
  var attente = new MutationObserver(chercher);
  function chercher() {
    var popup = document.querySelector('.netflix-preview-popup');
    if (!popup) return;
    attente.disconnect();
    new MutationObserver(function () { majPopup(popup); }).observe(popup, { childList: true });
    majPopup(popup);
  }
  attente.observe(document.body, { childList: true });
  chercher();
})();
