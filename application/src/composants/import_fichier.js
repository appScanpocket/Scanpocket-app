/* Ecran « Importer un fichier » (HTML pur) : l'apercu de l'analyse (textes calcules par messagesImport) et les options.
   d = { fichier, resume, colonnes, avertissements, stock, voitPrix, nPx, garder, externe, codes, prix, peutImporter } */
function htmlImportEntete(fichier) { return '<h2>Importer un fichier</h2><p class="sub">' + esc(fichier || '') + '</p>'; }
function htmlImportCorps(d) {
  var coche = function (id, texte, on, visible) { return visible === false ? '' : '<label class="lchk" style="margin-top:8px"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + texte + '</label>'; };
  return '<p id="pvm" style="margin:0 0 8px;font-weight:600;white-space:pre-line">' + esc(d.resume) + '</p>' +
    '<p class="hint" id="pvi" style="margin:0 0 8px;white-space:pre-line">' + esc(d.colonnes) + '</p>' +
    '<p id="pvw" style="margin:0 0 8px;color:var(--bad);font-weight:600;white-space:pre-line">' + esc(d.avertissements) + '</p>' +
    coche('pvq', 'Ne pas modifier le stock des articles déjà présents', d.garder) +
    coche('pvx', 'Ce fichier vient du système externe (enregistrer le repère)', d.externe, d.peutRepere) +
    coche('pvc', 'Appliquer les changements de code-barres', d.codes) +
    coche('pvpx', 'Importer aussi les prix : ' + d.nPx + " produit(s) ont un prix d'achat dans le fichier (moyenne pondérée par les quantités, à partir d'aujourd'hui).", d.prix, d.voitPrix && d.nPx > 0 && d.peutPrix) +
    '<p class="hint" id="pvs" style="margin:12px 0 0">' + esc(d.stock) + '</p>';
}
function htmlImportPied(peutImporter) { return '<div class="row"><button type="button" class="btn cancel" id="pvn">Annuler</button><button type="button" class="btn pri" id="pvo"' + (peutImporter ? '' : ' disabled') + '>Importer</button></div>'; }
