/* Repères du système externe : « importé le … » ou « mis à jour le … ». Ils servent de point de départ au rapport « Écarts depuis un repère ».
   Stockes dans le noeud ext de l'espace de donnees ; lecture Admin / SuperUser / SecurityOfficer, ecriture Admin / SuperUser (un repere ne se modifie pas). */
var LIBELLE_REPERE = { import: 'Import du système externe', maj: 'Système externe mis à jour' };
function dateHeure(t) { var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
/* le repere le plus recent d'un type (liste triee du plus recent au plus ancien) ou undefined */
function dernierRepere(liste, kind) { return liste.filter(function (x) { return x.kind === kind; })[0]; }
/* la fiche d'un nouveau repere */
function fabriquerRepere(kind, note, fichier, n, moi, maintenant) {
  var o = { t: maintenant, by: moi, kind: kind };
  if (note) o.note = note; if (fichier) o.file = fichier; if (n !== undefined) o.n = n;
  return o;
}
var Reperes = (function () {
  var liste = [];
  return {
    liste: function () { return liste; },
    /* oublie la liste (reinitialisation des donnees) */
    vider: function () { liste = []; },
    /* lit les reperes sur le serveur (le plus recent d'abord) ; liste vide si la lecture est refusee */
    charger: function () {
      return Donnees.lireChemin('ext').then(function (o) {
        liste = Object.keys(o || {}).map(function (k) { var x = o[k]; x.id = k; return x; }).sort(function (a, b) { return b.t - a.t; });
        return liste;
      }).catch(function () { liste = []; return liste; });
    },
    /* ajoute un repere ; renvoie { ok, message } */
    ajouter: function (kind, note, fichier, n) {
      var id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), o = fabriquerRepere(kind, note, fichier, n, auteurCourant(), Date.now());
      return Donnees.ecrire('PUT', o, 'ext/' + id).then(function () { var x = { id: id }; for (var k in o) x[k] = o[k]; liste.unshift(x); return { ok: true, message: 'Repère enregistré' }; })
        .catch(function () { return { ok: false, message: 'Enregistrement impossible (réservé aux SuperUser et Admin)' }; });
    }
  };
})();
