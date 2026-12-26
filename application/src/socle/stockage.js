/* Stockage local (IndexedDB) : base propre a la nouvelle application (nom distinct de l'ancienne, meme origine) et a l'environnement.
   it = pieces (cle code), sn = sauvegardes locales (cle t), mv = journal des mouvements (cle id). Aucun acces a l'ecran. */
var SFX = '_' + String(ENV.name || 'PROD').toLowerCase();
var Stockage = (function () {
  var db = null;
  var pret = new Promise(function (res) {
    try {
      var r = indexedDB.open('scanpocket_mvt' + SFX, 4);
      r.onupgradeneeded = function () {
        var d = r.result, s;
        if (!d.objectStoreNames.contains('mv')) { s = d.createObjectStore('mv', { keyPath: 'id' }); s.createIndex('code', 'code'); s.createIndex('d', 'd'); }
        if (!d.objectStoreNames.contains('it')) d.createObjectStore('it', { keyPath: 'code' });
        if (!d.objectStoreNames.contains('sn')) d.createObjectStore('sn', { keyPath: 't' });
      };
      r.onsuccess = function () { db = r.result; res(true); };
      r.onerror = function () { res(false); };
    } catch (e) { res(false); }
  });
  function tx(mode, fn, magasin) {
    return pret.then(function (ok) {
      if (!ok) throw new Error('noidb');
      return new Promise(function (res, rej) {
        var t = db.transaction(magasin, mode), out = fn(t.objectStore(magasin));
        t.oncomplete = function () { res(out && typeof out === 'object' && 'result' in out ? out.result : undefined); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error || new Error('abort')); };
      });
    });
  }
  return {
    pieces: function () { return tx('readonly', function (s) { return s.getAll(); }, 'it').then(function (a) { return a || []; }).catch(function () { return []; }); },
    ecrirePieces: function (recs) { return tx('readwrite', function (s) { recs.forEach(function (r) { s.put(r); }); }, 'it').catch(function () { toast('Stockage local indisponible : modifications non conservées sur cet appareil'); }); },
    journal: function () { return tx('readonly', function (s) { return s.getAll(); }, 'mv').then(function (a) { return a || []; }).catch(function () { return []; }); },
    /* ne range que les lignes pas encore connues (une ligne du journal ne change jamais) */
    ecrireJournal: function (recs) {
      if (!recs.length) return Promise.resolve();
      return tx('readonly', function (s) { return s.getAllKeys(); }, 'mv').then(function (cles) {
        var connus = {}; (cles || []).forEach(function (k) { connus[k] = 1; });
        var neuves = recs.filter(function (r) { return !connus[r.id]; });
        if (!neuves.length) return;
        return tx('readwrite', function (s) { neuves.forEach(function (r) { s.put(r); }); }, 'mv');
      }).catch(function () { toast('Journal indisponible sur cet appareil'); });
    },
    /* une ligne du journal par son identifiant, ou undefined */
    ligne: function (id) { return tx('readonly', function (s) { return s.get(id); }, 'mv').catch(function () { return undefined; }); },
    /* ecrit (ou remplace) des lignes du journal : une nouvelle ligne locale, ou des lignes qui viennent d'etre envoyees */
    ecrireLignes: function (recs) {
      return tx('readwrite', function (s) { recs.forEach(function (r) { s.put(r); }); }, 'mv');
    },
    /* lignes creees sur cet appareil et pas encore envoyees au serveur (d = 1) */
    lignesEnAttente: function () { return tx('readonly', function (s) { return s.index('d').getAll(IDBKeyRange.only(1)); }, 'mv').then(function (a) { return a || []; }).catch(function () { return []; }); },
    /* lignes REFUSEES par le serveur pour les droits (d = 2, champ local jamais envoye) : elles ne sont plus renvoyees ; « Recharger la copie locale du journal » les efface */
    lignesRefusees: function () { return tx('readonly', function (s) { return s.index('d').getAll(IDBKeyRange.only(2)); }, 'mv').then(function (a) { return a || []; }).catch(function () { return []; }); },
    /* efface la copie locale du journal, sauf les lignes pas encore envoyees (d = 1) ; les lignes refusees (d = 2) sont effacees */
    viderJournal: function () {
      return tx('readwrite', function (s) {
        var c = s.openCursor();
        c.onsuccess = function () { var cu = c.result; if (!cu) return; if (cu.value.d !== 1) cu.delete(); cu.continue(); };
      }, 'mv');
    },
    /* sauvegardes locales (3 au plus) : lues, puis remplacees en bloc */
    sauvegardes: function () { return tx('readonly', function (s) { return s.getAll(); }, 'sn').then(function (a) { return a || []; }).catch(function () { return []; }); },
    ecrireSauvegardes: function (liste) {
      return tx('readwrite', function (s) { s.clear(); liste.forEach(function (r) { s.put(r); }); }, 'sn').catch(function () { toast('Sauvegarde locale impossible : espace plein'); });
    },
    viderPieces: function () { return tx('readwrite', function (s) { s.clear(); }, 'it').catch(function () { /* rien */ }); },
    /* deconnexion volontaire : efface TOUT le journal local, lignes pas encore envoyees comprises, et les copies de securite */
    viderToutLeJournal: function () { return tx('readwrite', function (s) { s.clear(); }, 'mv').catch(function () { /* rien */ }); },
    viderSauvegardes: function () { return tx('readwrite', function (s) { s.clear(); }, 'sn').catch(function () { /* rien */ }); }
  };
})();
