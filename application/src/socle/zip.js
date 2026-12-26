/* Archives ZIP sans bibliotheque (calculs purs) : ecriture « stockee » (sans compression) et lecture (avec decompression du navigateur).
   Sert aux fichiers Excel (.xlsx) et aux photos en masse. */
var CRC_T = null;
function crc32(u) {
  if (!CRC_T) { CRC_T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); CRC_T[n] = c >>> 0; } }
  var c2 = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c2 = CRC_T[(c2 ^ u[i]) & 255] ^ (c2 >>> 8); return (c2 ^ 0xFFFFFFFF) >>> 0;
}
/* fichiers = [{ name, text } ou { name, bytes }] -> octets de l'archive ; un fichier peut porter comprime (octets deja compresses en deflate brut, voir zipCompresse) : il est alors ecrit compresse */
function zipStore(fichiers) {
  var enc = new TextEncoder(), parts = [], cen = [], off = 0;
  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  fichiers.forEach(function (f) {
    var nm = enc.encode(f.name), d = f.bytes || enc.encode(f.text), crc = crc32(d), c = f.comprime || d, methode = f.comprime ? 8 : 0;
    var lh = [0x50, 0x4b, 3, 4].concat(u16(20), u16(0x0800), u16(methode), u16(0), u16(0x21), u32(crc), u32(c.length), u32(d.length), u16(nm.length), u16(0));
    parts.push(new Uint8Array(lh), nm, c);
    cen.push([0x50, 0x4b, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(methode), u16(0), u16(0x21), u32(crc), u32(c.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), nm);
    off += lh.length + nm.length + c.length;
  });
  var cl = 0, cp = []; cen.forEach(function (c) { var a = c instanceof Uint8Array ? c : new Uint8Array(c); cp.push(a); cl += a.length; });
  var fin = new Uint8Array([0x50, 0x4b, 5, 6].concat(u16(0), u16(0), u16(fichiers.length), u16(fichiers.length), u32(cl), u32(off), u16(0)));
  var tout = parts.concat(cp, [fin]), total = 0; tout.forEach(function (a) { total += a.length; });
  var out = new Uint8Array(total), o = 0; tout.forEach(function (a) { out.set(a, o); o += a.length; }); return out;
}
/* compression (deflate brut) par le navigateur ; sans CompressionStream (navigateur ancien) la promesse est rejetee et zipCompresse ecrit sans compression */
function deflateRaw(octets) {
  if (typeof CompressionStream === 'undefined') return Promise.reject(new Error('compression indisponible'));
  var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter();
  w.write(octets); w.close();
  return new Response(cs.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
}
/* comme zipStore mais compresse chaque fichier ; renvoie une promesse des octets de l'archive */
function zipCompresse(fichiers) {
  var enc = new TextEncoder();
  return Promise.all(fichiers.map(function (f) {
    var d = f.bytes || enc.encode(f.text);
    return deflateRaw(d).then(function (c) { return { name: f.name, bytes: d, comprime: c }; }, function () { return { name: f.name, bytes: d }; });
  })).then(zipStore);
}
/* lecture */
function zip16(d, o) { return d[o] | d[o + 1] << 8; }
function zip32(d, o) { return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) + d[o + 3] * 16777216; }
function inflateRaw(octets) {
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Ce navigateur ne sait pas lire les archives compressées : utilise un fichier CSV UTF-8 ou des images seules.'));
  var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
  w.write(octets); w.close();
  return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
}
/* repertoire d'une archive : { d (octets), e: { nom: { method, csize, lho } } } ; leve une erreur si ce n'est pas une archive */
function zipEntrees(tampon) {
  var d = new Uint8Array(tampon), i = d.length - 22;
  while (i >= 0 && zip32(d, i) !== 0x06054b50) i--;
  if (i < 0) throw new Error('Archive illisible (fin de fichier introuvable)');
  var n = zip16(d, i + 10), off = zip32(d, i + 16), out = {};
  for (var k = 0; k < n; k++) {
    if (zip32(d, off) !== 0x02014b50) break;
    var nl = zip16(d, off + 28), el = zip16(d, off + 30), cl = zip16(d, off + 32);
    out[new TextDecoder().decode(d.subarray(off + 46, off + 46 + nl))] = { method: zip16(d, off + 10), csize: zip32(d, off + 20), lho: zip32(d, off + 42) };
    off += 46 + nl + el + cl;
  }
  return { d: d, e: out };
}
function zipLireOctets(z, nom) {
  var e = z.e[nom]; if (!e) return Promise.resolve(null);
  var o = e.lho, debut = o + 30 + zip16(z.d, o + 26) + zip16(z.d, o + 28), brut = z.d.subarray(debut, debut + e.csize);
  return e.method === 0 ? Promise.resolve(brut) : inflateRaw(brut);
}
function zipLireTexte(z, nom) { return zipLireOctets(z, nom).then(function (b) { return b ? new TextDecoder('utf-8').decode(b) : null; }); }
