/* Ecran « Rapports » : le menu des rapports (selon le role), puis le rapport choisi.
   Valeur du stock : parametres et resultat sur le meme ecran (valeur_stock.js). Les rapports du journal : un ecran de parametres (periode, motif... ou repere), puis le resultat (rapports_calculs.js).
   « Pieces a commander » ouvre son propre ecran. */
var rapEtat = null;
/* id = rapport a ouvrir directement (la carte « Valeur du stock » de l'accueil) ; sinon le menu */
function ouvrirRapports(id) {
  var d = fenetreAction('rpdlg', 'rph', 'rpc', 'rpf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicRapports); d.addEventListener('change', changeRapports); }
  var maintenant = new Date(), per = periodeParDefaut(maintenant.getTime());
  rapEtat = { vue: 'menu', direct: !!id, date: todayIso(), magasin: '', mode: 'mag', raccourcis: datesRapides(maintenant), sortie: null,
    rapport: '', d1: per.d1, d2: per.d2, motif: '', dernier: false, repere: '', tout: false, res: null };
  arreterScanner();
  if (id === 'valeur') { if (!peut('prix', Roles.liste())) { toast("Réservé à l'Admin, au SuperUser et à la Finance"); return; } rapEtat.vue = 'valeur'; }
  dessinerRapports();
  if (!d.open) d.showModal();
  if (peut('hist', Roles.liste())) Reperes.charger().then(function () { if (rapEtat && rapEtat.vue === 'par') dessinerRapports(); });
}
/* rapport d'une session d'inventaire (depuis l'ecran Inventaire) : ouvre directement le resultat ; Fermer ferme tout */
function ouvrirRapportSession(s) {
  ouvrirRapports('');
  rapEtat.vue = 'res'; rapEtat.rapport = 'session'; rapEtat.direct = true;
  rapEtat.res = rapportSession(s, Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver, prixInventaire());
  dessinerRapports();
}
function dessinerRapports() {
  var e = rapEtat; if (!e) return;
  if (e.vue === 'menu') {
    $('rph').innerHTML = htmlRapportsEntete('Rapports', 'Choisis un rapport');
    $('rpc').innerHTML = htmlRapportsMenu(rapportsDisponibles(Roles.liste()));
    $('rpf').innerHTML = htmlRapportsPied('menu');
    $('rpc').scrollTop = 0;
    return;
  }
  if (e.vue === 'valeur') {
    var r = rapportParId('valeur');
    $('rph').innerHTML = htmlRapportsEntete(r.t, r.d);
    $('rpc').innerHTML = '<div id="rpp"></div><div id="rpo"></div>';
    $('rpf').innerHTML = htmlRapportsPied('valeur');
    dessinerValeur();
    return;
  }
  if (e.vue === 'par') {
    var q = rapportParId(e.rapport);
    $('rph').innerHTML = htmlRapportsEntete(q.t, q.d);
    $('rpc').innerHTML = '<div id="rpp"></div>';
    $('rpf').innerHTML = htmlRapportsPied('par');
    dessinerParametres();
    return;
  }
  $('rph').innerHTML = htmlRapportsEntete(e.res.titre, (rapportParId(e.rapport) || { t: 'Inventaire' }).t);
  $('rpc').innerHTML = '<div id="rpo">' + htmlRapportResultat(e.res) + '</div>';
  $('rpf').innerHTML = htmlRapportsPied('res', e.res.lot && e.res.lot.length);
  e.sortie = { titre: e.res.titre, html: $('rpo').innerHTML, lignes: [e.res.exportEntete].concat(e.res.exportLignes), fichier: e.res.fichier + '-' + jourFichier() + '.xlsx' };
  $('rpc').scrollTop = 0;
}
/* parametres d'un rapport du journal : une periode, ou (ecarts) un repere */
function dessinerParametres() {
  var e = rapEtat; if (!e || !$('rpp')) return;
  if (e.rapport === 'ecarts') {
    var rep = Reperes.liste();
    if (!rep.some(function (x) { return x.id === e.repere; })) e.repere = rep.length ? rep[0].id : '';
    $('rpp').innerHTML = htmlParametresEcarts({ reperes: rep.map(function (x) { return { id: x.id, libelle: dateHeure(x.t) + ' — ' + (LIBELLE_REPERE[x.kind] || x.kind) + (x.file ? ' (' + x.file + ')' : '') }; }), choisi: e.repere, tout: e.tout });
    return;
  }
  $('rpp').innerHTML = htmlParametresPeriode({ d1: e.d1, d2: e.d2, motifs: e.rapport === 'motifs' ? MOTIFS_RAPPORT : null, motif: e.motif, dernierOption: e.rapport === 'inventaires', dernier: e.dernier });
}
/* calcule le rapport choisi avec les parametres de l'ecran ; renvoie le resultat ou null (message deja affiche) */
function calculerRapportChoisi() {
  var e = rapEtat, lignes = Journal.contexte().lignes || [], trouver = Donnees.trouver, P = periode(e.d1, e.d2);
  if (e.rapport === 'ecarts') {
    var rep = Reperes.liste().filter(function (x) { return x.id === e.repere; })[0];
    if (!rep) { toast('Aucun repère : marque d\'abord le système externe (Administration > Synchro)'); return null; }
    return rapportEcarts(lignes, Donnees.vivantes(), rep, e.tout);
  }
  if (e.rapport === 'motifs') return rapportMotifs(lignes, trouver, P, e.motif);
  if (e.rapport === 'inventaires') return rapportInventaires(lignes, trouver, P, e.dernier);
  if (e.rapport === 'transferts') return rapportTransferts(lignes, trouver, P);
  if (e.rapport === 'demandes') return rapportDemandes(Journal.contexte().demandes, trouver, P);
  return rapportActivite(lignes, P);
}
/* parametres et resultat de « Valeur du stock » (les parametres sont redessines apres chaque choix) */
function dessinerValeur() {
  var e = rapEtat; if (!e || e.vue !== 'valeur' || !$('rpp')) return;
  var auj = todayIso(), prixEn = Prix.en, pieces = Donnees.vivantes(), journal = Journal.contexte().lignes || [];
  var R = calculerValeur(pieces, journal, prixEn, e.date, e.magasin), ecart = e.date >= auj ? null : r3(R.tot - calculerValeur(pieces, journal, prixEn, auj, e.magasin).tot);
  var p = { date: e.date, max: auj, raccourcis: e.raccourcis, magasins: Magasins.liste(), magasin: e.magasin, vue: e.mode, aujourdhui: e.date >= auj };
  $('rpp').innerHTML = htmlValeurParametres(p);
  $('rpo').innerHTML = htmlValeurResultat(R, p, ecart);
  e.sortie = { titre: 'Valeur du stock au ' + frDate(e.date) + (e.magasin ? ' · ' + e.magasin : ''), html: $('rpo').innerHTML, lignes: [ENTETE_VALEUR].concat(R.csv), fichier: fichierValeur(e.date, e.magasin) };
}
/* le journal ou les prix ont change : le rapport ouvert se met a jour */
function redessinerRapports() { if (rapEtat && rapEtat.vue === 'valeur' && $('rpdlg') && $('rpdlg').open) dessinerValeur(); }
function changeRapports(ev) {
  var e = rapEtat; if (!e) return;
  var t = ev.target, id = t.id;
  if (id === 'rpvd') { var jour = valeurChamp(t); if (jour) { e.date = jour > todayIso() ? todayIso() : jour; dessinerValeur(); } return; }
  if (id === 'rpvm') { e.magasin = t.value; dessinerValeur(); return; }
  if (id === 'rpd1') e.d1 = valeurChamp(t); else if (id === 'rpd2') e.d2 = valeurChamp(t); else if (id === 'rpmo') e.motif = t.value;
  else if (id === 'rpdern') e.dernier = t.checked; else if (id === 'rpsel') e.repere = t.value; else if (id === 'rpall') e.tout = t.checked;
}
function clicRapports(ev) {
  var e = rapEtat; if (!e) return;
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'rpx') {
    if (e.vue === 'valeur' && !e.direct) e.vue = 'menu'; else if (e.vue === 'res' && e.rapport !== 'session') e.vue = 'par'; else if (e.vue === 'par') e.vue = 'menu';
    else { $('rpdlg').close(); rapEtat = null; return; }
    dessinerRapports(); return;
  }
  if (b.id === 'rpe' && e.sortie) { telechargerTableur(e.sortie.lignes, e.sortie.fichier); toast('Fichier Excel exporté'); return; }
  if (b.id === 'rpl' && e.res && e.res.lot && e.res.lot.length) {
    telechargerFichier(e.res.lot.join('\r\n') + '\r\n', 'text/plain;charset=utf-8', 'inventaire-code-barres-qte-' + todayIso() + '.txt'); toast(e.res.lot.length + ' ligne(s) exportée(s) au format CODE-BARRES.QUANTITÉ'); return;
  }
  if (b.id === 'rpi' && e.sortie) {
    imprimerContenu('<h2 style="margin:0 0 4px">' + esc(e.sortie.titre) + '</h2><p style="margin:0 0 8px;font-size:12px">Édité le ' + esc(dstr(Date.now())) + ' par ' + esc(monAlias()) + (String(ENV.name || 'PROD').toUpperCase() !== 'PROD' ? ' · ' + esc(String(ENV.name).toUpperCase()) : '') + '</p>' + e.sortie.html, $('rpdlg'));
    return;
  }
  if (b.id === 'rp2') { var res = calculerRapportChoisi(); if (res) { e.res = res; e.vue = 'res'; dessinerRapports(); } return; }
  if (b.id === 'rpsr') {
    var x = Reperes.liste()[0];
    if (!x) { toast('Aucun repère du système externe pour le moment'); return; }
    e.d1 = dateLocale(x.t); e.d2 = dateLocale(Date.now()); dessinerParametres(); toast('Période : depuis le repère du ' + dateHeure(x.t)); return;
  }
  if (b.getAttribute('data-rp')) {
    var id = b.getAttribute('data-rp');
    if (id === 'valeur') { e.vue = 'valeur'; dessinerRapports(); return; }
    if (id === 'commander') { ouvrirCommander(); return; }
    if (id === 'dormants') { ouvrirDormants(); return; }
    e.rapport = id; e.vue = 'par'; dessinerRapports(); return;
  }
  if (e.vue !== 'valeur') return;
  if (b.getAttribute('data-d')) { e.date = b.getAttribute('data-d'); dessinerValeur(); return; }
  if (b.getAttribute('data-v')) { e.mode = b.getAttribute('data-v'); dessinerValeur(); }
}
