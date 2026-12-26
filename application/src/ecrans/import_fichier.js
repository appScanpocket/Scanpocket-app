/* Ecran « Importer un fichier » (Administration > Import Excel / CSV) : choisir le fichier, voir l'apercu (calcul : import_fichier.js), importer. */
var impEtat = null;
/* la carte de l'Administration ouvre le choix du fichier */
function choisirFichierImport() {
  var f = $('impfichier');
  if (!f) {
    f = document.createElement('input'); f.type = 'file'; f.id = 'impfichier'; f.accept = '.xlsx,.csv,.txt,text/csv'; f.hidden = true; document.body.appendChild(f);
    f.addEventListener('change', function () { var fichier = f.files && f.files[0]; f.value = ''; if (fichier) ouvrirImport(fichier); });
  }
  f.click();
}
function ouvrirImport(fichier) {
  if (!peut('fiche', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('pvdlg', 'pvh', 'pvc', 'pvf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicImport); d.addEventListener('change', changeImport); }
  impEtat = { fichier: fichier, nom: fichier.name || '', tb: null, pl: null, synchro: false, garder: false, externe: false, codes: true, prix: true, message: 'Lecture du fichier…' };
  $('pvh').innerHTML = htmlImportEntete(impEtat.nom);
  $('pvc').innerHTML = '<p id="pvm" style="font-weight:600">Lecture du fichier…</p>'; $('pvf').innerHTML = htmlImportPied(false);
  arreterScanner();
  if (!d.open) d.showModal();
  lireFichierImport(fichier).then(function (rows) {
    impEtat.tb = tableauImport(rows); impEtat.externe = ressembleExterne(impEtat.tb);
    $('pvc').innerHTML = '<p id="pvm" style="font-weight:600">Synchronisation avant l\'analyse…</p>';
    /* on compare avec le serveur : synchro d'abord (10 s au plus) */
    return Promise.race([Donnees.synchroniser().catch(function () { return false; }), new Promise(function (ok) { setTimeout(function () { ok(false); }, 10000); })]);
  }).then(function (ok) { if (!impEtat) return; impEtat.synchro = !!ok; analyserEtAfficherImport(); })
    .catch(function (e) { $('pvc').innerHTML = '<p id="pvm" style="color:var(--bad);font-weight:600">✗ ' + esc((e && e.message) || e) + '</p>'; $('pvf').innerHTML = htmlImportPied(false); });
}
function analyserEtAfficherImport() {
  var e = impEtat; if (!e || !e.tb) return;
  var ctx = { brutes: Donnees.brutes(), vivantes: Donnees.vivantes(), trouver: Donnees.trouver, magasins: Magasins.liste(), garderStock: e.garder, appliquerCodes: e.codes,
    stocksLignes: function (it) { return stocksParLigne(it, (Journal.contexte().parLigne || {})[it.code]); } };
  var pl = e.pl = analyserImport(e.tb, ctx), roles = Roles.liste();
  var m = messagesImport(pl, e.tb, { voitPrix: peut('prix', roles), estAdmin: peut('admin', roles), synchro: e.synchro });
  $('pvc').innerHTML = htmlImportCorps({ resume: m.resume, colonnes: m.colonnes, avertissements: m.avertissements, stock: m.stock, voitPrix: peut('prix', roles), peutPrix: peut('prixmod', roles), nPx: pl.nPx,
    garder: e.garder, externe: e.externe, peutRepere: peut('fiche', roles), codes: e.codes, prix: e.prix });
  $('pvf').innerHTML = htmlImportPied(m.peutImporter);
}
function changeImport(ev) {
  var e = impEtat, id = ev.target.id; if (!e) return;
  if (id === 'pvq') e.garder = ev.target.checked; else if (id === 'pvc') e.codes = ev.target.checked; else if (id === 'pvx') e.externe = ev.target.checked; else if (id === 'pvpx') e.prix = ev.target.checked; else return;
  analyserEtAfficherImport();
}
function clicImport(ev) {
  var e = impEtat, b = ev.target.closest('button'); if (!e || !b) return;
  if (b.id === 'pvn') { impEtat = null; $('pvdlg').close(); return; }
  if (b.id !== 'pvo' || !e.pl) return;
  var pl = e.pl, source = /\.xlsx$/i.test(e.nom) ? 'Import Excel' : 'Import CSV', externe = e.externe, nom = e.nom, avecPrix = e.prix && peut('prixmod', Roles.liste()) && pl.nPx > 0;
  impEtat = null; $('pvdlg').close();
  Pieces.importer(pl, { source: source, avecPrix: avecPrix, repere: externe, fichier: nom }).then(function (r) { toast(r.message); });
}
