/* Champs de date francais : masque a la frappe et calendrier du navigateur (le choix remplit le champ texte, qui reste la seule valeur lue) */
function masquerChampDate(ev) { var t = ev.target, k = t.getAttribute && t.getAttribute('data-date'); if (k) t.value = masquerDate(t.value, k === 'dh'); }
function ouvrirCalendrier(bouton) {
  var id = bouton.getAttribute('data-cal'), champ = $(id), sel = bouton.parentNode.querySelector('[data-calsel="' + id + '"]'); if (!champ || !sel) return;
  sel.value = valeurChamp(champ).slice(0, 10);
  try { sel.showPicker(); } catch (x) { sel.focus(); sel.click(); }
}
/* jour choisi dans le calendrier : l'heure deja saisie est gardee (00:00 sinon) */
function choisirDateCalendrier(sel) {
  var champ = $(sel.getAttribute('data-calsel')); if (!champ || !sel.value) return;
  var heure = champ.getAttribute('data-date') === 'dh' ? ' ' + (/ (\d\d:\d\d)$/.exec(champ.value) || [0, '00:00'])[1] : '';
  champ.value = afficherDateFr(sel.value) + heure;
  champ.dispatchEvent(new Event('input', { bubbles: true })); champ.dispatchEvent(new Event('change', { bubbles: true }));
}
function brancherChampsDate() {
  /* phase de capture : le masque est pose avant les ecouteurs des ecrans */
  document.addEventListener('input', masquerChampDate, true);
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-cal]'); if (b) { ev.preventDefault(); ouvrirCalendrier(b); } });
  document.addEventListener('change', function (ev) { if (ev.target.getAttribute && ev.target.hasAttribute('data-calsel')) { ev.stopPropagation(); choisirDateCalendrier(ev.target); } }, true);
}
