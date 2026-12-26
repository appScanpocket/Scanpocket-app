/* Barre de tri et puces de filtre, COMMUNES a la liste des pieces et a la liste des demandes (HTML pur) */
/* cles = criteres dans l'ordre ; libelles = {cle: texte} ; attr = attribut portant la cle (ex. data-s) ; idPlus = id du bouton « + » (tri multiple) */
function htmlBarreTri(tri, multi, cles, libelles, attr, idPlus) {
  return cles.map(function (k) {
    var l = libelleTri(tri, k, libelles);
    return '<button type="button" class="sb' + (l.on ? ' on' : '') + '" ' + attr + '="' + k + '" aria-pressed="' + l.on + '">' + esc(l.texte) + '</button>';
  }).join('') + '<button type="button" class="sb' + (multi ? ' on' : '') + '" id="' + idPlus + '" aria-pressed="' + multi + '" title="Tri multiple : chaque appui ajoute un critère, un critère déjà choisi s\'inverse puis se retire">+</button>';
}
/* puces de filtre : puces = [{ attrs (ex. id="fAll" ou data-st="x"), cle, texte, on (facultatif : puce active, pour un choix multiple) }] ; actif = cle de la puce choisie */
function htmlPuces(puces, actif) {
  return puces.map(function (p) { return '<button type="button" class="sb' + ((p.on !== undefined ? p.on : actif === p.cle) ? ' on' : '') + '" ' + p.attrs + '>' + esc(p.texte) + '</button>'; }).join('');
}
