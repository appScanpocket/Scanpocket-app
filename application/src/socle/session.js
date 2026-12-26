/* Session : connexion e-mail + mot de passe (API REST Firebase Authentication, sans SDK).
   Aucun acces a l'ecran. Cle de stockage propre a la nouvelle application (distincte de l'ancienne, meme origine). */
var ENV = window.APP_ENV;
var KA = 'scanpocket_auth_v1';
var Session = (function () {
  var auth = ld(KA, null), ecoutes = [];
  if (!auth || !auth.refresh || !auth.email) auth = null;
  /* code = identite de l'auteur courant (ecrite dans by / cb / db / finBy) : celui de la fiche personnes/<code>, garde avec la session (definirCode) pour rester disponible hors ligne ;
     VIDE tant que la fiche n'a pas ete lue ou si elle n'a pas de code : jamais l'adresse. Une ancienne session qui gardait l'adresse comme code est remise a vide. */
  if (auth && (typeof auth.code !== 'string' || auth.code === String(auth.email).toLowerCase())) auth.code = '';

  function prevenir() { ecoutes.forEach(function (f) { f(auth); }); }
  function idt(chemin, corps) {
    return fetch('https://identitytoolkit.googleapis.com/v1/' + chemin + '?key=' + ENV.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || r.status); return j; }); });
  }
  function garder(j) {
    var email = j.email || (auth && auth.email);
    var code = (auth && auth.email === email && auth.code) || ''; /* un renouvellement du jeton garde le code ; une nouvelle connexion repart de vide */
    var token = j.idToken || j.id_token;
    auth = { email: email, code: code, refresh: j.refreshToken || j.refresh_token, token: token, verifie: adresseVerifieeDansJeton(token), exp: Date.now() + (parseInt(j.expiresIn || j.expires_in, 10) || 3600) * 1000 };
    sv(KA, auth); prevenir(); return auth;
  }
  if (auth && typeof auth.verifie !== 'boolean') auth.verifie = adresseVerifieeDansJeton(auth.token);
  function sortir() { auth = null; del(KA); prevenir(); }

  return {
    courante: function () { return auth; },
    /* profil charge a la connexion (Roles.charger) : fixe le code de la personne connectee, '' si sa fiche n'en a pas ; garde dans la session pour le hors ligne */
    definirCode: function (code) { if (!auth) return; var c = typeof code === 'string' ? code : ''; if (auth.code !== c) { auth.code = c; sv(KA, auth); } },
    surChangement: function (f) { ecoutes.push(f); },
    /* l'adresse envoyee a Firebase est toujours sans espaces autour et en minuscules (adresseNormalisee) */
    seConnecter: function (email, mdp) { return idt('accounts:signInWithPassword', { email: adresseNormalisee(email), password: mdp, returnSecureToken: true }).then(garder); },
    /* PREMIERE FOIS : le compte est cree avec un mot de passe aleatoire que personne ne connait (ni la personne, ni quelqu'un qui saisirait son adresse), puis le lien « choisir mon mot de passe »
       part a l'adresse et AUCUNE session n'est gardee. Seule la personne qui lit sa boite peut donc choisir le mot de passe ; terminer ce lien verifie l'adresse (a confirmer sur le vrai projet). */
    creerCompte: function (email) {
      var em = adresseNormalisee(email);
      return idt('accounts:signUp', { email: em, password: motDePasseAleatoire(), returnSecureToken: false })
        .then(function () { return idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: em }); });
    },
    mdpOublie: function (email) { return idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: adresseNormalisee(email) }); },
    /* l'adresse de la session est-elle verifiee (claim email_verified du jeton) ? */
    verifie: function () { return !!(auth && auth.verifie === true); },
    /* relit le jeton aupres de Firebase (apres le clic sur le lien) : renvoie la session mise a jour */
    rafraichir: function () {
      if (!auth) return Promise.reject(new Error('noauth'));
      auth.exp = 0;
      return Session.jeton().then(function () { return auth; });
    },
    /* adresse non verifiee : le lien « choisir mon mot de passe » part a l'adresse de la session, qui est ensuite deconnectee (le mot de passe actuel n'est plus utilisable) */
    envoyerLienMotDePasse: function () {
      if (!auth) return Promise.reject(new Error('noauth'));
      var em = auth.email;
      return idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: em }).then(function () { sortir(); return em; });
    },
    deconnecter: sortir,
    /* jeton valide (renouvele si besoin) ; session perdue si le compte est desactive ou le jeton trop ancien */
    jeton: function () {
      if (!auth) return Promise.reject(new Error('noauth'));
      if (auth.exp - Date.now() > 60000) return Promise.resolve(auth.token);
      return fetch('https://securetoken.googleapis.com/v1/token?key=' + ENV.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(auth.refresh) })
        .then(function (r) {
          return r.json().then(function (j) {
            if (!r.ok) {
              var m = (j.error && j.error.message) || '';
              if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|CREDENTIAL_TOO_OLD/.test(m)) { sortir(); toast('Session expirée : reconnecte-toi'); }
              throw new Error(auth ? m || r.status : 'noauth');
            }
            return garder(j).token;
          });
        });
    }
  };
})();

/* Identite, trois fonctions distinctes :
   - auteurCourant() : « moi » = le CODE de l'auteur, ecrit dans by / cb / db / finBy et compare pour savoir « est-ce moi ? » ; '' tant que la fiche n'est pas lue ou n'a pas de code ;
   - emailDuCompte() : l'adresse de connexion en minuscules, pour identifier la personne aupres du systeme (cle acces/<cle>, jeton, roles) et l'afficher dans « Compte » ;
   - monAlias() : le nom a afficher pour moi (voir aliasDe, socle\demandes.js). */
function auteurCourant() { return String((Session.courante() || {}).code || ''); }
function emailDuCompte() { return String((Session.courante() || {}).email || '').toLowerCase(); }
/* adresse telle qu'elle est envoyee a Firebase et gardee partout : sans espaces autour, en minuscules */
function adresseNormalisee(adresse) { return String(adresse == null ? '' : adresse).trim().toLowerCase(); }
/* LA seule construction de la cle d'une adresse (acces/<cle>) (fonction pure) : l'adresse normalisee avec « . » remplace par « , » (seul remplacement automatique).
   Renvoie { cle, erreur } : erreur = message en francais simple (cle vide) si l'adresse contient un caractere qu'une cle Firebase refuse
   ( $ # [ ] / et les caracteres de controle), un espace, ou si la cle depasse 768 octets ; aucun autre caractere n'est converti en silence. */
function cleDAdresse(adresse) {
  var a = adresseNormalisee(adresse);
  if (!a) return { cle: '', erreur: "L'adresse e-mail est vide" };
  var cle = a.replace(/\./g, ',');
  /* la cle de acces/<cle> n'accepte que a-z 0-9 @ , _ + - (regles Firebase) : toute autre adresse rendrait la fiche inatteignable, elle est refusee ici, avant toute ecriture */
  var interdit = /[^a-z0-9@,_+\-]/.exec(cle);
  if (interdit) return { cle: '', erreur: 'Cette adresse e-mail contient ' + decrireCaractere(interdit[0]) + ', que l\'application n\'accepte pas (seulement des lettres a-z sans accent, des chiffres et les signes @ . _ + -). Utilise une autre adresse ou demande à un administrateur.' };
  if (octetsUtf8(cle) > 768) return { cle: '', erreur: 'Cette adresse e-mail est trop longue pour la base de données (768 caractères au plus).' };
  return { cle: cle, erreur: '' };
}
/* premier caractere qu'une cle Firebase refuse, decrit en mots (« # », un espace, un caractere invisible), ou '' : $ # [ ] / , espaces et caracteres de controle ;
   le point n'est teste que si avecPoint (controlerCode le refuse ; cleDAdresse, elle, le remplace par une virgule) */
function caractereInterditCle(texte, avecPoint) {
  var m = (avecPoint ? /[.$#\[\]\/\s\u0000-\u001f\u007f]/ : /[$#\[\]\/\s\u0000-\u001f\u007f]/).exec(String(texte));
  if (!m) return '';
  return decrireCaractere(m[0]);
}
/* un caractere en mots pour un message : « # », un espace, un caractere invisible */
function decrireCaractere(c) { return c === ' ' ? 'un espace' : (/\s|[\u0000-\u001f\u007f]/.test(c) ? 'un caractère invisible' : '« ' + c + ' »'); }
function octetsUtf8(texte) { return new TextEncoder().encode(String(texte)).length; }
function monAlias() { return aliasDe(auteurCourant()); }

/* controle de FORME d'une adresse saisie avant d'envoyer un mail (fonction pure) : message en francais simple, ou '' si la forme est plausible.
   Un seul @, une partie locale non vide, un domaine fait de mots separes par des points (au moins un point, extension de 2 lettres ou plus), ni ".." ni point au bord. */
function controlerFormeAdresse(adresse) {
  var a = adresseNormalisee(adresse);
  if (!a) return "L'adresse e-mail est vide";
  var p = a.split('@');
  if (p.length !== 2 || !p[0] || !p[1]) return "Il faut une adresse e-mail complète : un nom, un seul signe arobase, puis le domaine";
  if (/\.\./.test(a) || /^\.|\.$/.test(p[0]) || /^\.|\.$/.test(p[1])) return "Cette adresse contient deux points de suite ou un point au début ou à la fin";
  if (/,/.test(a)) return "Cette adresse contient une virgule : vérifie-la";
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(p[1]) || /(^|\.)-|-(\.|$)/.test(p[1])) return "Le domaine de l'adresse (après le @) ne semble pas valide";
  if (!/\.[a-z]{2,}$/.test(p[1])) return "L'extension du domaine (.be, .com...) ne semble pas valide";
  return '';
}
/* le claim email_verified d'un jeton d'identite Firebase (JWT : en-tete.charge.signature, charge = JSON en base64url) ; false si le jeton est absent ou illisible (fonction pure) */
function adresseVerifieeDansJeton(token) {
  try {
    var p = String(token || '').split('.')[1]; if (!p) return false;
    p = p.replace(/-/g, '+').replace(/_/g, '/'); while (p.length % 4) p += '=';
    var o = JSON.parse(decodeURIComponent(atob(p).split('').map(function (c) { return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }).join('')));
    return o.email_verified === true;
  } catch (e) { return false; }
}
/* mot de passe aleatoire de 32 caracteres, jamais montre ni garde (creation de compte) */
function motDePasseAleatoire() {
  var o = new Uint8Array(24); crypto.getRandomValues(o);
  var s = ''; for (var i = 0; i < o.length; i++) s += String.fromCharCode(33 + (o[i] % 94));
  return s + 'aA1!';
}
/* Textes d'erreur (fonctions pures) */
function messageConnexion(m) {
  m = String(m || '');
  if (/INVALID|EMAIL_NOT_FOUND|PASSWORD/.test(m)) return 'E-mail ou mot de passe incorrect. Première fois ? Appuie sur « Première fois : créer mon compte ».';
  if (/TOO_MANY/.test(m)) return 'Trop d\'essais, réessaie plus tard';
  return 'Connexion impossible (réseau ?)';
}
function messageCreation(m) {
  m = String(m || '');
  if (/EMAIL_EXISTS/.test(m)) return 'Un compte existe déjà pour cette adresse : appuie sur « Mot de passe oublié » pour recevoir un lien.';
  if (/WEAK/.test(m)) return 'Mot de passe trop faible';
  if (/OPERATION_NOT_ALLOWED|ADMIN_ONLY/.test(m)) return 'Inscription désactivée';
  return 'Création impossible';
}
