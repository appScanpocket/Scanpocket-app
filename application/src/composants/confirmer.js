/* Fenetre de confirmation : message, bouton Annuler et bouton d'action (libelle au choix) */
/* options facultatives : { annuler: libelle du bouton d'annulation, bouton: 'pri' pour un bouton d'action neutre (jaune) au lieu du rouge } */
function confirmer(message, libelle, action, options) {
  var d = $('cfdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'cfdlg';
    d.innerHTML = '<h2>Confirmer</h2><p id="cfm" style="margin:0 0 12px;white-space:pre-line"></p><div class="row"><button type="button" class="btn cancel" id="cfn">Annuler</button><button type="button" class="btn danger" id="cfo">Confirmer</button></div>';
    document.body.appendChild(d);
    $('cfn').onclick = function () { d.close(); };
  }
  var o = options || {};
  $('cfm').textContent = message; $('cfo').textContent = libelle || 'Confirmer'; $('cfn').textContent = o.annuler || 'Annuler'; $('cfo').className = 'btn ' + (o.bouton || 'danger');
  $('cfo').onclick = function () { d.close(); action(); };
  d.showModal();
}
