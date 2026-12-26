/* Panneau « Liste des pieces » (HTML pur) : recherche, boutons de tri, filtres de statut, lignes */
var LIMITE = 10;
function htmlBoutonsTri(tri, multi) { return htmlBarreTri(tri, multi, ['name', 'code', 't', 'loc', 'stock'], SLAB, 'data-s', 'sbm'); }
function htmlFiltres(statut, nTout, st, classement) {
  var nc = nbCriteresClassement(classement);
  return htmlPuces([
    { attrs: 'id="fAll"', cle: '', texte: 'Toutes (' + nTout + ')' }, { attrs: 'id="lowBtn"', cle: 'cmd', texte: 'À commander (' + st.cmd + ')' },
    { attrs: 'id="fRq"', cle: 'rq', texte: 'Demande en cours (' + st.rq + ')' }, { attrs: 'id="fRup"', cle: 'rup', texte: 'Rupture (' + st.rup + ')' },
    { attrs: 'id="fNeg"', cle: 'neg', texte: 'Stock négatif (' + st.neg + ')' }].concat(st.inv || statut === 'inv' ? [{ attrs: 'id="fInv"', cle: 'inv', texte: 'À compter (' + st.inv + ')' }] : []).concat([{ attrs: 'id="fCl"', cle: 'cl', texte: 'Classement' + (nc ? ' (' + nc + ')' : '') + ' ▾', on: nc > 0 }]), statut) + htmlRappelClassement(classement);
}
/* aCompter = { code: true } : pieces avec une ligne a compter dans un inventaire en cours (pastille) */
function htmlLignes(liste, ctx, limite, nTout, photo, aCompter) {
  if (!liste.length) return '<li class="empty">' + (nTout ? 'Aucun article ne correspond.' : 'Aucun article.') + '</li>';
  return liste.slice(0, limite).map(function (it) { return htmlLignePiece(it, stockFrom(ctx.stocks, it), majDe(it, ctx.derniers), photo, !!(aCompter && aCompter[it.code])); }).join('') +
    (liste.length > limite ? '<li class="empty more" data-more="1">Afficher ' + Math.min(LIMITE, liste.length - limite) + ' de plus (' + (liste.length - limite) + ' restantes)</li>' : '');
}
