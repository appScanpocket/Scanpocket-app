/* Deconnexion VOLONTAIRE (boutons « Se deconnecter ») : vide la copie locale de l'appareil, pour qu'une autre personne qui se connecte ensuite ne trouve ni articles, ni journal, ni prix.
   L'expiration automatique de la session (Session.deconnecter, session.js) n'efface RIEN : une personne hors ligne ou dont la session a expire ne perd pas ses modifications.
   Garde sur l'appareil (aucune donnee de stock ni de personne) : preference de tri, URL du service d'envoi, mise en veille, reglage des photos, etiquettes.
   Sans acces a l'ecran : l'ecran (ecrans\appli.js) demande confirmation quand preparer() renvoie { n, m } avec n + m > 0. */
var Deconnexion = (function () {
  /* modifications pas encore envoyees : lignes du journal + fiches + evenements d'e-mail en file */
  function enAttente() { return Donnees.enAttente().then(function (n) { return n + ld(KMQ, []).length; }); }
  /* efface tout ce que l'appareil garde des donnees : copie locale complete, lignes en attente, copies de securite, file d'e-mails, date de derniere sauvegarde, annuaire */
  function vider() {
    return Stockage.viderToutLeJournal().then(function () { return Donnees.viderCopieLocale(); }).then(function () { return Stockage.viderSauvegardes(); })
      .then(function () { del(KMQ); del(KSAUVJSON); del(KPROP); Annuaire.vider(); Peremption.oublier(); });
  }
  return {
    enAttente: enAttente,
    /* vide la copie locale de cet environnement (et le marqueur de proprietaire) SANS fermer la session : « effacer et continuer » de Proprietaire */
    effacerCopie: function () { return vider(); },
    /* essaie d'envoyer ce qui attend (synchronisation), puis renvoie combien de modifications restent en attente ; n'efface rien */
    /* renvoie { n, m } : n = modifications encore en attente, m = lignes refusees par le serveur (droits) gardees sur l'appareil ; les deux seront perdues a la deconnexion */
    preparer: function () {
      var compter = function () { return Promise.all([enAttente(), Donnees.refusees()]).then(function (a) { return { n: a[0], m: a[1] }; }); };
      return compter().then(function (c) {
        if (!c.n) return c;
        return Promise.resolve(Donnees.synchroniser()).catch(function () { /* hors ligne ou refus : on recompte */ }).then(compter);
      }).catch(function () { return { n: 0, m: 0 }; });
    },
    /* vide la copie locale puis ferme la session et oublie les roles ; ne leve jamais d'erreur */
    terminer: function () {
      return vider().catch(function () { /* on se deconnecte quand meme */ }).then(function () { Session.deconnecter(); Roles.oublier(); });
    }
  };
})();
