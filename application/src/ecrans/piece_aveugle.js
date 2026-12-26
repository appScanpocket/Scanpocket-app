/* Ecran Piece : comptage a l'aveugle (sessions d'inventaire a l'aveugle). Le stock des lignes concernees est masque tant que la ligne n'est pas comptee, mais seulement
   pour le compteur (role Inventaire sans etre Admin ni SuperUser : voir compteurAveugle) ; « Afficher le stock » leve le masque (le comptage le note).
   Un Admin ou un SuperUser voit le stock : son comptage n'est pas a l'aveugle et le mouvement le note. Calcul : inventaire_session.js. */
/* lignes a l'aveugle de la piece ouverte (vide en creation ou sans droit de compter) ; masque = ce compte voit le stock cache */
function calculerAveugle(e) {
  var it = (e && e.mode !== 'creation') ? Donnees.trouver(e.code) : null, roles = Roles.liste();
  e.av = (it && peut('inv', roles)) ? lignesAveugles(Inventaires.liste(), it, Journal.contexte().lignes || [], Donnees.trouver) : {};
  e.compteur = compteurAveugle(roles);
}
/* a l'ouverture : la ligne choisie, si elle est a l'aveugle, part de 0 (le stock enregistre n'est pas montre) */
function initAveugle(e) { e.revele = false; calculerAveugle(e); if (ligneAveugle(e, e.sel)) e.qty = 0; }
/* le masque est actif : consultation, compteur, au moins une ligne a l'aveugle, stock pas affiche */
function aveugleActif(e) { return !!e && e.mode === 'consultation' && !!e.compteur && !e.revele && !!e.av && Object.keys(e.av).length > 0; }
function ligneAveugle(e, id) { return aveugleActif(e) && !!e.av[id]; }
/* « Afficher le stock » : le masque est leve pour cette ouverture de la piece */
function afficherStockAveugle() { var e = pieceEtat; if (!e) return; e.revele = true; e.qty = e.base; dessinerPiece(); }
/* note ajoutee au comptage d'une ligne a l'aveugle quand le compteur a affiche le stock, ou quand c'est un Admin / SuperUser (qui voit le stock) */
function noteStockAffiche(e) {
  if (!e.av || !e.av[e.sel]) return '';
  if (!e.compteur) return 'Comptage non aveugle (stock visible)';
  return e.revele ? 'Stock affiché avant le comptage (inventaire à l\'aveugle)' : '';
}
