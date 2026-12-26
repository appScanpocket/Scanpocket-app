/* Ecran de connexion : le HTML vient de fonctions pures, les actions appellent Session et Roles */
function htmlMarque() {
  return '<div class="marque">Scanpocket</div><p class="hint"><i>Your Inventory. In Your Pocket.</i></p>';
}
function htmlConnexion(email) {
  return htmlMarque() + '<h2>Connexion</h2>' +
    '<p class="hint"><b>Déjà un compte ?</b> Saisis ton e-mail et ton mot de passe, puis appuie sur <i>Se connecter</i>.<br><b>Première fois ?</b> Saisis l\'e-mail que l\'administrateur a ajouté, puis appuie sur <i>Première fois : recevoir mon lien</i> : un e-mail te permet de choisir ton mot de passe.</p>' +
    '<label class="cb"><span class="flab">E-mail</span><input id="le" type="email" autocomplete="username" required value="' + esc(email) + '"></label>' +
    '<label class="cb"><span class="flab">Mot de passe</span><input id="lp" type="password" autocomplete="current-password" required></label>' +
    '<div class="row"><button type="button" class="btn" id="lr">Mot de passe oublié</button><button type="submit" class="btn pri">Se connecter</button></div>' +
    '<div class="row"><button type="button" class="btn" id="lc">Première fois : recevoir mon lien</button></div>';
}
/* texte de l'ecran bloque (fonction pure) : etat = nonverifie | verification | refuse ; motif = Roles.motif() ('retire' | 'sans-acces') */
function texteBloque(etat, email, motif) {
  if (etat === 'nonverifie') return 'Vérifie ta boîte mail : ton adresse ' + email + ' n\'est pas encore vérifiée. Appuie sur « Recevoir mon lien », ouvre le message reçu (regarde aussi dans tes indésirables) et choisis ton mot de passe, puis reconnecte-toi.';
  if (etat === 'verification') return 'Vérification de tes droits… (connexion au réseau nécessaire)';
  if (motif === 'retire') return 'Ton accès à cet environnement a été retiré. Contacte un administrateur.';
  return 'Ton adresse ' + email + ' est vérifiée, mais ton accès n\'est pas encore créé (ou il a été retiré). Contacte un administrateur.';
}
function htmlBloque(etat, email, motif) {
  return htmlMarque() + '<h2>Accès</h2><p>' + esc(texteBloque(etat, email, motif)) + '</p>' +
    (etat === 'nonverifie' ? '<div class="row"><button type="button" class="btn pri" id="lm">Recevoir mon lien</button><button type="button" class="btn" id="lv">J\'ai choisi mon mot de passe</button></div>' : '') +
    '<div class="row"><button type="button" class="btn" id="lo">Changer de compte</button></div>';
}
/* ecran d'avertissement : la copie locale de cet appareil appartient a une autre personne (conflit = { proprio, n }, voir socle\proprietaire.js) */
function htmlConflitCopie(conflit) {
  return htmlMarque() + '<h2>Copie locale d\'une autre personne</h2><p>' + esc(texteConflitCopie(conflit.proprio, conflit.n)) + '</p>' +
    '<div class="row"><button type="button" class="btn danger" id="pe">Effacer et continuer</button><button type="button" class="btn" id="pa">Annuler (me déconnecter)</button></div>';
}
/* boutons de l'ecran « Verifie ta boite mail » : lm = le lien « choisir mon mot de passe » part a l'adresse puis la session est fermee ; lv = relit le jeton (si le lien a ete utilise sans se reconnecter) */
function brancherBloque(etat, apres) {
  if (etat !== 'nonverifie') return;
  $('lm').onclick = function () {
    Session.envoyerLienMotDePasse().then(function (em) { Roles.oublier(); apres(); toast('E-mail envoyé à ' + em + ' : ouvre le lien, choisis ton mot de passe, puis reconnecte-toi'); }).catch(function () { toast('Envoi impossible (réseau ?)'); });
  };
  $('lv').onclick = function () {
    Session.rafraichir().then(function () {
      if (Session.verifie()) { Roles.charger().then(apres); apres(); } else toast('Adresse pas encore vérifiée : après avoir choisi ton mot de passe, reconnecte-toi avec le nouveau');
    }).catch(function () { toast('Reconnecte-toi avec le nouveau mot de passe'); Session.deconnecter(); Roles.oublier(); apres(); });
  };
}

/* branche les boutons de l'ecran de connexion ; apres() redessine l'application quand la session ou les droits changent */
function brancherConnexion(form, apres) {
  var email = function () { return adresseNormalisee($('le').value); }; /* sans espaces, en minuscules : c'est cette adresse qui part a Firebase */
  /* l'adresse doit pouvoir servir de cle dans la base (cleDAdresse) : sinon message clair et rien n'est envoye */
  var adresseOk = function (em) { var ca = cleDAdresse(em); if (ca.erreur) { toast(ca.erreur); return false; } return true; };
  var entre = function (nouveau) {
    apres();
    Roles.charger().then(function (st) {
      apres();
      if (st === 'nonverifie') toast('Vérifie ta boîte mail : ton adresse n\'est pas encore vérifiée');
      else if (st === 'none') toast(Roles.motif() === 'retire' ? 'Ton accès a été retiré. Contacte un administrateur.' : 'Ton accès n\'est pas encore créé. Contacte un administrateur.');
      else if (st === 'ok') toast('Connecté : ' + emailDuCompte());
    });
  };
  form.onsubmit = function (e) {
    e.preventDefault();
    var em = email(), pw = $('lp').value; if (!em || !pw) return;
    if (!adresseOk(em)) return;
    Session.seConnecter(em, pw).then(function () { Roles.oublier(); entre(false); }).catch(function (err) { toast(messageConnexion(err && err.message)); });
  };
  $('lc').onclick = function () {
    var em = email();
    if (!em) { toast('Saisis ton e-mail'); return; }
    if (!adresseOk(em)) return;
    var forme = controlerFormeAdresse(em); if (forme) { toast(forme); return; }
    /* une faute de frappe enverrait le message (et creerait un compte) pour une autre adresse : confirmation avant d'envoyer */
    confirmer('Le mail partira à :\n' + em + '\n\nC\'est bien ton adresse ? Une faute de frappe enverrait le message à quelqu\'un d\'autre.', 'Oui, envoyer', function () {
      /* aucune session n'est ouverte : le mot de passe est choisi par le lien envoye a l'adresse */
      Session.creerCompte(em).then(function () { popup('Vérifie ta boîte mail', 'Un e-mail a été envoyé à ' + em + '. Ouvre-le (regarde aussi dans tes indésirables), appuie sur le lien pour choisir ton mot de passe, puis reviens ici et connecte-toi.'); }).catch(function (err) { toast(messageCreation(err && err.message)); });
    }, { bouton: 'pri' });
  };
  $('lr').onclick = function () {
    var em = email(); if (!em) { toast('Saisis d\'abord ton e-mail'); return; }
    var forme = controlerFormeAdresse(em); if (forme) { toast(forme); return; }
    Session.mdpOublie(em).then(function () { toast('E-mail de réinitialisation envoyé'); }).catch(function () { toast('Envoi impossible'); });
  };
}
