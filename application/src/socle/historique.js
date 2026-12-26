/* Historique des mouvements d'une piece : libelles, stock apres chaque mouvement, filtre par type et tri (calculs purs) */
var HD = { t: -1, delta: -1, by: 1 }, HLAB = { t: 'Date', delta: 'Variation', by: 'Par' }, H_TRI = { c: [{ k: 't', d: -1 }] };
var HTYPES = [['entree', 'Entrées'], ['sortie', 'Sorties'], ['inventaire', 'Inventaires'], ['import', 'Imports'], ['reception', 'Réceptions'], ['demande', 'Demandes']];
var STK_T = { entree: 1, sortie: 1, inventaire: 1, import: 1, reception: 1 };
/* libelles calcules : modification « ancienne -> nouvelle » et reception « partielle » ou « complete » (cumul recu / quantite demandee) */
function libellesDemandes(lignes) {
  var q = {}, m = {}, cum = {};
  lignes.filter(function (r) { return r.type === 'demande' || r.type === 'modification' || r.type === 'reception'; }).sort(function (a, b) { return a.t - b.t; }).forEach(function (r) {
    if (r.type === 'demande') q[r.id] = Number(r.saisie) || 0;
    else if (r.type === 'modification') {
      var avant = q[r.demande]; q[r.demande] = Number(r.saisie) || 0;
      m[r.id] = 'Demande modifiée : ' + (avant === undefined ? '?' : fmt(avant)) + ' → ' + fmt(q[r.demande]) + (r.note ? ' — ' + r.note : '');
    } else {
      cum[r.demande] = r3((cum[r.demande] || 0) + (Number(r.delta) || 0));
      m[r.id] = (q[r.demande] && cum[r.demande] >= q[r.demande] ? 'Réception complète : ' : 'Réception partielle : ') + fmt(Number(r.delta) || 0) + (q[r.demande] ? ' (cumul ' + fmt(cum[r.demande]) + ' sur ' + fmt(q[r.demande]) + ')' : '');
    }
  });
  return m;
}
function libelleVariation(d) { return d > 0 ? 'Entrée +' + fmt(d) : 'Sortie −' + fmt(-d); }
function texteMouvement(r, libs) {
  var sg = r.saisie !== undefined ? r.saisie : r.compte, ec = (r.delta > 0 ? '+' : (r.delta < 0 ? '−' : '')) + fmt(Math.abs(r.delta));
  if (r.type === 'inventaire') return 'Inventaire : compté ' + fmt(Number(sg) || 0) + ' (écart ' + ec + ')';
  if (r.type === 'import') return 'Import : stock ' + fmt(Number(sg) || 0) + ' (écart ' + ec + ')' + (r.note ? ' — ' + r.note : '');
  if (r.type === 'demande') return 'Demande de ' + fmt(Number(r.saisie) || 0) + ' article(s)' + (r.note ? ' : ' + r.note : '');
  if (r.type === 'modification') return (libs && libs[r.id]) || ('Demande modifiée : ' + fmt(Number(r.saisie) || 0));
  if (r.type === 'approbation') return 'Demande approuvée (' + fmt(Number(r.saisie) || 0) + ')' + (r.note ? ' — ' + r.note : '');
  if (r.type === 'refus') return 'Demande refusée (' + fmt(Number(r.saisie) || 0) + ')' + (r.note ? ' — ' + r.note : '');
  if (r.type === 'cloture') return 'Demande clôturée (' + fmt(Number(r.saisie) || 0) + ')';
  if (r.type === 'reception') return ((libs && libs[r.id]) || ('Réception : ' + fmt(Number(r.delta) || 0))) + (r.note ? ' — ' + r.note : '');
  return libelleVariation(r.delta) + (r.note ? ' — ' + r.note : '') + (r.demande ? " (réception d'une demande)" : '');
}
/* ligne 1 d'un mouvement dans « Mes dernieres taches » et le Journal : { titre : « Sortie (4) », motif : texte apres le tiret (peut etre vide) } ; l'historique d'un article garde texteMouvement */
function typeMouvement(r, libs) {
  var sg = r.saisie !== undefined ? r.saisie : r.compte, ec = (r.delta > 0 ? '+' : (r.delta < 0 ? '−' : '')) + fmt(Math.abs(r.delta)), n = fmt(Number(r.saisie) || 0), note = r.note || '';
  if (r.type === 'inventaire') return { titre: 'Inventaire (' + fmt(Number(sg) || 0) + ')', motif: 'écart ' + ec };
  if (r.type === 'import') return { titre: 'Import : stock ' + fmt(Number(sg) || 0) + ' (écart ' + ec + ')', motif: note };
  if (r.type === 'demande') return { titre: 'Demande (' + n + ')', motif: note };
  if (r.type === 'modification') return { titre: (libs && libs[r.id]) || ('Demande modifiée : ' + n), motif: '' };
  if (r.type === 'approbation') return { titre: 'Demande approuvée (' + n + ')', motif: note };
  if (r.type === 'refus') return { titre: 'Demande refusée (' + n + ')', motif: note };
  if (r.type === 'cloture') return { titre: 'Demande clôturée (' + n + ')', motif: '' };
  if (r.type === 'reception') return { titre: (libs && libs[r.id]) || ('Réception (' + fmt(Number(r.delta) || 0) + ')'), motif: note };
  return { titre: (r.delta > 0 ? 'Entrée (' : 'Sortie (') + fmt(Math.abs(r.delta)) + ')', motif: note + (r.demande ? " (réception d'une demande)" : '') };
}
function titreMouvement(r, libs) { var t = typeMouvement(r, libs); return t.titre + (t.motif ? ' — ' + t.motif : ''); }
/* groupe d'un mouvement pour le filtre : tout ce qui n'est pas une variation de stock est une « demande » */
function groupeMouvement(r) { var t = r.type || (Number(r.delta) >= 0 ? 'entree' : 'sortie'); return STK_T[t] ? t : 'demande'; }
/* lignes de l'historique : [{ r (ligne du journal), apres (stock apres ce mouvement) }], le plus recent d'abord ; depart = stock de depart de la fiche */
function lignesHistorique(it, journal) {
  var a = journal.filter(function (r) { return r.code === it.code; }).sort(function (x, y) { return x.t - y.t; }), run = num(it.qty);
  return a.map(function (r) { run = r3(run + (Number(r.delta) || 0)); return { r: r, apres: run }; }).reverse();
}
/* filtre (types choisis) et tri ; renvoie { liste, comptes } */
function listerHistorique(rows, selection, tri) {
  var comptes = {}; rows.forEach(function (x) { var g = groupeMouvement(x.r); comptes[g] = (comptes[g] || 0) + 1; });
  var sel = selection.filter(function (k) { return comptes[k]; });
  var KF = { t: function (a, b) { return a.r.t - b.r.t; }, delta: function (a, b) { return (Number(a.r.delta) || 0) - (Number(b.r.delta) || 0); }, by: function (a, b) { return aliasDe(a.r.by || '').localeCompare(aliasDe(b.r.by || ''), 'fr'); } };
  var liste = rows.filter(function (x) { return !sel.length || sel.indexOf(groupeMouvement(x.r)) > -1; }).slice().sort(function (a, b) {
    for (var i = 0; i < tri.c.length; i++) { var r = KF[tri.c[i].k](a, b) * tri.c[i].d; if (r) return r; }
    return b.r.t - a.r.t;
  });
  return { liste: liste, comptes: comptes, selection: sel };
}
/* nouvelle selection apres un appui sur une puce de type ; multi = filtre multiple (« + ») */
function basculerType(selection, type, multi) {
  if (!type) return [];
  if (multi) return selection.indexOf(type) > -1 ? selection.filter(function (k) { return k !== type; }) : selection.concat([type]);
  return (selection.length === 1 && selection[0] === type) ? [] : [type];
}
