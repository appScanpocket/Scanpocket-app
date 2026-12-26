/* Ecran « Filtrer par classement » : la fenetre ouverte par la puce « Classement » de la liste des pieces. Le filtre vit dans listeEtat.classement (non memorise : remis a zero au rechargement). */
function ouvrirFiltreClassement() {
  var d = fenetreAction('cldlg', 'clh', 'clc', 'clf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicFiltreClassement); d.addEventListener('change', changeFiltreClassement); }
  arreterScanner(); /* la camera de l'accueil est coupee derriere l'ecran */
  dessinerFiltreClassement();
  if (!d.open) d.showModal();
}
function dessinerFiltreClassement() {
  var f = listeEtat.classement, toutes = Donnees.vivantes(), opt = {}, ctx = contexteListe();
  CLASSEMENT.forEach(function (k) { opt[k] = optionsFiltreClassement(toutes, k, f); });
  var nb = filtrerPieces(toutes, listeEtat.recherche, listeEtat.statut, ctx).length;
  $('clh').innerHTML = htmlFiltreClassementEntete(); $('clc').innerHTML = htmlFiltreClassementCorps(f, opt); $('clf').innerHTML = htmlFiltreClassementPied(nb, nbCriteresClassement(f) > 0);
}
/* un choix change : les niveaux en dessous sont remis a « Toutes » (la liste de l'accueil suit en direct) */
function changeFiltreClassement(ev) {
  var m = /^cl_(cat|sc|fam|fo)$/.exec(ev.target.id || ''); if (!m) return;
  var f = listeEtat.classement; f[m[1]] = ev.target.value;
  if (m[1] === 'cat') { f.sc = ''; f.fam = ''; } else if (m[1] === 'sc') f.fam = '';
  listeEtat.limite = LIMITE; majListe(); dessinerFiltreClassement();
}
function clicFiltreClassement(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'clok') { $('cldlg').close(); return; }
  if (b.id === 'clraz') { listeEtat.classement = copie(CLASSEMENT_VIDE); listeEtat.limite = LIMITE; majListe(); dessinerFiltreClassement(); }
}
