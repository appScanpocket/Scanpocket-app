/* Ecran Piece : pied fixe (HTML pur) a partir du calcul de piedPiece. Un emplacement vide reste invisible mais garde sa place. */
function htmlPiedPiece(pied) {
  var icones = pied.slots.map(function (s, i) {
    if (s.etat === 'vide') return '<button type="button" class="kb" data-slot="' + (i + 1) + '" data-etat="vide" style="visibility:hidden" tabindex="-1" aria-hidden="true"></button>';
    return '<button type="button" class="kb' + (s.cls ? ' ' + s.cls : '') + '" id="p_' + s.id + '" data-slot="' + (i + 1) + '" data-etat="' + s.etat + '" title="' + esc(s.libelle) + '"' + (s.etat === 'grise' ? ' disabled' : '') + '>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES_PIED[s.id] + '</svg><span>' + esc(s.libelle) + '</span></button>';
  }).join('');
  var boutons = pied.boutons.map(function (b) {
    return '<button type="button" class="btn ' + b.cls + '" id="p_' + b.id + '" data-etat="' + b.etat + '"' + (b.etat === 'grise' ? ' disabled' : '') + '>' + esc(b.libelle) + '</button>';
  }).join('');
  return (pied.slots.length ? '<div class="fibs">' + icones + '</div>' : '') + '<div class="row">' + boutons + '</div>';
}
