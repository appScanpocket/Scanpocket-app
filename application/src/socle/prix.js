/* Prix d'achat : lus dans prix (sous l'environnement), reserves aux roles qui voient les prix. Garde sur l'appareil.
   Historique par piece : { h: { 'AAAA-MM-JJ': prix } } ; le prix en vigueur est le plus recent a la date voulue. */
var KPX = 'scanpocket_prix_v1' + SFX;
var Prix = (function () {
  var px = {}, ecoutes = [];
  function prevenir() { ecoutes.forEach(function (f) { f(); }); }
  function historique(code) { var r = px[cleCode(code)]; if (!r || !r.h) return []; return Object.keys(r.h).sort().reverse().map(function (d) { return { d: d, p: Number(r.h[d]) }; }); }
  return {
    surChangement: function (f) { ecoutes.push(f); },
    /* charge la copie locale (si le role voit les prix), puis le serveur */
    charger: function (roles) {
      if (!peut('prix', roles)) { if (Object.keys(px).length) { px = {}; del(KPX); } return Promise.resolve(); }
      if (!Object.keys(px).length) { var c = ld(KPX, null); if (c) { px = c; prevenir(); } }
      if (!navigator.onLine || !Session.courante()) return Promise.resolve();
      return Donnees.lireChemin('prix').then(function (o) { px = o || {}; sv(KPX, px); prevenir(); }).catch(function () { /* copie locale conservee */ });
    },
    oublier: function () { px = {}; del(KPX); },
    /* enregistrement complet d'une piece (historique h, prix de vente pv, TVA tva) ou null */
    fiche: function (code) { return px[cleCode(code)] || null; },
    /* historique des prix d'une piece, le plus recent d'abord : [{ d, p }] */
    historique: function (code) { return historique(code); },
    /* enregistre le prix avec la fiche : le prix du jour s'ajoute a l'historique s'il change. Renvoie { ok, message } */
    enregistrer: function (code, saisie) {
      var k = cleCode(code), ancien = px[k], moi = auteurCourant();
      var r = fabriquerPrix(ancien, saisie, todayIso(), moi, Date.now());
      if (r.erreur) return Promise.resolve({ ok: false, message: r.erreur });
      if (!r.changed) return Promise.resolve({ ok: true, message: '' });
      px[k] = r.n; sv(KPX, px); prevenir();
      return Donnees.ecrire('PUT', r.n, 'prix/' + k).then(function () { return { ok: true, message: 'Prix enregistré' }; }).catch(function (e) {
        if (ancien) px[k] = ancien; else delete px[k]; sv(KPX, px); prevenir();
        return { ok: false, message: 'Prix NON enregistré' + (e && e.message ? ' (' + e.message + ')' : '') };
      });
    },
    /* import de prix (fichier) : jobs = [{ code, px: { pa, pv, tva } }] ; ecrit seulement ce qui change, 10 a la fois. Renvoie { ok, ko } */
    importer: function (jobs) {
      var moi = auteurCourant();
      var plan = planPrixImport(jobs, function (c) { return px[cleCode(c)] || null; }, todayIso(), moi, Date.now()), ko = 0, i = 0;
      var lot = function () {
        var part = plan.slice(i, i + 10); i += 10; if (!part.length) return Promise.resolve();
        return Promise.all(part.map(function (x) {
          return Donnees.ecrire('PUT', x.rec, 'prix/' + cleCode(x.code)).then(function () { px[cleCode(x.code)] = x.rec; }).catch(function () { ko++; });
        })).then(lot);
      };
      return lot().then(function () { sv(KPX, px); prevenir(); return { ok: plan.length - ko, ko: ko }; });
    },
    /* prix en vigueur a la date iso : { d, p } ou null */
    en: function (code, iso) { var h = historique(code); for (var i = 0; i < h.length; i++) if (h[i].d <= iso) return h[i]; return null; }
  };
})();
