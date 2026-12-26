/* Ciné LK10 — favoris TV enregistrés sur le compte (MongoDB).
   À placer à côté de server.js, puis ajouter dans server.js, juste avant app.listen(...) :
       require('./direct-favoris')(app);                                              */
const mongoose = require('mongoose');

module.exports = function (app) {
  const Favoris = mongoose.models.DirectFavori || mongoose.model('DirectFavori',
    new mongoose.Schema({ user: { type: String, unique: true }, slugs: [String] }));

  /* Le compte est vérifié par la route /api/user/profile déjà présente sur le serveur */
  async function compte(req) {
    const r = await fetch(`http://127.0.0.1:${req.socket.localPort}/api/user/profile`,
      { headers: { authorization: req.headers.authorization || '' } });
    const d = await r.json();
    return d && d.success && d.user ? String(d.user._id || d.user.id || d.user.username) : null;
  }
  const route = (action) => async (req, res) => {
    try {
      const user = await compte(req);
      if (!user) return res.status(401).json({ success: false, message: 'Non connecté' });
      await action(user, req, res);
    } catch (e) {
      console.error('direct-favoris', e);
      res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  };

  app.get('/api/direct/favoris', route(async (user, req, res) => {
    const f = await Favoris.findOne({ user }).lean();
    res.json({ success: true, existe: !!f, slugs: f ? f.slugs : [] });
  }));

  app.post('/api/direct/favoris', route(async (user, req, res) => {
    const slugs = Array.isArray(req.body && req.body.slugs)
      ? req.body.slugs.filter((s) => typeof s === 'string' && s.length <= 200).slice(0, 500) : null;
    if (!slugs) return res.status(400).json({ success: false, message: 'Liste invalide' });
    await Favoris.updateOne({ user }, { $set: { slugs } }, { upsert: true });
    res.json({ success: true });
  }));
};
