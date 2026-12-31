/* lk10-allocine.js : le « Top 10 des séries » suit le classement AlloCiné de la semaine
   (fichier top-series.json, mis à jour chaque lundi par GitHub Actions). */
(function () {
  var SOURCE = 'https://raw.githubusercontent.com/LK10ar/streaming-cine-lk10/main/top-series.json';
  var ID = 'top10-series-slider';
  var titres = null, dernier = null, original = window.buildTop10Slider;
  if (typeof original !== 'function') return;

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); }
  function sansSaison(t) { return String(t || '').replace(/\s*[-–:]?\s*\(?\bSaison\s*\d+\)?.*$/i, '').replace(/\(\d{4}\)/, ''); }
  function saison(t) { var m = String(t).match(/Saison\s*(\d+)/i); return m ? +m[1] : 0; }

  function classement(secours) {
    var index = {};
    moviesDB.forEach(function (m) {
      if (m.type !== 'serie' || !m.poster) return;
      var k = norm(sansSaison(m.title));
      if (!index[k] || saison(m.title) > saison(index[k].title)) index[k] = m; /* la saison la plus récente */
    });
    var liste = titres.map(function (t) { return index[norm(t)]; }).filter(Boolean);
    /* moins de 10 séries AlloCiné au catalogue : on complète avec l'ancienne sélection */
    (secours || []).forEach(function (m) { if (liste.length < 10 && liste.indexOf(m) < 0) liste.push(m); });
    return liste.slice(0, 10);
  }

  window.buildTop10Slider = function (id, liste) {
    if (id === ID) {
      dernier = liste;
      if (titres) liste = classement(liste);
    }
    return original(id, liste);
  };

  fetch(SOURCE, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      titres = d.titres;
      if (dernier && document.getElementById(ID)) window.buildTop10Slider(ID, dernier);
    })
    .catch(function () {});
})();
