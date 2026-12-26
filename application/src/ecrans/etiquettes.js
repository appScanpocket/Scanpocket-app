/* Ecran « Etiquettes » : choisir les pieces (modes, filtre, cases, « tout cocher »), regler la taille, voir l'apercu, imprimer. Calculs : etiquettes.js. */
var KLAB = 'scanpocket_lab_v1';
var etiqEtat = null;
function ouvrirEtiquettes() {
  var d = fenetreAction('ladlg', 'lah', 'lac', 'laf');
  if (!d.dataset.pret) {
    d.dataset.pret = '1'; d.addEventListener('click', clicEtiquettes); d.addEventListener('change', changeEtiquettes); d.addEventListener('input', saisieEtiquettes);
  }
  etiqEtat = { mode: 'man', filtre: '', sel: {}, nb: {}, cfg: configEtiquette(ld(KLAB, {})) };
  $('lah').innerHTML = htmlEtiquettesEntete(); $('lac').innerHTML = htmlEtiquettesCorps(etiqEtat.cfg, etiqEtat.mode);
  arreterScanner();
  dessinerListeEtiquettes();
  if (!d.open) d.showModal();
}
/* reglages lus dans le formulaire */
function lireReglagesEtiquette() {
  return configEtiquette({ nom: $('labnom').checked, ref: $('labref').checked, emp: $('labemp').checked, w: $('labw').value, h: $('labh').value, cols: $('labcol').value, n: $('labn').value, bd: $('labbd').value });
}
/* la liste, l'interrupteur, le compteur, l'avertissement de largeur, l'apercu et le bouton Imprimer */
function dessinerListeEtiquettes() {
  var e = etiqEtat, cfg = e.cfg = lireReglagesEtiquette(), toutes = Donnees.vivantes(), visibles = listeEtiquettes(toutes, e.filtre);
  $('labtout').innerHTML = htmlToutCocher(etatToutCocher(visibles, e.sel), visibles.length);
  var t = $('lab_tout'); if (t) t.indeterminate = t.getAttribute('data-partiel') === '1';
  $('labl').innerHTML = htmlListeEtiquettes(visibles, e.sel, e.nb, cfg.n);
  majApercuEtiquettes();
}
function majApercuEtiquettes() {
  var e = etiqEtat, cfg = e.cfg = lireReglagesEtiquette(), toutes = Donnees.vivantes();
  var choisies = toutes.filter(function (i) { return e.sel[i.code]; }), total = 0;
  choisies.forEach(function (i) { total += copiesEtiquette(e.nb[i.code], cfg.n); });
  $('labc').textContent = choisies.length + ' article(s) coché(s) · ' + total + ' étiquette(s)';
  var l = largeurConseillee(choisies), court = l.modules && cfg.w < l.mm;
  $('labt').textContent = court ? '⚠ Code long (' + l.modules + ' modules) : pour un scan fiable, largeur conseillée ≥ ' + l.mm + ' mm (colonnes : ' + Math.max(1, Math.floor(LAB_MAX_A4 / l.mm)) + ' au plus)' : '';
  $('labfix').style.display = court ? '' : 'none'; $('labfix').dataset.w = String(l.mm);
  sv(KLAB, { nom: cfg.nom, ref: cfg.ref, emp: cfg.emp, w: cfg.w, h: cfg.h, cols: cfg.cols, n: cfg.n, bd: cfg.bd });
  var premiere = choisies[0] || toutes[0] || null;
  $('labv').innerHTML = premiere ? htmlEtiquette(premiere, cfg) : '';
  $('laf').innerHTML = htmlEtiquettesPied(total > 0);
}
function changeEtiquettes(ev) {
  var e = etiqEtat, t = ev.target; if (!e) return;
  if (t.name === 'labm') {
    e.mode = t.value;
    if (e.mode !== 'man') { e.sel = {}; piecesDuMode(e.mode, Donnees.vivantes(), listeEtat.recherche).forEach(function (i) { e.sel[i.code] = true; }); dessinerListeEtiquettes(); }
    return;
  }
  if (t.id === 'lab_tout') { e.sel = basculerVisibles(listeEtiquettes(Donnees.vivantes(), e.filtre), e.sel); dessinerListeEtiquettes(); return; }
  if (t.hasAttribute('data-c')) { if (t.checked) e.sel[t.getAttribute('data-c')] = true; else delete e.sel[t.getAttribute('data-c')]; dessinerListeEtiquettes(); return; }
  if (t.hasAttribute('data-n')) { e.nb[t.getAttribute('data-n')] = t.value.trim(); majApercuEtiquettes(); return; }
  if (/^lab(nom|ref|emp|bd)$/.test(t.id)) dessinerListeEtiquettes();
}
function saisieEtiquettes(ev) {
  var e = etiqEtat, t = ev.target; if (!e) return;
  if (t.id === 'labs') { e.filtre = t.value; dessinerListeEtiquettes(); return; }
  if (/^lab(n|w|h|col)$/.test(t.id)) majApercuEtiquettes();
}
function clicEtiquettes(ev) {
  var e = etiqEtat, b = ev.target.closest('button'); if (!e || !b) return;
  if (b.id === 'labx') { $('ladlg').close(); return; }
  if (b.id === 'labfix') { var w = parseInt(b.dataset.w, 10) || 60; $('labw').value = w; $('labcol').value = Math.max(1, Math.floor(LAB_MAX_A4 / w)); majApercuEtiquettes(); return; }
  if (b.id !== 'labp') return;
  var cfg = e.cfg = lireReglagesEtiquette();
  if (cfg.cols * cfg.w > LAB_MAX_A4) { toast('Trop large pour une page A4 : réduis la largeur ou le nombre de colonnes'); return; }
  var html = sequenceEtiquettes(Donnees.vivantes(), e.sel, e.nb, cfg).map(function (x) { return htmlEtiquette(x.it, cfg, x.pos); }).join('');
  if (!html) { toast('Aucune étiquette à imprimer'); return; }
  imprimerContenu(html, $('ladlg'), cfg.cols);
}
