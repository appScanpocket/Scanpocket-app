/* Photo d'une piece : reduction de l'image choisie ou prise.
   400 px (WebP, JPEG en secours) sous 80 Ko, plus une miniature de 96 px. Renvoie une promesse de { d, m } (data URL). */
function reduireImage(fichier) {
  return new Promise(function (ok, ko) {
    var img = new Image(), url = URL.createObjectURL(fichier);
    img.onload = function () {
      var res = function (max, q) {
        var sc = Math.min(1, max / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc)), c = document.createElement('canvas');
        c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
        var d = c.toDataURL('image/webp', q); if (d.indexOf('data:image/webp') !== 0) d = c.toDataURL('image/jpeg', q); return d;
      };
      var q = 0.78, d = res(400, q); while (d.length > 80000 && q > 0.3) { q -= 0.1; d = res(400, q); }
      try { URL.revokeObjectURL(url); } catch (e) { /* rien */ }
      ok({ d: d, m: res(96, 0.6) });
    };
    img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { /* rien */ } ko(new Error('image')); };
    img.src = url;
  });
}
