/* Mise en veille : camera coupee apres une inactivite, puis synchro arretee et ecran « En veille » (economie de batterie).
   Reglage par appareil, meme cle que l'ancienne application : cam = secondes, syn = minutes, 0 = jamais. */
var KVEI = 'scanpocket_veille_v1';
function lireVeille() {
  var v = ld(KVEI, { cam: 60, syn: 5 });
  return { cam: typeof v.cam === 'number' ? v.cam : 60, syn: typeof v.syn === 'number' ? v.syn : 5 };
}
/* synchro automatique : toutes les INTERVALLE_SYNCHRO secondes, tant que l'ecran est visible et que l'appareil n'est pas en veille */
var INTERVALLE_SYNCHRO = 15;
/* le reglage est garde comme avant (syn en minutes, meme cle que l'ancienne application) mais montre et saisi en secondes */
function secondesSynchro(v) { return Math.round(v.syn * 60); }
function veilleDepuisSaisie(cam, sec) {
  var c = parseFloat(String(cam).replace(',', '.')), s = parseFloat(String(sec).replace(',', '.'));
  return { cam: isFinite(c) ? Math.max(0, Math.min(3600, c)) : 60, syn: isFinite(s) ? Math.max(0, Math.min(36000, s)) / 60 : 5 };
}
/* decision pure : que faire apres inactif secondes sans activite ? La camera est coupee quand son delai est depasse OU quand la synchro s'arrete (fenetre « En veille ») :
   sinon elle resterait allumee derriere la fenetre quand la synchro s'arrete avant la camera, ou quand la camera est reglee a 0. */
function decisionVeille(inactif, v, cameraActive, endormi) {
  if (endormi) return { camera: false, dormir: false };
  var dormir = v.syn > 0 && inactif >= v.syn * 60;
  return { camera: cameraActive && ((v.cam > 0 && inactif >= v.cam) || dormir), dormir: dormir };
}
var Veille = (function () {
  var derniere = Date.now(), endormi = false, rappels = {};
  function activite() { if (!endormi) derniere = Date.now(); }
  ['pointerdown', 'keydown', 'touchstart', 'click', 'input', 'wheel', 'scroll', 'mousemove'].forEach(function (e) { document.addEventListener(e, activite, true); });
  function tic() {
    var d = decisionVeille((Date.now() - derniere) / 1000, lireVeille(), rappels.cameraActive ? rappels.cameraActive() : false, endormi);
    if (d.camera && rappels.couperCamera) rappels.couperCamera();
    if (d.dormir) { endormi = true; if (rappels.dormir) rappels.dormir(); }
  }
  return {
    /* rappels = { cameraActive(), couperCamera(), dormir(), reveiller() } */
    demarrer: function (r) { rappels = r; setInterval(tic, 2000); },
    endormi: function () { return endormi; },
    /* secondes depuis la derniere activite (toucher, frappe...) */
    inactif: function () { return (Date.now() - derniere) / 1000; },
    reveiller: function () { if (!endormi) return; endormi = false; derniere = Date.now(); if (rappels.reveiller) rappels.reveiller(); }
  };
})();
