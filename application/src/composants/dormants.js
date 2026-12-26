/* Ecran « Articles dormants » (HTML pur) : deux listes calculees sur le journal local (voir socle\dormants.js). r = resultat de articlesDormants ; un clic sur une ligne ouvre la fiche */
function htmlDormantsEntete(r) {
  return '<h2>Articles dormants</h2><p class="sub">Articles sans mouvement, ou à recompter, depuis ' + esc(r.mois) + ' mois ou plus : ' + esc(r.aRecompter.length) + ' à recompter, ' + esc(r.sansMouvement.length) + ' sans mouvement.</p>';
}
function htmlDormantsCorps(r) {
  var ligne = function (x, jamaisDernier) {
    var detail = (x.jamais ? 'Jamais compté' : (jamaisDernier === 'comptage' ? 'Dernier comptage ' + dateHeure(x.dernier).slice(0, 10) : (x.dernier ? 'Dernier mouvement ' + dateHeure(x.dernier).slice(0, 10) : 'Aucun mouvement'))) + ' · stock ' + fmt(x.stock);
    return '<li data-c="' + esc(x.it.code) + '" style="cursor:pointer"><div class="info"><b>' + esc(x.it.name) + '</b><small>' + esc(detail) + '</small></div>' +
      '<span class="bd" style="flex:0 0 auto;font-weight:700;color:#B45309">' + (x.jamais ? 'jamais' : esc(x.mois) + ' mois') + '</span></li>';
  };
  var groupe = function (titre, liste, nature) { return liste.length ? '<p class="hint" style="margin:12px 2px 4px;font-weight:700;color:var(--ink)">' + esc(titre) + ' (' + liste.length + ')</p><ul>' + liste.map(function (x) { return ligne(x, nature); }).join('') + '</ul>' : ''; };
  var vide = !r.aRecompter.length && !r.sansMouvement.length;
  return '<label class="fl"><span class="flab">Depuis</span><select id="dohz">' + htmlOptions(DORMANT_MOIS_CHOIX, r.mois) + '</select></label>' +
    (vide ? '<ul><li class="empty">Aucun article dormant pour le moment.</li></ul>' : groupe('À recompter ou jamais comptés', r.aRecompter, 'comptage') + groupe('Sans aucun mouvement depuis ' + r.mois + ' mois', r.sansMouvement, 'mouvement'));
}
function htmlDormantsPied(n, peutSession) {
  return (n && peutSession ? '<div class="row"><button type="button" class="btn pri" id="dosess" style="width:100%">Créer une session d\'inventaire avec ces articles (' + n + ')</button></div>' : '') +
    '<div class="row"><button type="button" class="btn cancel" id="dox">Fermer</button>' + (n ? '<button type="button" class="btn" id="doxl">Export Excel</button>' : '') + '</div>';
}
