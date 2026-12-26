/* Ecran « Photos » de l'Administration (HTML pur) : le menu (reglage, export/import, entretien) et la vue « travail » d'une operation en masse (message, barre de progression) */
function htmlPhotosEntete(titre) { return '<h2>' + esc(titre) + '</h2><p class="sub">Réglage, export, import et entretien des photos des articles.</p>'; }
/* d = { actif, admin (peut tout regler), droitPhoto, info } */
function htmlPhotosMenu(d) {
  var titre = function (t) { return '<h3 class="phs">' + esc(t) + '</h3>'; }, bouton = function (id, t, danger) { return '<button type="button" class="btn' + (danger ? ' danger' : '') + '" id="' + id + '" style="flex:1 1 45%">' + esc(t) + '</button>'; };
  return titre('Photos des articles') +
    (d.admin ? '<label class="lchk" style="margin:0 0 8px"><input type="checkbox" id="phOn"' + (d.actif ? ' checked' : '') + '> Activer les photos (SuperUser et Admin peuvent en ajouter)</label>' : '<p class="hint">Photos ' + (d.actif ? 'activées' : 'désactivées') + ' (réglage des Admin).</p>') +
    (d.actif && d.droitPhoto ? titre('Export et import') + '<div class="row" style="flex-wrap:wrap">' + bouton('phExp', 'Exporter les photos (ZIP)') + bouton('phImp', 'Importer des photos ou un ZIP') + bouton('phImpD', 'Importer un dossier') + '</div>' +
      '<p class="hint" style="margin:6px 0 0">Le nom de chaque fichier doit être le code-barres de l\'article (ou sa référence), par exemple 3181202259138427.jpg.</p>' +
      '<input type="file" id="phIf" accept="image/*,.zip" multiple hidden><input type="file" id="phId" webkitdirectory multiple hidden>' : '') +
    (d.droitPhoto ? titre('Entretien') + '<div class="row" style="flex-wrap:wrap">' + bouton('phCount', 'Compter les photos') + (d.admin ? bouton('phAll', 'Supprimer toutes les photos', true) : '') + '</div>' +
      (d.admin ? '<div class="row" style="flex-wrap:wrap;margin-top:8px">' + bouton('phOrph', 'Nettoyer les photos orphelines') + '</div>' : '') : '') +
    '<p class="hint" id="phInfo" style="margin:10px 0 0">' + esc(d.info || '') + '</p>';
}
/* vue « travail » : t = { html, max, val, statut, avecBarre } */
function htmlPhotosTravail(t) {
  return '<div id="phbb">' + t.html + '</div><progress id="phbp" value="' + (t.val || 0) + '" max="' + (t.max || 1) + '" style="width:100%;' + (t.avecBarre ? '' : 'display:none') + '"></progress><p class="hint" id="phbs">' + esc(t.statut || '') + '</p>';
}
/* pied : en menu, Fermer ; en travail, Fermer (ou Arreter pendant l'operation) et le bouton de lancement s'il y en a un */
function htmlPhotosPied(vue, t) {
  if (vue === 'menu') return '<div class="row"><button type="button" class="btn cancel" id="phx">Fermer</button></div>';
  return '<div class="row"><button type="button" class="btn cancel" id="phbx">' + (t.occupe ? 'Arrêter' : 'Retour') + '</button>' + (t.go ? '<button type="button" class="btn pri" id="phbgo">' + esc(t.go) + '</button>' : '') + '</div>';
}
function htmlOrphelines(o0, nt) {
  return '<p><b>' + o0 + '</b> photo(s) n\'ont plus aucun article. <b>' + nt + '</b> photo(s) appartiennent à des articles qui sont dans la Corbeille.</p>' +
    (nt ? '<label class="lchk"><input type="checkbox" id="phOrTr"> Supprimer aussi les photos des articles de la Corbeille (' + nt + ')</label>' : '') +
    '<p class="hint">Les fiches ne sont pas touchées. Assure-toi que la synchro est à jour avant de supprimer.</p>';
}
function htmlImportPhotos(r, lues, ignorees) {
  return '<p><b>' + lues + '</b> image(s) lue(s)' + (ignorees ? ' (' + ignorees + ' fichier(s) ignoré(s))' : '') + ' : <b>' + r.toutes.length + '</b> reconnue(s), <b>' + r.inconnues.length + '</b> inconnue(s)' + (r.doublons ? ', ' + r.doublons + ' doublon(s)' : '') + '.</p>' +
    '<label class="lchk"><input type="radio" name="phmode" value="new" checked> Seulement les nouvelles (' + r.nouvelles.length + ')</label>' +
    '<label class="lchk"><input type="radio" name="phmode" value="all"> Nouvelles et remplacer les photos existantes (' + r.toutes.length + ', dont ' + r.remplacees + ' déjà en place)</label>' +
    (r.inconnues.length ? '<p class="hint">Inconnues : ' + esc(r.inconnues.slice(0, 8).join(', ')) + (r.inconnues.length > 8 ? '… (' + (r.inconnues.length - 8) + ' autres)' : '') + '</p><button type="button" class="btn" id="phUnk">Télécharger la liste des inconnues</button>' : '');
}
