/* Fenetre « Filtrer par classement » de la liste des pieces (HTML pur). f = filtre choisi { cat, sc, fam, fo } ; opt = { cat, sc, fam, fo : [{v, n}] } (valeurs proposees) ; nb = pieces qui resteraient affichees */
function htmlListeClassement(champ, titre, valeurs, choisi) {
  var options = [['', 'Toutes']].concat(valeurs.map(function (x) { return [x.v, x.v + ' (' + x.n + ')']; }));
  if (choisi && !valeurs.some(function (x) { return x.v === choisi; })) options.push([choisi, choisi]);
  return '<label class="fl"><span class="flab">' + esc(titre) + '</span><select id="cl_' + champ + '">' + htmlOptions(options, choisi || '') + '</select></label>';
}
function htmlFiltreClassementEntete() { return '<h2>Filtrer par classement</h2><p class="sub">Catégorie, sous-catégorie et famille s’enchaînent. Le fournisseur est un choix à part.</p>'; }
function htmlFiltreClassementCorps(f, opt) {
  return '<div style="border-left:3px solid var(--acc);padding-left:10px;margin-bottom:14px">' +
    htmlListeClassement('cat', CLASSEMENT_LIB.cat, opt.cat, f.cat) + htmlListeClassement('sc', CLASSEMENT_LIB.sc + (f.cat ? ' de « ' + f.cat + ' »' : ''), opt.sc, f.sc) + htmlListeClassement('fam', CLASSEMENT_LIB.fam + (f.sc ? ' de « ' + f.sc + ' »' : ''), opt.fam, f.fam) + '</div>' +
    htmlListeClassement('fo', CLASSEMENT_LIB.fo + ' (indépendant)', opt.fo, f.fo);
}
function htmlFiltreClassementPied(nb, actif) {
  return '<div class="row"><button type="button" class="btn cancel" id="clraz"' + (actif ? '' : ' disabled') + '>Effacer</button><button type="button" class="btn pri" id="clok">Afficher ' + nb + ' article(s)</button></div>';
}
/* rappel sous les puces : « Classement : Cat › Sous-cat › Famille · Fournisseur » avec un lien pour tout effacer */
function htmlRappelClassement(f) {
  var r = resumeClassement(f); if (!r) return '';
  return '<p class="hint" style="margin:6px 0 0;flex-basis:100%">Classement : <b>' + esc(r) + '</b> · <a href="#" id="fClx">Tout effacer</a></p>';
}
