/* Service d'e-mails et d'administration de la nouvelle application Scanpocket (Google Apps Script) - VERSION 1.0.5 (18/10/2026 01:29).
   UN SEUL script pour les trois environnements (dev, test, prod) d'UNE base Firebase (projet scanpocket-7edc8) : chaque requete porte « env » et tout se passe sous <env>/ dans la base.
   Contrat avec l'application : Plan\CONTRAT_APPLI_CODEGS.md. Ce fichier ne reprend rien de l'ancien script : ne JAMAIS y coller l'ancien Code.gs.

   Actions (toutes : { action, idToken, env, ... } -> { ok, ... }) :
   - notify (personne active ; role verifie par evenement) : relit l'evenement dans la base, calcule les destinataires depuis personnes/, envoie les e-mails, ecrit emails/<id> ;
   - test, sched_now, trigger_status|install|remove, clean, diagnostic_auth, delete_login (Admin) ; restore (SuperAdmin).
   L'anonymisation n'est PAS ici : l'application la fait elle-meme sous <env>/ (regles de la base).

   Droits : le script lit et ecrit la base avec le jeton OAuth du compte qui le deploie (scope firebase.database) : les regles de la base ne s'appliquent PAS a lui. Ce compte doit etre proprietaire du projet Firebase.
   L'appelant est identifie par son jeton Firebase (accounts:lookup avec la cle d'API du projet) : adresse verifiee et compte actif exiges ; son role vient de la base (acces/<cle> -> personnes/<code>/roles), jamais de la requete.
   Le script ne lit et n'ecrit que sous <env>/ (env dans la liste blanche) ; il n'ecrit jamais personnes, acces, annuaire ni mailrules. Aucune adresse e-mail n'est ecrite dans la base ni renvoyee a l'application.
   Reglages (Proprietes du script, facultatives) : API_KEY, DB_URL, SITE. */

var VERSION_SCRIPT = '1.0.5';
var DATE_SCRIPT = '2026-10-18';
var HEURE_SCRIPT = '01:29'; /* heure locale du PC (a lire avec la commande date, pas avec TZ=Europe/Brussels sous Git Bash) a laquelle la version a ete preparee : a mettre a jour avec la date, la version et la premiere ligne a chaque livraison */
var PROJET_FIREBASE = 'scanpocket-7edc8';
var API_KEY_DEFAUT = 'AIzaSyCTzfL5QaTsKwTsBvmLDAWnlOAU7uK-FGo'; /* cle d'API web du projet : publique, ce n'est pas un secret */
var DB_DEFAUT = 'https://scanpocket-7edc8-default-rtdb.europe-west1.firebasedatabase.app';
var SITE_DEFAUT = 'https://appscanpocket.github.io/Scanpocket-app/';
var SENDER = 'Scanpocket';
var TZ = 'Europe/Brussels';
/* liste blanche des environnements : nom de la base -> etiquette des e-mails ('' = production) et dossier du site */
var ENVS = { dev: 'DEV', test: 'TEST', prod: '' };
function dossier_(env) { return env === 'prod' ? '' : env + '/'; } /* la production est publiee a la RACINE du site ; test et dev dans leur dossier : test/ et dev/ */
var JWT_RE = /^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/;
var MAX_ECHECS_DEFAUT = 1000; /* echecs de verification de jeton en 10 minutes, au-dela desquels un jeton inconnu n'est plus soumis a Google (propriete du script MAX_ECHECS, au moins 10) : le refus est toujours sur, jamais ouvert */
function maxEchecs_() { var n = Number(reglage_('MAX_ECHECS', '')); return isFinite(n) && n >= 10 ? Math.floor(n) : MAX_ECHECS_DEFAUT; }
var CACHE_JETON_S = 120;    /* duree pendant laquelle un jeton verifie n'est pas reverifie aupres de Google */
var RESERVE_EVENEMENTS = 30; /* e-mails du compte (quota Google du jour) gardes en reserve : les evenements des utilisateurs s'arretent avant */
var RESERVE_PLANIFIES = 8;   /* idem pour les envois planifies ; les traces de securite (restauration) ne sont jamais bloquees */
var JOURS_MIN_NETTOYAGE = 30; /* minimum du nettoyage du journal des e-mails (automatique et manuel) ; seul le SuperAdmin peut, en manuel, tout supprimer (0 jour) ; chaque nettoyage manuel laisse une ligne de trace */
var CODE_RE = /^[a-z0-9@,_+-]{1,150}$/;
var CLE_RE = /^[a-z0-9@,_+-]{1,768}$/;

/* ---------- reglages ---------- */
function reglage_(nom, defaut) {
  try { var v = PropertiesService.getScriptProperties().getProperty(nom); if (v) return v; } catch (e) { /* proprietes indisponibles : valeur par defaut */ }
  return defaut;
}
function apiKey_() { return reglage_('API_KEY', API_KEY_DEFAUT); }
function dbUrl_() { return reglage_('DB_URL', DB_DEFAUT).replace(/\/+$/, ''); }
function site_() { return reglage_('SITE', SITE_DEFAUT); }

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* Une simple visite de l'adresse du script : version, et un controle des droits sur la base (lecture d'un chemin qui n'existe pas : 200 = droits ok, 401/403 = le compte du script n'est pas proprietaire du projet).
   Aucune donnee n'est lue ni renvoyee. */
function doGet() {
  return out_({ ok: true, service: 'scanpocket-mail', version: VERSION_SCRIPT, date: DATE_SCRIPT, heure: HEURE_SCRIPT, note: 'Utiliser POST' });
}

/* ---------- acces a la base avec les droits du script ---------- */
function db_(method, path, body) {
  var o = { method: method, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (body !== undefined) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(dbUrl_() + path, o);
  var c = r.getResponseCode(), t = r.getContentText();
  if (c >= 300) throw new Error('base ' + c + ' : ' + String(t).slice(0, 120));
  return t ? JSON.parse(t) : null;
}
function envOk_(env) { return typeof env === 'string' && Object.prototype.hasOwnProperty.call(ENVS, env); }
/* un segment de chemin : refuse tout caractere interdit dans une cle Firebase (. $ # [ ] /) ou de controle ; sinon encode */
function seg_(s) {
  s = String(s);
  if (!s || s.length > 760 || /[.$#\[\]\/\u0000-\u001f\u007f]/.test(s)) throw new Error('identifiant invalide');
  return encodeURIComponent(s);
}
/* chemin d'une donnee SOUS l'environnement : le seul constructeur de chemins du script (env verifie, segments verifies) */
function p_(env, segs, requete) {
  if (!envOk_(env)) throw new Error('environnement inconnu');
  return '/' + env + '/' + segs.map(seg_).join('/') + '.json' + (requete ? '?' + requete : '');
}
/* cle d'un article dans items/ : comme l'application (cleCode) */
function cleItem_(code) { return encodeURIComponent(String(code)).replace(/\./g, '%2E'); }
function mkey_(email) { return String(email).trim().toLowerCase().replace(/\./g, ','); }

function codeValide_(c) { return typeof c === 'string' && CODE_RE.test(c); }
/* texte d'erreur sans adresse : l'adresse du destinataire est remplacee par son code, toute autre adresse est retiree */
function sansAdresse_(texte, email, code) {
  var t = String(texte == null ? '' : texte);
  if (email) t = t.split(email).join(code || '');
  return t.replace(/[A-Za-z0-9._%+'\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, '');
}
/* texte venant du client, rendu inoffensif dans un e-mail : plus de retour a la ligne ni de [ ] * ` < > (donc plus de lien, de gras ni de balise), longueur limitee */
function texteSur_(s, max) { return String(s == null ? '' : s).replace(/(https?:\/\/|www\.)\S*/gi, ' ').replace(/[\u0000-\u001f\u007f\[\]*`<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
function nombre_(x) { var n = Number(x); return isFinite(n) ? n : 0; }
function esc_(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function dateHeure_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'); }
function etiquette_(env) { return ENVS[env]; }

/* ---------- identite de l'appelant ---------- */
/* Google verifie le jeton Firebase (cle d'API du projet : un jeton d'un autre projet est refuse) ; l'adresse doit etre verifiee et le compte non desactive */
function verifierJeton_(idToken) {
  /* 1) forme d'un JWT (3 segments base64url, 4 ko au plus) : sinon refus SANS aucun appel externe */
  if (typeof idToken !== 'string' || idToken.length > 4096 || !JWT_RE.test(idToken)) return { erreur: 'jeton invalide' };
  /* 2) jeton deja verifie il y a peu : on ne rappelle pas Google (la duree est courte : un compte desactive ou retire est de toute facon recontrole dans la base a chaque requete) */
  var cache = null, cleCache = '';
  try { cache = CacheService.getScriptCache(); cleCache = 'j' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)); var connu = cache.get(cleCache); if (connu) return { email: connu }; } catch (e0) { cache = null; }
  /* 3) trop d'echecs recents (jetons faux) : on n'appelle plus Google pour un jeton inconnu, ce qui protege le quota d'appels du script ; les jetons deja verifies (cache) continuent de passer */
  var echecs = 0; try { echecs = Number(cache && cache.get('echecs')) || 0; } catch (e1) { echecs = 0; }
  if (echecs >= maxEchecs_()) return { erreur: 'trop de tentatives, reessayez dans quelques minutes' };
  var echec = function (msg) { try { if (cache) cache.put('echecs', String(echecs + 1), 600); } catch (e2) { /* sans gravite */ } return { erreur: msg }; };
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey_()), {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true
  });
  var u = {}; try { u = JSON.parse(r.getContentText() || '{}') || {}; } catch (e) { u = {}; }
  if (r.getResponseCode() !== 200 || !u.users || !u.users[0]) return echec('jeton invalide');
  var c = u.users[0];
  if (c.disabled === true) return { erreur: 'compte desactive' };
  if (c.emailVerified !== true) return { erreur: 'adresse e-mail non verifiee' };
  var email = String(c.email || '').trim().toLowerCase();
  if (!email) return echec('jeton invalide');
  try { if (cache) cache.put(cleCache, email, CACHE_JETON_S); } catch (e3) { /* sans gravite */ }
  return { email: email };
}
/* la personne, comme le font les regles : <env>/acces/<cle> = code ; <env>/personnes/<code> avec cle == ma cle et etat actif ; roles = cles a true */
function identifier_(env, idToken) {
  var j = verifierJeton_(idToken);
  if (j.erreur) return j;
  var cle = mkey_(j.email);
  if (!CLE_RE.test(cle)) return { erreur: 'compte non autorise' };
  var code = db_('get', p_(env, ['acces', cle]));
  if (!codeValide_(code)) return { erreur: 'compte non autorise' };
  var f = db_('get', p_(env, ['personnes', code]));
  if (!f || typeof f !== 'object' || f.cle !== cle || f.etat !== 'actif') return { erreur: 'compte non autorise' };
  var roles = {}; Object.keys(f.roles || {}).forEach(function (k) { if (f.roles[k] === true) roles[k] = true; });
  return { env: env, email: j.email, cle: cle, code: code, nom: String(f.nom || code), roles: roles, cache: {} };
}
function aRole_(ctx, r) { return ctx.roles[r] === true; }
function estAdmin_(ctx) { return aRole_(ctx, 'admin') || aRole_(ctx, 'superadmin'); }

/* ---------- point d'entree ---------- */
function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    if (!req || typeof req !== 'object') return out_({ ok: false, error: 'requete invalide' });
    var idToken = String(req.idToken || '');
    if (!idToken) return out_({ ok: false, error: 'jeton manquant' });
    var env = req.env;
    if (!envOk_(env)) return out_({ ok: false, error: 'environnement inconnu' });
    var ctx = identifier_(env, idToken);
    if (ctx.erreur) return out_({ ok: false, error: ctx.erreur });
    var action = String(req.action || 'notify');
    var ADMIN_ACTIONS = { test: 1, clean: 1, trigger_status: 1, trigger_install: 1, trigger_remove: 1, sched_now: 1, diagnostic_auth: 1, delete_login: 1 };
    if (ADMIN_ACTIONS.hasOwnProperty(action) && !estAdmin_(ctx)) return out_({ ok: false, error: 'droits insuffisants (admin requis)' });
    if (action === 'test') return out_(sendTo_(ctx, 'test', 'test~' + Date.now(), [{ email: ctx.email, name: ctx.nom, code: ctx.code }], null, { env: etiquette_(env) ? ' ' + etiquette_(env) : '', date: now_() }, site_() + dossier_(env), "Ouvrir l'application"));
    if (action === 'clean') {
      var days = Number(req.days);
      if (!isFinite(days) || days > 3650 || days % 1 !== 0 || days < 0) return out_({ ok: false, error: 'duree invalide' });
      if (days === 0 && !aRole_(ctx, 'superadmin')) return out_({ ok: false, error: 'tout supprimer (0 jour) est reserve au SuperAdmin' });
      if (days > 0 && days < JOURS_MIN_NETTOYAGE) return out_({ ok: false, error: 'duree minimale : ' + JOURS_MIN_NETTOYAGE + ' jours (0 = tout supprimer, SuperAdmin seulement)' });
      return out_({ ok: true, removed: clean_(ctx, days, true) });
    }
    if (action === 'trigger_status') return out_(triggerStatus_());
    if (action === 'trigger_install') return out_(triggerInstall_(Number(req.minutes)));
    if (action === 'trigger_remove') return out_(triggerRemove_());
    if (action === 'sched_now') {
      var rr = schedEnv_(env, String(req.id || ''), true), sent = 0, err = '';
      rr.forEach(function (x) { sent += (x.res && x.res.sent) || 0; if (x.res && x.res.error) err = x.res.error; });
      return out_(rr.length ? { ok: !err || sent > 0, sent: sent, error: err || undefined, note: sent ? '' : ((rr[0].res && rr[0].res.note) || '') } : { ok: false, error: 'envoi planifie introuvable' });
    }
    if (action === 'restore') {
      if (!aRole_(ctx, 'superadmin')) return out_({ ok: false, error: 'droits insuffisants (SuperAdmin requis)' });
      return out_(restauration_(ctx, req));
    }
    if (action === 'delete_login') return out_(supprimerCompte_(ctx, req));
    if (action === 'diagnostic_auth') return out_(diagnosticAuth_(ctx));
    if (action === 'notify') return out_(notify_(ctx, String(req.event || ''), String(req.id || ''), (req.extra && typeof req.extra === 'object') ? req.extra : {}));
    return out_({ ok: false, error: 'action inconnue' });
  } catch (err2) {
    return out_({ ok: false, error: sansAdresse_(String(err2 && err2.message ? err2.message : err2), '', '').slice(0, 160) });
  }
}

/* ---------- modeles de messages (modifiables dans l'application : Administration > E-mails > Texte du message) ----------
   Mots entre accolades remplaces a l'envoi ; une ligne dont une valeur est vide est supprimee. Ils sont IDENTIQUES a DEF_TPL de l'application (un test le verifie).
   Mise en forme : **gras**, *italique*, [texte](adresse), "- " en debut de ligne = puce, ligne vide = nouveau paragraphe. */
var DEFAULT_TPL = {
  demande: { s: "[Scanpocket{env}] Nouvelle demande : {piece} ({quantite})", m: "Bonjour {nom},\n\nNouvelle demande d'articles de **{demandeur}** :\n\n- **{piece}** ({code})\n- Quantité : **{quantite}**\n- Destination : {destination}\n- Commentaire : {commentaire}" },
  decision: { s: "[Scanpocket{env}] Demande {decision} : {piece}", m: "Bonjour {nom},\n\nTa demande a été **{decision}** par {decideur} :\n\n- **{piece}** ({code})\n- Quantité : {quantite}\n- Destination : {destination}\n- Motif : {motif}" },
  reception: { s: "[Scanpocket{env}] Réception enregistrée : {piece} ({recu})", m: "Bonjour {nom},\n\nUne réception a été enregistrée par {decideur} :\n\n- **{piece}** ({code})\n- Reçu : **{recu}** sur {quantite} demandées\n- Destination : {destination}\n- Commentaire : {commentaire}" },
  cloture: { s: "[Scanpocket{env}] Demande clôturée : {piece}", m: "Bonjour {nom},\n\nLa demande suivante a été clôturée par {decideur} :\n\n- **{piece}** ({code})\n- Quantité : {quantite}\n- Destination : {destination}" },
  sched_acommander: { s: "[Scanpocket{env}] {nb} article(s) à commander", m: "Bonjour {nom},\n\nÉtat du {date} : **{nb}** article(s) sont sous leur seuil de commande.\n\n{liste}" },
  sched_peremptions: { s: "[Scanpocket{env}] {nb} ligne(s) de stock périmée(s) ou proche(s) de leur date", m: "Bonjour {nom},\n\nÉtat du {date} : **{nb}** ligne(s) de stock sont périmées ou le seront dans les **{jours}** jours.\n\n{liste}" },
  sched_demandes: { s: "[Scanpocket{env}] {nb} demande(s) en cours", m: "Bonjour {nom},\n\nÉtat du {date} : **{nb}** demande(s) d'articles en cours.\n\n{liste}" },
  resume: { s: "[Scanpocket{env}] {nb} article(s) à commander après {source}", m: "Bonjour {nom},\n\nAprès {source}, **{nb}** article(s) sont sous leur seuil de commande :\n\n{liste}" },
  inventaire: { s: "[Scanpocket{env}] Inventaire terminé : {session}", m: "Bonjour {nom},\n\nL'inventaire **{session}** ({perimetre}) est terminé, par {par}.\n\n- Lignes comptées : **{comptees}** sur {total}\n- Non comptées : **{non}**\n- Écarts à traiter : **{ecarts}**\n- Écarts tolérés : {toleres}\n\n{liste}" },
  seuil: { s: "[Scanpocket{env}] À commander : {piece}", m: "Bonjour {nom},\n\n**{piece}** ({code}) est passée sous son seuil de commande.\n\n- Stock : **{stock}**\n- Seuil : {seuil}" },
  test: { s: "[Scanpocket{env}] Test e-mail", m: "Bonjour {nom},\n\nCeci est un **e-mail de test** envoyé le {date}.\n\nSi tu le lis, l'envoi fonctionne." }
};
/* roles autorises a PRODUIRE chaque evenement : ceux que les regles du journal exigent pour ecrire l'evenement lui-meme */
var EVENT_ROLES = {
  demande: ['operateur', 'inventaire', 'superuser', 'admin'],
  decision: ['admin', 'superuser'],
  reception: ['admin', 'superuser', 'operateur'],
  cloture: ['admin', 'superuser'],
  seuil: ['operateur', 'inventaire', 'superuser', 'admin'],
  resume: ['admin', 'superuser'],
  inventaire: ['admin', 'superuser']
};
/* nombre maximal d'envois declenches par UNE personne, pour UN evenement, par jour (heure de Bruxelles) */
var QUOTA_JOUR = { demande: 100, decision: 200, reception: 200, cloture: 200, seuil: 300, resume: 10, inventaire: 20 };

/* ---------- les personnes de l'environnement (une seule lecture par requete) ---------- */
function personnes_(ctx) {
  if (!ctx.cache.personnes) ctx.cache.personnes = db_('get', p_(ctx.env, ['personnes'])) || {};
  return ctx.cache.personnes;
}
/* TOUT texte lu dans la base et insere dans un e-mail passe par texteSur_ (plus de lien, de crochets, de * ni de balises) : la mise en forme ne vient QUE du modele, jamais des donnees saisies dans l'application */
function nomDe_(ctx, code) { var f = personnes_(ctx)[code]; return texteSur_((f && f.nom) || code, 80); }
function nomArticle_(it, defaut) { return texteSur_((it && it.name) || defaut, 120); }
function adresseDe_(fiche) { var a = String((fiche && fiche.cle) || '').replace(/,/g, '.'); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a) ? a : ''; }
/* une liste lue dans la base : un tableau, ou un objet a cles numeriques si des cases manquent (Firebase) */
function liste_(o) { return Array.isArray(o) ? o : (o && typeof o === 'object' ? Object.keys(o).map(function (k) { return o[k]; }) : []); }
/* destinataires : le demandeur (si la regle le demande), les personnes ACTIVES ayant un des roles, les personnes designees (CODES). Une adresse n'est reconstruite qu'au moment d'envoyer. */
function recipients_(ctx, rule, requesterCode) {
  var all = personnes_(ctx), want = {}, out = [];
  function pousser(code, f) {
    if (want[code]) return; want[code] = 1;
    var a = adresseDe_(f);
    if (!a) { out.push({ email: '', name: '', code: code, nonResolu: true }); return; }
    out.push({ email: a, name: texteSur_(f.nom || code, 80), code: code });
  }
  function actif(code) { var f = all[code]; return f && typeof f === 'object' && f.etat === 'actif' ? f : null; }
  if (rule.req && requesterCode) { var fr = actif(requesterCode); if (fr) pousser(requesterCode, fr); }
  var rl = liste_(rule.roles).map(function (x) { return String(x).toLowerCase(); });
  Object.keys(all).forEach(function (code) {
    var f = actif(code); if (!f || !f.roles) return;
    if (rl.some(function (x) { return f.roles[x] === true; })) pousser(code, f);
  });
  /* un code inconnu ou une personne qui n'est plus active n'est PAS envoye : une ligne le signale dans le journal des e-mails */
  liste_(rule.people).forEach(function (p) {
    var f = actif(String(p));
    if (f) pousser(String(p), f); else out.push({ email: '', name: '', code: '', nonResolu: true });
  });
  return out;
}

/* ---------- compteurs et reperes d'envoi : <env>/emailsent ---------- */
function jourCourt_() { return Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'); }
function quota_(ctx, event) {
  var chemin = p_(ctx.env, ['emailsent', 'q~' + ctx.code + '~' + event + '~' + jourCourt_()]);
  return { n: Number(db_('get', chemin)) || 0, chemin: chemin, max: QUOTA_JOUR[event] };
}
function lgText_(item, lgId) {
  var a = item && item.lg;
  if (!a || !lgId) return '';
  if (!Array.isArray(a)) a = Object.keys(a).map(function (k) { return a[k]; });
  for (var i = 0; i < a.length; i++) {
    if (a[i] && a[i].id === lgId) {
      var l = a[i], p = [];
      if (l.mg && l.mg !== 'Principal') p.push(l.mg);
      if (l.em) p.push(l.em);
      if (l.cd) p.push(l.cd);
      if (l.un) p.push(l.un);
      return p.join(' · ');
    }
  }
  return '';
}
function idOk_(id) { return typeof id === 'string' && id.length > 0 && id.length <= 200 && !/[.$#\[\]\/\u0000-\u001f\u007f]/.test(id); }
function itemDe_(ctx, code) { return db_('get', p_(ctx.env, ['items', cleItem_(code)])); }
/* stock d'un article : quantite de la fiche + somme des mouvements de ce code (index code du journal) */
function stockDe_(ctx, item, code) {
  var mv = db_('get', p_(ctx.env, ['mouvements'], 'orderBy=%22code%22&equalTo=' + encodeURIComponent(JSON.stringify(String(code))))) || {};
  var s = Number(item.qty) || 0;
  Object.keys(mv).forEach(function (k) { s += Number(mv[k] && mv[k].delta) || 0; });
  return Math.round(s * 1000) / 1000;
}

/* ---------- evenements ---------- */
function notify_(ctx, event, id, extra) {
  var env = ctx.env;
  if (!EVENT_ROLES.hasOwnProperty(event)) return { ok: false, error: 'evenement inconnu' };
  if (!EVENT_ROLES[event].some(function (r) { return aRole_(ctx, r); })) return { ok: false, error: 'droits insuffisants pour cet evenement (' + event + ')' };
  var rule = db_('get', p_(env, ['mailrules', event]));
  if (!rule || !rule.on) return { ok: true, sent: 0, note: 'aucune regle active pour cet evenement' };

  var did = '', item = null, req = null, who = '', dedupe = '';
  var V = { env: etiquette_(env) ? ' ' + etiquette_(env) : '' };
  var link = site_() + dossier_(env);

  if (event === 'demande' || event === 'decision' || event === 'reception' || event === 'cloture') {
    if (!id) return { ok: false, error: 'identifiant manquant' };
    if (!idOk_(id)) return { ok: false, error: 'identifiant invalide' };
    var mv = db_('get', p_(env, ['mouvements', id]));
    if (!mv) return { ok: false, error: 'evenement introuvable (pas encore synchronise ?)' };
    if (!ctx.code || mv.by !== ctx.code) return { ok: false, error: 'evenement ecrit par une autre personne' }; /* on ne signale que ses propres evenements */
    did = event === 'demande' ? id : (mv.demande || String(id).replace(/~[dc]$/, ''));
    if (!idOk_(did)) return { ok: false, error: 'demande introuvable' };
    req = event === 'demande' ? mv : db_('get', p_(env, ['mouvements', did]));
    if (!req || req.type !== 'demande') return { ok: false, error: 'demande introuvable' };
    var type = String(mv.type);
    if (event === 'demande' && type !== 'demande') return { ok: false, error: 'evenement invalide' };
    if (event === 'decision' && type !== 'approbation' && type !== 'refus') return { ok: false, error: 'evenement invalide' };
    if (event === 'reception' && type !== 'reception') return { ok: false, error: 'evenement invalide' };
    if (event === 'cloture' && type !== 'cloture') return { ok: false, error: 'evenement invalide' };
    item = itemDe_(ctx, req.code) || { name: req.code };
    who = req.by;
    V.piece = nomArticle_(item, req.code); V.code = texteSur_(req.code, 150); V.quantite = nombre_(req.saisie);
    V.destination = texteSur_(lgText_(item, req.lg), 120);
    V.demandeur = nomDe_(ctx, req.by);
    if (event === 'demande') V.commentaire = texteSur_(req.note, 300);
    if (event !== 'demande') V.decideur = nomDe_(ctx, mv.by);
    if (event === 'decision') { V.decision = type === 'approbation' ? 'approuvée' : 'refusée'; V.motif = texteSur_(mv.note, 300); }
    if (event === 'reception') { V.recu = nombre_(mv.delta); V.commentaire = texteSur_(mv.note, 300); }
    dedupe = event + '~' + id;
  } else if (event === 'seuil') {
    var code = String(extra.code || '');
    if (!code) return { ok: false, error: 'code manquant' };
    item = itemDe_(ctx, code);
    if (!item || item.del || item.d) return { ok: false, error: 'piece introuvable' };
    var seuilPiece = (item.mn === undefined || item.mn === null || item.mn === '') ? NaN : Number(item.mn);
    var stockPiece = stockDe_(ctx, item, code); /* calcule ICI depuis la base : le stock annonce par le client n'est pas cru */
    if (!isFinite(seuilPiece) || stockPiece > seuilPiece) return { ok: false, error: 'piece non sous son seuil' };
    dedupe = 'seuil~' + cleItem_(code) + '~' + jourCourt_(); /* un code d'article peut contenir un point : il est encode comme la cle de l'article */
    V.piece = nomArticle_(item, code); V.code = texteSur_(code, 150); V.stock = stockPiece; V.seuil = seuilPiece;
  } else if (event === 'resume') {
    var its = Array.isArray(extra.items) ? extra.items : [];
    if (!idOk_(id) || !its.length || its.length > 500) return { ok: false, error: 'liste invalide' };
    var rows = [];
    for (var q = 0; q < Math.min(its.length, 30); q++) {
      var it2 = itemDe_(ctx, String((its[q] && its[q].code) || ''));
      if (!it2 || it2.mn === undefined) continue;
      var stk = nombre_(its[q] && its[q].stock), mn = Number(it2.mn);
      rows.push('- **' + nomArticle_(it2, '') + '** : ' + stk + ' (seuil ' + mn + '), manque ' + Math.max(1, mn - stk));
    }
    if (its.length > 30) rows.push('- … et ' + (its.length - 30) + " autre(s) : voir l'application");
    V.nb = its.length; V.liste = rows.join('\n'); V.source = texteSur_(extra.source, 80) || 'un import';
    dedupe = 'resume~' + id;
  } else if (event === 'inventaire') {
    /* fin d'une session d'inventaire : la session doit exister sur le serveur et etre terminee ; les chiffres viennent de l'application */
    if (!idOk_(id)) return { ok: false, error: 'inventaire introuvable ou pas encore termine (pas encore synchronise ?)' };
    var ses = db_('get', p_(env, ['inventaires', id]));
    if (!ses || !ses.fin) return { ok: false, error: 'inventaire introuvable ou pas encore termine (pas encore synchronise ?)' };
    V.session = texteSur_(ses.nom, 80);
    var nbCod = ses.cod ? (Array.isArray(ses.cod) ? ses.cod.length : Object.keys(ses.cod).length) : 0; /* session limitee a une liste d'articles (cod) */
    V.perimetre = texteSur_((ses.mg ? 'Magasin ' + ses.mg : 'Tous les magasins') + (ses.em ? ' · zone ' + ses.em : '') + (nbCod ? ' · liste de ' + nbCod + ' article' + (nbCod > 1 ? 's' : '') : ''), 120); /* recalcule depuis la session, pas depuis le client */
    V.par = nomDe_(ctx, ses.finBy || ses.by);
    V.comptees = nombre_(extra.comptees); V.total = nombre_(extra.total); V.non = nombre_(extra.non); V.ecarts = nombre_(extra.ecarts); V.toleres = nombre_(extra.toleres);
    /* les ecarts les plus importants (5 au plus) : les noms des pieces sont relus dans la base, pas de prix dans le message ; le seul texte du client (« par ») est nettoye */
    var top = Array.isArray(extra.top) ? extra.top : [], lignesTop = [];
    for (var w = 0; w < Math.min(top.length, 5); w++) {
      var tt = top[w] || {}, itw = itemDe_(ctx, String(tt.code || ''));
      if (!itw) continue;
      lignesTop.push('- **' + nomArticle_(itw, '') + '** : attendu ' + nombre_(tt.att) + ', compté ' + nombre_(tt.cpt) + ' (écart ' + (nombre_(tt.d) > 0 ? '+' : '') + nombre_(tt.d) + (tt.st === 'tolere' ? ', toléré' : '') + '), par ' + (texteSur_(tt.par, 40) || '?'));
    }
    V.liste = lignesTop.length ? 'Écarts les plus importants :\n\n' + lignesTop.join('\n') : '';
    dedupe = 'inventaire~' + id;
  } else {
    return { ok: false, error: 'evenement inconnu' };
  }

  /* deja envoye pour cet evenement ? */
  var cheminMarque = p_(env, ['emailsent', dedupe]);
  if (db_('get', cheminMarque)) return { ok: true, sent: 0, dup: true };
  /* limite journaliere : une personne ne peut pas declencher d'envois en rafale avec des identifiants inventes */
  var quota = quota_(ctx, event);
  if (quota.n >= quota.max) return { ok: false, error: 'limite journaliere atteinte pour cet evenement (' + quota.max + ')' };

  var to = recipients_(ctx, rule, who);
  if (!to.length) return { ok: true, sent: 0, note: 'aucun destinataire' };
  if (mailRestant_() - to.length < RESERVE_EVENEMENTS) return { ok: false, error: "quota quotidien d'e-mails du service presque epuise : reessayez demain" };
  var lnk = event === 'inventaire' ? link + '?inventaire=' + encodeURIComponent(String(id)) : event === 'seuil' ? link + '?piece=' + encodeURIComponent(String(extra.code || '')) : (event === 'resume' ? link + '?filtre=commander' : link + '?demande=' + encodeURIComponent(String(did)));
  var lab = event === 'inventaire' ? 'Ouvrir le rapport' : event === 'seuil' ? 'Ouvrir la pièce' : (event === 'resume' ? 'Voir les pièces à commander' : 'Ouvrir la demande');
  var res = sendTo_(ctx, event, dedupe, to, rule, V, lnk, lab);
  db_('put', cheminMarque, Date.now());
  db_('put', quota.chemin, quota.n + 1);
  autoClean_(ctx);
  return res;
}

/* ---------- journal des e-mails : <env>/emails/<id> (sans adresse ni nom : by et to sont des CODES) ---------- */
function cleJournal_(suffixe) { return Date.now() + '-' + suffixe; }
function journal_(ctx, entry, suffixe) {
  db_('put', p_(ctx.env, ['emails', cleJournal_(suffixe || Math.random().toString(36).slice(2, 8))]), entry);
}
/* e-mails que le compte du script peut encore envoyer aujourd'hui (quota Google : 100 en Gmail, 1 500 en Workspace) ; inconnu = on n'empeche rien */
function mailRestant_() { try { var n = Number(MailApp.getRemainingDailyQuota()); return isFinite(n) ? n : 100000; } catch (e) { return 100000; } }
var FORME_LIBRE = { env: 1, date: 1, liste: 1, lien: 1 }; /* variables qui ne passent pas par texteSur_ (valeurs techniques ou construites par le script) */
/* envoi : un message par destinataire, texte du modele (personnalise ou d'origine) */
function sendTo_(ctx, event, dedupe, to, rule, V, link, label) {
  var sent = 0, errs = [];
  var def = DEFAULT_TPL[(rule && rule.tplKey) || event] || DEFAULT_TPL.test;
  var sTpl = (rule && rule.subject) ? String(rule.subject) : def.s;
  var mTpl = (rule && rule.msg) ? String(rule.msg) : def.m;
  var ownLink = mTpl.indexOf('{lien}') >= 0; /* si le message place lui-meme {lien}, pas de bouton automatique */
  to.forEach(function (p, i) {
    if (p.nonResolu) { /* code inconnu ou personne plus active : rien n'est envoye, une ligne le signale (sans adresse) */
      journal_(ctx, { t: Date.now(), at: now_(), ev: event, ref: dedupe, by: ctx.code, to: '', subject: '', ok: false, err: 'destinataire non résolu (code inconnu ou personne non active)' }, i + '-' + Math.random().toString(36).slice(2, 6));
      errs.push('destinataire non résolu'); return;
    }
    /* filet de securite : tout texte libre passe par texteSur_ meme si une source l'a oublie ; seules 'liste' (construite ici, puces) et les champs techniques gardent leur mise en forme */
    var vars = {}; for (var k in V) vars[k] = (typeof V[k] === 'string' && !FORME_LIBRE[k]) ? texteSur_(V[k], 400) : V[k];
    vars.nom = texteSur_(p.name, 80); vars.lien = link || '';
    var subject = fill_(sTpl, vars, false).replace(/\s*\n\s*/g, ' ').slice(0, 200);
    var text = fill_(mTpl, vars, true);
    var entry = { t: Date.now(), at: now_(), ev: event, ref: dedupe, by: ctx.code, to: p.code || '', subject: subject, ok: true };
    try {
      MailApp.sendEmail({ to: p.email, subject: subject, name: SENDER,
        body: md2text_(text) + (link && !ownLink ? '\n\n' + label + ' : ' + link : '') + '\n\n-- \nScanpocket · Your Inventory. In Your Pocket.',
        htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#14213d">' + md2html_(text) +
          (link && !ownLink ? '<p><a href="' + esc_(link) + '" style="background:#ffc300;color:#14213d;text-decoration:none;font-weight:bold;padding:10px 16px;border-radius:8px;display:inline-block">' + esc_(label) + '</a></p>' : '') +
          '<p style="color:#777;font-size:12px">Scanpocket · Your Inventory. In Your Pocket.</p></div>' });
      sent++;
    } catch (err) {
      entry.ok = false; entry.err = sansAdresse_(err && err.message ? err.message : err, p.email, p.code).slice(0, 200); errs.push((p.code || '(sans code)') + ' : ' + entry.err);
    }
    journal_(ctx, entry, i + '-' + Math.random().toString(36).slice(2, 6));
  });
  return errs.length ? { ok: sent > 0, sent: sent, error: errs.join(' | ') } : { ok: true, sent: sent };
}

/* remplace {mot} ; avec dropEmpty, une ligne contenant une valeur vide est supprimee ; un mot inconnu reste tel quel */
function fill_(tpl, vars, dropEmpty) {
  var lines = String(tpl).replace(/\r/g, '').split('\n'), out = [];
  lines.forEach(function (line) {
    var drop = false;
    var l = line.replace(/\{([a-z_]+)\}/g, function (all, k) {
      if (!Object.prototype.hasOwnProperty.call(vars, k)) return all;
      var v = vars[k];
      if (v === undefined || v === null || String(v).trim() === '') { drop = true; return ''; }
      return String(v);
    });
    if (dropEmpty && drop) return;
    out.push(l);
  });
  return out.join('\n');
}
/* mise en forme : **gras**, *italique*, [texte](https://...), "- " puces, ligne vide = paragraphe (tout le reste est protege) */
function inline_(s) {
  s = esc_(s);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  return s;
}
function md2html_(t) {
  var out = [];
  String(t).replace(/\r/g, '').split(/\n{2,}/).forEach(function (b) {
    var lines = b.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return;
    if (lines.every(function (l) { return /^\s*- /.test(l); })) {
      out.push('<ul style="margin:6px 0 6px 18px;padding:0">' + lines.map(function (l) { return '<li>' + inline_(l.replace(/^\s*- /, '')) + '</li>'; }).join('') + '</ul>');
    } else {
      out.push('<p style="margin:8px 0">' + lines.map(inline_).join('<br>') + '</p>');
    }
  });
  return out.join('');
}
function md2text_(t) {
  return String(t).replace(/\r/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1$2')
    .replace(/^[ \t]*- /gm, '• ');
}

/* ---------- nettoyage du journal des e-mails ---------- */
function clean_(ctx, days, manual) {
  var env = ctx.env;
  var cutoff = days === 0 ? Date.now() + 1 : Date.now() - days * 86400000;
  var old = db_('get', p_(env, ['emails'], 'orderBy=%22t%22&endAt=' + cutoff)) || {};
  var keys = Object.keys(old), patch = {};
  keys.forEach(function (k) { patch[k] = null; });
  if (keys.length) db_('patch', p_(env, ['emails']), patch);
  /* reperes d'envoi de plus de 400 jours et compteurs journaliers de plus de 2 jours : on les retire aussi (petits, sans index) */
  var marks = db_('get', p_(env, ['emailsent'])) || {}, mp = {}, mn = 0, lim = Date.now() - 400 * 86400000, limJour = Number(Utilities.formatDate(new Date(Date.now() - 2 * 86400000), TZ, 'yyyyMMdd'));
  Object.keys(marks).forEach(function (k) {
    if (k.indexOf('q~') === 0) { var jr = Number(k.split('~').pop()); if (isFinite(jr) && jr < limJour) { mp[k] = null; mn++; } }
    else if (typeof marks[k] === 'number' && marks[k] < lim) { mp[k] = null; mn++; }
  });
  if (mn) db_('patch', p_(env, ['emailsent']), mp);
  if (manual) {
    journal_(ctx, { t: Date.now(), at: now_(), ev: 'nettoyage', ref: 'clean', by: ctx.code, to: '', subject: (days ? 'nettoyage du journal par ' : 'nettoyage complet du journal par ') + (ctx.code || '(sans code)') + ', ' + now_() + ' : ' + keys.length + ' ligne(s) supprimee(s)' + (days ? ' (plus de ' + days + ' jour(s))' : ''), ok: true }, 'clean');
  }
  return keys.length;
}
/* nettoyage automatique : une fois par jour au plus, selon la duree choisie dans l'ecran E-mails */
function autoClean_(ctx) {
  try {
    var cfg = db_('get', p_(ctx.env, ['mailrules', 'cfg'])) || {};
    var days = cfg.days === undefined ? 365 : Number(cfg.days);
    if (!(days > 0)) return;
    days = Math.max(days, JOURS_MIN_NETTOYAGE);
    var kk = p_(ctx.env, ['emailsent', '_lastclean']);
    var last = db_('get', kk);
    if (last && Date.now() - last < 86400000) return;
    db_('put', kk, Date.now());
    clean_(ctx, days, false);
  } catch (err) { /* sans gravite : sera retente a l'envoi suivant */ }
}

/* ---------- envois planifies ----------
   Le declencheur (cree depuis l'application) reveille runSchedules() regulierement ; il parcourt les trois environnements. Chaque envoi planifie est enregistre dans <env>/mailrules/schedules/<id>.
   Le script envoie un envoi quand son creneau (jour/heure) est passe et qu'il n'a pas deja ete envoye pour ce creneau. */
function runSchedules() {
  Object.keys(ENVS).forEach(function (env) {
    try { schedEnv_(env, null, false); } catch (err) { /* un environnement en erreur ne bloque pas les autres */ }
  });
}
/* dernier creneau prevu (Date) pour un envoi, par rapport a "now" */
function slotFor_(s, now) {
  var h = Number(s.hour) || 0;
  var y = Number(Utilities.formatDate(now, TZ, 'yyyy')), mo = Number(Utilities.formatDate(now, TZ, 'M')) - 1, d = Number(Utilities.formatDate(now, TZ, 'd'));
  var dow = Number(Utilities.formatDate(now, TZ, 'u')); /* 1 = lundi ... 7 = dimanche */
  var slot;
  if (s.freq === 'day') {
    slot = new Date(y, mo, d, h);
    if (slot.getTime() > now.getTime()) slot = new Date(y, mo, d - 1, h);
  } else if (s.freq === 'week') {
    var back = (dow - (Number(s.dow) || 1) + 7) % 7;
    slot = new Date(y, mo, d - back, h);
    if (slot.getTime() > now.getTime()) slot = new Date(y, mo, d - back - 7, h);
  } else if (s.freq === 'month') {
    var dm = Math.max(1, Math.min(28, Number(s.dom) || 1));
    slot = new Date(y, mo, dm, h);
    if (slot.getTime() > now.getTime()) slot = new Date(y, mo - 1, dm, h);
  } else return null;
  return slot;
}
function schedEnv_(env, onlyId, force) {
  var all = db_('get', p_(env, ['mailrules', 'schedules'])) || {};
  var ctx = { env: env, email: '', code: 'planification', nom: 'Envoi planifié', roles: {}, cache: {} };
  var out = [];
  Object.keys(all).forEach(function (id) {
    if (onlyId && id !== onlyId) return;
    if (!idOk_(id)) return;
    var s = all[id];
    if (!s || (!force && !s.on)) return;
    var now = new Date(), mk = p_(env, ['emailsent', 'sched~' + id]);
    if (!force) {
      var slot = slotFor_(s, now), last = Number(db_('get', mk)) || 0;
      /* a envoyer si le creneau est passe, pas deja envoye pour ce creneau, et pas trop ancien (26 h) */
      if (!slot || last >= slot.getTime() || now.getTime() - slot.getTime() > 26 * 3600 * 1000) return;
    }
    var res = sendSchedule_(ctx, id, s, force);
    db_('put', mk, Date.now());
    out.push({ id: id, res: res });
  });
  return out;
}

/* ----- calculs sur les donnees de la base (fonctions pures, testables) ----- */
function stocks_(items, mv) {
  var st = {};
  Object.keys(items || {}).forEach(function (k) { var it = items[k]; if (it && it.code && !it.d) st[it.code] = Number(it.qty) || 0; });
  Object.keys(mv || {}).forEach(function (k) { var m = mv[k]; if (m && Object.prototype.hasOwnProperty.call(st, m.code)) st[m.code] = Math.round((st[m.code] + (Number(m.delta) || 0)) * 1000) / 1000; });
  return st;
}
function demandes_(mv) {
  var dem = {}, ap = {}, cl = {}, got = {}, md = {};
  Object.keys(mv || {}).forEach(function (k) {
    var m = mv[k]; if (!m) return;
    if (m.type === 'demande') dem[k] = m;
    else if (m.type === 'approbation' || m.type === 'refus') ap[m.demande] = m;
    else if (m.type === 'cloture') cl[m.demande] = m;
    else if (m.type === 'reception') got[m.demande] = Math.round(((got[m.demande] || 0) + (Number(m.delta) || 0)) * 1000) / 1000;
    else if (m.type === 'modification') { if (!md[m.demande] || m.t > md[m.demande].t) md[m.demande] = m; }
  });
  return Object.keys(dem).map(function (id) {
    var d = dem[id], qty = md[id] ? Number(md[id].saisie) || 0 : Number(d.saisie) || 0, g = got[id] || 0, st;
    if (!ap[id]) st = 'attente';
    else if (ap[id].type === 'refus') st = 'refusee';
    else if (cl[id]) st = 'cloturee';
    else if (g >= qty) st = 'recue';
    else if (g > 0) st = 'partielle';
    else st = 'approuvee';
    return { id: id, code: d.code, qty: qty, got: g, by: d.by, t: d.t, st: st, open: st === 'attente' || st === 'approuvee' || st === 'partielle' };
  });
}
/* lignes de stock PERIMEES ou dont la date tombe dans `jours` jours (meme regle que l'application) : seules les lignes qui ont du stock comptent, une date qui n'est pas AAAA-MM-JJ est ignoree ;
   aujourdhui = 'AAAA-MM-JJ' ; renvoie { perimees, proches } = [{ name, code, pe, jours, detail }] triees par date */
function peremptions_(items, mv, jours, aujourdhui) {
  var parLigne = {};
  Object.keys(mv || {}).forEach(function (k) {
    var m = mv[k]; if (!m || !m.code) return;
    var p = parLigne[m.code] = parLigne[m.code] || {}, id = String(m.lg || '');
    p[id] = Math.round(((p[id] || 0) + (Number(m.delta) || 0)) * 1000) / 1000;
  });
  var jourOk = function (s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return '';
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return (d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])) ? m[0] : '';
  };
  var ms = function (iso) { var q = iso.split('-'); return Date.UTC(Number(q[0]), Number(q[1]) - 1, Number(q[2])); };
  var perimees = [], proches = [];
  Object.keys(items || {}).forEach(function (k) {
    var it = items[k]; if (!it || !it.code || it.del || it.d) return;
    var lg = it.lg ? (Array.isArray(it.lg) ? it.lg : Object.keys(it.lg).map(function (x) { return it.lg[x]; })) : [];
    if (!lg.length) return; /* une fiche sans lignes n'a pas de date de peremption */
    var mvs = parLigne[it.code] || {}, premiere = String(lg[0].id), ids = {}; lg.forEach(function (l) { ids[String(l.id)] = true; });
    var reste = 0; Object.keys(mvs).forEach(function (id) { if (!ids[id]) reste += mvs[id]; }); /* un mouvement sans ligne connue va a la premiere ligne */
    lg.forEach(function (l) {
      var pe = jourOk(l.pe); if (!pe) return;
      var q = (Number(l.q) || 0) + (mvs[String(l.id)] || 0) + (String(l.id) === premiere ? reste : 0);
      q = Math.round(q * 1000) / 1000;
      if (!(q > 0)) return;
      var j = Math.round((ms(pe) - ms(aujourdhui)) / 86400000);
      var det = [l.lt ? 'lot ' + l.lt : '', l.em || '', String(q).replace('.', ',') + ' ' + (l.un || (q > 1 ? 'unités' : 'unité'))].filter(Boolean).join(', ');
      var x = { name: texteSur_(it.name || it.code, 120), code: it.code, pe: pe, jours: j, detail: texteSur_(det, 160) };
      if (j < 0) perimees.push(x); else if (j <= jours) proches.push(x);
    });
  });
  var tri = function (a, b) { return a.pe < b.pe ? -1 : a.pe > b.pe ? 1 : 0; };
  return { perimees: perimees.sort(tri), proches: proches.sort(tri) };
}
function lowPieces_(items, mv) {
  var st = stocks_(items, mv), dm = demandes_(mv), pend = {};
  dm.forEach(function (x) { if (x.open) pend[x.code] = Math.round(((pend[x.code] || 0) + Math.max(0, x.qty - x.got)) * 1000) / 1000; });
  var out = [];
  Object.keys(items || {}).forEach(function (k) {
    var it = items[k];
    if (!it || !it.code || it.d || it.mn === undefined || it.mn === null || it.mn === '') return;
    var s = st[it.code], mn = Number(it.mn);
    if (!(s <= mn)) return;
    var need = Math.max(1, Math.round((mn - s) * 1000) / 1000), p = pend[it.code] || 0;
    out.push({ name: it.name, code: it.code, stock: s, mn: mn, need: need, pend: p, order: Math.max(0, Math.round((need - p) * 1000) / 1000) });
  });
  out.sort(function (a, b) { return b.order - a.order || b.need - a.need; });
  return out;
}
function sendSchedule_(ctx, id, s, force) {
  var env = ctx.env;
  var items = db_('get', p_(env, ['items'])) || {}, mv = db_('get', p_(env, ['mouvements'])) || {};
  var V = { env: etiquette_(env) ? ' ' + etiquette_(env) : '', date: dateHeure_() };
  var rows = [], nb = 0, key, link = site_() + dossier_(env), label = "Ouvrir l'application";
  var fn = function (n) { return String(n).replace('.', ','); };
  if (s.report === 'demandes') {
    key = 'sched_demandes';
    var byCode = {}; Object.keys(items).forEach(function (k) { if (items[k] && items[k].code) byCode[items[k].code] = items[k]; });
    var STL = { attente: 'en attente de décision', approuvee: 'approuvée', partielle: 'partiellement reçue' };
    var op = demandes_(mv).filter(function (x) { return x.open; }).sort(function (a, b) { return a.t - b.t; });
    nb = op.length;
    op.slice(0, 40).forEach(function (x) {
      rows.push('- **' + texteSur_((byCode[x.code] && byCode[x.code].name) || x.code, 120) + '** : ' + fn(x.qty) + ' demandée(s) par ' + nomDe_(ctx, x.by) + ' le ' + Utilities.formatDate(new Date(x.t), TZ, 'dd/MM/yyyy') + ' — ' + STL[x.st] + (x.got ? ', reçu ' + fn(x.got) : ''));
    });
    if (nb > 40) rows.push('- … et ' + (nb - 40) + " autre(s) : voir l'application");
  } else if (s.report === 'peremptions') {
    key = 'sched_peremptions';
    var reg = db_('get', p_(env, ['reglages', 'peremption'])), jours = (reg && Number(reg.jours) >= 1 && Number(reg.jours) <= 365 && Number(reg.jours) % 1 === 0) ? Number(reg.jours) : 30; /* reglage de l'environnement (Admin), 30 par defaut */
    var pe = peremptions_(items, mv, jours, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'));
    var toutes = pe.perimees.concat(pe.proches);
    nb = toutes.length; V.jours = jours;
    toutes.slice(0, 40).forEach(function (x) {
      rows.push('- **' + x.name + '** : ' + x.detail + ' — ' + (x.jours < 0 ? 'périmée depuis le ' : 'périme le ') + x.pe.split('-').reverse().join('/'));
    });
    if (nb > 40) rows.push('- … et ' + (nb - 40) + " autre(s) : voir l'application");
    link += '?peremptions=1'; label = 'Voir les péremptions';
  } else {
    key = 'sched_acommander';
    var low = lowPieces_(items, mv);
    nb = low.length;
    low.slice(0, 40).forEach(function (x) {
      rows.push('- **' + texteSur_(x.name, 120) + '** : ' + fn(x.stock) + ' (seuil ' + fn(x.mn) + '), manque ' + fn(x.need) + (x.pend ? ', déjà demandé ' + fn(x.pend) : '') + ', à commander **' + fn(x.order) + '**');
    });
    if (nb > 40) rows.push('- … et ' + (nb - 40) + " autre(s) : voir l'application");
    link += '?filtre=commander'; label = 'Voir les pièces à commander';
  }
  if (!nb && s.onlyIfAny && !force) return { ok: true, sent: 0, note: 'rien a signaler' };
  V.nb = nb; V.liste = nb ? rows.join('\n') : 'Rien à signaler.';
  var to = recipients_(ctx, s, '');
  if (!to.length) return { ok: true, sent: 0, note: 'aucun destinataire' };
  if (mailRestant_() - to.length < RESERVE_PLANIFIES) return { ok: false, error: "quota quotidien d'e-mails du service presque epuise : reessayez demain" };
  var res = sendTo_(ctx, 'planifie', 'sched~' + id + '~' + Date.now(), to, { subject: s.subject, msg: s.msg, tplKey: key }, V, link, label);
  autoClean_(ctx);
  return res;
}

/* ----- declencheur horaire : UN SEUL pour les trois environnements, gere depuis l'application (Admin) ----- */
function triggers_() {
  return ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'runSchedules'; });
}
function triggerStatus_() {
  var n = triggers_().length;
  return { ok: true, active: n > 0, count: n, minutes: Number(PropertiesService.getScriptProperties().getProperty('trig_min')) || 0 };
}
function triggerInstall_(minutes) {
  if (minutes !== 30 && minutes !== 60) return { ok: false, error: 'frequence invalide (30 ou 60 minutes)' };
  triggers_().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  var b = ScriptApp.newTrigger('runSchedules').timeBased();
  if (minutes === 60) b.everyHours(1).create(); else b.everyMinutes(30).create();
  PropertiesService.getScriptProperties().setProperty('trig_min', String(minutes));
  return triggerStatus_();
}
function triggerRemove_() {
  triggers_().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  PropertiesService.getScriptProperties().deleteProperty('trig_min');
  return triggerStatus_();
}

/* ---------- restauration exacte (SuperAdmin) ----------
   Remplace les donnees de l'environnement par celles d'une SAUVEGARDE COMPLETE (fichier version 4 de l'application, archive zip en base64 : req.zip, ou texte : req.json).
   Le journal est reecrit tel quel dans le fichier (le script travaille avec les droits du proprietaire : les regles de la base ne s'appliquent pas).
   req.simuler = vrai : ne rien ecrire, renvoyer seulement les nombres du fichier et ceux de la base actuelle.
   Jamais touches : personnes, acces, annuaire, mailrules, emails, emailsent, le reste de meta ; meta/purgeAt est ecrit en dernier pour que les appareils vident leur copie. */
var RESTAU_BLOCS = ['items', 'mouvements', 'magasins', 'inventaires', 'reglages', 'ext', 'prix'];
function restauNombre_(o) { return o && typeof o === 'object' ? Object.keys(o).length : 0; }
var LIMITE_ARCHIVE = 30000000, LIMITE_JSON = 45000000; /* caracteres (archive en base64) et octets du JSON decompresse : au-dela, refus avant toute lecture ou ecriture */
var TYPES_MOUVEMENT = ['entree', 'sortie', 'inventaire', 'demande', 'import', 'modification', 'approbation', 'refus', 'cloture', 'reception'];
/* toutes les cles de l'arbre, a toute profondeur : celles que Firebase refuserait (. $ # [ ] / et controles, vide, trop long) font echouer la restauration APRES la 1re ecriture ; on les refuse AVANT */
function clesValides_(v, bloc, prof, etat) {
  if (v === null || typeof v !== 'object') return;
  if (prof > 32) throw new Error('fichier invalide : le bloc ' + bloc + ' est trop profond');
  Object.keys(v).forEach(function (k) {
    if (++etat.n > 3000000) throw new Error('fichier invalide : trop d\'elements');
    if (!k || k.length > 760 || /[.$#\[\]\/\u0000-\u001f\u007f]/.test(k)) throw new Error('fichier invalide : cle interdite dans le bloc ' + bloc + ' (' + texteSur_(k, 40) + ')');
    clesValides_(v[k], bloc, prof + 1, etat);
  });
}
/* validation COMPLETE, avant la 1re ecriture (et aussi en simulation) : cles, types et champs minimaux de chaque bloc ; le fichier est celui d'un SuperAdmin et les regles de la base ne s'appliquent pas au script : rien n'est repare ici */
function restauValider_(s, blocs) {
  var etat = { n: 0 };
  blocs.forEach(function (b) { clesValides_(s[b], b, 0, etat); });
  var ko = function (b, k, pourquoi) { throw new Error('fichier invalide : ' + b + '/' + texteSur_(k, 40) + ' ' + pourquoi); };
  var txt = function (x) { return typeof x === 'string' && x.length > 0; }, num = function (x) { return typeof x === 'number' && isFinite(x); };
  Object.keys(s.items).forEach(function (k) { var v = s.items[k]; if (!v || typeof v !== 'object' || !txt(v.code) || k !== cleItem_(v.code)) ko('items', k, ': code absent ou different de la cle'); });
  Object.keys(s.mouvements).forEach(function (k) { var v = s.mouvements[k]; if (!v || typeof v !== 'object' || !txt(v.code) || !txt(v.by) || !num(v.delta) || !num(v.t) || TYPES_MOUVEMENT.indexOf(v.type) < 0) ko('mouvements', k, ': champs code, by, delta, t ou type invalides'); });
  Object.keys(s.magasins).forEach(function (k) { var v = s.magasins[k]; if (!v || typeof v !== 'object' || !txt(v.n) || !num(v.t)) ko('magasins', k, ': champs n ou t invalides'); });
  Object.keys(s.prix).forEach(function (k) { var v = s.prix[k]; if (!v || typeof v !== 'object' || !v.h || typeof v.h !== 'object' || !Object.keys(v.h).length || !num(v.t) || Object.keys(v.h).some(function (d) { return !/^\d{4}-\d{2}-\d{2}$/.test(d) || !num(v.h[d]); })) ko('prix', k, ': historique h ou t invalides'); });
  Object.keys(s.inventaires).forEach(function (k) { var v = s.inventaires[k]; if (!v || typeof v !== 'object' || !txt(v.nom) || !num(v.t0)) ko('inventaires', k, ': champs nom ou t0 invalides'); });
  Object.keys(s.ext).forEach(function (k) { var v = s.ext[k]; if (!v || typeof v !== 'object' || !num(v.t) || !txt(v.kind)) ko('ext', k, ': champs t ou kind invalides'); });
  Object.keys(s.reglages).forEach(function (k) { if (k !== 'peremption' && k !== 'photos') ko('reglages', k, ': reglage inconnu'); });
  if (s.images !== undefined) Object.keys(s.images).forEach(function (k) { var v = s.images[k]; if (!v || typeof v !== 'object' || typeof v.d !== 'string') ko('images', k, ': champ d invalide'); });
}
function restauLire_(req, ctx) {
  var texte = '';
  if (req.zip && String(req.zip).length > LIMITE_ARCHIVE) throw new Error('archive trop volumineuse');
  if (req.json && String(req.json).length > LIMITE_JSON) throw new Error('fichier trop volumineux');
  if (req.zip) {
    var blobs = Utilities.unzip(Utilities.newBlob(Utilities.base64Decode(String(req.zip)), 'application/zip', 'sauvegarde.zip')), b = null;
    for (var i = 0; i < blobs.length; i++) if (/\.json$/i.test(blobs[i].getName())) { b = blobs[i]; break; }
    if (!b) throw new Error("aucun fichier .json dans l'archive");
    texte = b.getDataAsString('UTF-8');
    if (texte.length > LIMITE_JSON) throw new Error('fichier trop volumineux une fois decompresse');
  } else texte = String(req.json || '');
  var s; try { s = JSON.parse(texte); } catch (e) { throw new Error("fichier illisible (ce n'est pas du JSON)"); }
  if (!s || typeof s !== 'object' || Array.isArray(s) || s.app !== 'scanpocket') throw new Error("ce n'est pas une sauvegarde de la nouvelle application Scanpocket");
  if (s.version !== 4) throw new Error('il faut une sauvegarde complete (version 4), trouvee : version ' + s.version);
  if (String(s.environnement || '').toLowerCase() !== ctx.env) throw new Error("l'environnement du fichier (" + s.environnement + ") ne correspond pas a celui de l'appel (" + ctx.env.toUpperCase() + ") : restauration refusee");
  var blocs = RESTAU_BLOCS.concat(s.images !== undefined ? ['images'] : []), c = s.comptes || {};
  blocs.forEach(function (n) {
    if (s[n] === undefined) s[n] = {};
    if (!s[n] || typeof s[n] !== 'object' || Array.isArray(s[n])) throw new Error('fichier incomplet : le bloc ' + n + ' est invalide');
    if (c[n] !== restauNombre_(s[n])) throw new Error('fichier incoherent : ' + n + ' devrait contenir ' + c[n] + ' element(s), il en contient ' + restauNombre_(s[n]) + ' (fichier tronque ?)');
  });
  if (!restauNombre_(s.items)) throw new Error('la sauvegarde ne contient aucun article : restauration refusee');
  restauValider_(s, blocs);
  s.exporte = texteSur_(s.exporte, 40); s.par = texteSur_(s.par, 150); s.versionApplication = texteSur_(s.versionApplication, 20); /* textes du fichier : assainis avant d'aller dans le journal et dans l'e-mail de trace */
  return s;
}
function restauCompter_(env) {
  var n = {};
  ['items', 'mouvements', 'magasins', 'inventaires', 'prix', 'images'].forEach(function (b) { n[b] = restauNombre_(db_('get', p_(env, [b], 'shallow=true'))); });
  return n;
}
function restauration_(ctx, req) {
  var env = ctx.env, s = restauLire_(req, ctx);
  var fichier = { exporte: s.exporte, environnement: s.environnement, versionApplication: s.versionApplication || '', par: s.par || '', avecPhotos: s.images !== undefined, comptes: {} };
  RESTAU_BLOCS.concat(s.images !== undefined ? ['images'] : []).forEach(function (n) { fichier.comptes[n] = restauNombre_(s[n]); });
  var actuel = restauCompter_(env);
  if (req.simuler) return { ok: true, simule: true, fichier: fichier, actuel: actuel };
  var ecrit = [], aEcrire = RESTAU_BLOCS.concat(s.images !== undefined ? ['images'] : []);
  function remplacer(nom, contenu) { var chemin = p_(env, [nom]); if (restauNombre_(contenu)) db_('put', chemin, contenu); else db_('delete', chemin); ecrit.push(nom); }
  try {
    aEcrire.forEach(function (n) { remplacer(n, s[n]); });
  } catch (err) {
    /* une ecriture a echoue : la base est dans un etat MELANGE. purgeAt n'est PAS pose (les appareils ne vident rien) ; on dit exactement ce qui a ete remplace, et une ligne le consigne dans le journal */
    var nonEcrit = aEcrire.filter(function (n) { return ecrit.indexOf(n) < 0; });
    try { journal_(ctx, { t: Date.now(), at: now_(), ev: 'restauration_partielle', ref: 'restore', by: ctx.code, to: '', subject: 'Restauration INTERROMPUE : remplaces ' + (ecrit.join(', ') || 'aucun') + ' ; non remplaces ' + nonEcrit.join(', '), ok: false }, 'restauration-partielle'); } catch (e2) { /* la trace est un plus */ }
    return { ok: false, partielle: true, ecrit: ecrit, nonEcrit: nonEcrit, error: 'restauration INTERROMPUE (' + sansAdresse_(err && err.message ? err.message : err, '', '').slice(0, 120) + ') : deja remplaces : ' + (ecrit.join(', ') || 'aucun') + ' ; NON remplaces : ' + nonEcrit.join(', ') + '. La base est dans un etat melange et les appareils n\'ont pas ete prevenus : refaire la restauration avec le meme fichier (tous les blocs sont reecrits). Ne plus utiliser l\'application pendant la reprise. Si la reprise echoue de la meme facon, remettre d\'abord la copie de securite telechargee avant la restauration.' };
  }
  var t = Date.now(), nomFichier = texteSur_(req.nom, 120);
  db_('put', p_(env, ['meta', 'purgeAt']), t); /* dernier geste : les appareils comparent ce nombre a leur derniere synchro et vident leur copie */
  db_('put', p_(env, ['emails', t + '-restauration']),
    { t: t, at: now_(), ev: 'restauration', ref: 'restore', by: ctx.code, to: '', file: nomFichier, subject: 'Restauration exacte de la sauvegarde du ' + s.exporte + ' : ' + restauNombre_(s.items) + ' article(s), ' + restauNombre_(s.mouvements) + " mouvement(s) (avant : " + actuel.items + ' article(s), ' + actuel.mouvements + ' mouvement(s))', ok: true });
  var mail = restauMail_(ctx, nomFichier, s, actuel);
  return { ok: true, ecrit: ecrit, purgeAt: t, fichier: fichier, actuel: actuel, mail: mail };
}
/* e-mail de trace aux SuperAdmin, Admin et SecurityOfficer de l'environnement : qui, quand, fichier, chiffres avant -> apres ; un echec ne fait JAMAIS echouer la restauration */
function restauMail_(ctx, nomFichier, s, actuel) {
  try {
    var to = recipients_(ctx, { roles: ['superadmin', 'admin', 'securityofficer'] }, '');
    var V = { env: etiquette_(ctx.env) ? ' ' + etiquette_(ctx.env) : '', date: dateHeure_(), par: ctx.code, fichier: nomFichier || '(sans nom)', exporte: s.exporte, avant: actuel.items + ' article(s), ' + actuel.mouvements + ' mouvement(s)', apres: restauNombre_(s.items) + ' article(s), ' + restauNombre_(s.mouvements) + ' mouvement(s)' };
    var rule = { tplKey: 'test', subject: '[Scanpocket{env}] Restauration exacte', msg: ['Bonjour {nom},', '', 'Une **restauration exacte** a été faite le {date} par {par}.', '', '- Fichier : {fichier} (sauvegarde du {exporte})', '- Avant : {avant}', '- Après : {apres}', '', "Si vous n'êtes pas au courant, prévenez le SuperAdmin."].join('\n') };
    var r = sendTo_(ctx, 'restauration', 'restore~' + Date.now(), to, rule, V, '', '');
    return { envoyes: r.sent || 0, erreur: r.error || '' };
  } catch (e) { return { envoyes: 0, erreur: sansAdresse_(e && e.message ? e.message : e, '', '').slice(0, 200) }; }
}

/* ---------- diagnostic des autorisations du script (Admin) ----------
   Demande a Google quels droits contient le jeton que le script utilise reellement (tokeninfo, jeton envoye en POST) ; ne renvoie QUE la liste des droits, la version et un indicateur cloud-platform. */
function diagnosticAuth_(ctx) {
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo', { method: 'post', payload: { access_token: ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText() || '{}') || {}; } catch (e) { j = {}; }
  var scopes = String(j.scope || '').split(/\s+/).filter(String).map(function (s) { return s.replace('https://www.googleapis.com/auth/', ''); });
  /* droits du compte du script sur la base : lecture d'un chemin qui n'existe pas (aucune donnee) ; 200 = ok, 401/403 = le compte n'est pas proprietaire du projet */
  var base = 0; try { base = UrlFetchApp.fetch(dbUrl_() + '/_controle_droits.json', { method: 'get', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }).getResponseCode(); } catch (e2) { base = 0; }
  return { ok: r.getResponseCode() === 200, http: r.getResponseCode(), version: VERSION_SCRIPT, date: DATE_SCRIPT, heure: HEURE_SCRIPT, scopes: scopes, cloudPlatform: scopes.indexOf('cloud-platform') >= 0, expireDans: j.expires_in ? Number(j.expires_in) : null, base: base === 200 ? 'ok' : (base ? 'refusee (HTTP ' + base + ')' : 'injoignable') };
}
/* motif d'un refus de l'API Google (statut, raison, message), sans adresse ni jeton ; 220 caracteres au plus */
function motifGoogle_(reponse) {
  var t = '';
  try {
    var e = (JSON.parse(reponse.getContentText() || '{}') || {}).error || {};
    var raisons = (e.details || []).map(function (d) { return (d && (d.reason || (d.metadata && d.metadata.service))) || ''; }).filter(String);
    t = [e.status, raisons.join('/'), e.message].filter(String).join(' · ');
  } catch (x) { t = ''; }
  return sansAdresse_(t || 'motif non fourni', '', '').replace(/[A-Za-z0-9_\-]{30,}/g, function (m) { return /^[A-Z_]+$/.test(m) ? m : '…'; }).slice(0, 220); /* une longue suite qui ressemble a un jeton est masquee ; un code de raison de Google (MAJUSCULES_ET_TIRETS_BAS) est garde */
}

/* ---------- suppression du compte de connexion (Admin) ----------
   Il n'y a qu'UN compte de connexion pour les trois environnements : la suppression est refusee s'il reste une fiche (active, retiree...) ou un pointeur pour cette adresse dans N'IMPORTE LAQUELLE des trois bases,
   et le script dit lesquelles (noms d'environnement, jamais d'adresse). On ne supprime pas son propre compte. L'adresse n'est ecrite NULLE PART. */
/* environnements (noms de la base) ou il reste un pointeur OU une fiche (active, retiree...) a cette cle : balayage de personnes SANS requete indexee, la liste est courte et l'action rare ; relu a chaque appel */
function fichesRestantes_(cle) {
  return Object.keys(ENVS).filter(function (e) {
    if (db_('get', p_(e, ['acces', cle])) !== null) return true;
    var tous = db_('get', p_(e, ['personnes'])) || {};
    return Object.keys(tous).some(function (c) { return tous[c] && tous[c].cle === cle; });
  });
}
/* reponse quand il reste des fiches : mode siPlusDeFiche = reponse structuree (ce n'est pas une erreur), sinon refus explicite */
function resteFiches_(restants, auto) {
  if (auto) return { ok: true, supprime: false, reste: restants };
  return { ok: false, reste: restants, error: "cette personne a encore une fiche dans : " + restants.map(function (e) { return ENVS[e] || 'PRODUCTION'; }).join(', ') + " (l'anonymiser d'abord dans chaque environnement)" };
}
/* req.adresse (adresse en clair) OU req.cle (cle d'adresse deja normalisee, celle de personnes/<code>/cle : l'appli n'a pas a retaper l'adresse) ; req.siPlusDeFiche = true : ne supprime que s'il ne reste AUCUNE fiche, sinon repond { ok, supprime:false, reste:[envs] } */
function supprimerCompte_(ctx, req) {
  var auto = req.siPlusDeFiche === true, adresse = '', cle = '';
  if (req.cle !== undefined && req.cle !== null && req.cle !== '') {
    cle = String(req.cle);
    adresse = CLE_RE.test(cle) ? adresseDe_({ cle: cle }) : '';
    if (!adresse) return { ok: false, error: 'cle invalide' };
    if (req.adresse !== undefined && req.adresse !== null && req.adresse !== '' && mkey_(String(req.adresse)) !== cle) return { ok: false, error: 'adresse et cle ne correspondent pas' };
  } else {
    adresse = String(req.adresse || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adresse)) return { ok: false, error: 'adresse invalide' };
    cle = mkey_(adresse);
    if (!CLE_RE.test(cle)) return { ok: false, error: 'adresse invalide' };
  }
  if (adresse === ctx.email || cle === ctx.cle) return { ok: false, error: 'tu ne peux pas supprimer ton propre compte de connexion' };
  var restants = fichesRestantes_(cle);
  if (restants.length) return resteFiches_(restants, auto);
  /* x-goog-user-project : le quota et l'activation de l'API sont ceux du projet Firebase, pas ceux du projet Cloud cache du script */
  var base = 'https://identitytoolkit.googleapis.com/v1/projects/' + PROJET_FIREBASE, ent = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJET_FIREBASE };
  var r1 = UrlFetchApp.fetch(base + '/accounts:lookup', { method: 'post', contentType: 'application/json', headers: ent, payload: JSON.stringify({ email: [adresse] }), muteHttpExceptions: true });
  if (r1.getResponseCode() !== 200) return { ok: false, error: 'API Identity Platform refusee (HTTP ' + r1.getResponseCode() + ' : ' + motifGoogle_(r1) + "), rien n'a ete fait" };
  var u = {}; try { u = JSON.parse(r1.getContentText() || '{}') || {}; } catch (e2) { u = {}; }
  var id = u.users && u.users[0] && u.users[0].localId;
  if (!id) return { ok: true, supprime: false, introuvable: true, reste: [], note: 'aucun compte de connexion pour cette adresse' };
  /* relecture fraiche juste avant d'agir : une fiche a pu etre creee depuis le premier balayage */
  restants = fichesRestantes_(cle);
  if (restants.length) return resteFiches_(restants, auto);
  var r2 = UrlFetchApp.fetch(base + '/accounts:delete', { method: 'post', contentType: 'application/json', headers: ent, payload: JSON.stringify({ localId: id }), muteHttpExceptions: true });
  if (r2.getResponseCode() !== 200) return { ok: false, error: 'suppression du compte refusee (HTTP ' + r2.getResponseCode() + ' : ' + motifGoogle_(r2) + ')' };
  var t = Date.now();
  db_('put', p_(ctx.env, ['emails', t + '-compte']), { t: t, at: now_(), ev: 'compte_supprime', ref: 'delete_login', by: ctx.code, to: '', subject: 'compte de connexion supprime par ' + (ctx.code || '(sans code)'), ok: true });
  return { ok: true, supprime: true, reste: [] };
}

/* A executer une fois dans l'editeur apres une mise a jour du manifeste : force Google a demander toutes les autorisations
   (envoi d'e-mails, appels externes, base Firebase, gestion des declencheurs). */
function autoriser() {
  ScriptApp.getProjectTriggers();
  MailApp.getRemainingDailyQuota();
  UrlFetchApp.fetch('https://www.googleapis.com/discovery/v1/apis', { muteHttpExceptions: true });
}
