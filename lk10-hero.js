/* lk10-hero.js : grand hero plein écran avec logo du titre.
   À charger APRÈS le script principal : <script src="lk10-hero.js?v=1"></script> */
(function () {
  var box = document.getElementById('hero-slides-container');
  if (!box) return;
  var H = '#hero-carousel#hero-carousel ';
  var css = document.createElement('style');
  css.textContent =
    '#hero-carousel#hero-carousel{margin:16px auto 24px!important;width:94%!important;height:calc(100vh - 190px)!important;height:calc(100svh - 190px)!important;min-height:440px!important;max-height:680px!important;border-radius:22px!important;overflow:hidden!important;isolation:isolate}' +
    H + '.hero-slide::after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(to top,#151515 0,transparent 35%),linear-gradient(to right,rgba(0,0,0,.85),rgba(0,0,0,.35) 45%,transparent 70%)}' +
    H + '.hero-content{left:4%!important;bottom:12%!important;max-width:min(560px,92%)!important}' +
    H + '.lkh-une{color:var(--primary);font-size:13px;font-weight:700;margin-bottom:14px}' +
    H + '.lkh-logo{display:block;max-width:min(420px,75%);max-height:190px;margin:0 0 18px;object-fit:contain;object-position:left bottom;filter:drop-shadow(0 4px 14px rgba(0,0,0,.7));transition:max-height .5s}' +
    H + '.trailer-active .lkh-logo{max-height:110px}' +
    H + '.lkh-avec-logo .hero-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}' +
    H + '.hero-meta-row{gap:8px}' +
    H + '.hero-meta-row>span{margin:0;padding:5px 12px;border:1px solid rgba(255,255,255,.3);border-radius:8px;background:rgba(0,0,0,.35);font-size:12px}' +
    H + '.btn-play-hero{background:#fff;color:#000;border-radius:10px;box-shadow:none}' +
    H + '.btn-play-hero:hover{background:#ddd}' +
    H + '.btn-info-hero{color:#fff;border-radius:10px}' +
    H + '.hero-controls{left:auto;right:3%;transform:none;background:none;border:0}' +
    '@media(max-width:768px){' + H + '.hero-content{left:5%!important;right:5%!important;bottom:13%!important}' +
    H + '.lkh-logo{margin:0 auto 14px;max-height:120px;object-position:center bottom}' +
    H + '.hero-controls{left:50%;right:auto;transform:translateX(-50%)}}';
  document.head.appendChild(css);

  var cache = {};
  function tmdb(path) {
    return fetch('https://api.themoviedb.org/3/' + path + (path.indexOf('?') < 0 ? '?' : '&') + 'api_key=' + TMDB_API_KEY)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); }

  function trouverLogo(m) {
    if (cache[m.id]) return cache[m.id];
    var type = m.type === 'serie' ? 'tv' : 'movie';
    var id = m.tmdb_id ? Promise.resolve(m.tmdb_id) :
      tmdb('search/' + type + '?language=fr-FR&query=' + encodeURIComponent(m.title)).then(function (d) {
        /* titre identique et année proche, pour ne pas afficher le logo d'un autre film */
        var r = (d.results || []).filter(function (x) {
          var an = parseInt(x.release_date || x.first_air_date, 10);
          return norm(x.title || x.name) === norm(m.title) && (!an || !parseInt(m.year, 10) || Math.abs(an - parseInt(m.year, 10)) <= 1);
        })[0];
        return r && r.id;
      });
    cache[m.id] = id.then(function (i) {
      if (!i) return null;
      return tmdb(type + '/' + i + '/images?include_image_language=fr,en,null').then(function (d) {
        var l = d.logos || [];
        var best = ['fr', 'en', null].map(function (lang) {
          return l.filter(function (x) { return x.iso_639_1 === lang && !/\.svg$/.test(x.file_path); })[0];
        }).filter(Boolean)[0];
        return best ? 'https://image.tmdb.org/t/p/w500' + best.file_path : null;
      });
    }).catch(function () { delete cache[m.id]; return null; });
    return cache[m.id];
  }

  function habiller() {
    [].forEach.call(box.children, function (slide, i) {
      var m = heroMovies[i], c = slide.querySelector('.hero-content');
      if (!m || !c || c.dataset.lkh) return;
      c.dataset.lkh = '1';
      var une = document.createElement('div');
      une.className = 'lkh-une';
      une.textContent = 'À la une sur Ciné LK10';
      c.insertBefore(une, c.firstChild);
      var note = c.querySelector('.hero-rating');
      if (note && !(parseFloat(m.rating) > 0)) note.remove();
      if (m.year) {
        var an = document.createElement('span');
        an.textContent = m.year;
        var row = c.querySelector('.hero-meta-row');
        row.insertBefore(an, row.children[1] || null);
      }
      var btn = c.querySelector('.btn-play-hero');
      if (btn) btn.innerHTML = '<i class="fas fa-play"></i> Regarder maintenant';
      trouverLogo(m).then(function (url) {
        if (!url) return;
        var img = new Image();
        img.className = 'lkh-logo';
        img.alt = '';
        img.onload = function () {
          c.insertBefore(img, c.querySelector('.hero-title'));
          c.classList.add('lkh-avec-logo');
        };
        img.src = url;
      });
    });
  }
  new MutationObserver(habiller).observe(box, { childList: true });
  habiller();
})();
