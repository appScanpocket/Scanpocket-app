/* Centre d'administration : un menu de cartes (selon le role), puis l'ecran choisi. Trois sortes de cartes :
   un ecran a part (ECRANS_ADMIN), une vue dans l'Administration (VUES_ADMIN, voir administration_appareil.js), une action directe (ACTIONS_ADMIN). */
var admEtat = { vue: 'menu' };
function ouvrirAdministration() {
  var d = fenetreAction('admdlg', 'admh', 'admc', 'admf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicAdministration); d.addEventListener('change', changeAdministration); }
  admEtat.vue = 'menu';
  dessinerAdministration();
  arreterScanner();
  if (!d.open) d.showModal();
}
function dessinerAdministration() {
  var e = entreesAdministration(Roles.liste()), v = VUES_ADMIN[admEtat.vue];
  if (v) { $('admh').innerHTML = htmlAdministrationEntete(v[0], v[1]); $('admc').innerHTML = v[2](); }
  else { $('admh').innerHTML = htmlAdministrationEntete('Centre d\'administration', e.aide); $('admc').innerHTML = htmlAdministrationMenu(e.cartes); }
  $('admf').innerHTML = htmlAdministrationPied(); $('admc').scrollTop = 0;
  if (!v) marquerCarteSauvegardes();
}
/* cartes qui ouvrent un ecran a part : [fonction d'ouverture, identifiant de sa fenetre] */
var ECRANS_ADMIN = { adm_magasins: [ouvrirMagasins, 'mgdlg'], adm_inventaire: [ouvrirInventaire, 'ivdlg'], adm_etiquettes: [ouvrirEtiquettes, 'ladlg'], adm_journal: [ouvrirJournal, 'jdlg'], adm_sauvegardes: [ouvrirSauvegardes, 'bdlg'], adm_photos: [ouvrirPhotosAdmin, 'phadlg'], adm_externe: [ouvrirSynchroExterne, 'exdlg'], adm_utilisateurs: [ouvrirUtilisateurs, 'udlg'], adm_mails: [ouvrirEmails, 'mldlg'], adm_bon: [ouvrirBonLivraison, 'bldlg'] };
/* cartes qui font leur travail tout de suite */
var ACTIONS_ADMIN = { adm_export: exporterInventaire, adm_effacer: toutEffacer, adm_import: choisirFichierImport, adm_purge: purgeServeur };
/* ouvre un ecran a la place de l'Administration, qui se rouvre quand il se ferme (si l'ecran refuse de s'ouvrir, l'Administration reste) */
function ouvrirDepuisAdministration(ouvrir, idFenetre) {
  var vue = admEtat.vue;
  $('admdlg').close(); ouvrir();
  var f = $(idFenetre);
  if (!f || !f.open) { ouvrirAdministration(); admEtat.vue = vue; dessinerAdministration(); return; }
  f.addEventListener('close', function retour() { f.removeEventListener('close', retour); ouvrirAdministration(); if (vue !== 'menu') { admEtat.vue = vue; dessinerAdministration(); } }); /* retour a la page d'ou l'on vient (ex. le Labo) */
}
function clicAdministration(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'admx') { if (admEtat.vue !== 'menu') { admEtat.vue = admEtat.vue === 'adm_partage' ? 'adm_labo' : 'menu'; dessinerAdministration(); } else $('admdlg').close(); return; }
  if (b.id === 'shB' || b.id === 'shC') { clicPartage(b.id); return; }
  var id = b.getAttribute('data-adm'); if (!id) return;
  if (ECRANS_ADMIN[id]) { ouvrirDepuisAdministration(ECRANS_ADMIN[id][0], ECRANS_ADMIN[id][1]); return; }
  if (VUES_ADMIN[id]) { admEtat.vue = id; dessinerAdministration(); return; }
  if (ACTIONS_ADMIN[id]) { ACTIONS_ADMIN[id](); return; }
  nonCable(b.querySelector('b') ? b.querySelector('b').textContent : b.textContent.trim());
}
/* Export Excel : toutes les pieces et leurs lignes de stock */
function exporterInventaire() {
  var pieces = Donnees.vivantes();
  if (!pieces.length) { toast('Rien à exporter'); return; }
  telechargerTableur(lignesExport(pieces, Journal.contexte().parLigne), fichierExport(todayIso()));
  toast('Fichier Excel exporté');
}
