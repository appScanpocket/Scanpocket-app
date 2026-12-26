/* Ecran « Bon de livraison » (Labo, essai) en HTML pur : en-tete, corps (photo, fichier, etat, vignette, interrupteur des details, resultat), pied, une page lue (identification, articles a deux lignes, resume, controle).
   Les noms de classe commencent par bl-. Les modeles (m) sont calcules par ecrans\bon_livraison.js ; aucun montant n'est ecrit quand m.prix est faux. */
function htmlBlEntete() { return '<h2>Bon de livraison</h2><p class="sub">Labo · lecture d\'un bon, rien n\'est enregistré ni envoyé</p>'; }
function htmlBlCorps(prix) {
  return '<p class="hint bl-conseil"><b>Avant la photo :</b> bon posé à plat, bonne lumière (sans reflet), tout le tableau dans le cadre.</p>' +
    '<div class="row bl-actions"><button type="button" class="btn pri" id="blphoto">Photographier le BL</button><button type="button" class="btn" id="blfichier">Choisir un fichier</button></div>' +
    '<input type="file" id="blinp1" class="bl-cache" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true"><input type="file" id="blinp2" class="bl-cache" accept="image/*,.pdf,application/pdf" tabindex="-1" aria-hidden="true">' +
    '<div class="bl-etatw">' + htmlBlScan() + '<p class="bl-etat" id="bletat" role="status" aria-live="polite">Chargement du moteur de lecture…</p></div>' +
    '<div class="bl-vig" id="blvig" hidden><div id="blvigc"></div></div>' +
    '<label class="bl-sw"><input type="checkbox" id="bldet"><span class="bl-sw-i" aria-hidden="true"></span><span>Afficher les détails (' + (prix ? 'PU, remise, montant, confiance' : 'confiance') + ')</span></label>' +
    '<div id="blsortie" class="bl-sortie"></div><p class="hint bl-version" id="blver"></p>';
}
/* petit code-barres (code 128 stylise) balaye par un filet jaune, pendant l'analyse : animation CSS (transform seulement), absente si l'utilisateur a demande moins de mouvement */
function htmlBlScan() {
  var barres = [[2, 2], [6, 1], [9, 3], [14, 1], [17, 2], [21, 1], [24, 3], [29, 2], [33, 1], [36, 2], [40, 3], [45, 1], [48, 2], [52, 1], [55, 3], [60, 2]];
  return '<span class="bl-scan" id="blscan" hidden aria-hidden="true"><svg viewBox="0 0 64 40" preserveAspectRatio="none" focusable="false">' +
    barres.map(function (b) { return '<rect x="' + b[0] + '" y="4" width="' + b[1] + '" height="32" fill="#14213D"/>'; }).join('') + '</svg><i></i></span>';
}
function htmlBlPied() { return '<div class="row"><button type="button" class="btn cancel" id="blx">Fermer</button></div>'; }
/* agrandissement du document lu (fenetre a part, au-dessus de l'ecran) */
function htmlBlAgrandi() { return '<div class="bl-agr-h"><button type="button" class="btn" id="blagrx">Fermer</button></div><div id="blagrc" class="bl-agr-c"></div>'; }

var BL_ICONES = {
  ok: ['D\'accord', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'], no: ['Pas d\'accord', '<path d="M6 6l12 12M18 6L6 18"/>'], rechercher: ['Rechercher', '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>'],
  annuler: ['Annuler', '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/>'],
  confiance: ['Confiance : reconnaître cette référence à l\'avenir', '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M8.8 12l2.4 2.4 4-4.4"/>']
};
function htmlBlIcone(act) {
  var i = BL_ICONES[act];
  return '<button type="button" class="bl-ic" data-act="' + act + '" title="' + esc(i[0]) + '" aria-label="' + esc(i[0]) + '"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + i[1] + '</svg></button>';
}
var BL_BARRE = ['ok', 'no', 'rechercher', 'annuler', 'confiance'];
function htmlBlValeur(v) { return v != null && v !== '' ? esc(v) : '<span class="hint">non lu</span>'; }
function htmlBlIdentification(m) {
  var champs = m.ident;
  return '<div class="bl-ident"><div class="bl-cadre"><b>Détecté</b>' +
    champs.map(function (c) { return '<div class="bl-idr"><span>' + esc(c.l) + '</span><span class="bl-idv">' + htmlBlValeur(c.v) + '</span></div>'; }).join('') +
    '<span class="hint bl-idnote">Texte lu tel quel (lecture seule)</span></div>' +
    '<div class="bl-cadre bl-gest"><b>Gestionnaire</b>' +
    champs.map(function (c) { return '<div class="bl-idr"><span>' + esc(c.l) + '</span><input type="text" data-champ="' + esc(c.k) + '" value="' + esc(c.v == null ? '' : c.v) + '" aria-label="' + esc(c.l) + '" autocomplete="off"></div>'; }).join('') +
    '<span class="hint bl-idnote">Pré-rempli, modifiable (rien enregistré)</span></div></div>';
}
/* tableau de controle, toujours visible : quantites et nombre de lignes (c.quant), puis soit les montants (droit prix), soit un voyant sans montant */
function htmlBlControle(c) {
  var voy = function (v, t) { return '<span class="bl-v bl-' + v + '"></span>' + esc(t); };
  var ligne = function (label, som, lu, ecart, v, t) { return '<tr><td>' + esc(label) + '</td><td class="n">' + esc(som) + '</td><td class="n">' + esc(lu) + '</td><td class="n">' + esc(ecart) + '</td><td>' + voy(v, t) + '</td></tr>'; };
  var h = '<table class="bl-ctl"><thead><tr><th></th><th class="n">Somme calculée des lignes</th><th class="n">Total lu</th><th class="n">Écart</th><th>Voyant</th></tr></thead><tbody>';
  c.quant.forEach(function (q) { h += ligne(q.label, q.som, q.lu, q.ecart, q.voyant, q.texte); });
  if (c.montants) c.montants.forEach(function (r) { h += ligne(r.label, blFmt(r.som), blFmt(r.lu), blFmt(r.ecart), r.voyant, r.texte); });
  if (c.chiffres) h += '<tr><td>Chiffres du document (montants, TVA)</td><td class="n">-</td><td class="n">-</td><td class="n">-</td><td>' + voy(c.chiffres.voyant, c.chiffres.texte) + '</td></tr>';
  h += '</tbody></table>';
  if (c.raison) h += '<p class="hint"><i>' + esc(c.raison) + '</i></p>';
  if (c.nbSansMontant) h += '<p class="bl-rouge">' + c.nbSansMontant + ' ligne(s) sans montant lu : la somme est incomplète.</p>';
  return h;
}
function htmlBlLigne(l, prix) {
  var q = l.qtyTxt + (l.qtyEgal != null ? ' = ' + l.qtyEgal : '');
  var alerte = l.alerte ? '<span class="bl-v bl-' + l.alerte.etat + ' bl-alerte" title="' + esc(l.alerte.titre) + '" aria-label="' + esc(l.alerte.titre) + '"></span>' : '';
  var lu = '<div class="bl-lu"><span class="bl-c bl-c-ref" data-l="Réf./EAN">' + esc(l.ref) + '</span><span class="bl-c bl-c-des" data-l="Désignation">' + esc(l.desig) + (l.note ? '<br><small>' + esc(l.note) + '</small>' : '') + (l.manuel ? ' <small class="bl-etiq">ajoutée à la main</small>' : '') + (l.doublon ? ' <small class="bl-etiq bl-dbl">doublon probable</small>' : '') + '</span>' +
    '<span class="bl-c bl-c-qte n" data-l="Qté">' + alerte + esc(q) + '</span>';
  if (prix) {
    lu += '<span class="bl-c bl-det bl-c-pu n" data-l="PU">' + esc(l.puTxt) + '</span><span class="bl-c bl-det bl-c-rem n" data-l="Remise">' + esc(l.remiseTxt) + '</span><span class="bl-c bl-det bl-c-mt n" data-l="Montant">' + esc(l.montantTxt) + '</span>' +
      '<span class="bl-c bl-det bl-c-ctl" data-l="Contrôle ligne"><span class="bl-v bl-' + (l.ctl.etat === 'sans controle' ? 'gris' : l.ctl.etat) + '"></span>' + esc(l.ctl.texte) + '</span>';
  }
  if (l.ign) return '<div class="bl-art bl-ignoree" data-r="' + l.r + '">' + lu + '<span class="bl-c bl-c-ign" data-l="Article">ligne ignorée (transport, remise, total…)</span></div></div>';
  lu += '<span class="bl-c bl-c-art" data-l="Article proposé (stock)"><span class="bl-artz" title="' + esc(l.artTitre) + '">' + esc(l.artTxt) + '</span></span>' +
    '<span class="bl-c bl-det bl-c-conf n" data-l="Confiance">' + l.conf + ' %</span><span class="bl-c bl-c-cls" data-l="Classe">' + esc(l.classe) + '</span></div>';
  var mod = '<div class="bl-mod" title="Mes adaptations"><span class="bl-c bl-m-ref" data-l="Référence"><input class="bl-refm" type="text" data-act="ref" value="' + esc(l.refVal) + '" aria-label="Référence modifiée" autocomplete="off"></span>' +
    '<span class="bl-c bl-m-rech" data-l="Recherche d\'article"><input class="bl-rq" type="text" value="' + esc(l.rechVal) + '" aria-label="Texte à rechercher" enterkeyhint="search" autocomplete="off"><span class="bl-res"></span></span>' +
    '<span class="bl-c bl-m-qte n" data-l="Quantité"><input class="bl-qte" type="number" inputmode="decimal" min="0" step="any" data-act="qte" value="' + esc(l.qteVal) + '" aria-label="Quantité"></span>' +
    '<span class="bl-c bl-m-ic" data-l="Décision"><span class="bl-barre">' + BL_BARRE.map(htmlBlIcone).join('') + '</span><span class="bl-badge" hidden>référence retenue</span></span></div>';
  return (l.sep ? '<div class="bl-sep">photo ' + l.sep + '</div>' : '') + '<div class="bl-art ' + l.cls + '" data-r="' + l.r + '">' + lu + (l.apercu ? '' : mod) + '</div>';
}
/* barre des photos du bon : vignettes (les canvas sont poses par l'ecran dans les <span data-cv>), Refaire / Retirer, puis Ajouter / Terminer / Tout recommencer */
function htmlBlPhotos(m) {
  var b = function (act, texte, cls, i) { return '<button type="button" class="btn' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (i != null ? ' data-i="' + i + '"' : '') + '>' + texte + '</button>'; };
  return '<p class="hint bl-phinfo">' + esc(m.info) + '</p><div class="bl-vigs">' + m.photos.map(function (p) {
    return '<div class="bl-vgn" data-zoom="' + p.i + '" title="Toucher pour agrandir"><span data-cv="' + p.i + '"></span><b>Photo ' + (p.i + 1) + '</b>' + (p.etat ? '<small class="bl-rouge">' + esc(p.etat) + '</small>' : '') +
      (m.modif ? '<span class="bl-vgb">' + b('refaire', 'Refaire', '', p.i) + (p.i > 0 ? b('retirer', 'Retirer', '', p.i) : '') + '</span>' : '') + '</div>';
  }).join('') + '</div><div class="row bl-phact">' + (m.ajouter ? b('ajoutphoto', 'Ajouter une photo', 'pri') + b('ajoutfichier', 'Ajouter un fichier', '') : '') + (m.terminer ? b('terminer', 'Terminer', 'pri bl-gros') : '') + (m.recommencer ? b('recommencer', 'Tout recommencer', 'danger') : '') + '</div>';
}
function htmlBlEnTete(prix) {
  return '<div class="bl-th"><span>Réf./EAN</span><span>Désignation</span><span class="n">Qté</span>' + (prix ? '<span class="bl-det n">PU</span><span class="bl-det n">Remise</span><span class="bl-det n">Montant</span><span class="bl-det">Contrôle ligne</span>' : '') +
    '<span>Article proposé (stock)</span><span class="bl-det n">Confiance</span><span>Classe</span></div>';
}
function htmlBlPage(m) {
  var h = '<section class="bl-page" data-p="' + m.i + '"><p class="hint bl-info">' + esc(m.info) + '</p>';
  if (m.verdict) return h + '<p class="bl-rouge bl-verdict" role="alert">' + esc(m.verdict) + '</p><div class="row"><button type="button" class="btn pri" data-act="diag">Ouvrir le diagnostic</button></div>' + htmlBlDiag(m) + htmlBlIdentification(m) + '</section>';
  h += htmlBlIdentification(m);
  if (m.alertes && m.alertes.length) h += '<ul class="bl-alertes" role="alert">' + m.alertes.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>';
  h += '<p class="hint bl-nb"><b>' + m.nbDetail + '</b> lignes détail : ' + esc(m.repartition) + '</p>';
  var banniere = '<div class="bl-apercu" role="status"><b>Appuyez sur « Terminer » pour corriger les lignes</b><span>Pour l\'instant c\'est un aperçu en lecture seule (propositions provisoires) : la quantité, la référence et l\'article se corrigent après « Terminer ».</span><button type="button" class="btn pri bl-gros" data-act="terminer">Terminer</button></div>';
  h += '<div class="bl-bloc">' + (m.apercu ? banniere : '') + '<div class="bl-grid' + (m.prix ? ' bl-prix' : '') + '">' + htmlBlEnTete(m.prix) + m.lignes.map(function (l) { return htmlBlLigne(l, m.prix); }).join('') + '</div>';
  if (m.apercu) h += banniere + '</div>';
  else {
    h += '<div class="bl-resume" data-resume>' + esc(m.resume) + '</div>';
    h += '<div class="row"><button type="button" class="btn" data-act="ajoutligne">Ajouter une ligne</button></div>' +
      '<div class="bl-cadre bl-ajout" hidden><b>Ligne ajoutée à la main</b><input class="bl-aj-ref" type="text" placeholder="Référence" aria-label="Référence" autocomplete="off"><input class="bl-aj-des" type="text" placeholder="Désignation" aria-label="Désignation" autocomplete="off"><input class="bl-aj-qte" type="number" inputmode="decimal" min="0" step="any" placeholder="Quantité" aria-label="Quantité">' +
      '<div class="row"><button type="button" class="btn pri" data-act="ajoutok">Ajouter</button><button type="button" class="btn" data-act="ajoutnon">Annuler</button></div></div>';
    h += '<details class="bl-alias"><summary>Références retenues (session)</summary><div data-alias></div><button type="button" class="btn" data-act="viderAlias">Vider</button></details>';
    h += '<div class="row bl-valider"><button type="button" class="btn" data-act="valider">Simulation réception</button><button type="button" class="btn pri" data-act="validerfinal">Valider</button></div><div class="bl-cadre bl-final" data-final hidden></div></div>';
  }
  h += '<div data-ctl>' + htmlBlControle(m.ctl) + '</div>';
  if (m.texteLu) h += '<details class="bl-texte"><summary>Texte lu (lignes regroupées)</summary><pre>' + esc(m.texteLu) + '</pre></details>';
  return h + htmlBlDiag(m) + '</section>';
}
/* repli « Diagnostic de lecture » : ce que le moteur a lu (texte brut, copiable) */
function htmlBlDiag(m) {
  return '<details class="bl-diag"><summary>Diagnostic de lecture</summary><pre>' + esc(m.diag) + '</pre><button type="button" class="btn" data-act="copierdiag">Copier le diagnostic</button><span class="hint bl-copie" role="status"></span></details>';
}
