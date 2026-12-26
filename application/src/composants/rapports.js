/* Rapports (HTML pur) : le menu des rapports, les parametres et le resultat de « Valeur du stock », le pied de l'ecran */
var ICONES_RAPPORT = {
  commander: 'M3 8l9-4 9 4-9 4-9-4zM3 8v8l9 4 9-4V8M12 12v8',
  dormants: 'M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  valeur: 'M12 3v18M16.5 7.5C15.5 6.5 14 6 12 6c-2.5 0-4 1.2-4 3s1.5 2.6 4 3 4 1.2 4 3-1.5 3-4 3c-2 0-3.5-.5-4.5-1.5',
  ecarts: 'M4 7h10M4 12h16M4 17h7M18 5v4M16 7h4',
  motifs: 'M4 6h16M4 12h10M4 18h6',
  inventaires: 'M9 4h6v3H9zM7 5H5v15h14V5h-2M8.5 13.5l2.5 2.5 4.5-5',
  transferts: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  demandes: 'M3 8l9-4 9 4-9 4-9-4zM3 8v8l9 4 9-4',
  activite: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6'
};
function htmlRapportsEntete(titre, sous) { return '<h2>' + esc(titre) + '</h2><p class="sub">' + esc(sous) + '</p>'; }
/* menu : les rapports par groupe ; liste = rapports que le role peut ouvrir */
function htmlRapportsMenu(liste) { return htmlMenuCartes(liste, 'data-rp', ICONES_RAPPORT, '<p class="hint">Ton profil n\'a accès à aucun rapport.</p>', false); }
/* parametres de « Valeur du stock » : p = { date, max, raccourcis [[libelle, iso]], magasins [nom], magasin, vue } */
function htmlValeurParametres(p) {
  var vues = [['mag', 'Par magasin'], ['pie', 'Par article'], ['lig', 'Par ligne']];
  return '<label class="fl"><span class="flab">Valeur au</span>' + htmlChampDate('rpvd', p.date) + '</label>' +
    '<div class="seg4 dts" id="rpvsh">' + p.raccourcis.map(function (x) { return '<button type="button"' + (x[1] === p.date ? ' class="on"' : '') + ' data-d="' + esc(x[1]) + '">' + esc(x[0]) + '</button>'; }).join('') + '</div>' +
    '<label class="fl"><span class="flab">Magasin</span><select id="rpvm"><option value="">Tous les magasins</option>' + p.magasins.map(function (n) { return '<option' + (n === p.magasin ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label>' +
    '<div class="seg4 vues" id="rpvv">' + vues.map(function (x) { return '<button type="button"' + (x[0] === p.vue ? ' class="on"' : '') + ' data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
}
var LIMITE_VALEUR = 200;
function htmlBarreValeur(nom, val, base, suffixe) {
  var pc = base ? Math.round(val / base * 100) : 0;
  return '<div class="vbar"><div class="vt"><span>' + esc(nom) + '</span><span>' + eur(val) + '</span></div><div class="vb"><i style="width:' + pc + '%"></i></div><small>' + pc + ' % ' + suffixe + '</small></div>';
}
function htmlValeurDetail(R, p) {
  var mgf = p.magasin, plus = function (n, quoi) { return n > LIMITE_VALEUR ? '<p class="hint">' + (n - LIMITE_VALEUR) + ' autres ' + quoi + ' : voir l\'export Excel.</p>' : ''; };
  if (p.vue === 'pie') {
    var ps = R.pieces.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    return '<table class="rpt"><tr><th>Article</th><th>Qté</th><th>Prix</th><th>Valeur</th></tr>' + ps.slice(0, LIMITE_VALEUR).map(function (x) {
      return '<tr><td><b>' + esc(x.it.name) + '</b><br><small>' + esc(curOf(x.it)) + '</small></td><td>' + fmt(x.q) + '</td><td>' + eur(x.pr.p) + '</td><td>' + eur(x.v) + '</td></tr>';
    }).join('') + '</table>' + plus(ps.length, 'articles');
  }
  if (p.vue === 'lig') {
    var ls = R.lignes.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    return '<table class="rpt"><tr><th>Article / ligne</th><th>Qté</th><th>Valeur</th></tr>' + ls.slice(0, LIMITE_VALEUR).map(function (x) {
      return '<tr><td><b>' + esc(x.it.name) + '</b><br><small>' + esc(x.l.mg || DEFMAG) + (x.l.em ? ' · ' + esc(x.l.em) : '') + ' · ' + fmt(x.q) + ' × ' + eur(x.pr.p) + '</small></td><td>' + fmt(x.q) + '</td><td>' + eur(x.v) + '</td></tr>';
    }).join('') + '</table>' + plus(ls.length, 'lignes');
  }
  if (mgf) {
    var em = R.emp, ems = Object.keys(em).sort(function (a, b) { return em[b] - em[a]; });
    return '<div class="hint" style="margin:0 0 6px">Détail par emplacement de ce magasin</div>' + ems.map(function (k) { return htmlBarreValeur(k, em[k], R.tot, 'de ce magasin'); }).join('');
  }
  var mags = Object.keys(R.mag).sort(function (a, b) { return R.mag[b] - R.mag[a]; });
  return mags.map(function (m) { return htmlBarreValeur(m, R.mag[m], R.tot, 'de la valeur totale'); }).join('');
}
/* resultat : R = calculerValeur ; p = { date, magasin, vue, aujourdhui } ; ecart = valeur a la date - valeur d'aujourd'hui (null si la date est aujourd'hui) */
function htmlValeurResultat(R, p, ecart) {
  return '<div class="vcard"><small>Valeur totale · HT · au ' + esc(frDate(p.date)) + (p.magasin ? ' · ' + esc(p.magasin) : '') + '</small><div class="vbig">' + eur(R.tot) + '</div>' +
    '<small>quantité en stock × prix d\'achat ' + (p.aujourdhui ? 'actuel' : 'en vigueur à cette date') + ' de chaque produit' + (p.aujourdhui ? '' : ' (stock reconstitué avec le journal)') + '</small>' +
    (ecart === null ? '' : '<small style="display:block;margin-top:6px">Par rapport à aujourd\'hui : <b>' + (ecart > 0 ? '+' : '') + eur(ecart) + '</b></small>') + '</div>' +
    (R.sans ? '<p class="hint" style="margin:0 0 6px;color:#B35C00">' + R.sans + ' article(s) en stock sans prix d\'achat à cette date : ils ne sont pas comptés.</p>' : '') +
    htmlValeurDetail(R, p) + '<p class="hint">L\'export Excel contient toutes les lignes de stock' + (p.magasin ? ' de ce magasin' : '') + '.</p>';
}
/* pied selon l'ecran : menu (Fermer), par = parametres (Afficher le rapport), res = resultat (export, impression, et l'export CODE-BARRES.QUANTITE s'il y en a un) */
function htmlRapportsPied(mode, lot) {
  var b = function (id, t, classe) { return '<button type="button" class="btn' + (classe ? ' ' + classe : '') + '" id="' + id + '">' + t + '</button>'; };
  return '<div class="row" style="flex-wrap:wrap">' + b('rpx', 'Fermer', 'cancel') + (mode === 'par' ? b('rp2', 'Afficher le rapport', 'pri') : '') +
    (mode === 'res' || mode === 'valeur' ? b('rpe', 'Export Excel') + b('rpi', 'Imprimer / PDF') + (lot ? b('rpl', 'Export CODE-BARRES.QTÉ') : '') : '') + '</div>';
}
/* ----- rapports du journal (resultat de rapports_calculs.js) ----- */
function htmlCelluleRapport(c) {
  if (c && typeof c === 'object') return c.g !== undefined ? '<b>' + esc(c.g) + '</b>' : '<b>' + esc(c.t) + '</b>' + (c.s ? '<br><small>' + esc(c.s) + '</small>' : '');
  return esc(c);
}
function htmlTableauRapport(t) {
  return (t.titre ? '<h3 class="rpth">' + esc(t.titre) + '</h3>' : '') + '<table class="rpt"><tr>' + t.entetes.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' +
    t.lignes.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + htmlCelluleRapport(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
    (t.total ? '<tr>' + t.total.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' : '') + '</table>';
}
function htmlRapportResultat(res) {
  return '<p class="hint" style="margin:0 0 6px">' + esc(res.resume) + '</p>' +
    (res.tables.length ? res.tables.map(htmlTableauRapport).join('<p></p>') + (res.note ? '<p class="hint">' + esc(res.note) + '</p>' : '') : '<p>' + esc(res.vide) + '</p>');
}
/* parametres d'une periode : p = { d1, d2, lien (vrai si un repere existe), motifs (liste ou null), motif, dernierOption, dernier } */
function htmlParametresPeriode(p) {
  return '<div class="g2"><label class="fl"><span class="flab">Du</span>' + htmlChampDate('rpd1', p.d1, true) + '</label><label class="fl"><span class="flab">Au</span>' + htmlChampDate('rpd2', p.d2, true) + '</label></div>' +
    '<button type="button" class="btn" id="rpsr" style="width:100%;margin-top:10px">Depuis le dernier repère du système externe</button>' +
    (p.motifs ? '<label class="fl"><span class="flab">Motif</span><select id="rpmo"><option value="">Tous les motifs</option><option value="__none"' + (p.motif === '__none' ? ' selected' : '') + '>Sans motif</option><option value="Autre"' + (p.motif === 'Autre' ? ' selected' : '') + '>Autre</option>' +
      p.motifs.map(function (m) { return '<option' + (p.motif === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></label>' : '') +
    (p.dernierOption ? '<label class="lchk" style="margin-top:14px"><input type="checkbox" id="rpdern"' + (p.dernier ? ' checked' : '') + '> Dernier comptage de chaque ligne seulement</label>' : '');
}
/* parametres des ecarts : p = { reperes: [{ id, libelle }], choisi, tout } */
function htmlParametresEcarts(p) {
  return '<label class="fl"><span class="flab">Repère de départ</span><select id="rpsel">' +
    (p.reperes.length ? p.reperes.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === p.choisi ? ' selected' : '') + '>' + esc(x.libelle) + '</option>'; }).join('') : '<option value="">(aucun repère : marque d\'abord le système externe)</option>') + '</select></label>' +
    '<label class="lchk" style="margin-top:14px"><input type="checkbox" id="rpall"' + (p.tout ? ' checked' : '') + '> Afficher aussi les lignes sans écart</label>' +
    '<p class="hint" style="margin-top:10px">Les repères se marquent dans Administration &gt; Synchro (système externe).</p>';
}
