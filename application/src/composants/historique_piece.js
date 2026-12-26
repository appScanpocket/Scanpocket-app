/* Ecran « Historique des mouvements » d'une piece (HTML pur) : tri, puces de type (choix multiple avec « + »), une ligne par mouvement avec le stock apres */
function htmlHistoriqueEntete(it) { return '<h2>Historique des mouvements</h2><p class="sub">' + esc(it.name) + ' · ' + esc(it.code) + '</p>'; }
function htmlHistoriqueCorps() { return '<div class="sbar" id="hsbar" role="group" aria-label="Trier l\'historique"></div><div id="hfl" class="rfl"></div><p class="hint" id="hc" style="margin:0 0 6px"></p><div id="hl"></div>'; }
/* rows = lignesHistorique ; res = listerHistorique ; renvoie { barre, puces, compte, lignes } (HTML) */
function partiesHistorique(it, rows, res, tri, multiTri, multiType, libs) {
  var puces = [{ attrs: 'data-ht=""', cle: '', texte: 'Tout (' + rows.length + ')', on: !res.selection.length }].concat(HTYPES.filter(function (t) { return res.comptes[t[0]]; }).map(function (t) {
    return { attrs: 'data-ht="' + t[0] + '"', cle: t[0], texte: t[1] + ' (' + res.comptes[t[0]] + ')', on: res.selection.indexOf(t[0]) > -1 };
  })).concat([{ attrs: 'id="hfm" aria-pressed="' + multiType + '" title="Filtre multiple : chaque appui ajoute ou retire un type"', cle: '+', texte: '+', on: multiType }]);
  var compte = (res.selection.length ? res.liste.length + ' sur ' + rows.length : rows.length) + ' mouvement' + (rows.length > 1 ? 's' : '');
  var lignes = res.liste.map(function (x) {
    return '<div class="snap"><div><b>' + esc(texteMouvement(x.r, libs) + lgTag(it, x.r)) + '</b><small>' + esc(dstr(x.r.t)) + ' · ' + esc(aliasDe(x.r.by || '')) + '</small></div>' +
      (STK_T[x.r.type] || !x.r.type ? '<div class="gros">' + esc(fmt(x.apres)) + '</div>' : '<div class="hint">demande</div>') + '</div>';
  }).join('') + (res.selection.length ? '' : '<div class="snap"><div><b>Stock de départ</b><small>reprise du stock initial</small></div><div class="gros">' + esc(fmt(num(it.qty))) + '</div></div>');
  return { barre: htmlBarreTri(tri, multiTri, ['t', 'delta', 'by'], HLAB, 'data-hs', 'hsbm'), puces: htmlPuces(puces, ''), compte: compte, lignes: lignes };
}
function htmlHistoriquePied() { return '<div class="row"><button type="button" class="btn cancel" id="hx">Fermer</button></div>'; }
