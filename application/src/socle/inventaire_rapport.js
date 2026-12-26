/* Inventaire en cours : rapport d'une session, gros ecarts et chiffres de l'e-mail de fin (calculs purs, aucun acces a l'ecran). Voir inventaire_session.js. */

/* une entree par ligne du perimetre : { x: {cle, it, l}, st: 'non' | 'ok' | 'tolere' | 'ecart', m, cpt, att, d, confirme }
   ok = compte sans ecart ; tolere = ecart dans la tolerance d'une session a l'aveugle (enregistre sans message) ; ecart = ecart a traiter ;
   confirme = la personne a vu l'ecart et l'a confirme (comptage a l'aveugle, note « Écart confirmé ») */
var NOTE_ECART_CONFIRME = 'Écart confirmé après révélation';
function detailSession(s, pieces, journal, trouver) {
  var av = avancementSession(s, pieces, journal, trouver);
  return lignesDuPerimetre(s, pieces).map(function (x) {
    var m = av.comptages[x.cle]; if (!m) return { x: x, st: 'non' };
    var cpt = Number(m.saisie !== undefined ? m.saisie : m.compte), d = Number(m.delta) || 0, att = r3(cpt - d);
    return { x: x, st: !d ? 'ok' : (s.aveugle && ecartToleParSession(s, d, att) ? 'tolere' : 'ecart'), m: m, cpt: cpt, att: att, d: d, confirme: String(m.note || '').indexOf(NOTE_ECART_CONFIRME) >= 0 };
  });
}
/* chiffres de la session : lignes du perimetre, comptees, non comptees, avec ecart a traiter, avec ecart tolere */
function chiffresSession(detail) {
  var n = function (st) { return detail.filter(function (e) { return e.st === st; }).length; };
  var non = n('non'), toleres = n('tolere'), ecarts = n('ecart');
  return { total: detail.length, comptees: detail.length - non, non: non, ecarts: ecarts, toleres: toleres };
}
/* valeur d'un ecart (quantite x prix d'achat) ; prixDe(code) = prix ou null (role sans droit sur les prix, ou prix inconnu) */
function valeurEcart(e, prixDe) { var p = prixDe ? prixDe(e.x.it.code) : null; return (p === null || p === undefined) ? null : r3(e.d * p); }
/* les ecarts les plus importants d'abord : par valeur si les prix sont connus, sinon par quantite ; n = nombre maximum (tous si absent) ; les ecarts toleres sont inclus */
function grosEcarts(detail, prixDe, n) {
  var L = detail.filter(function (e) { return e.st === 'ecart' || e.st === 'tolere'; }).map(function (e) { e.valeur = valeurEcart(e, prixDe); return e; });
  var poids = function (e) { return e.valeur !== null ? Math.abs(e.valeur) : Math.abs(e.d); };
  L.sort(function (a, b) { return (a.st === b.st ? 0 : (a.st === 'ecart' ? -1 : 1)) || poids(b) - poids(a); });
  return n ? L.slice(0, n) : L;
}
/* phrase de la fenetre « Terminer » : ecarts a traiter et le plus important ; vide s'il n'y en a pas */
function phraseGrosEcart(detail, prixDe) {
  var ecarts = detail.filter(function (e) { return e.st === 'ecart'; }); if (!ecarts.length) return '';
  var top = grosEcarts(ecarts, prixDe, 1)[0];
  return ecarts.length + ' écart(s) à traiter, le plus important : ' + top.x.it.name + ' ' + signe(top.d) + (top.valeur !== null ? ' (' + eur(top.valeur) + ')' : '') + ', compté par ' + aliasDe(top.m.by || '?') + '.';
}
function libelleDureeSession(s) { return s.fin ? 'du ' + dateHeure(s.t0) + ' au ' + dateHeure(s.fin) : 'depuis le ' + dateHeure(s.t0) + ' (en cours)'; }
/* le rapport (meme forme que les rapports du journal : voir enSortie) ; prixDe facultatif : ajoute la valeur des ecarts */
function rapportSession(s, pieces, journal, trouver, prixDe) {
  var detail = detailSession(s, pieces, journal, trouver), c = chiffresSession(detail), avecPrix = !!prixDe;
  var nomLigne = function (e) { return { t: e.x.it.name, s: sousTitre(e.x.it, e.x.l) }; };
  var ecarts = grosEcarts(detail, prixDe);
  var net = 0; ecarts.forEach(function (e) { if (e.valeur !== null) net += e.valeur; });
  var non = resteTrie(detail.filter(function (e) { return e.st === 'non'; }).map(function (e) { return e.x; }));
  var res = { titre: 'Inventaire ' + s.nom, fichier: 'inventaire-' + fold(s.nom).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    resume: libellePerimetre(s) + ' · ' + libelleDureeSession(s) + ' · ' + libelleModeSession(s) + ' · ' + c.comptees + ' / ' + c.total + ' lignes comptées, ' + c.non + ' non comptée(s), ' + c.ecarts + ' écart(s)' + (c.toleres ? ' + ' + c.toleres + ' toléré(s)' : '') + (avecPrix && ecarts.length ? ' · valeur nette des écarts ' + eur(net) : ''),
    exportEntete: ['Statut', 'Référence', 'Code-barres', 'Nom', 'Magasin', 'Emplacement', 'Conditionnement', 'Unité', 'Péremption', 'Lot', 'Attendu', 'Compté', 'Écart'].concat(avecPrix ? ['Valeur de l\'écart'] : []).concat(['Par', 'Date et heure']), chiffres: c };
  var statut = function (e) { return e.st === 'non' ? 'Non compté' : e.st === 'ok' ? 'Compté' : e.st === 'tolere' ? 'Écart toléré' : (e.confirme ? 'Écart confirmé' : 'Écart'); };
  var ordre = { ecart: 0, tolere: 1, non: 2, ok: 3 };
  res.exportLignes = detail.slice().sort(function (a, b) { return ordre[a.st] - ordre[b.st] || String(a.x.l.em).localeCompare(String(b.x.l.em), 'fr', { numeric: true }); }).map(function (e) {
    var l = e.x.l, it = e.x.it, v = avecPrix && e.m ? valeurEcart(e, prixDe) : null;
    return [statut(e), it.ref || '', curOf(it), it.name, l.mg, l.em, l.cd, l.un, afficherPeremption(l.pe), l.lt, e.m ? virgule(e.att) : '', e.m ? virgule(e.cpt) : '', e.m ? virgule(e.d) : ''].concat(avecPrix ? [v === null ? '' : virgule(v)] : [])
      .concat([e.m ? aliasDe(e.m.by || '') : '', e.m ? dateHeure(e.m.t) : '']);
  });
  var tables = [];
  if (ecarts.length) tables.push({ titre: 'Écarts (' + ecarts.length + ')', entetes: ['Article / ligne', 'Attendu', 'Compté', 'Écart'].concat(avecPrix ? ['Valeur'] : []).concat(['Par']),
    lignes: ecarts.slice(0, LIMITE_RAPPORT).map(function (e) {
      return [nomLigne(e), fmt(e.att), { g: fmt(e.cpt) }, signe(e.d) + (e.st === 'tolere' ? ' (toléré)' : (e.confirme ? ' (confirmé)' : ''))].concat(avecPrix ? [e.valeur === null ? '' : eur(e.valeur)] : []).concat([aliasDe(e.m.by || '')]);
    }) });
  if (non.length) tables.push({ titre: 'Lignes non comptées (' + non.length + ')', entetes: ['Article / ligne', 'Emplacement'],
    lignes: non.slice(0, LIMITE_RAPPORT).map(function (x) { return [{ t: x.it.name, s: sousTitre(x.it, x.l) }, x.l.em || '']; }) });
  return enSortie(res, tables, 'Aucun comptage et aucune ligne dans ce périmètre.', (ecarts.length > LIMITE_RAPPORT || non.length > LIMITE_RAPPORT) ? 'Les ' + LIMITE_RAPPORT + ' premières lignes de chaque tableau sont affichées ; l\'export contient tout.' : '');
}
/* les ecarts transmis pour l'e-mail de fin (sans prix : les destinataires n'ont pas tous le droit de les voir) : [{ code, att, cpt, d, par, st }] */
function ecartsPourMail(detail, n) {
  return grosEcarts(detail, null, n).map(function (e) { return { code: e.x.it.code, att: e.att, cpt: e.cpt, d: e.d, par: aliasDe(e.m.by || ''), st: e.st }; });
}
