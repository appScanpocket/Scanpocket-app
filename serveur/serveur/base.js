'use strict';
/* Base de donnees locale : arbre JSON identique a Firebase Realtime Database, gardee dans UN fichier SQLite (module node:sqlite integre a Node, aucune installation).
   Table noeuds(chemin, valeur) : une ligne par feuille ; l'arbre complet est aussi tenu en memoire pour les lectures et pour les regles.
   Toute ecriture (une ou plusieurs) est une transaction : tout ou rien, meme en cas de coupure de courant. */
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs'), path = require('path');

/* normalise une valeur ecrite : tableaux -> objets a cles numeriques, null / undefined et objets vides supprimes (comme Firebase) ; undefined = « rien a stocker » */
function normaliser(v) {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) { const o = {}; v.forEach((x, i) => { const n = normaliser(x); if (n !== undefined) o[i] = n; }); return Object.keys(o).length ? o : undefined; }
  if (typeof v === 'object') {
    const o = {}; Object.keys(v).forEach(k => { const n = normaliser(v[k]); if (n !== undefined) o[k] = n; });
    return Object.keys(o).length ? o : undefined;
  }
  if (typeof v === 'number' && !isFinite(v)) throw new Error('nombre invalide');
  return v;
}
function feuilles(v, prefixe, sortie) {
  if (v !== null && typeof v === 'object') Object.keys(v).forEach(k => feuilles(v[k], prefixe + '/' + k, sortie));
  else sortie.push([prefixe, JSON.stringify(v)]);
  return sortie;
}
/* applique une ecriture a l'arbre en memoire (valeur deja normalisee, undefined = effacer) */
function poser(arbre, chemin, valeur) {
  if (!chemin.length) throw new Error('ecriture a la racine refusee');
  const pile = [arbre]; let n = arbre;
  for (let i = 0; i < chemin.length - 1; i++) {
    if (n[chemin[i]] === undefined || n[chemin[i]] === null || typeof n[chemin[i]] !== 'object') {
      if (valeur === undefined) return;
      n[chemin[i]] = {};
    }
    n = n[chemin[i]]; pile.push(n);
  }
  const dernier = chemin[chemin.length - 1];
  if (valeur === undefined) delete n[dernier]; else n[dernier] = valeur;
  /* elague les parents devenus vides */
  for (let i = pile.length - 1; i > 0; i--) { if (Object.keys(pile[i]).length) break; delete pile[i - 1][chemin[i - 1]]; }
}

class Base {
  constructor(fichier) {
    if (fichier !== ':memory:') fs.mkdirSync(path.dirname(fichier), { recursive: true });
    this.fichier = fichier;
    this.db = new DatabaseSync(fichier);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; CREATE TABLE IF NOT EXISTS noeuds (chemin TEXT PRIMARY KEY, valeur TEXT NOT NULL) WITHOUT ROWID;');
    this.supp = this.db.prepare('DELETE FROM noeuds WHERE chemin = ? OR (chemin >= ? AND chemin < ?)');
    this.ins = this.db.prepare('INSERT OR REPLACE INTO noeuds (chemin, valeur) VALUES (?, ?)');
    this.arbre = {};
    for (const r of this.db.prepare('SELECT chemin, valeur FROM noeuds').iterate()) {
      const seg = r.chemin.split('/').slice(1);
      poser(this.arbre, seg, JSON.parse(r.valeur));
    }
  }
  /* valeur brute a un chemin (undefined = absente) */
  lire(chemin) { let n = this.arbre; for (const s of chemin) { if (n === null || typeof n !== 'object') return undefined; n = n[s]; if (n === undefined) return undefined; } return n; }
  /* ecritures = [{ chemin: [...], valeur }] (valeur brute : sera normalisee) ; appliquees ensemble, ou pas du tout */
  ecrire(ecritures) {
    const prep = ecritures.map(e => ({ chemin: e.chemin, valeur: normaliser(e.valeur) }));
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const e of prep) {
        const p = '/' + e.chemin.join('/');
        this.supp.run(p, p + '/', p + '0'); /* '0' suit '/' dans l'ordre des caracteres : borne des descendants */
        if (e.valeur !== undefined) feuilles(e.valeur, p, []).forEach(f => this.ins.run(f[0], f[1]));
      }
      this.db.exec('COMMIT');
    } catch (err) { this.db.exec('ROLLBACK'); throw err; }
    /* l'arbre en memoire n'est touche qu'apres le succes de la transaction */
    for (const e of prep) poser(this.arbre, e.chemin, e.valeur);
  }
  /* copie coherente du fichier (sauvegarde a chaud) */
  copier(destination) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    if (fs.existsSync(destination)) fs.unlinkSync(destination);
    this.db.exec("VACUUM INTO '" + destination.replace(/'/g, "''") + "'");
  }
  fermer() { try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { /* rien */ } this.db.close(); }
}
module.exports = { Base, normaliser };
