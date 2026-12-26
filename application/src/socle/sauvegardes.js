/* Sauvegardes et restauration (calculs purs + le module Sauvegardes qui garde les 3 dernieres copies sur l'appareil).
   Une sauvegarde = pour chaque piece : [code, nom, stock calcule, emplacement, note]. Restaurer ou importer = les quantites du fichier sont des stocks ABSOLUS,
   traduits en mouvements d'ecart (type import) ; les pieces absentes du fichier vont a la corbeille. */
function fabriquerSauvegarde(pieces, stocks, motif, maintenant) {
  return { t: maintenant, why: motif, items: pieces.map(function (i) { return [i.code, i.name, stockFrom(stocks, i), i.loc || '', i.note || '']; }) };
}
function listeDeSauvegarde(s) { return s.items.map(function (x) { return { code: x[0], name: x[1], qty: x[2], loc: x[3], note: x[4] }; }); }
/* le fichier JSON de sauvegarde */
function fichierSauvegarde(pieces, stocks, maintenant) {
  var l = pieces.map(function (i) { return { code: i.code, name: i.name, qty: stockFrom(stocks, i), loc: i.loc, note: i.note }; });
  return JSON.stringify({ app: SAUVEGARDE_APP, version: 3, exported: new Date(maintenant).toISOString(), items: l }, null, 1);
}
/* lit un fichier de sauvegarde : renvoie la liste [{ code, name, qty, loc, note }] ou null s'il est invalide */
function lireSauvegarde(texte) {
  try { var d = JSON.parse(texte), l = d.items || d; return Array.isArray(l) ? l : null; } catch (e) { return null; }
}
/* plan de restauration : list = [{ code, name, qty, loc, note }] (stocks absolus) ; pieces = fiches vivantes ; stocks = stocks calcules ({code: somme des mouvements}).
   Renvoie { fiches (a ecrire, y compris les suppressions), mouvements ([[code, ecart, extra]]), nouvelles, retirees } */
function planRestauration(list, pieces, stocks, motif, moi, maintenant) {
  var garde = {}, fiches = [], mouvements = [], nouvelles = 0, parCode = {};
  pieces.forEach(function (i) { parCode[i.code] = i; });
  list.forEach(function (x) {
    if (!x || x.code == null || x.code === '') return;
    var c = String(x.code), vieux = parCode[c], rec;
    garde[c] = 1;
    if (vieux) { rec = {}; for (var f in vieux) rec[f] = vieux[f]; rec.name = String(x.name || c); rec.loc = String(x.loc || ''); rec.note = String(x.note || ''); }
    else { nouvelles++; rec = { code: c, name: String(x.name || c), qty: 0, loc: String(x.loc || ''), note: String(x.note || ''), c: maintenant, cb: moi }; }
    rec.t = maintenant; rec.by = moi; fiches.push(rec);
    var d = r3(num(x.qty) - (vieux ? stockFrom(stocks, vieux) : 0));
    if (d) mouvements.push([c, d, { type: 'import', saisie: num(x.qty), note: motif }]);
  });
  var retirees = 0;
  pieces.forEach(function (i) { if (!garde[i.code]) { retirees++; fiches.push(fabriquerSuppression(i, moi, maintenant)); } });
  return { fiches: fiches, mouvements: mouvements, nouvelles: nouvelles, retirees: retirees };
}
/* « Tout effacer » : toutes les pieces vont a la corbeille */
function planVidage(pieces, moi, maintenant) { return pieces.map(function (i) { return fabriquerSuppression(i, moi, maintenant); }); }
/* codes de confirmation acceptes pour une action dangereuse : HHMMJJ de maintenant et des deux minutes qui precedent */
function codesConfirmation(maintenant) {
  var o = [], p = function (n) { return ('0' + n).slice(-2); };
  for (var i = 0; i < 3; i++) { var t = new Date(maintenant - i * 6e4); o.push(p(t.getHours()) + p(t.getMinutes()) + p(t.getDate())); }
  return o;
}
var Sauvegardes = (function () {
  var liste = [];
  return {
    charger: function () { return Stockage.sauvegardes().then(function (a) { liste = a.sort(function (x, y) { return y.t - x.t; }); return liste; }); },
    liste: function () { return liste; },
    /* copie des pieces et de leur stock calcule ; garde les 3 plus recentes. Renvoie vrai si une copie est faite */
    creer: function (motif) {
      var pieces = Donnees.vivantes(); if (!pieces.length) return Promise.resolve(false);
      liste.unshift(fabriquerSauvegarde(pieces, Journal.contexte().stocks, motif, Date.now())); liste = liste.slice(0, 3);
      return Stockage.ecrireSauvegardes(liste).then(function () { return true; });
    },
    /* une copie automatique par jour */
    auto: function () { return Sauvegardes.charger().then(function () { if (!liste.length || Date.now() - liste[0].t > 864e5) return Sauvegardes.creer('auto'); }); }
  };
})();
