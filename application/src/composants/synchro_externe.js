/* Ecran « Synchro (système externe) » (HTML pur) : dernier import, derniere mise a jour, bouton de marquage, historique des reperes */
function htmlRepereLigne(x, libelle) {
  return x ? libelle + ' : <b>' + esc(dateHeure(x.t)) + '</b>' + (x.file ? ' (' + esc(x.file) + (x.n ? ', ' + x.n + ' articles' : '') + ')' : '') + ' · ' + esc(aliasDe(x.by)) + (x.note ? ' · « ' + esc(x.note) + ' »' : '') : libelle + ' : <b>aucun</b>';
}
function htmlSynchroEntete() { return '<h2>Synchro (système externe)</h2><p class="sub">Les repères servent de point de départ au rapport « Écarts depuis un repère ».</p>'; }
function htmlSynchroCorps(reperes) {
  var historique = reperes.length ? reperes.map(function (x) {
    return '<div class="snap"><div><b>' + esc(LIBELLE_REPERE[x.kind] || x.kind) + '</b><small>' + esc(dateHeure(x.t)) + ' · ' + esc(aliasDe(x.by)) + (x.file ? ' · ' + esc(x.file) + (x.n ? ' (' + x.n + ')' : '') : '') + (x.note ? ' · ' + esc(x.note) : '') + '</small></div></div>';
  }).join('') : '<p class="hint">Aucun repère enregistré.</p>';
  return '<p id="rpi" style="font-size:14px;margin:0 0 10px">' + htmlRepereLigne(dernierRepere(reperes, 'import'), 'Dernier import du système externe') + '<br>' + htmlRepereLigne(dernierRepere(reperes, 'maj'), 'Dernière mise à jour du système externe') + '</p>' +
    '<button type="button" class="btn big" id="rpmaj">Marquer le système externe à jour</button>' +
    '<h3 class="phs">Historique des repères</h3>' + historique;
}
function htmlSynchroPied() { return '<div class="row"><button type="button" class="btn cancel" id="exx">Fermer</button></div>'; }
