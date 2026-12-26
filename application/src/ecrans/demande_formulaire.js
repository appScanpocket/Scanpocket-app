/* Formulaire d'une demande de pieces : creation (tout est prerempli : quantite = cible - stock - deja demande, destination = ligne principale)
   ou modification d'une demande encore « En attente ». L'envoi appelle Demandes.envoyer / Demandes.modifier. */
var demEtat = null;
function ouvrirDemande(it, ligneChoisie, depuis) {
  if (!peut('stock', Roles.liste())) { toast('Droits insuffisants'); return; }
  var ctx = Journal.contexte(), stock = stockFrom(ctx.stocks, it), k = lowCalc(it, stock, ctx.demandes), has = it.mn !== undefined && it.mn !== null && it.mn !== '';
  demEtat = { code: it.code, edition: null, depuis: depuis || '', destination: lgMulti(it) ? (ligneChoisie || linesOf(it)[0].id) : undefined, qty: k.order > 0 ? String(k.order).replace('.', ',') : '', note: '',
    titre: 'Demander des articles', envoi: 'Envoyer la demande',
    info: 'Stock ' + fmt(stock) + (has ? ' · seuil ' + fmt(it.mn) + (cibleOf(it) > Number(it.mn) ? ' · cible ' + fmt(cibleOf(it)) : '') : ''),
    hint: (k.order > 0 && has) ? 'proposé : ' + fmt(k.order) + ' (' + fmt(cibleOf(it)) + ' − ' + fmt(stock) + (k.pend ? ' − ' + fmt(k.pend) + ' déjà demandé(s)' : '') + ')' : '' };
  ouvrirFormulaireDemande();
}
function ouvrirModificationDemande(x, depuis) {
  if (!peut('stock', Roles.liste())) { toast('Droits insuffisants'); return; }
  var it = Donnees.trouver(x.r.code);
  demEtat = { code: x.r.code, edition: x.r.id, depuis: depuis || '', destination: it && lgMulti(it) ? (x.r.lg || linesOf(it)[0].id) : undefined, qty: String(x.r.qty).replace('.', ','), note: x.r.note || '',
    titre: 'Modifier la demande', envoi: 'Enregistrer', info: 'Quantité demandée', hint: 'demandé à l’origine : ' + fmt(x.r.qty) };
  ouvrirFormulaireDemande();
}
function ouvrirFormulaireDemande() {
  var d = fenetreAction('qdlg', 'qdh', 'qdc', 'qdf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicDemande); d.addEventListener('input', saisieDemande); }
  ['cdlg', 'rddlg', 'rdlg'].forEach(function (id) { if ($(id)) $(id).close(); });
  arreterScanner();
  dessinerFormulaireDemande();
  if (!d.open) d.showModal();
}
function dessinerFormulaireDemande() {
  var e = demEtat, it = Donnees.trouver(e.code), ctx = Journal.contexte(), prix = it && peut('prix', Roles.liste()) ? Prix.en(it.code, todayIso()) : null;
  var cartes = it && lgMulti(it) ? cartesLignes(it, stocksParLigne(it, (ctx.parLigne || {})[it.code]), prix) : null;
  /* modification : la demande en cours est rappelee par le meme bandeau que sur l'ecran Piece (etat, quantite, destination, commentaire) */
  var x = e.edition ? Demandes.trouver(e.edition) : null, moi = auteurCourant();
  var d = { titre: e.titre, nom: (it ? it.name : e.code) + ' · ' + e.code, info: e.info, hint: e.hint, qty: e.qty, note: e.note, cartes: cartes, destination: e.destination, envoi: e.envoi,
    bandeau: x ? htmlBandeauDemande(x, it, Roles.liste(), moi, true) : '' };
  $('qdh').innerHTML = htmlFormulaireEntete(d); $('qdc').innerHTML = htmlFormulaireCorps(d); $('qdf').innerHTML = htmlFormulairePied(d);
}
/* revient a l'ecran d'ou l'on vient : « Pieces a commander » (cdlg) ou la piece */
function retourDemande(depuis, code) { if (depuis === 'cdlg') ouvrirCommander(); else if (depuis === 'piece' && Donnees.trouver(code)) ouvrirPiece(code); }
function fermerDemande() { var depuis = demEtat && demEtat.depuis, code = demEtat && demEtat.code; demEtat = null; $('qdlg').close(); retourDemande(depuis, code); }
function clicDemande(ev) {
  var e = demEtat; if (!e) return;
  var carte = ev.target.closest('.ld[data-l]');
  if (carte) { e.destination = carte.getAttribute('data-l'); dessinerFormulaireDemande(); return; }
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'qm' || b.id === 'qp') { var v = Math.max(0, r3(num(e.qty) + (b.id === 'qm' ? -1 : 1))); e.qty = v ? String(v).replace('.', ',') : ''; dessinerFormulaireDemande(); return; }
  if (b.id === 'qx') { fermerDemande(); return; }  if (b.id !== 'qv') return;
  var q = num(e.qty), note = e.note.trim(), depuis = e.depuis, code = e.code;
  if (!(q > 0)) { toast('Indique la quantité demandée'); return; }
  var suite = e.edition ? Demandes.modifier(e.edition, q, note, e.destination) : Demandes.envoyer(e.code, q, note, e.destination);
  suite.then(function (r) {
    if (r.ok) { toast(e.edition ? 'Demande modifiée : ' + fmt(r.avant) + ' → ' + fmt(r.apres) : 'Demande envoyée'); demEtat = null; $('qdlg').close(); retourDemande(depuis, code); return; }
    var msg = { deja: 'Une demande est déjà en cours pour cet article', traitee: 'Demande déjà traitée : modification impossible', aucun: 'Aucun changement', droits: 'Droits insuffisants', quantite: 'Indique la quantité demandée' }[r.raison] || 'Demande non enregistrée';
    toast(msg); if (r.raison === 'deja' || r.raison === 'traitee') { demEtat = null; $('qdlg').close(); }
  });
}
function saisieDemande(ev) {
  var e = demEtat, t = ev.target; if (!e) return;
  if (t.id === 'qq') e.qty = t.value; else if (t.id === 'qc') e.note = t.value;
}
