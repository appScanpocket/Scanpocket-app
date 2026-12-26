/* Ecran « Nouvelle ligne » / « Modifier la ligne » de stock (HTML pur).
   d = { nouvelle, nom, l ({mg, em, cd, un, pe, lt}), qty (stock de depart, nouvelle ligne seulement), magasins, emplacements, verrouillee, peutRetirer } */
function htmlLigneEntete(d) { return '<h2>' + (d.nouvelle ? 'Nouvelle ligne' : 'Modifier la ligne') + '</h2><p class="sub">' + esc(d.nom) + '</p>'; }
/* sous un champ ; s = resultat de suggestionLigne : « Tu voulais dire X ? [Utiliser] » (une seule valeur), « Tu voulais dire : [X] [Y] » (plusieurs),
   « Déjà utilisés : [X] [Y] » (emplacement vide) ou « Nouvel emplacement » ; un appui sur une valeur la met dans le champ (liste propre a l'application : le navigateur ne tolere ni accents ni fautes) */
function htmlSuggestionLigne(champ, s) {
  var puce = function (v) { return '<button type="button" class="sugc" data-sug="' + champ + '" data-v="' + esc(v) + '">' + esc(v) + '</button>'; };
  if (s && s.liste && s.liste.length === 1) return '<div class="sugb">Tu voulais dire <b>' + esc(s.liste[0]) + '</b> ? <button type="button" data-sug="' + champ + '" data-v="' + esc(s.liste[0]) + '">Utiliser</button></div>';
  if (s && s.liste) return '<div class="sugb">Tu voulais dire : ' + s.liste.map(puce).join('') + '</div>';
  if (s && s.tout) return '<div class="sugb nouv tout">Déjà utilisés : ' + s.tout.map(puce).join('') + '</div>';
  if (s && s.nouveau) return '<div class="sugb nouv">Nouvel emplacement : il sera créé avec cette ligne.</div>';
  return '';
}
function htmlLigneCorps(d) {
  var l = d.l, verrou = d.verrouillee, titre = ' title="Verrouillé : cette ligne a du stock ou un historique. Pour déplacer du stock, utilise Transférer."';
  var mags = d.magasins.map(function (n) { return '<option' + (n === (l.mg || DEFMAG) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
  var champ = function (id, lib, v) { return '<label class="fl"><span class="flab">' + lib + '</span><input id="' + id + '" value="' + esc(v || '') + '" autocomplete="off"></label>'; };
  return (d.nouvelle ? '<div class="qpan"><small>Stock de départ de la nouvelle ligne</small>' + htmlSaisieQuantite({ moins: 'nlm', champ: 'nlq', plus: 'nlp' }, d.qty, true, 'Stock de départ') + '</div>' : '') +
    '<label class="fl"><span class="flab">Magasin</span><select id="lmg"' + (verrou ? ' disabled' + titre : '') + '>' + mags + '</select></label>' +
    '<label class="fl"><span class="flab">Emplacement</span><input id="lem" value="' + esc(l.em || '') + '" autocomplete="off" placeholder="tape ou choisis ci-dessous"' + (verrou ? ' readonly' + titre : '') + '></label>' +
    '<div id="sug_em">' + htmlSuggestionLigne('em', (d.sugg || {}).em) + '</div>' +
    '<details style="margin-top:10px"' + ((l.cd || l.un || l.pe || l.lt) ? ' open' : '') + '><summary style="cursor:pointer;color:var(--mute)">Conditionnement, unité, péremption, lot</summary>' +
    '<div class="g2">' + champ('lcd', 'Conditionnement', l.cd) + champ('lun', 'Unité', l.un) + '<label class="fl"><span class="flab">Péremption</span>' + htmlChampDate('lpe', l.pe) + '</label>' + champ('llt', 'N° de lot', l.lt) + '</div>' +
    ['cd', 'un', 'lt'].map(function (k) { return '<div id="sug_' + k + '">' + htmlSuggestionLigne(k, (d.sugg || {})[k]) + '</div>'; }).join('') + '</details>' +
    (!d.nouvelle && d.peutRetirer ? '<div class="row" style="margin-top:16px"><button type="button" class="btn danger" id="lrm">Retirer cette ligne</button></div>' : '');
}
function htmlLignePied(d) { return '<div class="row"><button type="button" class="btn cancel" id="lx">Fermer</button><button type="button" class="btn pri" id="lok">' + (d.nouvelle ? 'Ajouter la ligne' : 'Valider la ligne') + '</button></div>'; }
