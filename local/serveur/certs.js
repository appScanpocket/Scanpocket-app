'use strict';
/* Certificats HTTPS locaux, sans aucune dependance ni outil externe (ni openssl) :
   - une autorite de certification locale (CA, valable 10 ans), a installer UNE fois sur chaque telephone ;
   - un certificat serveur (825 jours) signe par cette CA, valable pour le nom et les adresses IP du PC, regenere automatiquement si ils changent.
   Le navigateur exige HTTPS pour la camera, le service worker et l'installation de l'appli. */
const crypto = require('crypto'), fs = require('fs'), path = require('path');

/* ---- encodeur ASN.1 / DER minimal ---- */
const lg = n => (n < 128 ? Buffer.from([n]) : n < 256 ? Buffer.from([0x81, n]) : Buffer.from([0x82, n >> 8, n & 255]));
const tlv = (tag, ...parts) => { const c = Buffer.concat(parts); return Buffer.concat([Buffer.from([tag]), lg(c.length), c]); };
const seq = (...p) => tlv(0x30, ...p), set = (...p) => tlv(0x31, ...p);
const entier = b => { b = Buffer.from(b); while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return tlv(0x02, b); };
const oid = s => { const a = s.split('.').map(Number), o = [a[0] * 40 + a[1]]; for (const n of a.slice(2)) { const t = []; let v = n; t.unshift(v & 127); v >>= 7; while (v) { t.unshift((v & 127) | 128); v >>= 7; } o.push(...t); } return tlv(0x06, Buffer.from(o)); };
const utf8 = s => tlv(0x0c, Buffer.from(s, 'utf8')), octets = b => tlv(0x04, b), bits = (b, inutilises) => tlv(0x03, Buffer.from([inutilises || 0]), b);
const bool = v => tlv(0x01, Buffer.from([v ? 255 : 0])), nul = () => Buffer.from([5, 0]);
const ctx = (n, ...p) => tlv(0xa0 + n, ...p), ctxPrim = (n, b) => tlv(0x80 + n, b);
const date = d => { const p = x => String(x).padStart(2, '0'), y = d.getUTCFullYear(); const s = (y >= 2050 ? [y] : [String(y).slice(2)]).join('') + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z'; return tlv(y >= 2050 ? 0x18 : 0x17, Buffer.from(s)); };
const nom = cn => seq(set(seq(oid('2.5.4.10'), utf8('Scanpocket'))), set(seq(oid('2.5.4.3'), utf8(cn))));
const algo = () => seq(oid('1.2.840.113549.1.1.11'), nul()); /* sha256WithRSAEncryption */
const ext = (o, critique, valeur) => seq(oid(o), ...(critique ? [bool(true)] : []), octets(valeur));
const ip4 = s => Buffer.from(s.split('.').map(Number));

function pem(type, der) { return '-----BEGIN ' + type + '-----\n' + der.toString('base64').replace(/(.{64})/g, '$1\n').replace(/\n$/, '') + '\n-----END ' + type + '-----\n'; }
const pub = k => (k.type === 'private' ? crypto.createPublicKey(k) : k);
function cleDer(cle) { return pub(cle).export({ type: 'spki', format: 'der' }); }
function empreinteCle(cle) { return crypto.createHash('sha1').update(pub(cle).export({ type: 'pkcs1', format: 'der' })).digest(); }

function certificat({ sujet, emetteur, cleSujet, cleEmetteur, serie, debut, fin, extensions }) {
  const tbs = seq(ctx(0, entier(Buffer.from([2]))), entier(serie), algo(), nom(emetteur), seq(date(debut), date(fin)), nom(sujet), cleDer(cleSujet), ctx(3, seq(...extensions)));
  const sig = crypto.sign('sha256', tbs, cleEmetteur);
  return seq(tbs, algo(), bits(sig));
}
const jours = n => new Date(Date.now() + n * 86400000);

function creerAutorite() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const ski = empreinteCle(publicKey);
  const der = certificat({
    sujet: 'Scanpocket CA locale', emetteur: 'Scanpocket CA locale', cleSujet: publicKey, cleEmetteur: privateKey, serie: crypto.randomBytes(16), debut: jours(-1), fin: jours(3650),
    extensions: [ext('2.5.29.19', true, seq(bool(true))), ext('2.5.29.15', true, bits(Buffer.from([0x06]), 1)), ext('2.5.29.14', false, octets(ski))] /* CA, keyCertSign + cRLSign, SKI */
  });
  return { certPem: pem('CERTIFICATE', der), certDer: der, clePem: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
}
/* hotes : noms DNS et adresses IPv4 du PC */
function creerServeur(autorite, hotes) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const cleCA = crypto.createPrivateKey(autorite.clePem), caPub = crypto.createPublicKey(cleCA);
  const dns = hotes.filter(h => !/^\d+\.\d+\.\d+\.\d+$/.test(h)), ips = hotes.filter(h => /^\d+\.\d+\.\d+\.\d+$/.test(h));
  const san = seq(...dns.map(d => ctxPrim(2, Buffer.from(d))), ...ips.map(i => ctxPrim(7, ip4(i))));
  const der = certificat({
    sujet: dns[0] || ips[0] || 'scanpocket', emetteur: 'Scanpocket CA locale', cleSujet: publicKey, cleEmetteur: cleCA, serie: crypto.randomBytes(16), debut: jours(-1), fin: jours(825),
    extensions: [
      ext('2.5.29.19', true, seq()), ext('2.5.29.15', true, bits(Buffer.from([0xa0]), 5)), /* digitalSignature + keyEncipherment */
      ext('2.5.29.37', false, seq(oid('1.3.6.1.5.5.7.3.1'))), /* serverAuth */
      ext('2.5.29.17', false, san), ext('2.5.29.14', false, octets(empreinteCle(publicKey))),
      ext('2.5.29.35', false, seq(ctxPrim(0, empreinteCle(caPub)))) /* AKI */
    ]
  });
  return { certPem: pem('CERTIFICATE', der) + autorite.certPem, clePem: privateKey.export({ type: 'pkcs8', format: 'pem' }), hotes: hotes.slice().sort() };
}

/* dossier : certificats\ (ca.pem, ca.key.pem, serveur.pem, serveur.key.pem, hotes.json) ; le certificat serveur est refait si la liste d'hotes change ou s'il expire dans moins de 30 jours */
function preparer(dossier, hotes) {
  fs.mkdirSync(dossier, { recursive: true });
  const f = n => path.join(dossier, n);
  let autorite;
  if (fs.existsSync(f('ca.pem')) && fs.existsSync(f('ca.key.pem'))) autorite = { certPem: fs.readFileSync(f('ca.pem'), 'utf8'), clePem: fs.readFileSync(f('ca.key.pem'), 'utf8') };
  else { autorite = creerAutorite(); fs.writeFileSync(f('ca.pem'), autorite.certPem); fs.writeFileSync(f('ca.key.pem'), autorite.clePem, { mode: 0o600 }); try { fs.unlinkSync(f('serveur.pem')); } catch (e) { /* aucun */ } }
  let srv = null; const liste = hotes.slice().sort();
  if (fs.existsSync(f('serveur.pem')) && fs.existsSync(f('serveur.key.pem')) && fs.existsSync(f('hotes.json'))) {
    try {
      const memes = JSON.stringify(JSON.parse(fs.readFileSync(f('hotes.json'), 'utf8'))) === JSON.stringify(liste);
      const x = new crypto.X509Certificate(fs.readFileSync(f('serveur.pem'), 'utf8').split('-----END CERTIFICATE-----')[0] + '-----END CERTIFICATE-----\n');
      if (memes && new Date(x.validTo).getTime() - Date.now() > 30 * 86400000) srv = { certPem: fs.readFileSync(f('serveur.pem'), 'utf8'), clePem: fs.readFileSync(f('serveur.key.pem'), 'utf8') };
    } catch (e) { srv = null; }
  }
  let regenere = false;
  if (!srv) { srv = creerServeur(autorite, liste); regenere = true; fs.writeFileSync(f('serveur.pem'), srv.certPem); fs.writeFileSync(f('serveur.key.pem'), srv.clePem, { mode: 0o600 }); fs.writeFileSync(f('hotes.json'), JSON.stringify(liste)); }
  return { cert: srv.certPem, cle: srv.clePem, autoritePem: autorite.certPem, autoriteDer: new crypto.X509Certificate(autorite.certPem).raw, regenere };
}
module.exports = { preparer, creerAutorite, creerServeur };
