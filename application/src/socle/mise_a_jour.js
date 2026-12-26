/* Nouvelle version disponible (calcul pur) : la version publiee est lue dans le fichier de l'application telecharge sur le serveur.
   texte = contenu de index.html ; renvoie le numero (ex. « 1.0.1 ») ou '' s'il n'est pas trouve. */
function extraireVersion(texte) {
  var m = /var VERSION\s*=\s*'([0-9][0-9.]*(?:-[a-z]+)?)'/.exec(String(texte || ''));
  return m ? m[1] : '';
}
/* faut-il proposer la mise a jour ? (la version publiee existe et n'est pas celle qui tourne) */
function miseAJourDisponible(enCours, publiee) { return !!publiee && publiee !== enCours; }
/* rechargement automatique : seulement quand une version plus recente est publiee ET que personne ne se sert de l'application.
   etat = { disponible, inactif (secondes sans toucher l'ecran), delai (secondes), dialoguesOuverts (fenetres de saisie ouvertes, hors veille), cameraActive, dejaEssaye (deja recharge pour cette version il y a peu) } */
var DELAI_RECHARGE_AUTO = 120;
function peutRechargerSeul(etat) {
  return !!etat.disponible && !etat.dejaEssaye && !etat.cameraActive && etat.dialoguesOuverts === 0 && etat.inactif >= etat.delai;
}
