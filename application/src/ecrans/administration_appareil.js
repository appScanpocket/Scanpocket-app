/* Administration, groupe « Cet appareil » : Mise en veille, Etat du systeme, Partager un texte. Ce sont des vues du menu de l'Administration (voir administration.js). */
var VUES_ADMIN = {
  adm_veille: ['Mise en veille', 'Réglage de cet appareil', function () { return htmlVeilleReglage(lireVeille(), INTERVALLE_SYNCHRO); }],
  adm_etat: ['État du système', 'Cet appareil', function () { return htmlEtatSysteme(texteCompte(Session.courante(), Roles.liste(), VERSION, Donnees.etat(), !navigator.onLine)); }],
  adm_labo: ['Labo', 'Essais et expérimentations', htmlLabo],
  adm_partage: ['Partager un texte (essai)', 'Labo', htmlPartageTexte]
};
/* reglage de la mise en veille de cet appareil (secondes pour la camera et pour la synchro ; 0 = jamais) */
function changeAdministration(ev) {
  if (ev.target.id !== 'veic' && ev.target.id !== 'veis') return;
  sv(KVEI, veilleDepuisSaisie($('veic').value, $('veis').value));
  var v = lireVeille(); $('veic').value = v.cam; $('veis').value = secondesSynchro(v);
}
/* partage d'un texte : menu de partage du telephone (navigator.share), sinon copie dans le presse-papiers */
function copierTexte(t, message) {
  var oui = function () { $('shS').textContent = message || '✓ Copié dans le presse-papiers : colle-le (Ctrl+V) où tu veux.'; };
  var non = function () {
    try { var ta = $('shT'); ta.focus(); ta.select(); if (document.execCommand('copy')) { oui(); return; } } catch (e) { /* repli ci-dessous */ }
    $('shS').textContent = '✗ Copie impossible sur cet appareil : sélectionne le texte et copie-le à la main.';
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(oui).catch(non); else non();
}
function clicPartage(id) {
  var t = $('shT').value; if (!t.trim()) { toast('Écris d\'abord un texte'); return; }
  if (id === 'shC') { copierTexte(t); return; }
  if (!navigator.share) { copierTexte(t, 'Le partage n\'est pas disponible sur cet appareil : texte copié dans le presse-papiers.'); return; }
  navigator.share({ text: t }).then(function () { $('shS').textContent = '✓ Envoyé au menu de partage de l\'appareil.'; }).catch(function (e) {
    if (e && e.name === 'AbortError') $('shS').textContent = 'Partage annulé.'; else copierTexte(t, 'Le partage a échoué : texte copié dans le presse-papiers.');
  });
}
