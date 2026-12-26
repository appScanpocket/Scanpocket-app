/* Fenetre d'action en trois zones (en-tete fixe, corps qui defile, pied fixe), en plein ecran : creee une seule fois, puis reutilisee.
   Commune a l'ecran Piece et aux ecrans de demande. Renvoie la fenetre ; d.dataset.pret = '1' une fois ses ecouteurs poses par l'ecran. */
function fenetreAction(id, idEntete, idCorps, idPied) {
  var d = $(id);
  if (!d) {
    d = document.createElement('dialog'); d.id = id; d.className = 'dact plein';
    d.innerHTML = '<div class="dh" id="' + idEntete + '"></div><div class="dc" id="' + idCorps + '"></div><div class="df" id="' + idPied + '"></div>';
    document.body.appendChild(d);
  }
  return d;
}
