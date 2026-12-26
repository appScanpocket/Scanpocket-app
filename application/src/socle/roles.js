/* Roles et droits : lus dans personnes/<code> (le code vient de acces/<cle de l'adresse>) ; admin peut tout (sauf purge). Aucun acces a l'ecran.
   stock = ajuster, fiche = creer/modifier/supprimer, danger = vider/restaurer. */
var KR = 'scanpocket_roles_v1';
var PERMS = { magasins: ['admin'], prix: ['admin', 'superuser', 'finance'], prixmod: ['admin', 'superuser'], photo: ['admin', 'superuser'], backup: ['admin', 'superuser', 'inventaire', 'securityofficer'], stock: ['admin', 'superuser', 'inventaire', 'operateur'], inv: ['admin', 'superuser', 'inventaire'], fiche: ['admin', 'superuser'], danger: ['admin'], users: ['admin', 'securityofficer'], admin: ['admin', 'securityofficer'], hist: ['admin', 'securityofficer', 'superuser'], decide: ['admin', 'superuser'], invsession: ['admin', 'superuser'], receive: ['admin', 'superuser'], receivemine: ['operateur'], purge: ['superadmin'] };
var RLAB = { superadmin: 'SuperAdmin', admin: 'Admin', securityofficer: 'SecurityOfficer', superuser: 'SuperUser', finance: 'Finance', inventaire: 'Inventaire', operateur: 'Opérateur', lecteur: 'Lecteur' };
function libelleRole(r) { return RLAB[r] || r; }

/* droit d'une liste de roles (fonction pure) ; sans roles : aucun droit */
function peut(perm, roles) {
  if (!roles) return false;
  for (var i = 0; i < roles.length; i++) {
    var r = roles[i];
    if (perm !== 'purge' && (r === 'admin' || r === 'superadmin')) return true;
    if (PERMS[perm] && PERMS[perm].indexOf(r) > -1) return true;
  }
  return false;
}
/* compteur a l'aveugle : le role Inventaire sans etre Admin, SuperAdmin ni SuperUser ; c'est lui seul dont le stock est masque pendant un inventaire a l'aveugle (fonction pure) */
function compteurAveugle(roles) {
  if (!roles) return false;
  var a = function (r) { return roles.indexOf(r) > -1; };
  return a('inventaire') && !a('admin') && !a('superadmin') && !a('superuser');
}
/* ce que chaque role voit sur l'accueil (fonction pure) */
function visibilite(roles) {
  var stock = peut('stock', roles), prix = peut('prix', roles);
  return { scanner: true, liste: true, aTraiter: stock, valeur: prix, taches: stock, demandes: stock, rapports: peut('hist', roles) || prix, admin: true };
}
/* etat d'acces (fonction pure) : deconnecte | nonverifie (adresse pas encore verifiee) | verification (droits pas encore lus) | refuse | ok */
function etatAcces(auth, roles) {
  if (!auth) return 'deconnecte';
  if (auth.verifie !== true) return 'nonverifie';
  if (!roles) return 'verification';
  return roles.length ? 'ok' : 'refuse';
}

/* roles d'une fiche personnes/<code> (fonction pure) : les cles de la table `roles` valant true, en minuscules ; [] sans table */
function rolesDeFiche(fiche) {
  var t = (fiche && typeof fiche === 'object' && fiche.roles && typeof fiche.roles === 'object') ? fiche.roles : {};
  return Object.keys(t).filter(function (r) { return t[r] === true; }).map(function (r) { return r.toLowerCase(); });
}
/* Toute ecriture qui SIGNE un auteur (by / cb / db / finBy) exige un code de session : sinon la ligne serait refusee par les regles.
   Renvoie '' si l'on peut ecrire, sinon le message clair a montrer (aucune ecriture n'est faite) : fiche pas encore lue, ou code absent. */
function refusSansCode() {
  if (auteurCourant()) return '';
  return Roles.liste() ? "Ton code n'est pas disponible : reconnecte-toi ou demande à un Admin, rien n'a été enregistré" : "Ta fiche n'est pas encore chargée : réessaie dans un instant, rien n'a été enregistré";
}
var Roles = (function () {
  var liste = null, motif = ''; /* motif d'un refus : 'retire' (fiche retiree), 'sans-acces' (pas de pointeur : acces pas cree, ou retire) */
  var cache = ld(KR, null), a = Session.courante();
  if (a && cache && cache.email === a.email && Array.isArray(cache.roles)) liste = cache.roles;
  Session.surChangement(function (auth) { if (!auth) { liste = null; del(KR); } });
  return {
    liste: function () { return liste; },
    motif: function () { return motif; },
    peut: function (perm) { return peut(perm, liste); },
    oublier: function () { liste = null; motif = ''; del(KR); },
    /* 'ok' | 'none' (adresse non autorisee) | 'nonverifie' (adresse pas encore verifiee : aucun appel, les regles refuseraient) | 'error' (reseau, droits inchanges) */
    charger: function () {
      var a = Session.courante();
      if (!a || !navigator.onLine) return Promise.resolve('error');
      if (!Session.verifie()) return Promise.resolve('nonverifie');
      var ca = cleDAdresse(emailDuCompte()); if (ca.erreur) return Promise.resolve('error');
      var code = '';
      /* acces/<cle de l'adresse> = mon code, puis personnes/<code> = ma fiche, sous l'environnement courant */
      return Donnees.lireChemin('acces/' + encodeURIComponent(ca.cle)).then(function (c) {
        if (typeof c !== 'string' || !c) return null;
        code = c;
        return Donnees.lireChemin('personnes/' + encodeURIComponent(c));
      }).then(function (v) {
        var actif = !!v && typeof v === 'object' && v.etat === 'actif';
        motif = actif ? '' : (v && v.etat === 'retire' ? 'retire' : 'sans-acces');
        liste = actif ? rolesDeFiche(v) : [];
        Session.definirCode(actif ? code : '');
        sv(KR, { email: a.email, roles: liste });
        return actif ? Proprietaire.controler().then(function () { return 'ok'; }) : 'none'; /* la copie locale est-elle celle de cette personne ? (l'ecran tranche s'il y a conflit) */
      }).catch(function (e) {
        if (e && e.message === '403') { motif = 'sans-acces'; liste = []; Session.definirCode(''); sv(KR, { email: a.email, roles: liste }); return 'none'; } /* les regles refusent la lecture : pas de pointeur, adresse non verifiee ou fiche retiree */
        return 'error';
      });
    }
  };
})();
