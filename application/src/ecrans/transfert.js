/* Ecran « Transferer » : une sortie sur la ligne de depart et une entree sur la ligne d'arrivee, enregistrees ensemble. Reserve aux pieces a plusieurs lignes. */
var trEtat = null;
function ouvrirTransfert(code, ligneDepart) {
  var it = Donnees.trouver(code);
  if (!it) { toast('Article introuvable'); return false; }
  if (!peut('stock', Roles.liste())) { toast('Droits insuffisants'); return false; }
  if (!lgMulti(it)) { toast("Cet article n'a qu'une ligne de stock : ajoute d'abord une deuxième ligne pour transférer"); return false; }
  var L = linesOf(it), ls = stocksParLigne(it, (Journal.contexte().parLigne || {})[it.code]);
  var de = (ligneDepart && L.some(function (l) { return l.id === ligneDepart; })) ? ligneDepart : (L.filter(function (l) { return (ls[l.id] || 0) > 0; })[0] || L[0]).id;
  trEtat = { code: code, de: de, vers: L.filter(function (l) { return l.id !== de; })[0].id, qty: '0', com: '', deOuvert: false, versOuvert: true };
  var d = fenetreAction('trdlg', 'trh', 'trc_', 'trpd');
  if (!d.dataset.pret) {
    d.dataset.pret = '1'; d.addEventListener('click', clicTransfert); d.addEventListener('input', saisieTransfert);
    /* l'etat plie / deplie des deux listes est garde d'un dessin a l'autre (l'evenement toggle ne remonte pas : ecoute en capture) */
    d.addEventListener('toggle', function (ev) { var e = trEtat; if (!e) return; if (ev.target.id === 'trfd') e.deOuvert = ev.target.open; else if (ev.target.id === 'trtd') e.versOuvert = ev.target.open; }, true);
  }
  arreterScanner();
  dessinerTransfert();
  if (!d.open) d.showModal();
  return true;
}
/* texte « Apres le transfert » (calcul pur) */
function texteApresTransfert(sf, st, q) {
  if (!(q > 0)) return 'touche + ou −, ou touche le nombre pour le taper';
  return 'Après le transfert : départ <b>' + fmt(sf) + ' → ' + fmt(r3(sf - q)) + '</b> · arrivée <b>' + fmt(st) + ' → ' + fmt(r3(st + q)) + '</b>' + (q > sf ? ' <span style="color:var(--bad);font-weight:700">⚠ stock insuffisant au départ</span>' : '');
}
function dessinerTransfert() {
  var e = trEtat, it = Donnees.trouver(e.code); if (!it) return;
  var ls = stocksParLigne(it, (Journal.contexte().parLigne || {})[it.code]), prix = peut('prix', Roles.liste()) ? Prix.en(it.code, todayIso()) : null;
  var d = { nom: it.name + ' · ' + curOf(it), cartes: cartesLignes(it, ls, prix), de: e.de, vers: e.vers, qty: e.qty, commentaire: e.com, apres: texteApresTransfert(ls[e.de] || 0, ls[e.vers] || 0, num(e.qty)), deOuvert: e.deOuvert, versOuvert: e.versOuvert,
    bandeau: htmlBandeauDemande(demandeOuverte(Journal.contexte().demandes, it.code), it, Roles.liste(), auteurCourant(), true) };
  $('trh').innerHTML = htmlTransfertEntete(d); $('trc_').innerHTML = htmlTransfertCorps(d); $('trpd').innerHTML = htmlTransfertPied(d);
}
function fermerTransfert() { var code = trEtat && trEtat.code; trEtat = null; $('trdlg').close(); if (code && Donnees.trouver(code)) ouvrirPiece(code); }
function clicTransfert(ev) {
  var e = trEtat; if (!e) return;
  var t = ev.target, it = Donnees.trouver(e.code); if (!it) return;
  var ls = stocksParLigne(it, (Journal.contexte().parLigne || {})[it.code]);
  var carte = t.closest('.ld[data-l]');
  if (carte) {
    var id = carte.getAttribute('data-l');
    if (carte.closest('#trf')) { e.de = id; if (e.vers === id) e.vers = linesOf(it).filter(function (l) { return l.id !== id; })[0].id; } else e.vers = id;
    dessinerTransfert(); return;
  }
  var b = t.closest('button'); if (!b) return;
  if (b.id === 'trm' || b.id === 'trp') { var v = Math.max(0, r3(num(e.qty) + (b.id === 'trm' ? -1 : 1))); e.qty = String(v).replace('.', ','); dessinerTransfert(); return; }
  if (b.id === 'trx') { fermerTransfert(); return; }
  if (b.id !== 'trv') return;
  var q = num(e.qty), sf = ls[e.de] || 0, lf = linesOf(it).filter(function (l) { return l.id === e.de; })[0], lt = linesOf(it).filter(function (l) { return l.id === e.vers; })[0];
  if (!e.de || !e.vers || e.de === e.vers) { toast('Choisis deux lignes différentes'); return; }
  if (!(q > 0)) { toast('Indique la quantité à transférer'); return; }
  if (q > sf) { toast('Stock insuffisant sur la ligne de départ (' + fmt(sf) + ')'); return; }
  var c = e.com.trim(), nf = 'Transfert vers ' + lgLabel(lgFull(lt)) + (c ? ' — ' + c : ''), nt = 'Transfert depuis ' + lgLabel(lgFull(lf)) + (c ? ' — ' + c : '');
  Journal.ajouterPlusieurs([[e.code, -q, { lg: e.de, note: nf.slice(0, 480) }], [e.code, q, { lg: e.vers, note: nt.slice(0, 480) }]]).then(function (n) { if (n) toast('Transfert de ' + fmt(q) + ' effectué'); fermerTransfert(); });
}
function saisieTransfert(ev) {
  var e = trEtat, c = ev.target; if (!e) return;
  if (c.id === 'trc') { e.com = c.value; return; }
  if (c.id !== 'trq') return;
  e.qty = c.value;
  var it = Donnees.trouver(e.code), ls = it ? stocksParLigne(it, (Journal.contexte().parLigne || {})[it.code]) : {};
  $('trap').innerHTML = texteApresTransfert(ls[e.de] || 0, ls[e.vers] || 0, num(e.qty));
}
