/* Fenetre a trois choix, pour quitter un ecran avec un changement non enregistre : Rester ici / Abandonner / Enregistrer (ou Valider) et continuer */
function choix3(message, libelleEnregistrer, abandonner, enregistrer) {
  var d = $('ch3dlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'ch3dlg';
    d.innerHTML = '<h2>Modification en cours</h2><p id="ch3m" style="margin:0 0 12px"></p><div class="ukbt"><button type="button" class="btn" id="ch3r">Rester ici</button><button type="button" class="btn danger" id="ch3a">Abandonner</button><button type="button" class="btn pri" id="ch3e"></button></div>';
    document.body.appendChild(d);
    $('ch3r').onclick = function () { d.close(); };
  }
  $('ch3m').textContent = message; $('ch3e').textContent = libelleEnregistrer;
  $('ch3a').onclick = function () { d.close(); abandonner(); };
  $('ch3e').onclick = function () { d.close(); enregistrer(); };
  d.showModal();
}
