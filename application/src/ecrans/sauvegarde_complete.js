/* Ecran « Sauvegardes » : « Sauvegarde complete » (fichier version 4 de l'environnement, voir socle\sauvegarde_complete.js) et « Remettre depuis un fichier » (ancien fichier simple, fichier complet .json ou .json.zip).
   Reserves au droit « danger » (Admin). */
function derniereSauvegardeJson() { return Number(ld(KSAUVJSON, 0)) || 0; }
/* la date de la derniere sauvegarde complete faite PAR N'IMPORTE QUEL Admin est gardee sur le serveur (meta/derniereSauvegarde : date + auteur, aucune donnee) ;
   quand le serveur a repondu, c'est elle qui fait foi : AUCUN noeud = jamais de sauvegarde enregistree = delai depasse (0). Tant que le serveur n'a pas repondu (hors ligne, regles v264 pas encore collees, lecture refusee),
   on se rabat sur la date de cet appareil (sauvPartagee = null). */
var sauvPartagee = null;
function derniereSauvegardeEffective() { return sauvPartagee === null ? derniereSauvegardeJson() : sauvPartagee; }
/* pastille rouge sur la carte « Sauvegardes » du Centre d'administration quand la sauvegarde complete est en retard */
function marquerCarteSauvegardes() {
  var c = $('adm_sauvegardes');
  if (!c || !peut('danger', Roles.liste()) || !sauvegardeATraiter(derniereSauvegardeEffective(), Date.now())) return;
  c.insertAdjacentHTML('beforeend', '<i class="pastille" title="Sauvegarde complète à faire"></i>');
}
function chargerSauvegardePartagee() {
  if (!Session.courante() || !peut('danger', Roles.liste()) || !navigator.onLine) return Promise.resolve();
  return Donnees.lireRequete('meta/derniereSauvegarde', '').then(function (v) {
    sauvPartagee = (v && typeof v.t === 'number') ? v.t : 0;
    majBlocs(); if ($('bdlg') && $('bdlg').open) dessinerSauvegardes();
  }).catch(function () { /* on garde la date de cet appareil */ });
}
/* lit sur le SERVEUR tout l'espace de donnees (sans les personnes ; les photos seulement si avecPhotos) ; les ecritures de l'appareil en attente sont envoyees d'abord */
function lireEspaceComplet(avecPhotos) {
  return Donnees.synchroniser().catch(function () { /* hors ligne : la lecture echouera plus bas */ }).then(function () {
    var chemins = ['items', 'mouvements', 'magasins', 'inventaires', 'reglages', 'ext'].concat(avecPhotos ? ['images'] : []);
    return Promise.all(chemins.map(function (c) { return Donnees.lireChemin(c); }).concat([Donnees.lireChemin('prix')]));
  }).then(function (r) { var n = r.length - 1; return { items: r[0], mouvements: r[1], magasins: r[2], inventaires: r[3], reglages: r[4], ext: r[5], images: avecPhotos ? (r[6] || {}) : undefined, prix: r[n] }; });
}
/* « Sauvegarde complete » : la fenetre « Enregistrer sous » est ouverte AVANT la lecture (le navigateur l'exige juste apres le clic) quand elle existe ; sinon telechargement */
function sauvegardeJson() {
  if (!peut('danger', Roles.liste())) { toast('Réservé aux administrateurs'); return; }
  if (!navigator.onLine) { toast('Sauvegarde complète impossible hors ligne'); return; }
  var avecPhotos = !!($('svj_photos') && $('svj_photos').checked); /* case « inclure les photos » (relevee au clic) */
  var quand = Date.now(), nom = nomSauvegardeComplete(ENV.name, quand, 'json.zip'), nomJson = nomSauvegardeComplete(ENV.name, quand, 'json');
  var choix = window.showSaveFilePicker
    ? window.showSaveFilePicker({ suggestedName: nom, types: [{ description: 'Sauvegarde Scanpocket (zip)', accept: { 'application/zip': ['.zip'] } }] }).catch(function (e) { if (e && e.name === 'AbortError') throw e; return null; })
    : Promise.resolve(null);
  choix.then(function (poignee) {
    toast('Sauvegarde en cours…');
    return lireEspaceComplet(avecPhotos).then(function (d) {
      var texte = JSON.stringify(fabriquerSauvegardeComplete(d, { env: ENV.name, versionApp: VERSION, par: auteurCourant(), maintenant: Date.now() }), null, 1);
      var v = lireSauvegardeComplete(texte); if (!v.ok) throw new Error(v.erreur); /* controle de coherence avant de dire « terminee » */
      return zipCompresse([{ name: nomJson, text: texte }]).then(function (octets) { return ecrireSauvegardeJson(poignee, octets, nom, v.sauv.comptes); });
    });
  }).catch(function (e) { if (e && e.name === 'AbortError') { toast('Sauvegarde annulée'); return; } popup('Sauvegarde complète impossible', String((e && e.message) || e)); });
}
/* ecrit l'archive (fenetre « Enregistrer sous » si elle a ete ouverte, sinon telechargement) puis annonce la fin */
function ecrireSauvegardeJson(poignee, octets, nom, c) {
  var fin = function () {
    var maintenant = Date.now(); sv(KSAUVJSON, maintenant);
    Promise.resolve(Donnees.ecrire('PUT', { t: maintenant, by: auteurCourant() }, 'meta/derniereSauvegarde')).then(function () { sauvPartagee = maintenant; }, function () { sauvPartagee = null; /* repere partage non ecrit : la date de cet appareil fait foi */ })
      .then(function () { majBlocs(); if ($('bdlg') && $('bdlg').open) dessinerSauvegardes(); });
    majBlocs(); if ($('bdlg') && $('bdlg').open) dessinerSauvegardes();
    popup('Sauvegarde complète terminée', nom + '\n\n' + fmt(c.items) + ' article(s), ' + fmt(c.mouvements) + ' mouvement(s), ' + fmt(c.magasins) + ' magasin(s), ' + fmt(c.prix) + " prix.\nContrôle de cohérence : OK.\n\nCe fichier contient des codes de personnes (auteurs des mouvements), pas d'adresse e-mail : rangez-le tout de même dans un endroit protégé.");
  };
  if (poignee) return poignee.createWritable().then(function (w) { return w.write(octets).then(function () { return w.close(); }); }).then(fin);
  telechargerFichier(octets, 'application/zip', nom); fin();
}
/* « Remettre depuis un fichier » : lit le fichier (.zip ou .json), reconnait l'ancien fichier simple (liste de pieces et de stocks) ou le fichier complet (version 4), puis confirmations avant d'ecrire */
function remettreDepuisFichier(fichier) {
  if (!peut('danger', Roles.liste())) { toast('Réservé aux administrateurs'); return; }
  var rd = new FileReader();
  rd.onload = function () {
    texteDeLaSauvegarde(rd.result).then(function (texte) {
      var simple = lireSauvegarde(texte); /* ancien fichier : liste de pieces et de stocks */
      if (simple) { restaurerListe(simple, simple.length + ' références dans ce fichier.'); return; }
      try { JSON.parse(texte); } catch (e) { toast('Fichier de sauvegarde invalide'); return; }
      traiterRestaurationJson(texte);
    }, function (e) { popup('Remettre depuis un fichier', 'Fichier illisible : ' + String((e && e.message) || e)); });
  };
  rd.readAsArrayBuffer(fichier);
}
/* le fichier choisi est une archive .zip (la sauvegarde habituelle) ou un fichier .json : renvoie le texte JSON */
function texteDeLaSauvegarde(tampon) {
  var o = new Uint8Array(tampon);
  if (o.length > 4 && o[0] === 0x50 && o[1] === 0x4b) {
    var z = zipEntrees(tampon), noms = Object.keys(z.e).filter(function (k) { return /\.json$/i.test(k); });
    if (!noms.length) return Promise.reject(new Error("aucun fichier .json dans l'archive"));
    return zipLireTexte(z, noms[0]);
  }
  return Promise.resolve(new TextDecoder('utf-8').decode(o));
}
function traiterRestaurationJson(texte) {
  {
    var l = lireSauvegardeComplete(texte); if (!l.ok) { popup('Remettre depuis un fichier', l.erreur); return; }
    if (!sauvegardeDeCetEnv(l.sauv, ENV.name)) { popup('Remettre depuis un fichier', 'Ce fichier vient d\'un autre environnement (' + l.sauv.environnement + ') : il ne peut pas être restauré ici (' + String(ENV.name || 'PROD').toUpperCase() + ').'); return; }
    confirmer(resumeSauvegardeComplete(l.sauv) + "\n\nRemettre les articles et leurs stocks comme dans ce fichier ?\n• Les articles du fichier sont remis (lignes de stock, classement, fournisseur…) ; ceux qui n'y sont pas vont dans la corbeille.\n• Le stock de chaque ligne est ramené à celui du fichier par des mouvements « Restauration JSON » (l'historique n'est pas effacé : il reste complet).\n• Les prix et les magasins du fichier sont remis" + (l.sauv.images ? ", ainsi que ses " + fmt(l.sauv.comptes.images) + " photo(s)" : "") + ".\n• Ne sont PAS restaurés : les demandes, l'historique du journal, " + (l.sauv.images ? "" : "les photos, ") + "les sessions d'inventaire et les personnes.\n\nUne copie de sécurité est faite avant.", 'Remettre', function () {
      confirmerCode('Dernière confirmation', 'Remettre ' + fmt(l.sauv.comptes.items) + ' article(s) dans ' + String(ENV.name || 'PROD').toUpperCase() + '.', function () { appliquerRestaurationJson(l.sauv); });
    });
  }
}
function appliquerRestaurationJson(sauv) {
  toast('Restauration en cours…');
  var plan, suite = function (liste, f) { return liste.reduce(function (pr, x) { return pr.then(function () { return f(x); }); }, Promise.resolve()); };
  Sauvegardes.creer('avant restauration JSON').then(function () {
    plan = planRestaurationComplete(sauv, Donnees.brutes(), Journal.contexte().parLigne, Magasins.liste(), auteurCourant(), Date.now(), Journal.contexte().demandes);
    return Donnees.ecrirePieces(plan.fiches);
  }).then(function () { return plan.mouvements.length ? Journal.ajouterPlusieurs(plan.mouvements) : 0; })
    .then(function () { return suite(plan.magasins, function (n) { return Magasins.ajouter(n); }); })
    .then(function () {
      var codes = Object.keys(plan.prix), lots = []; for (var i = 0; i < codes.length; i += 200) lots.push(codes.slice(i, i + 200));
      return suite(lots, function (lot) { var o = {}; lot.forEach(function (k) { o[k] = plan.prix[k]; }); return Donnees.ecrire('PATCH', o, 'prix'); });
    }).then(function () { return Prix.charger(Roles.liste()); })
    .then(function () { /* photos du fichier (si la sauvegarde en contenait), par petits lots */
      var codes = Object.keys(plan.images), lots = []; for (var i = 0; i < codes.length; i += 30) lots.push(codes.slice(i, i + 30));
      return suite(lots, function (lot) { var o = {}; lot.forEach(function (k) { o[k] = plan.images[k]; }); return Donnees.ecrire('PATCH', o, 'images'); }).then(function () { if (codes.length) Photos.oublier(); });
    })
    .then(function () {
      popup('Articles et stocks remis', fmt(plan.nbRestaurees) + ' article(s) remis, ' + fmt(plan.nbRetirees) + ' envoyé(s) à la corbeille, ' + fmt(plan.nbCorrections) + ' correction(s) de stock, ' + (plan.nbDemandesCloturees ? fmt(plan.nbDemandesCloturees) + ' demande(s) clôturée(s), ' : '') + fmt(plan.magasins.length) + ' magasin(s) recréé(s), ' + fmt(Object.keys(plan.prix).length) + ' prix remis' + (Object.keys(plan.images).length ? ', ' + fmt(Object.keys(plan.images).length) + ' photo(s) remise(s)' : '') + '.');
      if ($('bdlg') && $('bdlg').open) dessinerSauvegardes(); majListe(); majEntete(); majBlocs();
    }).catch(function (e) { popup('Remise interrompue', String((e && e.message) || e) + '\n\nUne copie de sécurité a été faite avant (liste des copies de l\'écran Sauvegardes).'); });
}
/* ----- Restauration exacte (SuperAdmin) : par le service du serveur (script Google, action « restore ») ----- */
/* octets -> texte base64 (par morceaux : les gros fichiers depasseraient la pile) */
function enBase64(octets) {
  var s = '', n = 0x8000;
  for (var i = 0; i < octets.length; i += n) s += String.fromCharCode.apply(null, octets.subarray(i, i + n));
  return btoa(s);
}
/* texte de la confirmation : ce qui va etre remplace, base actuelle -> fichier */
function texteRestaurationExacte(r) {
  var a = r.actuel || {}, f = (r.fichier && r.fichier.comptes) || {}, ligne = function (nom, k) { return '• ' + nom + ' : ' + fmt(a[k] || 0) + ' → ' + fmt(f[k] || 0); };
  return 'Remplacer TOUT par la sauvegarde du ' + dstr(Date.parse(r.fichier.exporte)) + ' (' + r.fichier.environnement + ') ?\n\nBase actuelle → fichier :\n' +
    ligne('articles', 'items') + '\n' + ligne('mouvements', 'mouvements') + '\n' + ligne('magasins', 'magasins') + '\n' + ligne('sessions d\'inventaire', 'inventaires') + '\n' + ligne('prix', 'prix') +
    (r.fichier.avecPhotos ? '\n' + ligne('photos', 'images') : '\n• photos : conservées telles quelles (le fichier n\'en contient pas)') +
    '\n\nTout ce qui a été fait depuis cette sauvegarde sera effacé, journal compris. Les personnes ne sont pas touchées.\n\nUne copie complète de l\'état actuel va d\'abord être téléchargée.';
}
/* texte du resultat de « restore » (fonction pure) : { titre, texte }. Reponses du service (Plan\CONTRAT_APPLI_CODEGS.md) :
   reussite { ok:true, ecrit:[noeuds remplaces], fichier:{ comptes, exporte }, mail:{ envoyes, erreur } } ;
   interrompue { ok:false, partielle:true, ecrit:[...], nonEcrit:[...], error } = base dans un ETAT MELANGE (aucun repere pose : les appareils n'ont rien vide) ; autre refus { ok:false, error } */
function resultatRestaurationExacte(x, copie) {
  var liste = function (l) { return (l && l.length) ? l.join(', ') : 'aucun'; }, filet = copie ? '\n\nLa copie de l\'état actuel est dans vos téléchargements (' + copie + ').' : '';
  if (x && x.ok) {
    var c = (x.fichier && x.fichier.comptes) || {}, quand = x.fichier && x.fichier.exporte ? dstr(Date.parse(x.fichier.exporte)) : '?';
    return { titre: 'Restauration exacte terminée', texte: fmt(c.items || 0) + ' article(s) et ' + fmt(c.mouvements || 0) + ' mouvement(s) remis, comme dans la sauvegarde du ' + quand + '.\nRemplacés : ' + liste(x.ecrit) + '.\nLes téléphones vident automatiquement leur copie à leur prochaine synchronisation.' +
      (x.mail ? '\n' + (x.mail.erreur ? 'E-mail de trace : non envoyé (' + x.mail.erreur + ').' : 'E-mail de trace envoyé à ' + fmt(x.mail.envoyes || 0) + ' personne(s).') : '') };
  }
  if (x && x.partielle) {
    return { titre: 'Restauration exacte INTERROMPUE — état mélangé', texte: (x.error || 'le service a été interrompu') + '\n\nDéjà remplacés : ' + liste(x.ecrit) + '\nNON remplacés : ' + liste(x.nonEcrit) +
      '\n\nLa base est dans un ÉTAT MÉLANGÉ et les appareils n\'ont pas été prévenus. Refais la restauration avec le MÊME fichier avant d\'utiliser l\'application.' + filet };
  }
  return { titre: 'Restauration exacte interrompue', texte: ((x && x.error) || 'erreur du service') + filet };
}
/* copie complete de l'etat ACTUEL, telechargee avant de remplacer (filet de securite) */
function sauvegardeAvantRestauration() {
  return lireEspaceComplet(false).then(function (d) {
    var texte = JSON.stringify(fabriquerSauvegardeComplete(d, { env: ENV.name, versionApp: VERSION, par: auteurCourant(), maintenant: Date.now() }), null, 1), quand = Date.now();
    var nom = nomSauvegardeComplete(ENV.name, quand, 'json.zip').replace('.json.zip', '_AVANT-RESTAURATION.json.zip'), nomJson = nomSauvegardeComplete(ENV.name, quand, 'json');
    return zipCompresse([{ name: nomJson, text: texte }]).then(function (octets) { telechargerFichier(octets, 'application/zip', nom); return nom; });
  });
}
function restaurationExacte(fichier) {
  if (!peut('purge', Roles.liste())) { toast('Réservé aux SuperAdmin'); return; }
  if (!Emails.urlService()) { popup('Restauration exacte', "Le service d'envoi (script Google) n'est pas configuré : la restauration exacte passe par lui."); return; }
  var envLocal = String(ENV.name || 'PROD').toUpperCase(), prefixe = (String(fichier.name).match(/^([A-Za-z]+)_jsonfull_/) || [])[1];
  if (!prefixe || prefixe.toUpperCase() !== envLocal) { /* le nom d'une sauvegarde complete commence par son environnement : sinon on s'arrete avant de lire le fichier */
    popup('Restauration exacte', 'Le nom du fichier « ' + fichier.name + ' » ne commence pas par ' + envLocal + '_jsonfull_ : ce n’est pas une sauvegarde complète de cet environnement (' + envLocal + '). Rien n’a été changé.'); return;
  }
  var rd = new FileReader();
  rd.onload = function () {
    texteDeLaSauvegarde(rd.result).then(function (texte) {
      var l = lireSauvegardeComplete(texte); if (!l.ok) { popup('Restauration exacte', l.erreur); return; }
      if (String(l.sauv.environnement).toUpperCase() !== envLocal) { popup('Restauration exacte', 'Le nom du fichier annonce ' + envLocal + ' mais son contenu vient de ' + l.sauv.environnement + '. Rien n’a été changé.'); return; }
      if (!sauvegardeDeCetEnv(l.sauv, ENV.name)) { popup('Restauration exacte', 'Ce fichier vient d\'un autre environnement (' + l.sauv.environnement + ') : il ne peut pas être restauré ici (' + String(ENV.name || 'PROD').toUpperCase() + ').'); return; }
      return zipCompresse([{ name: 'sauvegarde.json', text: texte }]).then(function (octets) {
        var zip = enBase64(octets);
        attenteAfficher('Vérification par le service…');
        return Emails.appeler({ action: 'restore', simuler: true, zip: zip }).then(function (r) {
          if (!r.ok) { popup('Restauration exacte refusée', r.error || 'refusée par le service'); return; }
          attenteMasquer();
          confirmer(texteRestaurationExacte(r), 'Continuer', function () {
            attenteAfficher('Copie de sécurité en cours…');
            sauvegardeAvantRestauration().then(function (copie) {
              attenteMasquer();
              confirmerCode('Dernière confirmation', 'Restauration EXACTE de ' + String(ENV.name || 'PROD').toUpperCase() + '. Une copie de l\'état actuel a été téléchargée : ' + copie, function () {
                attenteAfficher('Restauration exacte en cours… ne fermez pas la page');
                Emails.appeler({ action: 'restore', zip: zip, nom: fichier.name }).then(function (x) {
                  var res = resultatRestaurationExacte(x, copie);
                  popup(res.titre, res.texte);
                  if (x.ok) Donnees.synchroniser(); /* cet appareil lit tout de suite le repere et recharge (jamais apres une restauration interrompue : le service n'a pas pose le repere) */
                }).catch(function (e) { popup('Restauration exacte impossible', String((e && e.message) || e)); });
              });
            }, function (e) { popup('Restauration exacte annulée', 'La copie de sécurité n\'a pas pu être faite (' + String((e && e.message) || e) + ') : rien n\'a été changé.'); });
          }, { bouton: 'danger' });
        });
      });
    }, function (e) { popup('Restauration exacte', 'Fichier illisible : ' + String((e && e.message) || e)); }).catch(function (e) { popup('Restauration exacte impossible', String((e && e.message) || e)); });
  };
  attenteAfficher('Lecture du fichier…'); rd.readAsArrayBuffer(fichier);
}
