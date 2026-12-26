/* Blocs de l'accueil (HTML pur) : « À traiter » (boutons, selon le role), « Valeur du stock » (ouvre le rapport), « Mes dernières tâches », barre du bas */
var ICONES_TACHE = {
  inv: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v15h14V5h-2"/><path d="M8.5 13.5l2.5 2.5 4.5-5"/>',
  fiche: '<path d="M4 8h14M14 4l4 4-4 4"/><path d="M20 16H6M10 12l-4 4 4 4"/>',
  dem: '<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 12v8"/>',
  rec: '<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 14v-4M10 12l2 2 2-2"/>',
  /* icones des mouvements (maquette N°12) : demande = camion qui part vers la droite, reception = camion qui arrive vers la gauche (traits derriere), import = fichier + fleche */
  camd: '<path d="M7 7h8v9H7z"/><path d="M15 10h3l3 3v3h-6"/><circle cx="10" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/><path d="M1 9h3M0 12h4M1 15h3"/>',
  camg: '<path d="M9 7h8v9H9z"/><path d="M9 10H6l-3 3v3h6"/><circle cx="14" cy="18" r="1.5"/><circle cx="6" cy="18" r="1.5"/><path d="M20 9h3M20 12h4M20 15h3"/>',
  imp: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v6M9 14l3 3 3-3"/>'
};
/* icone d'un mouvement du journal selon son type (meme jeu a l'accueil et dans le Journal) */
function svgMouvement(type) {
  return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round">' + (ICONES_TACHE[ICONE_TACHE[type] || 'fiche'] || ICONES_TACHE.fiche) + '</svg>';
}
/* « À traiter » : une carte-bouton par tache ; les badges de couleur resument les nombres dans l'en-tete du bloc */
function htmlATraiter(cartes) {
  var style = function (c) { return 'background:' + c.couleur + (c.sombre ? ';color:#14213D' : ''); };
  var mini = cartes.map(function (c) { return '<i style="' + style(c) + '">' + esc(c.n) + '</i>'; }).join('');
  var liste = cartes.length ? cartes.map(function (c) {
    return '<div class="hl" data-h="' + esc(c.id) + '" style="border-left-color:' + c.couleur + '"><span><b>' + esc(c.titre) + '</b><small>' + esc(c.sous) + '</small></span><span class="bd" style="' + style(c) + '">' + esc(c.n) + '</span></div>';
  }).join('') : '<p class="hint" style="text-align:center;margin:10px">Rien à traiter pour le moment.</p>';
  return '<details class="taches" id="hta"><summary>À traiter<span class="mini" id="htm">' + mini + '</span></summary><div id="htl">' + liste + '</div></details>';
}
function htmlValeur() {
  return '<div class="vhome" id="hvc"><div class="hl" id="hvh" style="border-left-color:#2E7DBA"><span><b>Valeur du stock</b></span><span class="bd" style="background:#2E7DBA">€</span></div></div>';
}
/* « Mes dernières tâches » : taches = [{ code, texte, quand, icone }] */
function htmlTaches(taches) {
  var liste = taches.length ? taches.map(function (t) {
    return '<div class="hl" data-c="' + esc(t.code) + '"><span><b>' + esc(t.titre) + '</b><b>' + esc(t.piece) + '</b><small>' + esc(t.quand) + '</small></span><span class="drt"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round">' + ICONES_TACHE[t.icone] + '</svg><span class="chev">›</span></span></div>';
  }).join('') : '<p class="hint" style="text-align:center;margin:10px">Aucune tâche récente.</p>';
  return '<details class="taches" id="htd"><summary>Mes dernières tâches <b id="htdn">' + taches.length + '</b><span class="der" id="htdd">' + (taches.length ? esc(taches[0].texte) : '') + '</span></summary><div id="htdl">' + liste + '</div></details>';
}
/* alerte « Sauvegarde complete a faire » (meme format que « A traiter », bord rouge) : texte a gauche, bouton vers l'ecran Sauvegardes a droite ; a = { titre, sous } ou null */
function htmlAlerteSauvegarde(a) {
  if (!a) return '';
  return '<div class="vhome alerte" id="hsv"><div class="hl" data-h="sav" style="border-left-color:#D64545"><span><b>' + esc(a.titre) + '</b><small>' + esc(a.sous) + '</small></span><button type="button" class="btn pri" id="hsvb">Sauvegarder</button></div></div>';
}
function htmlBlocsAccueil(v, cartes, taches, alerte) {
  if (!v.aTraiter && !v.valeur && !alerte) return '';
  return '<div id="home">' + htmlAlerteSauvegarde(alerte) + (v.aTraiter ? htmlATraiter(cartes) : '') + (v.valeur ? htmlValeur() : '') + (v.taches ? htmlTaches(taches) : '') + '</div>';
}
/* barre du bas : Demandes (stock), Rapports (historique ou prix), Administration (tous) */
function htmlBarreBas(v) {
  return '<section class="panel tools" id="tools" aria-label="Données">' +
    (v.demandes ? '<button class="btn" id="rqBtn" type="button">Demandes</button>' : '') +
    (v.rapports ? '<button class="btn" id="rpBtn" type="button">Rapports</button>' : '') +
    (v.admin ? '<button class="btn" id="admBtn" type="button">Administration</button>' : '') + '</section>';
}
function htmlVeille() {
  return '<h2>En veille</h2><p class="hint">La caméra et la synchronisation automatique sont arrêtées pour économiser la batterie.</p><p><b>Touche l\'écran pour reprendre.</b></p>';
}
