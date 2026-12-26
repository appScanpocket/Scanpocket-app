/* Une piece : fonctions pures (aucun acces a l'ecran, au stockage ni au reseau) */
var DEFMAG = 'Principal';
function num(x) { var n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) ? n : 0; }
function r3(n) { return Math.round(n * 1000) / 1000; }
function fmt(n) { return n.toLocaleString('fr-BE', { maximumFractionDigits: 3 }); }
function dstr(t) { return new Date(t).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' }); }
/* minuscules sans accents : pour la recherche */
function fold(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function curOf(it) { return it ? (it.cur || it.code) : ''; }
/* lignes de stock de la fiche (champ lg, tableau ou objet) */
function lgArr(it) {
  var a = it && it.lg; if (!a) return [];
  if (!Array.isArray(a)) a = Object.keys(a).sort(function (x, y) { return x - y; }).map(function (k) { return a[k]; });
  return a.filter(function (l) { return l && l.id; });
}
function lgMulti(it) { return lgArr(it).length > 1; }
function lgTxt(it) { return lgArr(it).map(function (l) { return [l.mg, l.em, l.cd, l.un, l.pe, l.lt].join(' '); }).join(' '); }
/* stock = stock de depart de la fiche (qty) + somme des mouvements ; m = {code: somme des mouvements} */
function stockFrom(m, it) { return r3(num(it.qty) + (m[it.code] || 0)); }
/* derniere mise a jour : la fiche ou le dernier mouvement qui change le stock */
function majDe(it, derniers) { return Math.max(it.t || 0, (derniers && derniers[it.code]) || 0); }
/* texte sur lequel porte la recherche */
function texteRecherche(it) {
  return fold([it.code, it.cur || '', (it.alts || []).join(' '), it.ref || '', it.name, it.loc, it.note, it.cat || '', it.sc || '', it.fam || '', it.fo || '', lgTxt(it)].join(' '));
}

/* lignes de stock normalisees ; une piece sans lg a une seule ligne virtuelle (son emplacement et son stock de depart) */
var LG0 = 'a';
function lgFull(l) { return { id: String(l.id), mg: String(l.mg || DEFMAG), em: String(l.em || ''), cd: String(l.cd || ''), un: String(l.un || ''), pe: String(l.pe || ''), lt: String(l.lt || ''), q: num(l.q) }; }
function linesOf(it) {
  var a = lgArr(it);
  return a.length ? a.map(lgFull) : [{ id: LG0, mg: DEFMAG, em: (it && it.loc) || '', cd: '', un: '', pe: '', lt: '', q: num(it && it.qty) }];
}
/* libelle d'une ligne : magasin (si pas le principal), emplacement, conditionnement, unite, peremption, lot */
function lgLabel(l) {
  var p = [];
  if ((l.mg || DEFMAG) !== DEFMAG) p.push(l.mg);
  if (l.em) p.push(l.em); if (l.cd) p.push(l.cd); if (l.un) p.push(l.un);
  if (l.pe) p.push('péremption ' + afficherPeremption(l.pe)); if (l.lt) p.push('lot ' + l.lt);
  return p.length ? p.join(' · ') : (l.mg || DEFMAG);
}
/* destination d'une demande sur une piece a plusieurs lignes : « · [libelle de la ligne] » */
function lgTag(it, r) {
  if (!it || !r.lg || !lgMulti(it)) return '';
  var l = lgArr(it).filter(function (x) { return x.id === r.lg; })[0];
  return l ? ' · [' + lgLabel(lgFull(l)) + ']' : '';
}
function dtClean(t) { t = String(t || '').trim(); if (t.indexOf('·') === 0) t = t.slice(1).trim(); if (t.charAt(0) === '[') t = t.slice(1); if (t.charAt(t.length - 1) === ']') t = t.slice(0, -1); return t; }
function dfi(s) { return s ? s.split('-').reverse().join('/') : ''; }
/* date des noms de fichiers exportes : aaaammjj (iso = AAAA-MM-JJ, aujourd'hui par defaut) */
function jourFichier(iso) { return String(iso || todayIso()).replace(/-/g, ''); }
function todayIso() { var d = new Date(), p = function (v) { return (v < 10 ? '0' : '') + v; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function frDate(iso) { var p = String(iso).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function eur(n) {
  var t = (Math.round(n * 100) / 100).toFixed(2).split('.'), a = t[0], neg = a.charAt(0) === '-', o = '';
  if (neg) a = a.slice(1);
  while (a.length > 3) { o = ' ' + a.slice(-3) + o; a = a.slice(0, -3); }
  return (neg ? '−' : '') + a + o + ',' + t[1] + ' €';
}
