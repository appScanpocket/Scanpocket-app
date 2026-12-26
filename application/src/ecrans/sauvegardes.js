/* Ecran « Sauvegardes » : creer une copie, telecharger le JSON, restaurer une copie de l'appareil ou un fichier JSON. Calculs : sauvegardes.js. */
function ouvrirSauvegardes() {
  var d = fenetreAction('bdlg', 'bh', 'bc', 'bf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicSauvegardes); d.addEventListener('change', changeSauvegardes); }
  arreterScanner();
  Sauvegardes.charger().then(function () { dessinerSauvegardes(); });
  $('bh').innerHTML = htmlSauvegardesEntete();
  dessinerSauvegardes();
  if (!d.open) d.showModal();
}
function dessinerSauvegardes() {
  var r = peut('danger', Roles.liste());
  var corbeille = peut('fiche', Roles.liste()) ? Donnees.brutes().filter(function (p) { return p.del; }).length : -1;
  var ouvert = !!($('svc_liste') && $('svc_liste').open); /* le repli de la liste des copies reste ouvert si on l'a ouvert */
  $('bc').innerHTML = htmlSauvegardesCorps(Sauvegardes.liste(), r, corbeille, r ? { derniere: derniereSauvegardeEffective(), maintenant: Date.now() } : null, peut('purge', Roles.liste())); $('bf').innerHTML = htmlSauvegardesPied(); if (ouvert && $('svc_liste')) $('svc_liste').open = true;
}
/* remet les pieces et leurs stocks d'une source simple (copie de l'appareil ou ancien fichier) apres confirmation */
function restaurerListe(liste, quoi) {
  confirmer(quoi + ' Remettre les articles et leurs stocks comme dans cette source ? Une copie de sécurité est faite avant ; les articles absents vont dans la corbeille.', 'Remettre', function () {
    Pieces.appliquerStocks(liste, 'Restauration', 'avant restauration').then(function (r) { toast(r.message); dessinerSauvegardes(); });
  });
}
function clicSauvegardes(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'bx') { $('bdlg').close(); return; }
  if (b.id === 'sv_corbeille') {
    ouvrirCorbeille();
    /* a la fermeture de la corbeille, le compteur de cet ecran est remis a jour (des pieces ont pu etre restaurees) */
    $('tdlg').addEventListener('close', function maj() { $('tdlg').removeEventListener('close', maj); if ($('bdlg') && $('bdlg').open) dessinerSauvegardes(); });
    return;
  }
  if (b.id === 'svj_b') { sauvegardeJson(); return; }
  /* restauration exacte : premier code de confirmation AVANT de choisir le fichier (comme pour donner le role SuperAdmin) ; un second code est demande a la fin */
  if (b.id === 'rex_b') { confirmerCode('Restauration exacte', 'Cette opération remplace TOUT le contenu de l’environnement ' + String(ENV.name || 'PROD').toUpperCase() + ' par une sauvegarde complète. Vous allez choisir le fichier, puis revoir les chiffres avant de valider.', function () { $('rex_f').click(); }); return; }
  if (b.id === 'bn') { Sauvegardes.creer('manuelle').then(function (fait) { dessinerSauvegardes(); toast(fait ? 'Sauvegarde créée' : 'Rien à sauvegarder'); }); return; }
  var n = b.getAttribute('data-r'); if (n === null) return;
  var s = Sauvegardes.liste()[Number(n)]; if (s) restaurerListe(listeDeSauvegarde(s), 'Sauvegarde du ' + dstr(s.t) + ' (' + s.items.length + ' références).');
}
function changeSauvegardes(ev) {
  if (ev.target.id === 'rex_f') { var fx = ev.target.files[0]; ev.target.value = ''; if (fx) restaurationExacte(fx); return; }
  if (ev.target.id !== 'bi') return;
  var f = ev.target.files[0]; ev.target.value = ''; if (f) remettreDepuisFichier(f);
}
/* « Tout effacer » (carte de l'Administration) */
function toutEffacer() {
  if (!Donnees.vivantes().length) { toast('Rien à effacer'); return; }
  confirmer('Effacer tous les articles, sur tous les téléphones synchronisés ? Une sauvegarde est créée avant et les articles vont dans la corbeille.', 'Tout effacer', function () {
    Pieces.toutEffacer().then(function (r) { toast(r.message); });
  });
}
/* « Supprimer toutes les pieces et tout le journal » (SuperAdmin) : sauvegarde JSON d'abord, double confirmation (message puis code), puis suppression sur le serveur */
function purgeServeur() {
  if (!peut('purge', Roles.liste())) { toast('Réservé aux SuperAdmin'); return; }
  var np = Donnees.brutes().length, nm = (Journal.contexte().lignes || []).length;
  confirmer('Supprimer DÉFINITIVEMENT sur le serveur tous les articles (' + fmt(np) + ', corbeille comprise) et tout le journal (' + fmt(nm) + " lignes), pour tous les appareils ? Un fichier de sauvegarde des articles va être téléchargé d'abord. Cette opération ne peut pas être annulée.", 'Continuer', function () {
    telechargerFichier(fichierSauvegarde(Donnees.vivantes(), Journal.contexte().stocks, Date.now()), 'application/json;charset=utf-8', 'sauvegarde-avant-suppression-' + jourFichier() + '.json');
    confirmerCode('Dernière confirmation', fmt(np) + ' article(s) + ' + fmt(nm) + " ligne(s) de journal seront supprimées dans l'environnement " + String(ENV.name || 'PROD').toUpperCase() + '.', function () {
      toast('Suppression en cours…');
      Donnees.purgerTout().then(function () { toast('Tous les articles et tout le journal ont été supprimés'); majListe(); majEntete(); majBlocs(); })
        .catch(function (e) { toast('Suppression impossible (' + ((e && e.message) || e) + ') : réservée aux SuperAdmin'); });
    });
  });
}
