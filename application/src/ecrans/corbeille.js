/* Ecran « Corbeille » : les pieces supprimees, avec restauration. Reserve a ceux qui peuvent modifier les fiches. */
function ouvrirCorbeille() {
  if (!peut('fiche', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('tdlg', 'tdh', 'tdc', 'tdf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicCorbeille); d.addEventListener('input', function (ev) { if (ev.target.id === 'tds') { clearTimeout(tmCorbeille); tmCorbeille = setTimeout(dessinerCorbeille, 220); } }); }
  $('tdh').innerHTML = htmlCorbeilleEntete(); $('tdf').innerHTML = htmlCorbeillePied();
  arreterScanner();
  dessinerCorbeille();
  if (!d.open) d.showModal();
}
var tmCorbeille = 0;
function dessinerCorbeille() { var q = $('tds') ? $('tds').value : ''; $('tdc').innerHTML = htmlCorbeilleCorps(Donnees.supprimees(q), q, Photos.actif()); peindreMiniatures('#tdc'); }
function clicCorbeille(ev) {
  if (ev.target.closest('#tx')) { $('tdlg').close(); return; }
  var b = ev.target.closest('button[data-u]'); if (!b) return;
  Pieces.restaurer(b.getAttribute('data-u')).then(function (r) { dessinerCorbeille(); toast(r.message); });
}
