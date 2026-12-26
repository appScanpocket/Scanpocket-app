/* Ecran « Journal des mouvements » (HTML pur) : filtres (dessines une fois), liste par pages, pied avec les exports */
function htmlJournalEntete() { return '<h2>Journal des mouvements</h2><p class="sub">Tous les mouvements (les plus récents d\'abord).</p>'; }
function htmlJournalFiltres() {
  return '<div class="g2"><label class="fl"><span class="flab">Du</span>' + htmlChampDate('jd1', '') + '</label><label class="fl"><span class="flab">Au</span>' + htmlChampDate('jd2', '') + '</label></div>' +
    '<label class="fl"><span class="flab">Article (code ou nom)</span><input id="jp" autocomplete="off"></label>' +
    '<label class="fl"><span class="flab">Personne</span><input id="ju" autocomplete="off"></label>' +
    '<label class="fl"><span class="flab">Type</span><select id="jt">' + TYPES_JOURNAL.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select></label>' +
    '<p class="hint" id="jc" style="margin:12px 0 6px"></p><div id="jl"></div>';
}
/* rows = lignes filtrees ; montrees = nombre affiche ; libs = libellesDemandes */
function htmlJournalListe(rows, montrees, trouver, libs) {
  return rows.slice(0, montrees).map(function (r) {
    var it = trouver(r.code);
    /* meme ligne qu'a l'accueil (« Mes dernieres taches ») : type (nn) [— motif], nom de l'article, date · utilisateur ; icone a droite, aucune action au toucher */
    return '<div class="snap jr"><div><b>' + esc(titreMouvement(r, libs)) + '</b><b>' + esc(it ? it.name : r.code) + '</b><small>' + esc(dstr(r.t)) + ' · ' + esc(aliasDe(r.by || '')) + '</small></div><span class="drt">' + svgMouvement(groupeMouvement(r)) + '</span></div>';
  }).join('') || '<p class="hint">Aucun mouvement.</p>';
}
function htmlJournalPied(encore) {
  return '<div class="row" style="flex-wrap:wrap">' + (encore ? '<button type="button" class="btn" id="jmore" style="flex:1 1 100%">Afficher plus</button>' : '') +
    '<button type="button" class="btn" id="jcsv" style="flex:1">Export Excel</button><button type="button" class="btn" id="jlot" style="flex:1" title="Fichier texte : une ligne par code-barres, au format CODE-BARRES.QUANTITÉ">Export lot</button></div>' +
    '<div class="row"><button type="button" class="btn cancel" id="jx">Fermer</button></div>';
}
