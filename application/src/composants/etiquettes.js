/* Ecran « Etiquettes » (HTML pur) : choix des pieces (avec l'interrupteur « tout cocher »), reglages, apercu, et l'etiquette elle-meme */
function svgCodeBarres(o) {
  var q = o.quiet, n = o.bits.length, W = n + 2 * q, p = '', i = 0, j;
  while (i < n) { if (o.bits.charAt(i) === '1') { j = i; while (j < n && o.bits.charAt(j) === '1') j++; p += 'M' + (q + i) + ' 0h' + (j - i) + 'v1h-' + (j - i) + 'z'; i = j; } else i++; }
  return '<svg viewBox="0 0 ' + W + ' 1" preserveAspectRatio="none" style="width:100%;height:100%;display:block" shape-rendering="geometricPrecision"><path d="' + p + '" fill="#000"/></svg>';
}
/* une etiquette ; pos = coins de coupe dessines par cette etiquette (tous par defaut, pour l'apercu) */
function htmlEtiquette(it, cfg, pos) {
  pos = pos || { tl: 1, tr: 1, bl: 1, br: 1 };
  var b = codeBarres(curOf(it)), bd = (cfg.bd === 'none' || cfg.bd === 'crop') ? 'border:.2mm solid transparent;' : (cfg.bd === 'gray' ? 'border:.2mm solid #ddd;' : ''), s = [];
  var h = '<div class="lab" style="' + bd + 'width:' + cfg.w + 'mm;height:' + cfg.h + 'mm">';
  if (cfg.bd === 'crop') h += '<svg class="lcm" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + (pos.tl ? 'M0 0h4M0 0v10' : '') + (pos.tr ? 'M100 0h-4M100 0v10' : '') + (pos.bl ? 'M0 100h4M0 100v-10' : '') + (pos.br ? 'M100 100h-4M100 100v-10' : '') + '" stroke="#000" stroke-width="0.8" vector-effect="non-scaling-stroke" fill="none"/></svg>';
  if (cfg.nom) h += '<div class="lt">' + esc(it.name) + '</div>';
  if (cfg.ref && it.ref) s.push('réf. ' + esc(it.ref));
  if (cfg.emp && it.loc) s.push(esc(it.loc));
  if (s.length) h += '<div class="ls">' + s.join(' · ') + '</div>';
  h += b ? '<div class="lb">' + svgCodeBarres(b) + '</div><div class="lcd">' + esc(b.txt) + '</div>' : '<div class="lcd">' + esc(curOf(it)) + ' (code non imprimable)</div>';
  return h + '</div>';
}
function htmlEtiquettesEntete() { return '<h2>Étiquettes</h2><p class="sub">Imprimer les codes-barres des articles (page A4).</p>'; }
/* partie fixe du formulaire (dessinee une fois, pour ne pas perdre la saisie) : cfg = reglages valides */
function htmlEtiquettesCorps(cfg, mode) {
  var radio = function (v, t) { return '<label class="lchk"><input type="radio" name="labm" value="' + v + '"' + (mode === v ? ' checked' : '') + '> ' + t + '</label>'; };
  var coche = function (id, t, on) { return '<label class="lchk"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + t + '</label>'; };
  var bd = [['none', 'Aucun (le plus sûr)'], ['crop', 'Repères de coupe aux coins'], ['dash', 'Pointillé (à tester au scan)'], ['gray', 'Gris clair (à tester au scan)']];
  return '<p class="hint" style="margin:0 0 4px">Quels articles imprimer ?</p><div id="labm" class="lmodes">' + radio('all', 'Tous les articles') + radio('flt', 'Celles de ma recherche actuelle') + radio('made', 'Seulement les codes fabriqués (200 / 210 / 220)') + radio('man', 'Une sélection que je coche moi-même') + '</div>' +
    '<input id="labs" type="search" placeholder="Filtrer la liste" aria-label="Filtrer la liste">' +
    '<div id="labtout"></div><div id="labl"></div><p class="hint" id="labc" style="margin:0 0 6px"></p>' +
    '<label class="fl"><span class="flab">Exemplaires par article (sauf si précisé dans la liste)</span><input id="labn" inputmode="numeric" value="' + cfg.n + '"></label>' +
    '<p class="hint" style="margin:14px 0 2px">Sur l\'étiquette (le code-barres est toujours imprimé)</p><div class="lopts">' + coche('labnom', 'Nom', cfg.nom) + coche('labref', 'Référence', cfg.ref) + coche('labemp', 'Emplacement', cfg.emp) + '</div>' +
    '<div class="row" style="flex-wrap:nowrap"><label class="fl"><span class="flab">Largeur (mm)</span><input id="labw" inputmode="numeric" value="' + cfg.w + '"></label><label class="fl"><span class="flab">Hauteur (mm)</span><input id="labh" inputmode="numeric" value="' + cfg.h + '"></label><label class="fl"><span class="flab">Colonnes</span><input id="labcol" inputmode="numeric" value="' + cfg.cols + '"></label></div>' +
    '<label class="fl"><span class="flab">Trait autour de l\'étiquette</span><select id="labbd">' + bd.map(function (x) { return '<option value="' + x[0] + '"' + (cfg.bd === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' +
    '<p class="hint" id="labt" style="margin:8px 0 4px;color:var(--bad);font-weight:600"></p><button type="button" class="btn" id="labfix" style="display:none;margin-bottom:6px">Ajuster la largeur</button>' +
    '<p class="hint" style="margin:8px 0 2px">Aperçu</p><div id="labv" style="overflow:auto;padding:4px 0"></div>';
}
/* l'interrupteur « tout cocher » (sur les pieces visibles) : etat = rien | partiel | tout ; n = nombre de pieces visibles */
function htmlToutCocher(etat, n) {
  return '<label class="ltout"><input type="checkbox" id="lab_tout"' + (etat === 'tout' ? ' checked' : '') + (etat === 'partiel' ? ' data-partiel="1"' : '') + (n ? '' : ' disabled') + '> ' + (etat === 'tout' ? 'Tout décocher' : 'Tout cocher') + ' <small>(' + n + ' article' + (n > 1 ? 's' : '') + ' affiché' + (n > 1 ? 's' : '') + ')</small></label>';
}
function htmlListeEtiquettes(rows, sel, nb, defaut) {
  return rows.map(function (i) {
    return '<label class="snap lrow"><input type="checkbox" data-c="' + esc(i.code) + '"' + (sel[i.code] ? ' checked' : '') + '><span style="flex:1;min-width:0"><b>' + esc(i.name) + '</b><small>' + esc(curOf(i)) + (i.ref ? ' · ' + esc(i.ref) : '') + '</small></span>' +
      '<input data-n="' + esc(i.code) + '" inputmode="numeric" placeholder="' + esc(String(defaut)) + '" value="' + esc(nb[i.code] || '') + '"></label>';
  }).join('') || '<p class="hint" style="padding:8px">Aucun article.</p>';
}
function htmlEtiquettesPied(peutImprimer) { return '<div class="row"><button type="button" class="btn cancel" id="labx">Fermer</button><button type="button" class="btn pri" id="labp"' + (peutImprimer ? '' : ' disabled') + '>Imprimer</button></div>'; }
