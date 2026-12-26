/* Ecran Piece : saisie des champs (texte, quantite, motif), photo prise ou choisie, scan d'un code dans le champ, historique des prix */
function saisiePiece(ev) {
  var e = pieceEtat, t = ev.target; if (!e || !t.id) return;
  if (CHAMPS[t.id]) {
    e.form[CHAMPS[t.id]] = valeurChamp(t);
    /* classement : listes de choix de la suite limitees a la categorie / sous-categorie, « Tu voulais dire ... ? », resume replie */
    if (/^pf_(cat|sc|fam|fo)$/.test(t.id)) majSuggestionsClassement();
    /* un nouveau prix d'achat s'applique a partir d'aujourd'hui, sauf si la date a ete choisie a la main */
    if (t.id === 'pf_pa' && e.init.pd && String(e.form.pd) === String(e.init.pd) && String(t.value).trim() !== '' && num(t.value) !== num(e.init.pa)) { e.form.pd = todayIso(); if ($('pf_pd')) $('pf_pd').value = afficherDateFr(e.form.pd); }
    if (t.id === 'pf_pa' && $('pf_calc')) { var pa = String(t.value).trim(), tot = stockFrom(Journal.contexte().stocks, Donnees.trouver(e.code) || { code: '' }); $('pf_calc').textContent = pa === '' ? "Valeur : saisis un prix d'achat." : 'Valeur : ' + fmt(tot) + ' × ' + eur(num(pa)) + ' = ' + eur(tot * num(pa)); }
    return;
  }
  if (t.id === 'pq_motif') { e.motif = t.value; return; }
  if (t.id === 'pq') { /* la quantite tapee devient la nouvelle quantite a valider */
    e.qty = Math.max(0, r3(num(t.value)));
    $('pq_h').textContent = ligneAveugle(e, e.sel) ? PHRASE_AVEUGLE : phraseStock(e.base, e.qty, true); /* a l'aveugle : jamais le stock enregistre */
    $('pq_mw').style.display = (ligneAveugle(e, e.sel) || r3(e.qty - e.base) !== 0) ? 'block' : 'none'; /* a l'aveugle : le champ Motif ne trahit pas l'egalite avec le stock */
    dessinerPied();
    var pt = document.querySelector('#ptS'); if (pt) pt.textContent = 'Stock' + ((e.mode === 'modification' ? Object.keys(quantitesEnAttente()).length > 0 : mouvementEnAttente() !== 0) ? ' •' : '');
  }
}

/* photo prise ou choisie : reduite et gardee dans l'ecran (elle sera enregistree avec la piece) */
function fichierPiece(ev) {
  var t = ev.target, e = pieceEtat; if (!e || (t.id !== 'pph_c' && t.id !== 'pph_g') || !t.files || !t.files[0]) return;
  reduireImage(t.files[0]).then(function (o) { e.photoNouvelle = o; dessinerPiece(); toast('Photo prête : elle sera enregistrée avec l\'article'); }).catch(function () { toast('Image illisible'); });
}
/* scan d'un code directement dans le champ (code actuel ou autres codes) : evite de le retaper */
function scannerChamp(cible) {
  var e = pieceEtat, etat = LECTURE_VIDE;
  if (CameraChamp.actif()) { CameraChamp.arreter(); $('preader').style.display = 'none'; $('psrow').style.display = 'none'; return; }
  $('preader').style.display = ''; $('psrow').style.display = '';
  if (cible === 'alts') document.querySelector('#pdc details').open = true;
  CameraChamp.demarrer(false, function (texte, res) {
    var format = res && res.result && res.result.format && res.result.format.formatName;
    var r = evaluerLecture(texte, format, etat, Date.now(), false); etat = r.etat;
    if (r.action !== 'valide') return;
    var autre = Donnees.trouver(texte);
    if (autre && autre.code !== e.code) { toast('Ce code est déjà utilisé par « ' + autre.name + ' »'); return; }
    CameraChamp.arreter(); $('preader').style.display = 'none'; $('psrow').style.display = 'none';
    if (cible === 'code') { $('pf_code').value = texte; e.form.code = texte; }
    else { e.form.alts = ajouterAutreCode(e.form.alts, texte); $('pf_alts').value = e.form.alts; }
    toast('Code lu : ' + texte);
  }).then(function () { if (preferenceScanner().flash) CameraChamp.lampe(true).then(function (ok) { if (!ok) toast('Flash non disponible sur cet appareil'); }); })
    .catch(function (err) { toast(/bibliothèque/.test(String(err && err.message)) ? err.message : 'Erreur caméra : ' + err); CameraChamp.arreter(); $('preader').style.display = 'none'; $('psrow').style.display = 'none'; });
}
/* « Historique (n) » du bloc Prix : les prix d'achat avec leur date d'effet, le prix en vigueur signale */
function ouvrirHistoriquePrix(code) {
  var h = Prix.historique(code), aujourdhui = todayIso();
  var corps = h.length ? h.map(function (x, i) { return '<div class="snap"><div><b>' + esc(eur(x.p)) + '</b><small>à partir du ' + esc(frDate(x.d)) + '</small></div>' + (i === 0 && x.d <= aujourdhui ? '<span class="chip ord">en vigueur</span>' : '') + '</div>'; }).join('') : '<p class="hint">Aucun prix enregistré.</p>';
  var d = $('pxdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'pxdlg';
    d.innerHTML = "<h2>Historique des prix d'achat</h2><div id=\"pxl\"></div><p class=\"hint\">Chaque changement de prix garde sa date d'effet. La valeur du stock utilise le prix en vigueur.</p><div class=\"row\"><button type=\"button\" class=\"btn cancel\" id=\"pxx\">Fermer</button></div>";
    document.body.appendChild(d); $('pxx').onclick = function () { d.close(); };
  }
  $('pxl').innerHTML = corps; if (!d.open) d.showModal();
}
