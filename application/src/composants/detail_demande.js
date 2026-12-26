/* Ecran d'une demande (HTML pur) : un seul composant pour les trois situations - a approuver (decide), a receptionner (receive), consultation.
   d = { x (demande), nomPiece, mode, qty, rest, cartes (null si une seule ligne), destination, motif, commentaire, peutCloturer, peutModifier } */
function htmlChampDemande(cls, libelle, valeur, aide) {
  return '<label class="fl"><span class="flab">' + esc(libelle) + '</span><input class="' + cls + '" value="' + esc(valeur) + '" placeholder="' + esc(aide) + '" autocomplete="off"></label>';
}
function htmlDetailEntete(d) {
  var x = d.x, nom = d.nomPiece;
  if (d.mode === 'receive') return '<div class="tl"><h2>Réception</h2><div class="sum"><span>Dem. <b>' + fmt(x.r.qty) + '</b></span><span>Reçu <b>' + fmt(x.got) + '</b></span><span>Reste <b>' + fmt(d.rest) + '</b></span></div></div><p class="sub">' + esc(nom) + ' · demande de ' + esc(aliasDe(x.r.by)) + '</p>';
  if (d.mode === 'decide') return '<h2>Demande de ' + esc(aliasDe(x.r.by)) + '</h2><p class="sub">' + esc(nom) + ' · ' + esc(dstr(x.r.t)) + (x.r.mods ? ' · modifiée ' + x.r.mods + ' fois' : '') + '</p>';
  return '<h2>Demande</h2><p class="sub">' + esc(nom) + ' · ' + esc(RQL[x.st]) + ((x.st === 'partielle' || x.st === 'recue' || x.st === 'cloturee') ? ' · ' + fmt(x.got) + ' reçues' : '') + (x.dec ? ' · par ' + esc(aliasDe(x.dec.by)) : '') + '</p>';
}
function htmlDetailCorps(d) {
  var x = d.x, edite = d.mode === 'receive' || d.mode === 'decide';
  var aide = d.mode === 'receive' ? 'reste à recevoir : ' + fmt(d.rest) : (d.mode === 'decide' ? 'demandé à l’origine : ' + fmt(x.r.qty) : (x.got ? 'déjà reçu : ' + fmt(x.got) : ''));
  var h = '<div class="qpan"><small>' + (d.mode === 'receive' ? 'Quantité reçue' : 'Quantité demandée') + '</small>' + htmlSaisieQuantite({ moins: 'rq_m', champ: 'rq_q', plus: 'rq_p' }, String(d.qty).replace('.', ','), edite, d.mode === 'receive' ? 'Quantité reçue' : 'Quantité demandée') + '<p class="hint" style="text-align:center;margin:8px 0 0">' + esc(aide) + '</p></div>';
  /* demande en cours : le MEME bandeau que sur l'ecran Piece (etat, quantite, destination, commentaire, motif) ; demande terminee : encadres separes */
  if (d.bandeau) h = d.bandeau + h;
  else {
    if (x.r.note) h += '<div class="fl ro"><span class="flab">Commentaire du demandeur</span><b>' + esc(x.r.note) + '</b></div>';
    if (x.dec && x.dec.motif) h += '<div class="fl ro" style="background:var(--bg);border-color:var(--line)"><span class="flab" style="background:var(--card)">Motif de la décision</span>' + esc(x.dec.motif) + '</div>';
  }
  if (d.cartes) h += '<div class="hint" style="margin:10px 0 4px">' + (d.mode === 'receive' ? 'Ranger dans' : 'Destination') + '</div>' + d.cartes.map(function (c) { return htmlCarteLigne(c, c.id === d.destination, d.mode === 'receive'); }).join('');
  if (x.recs.length) h += '<div class="hint" style="margin:12px 0 4px">Historique des réceptions</div>' + x.recs.map(function (m) { return '<div class="snap"><div><b>+' + esc(fmt(m.delta)) + '</b><small>' + esc(dstr(m.t)) + ' · ' + esc(aliasDe(m.by)) + (m.note ? ' · « ' + esc(m.note) + ' »' : '') + '</small></div></div>'; }).join('');
  return h;
}
function htmlDetailPied(d) {
  var fer = '<button type="button" class="btn cancel" id="rdx">Fermer</button>';
  if (d.mode === 'decide') return htmlChampDemande('rmot', 'Motif de la décision (facultatif)', d.motif, 'Utile si refus ou clôture') + '<button type="button" class="btn rwide" data-cs="1">Clôturer sans suite</button><div class="row">' + fer + '<button class="btn danger" data-rf="1" type="button">Refuser</button><button class="btn pri" data-ap="1" type="button">Approuver</button></div>';
  if (d.mode === 'receive') return htmlChampDemande('rcom', 'Commentaire de réception (facultatif)', d.commentaire, 'Bon de livraison, date de livraison…') + (d.peutCloturer ? '<button class="btn rwide" data-cl="1" type="button">Clôturer la demande</button>' : '') + '<div class="row">' + fer + '<button class="btn pri" data-rc="1" type="button">Réceptionner</button></div>';
  return '<div class="row">' + fer + (d.peutModifier ? '<button class="btn pri" data-ch="1" type="button">Modifier la demande</button>' : '') + '</div>';
}
