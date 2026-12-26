/* Codes-barres d'une piece : cle de controle, code interne 200 et liste des autres codes (calculs purs) */
/* cle de controle EAN-13 d'un corps de 12 chiffres */
function eanCle(c) { var s = 0, i; for (i = 0; i < c.length; i++) s += Number(c.charAt(i)) * (i % 2 === 0 ? 1 : 3); return String((10 - s % 10) % 10); }
/* prochain code interne libre : 200 + 9 chiffres + cle de controle. codesConnus = tous les codes deja utilises (pieces supprimees comprises) */
function prochainCode200(codesConnus) {
  var seq = 0, pris = {}, corps, code;
  codesConnus.forEach(function (c) { if (c) { pris[c] = 1; if (/^200\d{10}$/.test(c)) { var n = parseInt(c.slice(3, 12), 10); if (n > seq) seq = n; } } });
  do { seq++; corps = '200' + ('000000000' + seq).slice(-9); code = corps + eanCle(corps); } while (pris[code]);
  return code;
}
/* ajoute un code a la liste « autres codes » (separes par des virgules) sans doublon */
function ajouterAutreCode(liste, code) {
  var a = String(liste).split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (a.indexOf(code) < 0) a.push(code);
  return a.join(', ');
}
/* rattacher un code scanne a une piece : il devient son code actuel ; l'ancien code actuel et le code d'origine restent reconnus au scan. Renvoie la piece mise a jour (copie). */
function rattacherCode(it, code) {
  var c = {}; for (var f in it) c[f] = it[f];
  var alts = (it.alts || []).slice(), ancien = curOf(it);
  if (ancien !== code && alts.indexOf(ancien) < 0) alts.push(ancien);
  if (it.code !== code && alts.indexOf(it.code) < 0) alts.push(it.code);
  alts = alts.filter(function (x) { return x !== code; });
  c.cur = code === it.code ? undefined : code; c.alts = alts.length ? alts : undefined;
  return c;
}
