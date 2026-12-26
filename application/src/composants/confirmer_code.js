/* Fenetre de confirmation « forte » : on tape un code (HHMMJJ) pour valider une action dangereuse. action est appelee seulement si le code est bon. */
function confirmerCode(titre, message, action) {
  var d = $('tcdlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'tcdlg'; document.body.appendChild(d); }
  d.innerHTML = htmlConfirmationCode(titre, message);
  $('tcn').onclick = function () { d.close(); };
  $('tci').onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); $('tco').click(); } };
  $('tco').onclick = function () {
    if (codesConfirmation(Date.now()).indexOf($('tci').value.trim()) < 0) { toast('Code incorrect'); $('tci').select(); return; }
    d.close(); action();
  };
  d.showModal(); setTimeout(function () { $('tci').focus(); }, 50);
}
