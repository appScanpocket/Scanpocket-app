'use strict';
/* Ton de l'application distribuee : vouvoiement, sans familiarite. Applique a l'application construite (index.html) et a la copie de Code.gs du service ;
   les sources (application, service) ne sont pas modifiees. Chaque entree [avant, apres] est ecrite avec des apostrophes simples : la forme echappee (\') des sources est essayee aussi. */
const PAIRES = [
  /* accueil, saisie, listes */
  ['Touche l\'écran pour reprendre.', 'Touchez l\'écran pour reprendre.'],
  ['Que veux-tu faire ?', 'Que souhaitez-vous faire ?'],
  ['Vérifie les quantités, décoche ce que tu ne veux pas demander maintenant.', 'Vérifiez les quantités, décochez ce que vous ne souhaitez pas demander maintenant.'],
  ['du code de ta fiche', 'du code de votre fiche'],
  ['sauf si tu places toi-même', 'sauf si vous placez vous-même'],
  ['Choisis le périmètre et le mode de comptage.', 'Choisissez le périmètre et le mode de comptage.'],
  ['Assure-toi que la synchro est à jour avant de supprimer.', 'Assurez-vous que la synchro est à jour avant de supprimer.'],
  ['colle-le (Ctrl+V) où tu veux', 'collez-le (Ctrl+V) où vous le souhaitez'],
  ['Si tu te déconnectes maintenant', 'Si vous vous déconnectez maintenant'],
  ['Vérifie chaque ligne.', 'Vérifiez chaque ligne.'],
  ['Choisis au moins un destinataire', 'Choisissez au moins un destinataire'],
  ['Choisis un type :', 'Choisissez un type :'],
  ['Scanne ou saisis le code-barres', 'Scannez ou saisissez le code-barres'],
  ['Choisis d\'abord la ligne à compter', 'Choisissez d\'abord la ligne à compter'],
  ['Choisis un rapport', 'Choisissez un rapport'],
  ['Choisis deux lignes différentes', 'Choisissez deux lignes différentes'],
  ['Saisis le nom du magasin', 'Saisissez le nom du magasin'],
  ['Saisis le code-barres.', 'Saisissez le code-barres.'],
  ['Clique sur « Activer ».', 'Cliquez sur « Activer ».'],
  ['envoyé à ton adresse de connexion', 'envoyé à votre adresse de connexion'],
  ['Ton profil n\'a accès à aucun outil.', 'Votre profil n\'a accès à aucun outil.'],
  ['Ton profil n\'a accès à aucun rapport.', 'Votre profil n\'a accès à aucun rapport.'],
  ['Tu voulais dire :', 'Vouliez-vous dire :'],
  ['Tu voulais dire', 'Vouliez-vous dire'],
  [' (toi)', ' (vous)'],
  ['Tu as compté ', 'Vous avez compté '],
  ['compte ce que tu vois, puis touche Inventaire', 'comptez ce que vous voyez, puis touchez Inventaire'],
  ['dépendent de ton rôle', 'dépendent de votre rôle'],
  ['selon ton rôle', 'selon votre rôle'],
  ['tant que tu n\'as pas répondu', 'tant qu\'aucune réponse n\'a été donnée'],
  ['tu pourras la réactiver depuis sa fiche', 'elle pourra être réactivée depuis sa fiche'],
  /* utilisateurs et droits */
  ['Réservé aux Admin : tu ne peux pas modifier cette personne.', 'Réservé aux Admin : cette personne ne peut pas être modifiée par vous.'],
  ['C\'est ton compte : tu ne peux ni te retirer ni modifier tes rôles.', 'Il s\'agit de votre compte : vous ne pouvez ni vous retirer ni modifier vos rôles.'],
  ['C\'est ton compte : tu ne peux pas te retirer ni retirer ton propre rôle Admin.', 'Il s\'agit de votre compte : vous ne pouvez pas vous retirer ni retirer votre propre rôle Admin.'],
  ['Choisis au moins un rôle', 'Choisissez au moins un rôle'],
  ['Tu ne peux pas modifier tes propres rôles', 'Vous ne pouvez pas modifier vos propres rôles'],
  ['Tu ne peux pas retirer ton propre rôle Admin', 'Vous ne pouvez pas retirer votre propre rôle Admin'],
  ['Tu ne peux pas te retirer toi-même', 'Vous ne pouvez pas vous retirer vous-même'],
  ['Appuie de nouveau sur le bouton', 'Appuyez de nouveau sur le bouton'],
  ['Ton code n\'est pas disponible : reconnecte-toi ou demande à un Admin', 'Votre code n\'est pas disponible : reconnectez-vous ou demandez à un Admin'],
  /* session et connexion */
  ['Vérification de tes droits…', 'Vérification de vos droits…'],
  ['Ton accès à cet environnement a été retiré. Contacte un administrateur.', 'Votre accès à cet environnement a été retiré. Contactez un administrateur.'],
  ['mais ton accès n\'est pas encore créé (ou il a été retiré). Contacte un administrateur.', 'mais votre accès n\'est pas encore créé (ou il a été retiré). Contactez un administrateur.'],
  ['Ton accès a été retiré. Contacte un administrateur.', 'Votre accès a été retiré. Contactez un administrateur.'],
  ['Ton accès n\'est pas encore créé. Contacte un administrateur.', 'Votre accès n\'est pas encore créé. Contactez un administrateur.'],
  ['Adresse pas encore vérifiée : après avoir choisi ton mot de passe, reconnecte-toi avec le nouveau', 'Adresse pas encore vérifiée : après avoir choisi votre mot de passe, reconnectez-vous avec le nouveau'],
  ['Reconnecte-toi avec le nouveau mot de passe', 'Reconnectez-vous avec le nouveau mot de passe'],
  ['Vérifie ta boîte mail : ton adresse n\'est pas encore vérifiée', 'Adresse e-mail non vérifiée : demandez un code d\'activation à un administrateur'],
  ['Saisis ton e-mail', 'Saisissez votre adresse e-mail'],
  ['Saisis d\'abord ton e-mail', 'Saisissez d\'abord votre adresse e-mail'],
  ['C\'est bien ton adresse ?', 'Est-ce bien votre adresse ?'],
  ['Session expirée : reconnecte-toi', 'Session expirée : reconnectez-vous'],
  ['session refusée : reconnecte-toi', 'session refusée : reconnectez-vous'],
  ['session refusee par la base, reconnecte-toi', 'session refusee par la base, reconnectez-vous'],
  ['session expiree, reconnecte-toi', 'session expiree, reconnectez-vous'],
  ['Utilise une autre adresse ou demande à un administrateur.', 'Utilisez une autre adresse ou demandez à un administrateur.'],
  ['E-mail ou mot de passe incorrect. Première fois ? Appuie sur « Première fois : créer mon compte ».', 'E-mail ou mot de passe incorrect. Première fois ? Utilisez « Première fois : j\\\'ai un code ».'],
  /* modeles de messages (application et service : ils doivent rester identiques) */
  ['Ta demande a été', 'Votre demande a été'],
  ['Si tu le lis, l\'envoi fonctionne.', 'Si vous lisez ce message, l\'envoi fonctionne.'],
  ["si tu coches la case","si la case est cochée"],
  ["Importe le fichier .xlsx d\\'origine.","Importez le fichier .xlsx d\\'origine."],
  ["fais une sauvegarde complète au moins une fois par semaine","faites une sauvegarde complète au moins une fois par semaine"],
  ["Pour une copie durable à ranger, utilise « Sauvegarde complète ».","Pour une copie durable à ranger, utilisez « Sauvegarde complète »."],
  ["Coche les événements à signaler","Cochez les événements à signaler"],
  ["Laisse vide pour garder l\\'adresse d\\'origine.","Laissez vide pour garder l\\'adresse d\\'origine."],
  ["adresse e-mail et ton mot de passe, puis appuie sur","adresse e-mail et votre mot de passe, puis appuyez sur"],
  ["popup('Vérifie ta boîte mail', 'Un e-mail a été envoyé à ' + em + '. Ouvre-le (regarde aussi dans tes indésirables), appuie sur le lien pour choisir ton mot de passe, puis reviens ici et connecte-toi.')","popup('Compte créé', 'Le compte ' + em + ' a été créé. Demandez un code d\\'activation à un administrateur pour choisir votre mot de passe.')"],
  ["Tu peux la réactiver. Si un retrait a été interrompu, appuie sur","Elle peut être réactivée. Si un retrait a été interrompu, appuyez sur"],
  ["Pense à exporter le journal avant : c'est irréversible.","Pensez à exporter le journal avant : c'est irréversible."],
  ["E-mails (règles et journal)","Alertes (règles et journal)"],
  ["c: 'E-mails', d: 'Qui reçoit quoi","c: 'Alertes', d: 'Qui reçoit quoi"],
  ["<h2>E-mails</h2><p class=\"sub\">Quand un événement arrive dans l'application, un e-mail part aux personnes choisies.","<h2>Alertes</h2><p class=\"sub\">Quand un événement arrive dans l'application, une alerte apparaît dans la cloche des personnes choisies."],
  ["Journal des e-mails","Journal des alertes"],
  ["journal des e-mails","journal des alertes"],
  ["Aucun e-mail.","Aucune alerte."],
  ["E-mail de test envoyé à votre adresse de connexion.","Alerte de test envoyée dans votre cloche."],
  [" e-mail(s) envoyé(s)."," alerte(s) envoyée(s)."],
  ["E-mail de trace envoyé à ","Alerte de trace envoyée à "],
  ["E-mail de trace : non envoyé","Alerte de trace : non envoyée"],
  ["à l'e-mail planifié « Péremptions à traiter »","à l'alerte planifiée « Péremptions à traiter »"],
  ["Administration > E-mails","Administration > Alertes"],
  ["Service e-mail non joignable","Service des alertes non joignable"],
  ["aucun e-mail ne part","aucune alerte ne part"],
  ["URL du service e-mail","URL du service des alertes"],
  ["⚠ Aucune URL de service e-mail : renseigne-la dans « Adresse du service d'envoi ».","⚠ Aucune adresse de service d'alertes : renseignez-la dans « Adresse du service d'envoi »."],
  ["Déclencheur : service e-mail non configuré.","Déclencheur : service des alertes non configuré."],
  ['Ta fiche n\'est pas encore chargée','Votre fiche n\'est pas encore chargée'],
  ['Ta fiche n\'est pas encore chargé','Votre fiche n\'est pas encore chargé'],
  ['tu ne peux pas supprimer ton propre compte de connexion','vous ne pouvez pas supprimer votre propre compte de connexion']
];

function variantes(avant, apres) {
  const v = [[avant, apres]];
  if (avant.indexOf('\'') > -1) v.push([avant.replace(/'/g, '\\\''), apres.replace(/'/g, '\\\'')]);
  return v;
}
/* renvoie { texte, absentes : [entrees jamais trouvees] } */
function appliquer(texte, paires) {
  const absentes = [];
  (paires || PAIRES).forEach(([avant, apres]) => {
    let n = 0;
    variantes(avant, apres).forEach(([a, b]) => { const k = texte.split(a).length - 1; if (k) { n += k; texte = texte.split(a).join(b); } });
    if (!n) absentes.push(avant);
  });
  return { texte, absentes };
}
/* chaines restantes au tutoiement dans un texte (controle) : litteraux contenant un mot de tutoiement */
const MOTS = /(^|[^A-Za-zÀ-ÿ_$.])(tu|toi|ton|ta|tes|te|t'|Saisis|Choisis|Appuie|Vérifie|Contacte|Reconnecte|Clique|Touche|Scanne|Ouvre|Utilise|Garde|Réessaie|Essaie|Regarde|Attends|Sélectionne|Renseigne|Ajoute|Confirme|Tape|Reviens|Assure-toi|colle-le)([^A-Za-zÀ-ÿ_]|$)/;
function restes(texte) {
  const r = [], lit = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
  texte.split('\n').forEach((l, i) => { let m; if (/^\s*(\/\*|\/\/|\*)/.test(l)) return; /* commentaires : jamais affiches */ lit.lastIndex = 0; while ((m = lit.exec(l))) { const s = m[1] !== undefined ? m[1] : m[2]; if (s.length > 6 && / /.test(s) && MOTS.test(s)) r.push((i + 1) + ': ' + s.slice(0, 160)); } });
  return r;
}
module.exports = { PAIRES, appliquer, restes };
