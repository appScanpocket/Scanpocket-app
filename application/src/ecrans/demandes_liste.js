/* Ecran « Demandes » : toutes les demandes (ou les miennes), recherche, tri, puces de statut ; un clic ouvre la demande, le bouton d'une ligne l'action possible. */
var listeDem = null;
function ouvrirDemandes(statut) {
  listeDem = { recherche: '', statut: statut || '', tri: { c: RQ_TRI.c.map(function (x) { return { k: x.k, d: x.d }; }) }, multi: false };
  var d = fenetreAction('rdlg', 'rdlh', 'rdlc', 'rdlf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicListeDemandes); d.addEventListener('input', function (ev) { if (ev.target.id === 'rs' && listeDem) { listeDem.recherche = ev.target.value; dessinerDemandes(); } }); }
  $('rdlh').innerHTML = htmlDemandesEntete(); $('rdlc').innerHTML = htmlDemandesCorps(); $('rdlf').innerHTML = htmlDemandesPied();
  arreterScanner();
  dessinerDemandes();
  if (!d.open) d.showModal();
  Donnees.synchroniser();
}
function nomDePiece(code) { var it = Donnees.trouver(code); return it ? it.name : code; }
/* redessine barre de tri, puces, compte et lignes (la zone de recherche n'est pas touchee) */
function dessinerDemandes() {
  var e = listeDem; if (!e) return;
  var moi = auteurCourant(), roles = Roles.liste();
  var r = listerDemandes(Journal.contexte().demandes, roles, moi, nomDePiece, e.recherche, e.statut, e.tri);
  e.statut = r.statut;
  var p = partiesDemandes(r, e.tri, e.multi, e.recherche, nomDePiece, roles, moi);
  $('rsbar').innerHTML = p.barre; $('rfl').innerHTML = p.puces; $('rc').textContent = p.compte; $('rl').innerHTML = p.lignes;
}
function clicListeDemandes(ev) {
  var e = listeDem; if (!e) return;
  var t = ev.target;
  if (t.closest('#rx')) { $('rdlg').close(); return; }
  if (t.closest('#rsbm')) { e.multi = !e.multi; dessinerDemandes(); return; }
  var tri = t.closest('button[data-rs]');
  if (tri) { var nt = basculerTri(e.tri, tri.getAttribute('data-rs'), e.multi, RQD, RQ_TRI); if (!nt) { toast('Maximum 3 critères de tri'); return; } e.tri = nt; dessinerDemandes(); return; }
  var puce = t.closest('button[data-st]');
  if (puce) { var s = puce.getAttribute('data-st'); e.statut = s === e.statut ? '' : s; dessinerDemandes(); return; }
  var li = t.closest('li[data-r]'); if (!li) return;
  var x = Demandes.trouver(li.getAttribute('data-r')); if (!x) return;
  var act = t.closest('button[data-act]');
  if (act && act.getAttribute('data-act') === 'edit') { ouvrirModificationDemande(x); return; }
  ouvrirDetailDemande(x.r.id);
}
