/* Menu de cartes (HTML pur), commun aux Rapports et a l'Administration : des groupes avec un titre, puis une grille de cartes (icone, titre court ; l'explication est dans l'infobulle).
   liste = [{ id, g (groupe), t (titre), c (titre court de la carte, facultatif), d (explication), zone (vrai : carte de la « Zone réservée », en bas dans un cadre rouge replie) }] dans l'ordre d'affichage ;
   attribut = attribut data- porte par chaque carte (ex. 'data-rp') ; icones = { id: trace de l'icone } ; avecId = la carte porte aussi id=<id> */
function htmlMenuCartes(liste, attribut, icones, vide, avecId) {
  var h = '', g = null, groupe = [], zone = [];
  var carte = function (r, rouge) {
    return '<button type="button" class="rc' + (rouge ? ' rcr' : '') + '" ' + attribut + '="' + esc(r.id) + '"' + (avecId ? ' id="' + esc(r.id) + '"' : '') + ' title="' + esc(r.d) + '"><span class="ri"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (icones[r.id] || '') + '"/></svg></span>' +
      '<span class="rt"><b>' + esc(r.c || r.t) + '</b></span></button>';
  };
  var fermer = function () { if (groupe.length) h += '<div class="rgrid">' + groupe.join('') + '</div>'; groupe = []; };
  liste.forEach(function (r) {
    if (r.zone) { zone.push(r); return; }
    if (r.g !== g) { fermer(); g = r.g; h += '<div class="gt">' + esc(g) + '</div>'; }
    groupe.push(carte(r, false));
  });
  fermer();
  /* « Zone réservée » (cadre rouge) : tout en bas, repliee ; il faut la deplier pour voir les boutons */
  if (zone.length) h += '<details class="zdanger" id="zdanger"><summary>Zone réservée</summary><div class="rgrid">' + zone.map(function (r) { return carte(r, true); }).join('') + '</div></details>';
  return h || vide;
}
