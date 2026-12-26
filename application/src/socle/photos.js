/* Photos : reglage (active ou non, lu dans reglages/photos) et miniatures de 96 px lues sur Firebase,
   gardees en memoire le temps de la session seulement (comme l'ancienne application). Aucun acces a l'ecran. */
var KPH = 'scanpocket_photos_v1';
/* cle Firebase d'un code (les points sont interdits dans une cle) */
function cleCode(c) { return encodeURIComponent(c).replace(/\./g, '%2E'); }
var Photos = (function () {
  var actif = ld(KPH, false) === true, mem = {}, attente = {};
  return {
    actif: function () { return actif; },
    /* lit le reglage sur le serveur ; true si la valeur a change */
    chargerReglage: function () {
      if (!Session.courante() || !navigator.onLine) return Promise.resolve(false);
      return Donnees.lireChemin('reglages/photos').then(function (v) {
        var on = !!(v && v.on);
        if (on === actif) return false;
        actif = on; sv(KPH, on); return true;
      }).catch(function () { return false; });
    },
    /* miniature d'une piece : data URL, ou '' si elle n'a pas de photo ; null si elle ne peut pas etre lue (hors ligne) */
    miniature: function (code) {
      if (mem[code] !== undefined) return Promise.resolve(mem[code]);
      if (attente[code]) return attente[code];
      if (!Session.courante() || !navigator.onLine) return Promise.resolve(null);
      attente[code] = Donnees.lireChemin('images/' + cleCode(code) + '/m').then(function (m) { mem[code] = m || ''; return mem[code]; })
        .catch(function () { return null; }).then(function (v) { delete attente[code]; return v; });
      return attente[code];
    },
    /* photo complete (data URL) ou '' ; null si elle ne peut pas etre lue */
    complete: function (code) {
      if (!Session.courante() || !navigator.onLine) return Promise.resolve(null);
      return Donnees.lireChemin('images/' + cleCode(code) + '/d').then(function (d) { return d || ''; }).catch(function () { return null; });
    },
    /* enregistre la photo d'une piece avec la fiche : etat = { d, m } (nouvelle photo) ou 'del' (retiree). Renvoie { ok, message } */
    enregistrer: function (code, etat) {
      if (!actif || !peut('photo', Roles.liste())) return Promise.resolve({ ok: true, message: '' });
      var k = cleCode(code), moi = auteurCourant();
      var p = etat === 'del' ? Donnees.ecrire('DELETE', undefined, 'images/' + k) : Donnees.ecrire('PUT', { d: etat.d, m: etat.m, t: Date.now(), by: moi }, 'images/' + k);
      return p.then(function () { delete mem[code]; return { ok: true, message: etat === 'del' ? 'Photo retirée' : 'Photo enregistrée' }; })
        .catch(function (e) { return { ok: false, message: 'Photo non enregistrée : ' + ((e && e.message) || 'réseau ou droits') }; });
    },
    /* reglage Admin : photos activees ou non. Renvoie { ok, message } */
    activer: function (on) {
      var moi = auteurCourant();
      return Donnees.ecrire('PUT', { on: on, t: Date.now(), by: moi }, 'reglages/photos').then(function () {
        actif = on; sv(KPH, on); mem = {}; return { ok: true, message: on ? 'Photos activées' : 'Photos désactivées' };
      }).catch(function () { return { ok: false, message: 'Réglage impossible (réservé aux Admin)' }; });
    },
    /* operations en masse sur le serveur */
    cles: function () { return Donnees.cles('images'); },
    lire: function (cle) { return Donnees.lireChemin('images/' + cle); },
    /* supprime ces cles (jamais le noeud images entier : les regles n'autorisent que la suppression d'UNE photo), 100 par envoi ; progression(n) apres chaque envoi, arret() vrai = on s'arrete. Renvoie { faites, echecs } */
    supprimerCles: function (cles, progression, arret) {
      var i = 0, faites = 0, echecs = 0;
      var etape = function () {
        if (arret() || i >= cles.length) return Promise.resolve();
        var up = {}; cles.slice(i, i + 100).forEach(function (k) { up[k] = null; }); i += 100;
        return Donnees.ecrire('PATCH', up, 'images').then(function () { faites += Object.keys(up).length; }).catch(function () { echecs += Object.keys(up).length; }).then(function () { progression(Math.min(i, cles.length)); return etape(); });
      };
      return etape().then(function () { mem = {}; return { faites: faites, echecs: echecs }; });
    },
    /* envoie des photos { cle: { d, m, t, by } } en un seul envoi, avec des reessais */
    ecrireLot: function (up, essais) {
      return Donnees.ecrire('PATCH', up, 'images').catch(function (e) {
        if (essais > 0) return new Promise(function (r) { setTimeout(r, 1200); }).then(function () { return Photos.ecrireLot(up, essais - 1); });
        throw e;
      });
    },
    oublier: function () { mem = {}; }
  };
})();
