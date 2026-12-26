/* Ecran Piece : en-tete fixe (HTML pur). Meme composant pour la consultation, la modification et la creation.
   d = { it (null en creation), titre, ligne2, total, valeur (null si le role ne voit pas les prix), statuts, mode, onglet, pointStock } */
function htmlPieceEntete(d) {
  var puces = d.statuts.map(function (s) { return '<span class="chip ' + s.cls + '"' + (s.tip ? ' title="' + esc(s.tip) + '"' : '') + '>' + esc(s.texte) + '</span>'; }).join('');
  var pastille = d.mode === 'modification' ? '<span class="chip st-b">✎ Modification</span>' : (d.mode === 'creation' ? '<span class="chip st-b">✎ Création</span>' : '<span class="chip st-g">👁 Consultation</span>');
  var somme = d.it && d.masque ? '<div class="sum">Stock <b>masqué</b></div>' : d.it ? '<div class="sum">Stock <b>' + esc(fmt(d.total)) + '</b>' + (d.valeur !== null ? ' · <b>' + esc(eur(d.valeur)) + '</b>' : '') + '</div>' : '';
  var onglets = d.mode === 'creation' ? '' :
    '<div class="seg" id="ptabs"><button type="button" id="ptS"' + (d.onglet === 'stock' ? ' class="on"' : '') + '>Stock' + (d.pointStock ? ' •' : '') + '</button><button type="button" id="ptP"' + (d.onglet === 'produit' ? ' class="on"' : '') + '>Produit</button></div>';
  return '<div class="tl"><h2>' + esc(d.titre) + '</h2>' + somme + '</div><p class="hint" style="margin:0">' + esc(d.ligne2) + '</p><div class="kstat">' + puces + pastille + '</div>' + onglets;
}
