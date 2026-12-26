/* Ecran Piece, onglet Produit (HTML pur) : les MEMES champs en consultation (lecture seule), en modification et en creation (modifiables).
   d = { mode, vals, maj, photo (data URL, '' ou null), photoActive, droitPhoto, prixVisible, prixModifiable, prix: {en: {p, d}|null} } */
var ICONES_PRODUIT = {
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.2"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  corbeille: '<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 9.5v5M10.5 9.5v5M13 9.5v5M15.5 9.5v5"/>',
  autre: '<path d="M3.5 7v10M6 7v10M8.5 7v10M11 7v10M13.5 7v10"/><path d="M18 9v6M15 12h6"/>',
  code200: '<path d="M3 7v10M5.5 7v10M8 7v10M10.5 7v10"/><text x="12.5" y="15.5" font-size="8.5" font-weight="700" fill="currentColor" stroke="none" font-family="Arial,sans-serif">200</text>'
};
function htmlIconeProduit(id, icone, titre, couleur) {
  return '<button type="button" class="ibt" id="' + id + '" title="' + esc(titre) + '" style="color:' + couleur + '"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONES_PRODUIT[icone] + '</svg></button>';
}
/* petit code-barres du code actuel, a cote de la photo (consultation) ; un appui l'agrandit pour le scanner. Vide si le code ne peut pas etre dessine. */
function htmlMiniCodeBarres(code) {
  var b = code ? codeBarres(code) : null; if (!b) return '';
  return '<button type="button" class="bcmini" id="pbc" aria-label="Agrandir le code-barres" title="Agrandir le code-barres"><span class="bcm">' + svgCodeBarres(b) + '</span><small>' + esc(b.txt) + '</small></button>';
}
function htmlChamp(id, libelle, valeur, modifiable, extra) {
  return '<label class="fl"><span class="flab">' + esc(libelle) + '</span><input id="' + id + '" value="' + esc(valeur) + '"' + (modifiable ? '' : ' readonly') + (extra || '') + ' autocomplete="off"></label>';
}
/* section repliable « Classement et fournisseur » : categorie, sous-categorie, famille, fournisseur ; le resume reste visible replie */
function htmlClassement(v, sugg, edit) {
  var resume = resumeClassement(v), id = { cat: 'pf_cat', sc: 'pf_sc', fam: 'pf_fam', fo: 'pf_fo' };
  if (!edit && !resume) return '';
  return '<details id="pf_classement"><summary>Classement et fournisseur ' + (resume ? '<b>(renseigné)</b> · ' + esc(resume) : '<b>(non renseigné)</b>') + '</summary>' +
    CLASSEMENT.map(function (f) {
      /* modification : valeurs deja utilisees proposees sous le champ (liste propre a l'application, tolerante aux accents et aux fautes) ; la liste complete n'apparait que dans le champ actif */
      return edit ? '<div class="sgw"><label class="fl"><span class="flab">' + CLASSEMENT_LIB[f] + '</span><input id="' + id[f] + '" value="' + esc(v[f]) + '" maxlength="60" autocomplete="off"></label><div id="sug_' + id[f] + '">' + htmlSuggestionLigne(f, suggestionLigne(f, v[f], (sugg || {})[f])) + '</div></div>'
        : (String(v[f] || '').trim() ? htmlChamp(id[f], CLASSEMENT_LIB[f], v[f], false) : '');
    }).join('') + '</details>';
}
function htmlOngletProduit(d) {
  var v = d.vals, edit = d.mode !== 'consultation', creation = d.mode === 'creation';
  var photo = '', mini = edit ? '' : htmlMiniCodeBarres(v.code);   /* consultation : le code-barres a cote de la photo */
  if (d.photoActive) {
    photo = '<div class="phrow" style="margin:6px 0 0"><div id="pph">' + (d.photo ? '<img id="pphi" alt="Photo de l’article" src="' + esc(d.photo) + '">' : (edit ? '<span class="hint">Pas de photo</span>' : '')) + '</div>' +
      (edit && d.droitPhoto ? '<div class="phb">' + htmlIconeProduit('pb_camera', 'camera', 'Prendre une photo', '#14213D') + htmlIconeProduit('pb_image', 'image', 'Choisir une image', '#14213D') + (d.photo ? htmlIconeProduit('pb_retirer', 'corbeille', 'Retirer la photo', '#D64545') : '') + '</div>' : mini) + '</div>' +
      (edit && d.droitPhoto ? '<input type="file" id="pph_c" accept="image/*" capture="environment" hidden><input type="file" id="pph_g" accept="image/*" hidden>' : '');
  } else if (mini) photo = '<div class="phrow" style="margin:6px 0 0;justify-content:flex-end">' + mini + '</div>';
  var codes = '<div class="bcrow"><label class="fl" style="flex:1 1 0;min-width:0"><span class="flab">Code-barres (actuel)</span><input id="pf_code" value="' + esc(v.code) + '"' + (edit ? '' : ' readonly') + ' autocomplete="off"></label>' +
    (edit ? htmlIconeProduit('pb_scan', 'scan', 'Scanner le code-barres actuel', '#2E7DBA') + htmlIconeProduit('pb_autre', 'autre', 'Scanner un autre code reconnu pour le même article', '#2E9E5B') + htmlIconeProduit('pb_200', 'code200', 'Proposer le prochain code interne libre (200…)', '#F97316') : '') + '</div>';
  /* zone de la camera pour scanner un code directement dans le champ (cachee tant qu'on ne scanne pas) */
  codes += '<div id="preader" style="display:none;margin-bottom:8px"></div><div class="row" id="psrow" style="display:none;margin-top:0"><button type="button" class="btn" id="psx">Arrêter le scan</button></div>';
  var nAlts = String(v.alts).split(/[,;]/).filter(function (x) { return x.trim(); }).length;
  var alts = '<details><summary>Autres codes-barres reconnus au scan ' + (nAlts ? '<b>(' + nAlts + ')</b>' : '<small>(aucun)</small>') + '</summary>' +
    (edit ? '<label class="fl"><span class="flab">Séparés par des virgules</span><input id="pf_alts" value="' + esc(v.alts) + '" autocomplete="off"></label>' : (nAlts ? '<p class="hint" style="margin:6px 0 0">' + esc(String(v.alts).split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean).join(' · ')) + '</p>' : '')) + '</details>';
  var texte = function (id, titre, valeur) {
    return '<details><summary>' + titre + ' ' + (String(valeur).trim() ? '<b>(renseignée)</b>' : (edit ? '' : '')) + '</summary>' +
      (edit ? '<textarea id="' + id + '" rows="4" maxlength="2000" autocomplete="off">' + esc(valeur) + '</textarea>' : (String(valeur).trim() ? '<p class="hint" style="white-space:pre-line;margin:6px 0 0">' + esc(valeur) + '</p>' : '')) + '</details>';
  };
  var classement = htmlClassement(v, d.sugg || {}, edit);
  var prix = '';
  if (d.prixVisible) {
    var pa = d.prix && d.prix.en;
    var pm = d.prixModifiable;
    prix = '<details><summary>Prix ' + (pa ? '<b>(renseigné)</b> · ' + esc(eur(pa.p)) + ' HT depuis le ' + esc(frDate(pa.d)) : '<b>(non renseigné)</b>') + '</summary>' +
      ((pa || pm) ? '<div class="g2">' + htmlChamp('pf_pa', 'Prix d\'achat (€ HT)', v.pa, pm) + (pm ? '<label class="fl"><span class="flab">À partir du</span>' + htmlChampDate('pf_pd', v.pd) + '</label>' : htmlChamp('pf_pd', 'À partir du', v.pd ? frDate(v.pd) : '', false)) +
        htmlChamp('pf_pv', 'Prix de vente (€ HT)', v.pv, pm) + htmlChamp('pf_tva', 'TVA (%)', v.tva, pm) + '</div>' : '') +
      (d.prixCalc ? '<div class="row" style="margin-top:10px;align-items:center;flex-wrap:nowrap"><span class="hint" id="pf_calc" style="margin:0;flex:1">' + esc(d.prixCalc) + '</span><button type="button" class="btn" id="pf_hist" style="flex:0 0 auto;min-height:38px;padding:6px 12px">Historique (' + d.nbPrix + ')</button></div>' : '') + '</details>';
  }
  return photo + codes + alts + htmlChamp('pf_ref', 'Référence', v.ref, edit) + htmlChamp('pf_name', 'Nom', v.name, edit) +
    '<div class="g2">' + htmlChamp('pf_mn', 'Seuil de commande', v.mn, edit, ' inputmode="decimal"') + htmlChamp('pf_tg', 'Niveau cible', v.tg, edit, ' inputmode="decimal"') + '</div>' +
    texte('pf_desc', 'Description', v.desc) + classement + prix + texte('pf_note', 'Note', v.note) +
    (creation || !d.maj ? '' : '<p class="hint" style="margin:8px 0 0">Mis à jour le ' + esc(dstr(d.maj)) + '</p>');
}
