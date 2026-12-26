/* Coquille de l'application : choisit l'ecran selon l'etat d'acces (etatAcces), tient la synchro periodique et la mise en veille */
var VERSION = '1.0.15';

/* accueil : scanner, blocs « A traiter » / valeur / taches (selon le role), liste des pieces, barre du bas */
function htmlAccueil(auth, roles) {
  var v = visibilite(roles), pref = preferenceScanner();
  var b = donneesBlocs(roles);
  return htmlPanneauScanner(pref.precis, pref.flash) + '<div id="ivbands">' + htmlBandeauxAccueil() + '</div>' + htmlBlocsAccueil(v, b.cartes, b.taches, b.alerte) + htmlListePanneau(Donnees.vivantes().length) +
    '<p class="hint" id="ver" style="text-align:center">Version ' + esc(VERSION) + (String(ENV.name || 'PROD').toUpperCase() !== 'PROD' ? ' (' + esc(String(ENV.name).toUpperCase()) + ')' : '') + '</p>' +
    htmlBarreBas(v);
}
/* boutons de la barre du bas */
function brancherNonCables() {
  if ($('rqBtn')) $('rqBtn').onclick = function () { ouvrirDemandes(''); };
  if ($('rpBtn')) $('rpBtn').onclick = function () { ouvrirRapports(''); };
  if ($('admBtn')) $('admBtn').onclick = ouvrirAdministration;
}
/* l'en-tete se redessine seul (synchro, hors ligne) sans toucher au reste de l'ecran */
function majEntete() {
  var h = document.querySelector('header'); if (!h) return;
  h.innerHTML = htmlEntete(VERSION, String(ENV.name || 'PROD').toUpperCase(), Roles.liste(), texteSynchro(Session.courante(), Donnees.etat(), !navigator.onLine));
  $('sync').onclick = ouvrirCompte;
}
/* fenetre « Mon compte » (clic sur le bouton de synchro), comme l'ancienne application */
function ouvrirCompte() {
  if (!Session.courante()) { afficherAppli(); return; }
  var d = $('sdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'sdlg'; document.body.appendChild(d);
    d.addEventListener('click', function (ev) {
      var id = ev.target.id;
      if (id === 'sx') d.close();
      else if (id === 'snow') {
        if (!navigator.onLine) { toast('Hors ligne : synchro impossible'); return; }
        toast('Synchronisation lancée');
        Donnees.synchroniser().then(function (ok) { majCompte(); toast(ok ? 'Synchronisé : ' + Donnees.vivantes().length + ' références, ' + Journal.contexte().lignes.length + ' lignes de journal' : 'Synchronisation en échec : réessaie plus tard'); });
        Roles.charger().then(afficherAppli);
      }
      else if (id === 'rlj') {
        Donnees.refusees().catch(function () { return 0; }).then(function (m) {
          confirmer('Vider la copie locale du journal de cet appareil et la recharger depuis le serveur ? Les lignes pas encore envoyées sont conservées.' + (m ? ' ' + m + ' ligne(s) refusée(s) par le serveur seront effacées de cet appareil.' : ''), 'Recharger', function () {
            toast('Copie locale du journal vidée : rechargement…');
            Donnees.rechargerJournal().then(function (ok) { majCompte(); toast(ok ? 'Journal rechargé depuis le serveur : ' + Journal.contexte().lignes.length + ' lignes' : 'Rechargement du journal en échec : réessaie plus tard'); })
              .catch(function () { toast('Rechargement impossible sur cet appareil'); });
          });
        });
      }
      else if (id === 'lo') { d.close(); seDeconnecterVolontairement(); }
    });
    d.innerHTML = htmlCompte();
  }
  majCompte(); d.showModal();
}
function majCompte() {
  var e = $('acc'); if (!e || !Session.courante()) return;
  e.textContent = texteCompte(Session.courante(), Roles.liste(), VERSION, Donnees.etat(), !navigator.onLine, Connexions.resumeCompte());
}
function afficherAppli() {
  var racine = $('app'), auth = Session.courante(), roles = Roles.liste(), etat = etatAcces(auth, roles);
  Camera.arreter(); /* l'ecran est redessine : la camera doit etre rearmee */
  /* copie locale d'une autre personne : l'avertissement passe AVANT tout chargement ou envoi */
  if (etat === 'ok' && !Proprietaire.verifie()) { Proprietaire.controler().then(afficherAppli); return; }
  if (etat === 'ok' && Proprietaire.conflit()) {
    racine.className = 'verrou'; racine.innerHTML = '<form id="lf" class="carte"></form>'; $('lf').innerHTML = htmlConflitCopie(Proprietaire.conflit());
    $('pa').onclick = function () { Proprietaire.annuler(); afficherAppli(); };
    $('pe').onclick = function () {
      var n = Proprietaire.conflit().n, go = function () { Proprietaire.effacer().then(afficherAppli, function () { toast('Effacement impossible : réessaie'); }); };
      if (n) confirmer(n + ' modification(s) non envoyée(s) seront perdues. Effacer la copie de cet appareil ?', 'Effacer', go); else go();
    };
    return;
  }
  racine.className = etat === 'ok' ? '' : 'verrou';
  if (etat === 'ok') {
    racine.innerHTML = '<header></header><main>' + htmlAccueil(auth, roles) + '</main>';
    majEntete(); brancherScanner(); brancherListe(); majListe(); brancherBlocs(); brancherBandeauxInventaire(); brancherNonCables();
    Donnees.synchroniser();
    Connexions.noter(); /* derniere connexion enregistree (au plus une fois par jour, jamais bloquant) */
    Prix.charger(Roles.liste()); Magasins.charger(); chargerSauvegardePartagee(); Inventaires.charger().then(essayerLien); essayerLien();
    Photos.chargerReglage().then(function (change) { if (change) majListe(); });
    return;
  }
  racine.innerHTML = '<form id="lf" class="carte"></form>';
  var f = $('lf');
  if (etat === 'deconnecte') { f.innerHTML = htmlConnexion(''); brancherConnexion(f, afficherAppli); return; }
  f.innerHTML = htmlBloque(etat, emailDuCompte(), Roles.motif());
  $('lo').onclick = seDeconnecterVolontairement;
  brancherBloque(etat, afficherAppli);
}
/* « Se deconnecter » : vide la copie locale de l'appareil (socle\deconnexion.js) ; si des modifications ne sont pas encore envoyees (meme apres une synchronisation), il faut confirmer pour les perdre */
function seDeconnecterVolontairement() {
  var fin = function () { Deconnexion.terminer().then(afficherAppli); };
  Deconnexion.preparer().then(function (c) {
    if (!c.n && !c.m) { fin(); return; }
    var parts = []; if (c.n) parts.push(c.n + ' non envoyée(s)'); if (c.m) parts.push(c.m + ' refusée(s) par le serveur');
    confirmer('Modifications : ' + parts.join(', ') + '. Si tu te déconnectes maintenant, elles seront perdues.', 'Se déconnecter et les perdre', fin);
  });
}
/* fenetre « En veille » : un toucher sur l'ecran reprend */
function brancherVeille() {
  var d = document.createElement('dialog'); d.id = 'vdlg'; d.style.textAlign = 'center'; d.innerHTML = htmlVeille(); document.body.appendChild(d);
  ['click', 'keydown', 'close'].forEach(function (e) { d.addEventListener(e, function () { Veille.reveiller(); }); });
  Veille.demarrer({
    cameraActive: Camera.actif,
    couperCamera: function () { arreterScanner(); toast('Caméra coupée (inactivité)'); },
    dormir: function () { if (!d.open) d.showModal(); },
    reveiller: function () { if (d.open) d.close(); Donnees.synchroniser(); }
  });
}
function demarrer() {
  if (!ENV || !ENV.url || !ENV.apiKey || /^A_RENSEIGNER/.test(ENV.apiKey) || ENVIRONNEMENTS.indexOf(String(ENV.name).toLowerCase()) < 0) { document.body.innerHTML = '<p style="padding:24px">Configuration manquante (config.js) : l\'application ne peut pas démarrer.</p>'; return; }
  document.title = ENV.title || 'Scanpocket';
  if (String(ENV.name || 'PROD').toUpperCase() !== 'PROD') {
    var b = document.createElement('div'); b.id = 'envbar'; b.className = 'env-' + String(ENV.name).toLowerCase(); b.textContent = 'ENVIRONNEMENT DE ' + String(ENV.name).toUpperCase() + ' — les données ne sont pas réelles';
    document.body.insertBefore(b, document.body.firstChild);
  }
  /* DEV : toute erreur JavaScript s'affiche dans une barre rouge, pour ne pas la chercher dans la console */
  window.addEventListener('error', function (e) {
    var bar = $('errbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'errbar'; document.body.insertBefore(bar, document.body.firstChild); }
    bar.textContent = 'Erreur : ' + e.message + (e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '');
  });
  Donnees.surChangement(function () { majEntete(); majListe(); majBlocs(); essayerLien(); });
  Journal.surChangement(function () { majListe(); majBlocs();redessinerPiece(); redessinerFenetresDemande(); redessinerHistorique(); redessinerRapports(); redessinerJournal(); majBandeauxInventaire(); });
  Inventaires.surChangement(majBandeauxInventaire);
  Prix.surChangement(function () { redessinerPiece(); redessinerRapports(); });
  window.addEventListener('online', function () { majEntete(); Donnees.synchroniser(); });
  window.addEventListener('offline', majEntete);
  brancherChampsDate();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) Donnees.synchroniser(); });
  /* synchro automatique toutes les INTERVALLE_SYNCHRO secondes, sauf ecran cache ou en veille */
  setInterval(function () {
    if (document.hidden || Veille.endormi()) return;
    Donnees.synchroniser(); Inventaires.charger();
    if (Session.courante() && !Roles.liste()) Roles.charger().then(afficherAppli);
  }, INTERVALLE_SYNCHRO * 1000);
  brancherVeille(); brancherMiseAJour();
  /* mode hors ligne et installation : le service worker est servi avec la page (pas en ouverture de fichier local) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () { /* l'application fonctionne sans */ });
  Promise.all([Donnees.charger(), Journal.charger()]).then(function () {
    afficherAppli();
    if (Session.courante()) Roles.charger().then(function () { afficherAppli(); });
    Sauvegardes.auto(); /* une copie de l'inventaire par jour, gardee sur l'appareil */
  });
}
demarrer();
