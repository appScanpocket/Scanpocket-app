/* Export Excel de l'inventaire (calcul pur) : une ligne par ligne de stock, avec le stock actuel de la ligne.
   pieces = fiches vivantes ; parLigne = { code: { idLigne: somme des mouvements } } (Journal.contexte().parLigne) */
var ENTETE_EXPORT = ['Code', 'Nom', 'Quantité', 'Emplacement', 'Note', 'Référence', 'Magasin', 'Conditionnement', 'Unité', 'Péremption', 'Lot', 'Seuil de commande', 'À commander', 'Catégorie', 'Sous-catégorie', 'Famille', 'Fournisseur'];
function lignesExport(pieces, parLigne) {
  var f = function (x) { return String(x).replace('.', ','); }, rows = [ENTETE_EXPORT];
  pieces.forEach(function (it) {
    var ls = stocksParLigne(it, (parLigne || {})[it.code]), total = 0, avec = it.mn !== undefined && it.mn !== null && it.mn !== '';
    linesOf(it).forEach(function (l) { total = r3(total + (ls[l.id] || 0)); });
    linesOf(it).forEach(function (l) {
      rows.push([curOf(it), it.name, f(ls[l.id] || 0), l.em, it.note || '', it.ref || '', l.mg, l.cd, l.un, afficherPeremption(l.pe), l.lt, avec ? f(it.mn) : '', avec ? (total <= Number(it.mn) ? 'Oui' : 'Non') : '', it.cat || '', it.sc || '', it.fam || '', it.fo || '']);
    });
  });
  return rows;
}
function fichierExport(iso) { return 'inventaire-' + jourFichier(iso) + '.xlsx'; }
