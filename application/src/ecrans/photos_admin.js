/* Ecran « Photos » (Administration) : reglage, export / import en masse (ZIP, fichiers, dossier), comptage, suppression, photos orphelines.
   Calculs : photos_masse.js ; envois : Photos (photos.js). Une operation en masse s'affiche dans la vue « travail » avec sa barre de progression. */
var phaEtat = null;
function ouvrirPhotosAdmin() {
  var d = fenetreAction('phadlg', 'pah', 'pac', 'paf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicPhotosAdmin); d.addEventListener('change', changePhotosAdmin); }
  phaEtat = { vue: 'menu', info: '', travail: null, occupe: false, arret: false, plan: null, go: null };
  arreterScanner();
  dessinerPhotosAdmin();
  if (!d.open) d.showModal();
  Photos.chargerReglage().then(function (change) { if (change) dessinerPhotosAdmin(); });
}
function dessinerPhotosAdmin() {
  var e = phaEtat; if (!e || !$('phadlg')) return;
  var roles = Roles.liste();
  if (e.vue === 'menu') {
    $('pah').innerHTML = htmlPhotosEntete('Photos');
    $('pac').innerHTML = htmlPhotosMenu({ actif: Photos.actif(), admin: peut('admin', roles), droitPhoto: peut('photo', roles), info: e.info });
    $('paf').innerHTML = htmlPhotosPied('menu');
    return;
  }
  var t = e.travail;
  $('pah').innerHTML = htmlPhotosEntete(t.titre);
  $('pac').innerHTML = htmlPhotosTravail(t);
  $('paf').innerHTML = htmlPhotosPied('travail', { occupe: e.occupe, go: t.go });
}
/* ouvre la vue « travail » : go = libelle du bouton de lancement (la fonction est e.go) */
function travailPhotos(titre, html, go, fn) {
  var e = phaEtat; e.vue = 'travail'; e.occupe = false; e.arret = false; e.go = fn || null;
  e.travail = { titre: titre, html: html, go: go || '', max: 1, val: 0, statut: '', avecBarre: false };
  dessinerPhotosAdmin();
}
function progressionPhotos(val, max) {
  var e = phaEtat; if (!e || !e.travail) return;
  if (max !== undefined) e.travail.max = max;
  e.travail.val = val; e.travail.avecBarre = true; e.travail.statut = val + ' / ' + e.travail.max;
  if ($('phbp')) { $('phbp').max = e.travail.max; $('phbp').value = val; $('phbp').style.display = ''; $('phbs').textContent = e.travail.statut; }
}
function resultatPhotos(html) {
  var e = phaEtat; e.occupe = false; e.travail.html = html; e.travail.go = ''; e.travail.avecBarre = false; e.travail.statut = ''; e.go = null; dessinerPhotosAdmin();
}
function clicPhotosAdmin(ev) {
  var e = phaEtat, b = ev.target.closest('button'); if (!e || !b) return;
  if (b.id === 'phx') { $('phadlg').close(); return; }
  if (b.id === 'phbx') { if (e.occupe) { e.arret = true; $('phbs').textContent = 'Arrêt en cours…'; } else { e.vue = 'menu'; dessinerPhotosAdmin(); } return; }
  if (b.id === 'phbgo') { if (e.go) e.go(); return; }
  if (b.id === 'phUnk') { telechargerFichier('nom du fichier\r\n' + e.plan.inconnues.join('\r\n'), 'text/csv;charset=utf-8', 'photos-inconnues-' + jourFichier() + '.csv'); return; }
  if (e.occupe) return;
  if (b.id === 'phCount') { compterPhotos(); return; }
  if (b.id === 'phAll') { confirmer('Supprimer TOUTES les photos des articles ? Les fiches ne sont pas touchées.', 'Supprimer tout', supprimerToutesPhotos); return; }
  if (b.id === 'phOrph') { orphelinesPhotos(); return; }
  if (b.id === 'phExp') { exportPhotos(); return; }
  if (b.id === 'phImp') { $('phIf').value = ''; $('phIf').click(); return; }
  if (b.id === 'phImpD') { $('phId').value = ''; $('phId').click(); }
}
function changePhotosAdmin(ev) {
  var t = ev.target;
  if (t.id === 'phOn') { Photos.activer(t.checked).then(function (r) { toast(r.message); if (!r.ok) t.checked = Photos.actif(); dessinerPhotosAdmin(); majListe(); }); return; }
  if (t.id === 'phIf' || t.id === 'phId') importPhotos([].slice.call(t.files || []));
}
function erreurLecturePhotos(titre) { travailPhotos(titre, '<p>Lecture impossible (réseau ou droits).</p>'); }
function compterPhotos() {
  var e = phaEtat;
  Photos.cles().then(function (cles) {
    var orph = photosOrphelines(cles, Donnees.brutes(), false).length, avecCorb = photosOrphelines(cles, Donnees.brutes(), true).length;
    e.info = estimationPhotos(cles.length) + (cles.length ? ' Orphelines : ' + orph + ' sans article, ' + (avecCorb - orph) + ' d\'articles dans la Corbeille.' : '');
    dessinerPhotosAdmin();
  }).catch(function () { e.info = 'Comptage impossible (réseau ou droits).'; dessinerPhotosAdmin(); });
}
/* « Supprimer toutes les photos » : liste les cles, puis supprime par lots de 100 (comme les photos orphelines), avec progression et bouton d'arret ; jamais de DELETE sur le noeud images entier */
function supprimerToutesPhotos() {
  var titre = 'Supprimer toutes les photos', e = phaEtat;
  travailPhotos(titre, '<p>Lecture de la liste des photos…</p>');
  Photos.cles().then(function (cles) {
    if (!cles.length) { resultatPhotos('<p>Aucune photo à supprimer.</p>'); return; }
    e.occupe = true; e.arret = false; e.travail.go = ''; progressionPhotos(0, cles.length); dessinerPhotosAdmin(); progressionPhotos(0, cles.length);
    return Photos.supprimerCles(cles, function (n) { progressionPhotos(n); }, function () { return e.arret; }).then(function (r) {
      majListe(); resultatPhotos('<p><b>' + r.faites + '</b> photo(s) supprimée(s)' + (r.echecs ? ', <b>' + r.echecs + '</b> en échec (droits Admin ou SuperUser requis)' : '') + '.</p>');
    });
  }).catch(function () { erreurLecturePhotos(titre); });
}
/* --- photos orphelines --- */
function orphelinesPhotos() {
  var titre = 'Nettoyer les photos orphelines';
  travailPhotos(titre, '<p>Analyse…</p>');
  Photos.cles().then(function (cles) {
    var pieces = Donnees.brutes();
    if (!pieces.length) { travailPhotos(titre, '<p>La liste des articles n\'est pas chargée sur cet appareil : synchronise d\'abord, puis recommence.</p>'); return; }
    var o0 = photosOrphelines(cles, pieces, false), o1 = photosOrphelines(cles, pieces, true);
    if (!o1.length) { travailPhotos(titre, '<p>Aucune photo orpheline : toutes les photos (' + cles.length + ') appartiennent à un article.</p>'); return; }
    travailPhotos(titre, htmlOrphelines(o0.length, o1.length - o0.length), 'Supprimer', function () {
      var liste = ($('phOrTr') && $('phOrTr').checked) ? o1 : o0, e = phaEtat;
      if (!liste.length) { resultatPhotos('<p>Rien à supprimer.</p>'); return; }
      e.occupe = true; e.arret = false; e.travail.go = ''; progressionPhotos(0, liste.length); dessinerPhotosAdmin(); progressionPhotos(0, liste.length);
      Photos.supprimerCles(liste, function (n) { progressionPhotos(n); }, function () { return e.arret; }).then(function (r) {
        majListe(); resultatPhotos('<p><b>' + r.faites + '</b> photo(s) orpheline(s) supprimée(s)' + (r.echecs ? ', <b>' + r.echecs + '</b> en échec (droits Admin requis)' : '') + '.</p>');
      });
    });
  }).catch(function () { erreurLecturePhotos(titre); });
}
/* --- export : des archives ZIP de 500 photos au plus, avec un fichier index.csv --- */
function exportPhotos() {
  var titre = 'Exporter les photos';
  travailPhotos(titre, '<p>Lecture de la liste des photos…</p>');
  Photos.cles().then(function (cles) {
    if (!cles.length) { travailPhotos(titre, '<p>Aucune photo à exporter.</p>'); return; }
    travailPhotos(titre, '<p><b>' + cles.length + '</b> photo(s) vont être exportées dans des fichiers ZIP de ' + PAQUET_ZIP + ' photos au plus, avec un fichier index.csv (code, nom, référence, fichier). Si le navigateur demande d\'autoriser plusieurs téléchargements, accepte.</p>', 'Lancer l\'export', function () { lancerExportPhotos(cles); });
  }).catch(function () { erreurLecturePhotos(titre); });
}
function lancerExportPhotos(cles) {
  var e = phaEtat, n = cles.length, i = 0, partie = 0, fichiers = [], ENTETE = ['code', 'nom', 'reference', 'fichier'], lignes = [ENTETE], total = 0, echecs = 0;
  e.occupe = true; e.arret = false; e.travail.go = ''; progressionPhotos(0, n); dessinerPhotosAdmin(); progressionPhotos(0, n);
  var vider = function () {
    if (!fichiers.length) return;
    partie++;
    var f = fichiers.slice(); f.push({ name: 'index.csv', text: '﻿' + lignes.map(function (r) { return r.map(guillemetsCsv).join(';'); }).join('\r\n') });
    telechargerFichier(zipStore(f), 'application/zip', 'photos-' + jourFichier() + '-' + (partie < 10 ? '0' : '') + partie + '.zip');
    fichiers = []; lignes = [ENTETE];
  };
  var etape = function () {
    if (e.arret || i >= n) return Promise.resolve();
    var ks = cles.slice(i, i + 6); i += ks.length;
    return Promise.all(ks.map(function (k) {
      return Photos.lire(k).then(function (o) {
        if (!o || !o.d) return;
        var p = octetsDePhoto(o.d), code = decodeURIComponent(k), it = Donnees.trouver(code), nom = nomSur(code) + '.' + p.ext;
        fichiers.push({ name: nom, bytes: p.octets }); lignes.push([code, it ? it.name : '', it && it.ref ? it.ref : '', nom]); total++;
      }).catch(function () { echecs++; });
    })).then(function () { if (fichiers.length >= PAQUET_ZIP) vider(); progressionPhotos(Math.min(i, n)); return etape(); });
  };
  etape().then(function () {
    vider();
    resultatPhotos('<p>' + (e.arret ? 'Export arrêté. ' : 'Export terminé. ') + '<b>' + total + '</b> photo(s) dans <b>' + partie + '</b> fichier(s) ZIP.' + (echecs ? ' ' + echecs + ' photo(s) illisible(s).' : '') + '</p>');
  }).catch(function () { resultatPhotos('<p>Export interrompu (réseau ou droits).</p>'); });
}
/* --- import : images seules, archives ZIP ou dossier ; le nom du fichier designe la piece --- */
function collecterImages(fichiers) {
  var sortie = [], ignorees = 0;
  return fichiers.reduce(function (pr, f) {
    return pr.then(function () {
      var nom = f.name || '';
      if (extensionDe(nom) === 'zip') {
        return f.arrayBuffer().then(function (buf) {
          var z = zipEntrees(buf), noms = Object.keys(z.e).filter(function (k) { return k.slice(-1) !== '/' && EXT_IMAGE[extensionDe(k)]; });
          return noms.reduce(function (p2, k) { return p2.then(function () { return zipLireOctets(z, k).then(function (b) { var x = extensionDe(k); sortie.push({ name: baseDe(k), blob: new Blob([b], { type: 'image/' + (x === 'jpg' ? 'jpeg' : x) }) }); }); }); }, Promise.resolve());
        }).catch(function () { ignorees++; });
      }
      if (EXT_IMAGE[extensionDe(nom)] || (f.type || '').indexOf('image/') === 0) sortie.push({ name: baseDe(nom), blob: f }); else ignorees++;
    });
  }, Promise.resolve()).then(function () { return { liste: sortie, ignorees: ignorees }; });
}
function importPhotos(fichiers) {
  var e = phaEtat, titre = 'Importer des photos'; if (!fichiers.length || e.occupe) return;
  travailPhotos(titre, '<p>Lecture des fichiers…</p>');
  Promise.all([collecterImages(fichiers), Photos.cles().catch(function () { return null; })]).then(function (a) {
    if (a[1] === null) { travailPhotos(titre, '<p>Lecture de la liste des photos impossible (réseau ou droits).</p>'); return; }
    var existantes = {}; a[1].forEach(function (k) { existantes[k] = 1; });
    var r = e.plan = classerImages(a[0].liste, indexPhotos(Donnees.vivantes()), existantes);
    travailPhotos(titre, htmlImportPhotos(r, a[0].liste.length, a[0].ignorees), r.toutes.length ? 'Lancer l\'import' : '', lancerImportPhotos);
  }).catch(function () { travailPhotos(titre, '<p>Lecture impossible.</p>'); });
}
function lancerImportPhotos() {
  var e = phaEtat, mode = (document.querySelector('input[name=phmode]:checked') || {}).value || 'new', aFaire = (mode === 'all' ? e.plan.toutes : e.plan.nouvelles).slice(), n = aFaire.length, i = 0, ok = 0, echecs = [];
  var moi = auteurCourant();
  if (!n) { resultatPhotos('<p>Rien à importer.</p>'); return; }
  e.occupe = true; e.arret = false; e.travail.go = ''; progressionPhotos(0, n); dessinerPhotosAdmin(); progressionPhotos(0, n);
  var veille = null; try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { veille = l; }).catch(function () { /* facultatif */ }); } catch (x) { /* facultatif */ }
  var etape = function () {
    if (e.arret || i >= n) return Promise.resolve();
    var lot = aFaire.slice(i, i + 10); i += lot.length; var up = {};
    return lot.reduce(function (pr, x) {
      return pr.then(function () { return reduireImage(x.blob).then(function (o) { up[cleCode(x.code)] = { d: o.d, m: o.m, t: Date.now(), by: moi }; }).catch(function () { echecs.push(x.name); }); });
    }, Promise.resolve()).then(function () {
      var nb = Object.keys(up).length; if (!nb) return;
      return Photos.ecrireLot(up, 2).then(function () { ok += nb; }).catch(function () { lot.forEach(function (x) { if (up[cleCode(x.code)]) echecs.push(x.name); }); });
    }).then(function () { progressionPhotos(i); return etape(); });
  };
  etape().then(function () {
    try { if (veille) veille.release(); } catch (x) { /* facultatif */ }
    majListe(); var reste = n - i;
    resultatPhotos('<p>' + (e.arret ? 'Import arrêté. ' : 'Import terminé. ') + '<b>' + ok + '</b> photo(s) enregistrée(s)' + (echecs.length ? ', <b>' + echecs.length + '</b> en échec' : '') + (reste > 0 ? ', <b>' + reste + '</b> non traitée(s) (relance l\'import avec « Seulement les nouvelles » pour reprendre)' : '') + '.</p>' +
      (echecs.length ? '<p class="hint">En échec : ' + esc(echecs.slice(0, 8).join(', ')) + (echecs.length > 8 ? '…' : '') + '</p>' : ''));
  });
}
