'use strict';
/* Fichiers de l'application (dossier app\) servis en HTTPS. Aucun acces hors du dossier. */
const fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

function creerStatique(dossier) {
  const racine = path.resolve(dossier);
  return function (req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { return false; }
    if (rel.endsWith('/')) rel += 'index.html';
    const f = path.resolve(racine, '.' + path.sep + rel.split('/').join(path.sep));
    if (f !== racine && f.indexOf(racine + path.sep) !== 0) return false; /* sortie du dossier : refusee */
    let st; try { st = fs.statSync(f); } catch (e) { return false; }
    if (!st.isFile()) return false;
    const ext = path.extname(f).toLowerCase(), type = TYPES[ext] || 'application/octet-stream';
    /* l'application et son service worker doivent toujours etre reverifies ; les gros fichiers de lecture de bons de livraison (bl\) sont stables */
    const cache = /^\/bl\//.test(rel) ? 'public, max-age=86400' : 'no-cache';
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Service-Worker-Allowed': '/' });
    if (req.method === 'HEAD') return res.end(), true;
    fs.createReadStream(f).pipe(res); return true;
  };
}
module.exports = { creerStatique };
