/* Ecran « Code inconnu » (HTML pur) : proposé quand un code scanné ou saisi ne correspond a aucune piece */
var ICONE_SCAN = '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 9.5v5M10.5 9.5v5M13 9.5v5M15.5 9.5v5"/>';
var ICONE_AUTRE = '<path d="M3.5 7v10M6 7v10M8.5 7v10M11 7v10M13.5 7v10"/><path d="M19 9v6M16 12h6"/>';
function htmlCodeInconnu() {
  var svg = function (p) { return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  return '<div class="dh"><h2>Code inconnu</h2><p class="sub" id="ukc" style="overflow-wrap:anywhere;margin:0;color:var(--mute);font-size:14px"></p></div>' +
    '<div class="dc"><div class="ukmsg">Ce code-barres n’est associé à aucun article. Que veux-tu faire ?</div>' +
    '<div id="ukm" class="ukbt">' +
    '<button type="button" class="btn pri" id="ukn">' + svg(ICONE_SCAN) + '<span><b>Créer un nouvel article</b><br><small>avec ce code-barres</small></span></button>' +
    '<button type="button" class="btn" id="uke" style="border-color:#2E9E5B;color:#2E9E5B">' + svg(ICONE_AUTRE) + '<span><b>L’ajouter à un article existant</b><br><small>« Autre code » : même article, autre étiquette</small></span></button>' +
    '</div><div id="uks" style="display:none"><input id="uksq" type="search" placeholder="Nom, référence ou ancien code" aria-label="Rechercher l’article" style="margin-bottom:8px"><ul id="uksl"></ul></div></div>' +
    '<div class="df"><div class="row"><button type="button" class="btn cancel" id="ukx">Fermer</button></div></div>';
}
/* resultats de la recherche d'une piece a laquelle rattacher le code (8 au plus) */
function htmlListeRattachement(pieces, total) {
  if (!pieces.length) return '<li class="empty">Aucun article ne correspond.</li>';
  return pieces.map(function (i) { return '<li data-c="' + esc(i.code) + '"><div class="info"><b>' + esc(i.name) + '</b><small>' + esc(curOf(i)) + (i.ref ? ' · ' + esc(i.ref) : '') + '</small></div></li>'; }).join('') +
    (total > pieces.length ? '<li class="empty">' + (total - pieces.length) + ' autres : précise la recherche.</li>' : '');
}
