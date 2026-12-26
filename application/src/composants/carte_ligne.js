/* Briques communes aux ecrans qui montrent des lignes de stock et une quantite (onglet Stock de la piece, destination d'une demande, reception) : HTML pur */
/* carte d'une ligne de stock : c = { id, em, mg, det, q, valeur (null si le role ne voit pas les prix) } ; cliquable = on peut la choisir (rond a gauche) */
function htmlCarteLigne(c, choisie, cliquable) {
  return '<div class="ld' + (cliquable ? ' pick' : '') + (choisie ? ' sel' : '') + '" data-l="' + esc(c.id) + '">' + (cliquable ? '<span class="rd' + (choisie ? ' on' : '') + '"></span>' : '') +
    '<div class="ti"><span><b>' + esc(c.em || '(sans emplacement)') + '</b> <small>· ' + esc(c.mg) + '</small></span>' + (c.det ? '<small>' + esc(c.det) + '</small>' : '') + '</div>' +
    '<div class="nb"><span class="q' + (c.q ? '' : ' z') + '">' + (c.q === null ? '<small>à compter</small>' : esc(fmt(c.q))) + '</span>' + (c.valeur !== null && c.valeur !== undefined ? '<small>' + esc(eur(c.valeur)) + '</small>' : '') + '</div></div>';
}
/* bloc − / nombre / + : ids = { moins, champ, plus } ; modifiable = false -> nombre en lecture seule, sans boutons */
function htmlSaisieQuantite(ids, valeur, modifiable, etiquette) {
  return '<div class="qrow2">' + (modifiable ? '<button type="button" class="btn" id="' + ids.moins + '" aria-label="Retirer">−</button>' : '') +
    '<input id="' + ids.champ + '" inputmode="decimal" autocomplete="off" value="' + esc(valeur) + '"' + (modifiable ? '' : ' readonly') + ' aria-label="' + esc(etiquette || 'Quantité') + '">' +
    (modifiable ? '<button type="button" class="btn" id="' + ids.plus + '" aria-label="Ajouter">+</button>' : '') + '</div>';
}
/* bloc − / nombre / + suivi de sa phrase d'info centree (meme presentation sur la piece et sur le transfert) ; phrase = HTML deja echappe */
function htmlQuantitePhrase(ids, valeur, modifiable, etiquette, phrase, idPhrase) {
  return htmlSaisieQuantite(ids, valeur, modifiable, etiquette) + '<small class="hint" id="' + idPhrase + '" style="display:block;text-align:center;margin:8px 0 0">' + phrase + '</small>';
}
