/* Ecran « Peremptions » (HTML pur) : les lignes de stock perimees ou proches de leur date. r = resultat de lignesAPeremption ; un clic sur une ligne ouvre la fiche de l'article */
function htmlPeremptionsEntete(r) {
  var n = r.perimees.length + r.proches.length;
  var sous = n ? (r.perimees.length + ' périmée(s), ' + r.proches.length + ' dans les ' + r.horizon + ' jours.') : 'Aucune ligne périmée ni proche de sa date (' + r.horizon + ' jours).';
  return '<h2>Péremptions</h2><p class="sub">Lignes de stock périmées ou proches de leur date. ' + esc(sous) + '</p>';
}
/* r = resultat de lignesAPeremption ; reglage = horizon de l'espace ; peutRegler = Admin (champ de reglage) */
function htmlPeremptionsCorps(r, reglage, peutRegler) {
  var ligne = function (x) {
    return '<li data-c="' + esc(x.it.code) + '" data-l="' + esc(x.l.id) + '" style="cursor:pointer"><div class="info"><b>' + esc(x.it.name) + '</b><small>' + esc(detailLignePeremption(x)) + '</small></div>' +
      '<span class="bd" style="flex:0 0 auto;font-weight:700;color:' + (x.jours < 0 ? '#B3261E' : '#B45309') + '">' + esc(frDate(x.pe)) + '</span></li>';
  };
  var groupe = function (titre, liste) { return liste.length ? '<p class="hint" style="margin:12px 2px 4px;font-weight:700;color:var(--ink)">' + esc(titre) + ' (' + liste.length + ')</p><ul>' + liste.map(ligne).join('') + '</ul>' : ''; };
  var vide = !r.perimees.length && !r.proches.length;
  return '<label class="fl"><span class="flab">Horizon affiché</span><select id="pehz">' + htmlOptions(horizonsPeremption([r.horizon, reglage]), r.horizon) + '</select></label>' +
    (vide ? '<ul><li class="empty">Rien à traiter pour le moment.</li></ul>' : groupe('Périmées', r.perimees) + groupe('Dans les ' + r.horizon + ' jours', r.proches)) +
    (r.illisibles ? '<p class="hint" style="margin:12px 2px 0">' + r.illisibles + ' ligne(s) ont une date de péremption illisible (format attendu : AAAA-MM-JJ) : elles ne sont pas comptées ici.</p>' : '') +
    (peutRegler ? '<details id="pereg"><summary style="margin-top:14px">Réglage de l\'environnement : ' + esc(reglage) + ' jours</summary>' +
      '<p class="hint">Cet horizon sert à la carte « Péremptions » de l\'accueil, au choix de départ de cet écran et à l\'e-mail planifié « Péremptions à traiter ». Le choix ci-dessus ne change que l\'affichage en cours.</p>' +
      '<div class="row" style="align-items:flex-end"><label class="fl" style="flex:1 1 auto;margin:0"><span class="flab">Horizon (jours, de 1 à 365)</span><input id="perj" inputmode="numeric" autocomplete="off" maxlength="3" value="' + esc(reglage) + '"></label>' +
      '<button type="button" class="btn pri" id="persv" style="flex:0 0 auto">Enregistrer</button></div></details>' : '');
}
function htmlPeremptionsPied(avecExport) {
  return '<div class="row"><button type="button" class="btn cancel" id="pex">Fermer</button>' + (avecExport ? '<button type="button" class="btn" id="pexl">Export Excel</button>' : '') + '</div>';
}
