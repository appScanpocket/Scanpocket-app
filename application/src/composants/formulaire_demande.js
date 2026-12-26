/* Formulaire d'une demande de pieces (HTML pur) : creation ou modification (quantite, commentaire, destination) d'une demande En attente.
   d = { titre, nom, info, hint, qty, note, cartes (null si une seule ligne), destination (id), envoi (libelle du bouton) } */
function htmlFormulaireEntete(d) { return '<h2>' + esc(d.titre) + '</h2><p class="sub">' + esc(d.nom) + '</p>'; }
function htmlFormulaireCorps(d) {
  var dest = d.cartes ? '<div class="hint" style="margin:10px 0 4px">Destination : où la marchandise arrivera</div>' + d.cartes.map(function (c) { return htmlCarteLigne(c, c.id === d.destination, true); }).join('') : '';
  return (d.bandeau || '') + '<div class="qpan"><small id="qinfo">' + esc(d.info) + '</small>' + htmlSaisieQuantite({ moins: 'qm', champ: 'qq', plus: 'qp' }, d.qty, true, 'Quantité demandée') + '<p class="hint" id="qhint" style="text-align:center;margin:8px 0 0">' + esc(d.hint) + '</p></div>' +
    '<label class="fl"><span class="flab">Commentaire (facultatif)</span><input id="qc" autocomplete="off" placeholder="Pour qui, pour quand…" value="' + esc(d.note) + '"></label>' + dest;
}
function htmlFormulairePied(d) { return '<div class="row"><button type="button" class="btn cancel" id="qx">Fermer</button><button type="button" class="btn pri" id="qv">' + esc(d.envoi) + '</button></div>'; }
