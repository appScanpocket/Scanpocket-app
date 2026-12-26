/* Ecran « Nouvelle ligne » / « Modifier la ligne » de stock (modification d'une piece). Travaille sur les lignes de l'ecran Piece (pieceEtat.lignes) :
   rien n'est ecrit tant que la fiche n'est pas enregistree. Une ligne qui a du stock ou un historique est verrouillee (magasin et emplacement). */
var ligEtat = null;
function ouvrirLigne(nouvelle, id) {
  var e = pieceEtat; if (!e || e.mode !== 'modification') return;
  var base = nouvelle ? { mg: DEFMAG, em: '', cd: '', un: '', pe: '', lt: '' } : e.lignes.filter(function (l) { return l.id === id; })[0];
  if (!base) return;
  ligEtat = { nouvelle: nouvelle, id: id, l: { mg: base.mg || DEFMAG, em: base.em || '', cd: base.cd || '', un: base.un || '', pe: base.pe || '', lt: base.lt || '' }, qty: '0' };
  var d = fenetreAction('nldlg', 'nlh', 'nlc', 'nlf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicLigne); d.addEventListener('input', saisieLigne); d.addEventListener('change', saisieLigne); }
  dessinerLigne();
  if (!d.open) d.showModal();
}
function dessinerLigne() {
  var g = ligEtat, e = pieceEtat, it = Donnees.trouver(e.code), ligne = g.nouvelle ? null : e.lignes.filter(function (l) { return l.id === g.id; })[0];
  var d = { nouvelle: g.nouvelle, nom: it ? it.name + ' · ' + curOf(it) : 'Nouvel article', l: g.l, qty: g.qty, magasins: Magasins.liste(), emplacements: emplacementsDe(Donnees.vivantes(), g.l.mg || DEFMAG),
    verrouillee: !!ligne && ligneVerrouillee(ligne), peutRetirer: e.lignes.length > 1 };
  d.sugg = suggestionsDeLigne(d.l, d.emplacements);
  if (d.magasins.indexOf(g.l.mg) < 0) d.magasins = d.magasins.concat([g.l.mg]);
  $('nlh').innerHTML = htmlLigneEntete(d); $('nlc').innerHTML = htmlLigneCorps(d); $('nlf').innerHTML = htmlLignePied(d);
}
/* « Tu voulais dire ... ? » pour l'emplacement (du magasin choisi), le conditionnement, l'unite et le lot */
function suggestionsDeLigne(l, emplacements) {
  var pieces = Donnees.vivantes();
  return { em: suggestionLigne('em', l.em, emplacements), cd: suggestionLigne('cd', l.cd, valeursDeLignes(pieces, 'cd')), un: suggestionLigne('un', l.un, valeursDeLignes(pieces, 'un')), lt: suggestionLigne('lt', l.lt, valeursDeLignes(pieces, 'lt')) };
}
/* met a jour les messages sous les champs sans redessiner l'ecran (le curseur reste dans le champ) */
function majSuggestionsLigne() {
  var g = ligEtat; if (!g) return;
  var s = suggestionsDeLigne(g.l, emplacementsDe(Donnees.vivantes(), g.l.mg || DEFMAG));
  /* un message inchange n'est pas remplace : sinon le bouton « Utiliser » disparait entre l'appui et le relachement (le champ perd le focus au toucher) */
  ['em', 'cd', 'un', 'lt'].forEach(function (k) { var h = htmlSuggestionLigne(k, s[k]); if ($('sug_' + k) && $('sug_' + k).innerHTML !== h) $('sug_' + k).innerHTML = h; });
}
function saisieLigne(ev) {
  var g = ligEtat, c = ev.target; if (!g) return;
  var champs = { lmg: 'mg', lem: 'em', lcd: 'cd', lun: 'un', lpe: 'pe', llt: 'lt' };
  if (champs[c.id]) { g.l[champs[c.id]] = valeurChamp(c); if (c.id === 'lmg' && ev.type === 'change') dessinerLigne(); else majSuggestionsLigne(); return; }
  if (c.id === 'nlq') g.qty = c.value;
}
function clicLigne(ev) {
  var g = ligEtat, e = pieceEtat; if (!g || !e) return;
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'lx') { $('nldlg').close(); ligEtat = null; return; }
  if (b.getAttribute('data-sug')) { var k = b.getAttribute('data-sug'), cible = { em: 'lem', cd: 'lcd', un: 'lun', lt: 'llt' }[k]; g.l[k] = b.getAttribute('data-v'); $(cible).value = g.l[k]; majSuggestionsLigne(); return; }
  if (b.id === 'nlm' || b.id === 'nlp') { var v = Math.max(0, r3(num(g.qty) + (b.id === 'nlm' ? -1 : 1))); g.qty = String(v).replace('.', ','); dessinerLigne(); return; }
  if (b.id === 'lrm') {
    var ligne = e.lignes.filter(function (l) { return l.id === g.id; })[0];
    if (ligne && ligne.saved && num(ligne.st0) !== 0) { toast("Cette ligne a encore du stock : ramène-le à 0 (ou transfère-le) avant de la retirer"); return; }
    e.lignes = e.lignes.filter(function (l) { return l.id !== g.id; }); delete e.qtes[g.id];
    if (e.sel === g.id) { e.sel = e.lignes[0].id; e.qty = e.base = e.ls[e.sel] === undefined ? 0 : e.ls[e.sel]; }
    $('nldlg').close(); ligEtat = null; dessinerPiece(); return;
  }
  if (b.id !== 'lok') return;
  var autres = e.lignes.filter(function (l) { return g.nouvelle || l.id !== g.id; });
  var msg = controlerLigne(g.l, autres, g.nouvelle);
  if (msg) { toast(msg); return; }
  if (g.nouvelle) {
    var id = nouvelIdLigne(), q = Math.max(0, r3(num(g.qty)));
    e.lignes.push({ id: id, mg: g.l.mg, em: g.l.em.trim(), cd: g.l.cd.trim(), un: g.l.un.trim(), pe: g.l.pe.trim(), lt: g.l.lt.trim(), q: 0, st0: 0, mv: 0, saved: false });
    e.ls[id] = 0; memoriserQuantite(e); e.sel = id; e.base = 0; e.qty = q; if (q > 0) e.qtes[id] = q;
  } else {
    var l = e.lignes.filter(function (x) { return x.id === g.id; })[0];
    if (!ligneVerrouillee(l)) { l.mg = g.l.mg; l.em = g.l.em.trim(); }
    l.cd = g.l.cd.trim(); l.un = g.l.un.trim(); l.pe = g.l.pe.trim(); l.lt = g.l.lt.trim();
  }
  $('nldlg').close(); ligEtat = null; dessinerPiece();
}
