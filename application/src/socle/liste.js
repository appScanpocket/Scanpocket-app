/* Liste des pieces : recherche, filtres et tri (fonctions pures). ctx = { stocks: {code: somme mouvements}, derniers: {code: date} } */
var KSORT = 'scanpocket_sort_v1';
var DEFD = { name: 1, code: 1, loc: 1, stock: 1, t: -1 };
var SLAB = { name: 'Libellé', code: 'Code', t: 'Modifié', loc: 'Emplacement', stock: 'Stock' };
var TRI_DEFAUT = { c: [{ k: 'name', d: 1 }] };

/* tri memorise sur l'appareil (meme cle que l'ancienne application) */
function triMemorise() {
  var s = ld(KSORT, null);
  if (s && s.k) s = { c: [{ k: s.k, d: s.d || 1 }] }; /* ancien format : un seul critere */
  return (s && s.c && s.c.length) ? s : { c: [{ k: 'name', d: 1 }] };
}
function comparateur(k, d, ctx) {
  var nat = function (a, b) { a = String(a || ''); b = String(b || ''); if (!a !== !b) return a ? -1 : 1; return a.localeCompare(b, 'fr', { numeric: true }); };
  return function (a, b) {
    var r = 0;
    if (k === 'code') r = nat(a.code, b.code);
    else if (k === 't') r = majDe(a, ctx.derniers) - majDe(b, ctx.derniers);
    else if (k === 'loc') r = nat(a.loc, b.loc);
    else if (k === 'stock') r = stockFrom(ctx.stocks, a) - stockFrom(ctx.stocks, b);
    else r = String(a.name).localeCompare(String(b.name), 'fr', { numeric: true });
    if (k === 'loc' && (!a.loc || !b.loc) && !!a.loc !== !!b.loc) return r; /* sans emplacement : toujours en dernier */
    return r * d;
  };
}
/* criteres appliques dans l'ordre ; le libelle departage les egalites restantes */
function comparateurChaine(criteres, ctx) {
  var fs = criteres.map(function (x) { return comparateur(x.k, x.d, ctx); });
  return function (a, b) {
    for (var i = 0; i < fs.length; i++) { var r = fs[i](a, b); if (r) return r; }
    return String(a.name).localeCompare(String(b.name), 'fr');
  };
}
/* clic sur un bouton de tri : renvoie le nouveau tri. Sans « + » un clic remplace tout ; avec « + » un critere deja choisi passe a l'inverse, puis est retire.
   Renvoie null si 3 criteres sont deja choisis (maximum). */
function basculerTri(tri, k, multi, defs, parDefaut) {
  defs = defs || DEFD; parDefaut = parDefaut || TRI_DEFAUT; /* par defaut : le tri de la liste des pieces ; les demandes passent leurs propres sens et tri */
  var c = tri.c.map(function (x) { return { k: x.k, d: x.d }; }), ix = -1;
  for (var j = 0; j < c.length; j++) if (c[j].k === k) ix = j;
  if (!multi) {
    if (c.length === 1 && ix === 0) { c[0].d = -c[0].d; return { c: c }; }
    return { c: [{ k: k, d: defs[k] }] };
  }
  if (ix < 0) { if (c.length >= 3) return null; c.push({ k: k, d: defs[k] }); return { c: c }; }
  if (c[ix].d === defs[k]) { c[ix].d = -c[ix].d; return { c: c }; }
  c.splice(ix, 1);
  return c.length ? { c: c } : { c: parDefaut.c.map(function (x) { return { k: x.k, d: x.d }; }) };
}
/* libelle d'un bouton de tri selon le tri courant */
function libelleTri(tri, k, libelles) {
  var ix = -1; for (var j = 0; j < tri.c.length; j++) if (tri.c[j].k === k) ix = j;
  return { on: ix > -1, texte: (ix > -1 && tri.c.length > 1 ? (ix + 1) + ' ' : '') + (libelles || SLAB)[k] + (ix > -1 ? (tri.c[ix].d > 0 ? ' ▲' : ' ▼') : '') };
}
/* filtre de classement f = { cat, sc, fam, fo } (champs vides = pas de critere) : nombre de criteres, appartenance d'une piece, valeurs proposees avec leur nombre de pieces.
   categorie, sous-categorie et famille s'enchainent (chaque niveau est limite a ce qui est choisi au-dessus) ; le fournisseur est independant. */
var CLASSEMENT_VIDE = { cat: '', sc: '', fam: '', fo: '' };
function nbCriteresClassement(f) { return CLASSEMENT.filter(function (k) { return String((f || {})[k] || '').trim(); }).length; }
function pieceDansClassement(it, f) { return CLASSEMENT.every(function (k) { var v = String((f || {})[k] || '').trim(); return !v || memeTexte(it[k], v); }); }
function optionsFiltreClassement(pieces, champ, f) {
  var amont = { cat: [], sc: ['cat'], fam: ['cat', 'sc'], fo: [] }[champ], vus = {}, out = [];
  pieces.forEach(function (it) {
    var v = String(it[champ] == null ? '' : it[champ]).trim(); if (!v) return;
    if (!amont.every(function (k) { var c = String((f || {})[k] || '').trim(); return !c || memeTexte(it[k], c); })) return;
    var cle = v.toLowerCase(); if (!vus[cle]) { vus[cle] = { v: v, n: 0 }; out.push(vus[cle]); } vus[cle].n++;
  });
  return out.sort(function (a, b) { return a.v.localeCompare(b.v, 'fr'); });
}
/* filtre de statut : '' toutes, 'rup' stock nul, 'neg' stock negatif, 'cmd' a commander, 'rq' demande en cours */
function filtrerPieces(pieces, recherche, statut, ctx) {
  var q = fold(String(recherche || '').trim());
  return pieces.filter(function (i) {
    var s = stockFrom(ctx.stocks, i);
    if (statut === 'rup' && s !== 0) return false;
    if (statut === 'neg' && !(s < 0)) return false;
    if (statut === 'cmd' && !estACommander(i, s, ctx.demandes)) return false;
    if (statut === 'rq' && !demandeOuverte(ctx.demandes, i.code)) return false;
    if (statut === 'inv' && !(ctx.aCompter && ctx.aCompter[i.code])) return false; /* ligne a compter dans un inventaire en cours */
    if (ctx.classement && !pieceDansClassement(i, ctx.classement)) return false;
    return !q || texteRecherche(i).indexOf(q) > -1;
  });
}
function compterStatuts(pieces, ctx) {
  var r = { rup: 0, neg: 0, cmd: 0, rq: 0, inv: 0 };
  pieces.forEach(function (i) {
    if (ctx.aCompter && ctx.aCompter[i.code]) r.inv++;
    var s = stockFrom(ctx.stocks, i);
    if (s === 0) r.rup++; else if (s < 0) r.neg++;
    if (estACommander(i, s, ctx.demandes)) r.cmd++;
    if (demandeOuverte(ctx.demandes, i.code)) r.rq++;
  });
  return r;
}
