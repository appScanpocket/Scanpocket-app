/* Utilisateurs et roles (calculs purs + module Utilisateurs). Les personnes vivent SOUS L'ENVIRONNEMENT :
   personnes/<code> = { nom, roles (table), cle, etat, t, by } (fiche privee), annuaire/<code> = { alias, etat } (public pour les personnes actives),
   acces/<cle de l'adresse> = code (pointeur qui donne l'acces ; supprime au retrait). La cle d'adresse vient de cleDAdresse (session.js).
   Regles : un Admin fait tout (jamais sur soi-meme : ni retrait, ni anonymisation, il garde Admin) ; un SecurityOfficer cree, modifie, retire et reactive seulement des fiches Operateur / Inventaire / Lecteur (avant et apres), n'anonymise jamais ;
   personne ne modifie ses propres roles ; il doit toujours rester au moins un Admin. Superuser : aucun droit sur les personnes. */
var ROLES_TOUS = ['superadmin', 'admin', 'securityofficer', 'superuser', 'finance', 'inventaire', 'operateur', 'lecteur'];
function emailDeCle(k) { return String(k).replace(/,/g, '.'); }
function emailValide(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }
/* une fiche personnes/<code> -> { code, name, cle, etat ('actif' | 'retire'), roles: [..] } */
function infoUtilisateur(v, code) {
  var f = (v && typeof v === 'object') ? v : {};
  return { code: String(code == null ? '' : code), name: typeof f.nom === 'string' ? f.nom : '', cle: typeof f.cle === 'string' ? f.cle : '', etat: f.etat === 'retire' ? 'retire' : 'actif', roles: rolesDeFiche(f) };
}
function aRoleAdmin(roles) { return roles.indexOf('admin') > -1 || roles.indexOf('superadmin') > -1; }
/* roles que SEUL un Admin peut donner, retirer ou toucher : un SecurityOfficer n'agit que sur des fiches dont les roles sont dans operateur / inventaire / lecteur, avant ET apres (regles Firebase) */
var ROLES_RESERVES_ADMIN = ['superadmin', 'admin', 'securityofficer', 'superuser', 'finance'];
function aRoleReserve(roles) { return (roles || []).some(function (r) { return ROLES_RESERVES_ADMIN.indexOf(r) > -1; }); }
/* SuperAdmin implique Admin : la liste de roles avec « admin » ajoute si besoin (fonction pure) */
function rolesCompletes(roles) {
  var r = (roles || []).slice();
  if (r.indexOf('superadmin') > -1 && r.indexOf('admin') < 0) r.push('admin');
  return r;
}
/* la table de roles a ecrire dans la fiche : { admin: true, ... } (SuperAdmin implique Admin) */
function rolesEnTable(roles) {
  var t = {};
  rolesCompletes(roles).forEach(function (r) { t[r] = true; });
  return t;
}
/* la liste affichee : filtree par le texte (nom, e-mail, code, role), triee par nom ; data = contenu de personnes (cle = code) */
function listerUtilisateurs(data, filtre) {
  var q = fold(String(filtre || '').trim());
  return Object.keys(data || {}).map(function (k) { var i = infoUtilisateur(data[k], k); return { k: k, code: k, name: i.name, cle: i.cle, etat: i.etat, roles: i.roles }; })
    .filter(function (x) { return !q || fold([x.name, emailDeCle(x.cle), x.code, x.roles.map(libelleRole).join(' ')].join(' ')).indexOf(q) > -1; })
    .sort(function (a, b) { return String(a.name || a.code).localeCompare(String(b.name || b.code), 'fr'); });
}
/* ce que moi (code, roles) peux faire sur la fiche de cette personne : { soi, verrouillee (lecture seule : un non-Admin sur une fiche aux roles reserves), peutRetirer (retirer / reactiver),
   peutAnonymiser (Admin seulement, jamais soi), adminGele (cases des roles reserves grisees pour un non-Admin), retenirAdmin (ma case Admin ne se decoche pas), rolesGeles (aucun role ne change : ma propre fiche sans etre Admin) } */
function droitsFiche(code, rolesCible, moiCode, mesRoles) {
  var soi = code === moiCode, admin = aRoleAdmin(mesRoles), verrouillee = !admin && aRoleReserve(rolesCompletes(rolesCible));
  return { soi: soi, verrouillee: verrouillee, peutRetirer: !soi && !verrouillee, peutAnonymiser: !soi && admin, adminGele: !admin, retenirAdmin: soi && admin, rolesGeles: soi && !admin };
}
/* nombre d'Admin actifs, la personne `code` comptee avec ses nouveaux roles (retrait : []) */
function nombreAdmins(data, code, nouveauxRoles) {
  var n = 0;
  Object.keys(data || {}).forEach(function (k) {
    var i = infoUtilisateur(data[k], k), roles = k === code ? rolesCompletes(nouveauxRoles || []) : i.roles;
    if (i.etat === 'actif' && aRoleAdmin(roles)) n++; /* superadmin implique admin : une fiche qui n'a que superadmin compte */
  });
  if (code && !(code in (data || {})) && nouveauxRoles && aRoleAdmin(nouveauxRoles)) n++;
  return n;
}
function memesRoles(a, b) { return rolesCompletes(a).sort().join(',') === rolesCompletes(b).sort().join(','); }
/* controle avant d'enregistrer les roles d'une personne (code) ; renvoie un message ou '' */
function controlerUtilisateur(data, code, nouveauxRoles, moiCode, mesRoles) {
  var avant = code in (data || {}) ? infoUtilisateur(data[code], code).roles : [], admin = aRoleAdmin(mesRoles);
  if (!nouveauxRoles || !nouveauxRoles.length) return "Choisis au moins un rôle (Lecteur si la personne ne fait que consulter)";
  if (code === moiCode && !admin) return memesRoles(avant, nouveauxRoles) ? '' : 'Tu ne peux pas modifier tes propres rôles';
  if (!admin && (aRoleReserve(rolesCompletes(avant)) || aRoleReserve(rolesCompletes(nouveauxRoles)))) return "Réservé aux Admin : un SecurityOfficer ne gère que les rôles Opérateur, Inventaire et Lecteur";
  if (code === moiCode && avant.indexOf('admin') > -1 && rolesCompletes(nouveauxRoles).indexOf('admin') < 0) return 'Tu ne peux pas retirer ton propre rôle Admin';
  if (nombreAdmins(data, code, nouveauxRoles) < 1) return 'Il doit toujours rester au moins un Admin';
  return '';
}
function controlerRetrait(data, code, moiCode, mesRoles) {
  var roles = infoUtilisateur((data || {})[code], code).roles;
  if (code === moiCode) return 'Tu ne peux pas te retirer toi-même : les règles le refusent aussi';
  if (!aRoleAdmin(mesRoles) && aRoleReserve(rolesCompletes(roles))) return 'Réservé aux Admin : un SecurityOfficer ne gère que les rôles Opérateur, Inventaire et Lecteur';
  if (nombreAdmins(data, code, []) < 1) return 'Il doit toujours rester au moins un Admin';
  return '';
}
/* anonymiser = supprimer la fiche : Admin seulement (le SecurityOfficer peut seulement retirer / reactiver), jamais soi-meme */
function controlerAnonymisation(data, code, moiCode, mesRoles) {
  if (!aRoleAdmin(mesRoles)) return 'Réservé aux Admin : un SecurityOfficer peut retirer l\'accès mais pas anonymiser';
  return controlerRetrait(data, code, moiCode, mesRoles);
}
/* la fiche personnes/<code> a ecrire, TOUJOURS ENTIERE : { nom, roles (table), cle (figee), etat, t, by } (by = code de l'auteur connecte) */
function fichePersonne(nom, roles, cle, etat, auteur, maintenant) {
  return { nom: String(nom).trim(), roles: rolesEnTable(roles), cle: cle, etat: etat === 'retire' ? 'retire' : 'actif', t: maintenant, by: auteur };
}
/* code saisi par l'Admin : sans espaces autour et en minuscules, UNE SEULE FOIS (a la saisie) ; ensuite il est utilise tel quel partout */
function normaliserCode(saisie) { return String(saisie == null ? '' : saisie).trim().toLowerCase(); }
/* message ou '' : le code (deja en minuscules) doit respecter la regle Firebase de la cle de personnes : UNIQUEMENT a-z 0-9 @ , _ + - et de 1 a 150 caracteres ;
   meme message pour tout autre caractere (il est nomme : « é », « . », un espace...) ; aucune conversion silencieuse ni suggestion */
var CODE_LONGUEUR_MAX = 150;
function controlerCode(code) {
  var c = String(code == null ? '' : code);
  if (!c) return 'Le code est obligatoire';
  var m = /[^a-z0-9@,_+\-]/.exec(c);
  if (m) return 'Caractère non autorisé dans le code : ' + decrireCaractere(m[0]);
  if (c.length > CODE_LONGUEUR_MAX) return 'Code trop long : ' + CODE_LONGUEUR_MAX + ' caractères au plus';
  return '';
}
function aCle(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
/* le code (deja normalise) est-il libre ? message ou '' ; personnes = contenu de personnes, annuaire = contenu de annuaire.
   Refuse un code deja utilise par une fiche (actif ou retire) et un code anonymise (jamais reattribue) ; comparaison EXACTE */
function codeIndisponible(code, personnes, annuaire) {
  if (aCle(personnes, code)) return 'Le code ' + code + ' est déjà pris : choisis-en un autre';
  if (aCle(annuaire, code)) return (annuaire[code] && annuaire[code].etat === 'anonymise') ? 'Le code ' + code + " est celui d'une personne anonymisée : il n'est jamais réattribué, choisis-en un autre" : 'Le code ' + code + ' est déjà pris : choisis-en un autre';
  return '';
}
/* premier code libre de la forme u001, u002... (ni une fiche, ni une entree d'annuaire, anonymisee comprise) */
function proposerCode(personnes, annuaire) {
  for (var n = 1; ; n++) {
    var c = 'u' + (n < 1000 ? ('000' + n).slice(-3) : String(n));
    if (!aCle(personnes, c) && !aCle(annuaire, c)) return c;
  }
}
/* la fiche (code + fiche) qui porte cette cle d'adresse, ou null */
function ficheDeCle(personnes, cle) {
  var k = Object.keys(personnes || {}).filter(function (c) { return personnes[c] && personnes[c].cle === cle; })[0];
  return k === undefined ? null : { code: k, fiche: personnes[k] };
}
/* alias propose a l'invitation : le premier mot du nom (le prenom) ; sans nom, rien (l'alias n'est jamais derive de l'adresse) */
function aliasParDefaut(nom) { return String(nom || '').trim().split(/\s+/)[0]; }
/* message ou '' : le nom d'une personne existante est obligatoire, de 1 a 80 caracteres */
var NOM_LONGUEUR_MAX = 80;
function controlerNom(nom) {
  var n = String(nom || '').trim();
  return n ? (n.length > NOM_LONGUEUR_MAX ? 'Le nom fait ' + NOM_LONGUEUR_MAX + ' caractères au plus' : '') : 'Le nom est obligatoire';
}
/* message ou '' : l'alias est obligatoire, de 1 a 40 caracteres */
function controlerAlias(alias) {
  var a = String(alias || '').trim();
  return a ? (a.length > 40 ? "L'alias fait 40 caractères au plus" : '') : "L'alias est obligatoire";
}
/* les droits que le script doit avoir (appsscript.json) ; le diagnostic compare par la fin du nom */
var DROITS_SCRIPT = ['script.send_mail', 'script.external_request', 'firebase.database', 'userinfo.email', 'script.scriptapp', 'identitytoolkit', 'cloud-platform'];
/* cause d'un echec d'ecriture, sans jeton ni adresse : http = e.message de Donnees.ecrire (code HTTP, ou autre texte pour un probleme de reseau / delai) (fonction pure) */
function causeHttp(http) {
  var h = String(http || '');
  if (h === '401') return 'HTTP 401, session refusée : reconnecte-toi';
  if (h === '403') return 'HTTP 403, les règles refusent';
  if (h === '400') return 'HTTP 400, donnée refusée par les règles';
  if (/^\d{3}$/.test(h)) return 'HTTP ' + h;
  return 'réseau ou délai dépassé';
}
/* « Retrait impossible a l'etape 2/3 (annuaire) : HTTP 403, les regles refusent. <suite> » (fonction pure) */
function messageEtapeUtilisateur(action, n, total, nom, http, suite) { return action + " impossible à l'étape " + n + '/' + total + ' (' + nom + ') : ' + causeHttp(http) + '.' + (suite ? ' ' + suite : ''); }
/* « 18/10/2026 12:13 » (heure locale de l'appareil) (fonction pure) */
function dateHeureCourte(ms) { var d = new Date(ms), p = function (n) { return ('0' + n).slice(-2); }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
/* les DEUX champs en lecture seule de la FICHE d'une personne (jamais dans la liste) : « Premiere connexion » et « Derniere connexion » ; lu = le noeud connexions a pu etre lu ; c = { premiere, derniere } ou rien.
   Jamais connecte : « Jamais connecté » dans le premier champ, le second vide ; noeud illisible : « information indisponible » (jamais un faux « Jamais connecté »). Ce n'est pas une preuve de securite (fonction pure) */
function champsConnexion(lu, c) {
  if (!lu) return { premiere: 'information indisponible', derniere: 'information indisponible' };
  if (!c || typeof c.derniere !== 'number') return { premiere: 'Jamais connecté', derniere: '' };
  return { premiere: dateHeureCourte(typeof c.premiere === 'number' ? c.premiere : c.derniere), derniere: dateHeureCourte(c.derniere) };
}
var Utilisateurs = (function () {
  var data = {}, annu = {}, cnx = {}, cnxLu = false; /* personnes (cle = code), annuaire brut { code: { alias, etat } } et connexions { code: { premiere, derniere } } lus sur le serveur ; cnxLu faux = noeud illisible (regles pas a jour) */
  var moiCode = function () { return auteurCourant(); };
  var ecrire = function (methode, corps, chemin) { return Donnees.ecrire(methode, corps, chemin); };
  var cp = function (code) { return 'personnes/' + encodeURIComponent(code); };
  var ca = function (code) { return 'annuaire/' + encodeURIComponent(code); };
  var cacces = function (cle) { return 'acces/' + encodeURIComponent(cle); };
  /* une ecriture dont l'echec est rejete avec { etape: nom } pour dire laquelle a echoue */
  var etape = function (nom, p) { return p.catch(function (err) { var e = new Error(nom); e.etape = nom; e.http = err && err.message; throw e; }); }; /* http = code HTTP (ou texte reseau) de l'ecriture qui a echoue */
  /* les trois ecritures d'une fiche, dans l'ordre exige par les regles : personnes, annuaire, puis acces EN DERNIER (il donne l'acces) ; chaque etape se rejoue a l'identique */
  var ecrireEnTrois = function (code, fiche, alias, avecAcces) {
    return etape('personnes', ecrire('PUT', fiche, cp(code))).then(function () {
      return etape('annuaire', ecrire('PUT', { alias: alias, etat: fiche.etat }, ca(code)));
    }).then(function () {
      annu[code] = { alias: alias, etat: fiche.etat };
      Annuaire.ajouter(code, alias);
      return avecAcces ? etape('acces', ecrire('PUT', code, cacces(fiche.cle))) : null;
    });
  };
  var messageEtape = function (e, nouvelle) {
    var quoi = nouvelle ? 'Ajout' : 'Enregistrement';
    if (e && e.etape === 'personnes') return quoi + " impossible (droits ?) : rien n'a été modifié";
    if (e && e.etape === 'annuaire') return quoi + " incomplet : la fiche est enregistrée mais pas l'alias. Appuie de nouveau sur le bouton (même code) pour reprendre";
    if (e && e.etape === 'acces') return quoi + " incomplet : la fiche et l'alias sont enregistrés mais l'accès n'est pas encore donné. Appuie de nouveau sur le bouton (même code) pour reprendre";
    return quoi + ' impossible (réseau ?)';
  };
  return {
    donnees: function () { return data; },
    annuaireBrut: function () { return annu; },
    moiCode: moiCode,
    /* lit personnes (droits Admin ou SecurityOfficer) et annuaire de l'ENVIRONNEMENT courant ; renvoie vrai si la lecture de personnes reussit */
    charger: function () {
      return Promise.all([Donnees.lireChemin('personnes'), Donnees.lireChemin('annuaire').catch(function () { return null; }), Donnees.lireChemin('connexions').then(function (c) { return { ok: true, v: c }; }, function () { return { ok: false }; })])
        .then(function (a) { data = a[0] || {}; annu = a[1] || {}; cnxLu = a[2].ok; cnx = (a[2].ok && a[2].v) || {}; return true; }).catch(function () { return false; });
    },
    /* derniere connexion enregistree d'une personne (fiche) : le texte a afficher */
    champsConnexion: function (code) { return champsConnexion(cnxLu, cnx[code]); },
    /* ajoute ou modifie une personne : p = { code, cle, nom, roles, nouvelle, alias, reactiver } ; renvoie { ok, message, code, soi }
       nouvelle : relit personnes et annuaire, refuse un code pris ou anonymise (reponse { propose } = code libre suivant), reconnait l'adresse qui a deja une fiche
       (retiree : reponse { retire: { code, alias } } pour que l'ecran demande confirmation, puis `reactiver` ; active avec le meme code : reprise d'une creation interrompue) ;
       ordre : personnes, annuaire, puis acces */
    enregistrer: function (p) {
      var moi = moiCode(), mesRoles = Roles.liste() || [];
      var msg = controlerUtilisateur(data, p.code, p.roles, moi, mesRoles); if (msg) return Promise.resolve({ ok: false, message: msg });
      if (!p.nouvelle) {
        var avant = data[p.code]; if (!avant) return Promise.resolve({ ok: false, message: 'Personne introuvable : ferme et rouvre la liste' });
        var fiche = fichePersonne(p.nom, p.roles, avant.cle, avant.etat, moi, Date.now());
        data[p.code] = fiche;
        var suite = etape('personnes', ecrire('PUT', fiche, cp(p.code)));
        if (p.alias !== undefined) suite = suite.then(function () {
          return etape('annuaire', ecrire('PUT', { alias: p.alias, etat: fiche.etat }, ca(p.code))).then(function () { annu[p.code] = { alias: p.alias, etat: fiche.etat }; Annuaire.ajouter(p.code, p.alias); });
        });
        return suite.then(function () { return { ok: true, message: 'Enregistré', soi: p.code === moi, code: p.code }; }, function (e) {
          if (e && e.etape === 'personnes') data[p.code] = avant;
          return { ok: false, message: messageEtape(e, false) };
        });
      }
      return Promise.all([Donnees.lireChemin('personnes'), Donnees.lireChemin('annuaire')]).then(function (a) {
        var pers = a[0] || {}, an = a[1] || {}; data = pers; annu = an;
        var ex = ficheDeCle(pers, p.cle), code = p.code, etat = 'actif';
        if (ex) {
          if (ex.fiche.etat === 'retire') {
            if (!aRoleAdmin(mesRoles) && aRoleReserve(rolesCompletes(infoUtilisateur(ex.fiche, ex.code).roles))) return { ok: false, message: 'Réservé aux Admin : la fiche retirée de cette adresse (code ' + ex.code + ') a un rôle réservé, un SecurityOfficer ne peut pas la réactiver' };
            if (!p.reactiver) return { ok: false, retire: { code: ex.code, alias: (an[ex.code] && an[ex.code].alias) || '' }, message: 'Cette adresse a déjà une fiche retirée (code ' + ex.code + ')' };
            code = ex.code;
          } else if (ex.code !== code) return { ok: false, message: 'Cette adresse a déjà une fiche (code ' + ex.code + '). Pour reprendre une création interrompue, garde ce code.' };
        } else {
          var conflit = codeIndisponible(code, pers, an);
          if (conflit) return { ok: false, message: conflit, propose: proposerCode(pers, an) };
        }
        var fiche = fichePersonne(p.nom, p.roles, p.cle, etat, moi, Date.now());
        return ecrireEnTrois(code, fiche, p.alias, true).then(function () {
          data[code] = fiche;
          return { ok: true, message: p.reactiver ? 'Personne réactivée' : 'Personne ajoutée', soi: false, code: code };
        }, function (e) { return { ok: false, message: messageEtape(e, true) }; });
      }, function () { return { ok: false, message: "Impossible de vérifier le code (réseau ?) : rien n'a été modifié" }; });
    },
    /* RETIRER L'ACCES (reversible) : personnes/<code> passe a « retire », annuaire/<code> aussi (alias garde), PUIS acces/<cle> est supprime (c'est lui qui coupe l'acces) */
    retirer: function (code) {
      var moi = moiCode(), msg = controlerRetrait(data, code, moi, Roles.liste() || []); if (msg) return Promise.resolve({ ok: false, message: msg });
      var avant = data[code]; if (!avant) return Promise.resolve({ ok: false, message: 'Personne introuvable : ferme et rouvre la liste' });
      var i = infoUtilisateur(avant, code), alias = ((annu[code] && annu[code].alias) || aliasParDefaut(i.name) || code).slice(0, 40); /* l'annuaire refuse un alias de plus de 40 caracteres */
      /* REJOUABLE : une fiche deja « retire » (retrait interrompu apres l'etape 1) ne refait que les etapes 2 et 3 */
      var reprise = i.etat === 'retire', fiche = fichePersonne(i.name, i.roles, avant.cle, 'retire', moi, Date.now());
      var p = reprise ? Promise.resolve() : etape('fiche', ecrire('PUT', fiche, cp(code))).then(function () { data[code] = fiche; });
      return p.then(function () {
        return etape('annuaire', ecrire('PUT', { alias: alias, etat: 'retire' }, ca(code))).then(function () { annu[code] = { alias: alias, etat: 'retire' }; });
      }).then(function () { return etape('acces', ecrire('DELETE', undefined, cacces(avant.cle))); }).then(function () {
        return { ok: true, message: reprise ? 'Retrait terminé : annuaire et pointeur d\'accès à jour' : 'Accès retiré (réversible : Ajouter une personne avec la même adresse)' };
      }, function (e) {
        var n = e && e.etape === 'fiche' ? 1 : (e && e.etape === 'annuaire' ? 2 : 3), nom = ['fiche', 'annuaire', 'accès'][n - 1];
        var suite = n === 1 ? "Rien n'a été modifié."
          : "La personne ne peut déjà plus se connecter (sa fiche est retirée), mais " + (n === 2 ? "l'annuaire et le pointeur d'accès ne sont pas à jour" : "le pointeur d'accès reste") + " : ouvre sa fiche et appuie sur « Retrait à terminer ».";
        return { ok: false, etape: n, message: messageEtapeUtilisateur('Retrait', n, 3, nom, e && e.http, suite) };
      });
    },
    /* ANONYMISER (irreversible, cet environnement seulement) : supprime acces/<cle> et personnes/<code> (le seul lien entre l'adresse et le code), PUIS annuaire/<code> devient « <code> - anonymise ».
       Ne touche pas au compte de connexion (action separee, Code.gs). */
    anonymiser: function (code) {
      var moi = moiCode(), msg = controlerAnonymisation(data, code, moi, Roles.liste() || []); if (msg) return Promise.resolve({ ok: false, message: msg });
      var avant = data[code], orphelin = !avant && !!annu[code] && annu[code].etat !== 'anonymise'; /* orphelin : fiche deja supprimee, alias de l'annuaire pas encore remplace (etape 3 a refaire) */
      if (!avant && !orphelin) return Promise.resolve({ ok: false, message: 'Personne introuvable : ferme et rouvre la liste' });
      var alias = code + ' - anonymise';
      var p = Promise.resolve();
      if (avant) {
        /* le pointeur est supprime meme pour une fiche retiree (Firebase accepte le DELETE d'un pointeur deja supprime) : AUCUNE erreur n'est avalee, un echec est signale par le message d'etape 1/4 et se rejoue */
        var effacerAcces = etape('acces', ecrire('DELETE', undefined, cacces(avant.cle)));
        p = effacerAcces.then(function () { return etape('fiche', ecrire('DELETE', undefined, cp(code))); }).then(function () { delete data[code]; });
      }
      /* 3e etape : la ligne de derniere connexion de la personne (son code seulement) ; supprimee AVANT l'alias de l'annuaire, qui sert de repere « anonymisation terminee » */
      return p.then(function () {
        return etape('connexions', ecrire('DELETE', undefined, 'connexions/' + encodeURIComponent(code))).then(function () { delete cnx[code]; });
      }).then(function () {
        return etape('annuaire', ecrire('PUT', { alias: alias, etat: 'anonymise' }, ca(code))).then(function () { annu[code] = { alias: alias, etat: 'anonymise' }; Annuaire.ajouter(code, alias); });
      }).then(function () {
        return { ok: true, message: orphelin ? 'Anonymisation terminée (' + code + ')' : 'Personne anonymisée (' + code + ')' };
      }, function (e) {
        var n = e && e.etape === 'acces' ? 1 : (e && e.etape === 'fiche' ? 2 : (e && e.etape === 'connexions' ? 3 : 4)), nom = ['accès', 'fiche', 'connexions', 'annuaire'][n - 1];
        var suite = n === 1 ? "Rien n'est perdu, réessaie."
          : n === 2 ? "Le pointeur d'accès est déjà supprimé mais la fiche existe encore : rouvre-la et appuie de nouveau sur « Supprimer cette personne »."
            : "La fiche est supprimée mais " + (n === 3 ? "la ligne de connexion et l'alias de l'annuaire ne sont pas encore traités" : "l'alias de l'annuaire n'est pas encore remplacé") + " : en bas de la liste, ligne « Anonymisation à terminer », appuie sur « Terminer ».";
        return { ok: false, etape: n, message: messageEtapeUtilisateur('Anonymisation', n, 4, nom, e && e.http, suite) };
      });
    },
    /* SUPPRIMER UNE PERSONNE dans CET environnement = l'anonymisation (acces, fiche, connexions, annuaire) ; puis, si elle n'a plus de fiche dans AUCUN environnement, son compte de connexion est supprime aussi
       (action delete_login du service, par la CLE d'adresse lue dans la fiche AVANT sa suppression : l'adresse n'est ni retapee, ni ecrite, ni affichee). Le sort du compte de connexion n'est jamais une erreur de l'anonymisation. */
    supprimer: function (code) {
      var fiche = data[code], cle = fiche && typeof fiche.cle === 'string' ? fiche.cle : '';
      return Utilisateurs.anonymiser(code).then(function (r) {
        if (!r.ok) return r;
        var base = 'Personne supprimée (' + code + ')', sansCle = function (t) { return cle ? String(t).split(cle).join('…') : String(t); };
        if (!cle) return { ok: true, message: base + ' ; compte de connexion non traité (clé inconnue) : utilise l\'écran « Supprimer un compte de connexion » si besoin' };
        return Emails.appeler({ action: 'delete_login', cle: cle, siPlusDeFiche: true }).then(function (x) {
          if (x && x.ok && x.supprime) return { ok: true, message: base + ' ; compte de connexion supprimé', compte: 'supprime' };
          if (x && x.ok && x.reste && x.reste.length) return { ok: true, message: base + ' ; compte de connexion conservé : la personne existe encore dans ' + x.reste.map(function (n) { return String(n).toUpperCase(); }).join(', '), compte: 'conserve', reste: x.reste };
          if (x && x.ok && x.introuvable) return { ok: true, message: base + ' ; aucun compte de connexion pour cette adresse', compte: 'introuvable' };
          var err = sansCle((x && x.error) || 'réponse inattendue'), ancien = /adresse invalide|cl[ée] invalide|adresse et cl/i.test(err);
          return { ok: true, message: base + ' ; compte de connexion NON supprimé (' + (ancien ? 'le service ne comprend pas cette demande : déployer la dernière version de Code.gs' + (x && x.version ? ', script actuel ' + x.version : '') : err) + ') : utilise l\'écran « Supprimer un compte de connexion »', compte: 'echec' };
        }, function (e) {
          var m = e && e.message;
          return { ok: true, message: base + ' ; compte de connexion NON supprimé (' + (m === 'url' ? 'adresse du service d\'envoi non renseignée : Administration > E-mails' : 'service d\'envoi non joignable') + ') : utilise l\'écran « Supprimer un compte de connexion »', compte: 'echec' };
        });
      });
    },
    /* codes dont l'anonymisation est a terminer : fiche supprimee (absente de personnes) mais alias de l'annuaire pas encore « anonymise » */
    orphelins: function () { return Object.keys(annu).filter(function (c) { return !(c in data) && annu[c] && annu[c].etat !== 'anonymise'; }).sort(); },
    /* DIAGNOSTIC des autorisations du script (Admin) : liste des droits presents dans le jeton du script ; renvoie { ok, texte, bon } pour l'affichage */
    diagnosticAutorisations: function () {
      return Emails.appeler({ action: 'diagnostic_auth' }).then(function (r) {
        if (!r || !r.ok) return { ok: false, bon: false, texte: 'Diagnostic impossible : ' + ((r && r.error) || ('Google a répondu HTTP ' + (r && r.http))) + (r && r.version ? ' (script ' + r.version + ')' : '') };
        var liste = (r.scopes || []).join(', ') || '(aucun)';
        /* acces du compte du script a la base : « ok », ou « refusee (HTTP 401) » (le compte n'est pas proprietaire du projet Firebase), ou « injoignable » ; absent = ancienne version du script */
        var baseOk = r.base === undefined || r.base === 'ok';
        var accesBase = r.base === undefined ? '' : ' Accès à la base : ' + (r.base === 'ok' ? 'ok.' : 'PROBLÈME — ' + r.base + ' : le compte qui exécute le script doit être propriétaire du projet Firebase.');
        /* version du script, avec la date (AAAA-MM-JJ -> JJ/MM/AAAA) et l'heure de sa preparation quand le script les donne */
        var d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.date || ''), quand = d ? ' du ' + d[3] + '/' + d[2] + '/' + d[1] + (r.heure ? ' ' + r.heure : '') : '';
        var manquants = DROITS_SCRIPT.filter(function (n) { return !(r.scopes || []).some(function (s) { return String(s).slice(-n.length) === n; }); });
        var bon = !!r.cloudPlatform && baseOk && !manquants.length;
        if (bon && r.base === 'ok') return { ok: true, bon: true, texte: 'Script version ' + r.version + quand + ' — tout est en ordre : les ' + DROITS_SCRIPT.length + ' droits sont présents et la base répond.' };
        return { ok: true, bon: bon, texte: 'Script version ' + r.version + quand + ' — droits présents dans le jeton : ' + liste + '.' + (manquants.length ? ' DROITS MANQUANTS : ' + manquants.join(', ') + '.' : '') + accesBase + ' ' + (r.cloudPlatform ?(baseOk ? '« cloud-platform » est PRÉSENT.' : '« cloud-platform » est PRÉSENT : la cause du refus est ailleurs (API ou rôle du projet).') :'« cloud-platform » est ABSENT : l\'autorisation du propriétaire n\'est pas accordée pour le déploiement actif (dans l\'éditeur du script, choisir la fonction « autoriser » > Exécuter, accepter l\'écran d\'autorisation avec le compte propriétaire, puis redéployer en nouvelle version).') };
      }, function (err) { return { ok: false, bon: false, texte: 'Service e-mail non joignable (' + (err && err.message ? err.message : 'erreur réseau ou autorisation du script') + ')' }; });
    },
    /* SUPPRIMER LE COMPTE DE CONNEXION (global, une seule fois) : l'adresse n'est envoyee qu'au script, jamais ecrite dans la base ; le script refuse s'il reste une fiche dans un environnement */
    supprimerCompte: function (adresse) {
      if (!aRoleAdmin(Roles.liste() || [])) return Promise.resolve({ ok: false, message: 'Réservé aux Admin' });
      var c = cleDAdresse(adresse); if (c.erreur) return Promise.resolve({ ok: false, message: c.erreur });
      return Emails.appeler({ action: 'delete_login', adresse: adresseNormalisee(adresse) }).then(function (r) {
        if (!r || !r.ok) return { ok: false, message: 'Refusé : ' + ((r && r.error) || 'erreur') };
        return { ok: true, message: r.supprime ? 'Compte de connexion supprimé' : (r.note || 'Aucun compte de connexion pour cette adresse') };
      }, function (err) { return { ok: false, message: "Service e-mail non joignable (" + (err && err.message ? err.message : 'erreur réseau ou autorisation du script') + ") : rien n'a été modifié" }; });
    }
  };
})();
