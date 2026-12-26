/* Fenetre « Mon compte » (ouverte par le bouton de synchro) : HTML et texte purs */
function htmlCompte() {
  return '<h2>Mon compte</h2><div id="acc" style="white-space:pre-line;margin:0 0 12px;line-height:1.6"></div>' +
    '<div class="row"><button class="btn pri" id="snow" type="button">Synchroniser maintenant</button></div>' +
    '<div class="row"><button class="btn" id="rlj" type="button">Recharger la copie locale du journal</button></div>' +
    '<div class="row"><button class="btn danger" id="lo" type="button">Se déconnecter</button><button class="btn cancel" id="sx" type="button">Fermer</button></div>';
}
function texteCompte(auth, roles, version, etat, horsLigne, connexion) {
  var hh = function (t) { return new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }); };
  return 'Compte : ' + emailDuCompte() +
    '\nRôles : ' + (roles && roles.length ? roles.map(libelleRole).join(', ') : 'aucun') +
    '\nVersion : ' + version +
    '\nSynchro : ' + (horsLigne ? 'hors ligne' : (etat.echec ? 'en échec' : (etat.dernierOk ? 'dernière réussie à ' + hh(etat.dernierOk) : 'en attente'))) +
    '\nModifications en attente d\'envoi : ' + (etat.enAttente || 0) +
    (connexion ? '\nDernière connexion enregistrée : ' + connexion : '') +
    (etat.refusees ? '\nModifications refusées : ' + etat.refusees +
      '\n' + etat.refusees + ' modification(s) refusée(s) par le serveur (droits : auteur différent du code de ta fiche, ou fiche sans code). Elles ne sont plus renvoyées. Pour les supprimer : « Recharger la copie locale du journal ».' : '');
}
