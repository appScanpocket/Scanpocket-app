/* Accueil : branchement du panneau Scanner (camera, options, saisie du code). Le code lu ouvre pour l'instant seulement un popup. */
var scanEtat = LECTURE_VIDE, KPRECIS = 'scanpocket_precis_v1', KFLASH = 'scanpocket_flash_v1';
function preferenceScanner() { return { precis: ld(KPRECIS, false) === true, flash: ld(KFLASH, false) === true }; }

/* le bouton OK (ou Entree) valide le code de la zone : piece connue -> ecran Piece ; code inconnu -> creation (si le role peut modifier les fiches) */
function validerCode() {
  var code = $('manual').value.trim();
  if (!code) { $('manual').focus(); return; } /* zone vide : rien ne se passe, le curseur reste dans la zone */
  $('manual').value = '';
  var it = Donnees.trouver(code);
  if (it) ouvrirPiece(it.code);
  else if (peut('fiche', Roles.liste())) ouvrirCodeInconnu(code);
  else toast('Article inconnu : ' + code);
}
function arreterScanner() { return Camera.arreter().then(function () { if ($('scanBtn')) $('scanBtn').textContent = 'Scanner'; }); }
function lampeScanner(on) {
  return Camera.lampe(on).then(function (ok) {
    if (!ok && on) { toast('Flash non disponible sur cet appareil'); sv(KFLASH, false); if ($('flashCb')) $('flashCb').checked = false; }
  });
}
function demarrerScanner() {
  var pref = preferenceScanner();
  Camera.demarrer(pref.precis, function (texte, res) {
    if (document.querySelector('dialog[open]')) return;
    var format = res && res.result && res.result.format && res.result.format.formatName;
    var r = evaluerLecture(texte, format, scanEtat, Date.now(), preferenceScanner().precis);
    scanEtat = r.etat;
    if (r.action === 'ignorer') return;
    $('rd').textContent = r.message;
    if (r.action !== 'valide') return;
    if (navigator.vibrate) navigator.vibrate(60);
    $('manual').value = texte; validerCode(); /* un code lu fait comme le bouton OK */
  }).then(function () {
    $('scanBtn').textContent = 'Arrêter le scan';
    if (pref.flash) lampeScanner(true);
  }).catch(function (err) { toast(/bibliothèque/.test(String(err && err.message)) ? err.message : 'Erreur caméra : ' + err); $('reader').innerHTML = ''; });
}
function brancherScanner() {
  $('scanBtn').onclick = function () { if (Camera.actif()) arreterScanner(); else demarrerScanner(); };
  $('flashCb').onchange = function () {
    var on = $('flashCb').checked; sv(KFLASH, on);
    if (!Camera.actif()) { toast(on ? 'Le flash s\'allumera au prochain scan' : 'Flash éteint'); return; }
    lampeScanner(on);
  };
  $('pm').onchange = function () {
    var on = $('pm').checked; sv(KPRECIS, on);
    if (Camera.actif()) arreterScanner().then(demarrerScanner);
    toast(on ? 'Mode précis' : 'Mode rapide');
  };
  $('manualBtn').onclick = validerCode;
  $('manual').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('manualBtn').click(); } };
}
