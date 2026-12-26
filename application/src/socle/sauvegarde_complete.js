/* Sauvegarde JSON COMPLETE (version 4) et sa restauration : toutes les donnees de l'environnement (dev, test ou prod) dans un seul fichier, sans les personnes, l'annuaire, les acces ni les photos.
   Calculs purs : la lecture sur le serveur et l'ecriture sont dans ecrans\sauvegarde_complete.js. Sans lien avec « Telecharger JSON » / « Restaurer un JSON » (socle\sauvegardes.js, format version 3). */
var KSAUVJSON = 'scanpocket_sauvjson_v1' + SFX; /* date de la derniere sauvegarde complete faite depuis cet appareil (vidée à la déconnexion volontaire) */
var SAUVEGARDE_VERSION = 4;
var SAUVEGARDE_APP = 'scanpocket'; /* valeur de `app` dans le fichier : un fichier de l'ancienne application ('inventaire-pieces') est refuse */
var SAUVEGARDE_BLOCS = ['items', 'mouvements', 'magasins', 'prix', 'inventaires', 'reglages', 'ext'];
var NOTE_RESTAURATION_JSON = 'Restauration JSON';
function pad2(n) { return (n < 10 ? '0' : '') + n; }
/* nom du fichier : PROD_jsonfull_20261015-0930.json.zip (environnement, jsonfull, date, heure locale de l'appareil : les fichiers se rangent par environnement puis par date) ; le JSON qu'il contient porte le meme nom en .json */
function nomSauvegardeComplete(env, quand, extension) {
  var d = new Date(quand);
  return String(env || 'PROD').toUpperCase() + '_jsonfull_' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.' + (extension || 'json.zip');
}
/* nombre d'elements de chaque bloc */
function compterSauvegarde(o) {
  var c = {}; SAUVEGARDE_BLOCS.forEach(function (b) { c[b] = Object.keys(o[b] || {}).length; });
  if (o.images && typeof o.images === 'object') c.images = Object.keys(o.images).length; /* les photos sont un bloc facultatif (case « inclure les photos ») */
  return c;
}
/* d = { items, mouvements, magasins, prix, inventaires, reglages, ext, images (facultatif : photos) } (objets lus sur le serveur, null accepte) ; meta = { env, versionApp, par, maintenant } */
function fabriquerSauvegardeComplete(d, meta) {
  var blocs = {}; SAUVEGARDE_BLOCS.forEach(function (b) { blocs[b] = (d && d[b]) || {}; });
  if (d && d.images) blocs.images = d.images;
  var o = { app: SAUVEGARDE_APP, version: SAUVEGARDE_VERSION, exporte: new Date(meta.maintenant).toISOString(), environnement: String(meta.env || 'PROD').toUpperCase(), versionApplication: meta.versionApp, par: meta.par, comptes: compterSauvegarde(blocs) };
  SAUVEGARDE_BLOCS.forEach(function (b) { o[b] = blocs[b]; });
  if (blocs.images) o.images = blocs.images;
  return o;
}
/* lit et controle un fichier : { ok: true, sauv } ou { ok: false, erreur } ; les nombres du bloc « comptes » doivent correspondre a ce que le fichier contient */
function lireSauvegardeComplete(texte) {
  var o; try { o = JSON.parse(texte); } catch (e) { return { ok: false, erreur: 'Fichier illisible (ce n\'est pas du JSON).' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.app !== SAUVEGARDE_APP) return { ok: false, erreur: 'Ce fichier n\'est pas une sauvegarde de Scanpocket.' };
  if (o.version !== SAUVEGARDE_VERSION) return { ok: false, erreur: 'Ce fichier n\'est pas une sauvegarde complète (version ' + SAUVEGARDE_VERSION + ' attendue, trouvée : ' + o.version + ').' };
  if (!o.environnement || !o.exporte || isNaN(Date.parse(o.exporte))) return { ok: false, erreur: 'Fichier incomplet (environnement ou date manquants).' };
  for (var i = 0; i < SAUVEGARDE_BLOCS.length; i++) {
    var b = SAUVEGARDE_BLOCS[i];
    if (o[b] === undefined) o[b] = {};
    if (!o[b] || typeof o[b] !== 'object' || Array.isArray(o[b])) return { ok: false, erreur: 'Fichier incomplet : le bloc « ' + b + ' » est invalide.' };
  }
  if (o.images !== undefined && (!o.images || typeof o.images !== 'object' || Array.isArray(o.images))) return { ok: false, erreur: 'Fichier incomplet : le bloc « images » est invalide.' };
  var c = compterSauvegarde(o), attendu = o.comptes || {}, cles = Object.keys(c).concat(Object.keys(attendu).filter(function (k) { return !(k in c); }));
  for (var j = 0; j < cles.length; j++) if (attendu[cles[j]] !== c[cles[j]]) return { ok: false, erreur: 'Fichier incohérent : « ' + cles[j] + ' » devrait contenir ' + attendu[cles[j]] + ' élément(s), il en contient ' + c[cles[j]] + ' (fichier tronqué ?).' };
  return { ok: true, sauv: o };
}
/* ligne de resume d'un fichier */
function resumeSauvegardeComplete(s) {
  var c = s.comptes || compterSauvegarde(s);
  return 'Fichier du ' + dstr(Date.parse(s.exporte)) + ' · ' + s.environnement + (s.versionApplication ? ' · version ' + s.versionApplication : '') + ' : ' + fmt(c.items) + ' article(s), ' + fmt(c.mouvements) + ' mouvement(s), ' + fmt(c.magasins) + ' magasin(s), ' + fmt(c.prix) + ' prix' + (c.images !== undefined ? ', ' + fmt(c.images) + ' photo(s)' : '') + '.';
}
/* nombre de jours au-dela duquel une sauvegarde complete est « en retard » (ligne orange sur l'ecran Sauvegardes, carte « A traiter » de l'accueil des Admin) */
var SEUIL_SAUVEGARDE_JOURS = 7;
function joursDepuis(t, maintenant) { return Math.floor((maintenant - t) / 864e5); }
/* carte « A traiter » de l'accueil : null si la derniere sauvegarde complete (la plus recente connue, toutes personnes confondues) date de 7 jours ou moins */
function sauvegardeATraiter(derniere, maintenant) {
  if (derniere && joursDepuis(derniere, maintenant) <= SEUIL_SAUVEGARDE_JOURS) return null;
  return { titre: 'Sauvegarde complète à faire', sous: derniere ? 'la dernière date d’il y a ' + joursDepuis(derniere, maintenant) + ' jours' : 'aucune sauvegarde complète enregistrée' };
}
/* « Derniere sauvegarde complete : 15/10/2026 a 09:30 (il y a 2 jours) » ; ancien = plus de 7 jours (ou jamais) pour l'afficher en orange */
function texteDerniereSauvegarde(t, maintenant) {
  if (!t) return { texte: 'Aucune sauvegarde complète enregistrée.', ancien: true };
  var d = new Date(t), jours = joursDepuis(t, maintenant);
  return { texte: 'Dernière sauvegarde complète : ' + pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ' (' + (jours < 1 ? "aujourd'hui" : 'il y a ' + jours + ' jour' + (jours > 1 ? 's' : '')) + ')', ancien: jours > SEUIL_SAUVEGARDE_JOURS };
}
/* le fichier vient-il de cet environnement (dev / test / prod) ? (la restauration est refusee sinon) */
function sauvegardeDeCetEnv(s, env) { return String(s.environnement).toUpperCase() === String(env).toUpperCase(); }
/* PLAN de restauration. sauv = fichier controle ; actuelles = toutes les fiches actuelles (supprimees comprises) ; parLigneActuel = Journal.contexte().parLigne ; magasinsActuels = noms ; moi, maintenant.
   Le journal n'est pas reecrit (il est en ajout seul) : le stock de chaque ligne est ramene a celui du fichier par des mouvements d'import « Restauration JSON ».
   Renvoie { fiches (a ecrire, y compris les retraits), mouvements ([[code, delta, extra]]), magasins (noms a ajouter), prix ({cle: enregistrement}), nbRestaurees, nbRetirees, nbCorrections } */
function planRestaurationComplete(sauv, actuelles, parLigneActuel, magasinsActuels, moi, maintenant, demandesActuelles) {
  var res = { fiches: [], mouvements: [], magasins: [], prix: {}, images: {}, nbRestaurees: 0, nbRetirees: 0, nbCorrections: 0, nbDemandesCloturees: 0 };
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  var parLigneFichier = calculerStocks(Object.keys(sauv.mouvements).map(function (k) { return sauv.mouvements[k]; })).parLigne, actuel = {}, dansFichier = {};
  actuelles.forEach(function (p) { actuel[p.code] = p; });
  Object.keys(sauv.items).forEach(function (k) {
    var b = sauv.items[k]; if (!b || !b.code) return;
    dansFichier[b.code] = 1;
    var rec = clone(b), a = actuel[b.code]; rec.t = maintenant; rec.by = moi;
    /* les regles exigent cb = vide, inchange ou son propre code, et db = inchange ou son propre code : l'auteur d'origine du fichier n'est pas conserve */
    rec.cb = a && a.cb !== undefined ? a.cb : moi;
    if (b.del) { /* elle etait dans la corbeille au moment de la sauvegarde */
      if (a && a.del) return;
      rec.db = moi;
      res.fiches.push(rec); res.nbRestaurees++; return;
    }
    delete rec.del; delete rec.d; delete rec.db;
    res.fiches.push(rec); res.nbRestaurees++;
    var voulu = stocksParLigne(b, parLigneFichier[b.code]), courant = stocksParLigne(rec, (parLigneActuel || {})[b.code]), lignes = [];
    Object.keys(voulu).forEach(function (id) { if (r3((voulu[id] || 0) - (courant[id] || 0))) lignes.push({ id: id, st0: courant[id] || 0, q: voulu[id] || 0 }); });
    if (lignes.length) {
      var L = linesOf(rec), simple = L.length === 1 && ligneSimple(L[0]);
      mouvementsDesLignes(b.code, lignes, simple, '').forEach(function (m) { m[2].type = 'import'; m[2].note = NOTE_RESTAURATION_JSON; res.mouvements.push(m); res.nbCorrections++; });
    }
  });
  /* un article ABSENT du fichier (cree apres la sauvegarde) va a la corbeille, et son stock est remis a zero par un mouvement (sortie, ou entree si negatif) « Restauration JSON », comme « Supprimer » : aucun stock fantome ne revient s'il est restaure depuis la corbeille */
  actuelles.forEach(function (p) {
    if (p.del || dansFichier[p.code]) return;
    res.fiches.push(fabriquerSuppression(p, moi, maintenant)); res.nbRetirees++;
    var cour = stocksParLigne(p, (parLigneActuel || {})[p.code]), aZero = [];
    Object.keys(cour).forEach(function (id) { if (r3(cour[id] || 0)) aZero.push({ id: id, st0: cour[id], q: 0 }); });
    if (aZero.length) {
      var Lp = linesOf(p), simpleP = Lp.length === 1 && ligneSimple(Lp[0]);
      mouvementsDesLignes(p.code, aZero, simpleP, '').forEach(function (m) { m[2].note = NOTE_RESTAURATION_JSON; res.mouvements.push(m); res.nbCorrections++; });
    }
    /* ses demandes encore ouvertes sont cloturees, comme « Supprimer » : plus de tache fantome a l'accueil, plus de blocage d'une nouvelle demande pour ce code */
    mouvementsClotureDemandes(p.code, demandesActuelles, NOTE_RESTAURATION_JSON).forEach(function (m) { res.mouvements.push(m); res.nbDemandesCloturees++; });
  });
  var connus = {}; (magasinsActuels || []).forEach(function (n) { connus[String(n).toLowerCase()] = 1; });
  Object.keys(sauv.magasins).forEach(function (k) { var n = sauv.magasins[k] && sauv.magasins[k].n; if (n && !connus[String(n).toLowerCase()]) { connus[String(n).toLowerCase()] = 1; res.magasins.push(n); } });
  Object.keys(sauv.prix).forEach(function (k) { /* les regles exigent by = la personne qui ecrit : l'auteur d'origine n'est pas conserve */
    var p = sauv.prix[k]; if (!p || !p.h) return;
    var n = { h: clone(p.h), t: maintenant, by: moi }; if (p.pv !== undefined) n.pv = p.pv; if (p.tva !== undefined) n.tva = p.tva;
    res.prix[k] = n;
  });
  /* photos (seulement si le fichier en contient : case « inclure les photos » cochee a la sauvegarde) ; meme regle : by = la personne qui ecrit */
  Object.keys(sauv.images || {}).forEach(function (k) {
    var im = sauv.images[k]; if (!im || typeof im.d !== 'string') return;
    var n = { d: im.d, t: maintenant, by: moi }; if (typeof im.m === 'string') n.m = im.m;
    res.images[k] = n;
  });
  return res;
}
