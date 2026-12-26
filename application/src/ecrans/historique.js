/* Ecran « Historique des mouvements » d'une piece : tri comme la liste des pieces, filtre par type de mouvement (choix multiple avec « + »). Calculs : historique.js. */
var histEtat = null;
/* retourPiece : l'ecran a ete ouvert depuis la piece, qui se rouvre a la fermeture */
function ouvrirHistorique(code, retourPiece) {
  var it = Donnees.brute(code); if (!it) return;
  histEtat = { code: code, retourPiece: !!retourPiece, tri: { c: H_TRI.c.map(function (x) { return { k: x.k, d: x.d }; }) }, multiTri: false, selection: [], multiType: false };
  var d = fenetreAction('hdlg', 'hdh', 'hdc', 'hdf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicHistorique); }
  $('hdh').innerHTML = htmlHistoriqueEntete(it); $('hdc').innerHTML = htmlHistoriqueCorps(); $('hdf').innerHTML = htmlHistoriquePied();
  arreterScanner();
  dessinerHistorique();
  if (!d.open) d.showModal();
  Donnees.synchroniser();
}
function dessinerHistorique() {
  var e = histEtat; if (!e) return;
  var it = Donnees.brute(e.code); if (!it) return;
  var ctx = Journal.contexte(), rows = lignesHistorique(it, ctx.lignes), res = listerHistorique(rows, e.selection, e.tri);
  e.selection = res.selection;
  var p = partiesHistorique(it, rows, res, e.tri, e.multiTri, e.multiType, libellesDemandes(ctx.lignes.filter(function (r) { return r.code === it.code; })));
  $('hsbar').innerHTML = p.barre; $('hfl').innerHTML = p.puces; $('hc').textContent = p.compte; $('hl').innerHTML = p.lignes;
}
function redessinerHistorique() { if ($('hdlg') && $('hdlg').open) dessinerHistorique(); }
function clicHistorique(ev) {
  var e = histEtat; if (!e) return;
  var t = ev.target;
  if (t.closest('#hx')) { $('hdlg').close(); if (e.retourPiece && Donnees.trouver(e.code)) ouvrirPiece(e.code); return; }
  if (t.closest('#hsbm')) { e.multiTri = !e.multiTri; dessinerHistorique(); return; }
  if (t.closest('#hfm')) { e.multiType = !e.multiType; dessinerHistorique(); return; }
  var tri = t.closest('button[data-hs]');
  if (tri) { var nt = basculerTri(e.tri, tri.getAttribute('data-hs'), e.multiTri, HD, H_TRI); if (!nt) { toast('Maximum 3 critères de tri'); return; } e.tri = nt; dessinerHistorique(); return; }
  var type = t.closest('button[data-ht]');
  if (type) { e.selection = basculerType(e.selection, type.getAttribute('data-ht'), e.multiType); dessinerHistorique(); }
}
