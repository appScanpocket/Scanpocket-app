/* Magasins : liste commune (noeud magasins du serveur), creee par un Admin ; « Principal » existe toujours.
   Le calcul (noms, controle, fiche a ecrire) est pur ; Magasins garde la liste sur l'appareil et l'ecrit sur le serveur (Admin seulement : regle du serveur). */
var KMG = 'scanpocket_mag_v1' + SFX;
/* noms de magasins proposes dans « Nouvelle ligne » : le principal d'abord, puis les autres par ordre alphabetique (calcul pur) */
function nomsDeMagasins(mags) {
  var l = mags.filter(function (m) { return !m.del && m.n !== DEFMAG; }).map(function (m) { return m.n; }).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
  return [DEFMAG].concat(l);
}
/* identifiant d'un magasin sur le serveur : son nom sans accents ni signes */
function slugMagasin(n) { return fold(n).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'm'; }
/* controle du nom d'un nouveau magasin ; renvoie un message ou '' */
function controlerMagasin(nom, mags) {
  nom = String(nom || '').trim();
  if (!nom) return 'Saisis le nom du magasin';
  if (nom.length > 80) return 'Nom trop long (80 caractères au maximum)';
  if (fold(nom) === fold(DEFMAG)) return 'Le magasin « ' + DEFMAG + ' » existe toujours';
  var id = slugMagasin(nom);
  if (mags.some(function (m) { return m.id === id && !m.del; })) return 'Ce magasin existe déjà';
  return '';
}
/* la fiche d'un nouveau magasin, ou celle d'un magasin retire (meme fiche, marquee del) */
function fabriquerMagasin(nom, moi, maintenant) { return { id: slugMagasin(nom), n: String(nom).trim(), t: maintenant, by: moi }; }
function fabriquerRetrait(m, moi, maintenant) { return { id: m.id, n: m.n, t: maintenant, by: moi, del: true }; }
var Magasins = (function () {
  var mags = ld(KMG, []); if (!Array.isArray(mags)) mags = [];
  /* ecrit la fiche sur le serveur ; en cas d'echec la liste revient a son etat d'avant. Renvoie { ok, message } */
  function ecrire(rec, avant) {
    var corps = {}; for (var f in rec) if (f !== 'id') corps[f] = rec[f];
    var place = function (r) { mags = mags.filter(function (x) { return x.id !== rec.id; }); if (r) mags.push(r); sv(KMG, mags); };
    place(rec);
    return Donnees.ecrire('PUT', corps, 'magasins/' + rec.id).then(function () { return { ok: true }; }).catch(function (e) {
      place(avant);
      return { ok: false, message: 'Magasin NON enregistré' + (/^(401|403)$/.test(e && e.message) ? ' (réservé aux Admin)' : ' (réseau ?)') };
    });
  }
  return {
    liste: function () { return nomsDeMagasins(mags); },
    /* oublie la copie locale (reinitialisation des donnees) */
    vider: function () { mags = []; del(KMG); },
    /* copie locale, puis serveur */
    charger: function () {
      if (!Session.courante() || !navigator.onLine) return Promise.resolve();
      return Donnees.lireChemin('magasins').then(function (o) {
        mags = Object.keys(o || {}).map(function (k) { var r = o[k]; if (!r || !r.n) return null; r.id = k; return r; }).filter(Boolean); sv(KMG, mags);
      }).catch(function () { /* copie locale conservee */ });
    },
    ajouter: function (nom) {
      var msg = controlerMagasin(nom, mags); if (msg) return Promise.resolve({ ok: false, message: msg });
      var rec = fabriquerMagasin(nom, auteurCourant(), Date.now()), avant = mags.filter(function (x) { return x.id === rec.id; })[0];
      return ecrire(rec, avant).then(function (r) { if (r.ok) r.message = 'Magasin ajouté'; return r; });
    },
    /* retire un magasin de la liste (les lignes de stock qui l'utilisent gardent leur magasin) */
    retirer: function (nom) {
      var m = mags.filter(function (x) { return x.n === nom && !x.del; })[0];
      if (!m) return Promise.resolve({ ok: false, message: 'Magasin introuvable' });
      return ecrire(fabriquerRetrait(m, auteurCourant(), Date.now()), m).then(function (r) { if (r.ok) r.message = 'Magasin retiré'; return r; });
    }
  };
})();
