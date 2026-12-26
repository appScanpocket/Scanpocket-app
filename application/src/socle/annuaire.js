/* Annuaire des personnes : code -> alias, lu dans annuaire/<code> = { alias, etat } sous l'environnement (lecture seule ici ; l'ecriture est dans socle\utilisateurs.js).
   Cle d'une personne = son code TEL QUEL (U0001). Les fonctions pures ne lisent rien ; le module garde l'annuaire en memoire.
   Echec de lecture, noeud absent, hors ligne : l'annuaire reste tel quel (vide au depart) et aliasDe (socle\demandes.js) affiche le code tel quel. */
function cleAnnuaire(code) { return String(code == null ? '' : code); } /* la cle est le code TEL QUEL (U0001) : ni minuscules, ni espaces retires, ni « . » remplace */
/* contenu de annuaire -> { code: alias } ; les entrees sans alias texte sont ignorees */
function annuaireDepuis(o) {
  var a = {};
  if (!o || typeof o !== 'object') return a;
  Object.keys(o).forEach(function (k) {
    var r = o[k];
    if (r && typeof r === 'object' && typeof r.alias === 'string' && r.alias.trim()) a[k] = r.alias.trim();
  });
  return a;
}
/* alias d'un code dans un annuaire donne ; undefined si le code n'y est pas */
function aliasDansAnnuaire(annuaire, code) {
  var k = cleAnnuaire(code);
  if (!k || !annuaire) return undefined;
  return Object.prototype.hasOwnProperty.call(annuaire, k) ? annuaire[k] : undefined;
}
var DELAI_ANNUAIRE = 300000; /* relecture au plus toutes les 5 minutes (la synchro tourne toutes les 15 secondes) */
var Annuaire = (function () {
  var annuaire = {}, derniere = 0, enCours = null;
  Session.surChangement(function (auth) { if (!auth) { annuaire = {}; derniere = 0; } });
  return {
    lire: function () { return annuaire; },
    /* relit annuaire ; ne leve jamais d'erreur ; force = ignorer le delai */
    charger: function (force) {
      if (!navigator.onLine) return Promise.resolve(false);
      if (enCours) return enCours;
      if (!force && Date.now() - derniere < DELAI_ANNUAIRE) return Promise.resolve(false);
      derniere = Date.now();
      enCours = Donnees.lireChemin('annuaire').then(function (o) { annuaire = annuaireDepuis(o); return true; })
        .catch(function () { derniere = Date.now() - DELAI_ANNUAIRE + 60000; return false; /* ancien affichage conserve, nouvel essai dans une minute */ })
        .then(function (v) { enCours = null; return v; });
      return enCours;
    },
    /* ajoute ou remplace un alias en memoire (apres l'ecriture de annuaire/<code>) pour que les ecrans l'affichent sans attendre la relecture */
    ajouter: function (code, alias) { var k = cleAnnuaire(code); if (k && alias) annuaire[k] = String(alias).trim(); },
    /* oublie l'annuaire (reinitialisation, deconnexion) */
    vider: function () { annuaire = {}; derniere = 0; }
  };
})();
