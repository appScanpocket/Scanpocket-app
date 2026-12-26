/* Ecran « Bon de livraison » (Labo, essai) : une photo ou un fichier (image, PDF) est lu SUR L'APPAREIL, le moteur propose des articles du stock, la personne decide ligne par ligne.
   LECTURE SEULE + SIMULATION : rien n'est ecrit dans la base, aucun alias stocke, aucun document conserve apres la fermeture de l'ecran, rien n'est envoye hors de l'appareil.
   Le moteur et les bibliotheques (EnvDev\bl\, reglages dans bl\reglages.js) ne sont charges qu'a l'ouverture de l'ecran, jamais au demarrage de l'application. */
var BL = { R: null, M: null, promesse: null, stock: null, tess: null, pdfjs: null, worker: null, wPromesse: null, photos: [], termine: false, mode: null, gabaritOk: false, vigTmp: null, pages: [], occupe: false, jeton: 0, prix: false };

/* ---- moteur et bibliotheques, a la demande ---- */
function chargerMoteurBl() {
  if (BL.promesse) return BL.promesse;
  BL.promesse = import('./bl/reglages.js').then(function (R) {
    return Promise.all([import(R.CHEMINS.moteur), import(R.CHEMINS.image)]).then(function (m) { BL.R = R; BL.M = { lec: m[0], pre: m[1] }; return BL.M; });
  }).catch(function (e) { BL.promesse = null; e.moteur = true; throw e; });
  return BL.promesse;
}
function tesseractBl() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!BL.tess) {
    BL.tess = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = BL.R.CHEMINS.tesseract;
      s.onload = function () { if (window.Tesseract) ok(window.Tesseract); else { BL.tess = null; ko(new Error('tesseract')); } };
      s.onerror = function () { BL.tess = null; ko(new Error('tesseract')); };
      document.head.appendChild(s);
    });
  }
  return BL.tess;
}
function pdfBl() {
  if (!BL.pdfjs) BL.pdfjs = import(BL.R.CHEMINS.pdf).then(function (p) { p.GlobalWorkerOptions.workerSrc = BL.R.CHEMINS.pdfWorker; return p; }).catch(function (e) { BL.pdfjs = null; e.moteur = true; throw e; });
  return BL.pdfjs;
}
/* l'OCR (un seul travailleur, cree a la premiere photo, arrete a la fermeture de l'ecran) */
function travailleurBl(jeton) {
  if (BL.worker) return Promise.resolve(BL.worker);
  if (!BL.wPromesse) {
    var p = tesseractBl().then(function (T) {
      return T.createWorker(BL.R.LANGUES.join('+'), 1, { workerPath: BL.R.CHEMINS.worker, corePath: BL.R.CHEMINS.coeurs, langPath: BL.R.CHEMINS.langues, gzip: true, cacheMethod: 'none', workerBlobURL: false });
    }).then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () {
        if (jeton !== BL.jeton) { Promise.resolve(w.terminate()).catch(function () { /* deja arrete */ }); throw new Error('ecran ferme'); }
        BL.worker = w; return w;
      });
    }).catch(function (e) { if (BL.wPromesse === p) BL.wPromesse = null; e.moteur = true; throw e; });
    BL.wPromesse = p;
  }
  return BL.wPromesse;
}
function ocrBl(cv, echelle, jeton) {
  return travailleurBl(jeton).then(function (w) { return w.recognize(cv, {}, { blocks: true }); }).then(function (r) {
    var items = [];
    ((r.data && r.data.blocks) || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (wd) {
      if (!wd.text || !wd.text.trim()) return;
      items.push({ t: wd.text, x0: wd.bbox.x0 / echelle, y0: wd.bbox.y0 / echelle, x1: wd.bbox.x1 / echelle, y1: wd.bbox.y1 / echelle, conf: wd.confidence });
    }); }); }); });
    return items;
  });
}

/* ---- ouverture et fermeture ---- */
function ouvrirBonLivraison() {
  var d = fenetreAction('bldlg', 'blh', 'blc', 'blf');
  if (!d.dataset.pret) {
    d.dataset.pret = '1';
    d.addEventListener('click', clicBl); d.addEventListener('change', changeBl); d.addEventListener('input', saisieBl); d.addEventListener('keydown', toucheBl); d.addEventListener('close', libererBl);
    window.addEventListener('resize', majMiseEnPageBl);
  }
  BL.prix = Roles.peut('prix'); BL.jeton++; BL.occupe = false; BL.stock = null;
  $('blh').innerHTML = htmlBlEntete(); $('blc').innerHTML = htmlBlCorps(BL.prix); $('blf').innerHTML = htmlBlPied();
  d.showModal();
  var jeton = BL.jeton;
  chargerMoteurBl().then(function (M) {
    if (jeton !== BL.jeton) return;
    BL.stock = M.lec.stockDepuisArticles(blStockDepuisArticles(Donnees.vivantes()));
    $('blver').textContent = 'moteur BL ' + M.lec.VERSION_LECTURE + ' (' + BL_COPIE + ')';
    if (!BL.occupe) etatBl(BL.stock.items.length ? 'Prêt. Stock de l\'application : ' + BL.stock.items.length + ' article(s) en mémoire (lecture seule).' : 'Prêt, mais aucun article en mémoire sur cet appareil : rien ne pourra être reconnu.');
  }, function () { if (jeton === BL.jeton) etatBl('Moteur de lecture indisponible (fichiers non chargés) : vérifie le réseau puis rouvre l\'écran.', true); });
}
/* fermeture : tout est libere (resultat, document, vignettes, canvas, travailleur OCR) */
function libererBl() {
  BL.jeton++; BL.occupe = false; BL.stock = null;
  viderResultatBl();
  if (BL.worker) { var w = BL.worker; BL.worker = null; Promise.resolve(w.terminate()).catch(function () { /* deja arrete */ }); }
  BL.wPromesse = null;
  var a = $('blagr'); if (a && a.open) a.close();
}
function etatBl(texte, erreur) { var e = $('bletat'); if (!e) return; e.textContent = texte; e.className = 'bl-etat' + (erreur ? ' bl-err' : ''); }
function majBoutonsBl() {
  ['blphoto', 'blfichier'].forEach(function (id) { var b = $(id); if (b) b.disabled = BL.occupe; });
  [].forEach.call(document.querySelectorAll('#blvig button, .bl-apercu button'), function (b) { b.disabled = BL.occupe; });
}
function libererCanvasBl(el) { if (!el) return; [].forEach.call(el.querySelectorAll('canvas'), function (c) { c.width = 0; c.height = 0; }); el.innerHTML = ''; }
/* efface le resultat affiche et libere le document garde en memoire */
function viderResultatBl() {
  BL.photos.forEach(function (ph) { if (ph.vig) { ph.vig.width = 0; ph.vig.height = 0; ph.vig = null; } });
  BL.pages = []; BL.photos = []; BL.termine = false; BL.mode = null; BL.gabaritOk = false;
  var s = $('blsortie'); if (s) s.innerHTML = '';
  libererCanvasBl($('blvigc')); if ($('blvig')) $('blvig').hidden = true;
  libererCanvasBl($('blagrc'));
  if (BL.vigTmp) { BL.vigTmp.width = 0; BL.vigTmp.height = 0; BL.vigTmp = null; }
}

/* ---- lecture d'un fichier ---- */
/* animation (code-barres balaye) et etapes en mots pendant l'analyse ; la pause laisse la page se redessiner avant un calcul long */
function scanBl(on) { var s = $('blscan'); if (s) s.hidden = !on; }
function etapeBl(texte) { etatBl(texte); return new Promise(function (r) { setTimeout(r, 40); }); }
function lireBl(f, mode) {
  if (!f || BL.occupe) return;
  mode = mode || { type: 'nouveau' };
  var jeton = BL.jeton;
  BL.occupe = true; majBoutonsBl(); scanBl(true);
  etatBl('Préparation de l\'image…');
  chargerMoteurBl().then(function () { return lireFichierBl(f, jeton); }).then(function (pages) {
    if (jeton !== BL.jeton) return;
    return integrerBl(pages, f, mode, jeton);
  }).catch(function (e) {
    if (BL.vigTmp) { BL.vigTmp.width = 0; BL.vigTmp.height = 0; BL.vigTmp = null; }
    if (jeton !== BL.jeton) return;
    if (window.console) console.warn('Bon de livraison :', f.name, e);
    etatBl(e && e.moteur ? 'Moteur de lecture indisponible (fichiers non chargés) : vérifie le réseau puis réessaie.'
      : 'Fichier illisible : ' + f.name + ' (image ou PDF attendu).' + (BL.pages.length ? ' Le résultat précédent est conservé.' : ''), true);
  }).then(function () { if (jeton === BL.jeton) { BL.occupe = false; scanBl(false); majBoutonsBl(); } });
}
function lireFichierBl(f, jeton) {
  if (!f.size) return Promise.reject(new Error('fichier vide'));
  return f.slice(0, 5).arrayBuffer().then(function (b) {
    var pdf = String.fromCharCode.apply(null, new Uint8Array(b)) === '%PDF-' || /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
    if (pdf) etatBl('Lecture du PDF…');
    return pdf ? pagesPdfBl(f, jeton) : pagesImageBl(f, jeton);
  });
}
/* image ou photo : orientation EXIF corrigee, largeur ramenee a CIBLE_LARGEUR (reglages.js), nettoyage, OCR. L'initialisation de l'OCR n'est PAS comptee dans « preparation de l'image ». */
function bitmapBl(f) { return createImageBitmap(f, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(f); }); }
function pagesImageBl(f, jeton) {
  var cv = null, nettoye = null;
  var liberer = function () { [cv, nettoye].forEach(function (c) { if (c) { c.width = 0; c.height = 0; } }); };
  return bitmapBl(f).then(function (bmp) { /* d'abord le decodage : une image illisible echoue sans meme charger l'OCR */
    return travailleurBl(jeton).then(function () {
      var t0 = performance.now(); /* le chrono demarre APRES l'initialisation de l'OCR : elle n'entre jamais dans « preparation de l'image » */
      var sw = bmp.width, sh = bmp.height, plan = blPlanRedimension(bmp.width, bmp.height, BL.R.CIBLE_LARGEUR);
      cv = document.createElement('canvas'); cv.width = plan.w2; cv.height = plan.h2;
      var ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, plan.w2, plan.h2);
      var ev = Math.min(1, 300 / bmp.width), vc = document.createElement('canvas'); vc.width = Math.max(1, Math.round(bmp.width * ev)); vc.height = Math.max(1, Math.round(bmp.height * ev));
      vc.getContext('2d').drawImage(bmp, 0, 0, vc.width, vc.height); BL.vigTmp = vc;
      if (bmp.close) bmp.close();
      var r = BL.M.pre.nettoyer(cv); nettoye = r.canvas;
      var t1 = performance.now();
      etatBl('Lecture du texte…');
      return ocrBl(nettoye, plan.e, jeton).then(function (items) {
        return [{ n: 1, mode: 'OCR ' + BL.R.LANGUES.join('+') + ' (x' + plan.e.toFixed(2) + ', nettoyé, redressé ' + r.angle.toFixed(2) + ' deg)', items: items, secondes: (performance.now() - t1) / 1000, prepa: (t1 - t0) / 1000, dim: { src: sw + ' x ' + sh, lu: plan.w2 + ' x ' + plan.h2, e: plan.e } }];
      });
    }).catch(function (e) { if (bmp.close) bmp.close(); throw e; });
  }).then(function (p) { liberer(); return p; }, function (e) { liberer(); throw e; });
}
/* PDF : texte avec positions ; PDF sans texte (scanne) : rendu en image puis OCR */
function pagesPdfBl(f, jeton) {
  var pdf = null, tache = null, pages = [];
  var fermer = function () { return tache ? Promise.resolve(tache.destroy()).catch(function () { /* deja ferme */ }) : Promise.resolve(); };
  return Promise.all([pdfBl(), f.arrayBuffer()]).then(function (r) { tache = r[0].getDocument({ data: r[1] }); return tache.promise; }).then(function (p) {
    pdf = p;
    var chaine = Promise.resolve();
    for (var n = 1; n <= pdf.numPages; n++) (function (n) { chaine = chaine.then(function () { return pagePdfBl(pdf, n, jeton).then(function (pg) { pages.push(pg); }); }); })(n);
    return chaine;
  }).then(function () { return fermer(); }, function (e) { return fermer().then(function () { throw e; }); }).then(function () { return pages; });
}
function pagePdfBl(pdf, n, jeton) {
  var t0 = performance.now(), page = null;
  return pdf.getPage(n).then(function (p) {
    page = p;
    var vp = p.getViewport({ scale: 1 });
    if (n === 1) { /* vignette : premiere page seulement */
      var v = p.getViewport({ scale: 0.4 }), vc = document.createElement('canvas'); vc.width = Math.round(v.width); vc.height = Math.round(v.height); BL.vigTmp = vc;
      return p.render({ canvasContext: vc.getContext('2d'), canvas: vc, viewport: v }).promise.then(function () { return vp; }, function () { return vp; });
    }
    return vp;
  }).then(function (vp) {
    return page.getTextContent().then(function (tc) {
      var items = tc.items.filter(function (i) { return i.str && i.str.trim(); }).map(function (i) {
        var x = i.transform[4], y = vp.height - i.transform[5], h = i.height || Math.abs(i.transform[3]) || 10;
        return { t: i.str, x0: x, x1: x + i.width, y0: y - h, y1: y };
      });
      if (items.length) return { items: items, mode: 'texte PDF' };
      var cv = document.createElement('canvas'), vp2 = page.getViewport({ scale: 2.5 });
      cv.width = Math.round(vp2.width); cv.height = Math.round(vp2.height);
      var libere = function () { cv.width = 0; cv.height = 0; };
      return page.render({ canvasContext: cv.getContext('2d'), canvas: cv, viewport: vp2 }).promise.then(function () { return ocrBl(cv, 1, jeton); }).then(function (it) { libere(); return { items: it, mode: 'PDF sans texte, lu par OCR' }; }, function (e) { libere(); throw e; });
    });
  }).then(function (r) { return { n: n, mode: r.mode, items: r.items, secondes: (performance.now() - t0) / 1000, prepa: null }; });
}

/* ---- affichage du resultat ---- */
/* un fichier lu entre dans le bon : mode.type = nouveau (efface tout), ajout (photo suivante), refaire (remplace la photo mode.i) */
function integrerBl(pages, f, mode, jeton) {
  var vig = BL.vigTmp; BL.vigTmp = null;
  return etapeBl('Reconstruction du tableau…').then(function () { return etapeBl('Recherche des articles…'); }).then(function () {
    if (jeton !== BL.jeton) { if (vig) { vig.width = 0; vig.height = 0; } return; }
    integrerSuiteBl(pages, f, mode, vig);
  });
}
function integrerSuiteBl(pages, f, mode, vig) {
  var pdf = !pages[0].dim, ph = { file: f, pdf: pdf, pages: pages, p: pages[0], vig: vig };
  var libereVig = function () { if (vig) { vig.width = 0; vig.height = 0; } };
  if (mode.type !== 'nouveau' && (pdf || !BL.photos.length)) { libereVig(); etatBl('Pour ajouter à un bon, utilisez une photo (image), pas un PDF.', true); return; }
  if (mode.type === 'ajout' && BL.photos.length >= BL.R.MAX_PHOTOS) { libereVig(); etatBl('Maximum ' + BL.R.MAX_PHOTOS + ' photos par bon.', true); return; }
  if (mode.type === 'nouveau') { viderResultatBl(); BL.photos = [ph]; } /* une nouvelle lecture efface le resultat precedent */
  else if (mode.type === 'ajout') { BL.photos.push(ph); BL.termine = false; }
  else { var ancien = BL.photos[mode.i]; if (ancien && ancien.vig) { ancien.vig.width = 0; ancien.vig.height = 0; } BL.photos[mode.i] = ph; BL.termine = false; }
  reconstruireBl(mode.type !== 'nouveau');
  var k = mode.type === 'ajout' ? BL.photos.length : (mode.i != null ? mode.i + 1 : 1);
  var total = pages.reduce(function (s, p) { return s + p.secondes + (p.prepa || 0); }, 0), t = BL.pages[0].t;
  if (t.verdict) etatBl(blMessageVerdict(t.verdict), true); /* rien d'exploitable : message d'alerte (le detail est sous l'etat) */
  else etatBl(BL.photos.length > 1 ? 'Photo ' + k + ' lue (' + total.toFixed(1) + ' s). ' + BL.pages[0].t.rows.length + ' lignes au total. Ajoutez une photo ou terminez.' : 'Terminé : ' + f.name + ' (' + total.toFixed(1) + ' s). Vérifie chaque ligne.');
}
function pgDe(t, p, extra) { return Object.assign({ p: p, t: t, d: blDecisions(t.rows), prix: BL.prix && !!t.prix && !t.verdict, meta: { nbLu: t.totaux.nbLignes, pieces: t.totaux.pieces } }, extra || {}); }
/* le resultat affiche : PDF = un bloc par page ; une photo = comme avant ; plusieurs photos = UN bon fusionne (apercu provisoire jusqu'a « Terminer ») */
function reconstruireBl(garderId) {
  var lec = BL.M.lec, ph = BL.photos, res;
  var garde = {};
  if (garderId) [].forEach.call(document.querySelectorAll('#blsortie .bl-gest input'), function (i) { garde[i.getAttribute('data-champ')] = i.value; });
  if (ph[0].pdf) res = ph[0].pages.map(function (p) { return pgDe(lec.analyser(p.items, BL.stock), p); });
  else if (ph.length === 1) res = [pgDe(lec.analyser(ph[0].p.items, BL.stock), ph[0].p)];
  else {
    var t1 = lec.lireTableau(ph[0].p.items), ts = [t1], diags = [];
    ph.forEach(function (x, k) {
      var tk = k ? lec.lireTableau(x.p.items, { gabarit: t1.gabarit }) : t1;
      x.coupe = k ? tk.coupe || null : null; if (k) ts.push(tk);
      diags.push('=== Photo ' + (k + 1) + ' ===\n' + blTexteDiagnostic({ p: x.p, t: tk }, BL.prix, lec.VERSION_LECTURE));
    });
    var provisoire = !BL.termine, stock = provisoire && !BL.R.RECO_PROVISOIRE ? lec.stockDepuisArticles([]) : BL.stock;
    var t = lec.assemblerBon(ts, stock, { emetteur: BL.termine && garde.emetteur != null ? garde.emetteur : undefined });
    var secs = ph.reduce(function (s, x) { return s + x.p.secondes; }, 0), prepa = ph.reduce(function (s, x) { return s + (x.p.prepa || 0); }, 0);
    res = [pgDe(t, { n: 1, mode: ph.length + ' photos, un seul bon', items: [], secondes: secs, prepa: prepa, dim: null }, { apercu: provisoire, diagTexte: diags.join('\n\n') })];
  }
  BL.pages = res;
  BL.gabaritOk = !ph[0].pdf && !!(ph.length === 1 ? res[0].t.gabarit : lec.lireTableau(ph[0].p.items).gabarit) && !res[0].t.verdict;
  dessinerBl(garderId ? garde : null);
  dessinerPhotosBl();
}
function dessinerPhotosBl() {
  var ph = BL.photos, v = $('blvigc'); if (!v) return;
  var pdf = ph.length && ph[0].pdf, fusion = ph.length > 1, t = BL.pages[0] && BL.pages[0].t;
  var info = pdf ? 'Document lu · toucher pour agrandir'
    : BL.termine ? 'Bon terminé (' + ph.length + ' photos) : décisions et contrôles ci-dessous.'
    : !BL.gabaritOk ? 'Reprenez la photo 1 : c\'est elle qui donne l\'identité et les colonnes du bon.'
    : fusion ? ph.length + ' photos lues. Propositions provisoires : la reconnaissance définitive se fait à « Terminer ».'
    : 'Photo 1 lue. Si le bon continue, ajoutez la photo suivante (la même largeur de tableau) ; sinon c\'est déjà terminé.';
  var modele = { info: info, modif: !pdf && !BL.termine, ajouter: !pdf && !BL.termine && BL.gabaritOk && ph.length < BL.R.MAX_PHOTOS, terminer: !pdf && !BL.termine && fusion, recommencer: !pdf && (ph.length > 1 || BL.termine),
    photos: ph.map(function (x, i) { return { i: i, etat: x.coupe ? 'tableau coupé : reprenez la photo' : '' }; }) };
  v.innerHTML = htmlBlPhotos(modele);
  ph.forEach(function (x, i) { var c = v.querySelector('[data-cv="' + i + '"]'); if (c && x.vig) c.appendChild(x.vig); });
  $('blvig').hidden = !ph.length; majBoutonsBl();
  void t;
}
function dessinerBl(garde) {
  var s = $('blsortie'); if (!s) return;
  s.innerHTML = BL.pages.map(function (pg, i) { return htmlBlPage(modelePageBl(pg, i)); }).join('');
  s.classList.toggle('bl-avec-det', !!$('bldet').checked); majMiseEnPageBl();
  BL.pages.forEach(function (pg, i) {
    var sec = s.querySelector('.bl-page[data-p="' + i + '"]'); if (!sec || pg.t.verdict) return;
    if (!pg.apercu) { majResumeBl(sec, pg); [].forEach.call(sec.querySelectorAll('.bl-art'), function (art) { var d = pg.d[Number(art.getAttribute('data-r'))]; if (d && !d.ign) majLigneBl(art, d); }); }
    if (garde) [].forEach.call(sec.querySelectorAll('.bl-gest input'), function (inp) { var c = inp.getAttribute('data-champ'); if (garde[c] != null) inp.value = garde[c]; });
  });
  majAliasBl();
}
function modelePageBl(pg, i) {
  var t = pg.t, p = pg.p, idf = t.identification || {}, prix = pg.prix;
  var champs = [['emetteur', 'Émetteur', idf.emetteur], ['numero', 'N° de bon de livraison', idf.numeros && idf.numeros.length ? idf.numeros.join(', ') : null], ['date', 'Date', idf.date], ['reference', 'Votre référence / commande', idf.reference_client],
    ['transporteur', 'Transporteur', idf.transporteur], ['colis', 'Colis', idf.colis], ['page', 'Page', idf.page]];
  var m = { i: i, prix: prix, verdict: blMessageVerdict(t.verdict), diag: pg.diagTexte || blTexteDiagnostic(pg, BL.prix, BL.M.lec.VERSION_LECTURE), apercu: !!pg.apercu, alertes: (t.alertes || []).map(function (a) { return a.texte; }), ident: champs.map(function (c) { return { k: c[0], l: c[1], v: c[2] }; }),
    info: 'Page ' + p.n + ' : ' + p.mode + ' · lecture ' + p.secondes.toFixed(2) + ' s' + (p.prepa != null ? ' (+ préparation de l\'image ' + p.prepa.toFixed(2) + ' s)' : '') + ' · ' + p.items.length + ' boîtes de texte' };
  if (t.verdict) return m;
  var ok = 0, ver = 0, non = 0, ign = 0;
  t.rows.forEach(function (r) { if (r.statut === 'ignoree') ign++; else if (r.proposition.classe === 'reconnu') ok++; else if (r.proposition.classe === 'a verifier') ver++; else non++; });
  m.nbDetail = t.rows.length; m.repartition = ok + ' reconnues, ' + ver + ' à vérifier, ' + non + ' non reconnues, ' + ign + ' ignorées';
  m.resume = blResume(pg.d).texte;
  m.lignes = t.rows.map(function (r, ri) {
    var pr = r.proposition, c = r.controle || {}, d = pg.d[ri];
    var ctlTexte = c.etat === 'rouge' ? (c.attendu != null ? 'attendu ' + blFmt(c.attendu) + ', écart ' + blFmt(c.ecart) : (c.note || '')) : c.etat === 'orange' ? 'arrondi (écart ' + blFmt(c.ecart) + ')' : c.etat === 'vert' ? 'juste' : 'pas de contrôle';
    var l = { r: ri, ign: d.ign, cls: d.ign ? 'bl-ignoree' : pr.classe === 'reconnu' ? 'bl-reconnu' : pr.classe === 'a verifier' ? 'bl-averifier' : 'bl-nonreconnu',
      ref: r.ref, desig: r.desig, note: r.note, qtyTxt: r.qtyTxt, qtyEgal: r.qty != null && /x/i.test(r.qtyTxt) ? r.qty : null, alerte: t.prix ? blAlerteLigne(c, BL.prix) : null,
      artTxt: d.artTxt, artTitre: d.artTitre, conf: pr ? pr.conf : 0, classe: pr ? pr.classe : '', qteVal: d.qte != null ? d.qte : '', refVal: d.ref == null ? '' : d.ref, rechVal: r.desig || r.ref || '',
      sep: r.debutPhoto ? r.photo : 0, doublon: !!r.doublon, manuel: !!r.manuel, apercu: !!pg.apercu };
    if (prix) { l.puTxt = r.puTxt; l.remiseTxt = r.remiseTxt; l.montantTxt = r.montantTxt; l.ctl = { etat: c.etat || 'sans controle', texte: ctlTexte }; }
    return l;
  });
  m.ctl = modeleControleBl(pg);
  m.texteLu = BL.prix ? t.texteLignes.join('\n') : null;
  return m;
}
/* tableau de controle : nombre de lignes et quantites (selon les decisions), puis les montants (droit « prix ») ou un simple voyant sans montant */
function modeleControleBl(pg) {
  var t = pg.t, c = t.controle, m = { quant: blControleQuantites(pg.d, pg.meta) };
  if (!c.applicable) { m.raison = c.raison; return m; }
  if (!BL.prix) { m.chiffres = blVoyantChiffres(c.global); return m; }
  var texte = function (v, g) { return v === 'gris' ? g : v; };
  m.montants = [
    { label: c.base.nom, som: c.somme, lu: c.base.lu, ecart: c.base.ecart, voyant: c.base.voyant, texte: texte(c.base.voyant, 'total non lu sur ce document') },
    { label: 'TVA' + (t.totaux.tvaTaux != null ? ' ' + t.totaux.tvaTaux + ' %' : ''), som: c.tva.attendu, lu: c.tva.lu, ecart: c.tva.ecart, voyant: c.tva.voyant, texte: texte(c.tva.voyant, 'non contrôlable') },
    { label: 'TTC (HT + TVA)', som: c.ttc.attendu, lu: c.ttc.lu, ecart: c.ttc.ecart, voyant: c.ttc.voyant, texte: texte(c.ttc.voyant, 'non contrôlable') }];
  m.nbSansMontant = c.nbSansMontant;
  return m;
}
function majResumeBl(sec, pg) {
  var r = sec.querySelector('[data-resume]'), c = sec.querySelector('[data-ctl]');
  if (r) r.textContent = blResume(pg.d).texte;
  if (c) c.innerHTML = htmlBlControle(modeleControleBl(pg));
}
function majAliasBl() {
  if (!BL.M) return;
  var l = [];
  BL.M.lec.ALIAS.forEach(function (a) { l.push('<li>' + esc(a.emetteur || '(émetteur vide)') + ' : ' + esc(a.ref) + ' → ' + esc(a.item.ref + ' ' + a.item.nom) + '</li>'); });
  [].forEach.call(document.querySelectorAll('#blsortie [data-alias]'), function (e) { e.innerHTML = l.length ? '<ul>' + l.join('') + '</ul>' : '<span class="hint">aucune référence retenue</span>'; });
}
/* une ligne change d'etat : couleur de la ligne (aucun mot), boutons actifs, article choisi, bouton Confiance */
function majLigneBl(art, d) {
  var e = blEtatLigne(d);
  art.classList.toggle('bl-ok', e === 'confirmee'); art.classList.toggle('bl-md', e === 'modifiee'); art.classList.toggle('bl-no', e === 'ecartee');
  art.setAttribute('data-etat', e);
  art.querySelector('[data-act="ok"]').classList.toggle('bl-actif', d.st === 'confirmee');
  art.querySelector('[data-act="no"]').classList.toggle('bl-actif', d.st === 'ecartee');
  if (d.pick) { var z = art.querySelector('.bl-artz'); z.textContent = d.item.ref + ' ' + d.item.nom; z.title = d.item.ref + ' ' + d.item.nom + ' - choisi par vous (recherche)'; }
  art.querySelector('[data-act="confiance"]').disabled = !(d.item && String(d.ref == null ? '' : d.ref).trim());
  art.querySelector('.bl-badge').hidden = !d.retenu;
}
function contexteBl(el) {
  var sec = el.closest('.bl-page'); if (!sec) return null;
  var pg = BL.pages[Number(sec.getAttribute('data-p'))]; if (!pg) return null;
  return { sec: sec, pg: pg, bloc: sec.querySelector('.bl-bloc'), art: el.closest('.bl-art') };
}

/* ---- evenements ---- */
function changeBl(ev) {
  var t = ev.target;
  if (t.id === 'blinp1' || t.id === 'blinp2') { var f = t.files && t.files[0], mode = BL.mode; t.value = ''; BL.mode = null; if (f) lireBl(f, mode); return; }
  if (t.id === 'bldet') { $('blsortie').classList.toggle('bl-avec-det', t.checked); majMiseEnPageBl(); }
}
/* tableau si la largeur le permet, sinon cartes : 700 px sans les details, 940 px avec les details de prix */
function majMiseEnPageBl() {
  var s = $('blsortie'), d = $('bldlg'); if (!s || !d || !d.open) return;
  var large = s.clientWidth, details = s.classList.contains('bl-avec-det'), prix = BL.pages.some(function (pg) { return pg.prix; });
  s.classList.toggle('bl-cartes', large < (details && prix ? 940 : 700));
}
function saisieBl(ev) {
  var el = ev.target, act = el.getAttribute && el.getAttribute('data-act'); if (act !== 'ref' && act !== 'qte') return;
  var k = contexteBl(el); if (!k || !k.art) return;
  var x = k.pg.d[Number(k.art.getAttribute('data-r'))];
  if (act === 'ref') x.ref = el.value; else x.qte = el.value === '' ? null : Number(el.value);
  x.modif = true; if (x.st === 'ecartee') x.st = 'attente';
  majLigneBl(k.art, x); majResumeBl(k.sec, k.pg);
}
function toucheBl(ev) {
  if (ev.key !== 'Enter' || ev.shiftKey || !ev.target.matches || !ev.target.matches('.bl-rq')) return;
  ev.preventDefault(); var k = contexteBl(ev.target); if (k && k.art) lancerRechBl(k.art);
}
function clicBl(ev) {
  var t = ev.target;
  var b = t.closest('button');
  if (!b && t.closest('#blvig')) { var z = t.closest('[data-zoom]'); ouvrirAgrBl(z ? Number(z.getAttribute('data-zoom')) : 0); return; }
  if (!b) return;
  if (b.id === 'blx') { $('bldlg').close(); return; }
  if (b.id === 'blphoto') { BL.mode = null; $('blinp1').click(); return; }
  if (b.id === 'blfichier') { BL.mode = null; $('blinp2').click(); return; }
  var act = b.getAttribute('data-act'), k = act ? contexteBl(b) : null;
  if (act && (b.closest('#blvig') || act === 'terminer')) { actionPhotoBl(act, Number(b.getAttribute('data-i'))); return; }
  if (!k) return;
  if (act === 'ajoutligne') { k.sec.querySelector('.bl-ajout').hidden = false; k.sec.querySelector('.bl-aj-ref').focus(); return; }
  if (act === 'ajoutnon') { k.sec.querySelector('.bl-ajout').hidden = true; return; }
  if (act === 'ajoutok') { ajouterLigneBl(k); return; }
  if (act === 'diag') { var dg = k.sec.querySelector('.bl-diag'); dg.open = true; dg.scrollIntoView({ block: 'start' }); return; }
  if (act === 'copierdiag') { copierDiagBl(k.sec.querySelector('.bl-diag pre').textContent, k.sec.querySelector('.bl-copie')); return; }
  if (act === 'viderAlias') { BL.M.lec.ALIAS.clear(); majAliasBl(); return; }
  if (act === 'valider' || act === 'validerfinal' || act === 'continuer' || act === 'annulerval') { validerBl(act, k); return; }
  if (!k.art) return;
  var x = k.pg.d[Number(k.art.getAttribute('data-r'))];
  if (act === 'ok') { x.st = 'confirmee'; }
  else if (act === 'no') { x.st = 'ecartee'; }
  else if (act === 'rechercher') { lancerRechBl(k.art); return; }
  else if (act === 'confiance') {
    /* memoire de SESSION seulement (perdue au rechargement) : aucun stockage durable */
    var champ = k.sec.querySelector('.bl-gest [data-champ="emetteur"]'), emetteur = champ ? champ.value : '', cle = BL.M.lec.cleAlias(emetteur, x.ref);
    if (!cle || !x.item) return;
    BL.M.lec.ALIAS.set(cle, { item: x.item, emetteur: emetteur, ref: x.ref });
    x.retenu = true; majAliasBl();
  }
  else if (act === 'annuler') {
    x.st = 'attente'; x.modif = false; x.pick = false; x.retenu = false; x.item = x.item0; x.qte = x.qte0; x.ref = x.ref0;
    var z = k.art.querySelector('.bl-artz'); z.textContent = x.artTxt; z.title = x.artTitre;
    k.art.querySelector('.bl-refm').value = x.ref0 == null ? '' : x.ref0;
    k.art.querySelector('.bl-qte').value = x.qte0 != null ? x.qte0 : '';
    k.art.querySelector('.bl-res').innerHTML = '';
  }
  else if (act === 'pick') {
    x.item = BL.stock.items[Number(b.getAttribute('data-i'))]; x.modif = true; x.pick = true; x.ref = x.item.ref;
    k.art.querySelector('.bl-refm').value = x.item.ref;
    if (x.st === 'ecartee') x.st = 'attente';
    k.art.querySelector('.bl-res').innerHTML = '';
  }
  else return;
  majLigneBl(k.art, x); majResumeBl(k.sec, k.pg);
}
/* barre des photos : ajouter, refaire, retirer, terminer, tout recommencer */
function actionPhotoBl(act, i) {
  if (act === 'ajoutphoto') { BL.mode = { type: 'ajout' }; $('blinp1').click(); }
  else if (act === 'ajoutfichier') { BL.mode = { type: 'ajout' }; $('blinp2').click(); }
  else if (act === 'refaire') { BL.mode = { type: 'refaire', i: i }; $('blinp1').click(); }
  else if (act === 'retirer') { var x = BL.photos[i]; if (x && x.vig) { x.vig.width = 0; x.vig.height = 0; } BL.photos.splice(i, 1); BL.termine = false; reconstruireBl(true); etatBl('Photo retirée.'); }
  else if (act === 'terminer') {
    BL.occupe = true; majBoutonsBl(); scanBl(true); var jeton = BL.jeton;
    etapeBl('Recherche des articles…').then(function () {
      if (jeton !== BL.jeton) return;
      BL.termine = true; reconstruireBl(true); etatBl('Terminé : reconnaissance définitive refaite sur toutes les lignes (les propositions ont pu changer).');
    }).then(function () { if (jeton === BL.jeton) { BL.occupe = false; scanBl(false); majBoutonsBl(); } }, function () { BL.occupe = false; scanBl(false); majBoutonsBl(); });
  }
  else if (act === 'recommencer') {
    confirmer('Effacer toutes les photos et le résultat, et recommencer ?', 'Tout recommencer', function () { viderResultatBl(); etatBl('Prêt. Photographiez le bon ou choisissez un fichier.'); });
  }
}
/* « Ajouter une ligne » : ligne saisie a la main (aucun texte lu), l'article est cherche dans le stock comme pour une ligne lue */
function ajouterLigneBl(k) {
  var ref = k.sec.querySelector('.bl-aj-ref').value.trim(), des = k.sec.querySelector('.bl-aj-des').value.trim(), q = k.sec.querySelector('.bl-aj-qte').value;
  if (!ref && !des) { toast('Écrivez une référence ou une désignation'); return; }
  var qty = q === '' ? null : Number(q), row = { ref: ref, pos: '', desig: des, qtyTxt: q, unite: '', puTxt: '', remiseTxt: '', montantTxt: '', cmdTxt: '', reliqTxt: '', note: '', ligne: '', qty: qty, pu: null, remise: null, montant: null, manuel: true, statut: 'article' };
  var idf = k.pg.t.identification, emet = (k.sec.querySelector('.bl-gest [data-champ="emetteur"]') || {}).value;
  row.proposition = BL.M.lec.proposerLigne(row, BL.stock, emet != null ? emet : idf && idf.emetteur);
  k.pg.t.rows.push(row);
  var d = blDecisions([row])[0]; d.manuel = true; k.pg.d.push(d);
  dessinerBl(valeursIdBl(k.sec)); dessinerPhotosBl();
  var arts = document.querySelectorAll('#blsortie .bl-art'); if (arts.length) arts[arts.length - 1].scrollIntoView({ block: 'center' });
}
function valeursIdBl(sec) { var g = {}; [].forEach.call(sec.querySelectorAll('.bl-gest input'), function (i) { g[i.getAttribute('data-champ')] = i.value; }); return g; }
/* « Copier le diagnostic » : presse-papiers (texte brut) ; sinon selection a la main */
function copierDiagBl(texte, etat) {
  var dit = function (m) { etat.textContent = m; };
  var secours = function () {
    try {
      var ta = document.createElement('textarea'); ta.value = texte; ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy'); document.body.removeChild(ta); dit(ok ? '✓ Diagnostic copié.' : '✗ Copie impossible : sélectionne le texte et copie-le à la main.');
    } catch (e) { dit('✗ Copie impossible : sélectionne le texte et copie-le à la main.'); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(function () { dit('✓ Diagnostic copié.'); }, secours); else secours();
}
/* recherche d'article dans le stock : seulement au clic sur la loupe ou a Entree (pas a la frappe), 10 resultats au plus */
function lancerRechBl(art) {
  var q = fold(art.querySelector('.bl-rq').value).trim(), res = art.querySelector('.bl-res');
  if (!q) { res.innerHTML = '<small>zone vide</small>'; return; }
  var mots = q.split(/[^a-z0-9]+/).filter(function (m) { return m.length >= 2; }), sc = [], items = BL.stock.items;
  for (var i = 0; i < items.length; i++) {
    var it = items[i]; if (it.rech === undefined) it.rech = fold(it.ref + ' ' + it.nom + ' ' + (it.eans || []).join(' ') + ' ' + (it.fo || ''));
    var s = it.rech.indexOf(q) > -1 ? mots.length + 1 : 0;
    if (!s) for (var j = 0; j < mots.length; j++) if (it.rech.indexOf(mots[j]) > -1) s++;
    if (s) sc.push([s, i]);
  }
  sc.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
  var trouves = sc.slice(0, 10);
  res.innerHTML = trouves.length ? trouves.map(function (x) { return '<button type="button" data-act="pick" data-i="' + x[1] + '">' + esc(items[x[1]].ref + ' ' + items[x[1]].nom) + '</button>'; }).join('') : '<small>aucun résultat</small>';
}
/* « Simulation reception » puis « Valider » : une maquette, rien n'est enregistre ni envoye */
function validerBl(act, k) {
  var r = blLignesReception(k.pg.d), cadre = k.bloc.querySelector('[data-final]'); cadre.hidden = false;
  var liste = '<ul>' + r.lignes.map(function (x) { return '<li>' + (x.libelle ? esc(x.libelle) : '<i>aucun article</i>') + ' - quantité : <b>' + (x.qte != null ? esc(x.qte) : '?') + '</b></li>'; }).join('') + '</ul>';
  if (act === 'valider') cadre.innerHTML = '<b>Réception à valider (' + r.lignes.length + ' ligne(s))</b>' + liste + '<p class="hint">simulation : rien n\'est enregistré</p>';
  else if (act === 'annulerval') { cadre.hidden = true; cadre.innerHTML = ''; }
  else if (act === 'validerfinal' && r.attente > 0) cadre.innerHTML = '<p class="bl-rouge">' + r.attente + ' ligne(s) sans décision ne seront pas reçues.</p><button type="button" class="btn" data-act="continuer">Continuer</button><button type="button" class="btn" data-act="annulerval">Annuler</button>';
  else {
    cadre.innerHTML = '<b>Réception validée (maquette : rien n\'est enregistré ni envoyé)</b>' + liste;
    k.bloc.classList.add('bl-verrou');
    [].forEach.call(k.bloc.querySelectorAll('input,button'), function (e) { e.disabled = true; });
  }
}

/* ---- agrandissement du document lu : dessine tout en canvas (aucun objet URL), libere a la fermeture ---- */
function ouvrirAgrBl(i) {
  if (!BL.photos[i || 0]) return;
  var d = $('blagr');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'blagr'; d.innerHTML = htmlBlAgrandi(); document.body.appendChild(d);
    d.addEventListener('click', function (ev) { if (ev.target === d || ev.target.id === 'blagrx' || ev.target.id === 'blagrc') d.close(); });
    d.addEventListener('close', function () { libererCanvasBl($('blagrc')); });
  }
  libererCanvasBl($('blagrc')); d.showModal(); $('blagrc').scrollTop = 0;
  var f = BL.photos[i || 0].file, cont = $('blagrc'); /* une seule photo decodee, a la demande, liberee a la fermeture */
  rendreDocBl(f, cont, 2, 1800).catch(function () { cont.textContent = 'Agrandissement indisponible.'; });
}
function rendreDocBl(f, cont, echellePdf, largeurMax) {
  var pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
  if (!pdf) {
    return bitmapBl(f).then(function (bmp) {
      var e = Math.min(1, largeurMax / bmp.width), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * e)); cv.height = Math.max(1, Math.round(bmp.height * e));
      var ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
      if (bmp.close) bmp.close(); cont.appendChild(cv);
    });
  }
  var doc = null, tache = null;
  var fermer = function () { return tache ? Promise.resolve(tache.destroy()).catch(function () { /* deja ferme */ }) : Promise.resolve(); };
  return Promise.all([pdfBl(), f.arrayBuffer()]).then(function (r) { tache = r[0].getDocument({ data: r[1] }); return tache.promise; }).then(function (p) {
    doc = p; var chaine = Promise.resolve();
    for (var n = 1; n <= doc.numPages; n++) (function (n) { chaine = chaine.then(function () {
      if (!cont.isConnected) return;
      return doc.getPage(n).then(function (page) {
        var vp = page.getViewport({ scale: echellePdf }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); cont.appendChild(cv);
        return page.render({ canvasContext: cv.getContext('2d'), canvas: cv, viewport: vp }).promise;
      });
    }); })(n);
    return chaine;
  }).then(function () { return fermer(); }, function (e) { return fermer().then(function () { throw e; }); });
}
