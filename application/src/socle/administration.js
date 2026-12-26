/* Centre d'administration : le menu et ce que chaque role y voit (calcul pur).   droit = droit demande (voir PERMS), '' = tout le monde ; bas = bouton de la rangee du bas de son groupe ; rouge = action dangereuse. */
var ADM_CARTES = [
  { id: 'adm_utilisateurs', g: 'Gestion', t: 'Utilisateurs et rôles', c: 'Utilisateurs', d: 'Qui a accès à l\'application, avec quel rôle.', droit: 'admin' },
  { id: 'adm_magasins', g: 'Gestion', t: 'Magasins', d: 'Créer et ranger les magasins.', droit: 'magasins' },
  { id: 'adm_inventaire', g: 'Gestion', t: 'Inventaire', d: 'Lancer et suivre les sessions d\'inventaire.', droit: 'invsession' },
  { id: 'adm_journal', g: 'Gestion', t: 'Journal des mouvements', c: 'Journal', d: 'Tous les mouvements, de tous les appareils.', droit: 'admin' },
  { id: 'adm_mails', g: 'Gestion', t: 'E-mails (règles et journal)', c: 'E-mails', d: 'Qui reçoit quoi, et les envois faits.', droit: 'admin' },
  { id: 'adm_import', g: 'Données · Import/export', t: 'Import Excel / CSV', c: 'Import', d: 'Ajouter ou mettre à jour des articles depuis un fichier.', droit: 'fiche' },
  { id: 'adm_export', g: 'Données · Import/export', t: 'Export Excel', c: 'Export', d: 'Tous les articles et leurs lignes de stock dans un fichier.', droit: '' },
  { id: 'adm_etiquettes', g: 'Code-barres · Étiquettes', t: 'Étiquettes', d: 'Imprimer les étiquettes code-barres des articles.', droit: '' },
  { id: 'adm_externe', g: 'Données · Synchro · Sauvegardes · Photos', t: 'Synchro (système externe)', c: 'Synchro externe', d: 'Dernier import, dernière mise à jour, historique des repères.', droit: 'fiche' },
  { id: 'adm_sauvegardes', g: 'Données · Synchro · Sauvegardes · Photos', t: 'Sauvegardes', d: 'Copies de sécurité des données.', droit: 'backup' },
  { id: 'adm_photos', g: 'Données · Synchro · Sauvegardes · Photos', t: 'Photos', d: 'Réglage, export, import et entretien des photos.', droit: 'photo' },
  { id: 'adm_effacer', g: 'Zone réservée', t: 'Tout effacer', d: 'Envoie tous les articles à la corbeille, sur tous les téléphones. Une sauvegarde est faite avant.', droit: 'danger', zone: true },
  { id: 'adm_purge', g: 'Zone réservée', t: 'Supprimer tous les articles et tout le journal (serveur)', c: 'Suppression complète (serveur)', d: 'Supprime définitivement, sur le serveur et sur tous les appareils, les articles, le journal, les magasins et les photos de cet environnement. Réservé aux SuperAdmin.', droit: 'purge', zone: true },
  { id: 'adm_veille', g: 'Cet appareil', t: 'Mise en veille', d: 'Quand couper la caméra et la synchro de ce téléphone.', droit: '' },
  { id: 'adm_labo', g: 'Cet appareil', t: 'Labo (essais)', c: 'Labo', d: 'Les fonctions en essai : partage de texte, bon de livraison.', droit: '' },
  { id: 'adm_etat', g: 'Cet appareil', t: 'État du système', d: 'Version, environnement, compte, rôles, dernière synchro.', droit: '' }
];
/* cartes de la page « Labo » (essais), meme forme que ADM_CARTES, ouvertes depuis la carte adm_labo */
var LABO_CARTES = [
  { id: 'adm_partage', g: 'Essais', t: 'Partager un texte (essai)', c: 'Partager (essai)', d: 'Envoyer un code-barres ou un commentaire à une autre application.', droit: '' },
  { id: 'adm_bon', g: 'Essais', t: 'Bon de livraison', d: 'Lire un bon de livraison à partir d\'une photo ou d\'un fichier (essai : rien n\'est enregistré).', droit: '' }
];
function entreesAdministration(roles) {
  return {
    aide: peut('admin', roles) ? 'Réservé aux administrateurs et aux responsables de la sécurité pour la gestion ; les outils sur les articles dépendent de ton rôle.' : 'Outils sur les articles et les données, selon ton rôle.',
    cartes: ADM_CARTES.filter(function (e) { return !e.droit || peut(e.droit, roles); })
  };
}
