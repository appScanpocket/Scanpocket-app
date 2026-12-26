/* Lecture de codes-barres : validation et confirmation (fonctions pures, aucun acces a l'ecran ni a la camera) */
/* cle de controle EAN/UPC */
function eanOk(s) {
  var n = s.length, sum = 0, i;
  for (i = 0; i < n - 1; i++) sum += ((n - 1 - i) % 2 === 1) ? Number(s[i]) * 3 : Number(s[i]);
  return (10 - sum % 10) % 10 === Number(s[n - 1]);
}
var LECTURE_VIDE = { lastCode: '', lastTime: 0, lastSeen: 0, cand: '', candN: 0, candT: 0 };
var FORMATS_EAN = { EAN_13: 1, EAN_8: 1, UPC_A: 1 };
/* Une lecture de la camera. Renvoie { action: 'ignorer' | 'rejet' | 'attente' | 'valide', message, etat }.
   Un EAN doit avoir une cle valide ; il faut 1 lecture identique pour un EAN, 2 pour les autres codes, 3 en mode precis. */
function evaluerLecture(texte, format, etat, now, precis) {
  var e = {}; for (var f in etat) e[f] = etat[f];
  if (texte === e.lastCode) {
    var cont = now - e.lastSeen < 1500; e.lastSeen = now;
    if (cont || now - e.lastTime < 2000) return { action: 'ignorer', message: '', etat: e };
  }
  var ean = !!FORMATS_EAN[format];
  if (ean && (!/^\d+$/.test(texte) || !eanOk(texte))) return { action: 'rejet', message: 'Rejeté (clé invalide) : ' + texte, etat: e };
  var need = precis ? 3 : (ean ? 1 : 2);
  if (texte !== e.cand || now - e.candT > 1500) { e.cand = texte; e.candN = 0; }
  e.candN++; e.candT = now;
  var message = 'Lu : ' + texte + ' (' + (format || '?') + ')' + (need > 1 ? ' ' + e.candN + '/' + need : '');
  if (e.candN < need) return { action: 'attente', message: message, etat: e };
  e.cand = ''; e.candN = 0; e.lastCode = texte; e.lastTime = now;
  return { action: 'valide', message: message, etat: e };
}
