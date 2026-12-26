'use strict';
/* Construit serveur\app\ a partir des sources de l'application (application\src) SANS les modifier :
   1. assemble src\index.src.html (les inclusions <!--@include-->) ; 2. applique les adaptations locales ci-dessous (chacune doit trouver son repere EXACTEMENT une fois, sinon la construction echoue) ;
   3. copie le service worker, le manifeste, bl\ (lecture des bons de livraison) et les icones.
   Usage : node construire.js */
const fs = require('fs'), path = require('path');
const dev = path.resolve(__dirname, '..', 'application'), commun = path.join(dev, 'icones'), sortie = path.join(__dirname, 'app');

function inclure(f, pile) {
  if (pile.includes(f)) throw new Error('inclusion circulaire : ' + f);
  return fs.readFileSync(path.join(dev, 'src', f), 'utf8').replace(/<!--@include ([^>]+?)-->/g, (m, g) => inclure(g.trim(), pile.concat(f)).replace(/\s+$/, ''));
}
function adapter(nom, texte, adaptations) {
  adaptations.forEach(([repere, remplacement, attendu]) => {
    const n = texte.split(repere).length - 1;
    if (n !== (attendu || 1)) throw new Error(nom + ' : repere trouve ' + n + ' fois au lieu de ' + (attendu || 1) + ' : ' + repere.slice(0, 80));
    texte = texte.split(repere).join(remplacement);
  });
  return texte;
}

let html = inclure('index.src.html', []);
html = adapter('index.html', html, [
  /* comptes : les adresses de Firebase Authentication deviennent celles du serveur local (meme chemin, meme reponse) */
  ["'https://identitytoolkit.googleapis.com/v1/'", "'/identitytoolkit/v1/'"],
  ["'https://securetoken.googleapis.com/v1/token?key='", "'/securetoken/v1/token?key='"],
  /* service d'envoi et d'administration : le serveur local, deja configure */
  ["var MAIL_URL_DEFAUT = '';", "var MAIL_URL_DEFAUT = location.origin + '/service';"],
  /* en-tete : la cloche d'alertes (les messages qui partaient par e-mail) a cote du bouton de synchro */
  ["'<button id=\"sync\" type=\"button\"'", "'<span style=\"display:flex;gap:6px;align-items:flex-start\"><button id=\"cloche\" type=\"button\" aria-label=\"Alertes\">\uD83D\uDD14<b id=\"cn\">' + (window.nbAlertes ? (window.nbAlertes > 99 ? '99+' : window.nbAlertes) : '') + '</b></button><button id=\"sync\" type=\"button\"'"],
  ["esc(sync.texte) + '</button>';", "esc(sync.texte) + '</button></span>';"],
  /* utilisateurs : bouton « Codes d'activation » pour l'administrateur */
  ['(peutCompte ? \'<div class="row"><button type="button" class="btn danger" id="uacc">', '(peutCompte ? \'<div class="row"><button type="button" class="btn" id="uact">Codes d\\\'activation</button><button type="button" class="btn danger" id="uacc">'],
  /* connexion : un code d'activation donne par l'administrateur remplace le lien envoye par e-mail */
  ["Saisis l\\'e-mail que l\\'administrateur a ajouté, puis appuie sur <i>Première fois : recevoir mon lien</i> : un e-mail te permet de choisir ton mot de passe.", "Demandez un code d\\'activation à l\\'administrateur, puis appuyez sur <i>Première fois : j\\'ai un code</i> pour choisir votre mot de passe."],
  ['id="lc">Première fois : recevoir mon lien</button>', 'id="lc">Première fois : j\\\'ai un code</button>'],
  ["  $('lc').onclick = function () {\n", "  $('lc').onclick = function () {\n    location.href = '/activer?email=' + encodeURIComponent(email()); return;\n"],
  ["Session.mdpOublie(em).then(function () { toast('E-mail de réinitialisation envoyé'); }).catch(function () { toast('Envoi impossible'); });", "toast('Mot de passe oublié : demande un nouveau code d\\'activation à un administrateur, puis appuie sur « Première fois : j\\'ai un code »');"],
  ["'Vérifie ta boîte mail : ton adresse ' + email + ' n\\'est pas encore vérifiée. Appuie sur « Recevoir mon lien », ouvre le message reçu (regarde aussi dans tes indésirables) et choisis ton mot de passe, puis reconnecte-toi.'", "'Le compte ' + email + ' n\\'est pas encore activé : demandez un code d\\'activation à un administrateur, puis appuyez sur « Activer avec un code ».'"],
  ['id="lm">Recevoir mon lien</button>', 'id="lm">Activer avec un code</button>'],
  ["Session.envoyerLienMotDePasse().then(function (em) { Roles.oublier(); apres(); toast('E-mail envoyé à ' + em + ' : ouvre le lien, choisis ton mot de passe, puis reconnecte-toi'); }).catch(function () { toast('Envoi impossible (réseau ?)'); });", "location.href = '/activer?email=' + encodeURIComponent(emailDuCompte());"],
  /* interface du serveur local (cloche, codes d'activation) ajoutee a la fin du script principal */
  /* dans la fonction principale de l'application (memes variables : Session, Donnees, Emails...), juste avant son demarrage */
  ['\ndemarrer();\n})();', '\n' + fs.readFileSync(path.join(__dirname, 'ui', 'ui_local.js'), 'utf8') + '\ndemarrer();\n})();'],
  ['function urlMailValide(u) { return /^https:\\/\\/script\\.google\\.com\\/macros\\/s\\/[^\\s]+\\/exec$/.test(u); }', 'function urlMailValide(u) { return /^https?:\\/\\/[^\\s]+\\/(service|macros\\/s\\/[^\\s]+\\/exec)$/.test(u); }']
]);
/* ton : vouvoiement dans toute l'application (liste dans serveur/ton.js ; les textes qui n'y figurent pas sont signales) */
const ton = require('./serveur/ton.js');
const rt = ton.appliquer(html);
html = rt.texte;
if (rt.absentes.length && process.env.TON_DETAIL) console.log('ton : ' + rt.absentes.length + ' entree(s) sans effet (deja traitees ou absentes)');
const reste = ton.restes(html);
if (reste.length) console.log('ton : ' + reste.length + ' texte(s) a verifier :\n  ' + reste.join('\n  '));
/* controle : les scripts de la page doivent rester syntaxiquement corrects (une apostrophe non echappee dans un texte les casse) */
(html.match(/<script(?![^>]*src)[^>]*>[\s\S]*?<\/script>/g) || []).forEach((b, i) => { try { new Function(b.replace(/^<script[^>]*>|<\/script>$/g, '')); } catch (e) { throw new Error('index.html : script ' + (i + 1) + ' invalide : ' + e.message); } });
fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, 'index.html'), html);

/* service worker : l'API du serveur est du meme site que l'application ; elle ne doit jamais etre mise en cache (jetons dans les adresses, donnees a jour) */
let sw = fs.readFileSync(path.join(dev, 'sw.js'), 'utf8');
sw = adapter('sw.js', sw, [
  ["var PREFIX = 'scanpocket-dev-v';", "var PREFIX = 'scanpocket-local-v';"],
  ["var PREFIX_BL = 'scanpocket-dev-bl-';", "var PREFIX_BL = 'scanpocket-local-bl-';"],
  ["  if (/firebaseio\\.com$|firebasedatabase\\.app$/.test(u.hostname)) return;\n",
    "  if (/firebaseio\\.com$|firebasedatabase\\.app$/.test(u.hostname)) return;\n  /* serveur local : donnees, comptes, service et alertes ne passent jamais par le cache */\n  if (u.origin === location.origin && ((/\\.json$/.test(u.pathname) && u.pathname !== BASE + 'manifest.json') || /^\\/(identitytoolkit|securetoken|service|alertes|activation|macros)(\\/|$)/.test(u.pathname))) return;\n"]
]);
fs.writeFileSync(path.join(sortie, 'sw.js'), sw);

let man = fs.readFileSync(path.join(dev, 'manifest.json'), 'utf8');
man = adapter('manifest.json', man, [
  ['"name": "Scanpocket DEV"', '"name": "Scanpocket"'], ['"short_name": "Scanpocket DEV"', '"short_name": "Scanpocket"'], ['"id": "scanpocket-dev"', '"id": "scanpocket-local"'],
  ['../EnvCommon/icon-splash-dev-192.png', '/EnvCommon/icon-splash-192.png'], ['../EnvCommon/icon-splash-dev-512.png', '/EnvCommon/icon-splash-512.png']
]);
fs.writeFileSync(path.join(sortie, 'manifest.json'), man);

fs.cpSync(path.join(dev, 'bl'), path.join(sortie, 'bl'), { recursive: true });
fs.mkdirSync(path.join(sortie, 'EnvCommon'), { recursive: true });
['icon-splash-192.png', 'icon-splash-512.png'].forEach(f => fs.copyFileSync(path.join(commun, f), path.join(sortie, 'EnvCommon', f)));
console.log('serveur\\app construit : index.html ' + html.length + ' caracteres');
