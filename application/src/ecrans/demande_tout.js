/* Ecran « Tout demander » : envoie d'un coup une demande pour chaque piece cochee de « Pieces a commander », chacune vers sa destination habituelle. */
var toutEtat = null;
/* cleFournisseur (facultatif) : ne reprend que les pieces de ce fournisseur ('' = sans fournisseur) */
function ouvrirToutDemander(cleFournisseur) {
  if (!peut('stock', Roles.liste())) { toast('Droits insuffisants'); return; }
  var l = lignesCommander().a, sel = {}, qte = {}, libelle = '';
  if (cleFournisseur !== undefined) { var g = grouperParFournisseur(l).filter(function (x) { return x.cle === cleFournisseur; })[0]; l = g ? g.lignes : []; libelle = g ? (g.fo || 'Sans fournisseur') : ''; }
  l.forEach(function (r) { sel[r.it.code] = true; qte[r.it.code] = r.k.order; });
  toutEtat = { lignes: l, sel: sel, qte: qte, note: '', libelle: libelle };
  var d = fenetreAction('adlg', 'adh', 'adc_', 'adf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicToutDemander); d.addEventListener('input', function (ev) { if (ev.target.id === 'adc' && toutEtat) toutEtat.note = ev.target.value; }); }
  if ($('cdlg')) $('cdlg').close();
  dessinerToutDemander();
  if (!d.open) d.showModal();
}
function dessinerToutDemander() {
  var e = toutEtat, c = htmlToutDemanderCorps(e.lignes, e.sel, e.qte);
  $('adh').innerHTML = htmlToutDemanderEntete(e.libelle); $('adc_').innerHTML = c.html; $('adf').innerHTML = htmlToutDemanderPied(c.n); $('adc').value = e.note;
}
function clicToutDemander(ev) {
  var e = toutEtat; if (!e) return;
  var ck = ev.target.closest('input[data-ck]'), q = ev.target.closest('button[data-aq]'), b = ev.target.closest('button');
  if (ck) { e.sel[ck.getAttribute('data-ck')] = ck.checked; dessinerToutDemander(); return; }
  if (q) { var c = q.getAttribute('data-aq'); e.qte[c] = Math.max(1, r3(e.qte[c] + Number(q.getAttribute('data-s')))); dessinerToutDemander(); return; }
  if (!b) return;
  if (b.id === 'adx') { $('adlg').close(); ouvrirCommander(); return; }
  if (b.id === 'adv') {
    var travaux = e.lignes.filter(function (r) { return e.sel[r.it.code]; }).map(function (r) { return { code: r.it.code, qty: e.qte[r.it.code], lg: lgMulti(r.it) ? linesOf(r.it)[0].id : undefined }; });
    if (!travaux.length) return;
    $('adlg').close();
    Demandes.envoyerPlusieurs(travaux, e.note.trim()).then(function (n) { toast(n + ' demande(s) envoyée(s)'); ouvrirCommander(); });
  }
}
