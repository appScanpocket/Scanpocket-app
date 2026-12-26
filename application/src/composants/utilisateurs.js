/* Ecran « Utilisateurs et roles » (HTML pur) : la liste des personnes, puis la fiche d'une personne. */
function htmlUtilisateursEntete(vue, titre) { return vue === 'liste' ? '<h2>Utilisateurs et rôles</h2><p class="sub">Un clic sur une personne ouvre sa fiche. Les rôles se cumulent. Admin peut tout faire. Un compte créé mais non listé n\'accède à rien.</p>' : '<h2>' + esc(titre) + '</h2>'; }
/* liste : rows = listerUtilisateurs (k = code) ; moiCode ; filtre ; etat = texte de la derniere operation */
function htmlUtilisateursListe(rows, moiCode, filtre, etat, lecture, orphelins) {
  var liste = rows.length ? rows.map(function (x) {
    var retire = x.etat === 'retire';
    /* pastille + MOT (jamais la couleur seule) : vert « Actif », gris « Retiré » (ligne grisee) ; aucune information de connexion dans la liste (elle est dans la fiche) */
    return '<li data-u="' + esc(x.k) + '"' + (retire ? ' class="ret"' : '') + '><div class="info"><b>' + esc(x.name || x.code) + (x.k === moiCode ? ' (toi)' : '') + '</b><small>' + esc(x.code + ' · ' + emailDeCle(x.cle)) + '</small></div>' +
      '<div class="chips">' + (x.roles.length ? x.roles.map(function (r) { return '<span class="chip">' + esc(libelleRole(r)) + '</span>'; }).join('') : '<span class="chip">Aucun rôle</span>') + '<span class="etatp ' + (retire ? 'off' : 'ok') + '">' + (retire ? 'Retiré' : 'Actif') + '</span></div></li>';
  }).join('') : '<li class="empty">' + (lecture ? (filtre ? 'Aucune personne ne correspond.' : 'Aucune personne.') : 'Chargement impossible (droits Admin ou SecurityOfficer requis).') + '</li>';
  return (etat ? '<p class="hint" id="ustat" style="margin:0 0 8px;font-weight:600">' + esc(etat) + '</p>' : '') +
    '<input id="us" type="search" value="' + esc(filtre) + '" placeholder="Rechercher une personne, un e-mail, un rôle" aria-label="Rechercher une personne" style="margin-bottom:8px">' +
    '<p class="hint" id="uc" style="margin:0 0 6px">' + rows.length + ' personne' + (rows.length > 1 ? 's' : '') + (filtre ? ' trouvée' + (rows.length > 1 ? 's' : '') : '') + '</p><ul id="ul">' + liste + '</ul>' + htmlAnonymisationsATerminer(lecture ? orphelins : []);
}
/* anonymisations interrompues apres la suppression de la fiche : l'alias de l'annuaire reste a remplacer (bouton « Terminer », un par code) */
function htmlAnonymisationsATerminer(codes) {
  if (!codes || !codes.length) return '';
  return '<p class="hint" id="uorh" style="margin:12px 0 4px;font-weight:600">Anonymisation à terminer</p><ul id="uor">' + codes.map(function (c) {
    return '<li><div class="info"><b>' + esc(c) + '</b><small>La fiche est supprimée, l\'alias de l\'annuaire n\'est pas encore remplacé.</small></div><button type="button" class="btn danger" data-o="' + esc(c) + '">Terminer</button></li>';
  }).join('') + '</ul>';
}
/* peutCompte : seul un Admin / SuperAdmin voit « Supprimer un compte de connexion » (le bouton n'existe pas pour les autres) */
function htmlUtilisateursPiedListe(peutCompte) { return '<div class="row"><button type="button" class="btn cancel" id="ux">Fermer</button><button type="button" class="btn pri" id="uadd">Ajouter une personne</button></div>' + (peutCompte ? '<div class="row"><button type="button" class="btn danger" id="uacc">Supprimer un compte de connexion</button></div>' : ''); }
/* suppression d'un compte de connexion (global, une seule fois) : l'adresse saisie part au script, elle n'est ecrite nulle part */
function htmlSuppressionCompte() {
  return '<p class="hint" style="margin:0 0 8px">À faire une seule fois, quand la personne a été <b>anonymisée dans chaque environnement</b> : le compte de connexion est commun aux 3 environnements. Le script refuse tant qu\'il reste une fiche pour cette adresse dans un environnement, et dit lesquels.</p>' +
    '<label class="fl"><span class="flab">Adresse e-mail du compte</span><input id="uce" type="email" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' +
    '<p class="hint" style="margin:6px 0 0">Action irréversible. L\'adresse n\'est écrite nulle part dans la base.</p>' +
    (peut('danger', Roles.liste()) ? '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="ucd">Diagnostic des autorisations du script</button></div>' : '');
}
function htmlSuppressionComptePied() { return '<div class="row"><button type="button" class="btn cancel" id="ucx">Annuler</button><button type="button" class="btn danger" id="ucv">Supprimer le compte</button></div>'; }
/* fiche : f = { nouvelle, email, nom, code (propose et modifiable pour une nouvelle personne, sinon fige), etat, alias, roles, droits (droitsFiche), aide } */
function htmlUtilisateurFiche(f) {
  var cases = ROLES_TOUS.map(function (r) {
    var dis = f.droits.verrouillee || f.droits.rolesGeles || (f.droits.adminGele && ROLES_RESERVES_ADMIN.indexOf(r) > -1) || (f.droits.retenirAdmin && r === 'admin' && f.roles.indexOf(r) > -1);
    return '<label class="lchk" style="display:inline-flex;margin:0 12px 6px 0"><input type="checkbox" value="' + r + '"' + (f.roles.indexOf(r) > -1 ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + esc(libelleRole(r)) + '</label>';
  }).join('');
  return '<label class="fl"><span class="flab">E-mail</span><input id="ude" type="email" autocomplete="off" value="' + esc(f.email) + '"' + (f.nouvelle ? '' : ' readonly') + '></label>' +
    '<label class="fl"><span class="flab">Nom</span><input id="udn" maxlength="80" autocomplete="off" value="' + esc(f.nom) + '"' + (f.droits.verrouillee ? ' disabled' : '') + '></label>' +
    '<label class="fl"><span class="flab">' + (f.nouvelle ? 'Code (proposé, modifiable)' : 'Code') + '</span><input id="udc" autocomplete="off" autocapitalize="off" spellcheck="false"' + (f.nouvelle ? '' : ' readonly') + ' value="' + esc(f.code) + '"></label>' +
    (f.nouvelle ? '<p class="hint" id="udcah" style="margin:-4px 0 8px">Mis en minuscules, puis gardé tel quel et jamais réattribué. Seulement : lettres a-z, chiffres 0-9 et les signes @ , _ + - ; de 1 à ' + CODE_LONGUEUR_MAX + ' caractères.</p>' : '') +
    '<label class="fl"><span class="flab">Alias (nom affiché)</span><input id="uda" maxlength="40" autocomplete="off" value="' + esc(f.alias) + '"' + (f.droits.verrouillee ? ' disabled' : '') + '></label>' +
    (f.nouvelle ? '' : '<div class="g2"><label class="fl"><span class="flab">Première connexion</span><input id="udcp" readonly aria-readonly="true" value="' + esc((f.connexion || {}).premiere || '') + '"></label>' +
      '<label class="fl"><span class="flab">Dernière connexion</span><input id="udcd" readonly aria-readonly="true" value="' + esc((f.connexion || {}).derniere || '') + '"></label></div>') +
    '<p class="hint" id="udh" style="margin:10px 0 6px">' + esc(f.aide) + '</p><div id="udr" style="margin:12px 0 10px">' + cases + '</div>' +
    (f.nouvelle || !f.droits.peutRetirer ? '' : (f.etat === 'retire' ? '<button type="button" class="btn" id="udre">Réactiver</button> <button type="button" class="btn danger" id="udrt">Retrait à terminer</button>' :'<button type="button" class="btn danger" id="udrm">Retirer l\'accès (réversible)</button>') + (f.droits.peutAnonymiser ? ' <button type="button" class="btn danger" id="udan">Supprimer cette personne</button>' : ''));
}
function htmlUtilisateurPied(nouvelle, verrouillee) { return '<div class="row"><button type="button" class="btn cancel" id="udx">Annuler</button>' + (verrouillee ? '' : '<button type="button" class="btn pri" id="udv">' + (nouvelle ? 'Ajouter' : 'Enregistrer') + '</button>') + '</div>'; }
