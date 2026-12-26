/* Fenetre d'information : sert aussi aux elements pas encore branches dans DEV */
function popup(titre, texte) {
  var d = $('popdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'popdlg';
    d.innerHTML = '<h2 id="popt"></h2><p id="popm" style="white-space:pre-line"></p><div class="row"><button type="button" class="btn pri" id="popok">OK</button></div>';
    document.body.appendChild(d);
    $('popok').onclick = function () { d.close(); };
  }
  attenteMasquer(); /* une fenetre « En cours… » eventuelle cede la place au resultat */
  $('popt').textContent = titre; $('popm').textContent = texte;
  if (!d.open) d.showModal();
}
/* photo agrandie (un toucher sur la photo de la piece) */
/* code-barres en grand (fond blanc, pleine largeur) pour le scanner avec un autre appareil ; b = codeBarres(code) */
function agrandirCodeBarres(b) {
  var d = $('bcdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'bcdlg'; d.style.cssText = 'padding:14px;text-align:center;background:#fff';
    d.innerHTML = '<div id="bcgrand" style="height:150px;width:100%"></div><p id="bctxt" style="margin:8px 0 14px;font:600 16px monospace;color:#000"></p><div class="row"><button type="button" class="btn cancel" id="bcx">Fermer</button></div>';
    document.body.appendChild(d);
    $('bcx').onclick = function () { d.close(); };
  }
  $('bcgrand').innerHTML = svgCodeBarres(b); $('bctxt').textContent = b.txt; d.showModal();
}
function agrandirPhoto(src) {
  var d = $('phdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'phdlg'; d.style.cssText = 'padding:10px;text-align:center';
    d.innerHTML = '<img id="phbig" alt="Photo de l’article" style="max-width:100%;max-height:78vh;display:block;margin:0 auto 10px"><div class="row"><button type="button" class="btn cancel" id="phx">Fermer</button></div>';
    document.body.appendChild(d);
    $('phx').onclick = function () { d.close(); };
  }
  $('phbig').src = src; d.showModal();
}
/* element visible mais pas encore branche */
function nonCable(nom) { popup(nom, 'Cette fonction n\'est pas encore branchée dans la nouvelle version (DEV).'); }
/* bande « Nouvelle version disponible » en haut de l'ecran */
function htmlBandeMiseAJour(version) {
  return '<span>Nouvelle version disponible (' + esc(version) + ')</span><button type="button" class="btn pri">Recharger</button>';
}
