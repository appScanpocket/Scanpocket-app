/* Nouvelle version disponible : l'application relit sa propre page sur le serveur (retour sur l'ecran, puis toutes les 5 minutes) et propose de recharger
   si le numero de version a change (bande en haut). Elle recharge aussi toute seule, mais seulement quand personne ne s'en sert (voir peutRechargerSeul).
   Inactif hors du vrai site (ouverture d'un fichier local). */
var majVue = '', KMAJESSAI = 'scanpocket_maj_essai_v1';
function verifierMiseAJour() {
  if (!/^https?:$/.test(location.protocol) || document.hidden || !navigator.onLine) return;
  fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var v = extraireVersion(t);
    if (miseAJourDisponible(VERSION, v) && v !== majVue) { majVue = v; afficherBandeMiseAJour(v); }
  }).catch(function () { /* hors ligne ou serveur indisponible : on reessaiera */ });
}
function afficherBandeMiseAJour(v) {
  var b = $('majbar');
  if (!b) { b = document.createElement('div'); b.id = 'majbar'; b.setAttribute('role', 'status'); document.body.insertBefore(b, document.body.firstChild); }
  b.innerHTML = htmlBandeMiseAJour(v);
  b.onclick = function (ev) { if (ev.target.closest('button')) location.reload(); };
}
/* recharge seul si personne ne s'en sert ; un seul essai par version et par demi-heure, pour ne jamais boucler si le serveur sert encore l'ancienne */
function rechargerSiInactif() {
  if (!majVue || !Session.courante()) return;
  var essai = ld(KMAJESSAI, null), recent = !!essai && essai.v === majVue && Date.now() - essai.t < 30 * 60000;
  var ouverts = [].filter.call(document.querySelectorAll('dialog[open]'), function (d) { return d.id !== 'vdlg'; }).length;
  var etat = { disponible: true, inactif: Veille.inactif(), delai: Number(ld('scanpocket_maj_delai', DELAI_RECHARGE_AUTO)), dialoguesOuverts: ouverts, cameraActive: Camera.actif(), dejaEssaye: recent };
  if (!peutRechargerSeul(etat)) return;
  sv(KMAJESSAI, { v: majVue, t: Date.now() });
  location.reload();
}
function brancherMiseAJour() {
  setTimeout(verifierMiseAJour, 20000);
  setInterval(verifierMiseAJour, 300000);
  setInterval(rechargerSiInactif, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) verifierMiseAJour(); });
}
