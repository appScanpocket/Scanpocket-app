/* Calculs des rapports du journal (fonctions pures, aucun acces a l'ecran ni au reseau).
   Chaque rapport renvoie { titre, resume, tables: [{ entetes, lignes, total }], vide, note, exportEntete, exportLignes, fichier, lot }.
   Une cellule est un texte, ou { t, s } (titre et petite ligne dessous), ou { g } (en gras) : l'affichage est dans composants/rapports.js.
   lignes = lignes du journal ; trouver(code) = fiche vivante ou undefined ; P = periode(d1, d2). */
var LIMITE_RAPPORT = 300;
function signe(x) { return (x > 0 ? '+' : '') + fmt(x); }
function virgule(x) { return String(x).replace('.', ','); }
function dateLocale(t) { var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
/* periode saisie (AAAA-MM-JJTHH:MM, vide = sans limite) */
function periode(d1, d2) {
  var texte = function (v) { return v ? dateHeure(new Date(v).getTime()) : ''; };
  return { t1: d1 ? new Date(d1).getTime() : 0, t2: d2 ? new Date(d2).getTime() + 59999 : Infinity, txt: (d1 || d2) ? 'du ' + (texte(d1) || '…') + ' au ' + (texte(d2) || '…') : 'toute la période' };
}
/* periode par defaut : les 30 derniers jours, de minuit a maintenant */
function periodeParDefaut(maintenant) {
  var d = new Date(maintenant); d.setDate(d.getDate() - 30); d.setHours(0, 0, 0, 0);
  return { d1: dateLocale(d.getTime()), d2: dateLocale(maintenant) };
}
/* classement d'un mouvement = son type ; le motif saisi (note « Motif : … ») n'est qu'un complement facultatif */
var MOTIFS_RAPPORT = ['Entrée', 'Sortie', 'Inventaire', 'Réception', 'Transfert', 'Import'];
function motifDeMouvement(m) {
  if (String(m.note || '').indexOf('Transfert') === 0) return 'Transfert';
  return { reception: 'Réception', inventaire: 'Inventaire', import: 'Import', entree: 'Entrée', sortie: 'Sortie' }[m.type] || m.type;
}
function motifLibre(m) { var n = String(m.note || ''); return n.indexOf('Motif : ') === 0 ? n.slice(8) : ''; }
function ligneDe(it, id) { var ls = linesOf(it); return ls.filter(function (l) { return l.id === id; })[0] || ls[0]; }
function sousTitre(it, l) { return curOf(it) + (lgMulti(it) ? ' · ' + lgLabel(l) : ''); }
function enSortie(res, tables, vide, note) { res.tables = tables; res.vide = vide; res.note = note || ''; return res; }

/* mouvements par motif : un tableau recapitulatif par motif, puis le detail */
function rapportMotifs(lignes, trouver, P, motif) {
  var L = lignes.filter(function (m) {
    var d = Number(m.delta) || 0;
    if (!(d || m.type === 'inventaire') || m.t < P.t1 || m.t > P.t2 || !trouver(m.code)) return false;
    if (!motif) return true;
    if (motif === '__none') return !motifLibre(m) && (m.type === 'entree' || m.type === 'sortie') && motifDeMouvement(m) !== 'Transfert';
    if (motif === 'Autre') return !!motifLibre(m);
    return motifDeMouvement(m) === motif;
  }).sort(function (a, b) { return b.t - a.t; }).map(function (m) {
    var it = trouver(m.code);
    return { m: m, it: it, l: ligneDe(it, m.lg), mo: motifDeMouvement(m), fr: motifLibre(m), d: Number(m.delta) || 0, cpt: m.type === 'inventaire' ? Number(m.saisie !== undefined ? m.saisie : m.compte) : undefined };
  });
  var S = {}; L.forEach(function (x) { var s = S[x.mo] = S[x.mo] || { n: 0, p: 0, q: 0 }; s.n++; if (x.d > 0) s.p = r3(s.p + x.d); else s.q = r3(s.q + x.d); });
  var recap = Object.keys(S).sort().map(function (k) { return [k, String(S[k].n), S[k].p ? signe(S[k].p) : '', S[k].q ? fmt(S[k].q) : '']; });
  var detail = L.slice(0, LIMITE_RAPPORT).map(function (x) {
    return [dateHeure(x.m.t), { t: x.it.name, s: sousTitre(x.it, x.l) }, x.cpt !== undefined ? { t: 'compté ' + fmt(x.cpt), s: 'écart ' + (x.d ? signe(x.d) : '0') } : { g: signe(x.d) }, { t: x.mo, s: x.fr }, aliasDe(x.m.by || '')];
  });
  var res = { titre: 'Mouvements par motif ' + P.txt, resume: L.length + ' mouvement(s) ' + P.txt + (motif ? ' · ' + (motif === '__none' ? 'sans motif' : motif === 'Autre' ? 'avec motif (Autre)' : '« ' + motif + ' »') : ''),
    exportEntete: ['Date', 'Article', 'Code', 'Ligne', 'Mouvement', 'Variation', 'Compté', 'Motif', 'Par'], fichier: 'rapport-motifs' };
  res.exportLignes = L.map(function (x) { return [dateHeure(x.m.t), x.it.name, curOf(x.it), lgMulti(x.it) ? lgLabel(x.l) : '', x.mo, virgule(x.d), x.cpt !== undefined ? virgule(x.cpt) : '', x.fr, aliasDe(x.m.by || '')]; });
  return enSortie(res, L.length ? [{ entetes: ['Mouvement', 'Nombre', 'Entrées', 'Sorties'], lignes: recap }, { entetes: ['Date', 'Article / ligne', 'Variation', 'Mouvement · motif', 'Par'], lignes: detail }] : [], 'Aucun mouvement.',
    L.length > LIMITE_RAPPORT ? 'Les ' + LIMITE_RAPPORT + ' plus récents sont affichés ; l\'export contient tout.' : '');
}
/* inventaires : un comptage par ligne (attendu, compte, ecart) ; dernier = seulement le dernier comptage de chaque ligne.
   lot = lignes CODE-BARRES.QUANTITE (le dernier comptage de chaque ligne, emplacement ajoute pour une piece a plusieurs lignes) */
function rapportInventaires(lignes, trouver, P, dernier) {
  var X = lignes.filter(function (m) { return m.type === 'inventaire' && m.t >= P.t1 && m.t <= P.t2 && trouver(m.code); }).sort(function (a, b) { return a.t - b.t; }).map(function (m) {
    var it = trouver(m.code), l = ligneDe(it, m.lg), d = Number(m.delta) || 0, sg = Number(m.saisie !== undefined ? m.saisie : m.compte);
    return { m: m, it: it, l: l, cpt: sg, att: r3(sg - d), d: d };
  }).filter(function (x) { return isFinite(x.cpt); });
  var derniers = {}; X.forEach(function (x) { derniers[x.it.code + '|' + x.l.id] = x; });
  var lot = Object.keys(derniers).map(function (k) { return derniers[k]; }).sort(function (a, b) { return a.m.t - b.m.t; }).map(function (x) { return curOf(x.it) + '.' + virgule(x.cpt) + (lgMulti(x.it) && x.l.em ? '.' + x.l.em : ''); });
  if (dernier) X = Object.keys(derniers).map(function (k) { return derniers[k]; });
  X.sort(function (a, b) { return b.m.t - a.m.t; });
  var lignesEcran = X.slice(0, LIMITE_RAPPORT).map(function (x) { return [dateHeure(x.m.t), { t: x.it.name, s: sousTitre(x.it, x.l) }, fmt(x.att), { g: fmt(x.cpt) }, x.d ? signe(x.d) : '0', aliasDe(x.m.by || '')]; });
  var res = { titre: 'Inventaires ' + P.txt, resume: X.length + ' comptage(s) ' + P.txt + (dernier ? ' · dernier comptage de chaque ligne' : ''), lot: lot, fichier: 'rapport-inventaires',
    exportEntete: ['Date et heure', 'Référence', 'Code-barres', 'Nom', 'Magasin', 'Emplacement', 'Conditionnement', 'Unité', 'Péremption', 'Lot', 'Attendu', 'Compté', 'Écart', 'Par'] };
  res.exportLignes = X.map(function (x) { return [dateHeure(x.m.t), x.it.ref || '', curOf(x.it), x.it.name, x.l.mg, x.l.em, x.l.cd, x.l.un, afficherPeremption(x.l.pe), x.l.lt, virgule(x.att), virgule(x.cpt), virgule(x.d), aliasDe(x.m.by || '')]; });
  return enSortie(res, X.length ? [{ entetes: ['Date', 'Article / ligne', 'Attendu', 'Compté', 'Écart', 'Par'], lignes: lignesEcran }] : [], 'Aucun inventaire sur cette période.', X.length > LIMITE_RAPPORT ? 'Les ' + LIMITE_RAPPORT + ' plus récents sont affichés ; l\'export contient tout.' : '');
}
/* transferts : une ligne par sortie « Transfert vers … » du journal */
function rapportTransferts(lignes, trouver, P) {
  var L = lignes.filter(function (m) { return m.type === 'sortie' && String(m.note || '').indexOf('Transfert vers ') === 0 && m.t >= P.t1 && m.t <= P.t2 && trouver(m.code); }).sort(function (a, b) { return b.t - a.t; });
  var donnees = L.map(function (m) {
    var it = trouver(m.code), l = ligneDe(it, m.lg), reste = String(m.note).slice('Transfert vers '.length).split(' — ');
    return { m: m, it: it, l: l, vers: reste[0], com: reste.slice(1).join(' — '), q: -Number(m.delta) };
  });
  var res = { titre: 'Transferts entre magasins ' + P.txt, resume: L.length + ' transfert(s) ' + P.txt, fichier: 'rapport-transferts', exportEntete: ['Date', 'Article', 'Code', 'De', 'Vers', 'Quantité', 'Commentaire', 'Par'] };
  res.exportLignes = donnees.map(function (x) { return [dateHeure(x.m.t), x.it.name, curOf(x.it), lgLabel(x.l), x.vers, virgule(x.q), x.com, aliasDe(x.m.by || '')]; });
  var ecran = donnees.slice(0, LIMITE_RAPPORT).map(function (x) { return [dateHeure(x.m.t), { t: x.it.name, s: curOf(x.it) }, lgLabel(x.l), x.vers, { g: fmt(x.q) }, x.com, aliasDe(x.m.by || '')]; });
  return enSortie(res, L.length ? [{ entetes: ['Date', 'Article', 'De', 'Vers', 'Quantité', 'Commentaire', 'Par'], lignes: ecran }] : [], 'Aucun transfert.');
}
/* demandes de la periode : statut, recu, delais ; demandes = calculerDemandes */
function rapportDemandes(demandes, trouver, P) {
  var jours = function (a, b) { return fmt(Math.round((b - a) / 864e5 * 10) / 10); };
  var X = demandes.filter(function (x) { return x.r.t >= P.t1 && x.r.t <= P.t2; }).sort(function (a, b) { return b.r.t - a.r.t; }), S = {};
  X.forEach(function (x) { S[RQL[x.st]] = (S[RQL[x.st]] || 0) + 1; });
  var donnees = X.map(function (x) {
    var it = trouver(x.r.code), reste = Math.max(0, r3(x.r.qty - x.got));
    return { x: x, nom: it ? it.name : x.r.code, reste: reste, dd: x.dec ? jours(x.r.t, x.dec.t) : '', dr: (x.recs && x.recs.length) ? jours(x.r.t, x.recs[x.recs.length - 1].t) : '' };
  });
  var res = { titre: 'Demandes et réceptions ' + P.txt, resume: X.length + ' demande(s) ' + P.txt + ' · ' + Object.keys(S).map(function (k) { return k + ' : ' + S[k]; }).join(' · '), fichier: 'rapport-demandes',
    exportEntete: ['Date', 'Article', 'Code', 'Demandeur', 'Demandé', 'Statut', 'Reçu', 'Reste', 'Délai décision (jours)', 'Délai dernière réception (jours)'] };
  res.exportLignes = donnees.map(function (d) { return [dateHeure(d.x.r.t), d.nom, d.x.r.code, aliasDe(d.x.r.by || ''), virgule(d.x.r.qty), RQL[d.x.st], virgule(d.x.got), virgule(d.reste), virgule(d.dd), virgule(d.dr)]; });
  var ecran = donnees.slice(0, LIMITE_RAPPORT).map(function (d) { return [dateHeure(d.x.r.t), { g: d.nom }, aliasDe(d.x.r.by || ''), fmt(d.x.r.qty), RQL[d.x.st], fmt(d.x.got), fmt(d.reste), d.dd, d.dr]; });
  return enSortie(res, X.length ? [{ entetes: ['Date', 'Article', 'Demandeur', 'Demandé', 'Statut', 'Reçu', 'Reste', 'Décision (j)', 'Réception (j)'], lignes: ecran }] : [], 'Aucune demande.');
}
/* activite : nombre de mouvements par personne et par type */
function rapportActivite(lignes, P) {
  var S = {};
  lignes.forEach(function (m) {
    if (!(m.t >= P.t1 && m.t <= P.t2)) return;
    var k = aliasDe(m.by || '?'), s = S[k] = S[k] || { n: 0, entree: 0, sortie: 0, inventaire: 0, demande: 0, decision: 0, reception: 0, import: 0 };
    s.n++; var ty = (m.type === 'approbation' || m.type === 'refus') ? 'decision' : m.type; if (s.hasOwnProperty(ty)) s[ty]++;
  });
  var ks = Object.keys(S).sort(function (a, b) { return S[b].n - S[a].n; }), tot = ks.reduce(function (a, k) { return a + S[k].n; }, 0);
  var colonnes = function (k) { var s = S[k]; return [s.entree, s.sortie, s.inventaire, s.demande, s.decision, s.reception, s.import]; };
  var res = { titre: 'Activité par personne ' + P.txt, resume: tot + ' mouvement(s) ' + P.txt + ' · ' + ks.length + ' personne(s)', fichier: 'rapport-activite',
    exportEntete: ['Personne', 'Mouvements', 'Entrées', 'Sorties', 'Inventaires', 'Demandes', 'Décisions', 'Réceptions', 'Imports'] };
  res.exportLignes = ks.map(function (k) { return [k, S[k].n].concat(colonnes(k)); });
  return enSortie(res, ks.length ? [{ entetes: res.exportEntete, lignes: ks.map(function (k) { return [k, { g: String(S[k].n) }].concat(colonnes(k).map(String)); }) }] : [], 'Aucune activité.');
}
/* ecarts depuis un repere : stock de chaque ligne au repere (t0), mouvements depuis, stock actuel ; tout = aussi les lignes sans ecart */
function rapportEcarts(lignes, pieces, repere, tout) {
  var idx = {};
  pieces.forEach(function (it) {
    var L = linesOf(it), e = { it: it, d0: L[0].id, lignes: {} }; idx[it.code] = e;
    L.forEach(function (l) { e.lignes[l.id] = { l: l, at: l.q, now: l.q, ent: 0, sor: 0, aut: 0, mo: {} }; });
  });
  lignes.forEach(function (m) {
    var e = idx[m.code]; if (!e) return;
    var d = Number(m.delta) || 0; if (!d) return;
    var r = e.lignes[(m.lg && e.lignes[m.lg]) ? m.lg : e.d0];
    r.now = r3(r.now + d);
    if (m.t <= repere.t) { r.at = r3(r.at + d); return; }
    if (m.type === 'inventaire' || m.type === 'import') r.aut = r3(r.aut + d); else if (d > 0) r.ent = r3(r.ent + d); else r.sor = r3(r.sor + d);
    var mo = motifDeMouvement(m); r.mo[mo] = r3((r.mo[mo] || 0) + d);
  });
  var rows = [];
  Object.keys(idx).forEach(function (c) { var e = idx[c]; Object.keys(e.lignes).forEach(function (id) {
    var r = e.lignes[id]; if (!tout && r.now === r.at) return;
    rows.push({ it: e.it, l: r.l, at: r.at, ent: r.ent, sor: r.sor, aut: r.aut, now: r.now, ecart: r3(r.now - r.at), mo: r.mo });
  }); });
  rows.sort(function (a, b) { return String(a.it.name).localeCompare(String(b.it.name), 'fr'); });
  var T = { at: 0, ent: 0, sor: 0, aut: 0, now: 0, ecart: 0 };
  var motifs = function (mo) { return Object.keys(mo).filter(function (k) { return mo[k]; }).map(function (k) { return k + ' ' + signe(mo[k]); }).join(' · '); };
  var ecran = rows.map(function (r) {
    T.at += r.at; T.ent += r.ent; T.sor += r.sor; T.aut += r.aut; T.now += r.now; T.ecart += r.ecart;
    return [{ t: r.it.name, s: sousTitre(r.it, r.l) }, fmt(r.at), r.ent ? signe(r.ent) : '', r.sor ? fmt(r.sor) : '', r.aut ? signe(r.aut) : '', fmt(r.now), { g: r.ecart ? signe(r.ecart) : '0' }, motifs(r.mo)];
  });
  var total = ['Total', fmt(T.at), signe(r3(T.ent)), fmt(r3(T.sor)), signe(r3(T.aut)), fmt(r3(T.now)), signe(r3(T.ecart)), ''];
  var res = { titre: 'Écarts depuis le repère du ' + dateHeure(repere.t), resume: 'Depuis le repère du ' + dateHeure(repere.t) + ' (' + (LIBELLE_REPERE[repere.kind] || repere.kind) + ') · ' + rows.length + ' ligne(s)' + (tout ? '' : ' avec écart'), fichier: 'rapport-ecarts',
    exportEntete: ['Référence', 'Code-barres', 'Nom', 'Magasin', 'Emplacement', 'Conditionnement', 'Unité', 'Péremption', 'Lot', 'Quantité', 'Stock au repère', 'Entrées', 'Sorties', 'Autres', 'Écart', 'Motifs'] };
  res.exportLignes = rows.map(function (r) { return [r.it.ref || '', curOf(r.it), r.it.name, r.l.mg, r.l.em, r.l.cd, r.l.un, afficherPeremption(r.l.pe), r.l.lt, virgule(r.now), virgule(r.at), virgule(r.ent), virgule(r.sor), virgule(r.aut), virgule(r.ecart), motifs(r.mo)]; });
  return enSortie(res, rows.length ? [{ entetes: ['Article / ligne', 'Au repère', 'Entrées', 'Sorties', 'Autres', 'Actuel', 'Écart', 'Motifs'], lignes: ecran, total: total }] : [], 'Aucun écart depuis ce repère.');
}
