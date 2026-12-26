/* Ecran Piece : UN SEUL ecran pour la consultation, la modification et la creation (trois zones : en-tete fixe, corps qui defile, pied fixe).
   Les composants sont les memes dans les trois modes ; seuls changent les champs (lecture seule ou modifiables), la pastille et le pied.
   Ce fichier tient l'etat, l'affichage et la navigation ; les enregistrements sont dans piece_enregistrement.js, les champs dans piece_champs.js. */
var pieceEtat = null;
var CHAMPS = { pf_code: 'code', pf_alts: 'alts', pf_ref: 'ref', pf_name: 'name', pf_mn: 'mn', pf_tg: 'tg', pf_desc: 'desc', pf_note: 'note', pf_cat: 'cat', pf_sc: 'sc', pf_fam: 'fam', pf_fo: 'fo', pf_pa: 'pa', pf_pd: 'pd', pf_pv: 'pv', pf_tva: 'tva' };

function prixDe(it) { return it ? { pa: Prix.en(it.code, todayIso()), fiche: Prix.fiche(it.code) } : null; }
/* listes de choix du classement (valeurs deja utilisees par les pieces) selon ce qui est saisi */
function suggestionsDeLaPiece(form) { var vivantes = Donnees.vivantes(), s = {}; CLASSEMENT.forEach(function (f) { s[f] = suggestionsClassement(vivantes, f, form); }); return s; }
/* « Tu voulais dire ... ? » sous les champs du classement : met a jour les messages (et les listes de choix) sans redessiner l'ecran ; un message inchange n'est pas remplace */
function majSuggestionsClassement() {
  var e = pieceEtat; if (!e) return;
  var s = suggestionsDeLaPiece(e.form);
  CLASSEMENT.forEach(function (f) {
    var m = $('sug_pf_' + f), msg = htmlSuggestionLigne(f, suggestionLigne(f, e.form[f], s[f])); if (m && m.innerHTML !== msg) m.innerHTML = msg;
  });
  var sm = document.querySelector('#pf_classement > summary'); if (sm) sm.innerHTML = 'Classement et fournisseur ' + (resumeClassement(e.form) ? '<b>(renseigné)</b> · ' + esc(resumeClassement(e.form)) : '<b>(non renseigné)</b>');
}
function copie(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
function pasDeSaisie() { var e = $('step'); return e ? num(e.value || 1) : 1; }
function ouvrirDialogPiece() {
  var d = fenetreAction('pdlg', 'pdh', 'pdc', 'pdf');
  if (!d.dataset.pret) {
    d.dataset.pret = '1';
    d.addEventListener('click', clicPiece); d.addEventListener('input', saisiePiece); d.addEventListener('change', fichierPiece);
    d.addEventListener('close', function () { CameraChamp.arreter(); });
  }
  arreterScanner(); /* la camera de l'accueil est coupee derriere l'ecran */
  dessinerPiece();
  if (!d.open) d.showModal();
}
/* idLigne (facultatif) : la ligne de stock sur laquelle la fiche s'ouvre (liste « reste a faire » d'un inventaire, peremptions) ; une ligne inconnue ou absente = la ligne par defaut */
function ouvrirPiece(code, idLigne) {
  var it = Donnees.trouver(code); if (!it) { toast('Article introuvable : ' + code); return; }
  var ctx = Journal.contexte(), ls = stocksParLigne(it, (ctx.parLigne || {})[it.code]), lignes = lignesDeTravail(it, ls, ctx.lignes);
  var sel = lignes.length > 1 ? ligneParDefaut(it, ls) : lignes[0].id;
  if (idLigne && lignes.some(function (l) { return l.id === idLigne; })) sel = idLigne;
  var base = ls[sel] === undefined ? 0 : ls[sel], init = valeursInitiales(it, '', prixDe(it));
  pieceEtat = { code: it.code, mode: 'consultation', onglet: ongletParDefaut(Roles.liste()), ls: ls, lignes: lignes, lignes0: empreinteLignes(lignes), sel: sel, base: base, qty: base, qtes: {}, motif: '', form: copie(init), init: init, photo: undefined };
  initAveugle(pieceEtat);
  ouvrirDialogPiece();
}
/* creation : produit seulement (pas d'onglet Stock) ; reservee a ceux qui peuvent modifier les fiches */
function ouvrirCreation(code) {
  if (!peut('fiche', Roles.liste())) { toast('Article inconnu : ' + code); return; }
  var init = valeursInitiales(null, code, null), l = ligneVideCreation();
  pieceEtat = { code: '', mode: 'creation', onglet: 'produit', ls: {}, lignes: [l], lignes0: empreinteLignes([l]), sel: l.id, base: 0, qty: 0, qtes: {}, motif: '', form: copie(init), init: init, photo: undefined };
  ouvrirDialogPiece();
}
function mouvementEnAttente() { var e = pieceEtat; return (e && e.mode !== 'creation' && !ligneAveugle(e, e.sel)) ? r3(e.qty - e.base) : 0; }
/* en modification, la quantite voulue de chaque ligne est gardee quand on change de ligne : {idLigne: quantite voulue} (la ligne choisie comprise) */
function memoriserQuantite(e) {
  if (e.sel === null || e.sel === undefined) return;
  if (e.qty !== (e.ls[e.sel] === undefined ? 0 : e.ls[e.sel])) e.qtes[e.sel] = e.qty; else delete e.qtes[e.sel];
}
function quantitesEnAttente() { var e = pieceEtat, o = copie(e.qtes); if (e.sel !== null && e.sel !== undefined) { if (e.qty !== (e.ls[e.sel] === undefined ? 0 : e.ls[e.sel])) o[e.sel] = e.qty; else delete o[e.sel]; } return o; }
/* un changement non enregistre ? (fiche, lignes, photo, quantites) */
function formModifie() {
  var e = pieceEtat; if (!e || e.mode === 'consultation') return false;
  return valeursModifiees(e.form, e.init) || e.photoNouvelle !== undefined || empreinteLignes(e.lignes) !== e.lignes0 || (e.mode === 'modification' && Object.keys(quantitesEnAttente()).length > 0);
}

/* redessine les trois zones d'apres l'etat (mode, onglet) : le meme code pour les trois modes */
function dessinerPiece() {
  var e = pieceEtat; if (!e) return;
  CameraChamp.arreter();
  var roles = Roles.liste(), it = e.mode === 'creation' ? null : Donnees.trouver(e.code);
  if (e.mode !== 'creation' && !it) return;
  e.mode = modeAutorise(e.mode, roles);
  if (e.mode === 'creation') e.onglet = 'produit';
  var ctx = Journal.contexte(), moi = auteurCourant();
  var total = it ? stockFrom(ctx.stocks, it) : 0, px = it ? Prix.en(it.code, todayIso()) : null;
  var masque = aveugleActif(e); /* inventaire a l'aveugle : le stock n'est pas montre */
  var enAttente = e.mode === 'modification' ? Object.keys(quantitesEnAttente()).length > 0 : (!masque && mouvementEnAttente() !== 0);
  $('pdlg').dataset.mode = e.mode; $('pdlg').dataset.tab = e.onglet;
  $('pdh').innerHTML = htmlPieceEntete({ it: it, titre: it ? it.name : 'Nouvel article', ligne2: it ? curOf(it) + (it.ref ? ' · ' + it.ref : '') : 'Scanne ou saisis le code-barres',
    total: total, valeur: (it && !masque && peut('prix', roles) && px) ? total * px.p : null, statuts: (it && !masque) ? statutsPiece(it, total, ctx.demandes) : [], mode: e.mode, onglet: e.onglet, pointStock: enAttente, masque: masque });
  var corps = '';
  if (e.mode !== 'creation') corps += htmlBandeauDemande(demandeOuverte(ctx.demandes, it.code), it, roles, moi); /* le meme bandeau dans les trois zones d'onglet et les deux modes */
  if (it && e.mode === 'consultation') corps += htmlInventairesPiece(inventairesDeLaPiece(Inventaires.liste(), it, Journal.contexte().lignes || [], Donnees.trouver)); /* inventaire en cours sur cette piece */
  corps += e.onglet === 'stock' ? corpsStock(it, roles, px) : corpsProduit(it, roles, total, px);
  $('pdc').innerHTML = corps;
  $('pdc').scrollTop = 0;
  dessinerPied();
}
function dessinerPied() {
  var e = pieceEtat; $('pdf').innerHTML = htmlPiedPiece(piedPiece(e.mode, e.onglet, Roles.liste(), aveugleActif(e) ? 0 : mouvementEnAttente()));
}
function corpsStock(it, roles, px) {
  var e = pieceEtat, multi = e.lignes.length > 1, vue = { code: e.code, lg: e.lignes }, cartes = cartesLignes(vue, e.ls, px && peut('prix', roles) ? px : null);
  cartes.forEach(function (c) { if (ligneAveugle(e, c.id)) { c.q = null; c.valeur = null; } }); /* ligne a l'aveugle : pas de quantite */
  var sel = multi && e.sel ? cartes.filter(function (c) { return c.id === e.sel; })[0] || null : null;
  return htmlOngletStock({ multi: multi, editable: peut('stock', roles), sel: sel, qty: e.qty, base: e.base, cartes: cartes, motif: e.motif, modifierLigne: e.mode === 'modification', aveugle: ligneAveugle(e, e.sel) });
}
function corpsProduit(it, roles, total, px) {
  var e = pieceEtat, edit = e.mode !== 'consultation';
  if (e.photo === undefined && it && Photos.actif()) {
    e.photo = null;
    Photos.complete(it.code).then(function (v) { if (pieceEtat === e && v) { e.photo = v; if ($('pdlg').open && e.onglet === 'produit') dessinerPiece(); } });
  }
  var photo = e.photoNouvelle === 'del' ? '' : (e.photoNouvelle ? e.photoNouvelle.d : (e.photo || ''));
  var pa = String(e.form.pa).trim(), calc = peut('prix', roles) ? (pa === '' ? "Valeur : saisis un prix d'achat." : 'Valeur : ' + fmt(total || 0) + ' × ' + eur(num(pa)) + ' = ' + eur((total || 0) * num(pa))) : '';
  return htmlOngletProduit({ mode: e.mode, vals: e.form, sugg: suggestionsDeLaPiece(e.form), maj: it ? majDe(it, Journal.contexte().derniers) : 0, photo: photo, photoActive: Photos.actif(), droitPhoto: peut('photo', roles),
    prixVisible: peut('prix', roles), prixModifiable: edit && peut('prixmod', roles), prix: { en: it ? Prix.en(it.code, todayIso()) : null }, prixCalc: it ? calc : '', nbPrix: it ? Prix.historique(it.code).length : 0 });
}
/* le journal ou les prix ont change : l'ecran ouvert se met a jour sans perdre les quantites en cours */
function redessinerPiece() {
  var e = pieceEtat; if (!e || !$('pdlg') || !$('pdlg').open) return;
  var it = e.mode === 'creation' ? null : Donnees.trouver(e.code);
  if (it) {
    var d = r3(e.qty - e.base), ctx = Journal.contexte(), ls = stocksParLigne(it, (ctx.parLigne || {})[it.code]);
    var etaitAveugle = ligneAveugle(e, e.sel);
    e.ls = ls; e.lignes.forEach(function (l) { if (l.saved && ls[l.id] !== undefined) l.st0 = ls[l.id]; });
    e.base = ls[e.sel] === undefined ? 0 : ls[e.sel]; calculerAveugle(e);
    /* ligne a l'aveugle : la quantite tapee est le comptage, elle ne suit pas le stock ; si la ligne vient d'etre comptee, elle repart du stock */
    e.qty = etaitAveugle ? (ligneAveugle(e, e.sel) ? e.qty : e.base) : r3(e.base + d);
  }
  if (document.activeElement && /^(pf_|pq)/.test(document.activeElement.id || '')) return; /* pas de redessin pendant une saisie */
  /* le redessin garde la position de defilement et les blocs deplies (details) */
  var haut = $('pdc').scrollTop, ouverts = Array.prototype.map.call($('pdc').querySelectorAll('details'), function (x) { return x.open; });
  dessinerPiece();
  Array.prototype.forEach.call($('pdc').querySelectorAll('details'), function (x, n) { if (ouverts[n]) x.open = true; });
  $('pdc').scrollTop = haut;
}

/* quitter l'ecran avec un changement non enregistre : trois choix (Rester ici / Abandonner / Enregistrer ou Valider et continuer) */
function garde(suite) {
  var e = pieceEtat, d = mouvementEnAttente();
  if (e.mode === 'creation' && formModifie()) { choix3('Abandonner la création ?', "Créer l'article et continuer", suite, function () { enregistrerFiche('').then(function (ok) { if (ok) suite(); }); }); return; }
  if (e.mode === 'modification' && formModifie()) { choix3('Des modifications ne sont pas enregistrées. Les abandonner ?', 'Enregistrer et continuer', suite, function () { enregistrerFiche('').then(function (ok) { if (ok) suite(); }); }); return; }
  if (e.mode === 'consultation' && d !== 0) { choix3('Mouvement ' + (d > 0 ? '+' : '−') + fmt(Math.abs(d)) + ' non validé. L\'abandonner ?', 'Valider et continuer', function () { e.qty = e.base; if ($('pdlg').open) dessinerPiece(); suite(); }, function () { validerMouvement().then(function (ok) { if (ok) suite(); }); }); return; }
  suite();
}
function fermerPiece() { $('pdlg').close(); pieceEtat = null; }
/* changer de ligne choisie : en modification la quantite voulue de la ligne quittee est gardee ; en consultation un mouvement non valide demande confirmation */
function choisirLigne(id) {
  var e = pieceEtat; if (id === e.sel) return;
  var go = function () {
    if (e.mode === 'modification') memoriserQuantite(e);
    e.sel = id; e.base = e.ls[id] === undefined ? 0 : e.ls[id]; e.qty = (e.mode === 'modification' && e.qtes[id] !== undefined) ? e.qtes[id] : e.base; e.motif = ''; if (ligneAveugle(e, id)) e.qty = 0; dessinerPiece();
  };
  if (e.mode === 'consultation' && mouvementEnAttente() !== 0) garde(go); else go();
}
function clicPiece(ev) {
  var e = pieceEtat; if (!e) return;
  if (ev.target.closest('#pphi')) { agrandirPhoto($('pphi').src); return; }
  if (ev.target.closest('#pbc')) { var itc = Donnees.trouver(e.code), bc = itc && codeBarres(curOf(itc)); if (bc) agrandirCodeBarres(bc); return; }
  if (ev.target.closest('#pbd')) { if (peut('stock', Roles.liste())) demandeDeLaPiece(e); return; }
  var sug = ev.target.closest('button[data-sug]');   /* « Tu voulais dire ... ? » du classement */
  if (sug) { var cf = sug.getAttribute('data-sug'); e.form[cf] = sug.getAttribute('data-v'); $('pf_' + cf).value = e.form[cf]; majSuggestionsClassement(); return; }
  var carte = ev.target.closest('.ld[data-l]');
  if (carte) { choisirLigne(carte.getAttribute('data-l')); return; }
  var b = ev.target.closest('button'); if (!b || b.disabled) return;
  if (b.id === 'ptS' || b.id === 'ptP') { e.onglet = b.id === 'ptS' ? 'stock' : 'produit'; dessinerPiece(); return; }
  if (b.id === 'pq_m' || b.id === 'pq_p') { e.qty = appliquerPas(e.qty, b.id === 'pq_m' ? -1 : 1, pasDeSaisie()); dessinerPiece(); return; }
  if (b.id === 'pq_edit') { ouvrirLigne(false, e.sel); return; }
  if (b.id === 'p_ajouter') { ouvrirLigne(true); return; }
  if (b.id === 'p_fermer') { garde(fermerPiece); return; }
  if (b.id === 'p_modifier') { garde(function () { e.mode = 'modification'; dessinerPiece(); }); return; }
  if (b.id === 'p_creer') { enregistrerFiche(''); return; }
  if (b.id === 'p_valider') { if (e.mode === 'modification') enregistrerFiche(''); else validerMouvement(); return; }
  if (b.id === 'p_inventaire') { if (e.mode === 'modification') enregistrerFiche(e.sel); else compterInventaire(); return; }
  if (b.id === 'p_reveler') { afficherStockAveugle(); return; }
  if (b.id === 'p_supprimer') { supprimerFiche(); return; }
  if (b.id === 'p_demander') { demandeDeLaPiece(e); return; }
  if (b.id === 'p_transferer') { garde(function () { var code = e.code, sel = e.sel; if (ouvrirTransfert(code, sel)) fermerPiece(); }); return; }
  if (b.id === 'p_historique') { garde(function () { var code = e.code; fermerPiece(); ouvrirHistorique(code, true); }); return; }
  if (b.id === 'pf_hist') { ouvrirHistoriquePrix(e.code); return; }
  if (b.id === 'pb_camera' || b.id === 'pb_image') { var f = $(b.id === 'pb_camera' ? 'pph_c' : 'pph_g'); f.value = ''; f.click(); return; }
  if (b.id === 'pb_retirer') { e.photoNouvelle = 'del'; dessinerPiece(); return; }
  if (b.id === 'pb_scan') { scannerChamp('code'); return; }
  if (b.id === 'pb_autre') { scannerChamp('alts'); return; }
  if (b.id === 'pb_200') { var c2 = prochainCode200(Donnees.codesConnus()); $('pf_code').value = c2; e.form.code = c2; toast('Code interne proposé : ' + c2); return; }
  if (b.id === 'psx') { CameraChamp.arreter(); $('preader').style.display = 'none'; $('psrow').style.display = 'none'; return; }
}
/* « Demander » (icone) et bandeau de demande : la demande en cours de la piece s'ouvre (modifier si possible, sinon son detail), sinon on en cree une */
function demandeDeLaPiece(e) {
  garde(function () {
    var it = Donnees.trouver(e.code), o = it && demandeOuverte(Journal.contexte().demandes, it.code), sel = e.sel;
    fermerPiece();
    if (o) ouvrirGestionDemande(o.r.id, true, 'piece'); else if (it) ouvrirDemande(it, e.lignes.length > 1 ? sel : null, 'piece');
  });
}
