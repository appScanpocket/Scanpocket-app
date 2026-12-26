/* Camera : enveloppe de la bibliotheque html5-qrcode pour une zone d'affichage donnee (id). Aucune regle metier ici.
   Deux zones existent : #reader (panneau Scanner de l'accueil) et #preader (scan d'un code dans le champ de l'ecran Piece). */
function creerCamera(idZone) {
  var scanner = null;
  function lampe(on) {
    if (!scanner || !scanner.applyVideoConstraints) return Promise.resolve(false);
    try { return scanner.applyVideoConstraints({ advanced: [{ torch: on }] }).then(function () { return true; }).catch(function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }
  return {
    actif: function () { return !!scanner; },
    lampe: lampe,
    /* demarre la camera arriere ; onLecture(texte, resultat) ; renvoie une promesse (rejetee si la camera est refusee) */
    demarrer: function (precis, onLecture) {
      if (!window.Html5Qrcode) return Promise.reject(new Error('Scanner indisponible : bibliothèque non chargée'));
      if (scanner) return Promise.resolve();
      var F = window.Html5QrcodeSupportedFormats || {};
      var fmts = ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'CODE_93', 'ITF', 'CODABAR', 'RSS_14'].map(function (n) { return F[n]; }).filter(function (v) { return v !== undefined; });
      var conf = { verbose: false };
      if (precis) conf.experimentalFeatures = { useBarCodeDetectorIfSupported: true };
      if (fmts.length) conf.formatsToSupport = fmts;
      var s = scanner = new window.Html5Qrcode(idZone, conf);
      var sconf = precis ? {
        fps: 10,
        qrbox: function (w, h) { return { width: Math.floor(w * 0.9), height: Math.floor(Math.min(h * 0.5, 220)) }; },
        videoConstraints: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' }] }
      } : { fps: 10, qrbox: { width: 260, height: 150 } };
      return s.start({ facingMode: 'environment' }, sconf, onLecture, function () {}).catch(function (err) { scanner = null; throw err; });
    },
    arreter: function () {
      var s = scanner; scanner = null;
      if (!s) return Promise.resolve();
      return s.stop().then(function () { s.clear(); }).catch(function () { try { s.clear(); } catch (e) { /* rien */ } });
    }
  };
}
var Camera = creerCamera('reader');
var CameraChamp = creerCamera('preader');
