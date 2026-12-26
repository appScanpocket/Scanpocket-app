/* Demandes de pieces : ce sont des lignes du journal (demande, modification, approbation|refus id~d, cloture id~c, receptions).
   Tout est calcule a partir du journal, en fonctions pures (aucun acces a l'ecran ni au reseau). */
var OPEN = { attente: 1, approuvee: 1, partielle: 1 };
function rqStatus(r, dec, clo, got) {
  if (clo && !dec) return 'cloturee';
  if (!dec) return 'attente';
  if (dec.statut === 'refusee') return 'refusee';
  if (clo) return 'cloturee';
  if (got >= r.qty) return 'recue';
  if (got > 0) return 'partielle';
  return 'approuvee';
}
/* toutes les demandes, la plus recente d'abord : { r: {id, code, qty, note, by, t, lg}, dec, clo, got, recs, st, over } */
function calculerDemandes(lignes) {
  var dem = [], dm = {}, cm = {}, got = {}, md = {}, rcs = {}, lastR = {}, lastMv = {};
  lignes.forEach(function (m) {
    if (m.demande && (!lastR[m.demande] || m.t > lastR[m.demande])) lastR[m.demande] = m.t;
    if ((m.type === 'entree' || m.type === 'sortie' || m.type === 'inventaire' || m.type === 'import') && (!lastMv[m.code] || m.t > lastMv[m.code])) lastMv[m.code] = m.t;
    if (m.type === 'demande') dem.push(m);
    else if (m.type === 'approbation' || m.type === 'refus') dm[m.demande] = { statut: m.type === 'refus' ? 'refusee' : 'approuvee', motif: m.note, by: m.by, t: m.t };
    else if (m.type === 'cloture') cm[m.demande] = { by: m.by, t: m.t };
    else if (m.type === 'modification') { (md[m.demande] = md[m.demande] || []).push(m); }
    else if (m.type === 'reception') { got[m.demande] = r3((got[m.demande] || 0) + (Number(m.delta) || 0)); (rcs[m.demande] = rcs[m.demande] || []).push(m); }
  });
  return dem.map(function (m) {
    var r = { id: m.id, code: m.code, qty: Number(m.saisie) || 0, note: m.note, by: m.by, t: m.t, lg: m.lg, mods: 0 }, g = got[m.id] || 0;
    /* quantite et commentaire en vigueur = ceux de la modification la plus recente */
    var ml = (md[m.id] || []).sort(function (x, y) { return x.t - y.t; });
    if (ml.length) { var lm = ml[ml.length - 1]; r.qty = Number(lm.saisie) || 0; r.note = lm.note; r.mods = ml.length; if (lm.lg) r.lg = lm.lg; }
    var lt = Math.max(m.t, lastR[m.id] || 0);
    return { r: r, dec: dm[m.id], clo: cm[m.id], got: g, recs: (rcs[m.id] || []).sort(function (p, q) { return p.t - q.t; }), st: rqStatus(r, dm[m.id], cm[m.id], g), over: (lastMv[m.code] || 0) > lt };
  }).sort(function (x, y) { return y.r.t - x.r.t; });
}
/* la demande en cours (en attente, approuvee ou partiellement recue) d'une piece, ou null */
function demandeOuverte(demandes, code) {
  for (var i = 0; i < demandes.length; i++) if (demandes[i].r.code === code && OPEN[demandes[i].st]) return demandes[i];
  return null;
}
/* seuil et besoin de commande */
function lowQ(it, st) { if (!it || it.mn === undefined || it.mn === null || it.mn === '') return false; var m = Number(it.mn); return isFinite(m) && st <= m; }
function cibleOf(it) { var m = Number(it.mn), c = it.tg === undefined || it.tg === null || it.tg === '' ? NaN : Number(it.tg); return isFinite(c) && c >= m ? c : m; }
function lowCalc(it, tot, demandes) {
  var pend = 0; (demandes || []).forEach(function (x) { if (x.r.code === it.code && OPEN[x.st]) pend += Math.max(0, x.r.qty - x.got); }); pend = r3(pend);
  var low = lowQ(it, tot), need = low ? Math.max(1, r3(cibleOf(it) - tot)) : 0;
  return { low: low, need: need, pend: pend, order: low ? Math.max(0, r3(need - pend)) : 0 };
}
/* droits sur une demande (roles + adresse de la personne connectee) */
function peutReceptionner(x, roles, moi) { return peut('receive', roles) || (peut('receivemine', roles) && String(x.r.by) === moi); }
function peutModifierDemande(x, roles, moi) { return x.st === 'attente' && peut('stock', roles) && (peut('decide', roles) || String(x.r.by) === moi); }
function modeDemande(x, roles, moi) {
  if (x.st === 'attente' && peut('decide', roles)) return 'decide';
  if ((x.st === 'approuvee' || x.st === 'partielle') && peutReceptionner(x, roles, moi)) return 'receive';
  return '';
}
/* une piece est « a commander » : sous son seuil, un besoin non couvert et aucune demande en cours (les autres pieces sous le seuil sont « deja demandees ») */
function estACommander(it, stock, demandes) {
  if (!lowQ(it, stock)) return false;
  var k = lowCalc(it, stock, demandes);
  return k.order > 0 && !k.pend;
}
/* lignes de l'ecran « Pieces a commander » : toutes les pieces sous leur seuil, avec leur calcul ; a = a commander, d = deja demandees (nom croissant) */
function lignesACommander(pieces, stocks, demandes) {
  var toutes = pieces.filter(function (i) { return lowQ(i, stockFrom(stocks, i)); }).map(function (i) { var st = stockFrom(stocks, i); return { it: i, st: st, k: lowCalc(i, st, demandes) }; });
  var a = toutes.filter(function (r) { return r.k.order > 0 && !r.k.pend; });
  var d = toutes.filter(function (r) { return a.indexOf(r) < 0; }).sort(function (x, y) { return String(x.it.name).localeCompare(String(y.it.name), 'fr'); });
  return { total: toutes.length, a: a, d: d };
}
/* les lignes a commander regroupees par fournisseur (ordre alphabetique, casse ignoree, « sans fournisseur » en dernier) : [{ fo (texte ou ''), cle, lignes }] */
function grouperParFournisseur(lignes) {
  var g = {}, ordre = [];
  lignes.forEach(function (r) {
    var fo = String(r.it.fo || '').trim(), cle = fo.toLowerCase();
    if (!g[cle]) { g[cle] = { fo: fo, cle: cle, lignes: [] }; ordre.push(cle); }
    g[cle].lignes.push(r);
  });
  return ordre.map(function (c) { return g[c]; }).sort(function (x, y) { return !x.fo !== !y.fo ? (x.fo ? -1 : 1) : x.fo.localeCompare(y.fo, 'fr'); });
}

/* ----- Liste des demandes : visibilite, recherche, filtre de statut et tri (calculs purs) ----- */
var RQD = { st: 1, name: 1, by: 1, qty: -1, t: -1 }, RQLAB = { st: 'Statut', name: 'Article', by: 'Demandeur', qty: 'Quantité', t: 'Date' };
var RQ_TRI = { c: [{ k: 't', d: -1 }] };
var RQ_ORDRE = { attente: 0, approuvee: 1, partielle: 1, recue: 2, refusee: 2, cloturee: 2 };
var RQ_STATUTS = ['attente', 'approuvee', 'partielle', 'recue', 'refusee', 'cloturee'];
/* nom a afficher pour un auteur (le code de by / cb / db) : son alias dans l'annuaire ; un code absent de l'annuaire s'affiche TEL QUEL (le code), une valeur vide reste vide ; aucun repli */
function aliasDe(auteur) {
  if (auteur == null) return '';
  var a = aliasDansAnnuaire(Annuaire.lire(), auteur);
  return a !== undefined ? a : String(auteur);
}
/* qui peut decider voit toutes les demandes, les autres seulement les leurs */
function demandesVisibles(demandes, roles, moi) {
  return peut('decide', roles) ? demandes : demandes.filter(function (x) { return String(x.r.by) === moi; });
}
/* nomPiece(code) = nom de la piece ; renvoie { visibles, trouvees (apres recherche), comptes {statut: n}, liste (apres filtre et tri), statut (remis a '' s'il n'a plus de demande) } */
function listerDemandes(demandes, roles, moi, nomPiece, recherche, statut, tri) {
  var visibles = demandesVisibles(demandes, roles, moi), q = fold(String(recherche || '').trim());
  var trouvees = visibles.filter(function (x) {
    return !q || fold([nomPiece(x.r.code), x.r.code, aliasDe(x.r.by), x.r.note || '', RQL[x.st], (x.dec && x.dec.motif) || ''].join(' ')).indexOf(q) > -1;
  });
  var comptes = {}; trouvees.forEach(function (x) { comptes[x.st] = (comptes[x.st] || 0) + 1; });
  if (statut && !comptes[statut]) statut = '';
  var KF = {
    st: function (a, b) { return RQ_ORDRE[a.st] - RQ_ORDRE[b.st]; },
    name: function (a, b) { return String(nomPiece(a.r.code)).localeCompare(String(nomPiece(b.r.code)), 'fr'); },
    by: function (a, b) { return aliasDe(a.r.by).localeCompare(aliasDe(b.r.by), 'fr'); },
    qty: function (a, b) { return a.r.qty - b.r.qty; }, t: function (a, b) { return a.r.t - b.r.t; }
  };
  var liste = trouvees.filter(function (x) { return !statut || x.st === statut; }).sort(function (a, b) {
    for (var i = 0; i < tri.c.length; i++) { var r = KF[tri.c[i].k](a, b) * tri.c[i].d; if (r) return r; }
    return b.r.t - a.r.t;
  });
  return { visibles: visibles, trouvees: trouvees, comptes: comptes, liste: liste, statut: statut };
}
/* bouton d'une ligne de la liste : Consulter (a approuver), Réceptionner (approuvee), Modifier (ma demande en attente), ou rien */
function actionDemande(x, roles, moi) {
  var m = modeDemande(x, roles, moi);
  if (m === 'decide') return { action: 'decide', libelle: 'Consulter' };
  if (m === 'receive') return { action: 'receive', libelle: 'Réceptionner' };
  if (peutModifierDemande(x, roles, moi)) return { action: 'edit', libelle: 'Modifier' };
  return null;
}
