/* Message bref en bas de l'ecran. C'est un « popover » (calque superieur du navigateur) : il s'affiche AU-DESSUS des fenetres ouvertes
   (Mon compte, ecran Piece...), comme dans l'ancienne application. */
var toastTm = 0, toastTm2 = 0;
function toast(t) {
  var e = $('toast');
  if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('popover', 'manual'); e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite'); document.body.appendChild(e); }
  e.textContent = t;
  try { if (!e.matches(':popover-open')) e.showPopover(); } catch (x) { /* navigateur sans popover : le message s'affiche sans calque */ }
  e.className = 'on'; clearTimeout(toastTm); clearTimeout(toastTm2);
  toastTm = setTimeout(function () { e.className = ''; toastTm2 = setTimeout(function () { try { e.hidePopover(); } catch (x) { /* rien */ } }, 250); }, 3000);
}
