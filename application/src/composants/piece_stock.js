/* Ecran Piece, onglet Stock (HTML pur) : bloc de la quantite, puis les lignes de stock en cartes. Meme composant en consultation et en modification.
   d = { multi, editable, sel (carte de la ligne choisie ou null), qty, base, cartes: [{id, em, mg, det, q, valeur}], motif } */
function htmlOngletStock(d) {
  var chg = d.aveugle || r3(d.qty - d.base) !== 0, sel = d.sel;
  var haut = d.multi ? '<small>' + (sel ? 'Ligne choisie : <b>' + esc(sel.em || '(sans emplacement)') + '</b> · ' + esc(sel.mg) : 'Aucune ligne choisie') + '</small>' : '';
  var bloc;
  if (d.multi && !sel) bloc = '<p class="hint" style="text-align:center;margin:8px 0 0">total des lignes : choisis une ligne pour modifier son stock</p>';
  else bloc = htmlQuantitePhrase({ moins: 'pq_m', champ: 'pq', plus: 'pq_p' }, String(d.qty).replace('.', ','), d.editable, 'Quantité de la ligne', d.aveugle ? PHRASE_AVEUGLE : esc(phraseStock(d.base, d.qty, d.editable)), 'pq_h') +
      (d.aveugle ? '<button type="button" class="btn" id="p_reveler" style="margin-top:10px;width:100%">Afficher le stock</button>' : '') +
    (d.editable ? '<label class="fl" id="pq_mw" style="margin-top:18px;display:' + (chg ? 'block' : 'none') + '"><span class="flab">Motif (facultatif)</span><textarea id="pq_motif" rows="2" maxlength="400" autocomplete="off" placeholder="Texte libre, enregistré dans l\'historique avec le mouvement">' + esc(d.motif || '') + '</textarea></label>' : '');
  var cartes = d.multi ? '<div class="hint" style="margin:14px 0 6px">Lignes de stock : touche une ligne pour la choisir</div>' + d.cartes.map(function (c) {
    return htmlCarteLigne(c, !!sel && c.id === sel.id, true);
  }).join('') : '';
  var modifier = (d.modifierLigne && sel) ? '<button type="button" class="btn" id="pq_edit" style="margin-top:10px;width:100%">Modifier la ligne</button>' : '';
  return '<div class="qpan">' + haut + bloc + modifier + '</div>' + cartes;
}
