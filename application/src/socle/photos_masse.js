/* Photos en masse (calculs purs, aucun acces a l'ecran ni au reseau) : photos orphelines, correspondance fichier -> piece, noms et index de l'export. */
var EXT_IMAGE = { jpg: 1, jpeg: 1, png: 1, webp: 1, gif: 1 };
function extensionDe(nom) { var d = nom.lastIndexOf('.'); return d > -1 ? nom.slice(d + 1).toLowerCase() : ''; }
function baseDe(nom) { var b = nom.split('/').pop().split(String.fromCharCode(92)).pop(), d = b.lastIndexOf('.'); return d > 0 ? b.slice(0, d) : b; }
/* nom de fichier sans caracteres interdits */
function nomSur(t) { var mauvais = '\\/:*?"<>|', o = ''; for (var i = 0; i < t.length; i++) o += mauvais.indexOf(t.charAt(i)) > -1 ? '_' : t.charAt(i); return o; }
function guillemetsCsv(v) { v = String(v == null ? '' : v); return (v.indexOf(';') > -1 || v.indexOf('"') > -1 || v.indexOf('\n') > -1) ? '"' + v.replace(/"/g, '""') + '"' : v; }
/* octets et extension d'une photo « data:image/webp;base64,... » */
function octetsDePhoto(d) {
  var at = d.indexOf(';base64,'), ext = d.slice(5, at).split('/')[1] || 'webp'; if (ext === 'jpeg') ext = 'jpg';
  var b = atob(d.slice(at + 8)), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return { octets: u, ext: ext };
}
/* photos sans piece : cles = cles des photos du serveur ; avecCorbeille = compte aussi les photos des pieces supprimees */
function photosOrphelines(cles, pieces, avecCorbeille) {
  var vivantes = {}, corbeille = {};
  pieces.forEach(function (i) { (i.del ? corbeille : vivantes)[cleCode(i.code)] = 1; });
  return cles.filter(function (k) { return !vivantes[k] && (avecCorbeille || !corbeille[k]); });
}
/* correspondance nom de fichier -> piece : par code (actuel ou autre) ou par reference unique ; pieces = fiches vivantes */
function indexPhotos(pieces) {
  var m = {}, refs = {};
  pieces.forEach(function (it) {
    (it.alts || []).concat([it.cur, it.code]).forEach(function (c) { if (c) m[String(c).toLowerCase()] = it.code; });
    if (it.ref) { var r = String(it.ref).toLowerCase(); refs[r] = (refs[r] === undefined) ? it.code : null; }
  });
  return { codes: m, refs: refs };
}
/* images = [{ name (sans extension), blob }] ; existantes = { cle: 1 } (photos deja sur le serveur).
   Renvoie { toutes (une par piece, la derniere gagne), nouvelles (pas encore de photo), inconnues (noms), doublons, remplacees } */
function classerImages(images, index, existantes) {
  var par = {}, inconnues = [], doublons = 0;
  images.forEach(function (x) {
    var n = x.name.toLowerCase(), code = index.codes[n] || index.refs[n];
    if (!code) { inconnues.push(x.name); return; }
    if (par[code]) doublons++;
    par[code] = { code: code, blob: x.blob, name: x.name };
  });
  var toutes = Object.keys(par).map(function (c) { return par[c]; }), nouvelles = toutes.filter(function (x) { return !existantes[cleCode(x.code)]; });
  return { toutes: toutes, nouvelles: nouvelles, inconnues: inconnues, doublons: doublons, remplacees: toutes.length - nouvelles.length };
}
function estimationPhotos(n) {
  var mo = Math.round(n * 45 / 1024 * 10) / 10;
  return n + ' photo(s) enregistrée(s). Taille estimée : ' + mo + ' Mo sur 1 024 Mo gratuits (environ ' + (Math.round(n * 45 / 1024 / 1024 * 1000) / 10) + ' %).';
}
var PAQUET_ZIP = 500;
