/* Derniere connexion enregistree de la personne connectee : <env>/connexions/<mon code> = { premiere, derniere } (heures du SERVEUR : valeur speciale {".sv":"timestamp"}, l'horloge de l'appareil n'est jamais ecrite).
   Seul le CODE est ecrit (jamais l'adresse). Au plus UNE ecriture par jour et par appareil (garde locale) ; jamais bloquant : un refus (regles pas encore publiees, hors ligne) est ignore en silence et reessaye a la prochaine connexion.
   Ce n'est pas une preuve de securite : une date enregistree dit seulement qu'une connexion a ete notee. */
var KCNX = 'scanpocket_cnx_v1' + SFX;
var Connexions = (function () {
  var enCours = false, tente = {}, dernier = null;   /* dernier = resultat du dernier essai de cette session { ok, http } (affiche dans « Mon compte » pour verifier sans la console) */   /* tente : un seul essai par code et par jour dans cette session (pas de rafale de requetes refusees) */
  var SV = { '.sv': 'timestamp' };
  function jour() { var d = new Date(), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  return {
    /* note la connexion si necessaire ; renvoie une promesse qui ne rejette JAMAIS (true = ecriture faite ou deja a jour, false = rien fait / refuse) */
    noter: function () {
      var c = auteurCourant(), a = Session.courante();
      if (!a || !c || enCours || !navigator.onLine || etatAcces(a, Roles.liste()) !== 'ok' || Proprietaire.bloque()) return Promise.resolve(false);
      var j = jour(), g = ld(KCNX, null);
      if (g && g.code === c && g.jour === j) return Promise.resolve(false);
      if (tente[c + '|' + j]) return Promise.resolve(false);
      tente[c + '|' + j] = true; enCours = true;
      var chemin = 'connexions/' + encodeURIComponent(c);
      return Donnees.lireChemin(chemin).then(function (f) {
        if (!f) return Donnees.ecrire('PUT', { premiere: SV, derniere: SV }, chemin);                                  /* premiere fois : les deux ensemble */
        if (typeof f.derniere !== 'number' || Date.now() - f.derniere > 864e5) return Donnees.ecrire('PUT', SV, chemin + '/derniere');   /* derniere de plus d'un jour : seule `derniere` change */
        return null;
      }).then(function () { sv(KCNX, { code: c, jour: j }); dernier = { ok: true }; return true; }, function (e) { dernier = { ok: false, http: e && e.message }; return false; }).then(function (r) { enCours = false; return r; });
    },
    /* une ligne pour « Mon compte » : la connexion du jour est-elle enregistree ? sinon pourquoi (code HTTP) ; '' hors connexion */
    resumeCompte: function () {
      var c = auteurCourant(); if (!c) return '';
      if (dernier && !dernier.ok) return 'non (' + causeHttp(dernier.http) + ') ; nouvel essai a la prochaine connexion';
      var g = ld(KCNX, null);
      if (g && g.code === c && g.jour === jour()) return 'oui, aujourd\'hui';
      return dernier ? 'oui' : 'pas encore essayee dans cette session';
    }
  };
})();
