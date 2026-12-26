/* Ecran « Transferer » (HTML pur), meme structure que l'onglet Stock de la piece : le bloc de la quantite (− / nombre / + et sa phrase d'info) en haut, puis les lignes en cartes.
   Les listes « De » et « Vers » se replient (la ligne choisie reste visible dans le titre) ; le commentaire est dans la partie fixe du bas.
   Une sortie sur la ligne de depart et une entree sur la ligne d'arrivee, enregistrees ensemble.
   d = { nom, cartes ([{id, em, mg, det, q, valeur}]), de, vers, qty, commentaire, apres (phrase d'info en HTML), deOuvert, versOuvert, bandeau (HTML du bandeau de la demande en cours ou '') } */
function htmlTransfertEntete(d) { return '<h2>Transférer du stock</h2><p class="sub">' + esc(d.nom) + '</p>'; }
/* une liste repliable de lignes : id = identifiant de la liste (le titre porte id + « d ») ; choisie = id de la ligne choisie */
function htmlSectionLignes(id, titre, cartes, choisie, ouvert) {
  var c = cartes.filter(function (x) { return x.id === choisie; })[0];
  return '<details class="trsec" id="' + id + 'd"' + (ouvert ? ' open' : '') + '><summary>' + esc(titre) + '<span class="trsel">' + (c ? esc(c.em || '(sans emplacement)') + ' · ' + esc(fmt(c.q)) : '') + '</span></summary>' +
    '<div id="' + id + '">' + cartes.map(function (x) { return htmlCarteLigne(x, x.id === choisie, true); }).join('') + '</div></details>';
}
function htmlTransfertCorps(d) {
  var haut = d.bandeau + '<div class="qpan"><small>Quantité à transférer</small>' + htmlQuantitePhrase({ moins: 'trm', champ: 'trq', plus: 'trp' }, d.qty, true, 'Quantité à transférer', d.apres, 'trap') + '</div>';
  return haut + htmlSectionLignes('trf', 'De : ligne de départ', d.cartes, d.de, d.deOuvert) +
    htmlSectionLignes('trt', 'Vers : ligne d\'arrivée', d.cartes.filter(function (c) { return c.id !== d.de; }), d.vers, d.versOuvert);
}
function htmlTransfertPied(d) {
  return '<label class="fl" style="margin:6px 0 12px"><span class="flab">Commentaire (facultatif)</span><input id="trc" autocomplete="off" placeholder="Pourquoi ce transfert…" value="' + esc(d.commentaire) + '"></label>' +
    '<div class="row"><button type="button" class="btn cancel" id="trx">Fermer</button><button type="button" class="btn pri" id="trv">Transférer</button></div>';
}
