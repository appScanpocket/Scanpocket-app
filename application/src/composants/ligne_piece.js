/* Une ligne de la liste des pieces (HTML pur) : nom, code, emplacement, date de mise a jour, stock */
function htmlLignePiece(it, stock, maj, photo, aCompter) {
  return '<li data-c="' + esc(it.code) + '">' + (photo ? '<div class="th" data-th="' + esc(it.code) + '"></div>' : '') + '<div class="info"><b>' + esc(it.name) + '</b>' + (aCompter ? '<span class="chip ivchip">À compter</span>' : '') + '<small>' + esc(curOf(it)) + (it.ref ? ' · ' + esc(it.ref) : '') + '</small>' +
    (lgMulti(it) ? '<small>' + lgArr(it).length + ' lignes de stock</small>' : (it.loc ? '<small>Emplacement : ' + esc(it.loc) + '</small>' : '')) +
    '<small>Mis à jour le ' + esc(dstr(maj)) + '</small></div><div class="qty"><span>' + esc(fmt(stock)) + '</span></div></li>';
}
