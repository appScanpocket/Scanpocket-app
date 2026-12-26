/* Ecran Piece, onglet Stock : stock de chaque ligne et saisie de la quantite (calculs purs, aucun acces a l'ecran) */

/* stock de chaque ligne = stock de depart de la ligne + mouvements qui la visent ; un mouvement sans ligne (ou vers une ligne inconnue) va a la premiere ligne.
   parLigne = { cleLigne: somme des mouvements } pour cette piece (cle '' = sans ligne) */
function stocksParLigne(it, parLigne) {
  var L = linesOf(it), premiere = L[0].id, out = {};
  L.forEach(function (l) { out[l.id] = l.q; });
  Object.keys(parLigne || {}).forEach(function (k) {
    var id = (k && out[k] !== undefined) ? k : premiere;
    out[id] = r3(out[id] + (parLigne[k] || 0));
  });
  return out;
}
/* ligne choisie a l'ouverture : celle qui a le plus de stock */
function ligneParDefaut(it, ls) {
  var best = null, bq = -Infinity;
  linesOf(it).forEach(function (l) { var q = ls[l.id]; if (q !== undefined && q > bq) { bq = q; best = l.id; } });
  return best;
}
/* conditionnement, unite, peremption, lot d'une ligne */
function lgDet(l) {
  var p = [];
  if (l.cd && String(l.cd).toLowerCase() !== 'unité') p.push(l.cd);
  if (l.un && String(l.un).toLowerCase() !== 'unité' && String(l.un).toLowerCase() !== String(l.cd || '').toLowerCase()) p.push(l.un);
  if (l.pe) p.push('péremption ' + dfi(l.pe));
  if (l.lt) p.push('lot ' + l.lt);
  return p.join(' · ');
}
/* quantite apres un appui sur − ou + (jamais en dessous de 0) */
function appliquerPas(qty, sens, pas) { return Math.max(0, r3(qty + sens * (pas > 0 ? pas : 1))); }
/* texte du bouton Valider : « Valider +3 » (entree) ou « Valider −2 » (sortie) */
function libelleValider(base, qty) { var d = r3(qty - base); return d === 0 ? 'Valider' : 'Valider ' + (d > 0 ? '+' : '−') + fmt(Math.abs(d)); }
/* phrase sous la quantite */
/* phrase sous la quantite d'une ligne a l'aveugle : elle ne donne pas le stock enregistre */
var PHRASE_AVEUGLE = 'stock masqué (inventaire à l\'aveugle) : compte ce que tu vois, puis touche Inventaire';
function phraseStock(base, qty, editable) {
  var d = r3(qty - base);
  if (!editable) return 'stock de la ligne';
  if (d === 0) return 'stock enregistré : ' + fmt(base) + ' · touche + ou −, ou touche le nombre pour le taper';
  return 'stock enregistré : ' + fmt(base) + ' → ' + (d > 0 ? 'entrée +' : 'sortie −') + fmt(Math.abs(d));
}
/* cartes des lignes (donnees pour le composant) */
function cartesLignes(it, ls, prix) {
  return linesOf(it).map(function (l) {
    var q = ls[l.id] === undefined ? 0 : ls[l.id];
    return { id: l.id, em: l.em, mg: l.mg || DEFMAG, det: lgDet(l), q: q, valeur: prix ? q * prix.p : null };
  });
}
/* nombre de mouvements du journal par ligne de stock (une ligne qui en a est verrouillee ; voir plus bas ceux qui ne comptent pas) : {idLigne: n} ; un mouvement sans ligne (ou vers une ligne inconnue) compte pour la premiere */
function compterMouvements(it, journal) {
  var L = linesOf(it), ids = {}, n = {}; L.forEach(function (l) { ids[l.id] = 1; n[l.id] = 0; });
  /* ne comptent pas : les mouvements d'avant la creation de la fiche (piece supprimee puis recreee) et ceux de la remise a zero a la recreation */
  journal.forEach(function (r) { if (r.code !== it.code || (it.c && r.t < it.c) || estNeutralisation(r)) return; var id = (r.lg && ids[r.lg]) ? r.lg : L[0].id; n[id]++; });
  return n;
}
/* lignes de travail de l'ecran Piece : les lignes de la fiche avec leur stock actuel (st0), leur nombre de mouvements et q = stock de depart */
function lignesDeTravail(it, ls, journal) {
  var mv = compterMouvements(it, journal);
  return linesOf(it).map(function (l) { return { id: l.id, mg: l.mg, em: l.em, cd: l.cd, un: l.un, pe: l.pe, lt: l.lt, q: l.q, st0: ls[l.id] === undefined ? 0 : ls[l.id], mv: mv[l.id] || 0, saved: true }; });
}
/* une piece qui n'existe pas encore a une seule ligne vide (la creation ne contient que le produit) */
function ligneVideCreation() { return { id: LG0, mg: DEFMAG, em: '', cd: '', un: '', pe: '', lt: '', q: 0, st0: 0, mv: 0, saved: false }; }
/* empreinte des lignes (pour savoir si elles ont ete modifiees) */
function empreinteLignes(lignes) { return JSON.stringify(lignes.map(function (l) { return [l.id, l.mg, l.em, l.cd, l.un, l.pe, l.lt]; })); }
