/* Accueil : liste des pieces (recherche, tri, filtres). Le HTML vient des composants, le calcul de liste.js. */
var listeEtat = { tri: triMemorise(), multi: false, statut: '', limite: LIMITE, recherche: '', classement: copie(CLASSEMENT_VIDE) };

function htmlListePanneau(nb) {
  return '<details class="panel" id="plist" style="padding:0"><summary>Liste des articles <i id="pln">' + nb + '</i></summary><div class="pin">' +
    '<input id="search" type="search" placeholder="Rechercher un article, un code, un emplacement" aria-label="Rechercher" style="margin-bottom:12px">' +
    '<div class="sbar" id="sbar" role="group" aria-label="Trier la liste"></div><div class="fil" id="fil"></div><ul id="list"></ul></div></details>';
}
/* contexte de la liste : journal + pieces a compter (inventaire en cours) + filtre de classement */
function contexteListe() {
  var ctx = copie(Journal.contexte());
  ctx.aCompter = codesAInventorier(Inventaires.liste(), Donnees.vivantes(), ctx.lignes || [], Donnees.trouver); /* pieces avec une ligne a compter (pastille et filtre) */
  ctx.classement = listeEtat.classement;
  return ctx;
}
/* redessine boutons, filtres et lignes (la saisie de la recherche n'est pas touchee) */
function majListe() {
  if (!$('list')) return;
  var ctx = contexteListe(), toutes = Donnees.vivantes(), e = listeEtat;
  if (e.statut === 'inv' && !Object.keys(ctx.aCompter).length) e.statut = ''; /* plus rien a compter : le filtre se desactive */
  var liste = filtrerPieces(toutes, e.recherche, e.statut, ctx).sort(comparateurChaine(e.tri.c, ctx));
  $('pln').textContent = toutes.length;
  $('sbar').innerHTML = htmlBoutonsTri(e.tri, e.multi);
  $('fil').innerHTML = htmlFiltres(e.statut, toutes.length, compterStatuts(toutes, ctx), e.classement);
  $('list').innerHTML = htmlLignes(liste, ctx, e.limite, toutes.length, Photos.actif(), ctx.aCompter);
  peindreMiniatures();
}
/* miniatures des lignes affichees (racine : selecteur de la zone, '#list' par defaut ; la corbeille passe '#tdc') : lues sur Firebase une par une, gardees en memoire le temps de la session */
function peindreMiniatures(racine) {
  if (!Photos.actif()) return;
  [].forEach.call(document.querySelectorAll((racine || '#list') + ' [data-th]'), function (el) {
    var c = el.getAttribute('data-th');
    Photos.miniature(c).then(function (v) { if (v) el.style.backgroundImage = 'url("' + v + '")'; });
  });
}
/* donnees des blocs « À traiter » et « Mes dernières tâches » (calculees par accueil_taches.js) */
function donneesBlocs(roles) {
  var ctx = Journal.contexte(), moi = auteurCourant();
  var cartes = cartesATraiter(roles, moi, ctx.demandes, Donnees.vivantes(), ctx.stocks, ctx.parLigne, todayIso(), Peremption.jours());
  var taches = dernieresTaches(ctx.lignes || [], moi).map(function (x) {
    var it = Donnees.trouver(x.code);
    return { code: x.code, texte: texteTache(x, it ? it.name : x.code), titre: typeMouvement(x).titre, piece: it ? it.name : x.code, quand: dstr(x.t) + ' · ' + aliasDe(x.by || ''), icone: ICONE_TACHE[x.type] || 'fiche' };
  });
  /* alerte « Sauvegarde complete a faire » : seulement pour ceux qui peuvent sauvegarder (droit « danger » : Admin) */
  return { cartes: cartes, taches: taches, alerte: peut('danger', roles) ? sauvegardeATraiter(derniereSauvegardeEffective(), Date.now()) : null };
}
/* redessine les blocs sans fermer ceux que la personne a ouverts */
function majBlocs() {
  var h = $('home'); if (!h) return;
  var ouvert = { hta: !!($('hta') && $('hta').open), htd: !!($('htd') && $('htd').open) };
  var roles = Roles.liste(), b = donneesBlocs(roles), v = visibilite(roles);
  var vide = document.createElement('div'); vide.innerHTML = htmlBlocsAccueil(v, b.cartes, b.taches, b.alerte);
  var neuf = vide.firstChild; if (!neuf) return;
  h.innerHTML = neuf.innerHTML;
  if ($('hta')) $('hta').open = ouvert.hta; if ($('htd')) $('htd').open = ouvert.htd;
}
/* clics des blocs : une carte de « A traiter » ouvre son ecran ; « Valeur du stock » ouvre le rapport ; une tache ouvre la piece */
function brancherBlocs() {
  var h = $('home'); if (!h) return;
  h.onclick = function (ev) {
    var carte = ev.target.closest('[data-h]');
    if (carte) {
      var id = carte.getAttribute('data-h');
      if (id === 'cmd') ouvrirCommander();
      else if (id === 'per') ouvrirPeremptions();
      else if (id === 'sav') ouvrirSauvegardes(); /* « Sauvegarde complete a faire » : on ouvre l'ecran ou se trouve le bouton */
      else if (id === 'att') ouvrirDemandes(peut('decide', Roles.liste()) ? 'attente' : '');
      else ouvrirDemandes('approuvee'); /* rec : demandes a receptionner */
      return;
    }
    var tache = ev.target.closest('#htdl [data-c]');
    if (tache) { ouvrirPiece(tache.getAttribute('data-c')); return; }
    if (ev.target.closest('#hvh')) ouvrirRapports('valeur');
  };
}
function brancherListe() {
  var e = listeEtat, tm = 0;
  $('search').oninput = function () { e.recherche = this.value; e.limite = LIMITE; clearTimeout(tm); tm = setTimeout(majListe, 220); };
  $('sbar').onclick = function (ev) {
    if (ev.target.closest('#sbm')) { e.multi = !e.multi; majListe(); return; }
    var b = ev.target.closest('button[data-s]'); if (!b) return;
    var t = basculerTri(e.tri, b.getAttribute('data-s'), e.multi);
    if (!t) { toast('Maximum 3 critères de tri'); return; }
    e.tri = t; sv(KSORT, t); e.limite = LIMITE; majListe();
  };
  $('fil').onclick = function (ev) {
    var x = ev.target.closest('#fClx'); if (x) { ev.preventDefault(); e.classement = copie(CLASSEMENT_VIDE); e.limite = LIMITE; majListe(); return; }
    var b = ev.target.closest('button'); if (!b) return;
    if (b.id === 'fCl') { ouvrirFiltreClassement(); return; }
    var m = { fAll: '', lowBtn: 'cmd', fRq: 'rq', fRup: 'rup', fNeg: 'neg', fInv: 'inv' }[b.id]; if (m === undefined) return;
    e.statut = (m && e.statut === m) ? '' : m; e.limite = LIMITE; majListe();
  };
  $('list').onclick = function (ev) {
    if (ev.target.closest('li[data-more]')) { e.limite += LIMITE; majListe(); return; }
    var li = ev.target.closest('li[data-c]'); if (li) ouvrirPiece(li.getAttribute('data-c'));
  };
}
