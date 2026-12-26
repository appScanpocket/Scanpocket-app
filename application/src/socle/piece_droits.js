/* Ecran Piece : quels boutons du pied sont actifs, grises ou vides, selon le mode, l'onglet et les roles.
   Traduction de la maquette « tableau des boutons selon l'ecran et le rôle » (calcul pur, aucun acces a l'ecran).
   etat : 'actif' | 'grise' (droit d'agir manquant : visible mais sans droit) | 'vide' (absent ou hors contexte : emplacement invisible) */
var ICONES_PIED = {
  modifier: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  ajouter: '<path d="M4 7h10M4 12h10M4 17h6M18 14v6M15 17h6"/>',
  transferer: '<path d="M4 8h14M14 4l4 4-4 4"/><path d="M20 16H6M10 12l-4 4 4 4"/>',
  demander: '<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 12v8"/>',
  historique: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  supprimer: '<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/>'
};
/* mode reellement permis : modification et creation sont reservees a ceux qui peuvent modifier les fiches */
function modeAutorise(mode, roles) { return ((mode === 'modification' || mode === 'creation') && peut('fiche', roles)) ? mode : 'consultation'; }
/* onglet ouvert par defaut : Stock, sauf pour qui n'a aucun droit sur le stock (Produit) */
function ongletParDefaut(roles) { return peut('stock', roles) ? 'stock' : 'produit'; }

/* delta = mouvement de stock en attente de validation (consultation, onglet Stock) : Valider reste grise tant qu'il est nul */
function piedPiece(mode, onglet, roles, delta) {
  var etat = function (droit) { return droit ? 'actif' : 'grise'; };
  if (mode === 'creation') return { slots: [], boutons: [{ id: 'fermer', libelle: 'Fermer', etat: 'actif', cls: 'cancel' }, { id: 'creer', libelle: 'Créer l\'article', etat: etat(peut('fiche', roles)), cls: 'pri' }] };
  var stock = onglet === 'stock', modif = mode === 'modification';
  var slots = [
    modif ? (stock ? { id: 'ajouter', libelle: 'Ajouter une ligne', etat: 'actif' } : { id: 'supprimer', libelle: 'Supprimer l\'article', etat: 'actif', cls: 'danger' })
          : { id: 'modifier', libelle: 'Modifier', etat: etat(peut('fiche', roles)) },
    stock ? { id: 'transferer', libelle: 'Transférer', etat: etat(modif || peut('stock', roles)) } : { id: 'vide2', etat: 'vide' },
    { id: 'demander', libelle: 'Demander', etat: etat(modif || peut('stock', roles)) },
    peut('hist', roles) ? { id: 'historique', libelle: 'Historique', etat: 'actif' } : { id: 'vide4', etat: 'vide' }
  ];
  var boutons = [{ id: 'fermer', libelle: 'Fermer', etat: 'actif', cls: 'cancel' }];
  if (stock && peut('inv', roles)) boutons.push({ id: 'inventaire', libelle: 'Inventaire', etat: 'actif', cls: 'inv' }); /* absent pour qui ne compte pas */
  if (modif) boutons.push({ id: 'valider', libelle: 'Enregistrer', etat: 'actif', cls: 'pri' });
  else if (stock) boutons.push({ id: 'valider', libelle: libelleValider(0, delta || 0), etat: etat(peut('stock', roles) && !!delta), cls: 'pri' });
  return { slots: slots, boutons: boutons };
}
