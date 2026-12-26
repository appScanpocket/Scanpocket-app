/* Ecriture des fiches : fabrication de la fiche, des lignes de stock, des prix et des mouvements a creer (calculs purs, aucun acces a l'ecran ni au reseau) */
var LG_F = ['mg', 'em', 'cd', 'un', 'pe', 'lt'];
function nouvelIdLigne() { return Math.random().toString(36).slice(2, 8); }
function nombreOuVide(txt) { var t = String(txt == null ? '' : txt).trim(); if (t === '') return undefined; var n = Number(t.replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }
function ligneSimple(l) { return (l.mg || DEFMAG) === DEFMAG && !l.cd && !l.un && !l.pe && !l.lt; }
/* apres chaque ecriture : champs vides retires, qty = somme des departs des lignes, loc = emplacement de la premiere ligne */
function normaliserLignes(it) {
  if (!it.lg) return it;
  var a = lgArr(it).map(function (l) { var o = { id: String(l.id), q: r3(num(l.q)) }; LG_F.forEach(function (f) { var v = String(l[f] == null ? '' : l[f]).trim(); if (v) o[f] = v; }); return o; });
  if (!a.length) { delete it.lg; return it; }
  it.lg = a; it.qty = r3(a.reduce(function (s, l) { return s + l.q; }, 0)); it.loc = a[0].em || '';
  return it;
}
/* codes reconnus d'une fiche : l'actuel, les autres saisis, et l'ancien code actuel (et le code d'origine) quand ils changent */
function codesDeLaFiche(prev, ident, vals) {
  var cur = String(vals.code).trim(), alts = [], vu = {}; vu[cur] = 1;
  String(vals.alts).split(/[,;]/).forEach(function (x) { x = x.trim(); if (x && !vu[x]) { vu[x] = 1; alts.push(x); } });
  if (prev && curOf(prev) !== cur && !vu[curOf(prev)]) { alts.push(curOf(prev)); vu[curOf(prev)] = 1; }
  if (ident !== cur && !vu[ident]) { alts.push(ident); vu[ident] = 1; }
  return { cur: cur, alts: alts, tous: [cur].concat(alts) };
}
/* la fiche a enregistrer. prev = fiche actuelle (null en creation) ; lignes = [{id, mg, em, cd, un, pe, lt, q (stock de depart)}] ; moi, maintenant */
function fabriquerPiece(prev, vals, lignes, moi, maintenant) {
  var ident = prev ? prev.code : String(vals.code).trim(), c = codesDeLaFiche(prev, ident, vals);
  var mn = nombreOuVide(vals.mn), tg = nombreOuVide(vals.tg), ref = String(vals.ref).trim();
  var rec = { code: ident, cur: c.cur !== ident ? c.cur : undefined, alts: c.alts.length ? c.alts : undefined, ref: ref || undefined, desc: String(vals.desc).trim() || undefined, mn: mn, tg: tg,
    cat: String(vals.cat || '').trim() || undefined, sc: String(vals.sc || '').trim() || undefined, fam: String(vals.fam || '').trim() || undefined, fo: String(vals.fo || '').trim() || undefined,
    name: String(vals.name).trim(), qty: prev ? prev.qty : 0, loc: lignes[0].em, note: String(vals.note).trim() };
  if (lignes.length === 1 && ligneSimple(lignes[0])) rec.qty = lignes[0].q;
  else rec.lg = lignes.map(function (x) { return { id: x.id, mg: x.mg, em: x.em, cd: x.cd, un: x.un, pe: x.pe, lt: x.lt, q: x.q }; });
  rec.t = maintenant; rec.by = moi; normaliserLignes(rec);
  if (prev && !prev.del && prev.c) { rec.c = prev.c; rec.cb = prev.cb || ''; } else { rec.c = rec.t; rec.cb = moi; }
  return rec;
}
/* mouvements a creer pour les quantites changees : lignes = [{id, st0 (stock actuel), q (nouvelle quantite)}] ; simple = piece a une seule ligne sans precision */
function mouvementsDesLignes(ident, lignes, simple, inventaireId) {
  var mvs = [];
  lignes.forEach(function (x) {
    var d = r3(x.q - x.st0), ex = simple ? { saisie: x.q } : { lg: x.id, saisie: x.q };
    if (inventaireId === x.id) { ex.type = 'inventaire'; mvs.push([ident, d, ex]); } else if (d) mvs.push([ident, d, ex]);
  });
  return mvs;
}
/* piece recreee avec le code d'une piece supprimee : ses anciens mouvements restent dans le journal, on les annule pour repartir de zero.
   parLigne = { cleLigne: somme des mouvements } de ce code ; renvoie [[code, delta, extra], ...] */
var NOTE_RAZ = 'Remise à zéro : pièce recréée'; /* note des mouvements qui annulent l'ancien stock : ils ne comptent pas comme historique de la ligne */
var NOTE_CLOTURE_RAZ = 'Pièce recréée : demande clôturée';
/* mouvement ecrit automatiquement a la recreation d'une piece (remise a zero du stock, cloture d'une demande) */
function estNeutralisation(r) { var n = String(r.note || ''); return n.indexOf(NOTE_RAZ) === 0 || n.indexOf(NOTE_CLOTURE_RAZ) === 0 || n.indexOf(NOTE_LIGNE_RETIREE) === 0; }
function mouvementsRemiseAZero(ident, parLigne) {
  var mvs = [];
  Object.keys(parLigne || {}).forEach(function (k) {
    var d = r3(-(parLigne[k] || 0)); if (!d) return;
    var ex = { note: NOTE_RAZ }; if (k) ex.lg = k;
    mvs.push([ident, d, ex]);
  });
  return mvs;
}
/* idem pour les demandes encore ouvertes de l'ancienne piece : on les cloture (demandes = Journal.contexte().demandes) ; renvoie [[code, delta, extra], ...] */
function mouvementsClotureDemandes(ident, demandes, note) {
  return (demandes || []).filter(function (x) { return x.r.code === ident && OPEN[x.st]; }).map(function (x) {
    return [ident, 0, { type: 'cloture', id: x.r.id + '~c', demande: x.r.id, saisie: x.r.qty, note: note || NOTE_CLOTURE_RAZ }];
  });
}
/* ----- suppression d'une piece : chaque ligne de stock a zero et aucune demande ouverte, sinon detail + « Tout remettre a zero et supprimer » ----- */
var NOTE_SUPPRESSION = 'Suppression de l\'article : stock remis à zéro'; /* vrais mouvements d'entree ou de sortie : ne pas les ajouter a estNeutralisation */
var NOTE_CLOTURE_SUPPRESSION = 'Article supprimé';
/* bilan : { ok, lignes: [{id, libelle, stock}] (lignes non nulles, negatives comprises), demandes: [{id, qty, st}] (demandes ouvertes) } ; parLigne = Journal.contexte().parLigne[code], demandes = Journal.contexte().demandes */
function bilanSuppression(it, parLigne, demandes) {
  var ls = stocksParLigne(it, parLigne), lignes = [], dem = [];
  linesOf(it).forEach(function (l) { var q = r3(ls[l.id] || 0); if (q) lignes.push({ id: l.id, libelle: lgLabel(l), stock: q }); });
  (demandes || []).forEach(function (x) { if (x.r.code === it.code && OPEN[x.st]) dem.push({ id: x.r.id, qty: x.r.qty, st: x.st }); });
  return { ok: !lignes.length && !dem.length, lignes: lignes, demandes: dem };
}
/* mouvements de « Tout remettre a zero et supprimer » : une sortie (ou une entree si la ligne est negative) par ligne non nulle, puis la cloture de chaque demande ouverte */
function mouvementsSuppression(it, bilan, demandes) {
  var L = linesOf(it), simple = L.length === 1 && ligneSimple(L[0]);
  var mvs = mouvementsDesLignes(it.code, bilan.lignes.map(function (l) { return { id: l.id, st0: l.stock, q: 0 }; }), simple, '');
  mvs.forEach(function (m) { m[2].note = NOTE_SUPPRESSION; });
  return mvs.concat(mouvementsClotureDemandes(it.code, demandes, NOTE_CLOTURE_SUPPRESSION));
}
/* message de la fenetre quand la suppression n'est pas possible telle quelle (retours a la ligne : la fenetre les affiche) */
function texteBilanSuppression(bilan) {
  var t = 'Cet article ne peut pas être supprimé tel quel.';
  if (bilan.lignes.length) t += '\n\nStock restant :\n' + bilan.lignes.map(function (l) { return '• ' + l.libelle + ' : ' + fmt(l.stock); }).join('\n');
  if (bilan.demandes.length) t += '\n\nDemande ouverte :\n' + bilan.demandes.map(function (d) { return '• ' + fmt(num(d.qty)) + ' · ' + (RQL[d.st] || d.st); }).join('\n');
  return t;
}
/* suppression : la fiche garde ses donnees (corbeille) ; t/by = date et auteur de la suppression */
function fabriquerSuppression(it, moi, maintenant) { var o = {}; for (var f in it) o[f] = it[f]; o.del = true; o.t = maintenant; o.by = moi; o.d = maintenant; o.db = moi; return o; }
function fabriquerRestauration(it, moi, maintenant) {
  var o = {}; for (var f in it) o[f] = it[f];
  delete o.del; delete o.d; delete o.db; o.name = o.name || o.code; o.qty = num(o.qty); o.loc = o.loc || ''; o.note = o.note || ''; o.t = maintenant; o.by = moi; return o;
}
/* prix : saisie = { pa, pd, pv, tva } (textes) ; r = enregistrement actuel ({h, pv, tva}) ou null ; renvoie { n (nouvel enregistrement), changed } ou { erreur } */
function fabriquerPrix(r, saisie, aujourdhui, moi, maintenant) {
  r = r || { h: {} };
  var pa = nombreOuVide(saisie.pa), pv = nombreOuVide(saisie.pv), tv = nombreOuVide(saisie.tva), d = saisie.pd || aujourdhui;
  if ((pa !== undefined && !(pa >= 0)) || (pv !== undefined && !(pv >= 0)) || (tv !== undefined && !(tv >= 0 && tv <= 100))) return { erreur: 'Prix non enregistré : valeur invalide' };
  var n = { h: {} }, changed = false; Object.keys(r.h || {}).forEach(function (x) { n.h[x] = r.h[x]; });
  if (pa !== undefined && n.h[d] !== pa) { n.h[d] = pa; changed = true; }
  if (pv !== r.pv) changed = true; if (tv !== r.tva) changed = true;
  if (pv !== undefined) n.pv = pv; if (tv !== undefined) n.tva = tv;
  if (!changed) return { changed: false };
  if (!Object.keys(n.h).length) return { erreur: "Prix non enregistré : saisis d'abord un prix d'achat" };
  n.t = maintenant; n.by = moi; return { n: n, changed: true };
}
/* une ligne de stock peut-elle encore etre modifiee ? non des qu'elle a du stock ou un historique (pour deplacer du stock : Transferer) */
function ligneVerrouillee(l) { return !!l.saved && (num(l.st0) !== 0 || l.mv > 0); }
/* controle d'une ligne (nouvelle ou modifiee) ; autres = les autres lignes de la piece ; renvoie un message ou '' */
function controlerLigne(l, autres, nouvelle) {
  if (nouvelle && !String(l.em || '').trim()) return "Indique au moins l'emplacement de la nouvelle ligne"; /* une ligne existante peut ne pas avoir d'emplacement */
  var cle = function (x) { return [x.mg || DEFMAG, x.em, x.cd, x.un, x.pe, x.lt].map(function (v) { return String(v == null ? '' : v).trim().toLowerCase(); }).join(''); };
  if (autres.some(function (x) { return cle(x) === cle(l); })) return 'Cette ligne existe déjà (même magasin, emplacement, conditionnement, unité, péremption et lot)';
  if (l.pe && !/^\d{4}-\d{2}-\d{2}$/.test(String(l.pe).trim())) return 'Péremption : AAAA-MM-JJ';
  return '';
}
/* emplacements deja utilises dans un magasin (suggestions de la saisie) */
function emplacementsDe(pieces, magasin) {
  var o = {}; pieces.forEach(function (i) { linesOf(i).forEach(function (l) { if ((l.mg || DEFMAG) === magasin && l.em) o[l.em] = 1; }); });
  return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
}
/* ----- orthographe approximative des emplacements, conditionnements, unites et lots ----- */
/* texte compare sans accents, sans majuscules, sans espaces ni tirets ni ponctuation */
function pliageApprox(t) { return fold(t).replace(/[^a-z0-9]/g, ''); }
/* distance de Levenshtein : nombre de lettres a ajouter, retirer ou changer pour passer de a a b */
function distanceTexte(a, b) {
  var m = a.length, n = b.length, d = [], i, j;
  for (i = 0; i <= m; i++) d[i] = [i];
  for (j = 1; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
  return d[m][n];
}
/* tolerance de la comparaison floue : 1 lettre de difference, 2 pour un texte d'au moins 8 lettres */
function toleranceApprox(n) { return Math.max(1, Math.min(2, Math.floor(n / 4))); }
/* valeurs deja utilisees qui correspondent a ce qui est tape (au plus max, les meilleures d'abord ; jamais le texte identique). Accents, majuscules, espaces et tirets sont ignores.
   Rang 0 : le debut du texte ; 1 : le texte se trouve dans la valeur ; 2 : une faute de frappe sur toute la valeur ; 3 : une faute de frappe sur un de ses mots (« pallette » -> « Zone 2 - Palette P1 »).
   Moins de 2 caracteres : aucune correspondance. */
function correspondances(v, liste, max) {
  var f = pliageApprox(v); if (f.length < 2) return [];
  var unMot = fold(v).split(/[^a-z0-9]+/).filter(Boolean).length === 1; /* la faute sur un mot de la valeur ne se cherche que pour un texte d'un seul mot */
  var res = [];
  (liste || []).forEach(function (x) {
    if (x === v) return;
    var g = pliageApprox(x), rang = -1;
    if (g.indexOf(f) === 0) rang = 0; else if (g.indexOf(f) > -1) rang = 1;
    else if (f.length >= 3) {
      if (distanceTexte(f, g) <= toleranceApprox(g.length)) rang = 2;
      else if (unMot && fold(x).split(/[^a-z0-9]+/).some(function (m) { return m.length >= 3 && distanceTexte(f, m) <= toleranceApprox(m.length); })) rang = 3;
    }
    if (rang > -1) res.push({ x: x, rang: rang });
  });
  res.sort(function (a, b) { return a.rang - b.rang || a.x.localeCompare(b.x, 'fr'); });
  return res.slice(0, max || 6).map(function (r) { return r.x; });
}
/* valeurs deja utilisees pour un champ de ligne (cd, un, lt), tous magasins confondus */
function valeursDeLignes(pieces, champ) {
  var o = {}; pieces.forEach(function (i) { linesOf(i).forEach(function (l) { if (l[champ]) o[l[champ]] = 1; }); });
  return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
}
/* ce que l'ecran affiche sous un champ : { liste } = « Tu voulais dire ... ? » (valeurs existantes qui correspondent) ; { tout } = champ emplacement vide : les emplacements deja utilises ;
   { nouveau: true } = emplacement qui n'existe pas encore (la liste n'est pas vide) ; {} = rien */
function suggestionLigne(champ, valeur, existants) {
  var v = String(valeur || '').trim(), ex = existants || [];
  if (!v) return (champ === 'em' || CLASSEMENT.indexOf(champ) > -1) && ex.length ? { tout: ex.slice(0, 8) } : {};
  if (ex.indexOf(v) > -1) return {};
  var l = correspondances(v, ex, 6); if (l.length) return { liste: l };
  return champ === 'em' && ex.length ? { nouveau: true } : {};
}
/* ----- ligne de stock retiree d'une piece qui a un historique ----- */
var NOTE_LIGNE_RETIREE = 'Ligne retirée : mouvements de la ligne neutralisés';
/* Les mouvements d'une ligne retiree passeraient a la premiere ligne restante : on ecrit le mouvement inverse pour que le stock des lignes restantes ne change pas.
   prev = fiche avant ; lignes = lignes restantes (ecran) ; parLigne = { cleLigne: somme des mouvements } de la piece ; renvoie [[code, delta, extra], ...] */
function mouvementsLignesRetirees(prev, lignes, parLigne) {
  if (!prev || !lignes.length) return [];
  var avant = linesOf(prev), gardees = {}, connues = {}, S = 0, retirees;
  lignes.forEach(function (l) { gardees[l.id] = 1; }); avant.forEach(function (l) { connues[l.id] = 1; });
  retirees = avant.filter(function (l) { return !gardees[l.id]; }); if (!retirees.length) return [];
  retirees.forEach(function (l) { S += (parLigne || {})[l.id] || 0; });
  /* si la premiere ligne disparait, les mouvements sans ligne ou vers une ligne inconnue changent aussi de ligne */
  if (!gardees[avant[0].id]) Object.keys(parLigne || {}).forEach(function (k) { if (!k || !connues[k]) S += parLigne[k] || 0; });
  S = r3(S); if (!S) return [];
  return [[prev.code, r3(-S), { lg: lignes[0].id, note: NOTE_LIGNE_RETIREE }]];
}
