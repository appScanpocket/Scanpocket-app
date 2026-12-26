/* Etiquettes code-barres (calculs purs, aucun acces a l'ecran) : EAN-13 (cle valide) ou Code 128 (autres codes), dessines par l'application.
   Choix des pieces, nombre d'exemplaires, largeur conseillee, ordre et coins de coupe des etiquettes. */
var C128 = ['11011001100', '11001101100', '11001100110', '10010011000', '10010001100', '10001001100', '10011001000', '10011000100', '10001100100', '11001001000', '11001000100', '11000100100', '10110011100', '10011011100', '10011001110', '10111001100', '10011101100', '10011100110', '11001110010', '11001011100', '11001001110', '11011100100', '11001110100', '11101101110', '11101001100', '11100101100', '11100100110', '11101100100', '11100110100', '11100110010', '11011011000', '11011000110', '11000110110', '10100011000', '10001011000', '10001000110', '10110001000', '10001101000', '10001100010', '11010001000', '11000101000', '11000100010', '10110111000', '10110001110', '10001101110', '10111011000', '10111000110', '10001110110', '11101110110', '11010001110', '11000101110', '11011101000', '11011100010', '11011101110', '11101011000', '11101000110', '11100010110', '11101101000', '11101100010', '11100011010', '11101111010', '11001000010', '11110001010', '10100110000', '10100001100', '10010110000', '10010000110', '10000101100', '10000100110', '10110010000', '10110000100', '10011010000', '10011000010', '10000110100', '10000110010', '11000010010', '11001010000', '11110111010', '11000010100', '10001111010', '10100111100', '10010111100', '10010011110', '10111100100', '10011110100', '10011110010', '11110100100', '11110010100', '11110010010', '11011011110', '11011110110', '11110110110', '10101111000', '10100011110', '10001011110', '10111101000', '10111100010', '11110101000', '11110100010', '10111011110', '10111101110', '11101011110', '11110101110', '11010000100', '11010010000', '11010011100', '1100011101011'];
var EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
var EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
var EAN_R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
var EAN_P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function bitsEan13(code) {
  var par = EAN_P[Number(code.charAt(0))], b = '101', i;
  for (i = 1; i <= 6; i++) b += (par.charAt(i - 1) === 'L' ? EAN_L : EAN_G)[Number(code.charAt(i))];
  b += '01010';
  for (i = 7; i <= 12; i++) b += EAN_R[Number(code.charAt(i))];
  return b + '101';
}
function bitsC128(text) {
  var v, s, i, c, pos = 1, n = text.length;
  if (/^[0-9]{4,}$/.test(text)) {
    /* sous-jeu C : deux chiffres par symbole ; si le nombre de chiffres est impair, le dernier passe en sous-jeu B */
    v = [105]; s = 105;
    for (i = 0; i + 1 < n; i += 2) { c = parseInt(text.substr(i, 2), 10); v.push(c); s += c * pos; pos++; }
    if (n % 2) { v.push(100); s += 100 * pos; pos++; c = text.charCodeAt(n - 1) - 32; v.push(c); s += c * pos; pos++; }
  } else {
    v = [104]; s = 104;
    for (i = 0; i < n; i++) { c = text.charCodeAt(i); if (c < 32 || c > 126) return null; v.push(c - 32); s += (c - 32) * pos; pos++; }
  }
  v.push(s % 103); v.push(106);
  return v.map(function (x) { return C128[x]; }).join('');
}
/* le code-barres d'un code : { bits ('1' = barre), quiet (marge, en modules), txt (texte sous les barres) } ou null si le code n'est pas imprimable */
function codeBarres(code) {
  code = String(code);
  if (code.length === 13 && /^[0-9]+$/.test(code) && eanOk(code)) return { bits: bitsEan13(code), quiet: 9, txt: code.charAt(0) + ' ' + code.slice(1, 7) + ' ' + code.slice(7) };
  var b = bitsC128(code); return b ? { bits: b, quiet: 6, txt: code } : null;
}
var LAB_MAX_A4 = 194; /* largeur utile d'une page A4, en mm */
var LAB_DEFAUT = { nom: true, ref: true, emp: false, w: 60, h: 30, cols: 3, n: 1, bd: 'none' };
function bornerEntier(v, defaut, bas, haut) { v = parseInt(v, 10); if (!isFinite(v)) v = defaut; return Math.max(bas, Math.min(haut, v)); }
/* reglages saisis -> reglages valides (dimensions bornees) */
function configEtiquette(s) {
  s = s || {};
  return { nom: s.nom !== false, ref: s.ref !== false, emp: !!s.emp, w: bornerEntier(s.w, 60, 20, 200), h: bornerEntier(s.h, 30, 10, 150), cols: bornerEntier(s.cols, 3, 1, 8), n: bornerEntier(s.n, 1, 1, 99), bd: s.bd || 'none' };
}
/* les pieces choisies par un mode : all, flt (recherche de l'accueil), made (codes fabriques 200/210/220) ; man = pas de changement */
function piecesDuMode(mode, pieces, recherche) {
  var q = fold(String(recherche || '').trim());
  return pieces.filter(function (i) {
    return mode === 'all' || (mode === 'flt' && (!q || texteRecherche(i).indexOf(q) > -1)) || (mode === 'made' && /^2[012]0[0-9]{10}$/.test(curOf(i)));
  });
}
/* la liste proposee : filtree par le texte saisi, par nom */
function listeEtiquettes(pieces, filtre) {
  var q = fold(String(filtre || '').trim());
  return pieces.filter(function (i) { return !q || fold([i.code, i.cur || '', i.ref || '', i.name].join(' ')).indexOf(q) > -1; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); });
}
/* exemplaires d'une piece : le nombre saisi dans la liste, sinon le nombre par defaut */
function copiesEtiquette(saisi, defaut) { var v = parseInt(saisi, 10); return isFinite(v) && v > 0 ? Math.min(v, 99) : defaut; }
/* etat de l'interrupteur « tout cocher » pour les pieces visibles : 'tout' | 'rien' | 'partiel' */
function etatToutCocher(visibles, sel) {
  var n = visibles.filter(function (i) { return sel[i.code]; }).length;
  return n === 0 ? 'rien' : (n === visibles.length ? 'tout' : 'partiel');
}
/* coche (ou decoche) toutes les pieces visibles, sans toucher aux autres */
function basculerVisibles(visibles, sel) {
  var coche = etatToutCocher(visibles, sel) !== 'tout', out = {}; for (var k in sel) out[k] = sel[k];
  visibles.forEach(function (i) { if (coche) out[i.code] = true; else delete out[i.code]; });
  return out;
}
/* largeur conseillee (mm) pour que le plus long code des pieces choisies se scanne bien ; 0 si aucun code */
function largeurConseillee(pieces) {
  var mod = 0; pieces.forEach(function (i) { var b = codeBarres(curOf(i)); if (b) mod = Math.max(mod, b.bits.length + 2 * b.quiet); });
  return { modules: mod, mm: mod ? Math.ceil(mod * 0.45 + 3) : 0 };
}
/* les etiquettes a imprimer, dans l'ordre : [{ it, pos }] ; pos = coins de coupe dessines par chaque etiquette (pas deux fois entre voisines) */
function sequenceEtiquettes(pieces, sel, nbSaisis, cfg) {
  var seq = [];
  pieces.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); }).forEach(function (i) {
    if (!sel[i.code]) return;
    for (var n = copiesEtiquette(nbSaisis[i.code], cfg.n); n > 0; n--) seq.push(i);
  });
  var N = seq.length, C = cfg.cols;
  return seq.map(function (i, k) {
    var noRight = (k % C === C - 1) || k + 1 >= N, noBelow = k + C >= N;
    return { it: i, pos: { tl: 1, tr: noRight, bl: noBelow, br: noRight && noBelow } };
  });
}
