/* Ecran « Corbeille » (HTML pur) : les pieces supprimees (100 au plus), une recherche, et un bouton Restaurer (icone seule) par piece */
function htmlCorbeilleEntete() {
  return '<h2>Corbeille</h2><p class="sub">Les articles supprimés gardent leurs données : ils peuvent être restaurés.</p>' +
    '<input id="tds" type="search" placeholder="Rechercher un article, un code, un emplacement" aria-label="Rechercher dans la corbeille" style="margin:12px 0 8px">';
}
var ICONE_RESTAURER = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
/* r = { liste, total } (Donnees.supprimees) ; recherche = texte tape (pour le message quand rien ne correspond) ; photos = Photos.actif() (miniature de la piece, peinte ensuite par peindreMiniatures) */
function htmlCorbeilleCorps(r, recherche, photos) {
  if (!r.liste.length) return '<p class="hint">' + (String(recherche || '').trim() ? 'Aucun article supprimé ne correspond.' : 'La corbeille est vide.') + '</p>';
  return r.liste.map(function (i) {
    return '<div class="snap cbl' + (photos ? '' : ' nph') + '">' + (photos ? '<div class="th" data-th="' + esc(i.code) + '"></div>' : '') + '<b>' + esc(i.name || i.code) + '</b><small>' + esc(i.code) + '</small><small>Supprimé le ' + esc(dstr(i.t)) + '</small>' +
      '<button class="btn ib" data-u="' + esc(i.code) + '" type="button" title="Restaurer" aria-label="Restaurer">' + ICONE_RESTAURER + '</button></div>';
  }).join('') + (r.total > r.liste.length ? '<p class="hint">… (max ' + r.liste.length + ' / ' + fmt(r.total) + ')</p>' : '');
}
function htmlCorbeillePied() { return '<div class="row"><button type="button" class="btn cancel" id="tx">Fermer</button></div>'; }
