/* Inventaire en cours, sur l'accueil (HTML pur) : un bandeau par session ouverte, et la liste « Voir ce qui reste ».
   bandeaux = [{ id, nom, perimetre, comptees, total, pct }] ; peutTerminer = vrai pour Admin et SuperUser */
function htmlBandeauxInventaire(bandeaux, peutTerminer) {
  return bandeaux.map(function (x) {
    return '<div class="ivband" data-iv="' + esc(x.id) + '"><b>Inventaire ' + esc(x.nom) + '</b><small>' + esc(x.perimetre) + '</small>' +
      '<span>' + x.comptees + ' / ' + x.total + ' lignes comptées</span><div class="ivbar"><i style="width:' + x.pct + '%"></i></div>' +
      '<div class="ivlinks"><button type="button" data-iv-reste="' + esc(x.id) + '">Voir ce qui reste</button>' + (peutTerminer ? '<button type="button" data-iv-fin="' + esc(x.id) + '">Terminer</button>' : '') + '</div></div>';
  }).join('');
}
function htmlResteEntete(nom, perimetre, comptees, total) {
  return '<h2>' + esc(nom) + '</h2><p class="sub">' + esc(perimetre) + ' · ' + comptees + ' / ' + total + ' lignes comptées</p>';
}
/* champ de filtre et emplacement de la liste (dessines une fois, la liste change pendant la frappe) */
function htmlResteCorps() {
  return '<label class="fl"><span class="flab">Filtrer</span><input id="ivrq" type="search" autocomplete="off" placeholder="Nom, code, emplacement…"></label><div id="ivrz"></div>';
}
/* lignes = [{ it, l }] a afficher ; total = nombre de lignes restantes avant le filtre ; limite = nombre maximum de lignes montrees */
function htmlResteListe(lignes, total, limite) {
  return '<p class="hint" style="margin:10px 0 4px">' + (lignes.length === total ? total + ' ligne(s) à compter' : lignes.length + ' sur ' + total + ' ligne(s) à compter') + '</p>' +
    (lignes.length ? '<ul class="ivrl">' + lignes.slice(0, limite).map(function (x) {
      return '<li data-c="' + esc(x.it.code) + '" data-l="' + esc(x.l.id) + '"><div><b>' + esc(x.it.name) + '</b><small>' + esc(lgLabel(x.l)) + '</small></div><span class="ch">›</span></li>';
    }).join('') + '</ul>' : '<p class="hint">Rien à compter ici.</p>') +
    (lignes.length > limite ? '<p class="hint">' + (lignes.length - limite) + ' autre(s) : affine le filtre.</p>' : '');
}
/* rappel sur l'ecran de la piece : les sessions d'inventaire en cours qui la concernent (voir inventairesDeLaPiece) */
function htmlInventairesPiece(liste) {
  return liste.map(function (x) {
    var etat = x.comptees >= x.total ? 'comptée' : (x.total === 1 ? 'à compter' : x.comptees + ' / ' + x.total + ' lignes comptées');
    return '<div class="ivpiece"><b>Inventaire ' + esc(x.nom) + '</b> · ' + esc(etat) + (x.aveugle && x.comptees < x.total ? ' · à l\'aveugle' : '') + '</div>';
  }).join('');
}
