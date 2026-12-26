/* Ecran « Articles dormants » : sans mouvement / a recompter depuis N mois (6 au depart), export Excel, et « Creer une session d'inventaire avec ces articles ». Calcul : articlesDormants. */
var doEtat = { mois: DORMANT_MOIS };
function ouvrirDormants() {
  var d = fenetreAction('dodlg', 'doh', 'doc', 'dof');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicDormants); d.addEventListener('change', changeDormants); }
  arreterScanner(); /* la camera de l'accueil est coupee derriere l'ecran */
  doEtat.mois = DORMANT_MOIS;
  dessinerDormants();
  if (!d.open) d.showModal();
}
function calculDormants() { var c = Journal.contexte(); return articlesDormants(Donnees.vivantes(), c.lignes || [], c.stocks, doEtat.mois, Date.now()); }
function dessinerDormants() {
  var r = calculDormants(), codes = codesDormants(r);
  $('doh').innerHTML = htmlDormantsEntete(r); $('doc').innerHTML = htmlDormantsCorps(r); $('dof').innerHTML = htmlDormantsPied(codes.length, peut('invsession', Roles.liste()));
}
function changeDormants(ev) {
  if (ev.target.id !== 'dohz') return;
  doEtat.mois = Number(ev.target.value) || DORMANT_MOIS; dessinerDormants();
}
function clicDormants(ev) {
  var b = ev.target.closest('button');
  if (b && b.id === 'dox') { $('dodlg').close(); return; }
  if (b && b.id === 'doxl') { telechargerTableur(lignesTableurDormants(calculDormants()), 'articles-dormants-' + jourFichier() + '.xlsx'); return; }
  if (b && b.id === 'dosess') { ouvrirNouvelleSession({ cod: codesDormants(calculDormants()), nom: 'Articles dormants - ' + frDate(todayIso()) }); return; }
  var li = ev.target.closest('li[data-c]'); if (li) ouvrirPiece(li.getAttribute('data-c'));
}
