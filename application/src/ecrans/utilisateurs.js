/* Ecran « Utilisateurs et roles » (Administration) : liste, fiche d'une personne, ajout, retrait. Calculs et regles : utilisateurs.js. */
var utEtat = null;
function ouvrirUtilisateurs() {
  if (!peut('users', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('udlg', 'uh', 'uc_', 'uf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicUtilisateurs); d.addEventListener('input', filtreUtilisateurs); }
  utEtat = { vue: 'liste', filtre: '', etat: '', lu: false, fiche: null };
  arreterScanner();
  dessinerUtilisateurs();
  if (!d.open) d.showModal();
  Utilisateurs.charger().then(function (ok) { if (!utEtat) return; utEtat.lu = ok; dessinerUtilisateurs(); });
}
function dessinerUtilisateurs() {
  var e = utEtat; if (!e || !$('udlg')) return;
  if (e.vue === 'liste') {
    $('uh').innerHTML = htmlUtilisateursEntete('liste');
    $('uc_').innerHTML = htmlUtilisateursListe(listerUtilisateurs(Utilisateurs.donnees(), e.filtre), Utilisateurs.moiCode(), e.filtre, e.etat, e.lu, aRoleAdmin(Roles.liste() || []) ? Utilisateurs.orphelins() : []);
    $('uf').innerHTML = htmlUtilisateursPiedListe(aRoleAdmin(Roles.liste() || []));
    return;
  }
  if (e.vue === 'compte') { $('uh').innerHTML = htmlUtilisateursEntete('fiche', 'Supprimer le compte de connexion'); $('uc_').innerHTML = htmlSuppressionCompte(); $('uf').innerHTML = htmlSuppressionComptePied(); return; }
  var f = e.fiche;
  $('uh').innerHTML = htmlUtilisateursEntete('fiche', f.nouvelle ? 'Ajouter une personne' : (f.nom || f.email));
  $('uc_').innerHTML = htmlUtilisateurFiche(f); $('uf').innerHTML = htmlUtilisateurPied(f.nouvelle, f.droits.verrouillee);
}
/* fiche d'une nouvelle personne : l'alias se prerempli avec le prenom tant que l'Admin ne l'a pas modifie lui-meme */
function saisieFiche(ev) {
  var e = utEtat, f = e.fiche;
  if (ev.target.id === 'uda') f.aliasModifie = true;
  else if (ev.target.id === 'udn' && f.nouvelle && !f.aliasModifie && $('uda')) $('uda').value = aliasParDefaut($('udn').value);
}
function filtreUtilisateurs(ev) {
  if (utEtat && utEtat.vue === 'fiche') { saisieFiche(ev); return; }
  if (!utEtat || utEtat.vue !== 'liste' || ev.target.id !== 'us') return;
  utEtat.filtre = ev.target.value;
  var cur = ev.target.selectionStart;
  dessinerUtilisateurs(); var s = $('us'); if (s) { s.focus(); s.setSelectionRange(cur, cur); }
}
function ouvrirFichePersonne(code) {
  var e = utEtat, mesRoles = Roles.liste() || [], moi = Utilisateurs.moiCode();
  if (code) {
    var i = infoUtilisateur(Utilisateurs.donnees()[code], code), dr = droitsFiche(code, i.roles, moi, mesRoles);
    var ab = Utilisateurs.annuaireBrut()[code], connu = ab && typeof ab.alias === 'string' ? ab.alias : undefined; /* alias lu dans annuaire/<code> par l'ecran lui-meme, sans attendre la synchro */
    e.fiche = { code: code, cle: i.cle, nouvelle: false, email: emailDeCle(i.cle), nom: i.name, etat: i.etat, connexion: Utilisateurs.champsConnexion(code), aliasActuel: connu, alias: connu !== undefined ? connu : '', roles: i.roles, droits: dr,
      aide: dr.verrouillee ? 'Réservé aux Admin : tu ne peux pas modifier cette personne.' : (dr.soi ? (dr.rolesGeles ? "C'est ton compte : tu ne peux ni te retirer ni modifier tes rôles." : "C'est ton compte : tu ne peux pas te retirer ni retirer ton propre rôle Admin.") : '') +
        (i.etat === 'retire' ? (dr.soi ? ' ' : '') + 'Accès retiré : cette personne ne peut plus se connecter. Tu peux la réactiver. Si un retrait a été interrompu, appuie sur « Retrait à terminer » (refait l\'annuaire et le pointeur d\'accès, sans rien réactiver).' : '') };
  } else {
    e.fiche = { code: proposerCode(Utilisateurs.donnees(), Utilisateurs.annuaireBrut()), cle: '', nouvelle: true, email: '', nom: '', etat: 'actif', aliasActuel: undefined, alias: '', aliasModifie: false, roles: ['lecteur'], droits: droitsFiche('', [], moi, mesRoles), aide: '' };
  }
  e.vue = 'fiche'; dessinerUtilisateurs();
}
function rolesCoches() { return [].map.call(document.querySelectorAll('#udr input:checked'), function (c) { return c.value; }); }
/* enregistre apres les confirmations utiles (hors production ; retrait ou ajout du SuperAdmin) */
function enregistrerPersonne() {
  var e = utEtat, f = e.fiche, roles = rolesCoches(), nom = $('udn').value.trim(), cle = f.cle, email = f.email, code = f.code, msg0;
  if (f.nouvelle) {
    email = adresseNormalisee($('ude').value);
    if (!emailValide(email)) { toast('E-mail invalide'); return; }
    var ca = cleDAdresse(email); if (ca.erreur) { toast(ca.erreur); return; } /* aucune ecriture : l'adresse ne peut pas servir de cle */
    cle = ca.cle; msg0 = controlerNom(nom); if (msg0) { toast(msg0); return; } /* le nom est obligatoire : jamais derive de l'adresse */
    code = normaliserCode($('udc').value); msg0 = controlerCode(code); if (msg0) { toast(msg0); return; } /* minuscules une seule fois, ici ; ensuite le code est utilise tel quel */
  } else if (f.droits.verrouillee) nom = f.nom; /* fiche en lecture seule */
  else { msg0 = controlerNom(nom); if (msg0) { toast(msg0); return; } } /* le nom d'une personne existante peut etre corrige (faute de frappe) */
  var avant = f.nouvelle ? [] : f.roles, superadmin = (avant.indexOf('superadmin') > -1) !== (roles.indexOf('superadmin') > -1);
  var msg = controlerUtilisateur(Utilisateurs.donnees(), code, roles, Utilisateurs.moiCode(), Roles.liste() || []);
  if (msg) { toast(msg); return; }
  /* annuaire/<code> n'est ecrit que si c'est utile (nouvelle personne ou alias change) : alors l'alias est obligatoire */
  var alias = $('uda').value.trim();
  if (f.nouvelle || alias !== String(f.alias || '').trim()) { msg = controlerAlias(alias); if (msg) { toast(msg); return; } } else alias = undefined;
  var ecrire = function (reactiver) {
    Utilisateurs.enregistrer({ code: code, cle: cle, nom: nom, roles: roles, nouvelle: f.nouvelle, alias: alias, reactiver: reactiver === true }).then(function (r) {
      if (r.retire) { /* adresse qui a deja une fiche retiree : confirmation avant de la reactiver (avec son code) */
        confirmer('Cette adresse a déjà une fiche retirée (code ' + r.retire.code + (r.retire.alias ? ', alias « ' + r.retire.alias + ' »' : '') + '). La réactiver ? Son nom, son alias et ses rôles seront remplacés par ceux de ce formulaire.', 'Réactiver', function () { ecrire(true); });
        return;
      }
      toast(r.message);
      if (r.propose && $('udc')) $('udc').value = r.propose; /* code libre suivant (u001, u002...), la saisie libre reste possible */
      if (!r.ok) { if (r.propose) toast(r.message + ' — code proposé : ' + r.propose); return; }
      e.etat = '✓ ' + r.message + ' — ' + email + (r.code ? ' (code ' + r.code + ')' : ''); e.vue = 'liste'; dessinerUtilisateurs();
      if (r.soi) Roles.charger().then(afficherAppli);
    });
  };
  var etape1 = function () {
    if (superadmin) confirmerCode(roles.indexOf('superadmin') > -1 ? 'Donner le rôle SuperAdmin' : 'Retirer le rôle SuperAdmin', (roles.indexOf('superadmin') > -1 ? 'Un SuperAdmin peut supprimer tous les articles et tout le journal sur le serveur.\n' : '') + 'Personne concernée : ' + email, ecrire);
    else ecrire();
  };
  etape1();
}
/* message d'erreur qui RESTE affiche dans la vue (encadre rouge en haut, sans redessiner l'ecran) jusqu'a la prochaine action ; le toast, lui, se referme vite */
function erreurUtilisateurs(texte, bon) { /* bon = vrai : encadre vert (resultat favorable), sinon rouge */
  toast(texte);
  var c = $('uc_'); if (!c) return;
  var z = $('uerr');
  if (!z) { c.insertAdjacentHTML('afterbegin', '<div id="uerr" role="alert" style="font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid;border-radius:8px;padding:8px;margin:0 0 10px"></div>'); z = $('uerr'); }
  var couleur = bon ? '#2E7D32' : 'var(--bad)'; z.style.color = couleur; z.style.borderColor = couleur;
  z.textContent = texte; c.scrollTop = 0;
}
/* diagnostic des autorisations du script (Admin) : affiche les droits reellement presents dans le jeton du script */
function diagnostiquerScript() {
  effacerErreurUtilisateurs();
  Utilisateurs.diagnosticAutorisations().then(function (r) { erreurUtilisateurs(r.texte, r.ok && r.bon); });
}
function effacerErreurUtilisateurs() { var z = $('uerr'); if (z) z.remove(); }
/* RETIRER L'ACCES : reversible (reactiver = Ajouter une personne avec le meme code) */
function retirerPersonne() {
  var e = utEtat, f = e.fiche, msg = controlerRetrait(Utilisateurs.donnees(), f.code, Utilisateurs.moiCode(), Roles.liste() || []);
  if (msg) { toast(msg); return; }
  confirmer('Retirer l\'accès de ' + f.email + ' dans cet environnement ? Elle ne pourra plus se connecter ici. Son code (' + f.code + ') et son alias sont gardés : tu pourras la réactiver depuis sa fiche.', 'Retirer l\'accès', function () {
    effacerErreurUtilisateurs();
    Utilisateurs.retirer(f.code).then(function (r) { if (r.ok) { toast(r.message); e.etat = '✓ ' + r.message + ' — ' + f.email; e.vue = 'liste'; dessinerUtilisateurs(); } else erreurUtilisateurs(r.message); });
  });
}
/* RETRAIT A TERMINER : la fiche est deja retiree (acces coupe) ; refait seulement l'annuaire et le pointeur d'acces (rejouable autant de fois que necessaire) */
function terminerRetrait() {
  var e = utEtat, f = e.fiche, msg = controlerRetrait(Utilisateurs.donnees(), f.code, Utilisateurs.moiCode(), Roles.liste() || []);
  if (msg) { toast(msg); return; }
  effacerErreurUtilisateurs();
  Utilisateurs.retirer(f.code).then(function (r) { if (r.ok) { toast(r.message); e.etat = '✓ ' + r.message + ' — ' + f.email; e.vue = 'liste'; dessinerUtilisateurs(); } else erreurUtilisateurs(r.message); });
}
/* ANONYMISATION A TERMINER : la fiche est deja supprimee ; il ne reste que l'alias de l'annuaire a remplacer */
function terminerAnonymisation(code) {
  var e = utEtat; effacerErreurUtilisateurs();
  Utilisateurs.anonymiser(code).then(function (r) { if (r.ok) { toast(r.message); e.etat = '✓ ' + r.message; } else erreurUtilisateurs(r.message); dessinerUtilisateurs(); });
}
/* REACTIVER une personne retiree : meme code, meme adresse, nom / alias / roles de la fiche */
function reactiverPersonne() {
  var e = utEtat, f = e.fiche;
  effacerErreurUtilisateurs();
  Utilisateurs.enregistrer({ code: f.code, cle: f.cle, nom: f.nom, roles: f.roles, nouvelle: true, alias: f.alias, reactiver: true }).then(function (r) {
    if (r.ok) { toast(r.message); e.etat = '✓ ' + r.message + ' — ' + f.email + ' (code ' + f.code + ')'; e.vue = 'liste'; dessinerUtilisateurs(); } else erreurUtilisateurs(r.message);
  });
}
/* ANONYMISER DEFINITIVEMENT : irreversible, cet environnement seulement, confirmation par un code a saisir (comme la restauration exacte) */
function anonymiserPersonne() {
  var e = utEtat, f = e.fiche, msg = controlerAnonymisation(Utilisateurs.donnees(), f.code, Utilisateurs.moiCode(), Roles.liste() || []);
  if (msg) { toast(msg); return; }
  confirmerCode('Supprimer cette personne', 'IRRÉVERSIBLE, dans cet environnement (' + String(ENV.name || 'PROD').toUpperCase() + ') seulement. La fiche de ' + f.email + ' (le seul lien entre son adresse et son code ' + f.code + ') est supprimée, sa ligne de connexion aussi, son alias devient « ' + f.code + ' - anonymise » et le code ne sera plus jamais réattribué. Si la personne n\'a plus de fiche dans aucun environnement, son compte de connexion est supprimé aussi ; sinon il est conservé (la personne existe encore ailleurs).', function () {
    effacerErreurUtilisateurs();
    Utilisateurs.supprimer(f.code).then(function (r) { if (r.ok) { toast(r.message); e.etat = '✓ ' + r.message; e.vue = 'liste'; dessinerUtilisateurs(); } else erreurUtilisateurs(r.message); });
  });
}
/* SUPPRIMER LE COMPTE DE CONNEXION (global, une seule fois) : l'adresse n'est envoyee qu'au script, jamais ecrite dans la base */
function ouvrirSuppressionCompte() { if (!aRoleAdmin(Roles.liste() || [])) { toast('Réservé aux Admin'); return; } utEtat.vue = 'compte'; dessinerUtilisateurs(); }
function supprimerCompteConnexion() {
  if (!aRoleAdmin(Roles.liste() || [])) { toast('Réservé aux Admin'); return; }
  var adresse = adresseNormalisee($('uce').value), ca = cleDAdresse(adresse);
  if (!emailValide(adresse)) { toast('E-mail invalide'); return; }
  if (ca.erreur) { toast(ca.erreur); return; }
  confirmerCode('Supprimer le compte de connexion', 'IRRÉVERSIBLE et commun aux 3 environnements. Le compte de connexion de cette adresse est supprimé, à condition qu\'elle n\'ait plus de fiche dans AUCUN environnement. L\'adresse n\'est écrite nulle part.', function () {
    effacerErreurUtilisateurs();
    Utilisateurs.supprimerCompte(adresse).then(function (r) { if (r.ok) { toast(r.message); utEtat.etat = '✓ ' + r.message; utEtat.vue = 'liste'; dessinerUtilisateurs(); } else erreurUtilisateurs(r.message); });
  });
}
function clicUtilisateurs(ev) {
  var e = utEtat; if (!e) return;
  var li = ev.target.closest('li[data-u]'); if (li && e.vue === 'liste') { ouvrirFichePersonne(li.getAttribute('data-u')); return; }
  var b = ev.target.closest('button'); if (!b) return;
  if (b.getAttribute('data-o')) { terminerAnonymisation(b.getAttribute('data-o')); return; }
  if (b.id === 'ux') { $('udlg').close(); return; }
  if (b.id === 'uadd') { ouvrirFichePersonne(''); return; }
  if (b.id === 'udx') { e.vue = 'liste'; dessinerUtilisateurs(); return; }
  if (b.id === 'udv') { enregistrerPersonne(); return; }
  if (b.id === 'udrm') retirerPersonne();
  if (b.id === 'udre') reactiverPersonne();
  if (b.id === 'udrt') terminerRetrait();
  if (b.id === 'udan') anonymiserPersonne();
  if (b.id === 'uacc') ouvrirSuppressionCompte();
  if (b.id === 'ucx') { e.vue = 'liste'; dessinerUtilisateurs(); return; }
  if (b.id === 'ucv') supprimerCompteConnexion();
  if (b.id === 'ucd') diagnostiquerScript();
}
