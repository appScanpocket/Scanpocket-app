/* Ecran « Peremptions » : lignes de stock perimees ou dont la date tombe dans l'horizon choisi (30 jours au depart) ; un clic ouvre la fiche ; export Excel. Calcul : lignesAPeremption. */
var peEtat = { horizon: PEREMPTION_HORIZON };
function ouvrirPeremptions() {
  var d = fenetreAction('pedlg', 'peh', 'pec', 'pef');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicPeremptions); d.addEventListener('change', changePeremptions); }
  arreterScanner(); /* la camera de l'accueil est coupee derriere l'ecran */
  peEtat.horizon = Peremption.jours(); /* choix de depart = reglage de l'espace */
  dessinerPeremptions();
  if (!d.open) d.showModal();
}
function calculPeremptions() { return lignesAPeremption(Donnees.vivantes(), Journal.contexte().parLigne, peEtat.horizon, todayIso()); }
function dessinerPeremptions() {
  var r = calculPeremptions(), ouvert = !!($('pereg') && $('pereg').open);
  $('peh').innerHTML = htmlPeremptionsEntete(r); $('pec').innerHTML = htmlPeremptionsCorps(r, Peremption.jours(), peut('admin', Roles.liste())); if (ouvert && $('pereg')) $('pereg').open = true; $('pef').innerHTML = htmlPeremptionsPied(r.perimees.length + r.proches.length > 0);
}
function changePeremptions(ev) {
  if (ev.target.id !== 'pehz') return;
  peEtat.horizon = Number(ev.target.value) || PEREMPTION_HORIZON; dessinerPeremptions();
}
function clicPeremptions(ev) {
  var b = ev.target.closest('button');
  if (b && b.id === 'pex') { $('pedlg').close(); return; }
  if (b && b.id === 'persv') {
    Peremption.ecrire($('perj').value).then(function (r) {
      toast(r.message); if (!r.ok) return;
      peEtat.horizon = Peremption.jours(); dessinerPeremptions(); majBlocs(); /* la carte de l'accueil suit le nouveau reglage */
    });
    return;
  }
  if (b && b.id === 'pexl') { telechargerTableur(lignesTableurPeremptions(calculPeremptions()), 'peremptions-' + jourFichier() + '.xlsx'); return; }
  var li = ev.target.closest('li[data-c]'); if (li) ouvrirPiece(li.getAttribute('data-c'), li.getAttribute('data-l'));
}
