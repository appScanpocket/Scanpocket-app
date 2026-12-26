/* Liens des e-mails (calcul pur) : l'adresse peut porter ?piece=<code>, ?demande=<identifiant>, ?inventaire=<identifiant>, ?filtre=commander ou ?peremptions=1 ; on ouvre alors directement la piece, la demande,
   le rapport de l'inventaire, la liste des pieces a commander ou l'ecran des peremptions.
   search = le texte apres le « ? » de l'adresse (location.search) ; renvoie { k: 'piece' | 'demande' | 'inventaire' | 'filtre' | 'peremptions', v } ou null */
function lireLienProfond(search) {
  try {
    var q = new URLSearchParams(search), piece = q.get('piece'), demande = q.get('demande'), inventaire = q.get('inventaire');
    if (piece) return { k: 'piece', v: piece };
    if (inventaire) return { k: 'inventaire', v: inventaire };
    if (demande) return { k: 'demande', v: demande };
    if (q.get('filtre') === 'commander') return { k: 'filtre', v: '' };
    if (q.get('peremptions')) return { k: 'peremptions', v: q.get('peremptions') };
  } catch (e) { /* adresse illisible : pas de lien */ }
  return null;
}
