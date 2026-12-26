/* E-mails : regles par evenement, envois planifies, modeles de messages (calculs purs) et le module Emails qui les lit et les ecrit dans l'espace de donnees (noeud mailrules).
   L'envoi lui-meme est fait par le service Google (script), qui connait les trois environnements (production, test, DEV). */
var MAIL_URL_DEFAUT = ''; /* aucune adresse par defaut : tant qu'aucune URL du service d'envoi n'est saisie, aucun e-mail ne part (l'ancien script n'est jamais utilise) */
var KMAILURL = 'scanpocket_mailurl_v1';
var MAILEV = [['demande', 'Nouvelle demande d\'articles'], ['decision', 'Demande approuvée ou refusée'], ['reception', 'Réception enregistrée'], ['cloture', 'Demande clôturée'], ['seuil', 'Article sous son seuil de commande'], ['resume', 'Articles à commander après un import (récapitulatif)'], ['inventaire', 'Inventaire terminé']];
/* evenements sans demandeur : la regle ne propose pas « le demandeur » */
var MAIL_SANS_DEMANDEUR = ['seuil', 'resume', 'inventaire'];
var RLB = [['admin', 'Admin'], ['superuser', 'SuperUser'], ['inventaire', 'Inventaire'], ['operateur', 'Opérateur'], ['lecteur', 'Lecteur'], ['securityofficer', 'SecurityOfficer']];
var MREC = { demande: { on: true, roles: ['admin', 'superuser'] }, decision: { on: true, req: true }, reception: { on: true, req: true }, cloture: { on: false }, seuil: { on: true, roles: ['superuser'] }, resume: { on: true, roles: ['superuser'] }, inventaire: { on: true, roles: ['admin', 'superuser'] } };
var DOWL = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], RPL = { acommander: 'Articles à commander', demandes: 'Demandes en cours', peremptions: 'Péremptions à traiter' };
var DEF_TPL = {
  demande: { s: '[Scanpocket{env}] Nouvelle demande : {piece} ({quantite})', m: 'Bonjour {nom},\n\nNouvelle demande d\'articles de **{demandeur}** :\n\n- **{piece}** ({code})\n- Quantité : **{quantite}**\n- Destination : {destination}\n- Commentaire : {commentaire}' },
  decision: { s: '[Scanpocket{env}] Demande {decision} : {piece}', m: 'Bonjour {nom},\n\nTa demande a été **{decision}** par {decideur} :\n\n- **{piece}** ({code})\n- Quantité : {quantite}\n- Destination : {destination}\n- Motif : {motif}' },
  reception: { s: '[Scanpocket{env}] Réception enregistrée : {piece} ({recu})', m: 'Bonjour {nom},\n\nUne réception a été enregistrée par {decideur} :\n\n- **{piece}** ({code})\n- Reçu : **{recu}** sur {quantite} demandées\n- Destination : {destination}\n- Commentaire : {commentaire}' },
  cloture: { s: '[Scanpocket{env}] Demande clôturée : {piece}', m: 'Bonjour {nom},\n\nLa demande suivante a été clôturée par {decideur} :\n\n- **{piece}** ({code})\n- Quantité : {quantite}\n- Destination : {destination}' },
  sched_acommander: { s: '[Scanpocket{env}] {nb} article(s) à commander', m: 'Bonjour {nom},\n\nÉtat du {date} : **{nb}** article(s) sont sous leur seuil de commande.\n\n{liste}' },
  sched_peremptions: { s: '[Scanpocket{env}] {nb} ligne(s) de stock périmée(s) ou proche(s) de leur date', m: 'Bonjour {nom},\n\nÉtat du {date} : **{nb}** ligne(s) de stock sont périmées ou le seront dans les **{jours}** jours.\n\n{liste}' },
  sched_demandes: { s: '[Scanpocket{env}] {nb} demande(s) en cours', m: 'Bonjour {nom},\n\nÉtat du {date} : **{nb}** demande(s) d\'articles en cours.\n\n{liste}' },
  resume: { s: '[Scanpocket{env}] {nb} article(s) à commander après {source}', m: 'Bonjour {nom},\n\nAprès {source}, **{nb}** article(s) sont sous leur seuil de commande :\n\n{liste}' },
  inventaire: { s: '[Scanpocket{env}] Inventaire terminé : {session}', m: 'Bonjour {nom},\n\nL\'inventaire **{session}** ({perimetre}) est terminé, par {par}.\n\n- Lignes comptées : **{comptees}** sur {total}\n- Non comptées : **{non}**\n- Écarts à traiter : **{ecarts}**\n- Écarts tolérés : {toleres}\n\n{liste}' },
  seuil: { s: '[Scanpocket{env}] À commander : {piece}', m: 'Bonjour {nom},\n\n**{piece}** ({code}) est passée sous son seuil de commande.\n\n- Stock : **{stock}**\n- Seuil : {seuil}' }
};
var TPL_TAGS = {
  demande: ['nom', 'piece', 'code', 'quantite', 'demandeur', 'destination', 'commentaire', 'env', 'lien'],
  decision: ['nom', 'piece', 'code', 'quantite', 'demandeur', 'decideur', 'decision', 'destination', 'motif', 'env', 'lien'],
  reception: ['nom', 'piece', 'code', 'quantite', 'recu', 'demandeur', 'decideur', 'destination', 'commentaire', 'env', 'lien'],
  cloture: ['nom', 'piece', 'code', 'quantite', 'demandeur', 'decideur', 'destination', 'env', 'lien'],
  resume: ['nom', 'source', 'nb', 'liste', 'env', 'lien'],
  sched_acommander: ['nom', 'nb', 'liste', 'date', 'env', 'lien'],
  sched_demandes: ['nom', 'nb', 'liste', 'date', 'env', 'lien'],
  sched_peremptions: ['nom', 'nb', 'jours', 'liste', 'date', 'env', 'lien'],
  seuil: ['nom', 'piece', 'code', 'stock', 'seuil', 'env', 'lien'],
  inventaire: ['nom', 'session', 'perimetre', 'par', 'comptees', 'total', 'non', 'ecarts', 'toleres', 'liste', 'env', 'lien']
};
/* valeurs d'exemple pour l'apercu d'un message */
function exemplesModele(envNom) {
  return { nom: 'Marie', piece: 'Biseptine', code: '3181224191257371953', quantite: '6', recu: '4', demandeur: 'Paul', decideur: 'Jean-Pierre', decision: 'approuvée', destination: 'Pharmacie · Armoire', motif: 'OK pour la commande', commentaire: 'urgent', stock: '4', seuil: '10', source: "l'import « stock.csv »", nb: '2', session: 'Atelier octobre', perimetre: 'Magasin Atelier', par: 'Jean-Pierre', comptees: '131', total: '140', non: '9', ecarts: '4', toleres: '6',
    jours: '30', liste: '- **Biseptine** : 4 (seuil 10), manque 6\n- **Colludol** : 0 (seuil 10), manque 10', date: '09/10/2026 08:00', env: envNom ? ' ' + envNom : '', lien: 'https://appscanpocket.github.io/Scanpocket-app/…' };
}
/* remplace les {mots} d'un modele ; supprimer = une ligne dont une valeur est vide disparait */
function remplirModele(t, v, supprimer) {
  return String(t).replace(/\r/g, '').split('\n').map(function (ligne) {
    var vide = false, l = ligne.replace(/\{([a-z_]+)\}/g, function (tout, k) { if (!v.hasOwnProperty(k)) return tout; if (String(v[k]).trim() === '') { vide = true; return ''; } return String(v[k]); });
    return (supprimer && vide) ? null : l;
  }).filter(function (x) { return x !== null; }).join('\n');
}
/* ce qui est lu sur le serveur (roles et personnes sont des objets Firebase) -> tableaux */
function listeFirebase(o) { return o ? Object.keys(o).map(function (k) { return o[k]; }) : []; }
function normaliserRegles(brut) {
  var regles = brut || {}, planifies = {};
  MAILEV.forEach(function (e) { var r = regles[e[0]]; if (r) { r.roles = listeFirebase(r.roles); r.people = listeFirebase(r.people); } });
  var sc = regles.schedules || {};
  Object.keys(sc).forEach(function (k) { var s = sc[k]; if (!s) return; s.roles = listeFirebase(s.roles); s.people = listeFirebase(s.people); planifies[k] = s; });
  return { regles: regles, planifies: planifies };
}
/* texte affiche quand la lecture du journal des e-mails echoue : le code HTTP et la cause probable (jamais de jeton ni d'adresse ; e.message = code HTTP pour la base) */
function causeLectureJournal(e) {
  var m = String(e && e.message ? e.message : e);
  if (m === '400') return 'Chargement impossible (HTTP 400) : la base refuse la requete, probablement un index manquant sur emails/t dans les regles publiees.';
  if (m === '401') return 'Chargement impossible (HTTP 401) : session refusee par la base, reconnecte-toi.';
  if (m === '403') return 'Chargement impossible (HTTP 403) : les regles refusent la lecture de emails (droits Admin ou SecurityOfficer requis, ou regles non a jour).';
  if (/^\d{3}$/.test(m)) return 'Chargement impossible (HTTP ' + m + ').';
  if (m === 'noauth') return 'Chargement impossible : session expiree, reconnecte-toi.';
  return 'Chargement impossible (' + (e && e.name === 'AbortError' ? 'delai depasse' : 'reseau ou erreur : ' + m.slice(0, 80)) + ').';
}
function causeAffichageJournal(e) { return 'Journal lu mais affichage impossible (erreur : ' + String(e && e.message ? e.message : e).slice(0, 80) + ').'; }
/* destinataires d'une regle, en clair ; utilisateurs = contenu de personnes */
function descriptionDestinataires(r, utilisateurs) {
  if (!r) return 'personne';
  var p = []; if (r.req) p.push('le demandeur');
  (r.roles || []).forEach(function (x) { var l = RLB.filter(function (y) { return y[0] === x; })[0]; p.push('rôle ' + (l ? l[1] : x)); });
  (r.people || []).forEach(function (e) { p.push(nomDeCode(e, utilisateurs)); });
  return p.length ? p.join(' · ') : 'personne';
}
/* nom a afficher pour un code : alias de l'annuaire, sinon nom de la fiche personnes/<code>, sinon le code */
function nomDeCode(code, utilisateurs) {
  var a = aliasDansAnnuaire(Annuaire.lire(), code);
  if (a !== undefined) return a;
  return (utilisateurs && utilisateurs[code] && infoUtilisateur(utilisateurs[code], code).name) || String(code);
}
/* personnes proposees pour une regle : une ligne par personne ACTIVE de l'environnement, avec son CODE (jamais d'adresse) */
function choixPersonnes(utilisateurs) {
  return Object.keys(utilisateurs || {}).sort().filter(function (c) { return infoUtilisateur(utilisateurs[c], c).etat === 'actif'; })
    .map(function (c) { return { code: c, nom: nomDeCode(c, utilisateurs) }; });
}
function descriptionPlan(s) {
  var h = (s.hour === undefined ? 8 : s.hour) + ' h';
  var q = s.freq === 'day' ? 'chaque jour à ' + h : (s.freq === 'month' ? 'le ' + (s.dom || 1) + ' de chaque mois à ' + h : 'chaque ' + DOWL[s.dow || 1] + ' à ' + h);
  return (RPL[s.report] || RPL.acommander) + ' · ' + q;
}
/* ce qu'on ecrit sur le serveur */
function regleVersServeur(r) {
  var o = { on: !!r.on, req: !!r.req };
  if ((r.roles || []).length) o.roles = r.roles; if ((r.people || []).length) o.people = r.people; if (r.subject) o.subject = r.subject; if (r.msg) o.msg = r.msg;
  return o;
}
function planVersServeur(s) {
  var o = { on: !!s.on, report: s.report, freq: s.freq, hour: s.hour, dow: s.dow, dom: s.dom, onlyIfAny: !!s.onlyIfAny };  if ((s.roles || []).length) o.roles = s.roles; if ((s.people || []).length) o.people = s.people; if (s.subject) o.subject = s.subject; if (s.msg) o.msg = s.msg;
  return o;
}
/* l'ecran E-mails est-il en LECTURE SEULE pour ces roles ? mailrules n'est inscriptible que par un Admin (ou SuperAdmin) ; le SecurityOfficer ouvre l'ecran mais ne fait que lire (fonction pure) */
function emailsLectureSeule(roles) { return !aRoleAdmin(roles || []); }
function planParDefaut() { return { report: 'acommander', freq: 'week', hour: 8, dow: 1, dom: 1, onlyIfAny: true, roles: ['superuser'], people: [] }; }
function urlMailValide(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[^\s]+\/exec$/.test(u); }
var Emails = (function () {
  var etat = { regles: {}, planifies: {}, utilisateurs: {} };
  function urlService() { var u = String(ld(KMAILURL, '') || MAIL_URL_DEFAUT).trim(); return urlMailValide(u) ? u : ''; }
  return {
    etat: function () { return etat; },
    urlService: urlService,
    /* regles du serveur (Admin / SecurityOfficer) et liste des personnes pour les destinataires */
    charger: function () {
      return Promise.all([Donnees.lireChemin('mailrules').catch(function () { return {}; }), Donnees.lireChemin('personnes').catch(function () { return {}; })]).then(function (a) {
        var n = normaliserRegles(a[0]); etat = { regles: n.regles, planifies: n.planifies, utilisateurs: a[1] || {} }; return etat;
      });
    },
    ecrireRegle: function (ev, regle) { return Donnees.ecrire('PUT', regleVersServeur(regle), 'mailrules/' + ev); },
    ecrirePlan: function (id, plan) { return Donnees.ecrire('PUT', planVersServeur(plan), 'mailrules/schedules/' + id); },
    supprimerPlan: function (id) { return Donnees.ecrire('DELETE', undefined, 'mailrules/schedules/' + id); },
    ecrireDuree: function (jours) { return Donnees.ecrire('PUT', { days: jours }, 'mailrules/cfg'); },
    /* appel du service d'envoi (script Google) : corps JSON + jeton ; renvoie { ok, ... } */
    appeler: function (corps) {
      var u = urlService(); if (!u) return Promise.reject(new Error('url'));
      return Session.jeton().then(function (jeton) {
        corps.idToken = jeton; corps.env = nomEnv(); /* dev | test | prod : le service refuse tout autre nom */
        return fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corps) });
      }).then(function (r) { return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { /* illisible */ } return j || { ok: false, error: 'réponse illisible (HTTP ' + r.status + ') : ' + String(t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) }; }); });
    },
    /* journal des e-mails envoyes (les 200 plus recents, Admin / SecurityOfficer) */
    journal: function () {
      return Donnees.lireRequete('emails', '?orderBy=%22t%22&limitToLast=200').then(function (o) { return Object.keys(o || {}).map(function (k) { return o[k]; }).sort(function (a, b) { return b.t - a.t; }); });
    }
  };
})();
/* Signalement des evenements au service d'envoi : l'evenement est mis en file sur l'appareil, puis envoye quand il est arrive sur le serveur (le script le relit dans la base).
   Rien n'est mis en file tant qu'aucune URL du service n'est saisie. Chaque appel porte l'environnement (corps.env) ; les reponses d'erreur « introuvable » sont reessayees (voir Plan\CONTRAT_APPLI_CODEGS.md). */
var KMQ = 'scanpocket_mailq_v1' + SFX;
var Notifications = (function () {
  var occupe = false;
  return {
    /* ev = demande | decision | reception | cloture | seuil | resume ; id = identifiant de la ligne du journal ; extra = donnees utiles */
    signaler: function (ev, id, extra) {
      if (!Emails.urlService()) return; /* service non configure : rien n'est mis en file (sinon tous les evenements passes partiraient d'un coup a la configuration) */
      var q = ld(KMQ, []), k = ev + '|' + id + '|' + ((extra && extra.code) || '');
      if (!q.some(function (x) { return x.k === k; })) q.push({ k: k, ev: ev, id: id, x: extra || {}, n: 0, t: Date.now() });
      sv(KMQ, q); Notifications.envoyer(false);
    },
    /* envoie la file, un evenement apres l'autre ; apresSynchro = on sort d'une synchro (inutile d'en refaire une) */
    envoyer: function (apresSynchro) {
      if (occupe || !Session.courante() || !navigator.onLine || !Emails.urlService() || !ld(KMQ, []).length) return;
      occupe = true;
      (apresSynchro ? Promise.resolve() : Donnees.synchroniser().catch(function () { return false; })).then(function () {
        var etape = function () {
          var q = ld(KMQ, []); if (!q.length) return;
          var it = q[0];
          return Emails.appeler({ action: 'notify', event: it.ev, id: it.id, extra: it.x }).then(function (j) {
            /* « introuvable » = l'evenement n'est pas encore arrive sur le serveur : on reessaie plus tard (12 fois au plus) */
            if (!j.ok && /introuvable/.test(j.error || '') && it.n < 11) { sv(KMQ, ld(KMQ, []).map(function (x) { if (x.k === it.k) x.n++; return x; })); return; }
            sv(KMQ, ld(KMQ, []).filter(function (x) { return x.k !== it.k; }));
            return etape();
          });
        };
        return etape();
      }).catch(function () { /* reessaye a la prochaine synchro */ }).then(function () { occupe = false; });
    },
    /* recapitulatif apres un import : toutes les pieces sous leur seuil, les plus manquantes d'abord */
    resumeApresImport: function (libelle) {

      var st = Journal.contexte().stocks, L = Donnees.vivantes().filter(function (i) { return lowQ(i, stockFrom(st, i)); }).map(function (i) { return { code: i.code, stock: stockFrom(st, i), manque: Number(i.mn) - stockFrom(st, i) }; });
      if (!L.length) return;
      L.sort(function (a, b) { return b.manque - a.manque; });
      Notifications.signaler('resume', nouvelId(), { source: libelle, items: L.slice(0, 300).map(function (x) { return { code: x.code, stock: x.stock }; }) });
    }
  };
})();
