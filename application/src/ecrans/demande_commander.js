/* Ecran « Pieces a commander » : les pieces sous leur seuil, un bouton « Demander N » par piece, et « Tout demander ». Calcul : lignesACommander. */
function ouvrirCommander() {
  var d = fenetreAction('cdlg', 'cdh', 'cdc', 'cdf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicCommander); }
  arreterScanner(); /* la camera de l'accueil est coupee derriere l'ecran */
  dessinerCommander();
  if (!d.open) d.showModal();
}
function lignesCommander() { var c = Journal.contexte(); return lignesACommander(Donnees.vivantes(), c.stocks, c.demandes); }
function dessinerCommander() {
  var l = lignesCommander(), ctx = Journal.contexte(), peutDemander = peut('stock', Roles.liste());
  $('cdh').innerHTML = htmlCommanderEntete(l); $('cdc').innerHTML = htmlCommanderCorps(l, ctx.demandes, peutDemander); $('cdf').innerHTML = htmlCommanderPied();
}
function clicCommander(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'cdx') { $('cdlg').close(); return; }
  if (b.id === 'cdall') { ouvrirToutDemander(); return; }
  if (b.getAttribute('data-allfo') !== null) { ouvrirToutDemander(b.getAttribute('data-allfo')); return; }
  var code = b.getAttribute('data-d'); if (!code) return;
  var it = Donnees.trouver(code); if (it) ouvrirDemande(it, null, 'cdlg');
}
