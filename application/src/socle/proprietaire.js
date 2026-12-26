/* Proprietaire de la copie locale de cet appareil (donnees + modifications pas encore envoyees, cles avec le suffixe de l'environnement).
   Le marqueur est le CODE de la personne (jamais l'adresse). A la connexion : meme code = rien ; autre code, ou copie ancienne sans marqueur qui garde des modifications non envoyees = avertissement,
   et AUCUN appel a la base (synchro, inventaires) tant que la personne n'a pas repondu : « effacer et continuer » vide la copie de cet environnement, « annuler » deconnecte sans rien effacer.
   Une session qui expire sans deconnexion garde la copie ET le marqueur (la meme personne retrouve ses modifications). La deconnexion volontaire efface la copie et le marqueur (deconnexion.js). */
var KPROP = 'scanpocket_proprio_v1' + SFX;
/* texte de l'avertissement (fonction pure) : proprio = code du marqueur ('' = copie ancienne sans marqueur), n = modifications pas encore envoyees */
function texteConflitCopie(proprio, n) {
  var de = proprio ? 'de ' + proprio : 'd\'une personne inconnue';
  return 'Cet appareil contient des données ' + (n ? '(dont ' + n + ' modification(s) non envoyée(s)) ' : '') + de + ' : les effacer et continuer, ou annuler ? Rien n\'est envoyé ni chargé tant que tu n\'as pas répondu.';
}
var Proprietaire = (function () {
  var verifieCode = null, conflit = null, pourEmail = null; /* verifieCode = code pour lequel la copie est reconnue ; conflit = { proprio, n } */
  Session.surChangement(function (auth) { if (!auth || auth.email !== pourEmail) { verifieCode = null; conflit = null; pourEmail = auth ? auth.email : null; } });
  var a0 = Session.courante(); pourEmail = a0 ? a0.email : null;
  return {
    marqueur: function () { var m = ld(KPROP, ''); return typeof m === 'string' ? m : ''; },
    conflit: function () { return conflit; },
    verifie: function () { var c = auteurCourant(); return !c || verifieCode === c; },
    /* vrai tant que les appels a la base doivent attendre : avertissement en cours, verification pas faite, ou marqueur d'une autre personne */
    bloque: function () {
      if (!Session.courante()) return false;
      var c = auteurCourant(), m = Proprietaire.marqueur();
      return !!conflit || (!!c && (verifieCode !== c || (!!m && m !== c)));
    },
    /* compare le marqueur au code de la personne connectee ; renvoie { etat: 'ok' } ou { etat: 'conflit', proprio, n }. Ne touche pas a la base. */
    controler: function () {
      var c = auteurCourant(); if (!c) return Promise.resolve({ etat: 'ok' });
      var m = Proprietaire.marqueur();
      if (m === c) { verifieCode = c; conflit = null; return Promise.resolve({ etat: 'ok' }); }
      return Deconnexion.enAttente().catch(function () { return 0; }).then(function (n) {
        if (m || n > 0) { conflit = { proprio: m, n: n }; verifieCode = null; return { etat: 'conflit', proprio: m, n: n }; } /* autre personne, ou copie sans marqueur avec des modifications : le plus sur est de demander */
        sv(KPROP, c); verifieCode = c; conflit = null; return { etat: 'ok' }; /* copie sans marqueur et sans modification en attente : rien a perdre, la copie devient celle de cette personne */
      });
    },
    /* « effacer et continuer » : vide la copie de cet environnement, puis la copie appartient a la personne connectee */
    effacer: function () {
      var c = auteurCourant();
      return Deconnexion.effacerCopie().then(function () { sv(KPROP, c); verifieCode = c; conflit = null; });
    },
    /* « annuler » : deconnexion SANS rien effacer (le marqueur et la copie restent a leur proprietaire) */
    annuler: function () { conflit = null; verifieCode = null; Session.deconnecter(); Roles.oublier(); }
  };
})();
