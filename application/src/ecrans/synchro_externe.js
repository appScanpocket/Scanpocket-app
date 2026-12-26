/* Ecran « Synchro (système externe) » (Administration) : voir les reperes, marquer le systeme externe a jour. */
function ouvrirSynchroExterne() {
  if (!peut('fiche', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('exdlg', 'exh', 'exc', 'exf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicSynchroExterne); }
  $('exh').innerHTML = htmlSynchroEntete(); $('exf').innerHTML = htmlSynchroPied();
  arreterScanner();
  $('exc').innerHTML = '<p class="hint">Chargement…</p>';
  if (!d.open) d.showModal();
  Reperes.charger().then(dessinerSynchroExterne);
}
function dessinerSynchroExterne() { $('exc').innerHTML = htmlSynchroCorps(Reperes.liste()); }
function clicSynchroExterne(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'exx') { $('exdlg').close(); return; }
  if (b.id === 'rpmaj') {
    confirmer('Marquer le système externe comme à jour maintenant ? Les prochains rapports d\'écarts partiront de cet instant.', 'Marquer', function () {
      Reperes.ajouter('maj', '').then(function (r) { toast(r.message); dessinerSynchroExterne(); });
    });
  }
}
