/* Fenetre « En cours… » : une roue qui tourne et un texte, pendant une operation longue (appel au service, copie). Pas de bouton : on ne peut ni la fermer ni cliquer derriere ;
   attenteMasquer() la ferme (a appeler AVANT d'afficher un popup de resultat). */
function attenteAfficher(texte) {
  var d = $('atdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'atdlg'; d.style.cssText = 'text-align:center;width:min(calc(100vw - 24px),320px)';
    d.innerHTML = '<div class="roue" aria-hidden="true"></div><p id="att" style="margin:12px 0 0;font-weight:600"></p>';
    d.addEventListener('cancel', function (ev) { ev.preventDefault(); });
    document.body.appendChild(d);
  }
  $('att').textContent = texte || 'En cours…';
  if (!d.open) d.showModal();
}
function attenteMasquer() { var d = $('atdlg'); if (d && d.open) d.close(); }
