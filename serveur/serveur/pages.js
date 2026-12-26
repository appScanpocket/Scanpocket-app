'use strict';
/* Pages de service du serveur local (hors application) : aide d'installation du certificat sur Android, et activation d'un compte avec un code. */
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STYLE = 'body{font-family:system-ui,Arial,sans-serif;max-width:560px;margin:0 auto;padding:18px;color:#14213d;line-height:1.5}h1{font-size:22px}a.bouton,button{display:inline-block;background:#7C3AED;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border:0;border-radius:10px;font-size:16px}input{width:100%;box-sizing:border-box;padding:12px;margin:6px 0 14px;font-size:16px;border:1px solid #bbb;border-radius:8px}ol li{margin-bottom:8px}.note{background:#f4f1fb;padding:10px 12px;border-radius:8px;font-size:14px}#msg{margin-top:14px;font-weight:bold}';
const page = (titre, corps) => '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(titre) + '</title><style>' + STYLE + '</style></head><body>' + corps + '</body></html>';

/* adresse : https://hote:port (sans barre finale) */
function aide(titre, adresseHttps, version) {
  return page(titre + ' - installation', '<h1>' + esc(titre) + (version ? ' <small>v' + esc(version) + '</small>' : '') + '</h1><p>Pour utiliser l\'application (caméra, mode hors ligne), le téléphone doit faire confiance à ce serveur. À faire <b>une seule fois</b> par téléphone.</p>' +
    '<p><a class="bouton" href="/ca.crt">1. Télécharger le certificat</a></p>' +
    '<ol start="2"><li>Ouvrir <b>Réglages</b> du téléphone, puis <b>Sécurité et confidentialité</b> (le nom varie selon la marque).</li>' +
    '<li><b>Plus de paramètres de sécurité</b>, puis <b>Chiffrement et identifiants</b>, puis <b>Installer un certificat</b>.</li>' +
    '<li>Choisir <b>Certificat CA</b>, accepter l\'avertissement (<b>Installer quand même</b>), puis sélectionner le fichier <b>ca.crt</b> téléchargé.</li>' +
    '<li>Revenir ici et ouvrir l\'application :</li></ol>' +
    '<p><a class="bouton" href="' + esc(adresseHttps) + '/">3. Ouvrir ' + esc(titre) + '</a></p>' +
    '<p class="note">Le certificat ne sert qu\'à ce serveur. Aucune donnée ne quitte votre réseau local. Si le navigateur affiche encore « connexion non privée », fermez-le complètement et rouvrez-le.</p>');
}
function activation(titre) {
  return page(titre + ' - activation', '<h1>Activer mon compte</h1><p>Saisissez votre adresse e-mail, le code donné par l\'administrateur et choisissez votre mot de passe (8 caractères au moins).</p>' +
    '<form id="f"><label>Adresse e-mail<input id="e" type="email" autocomplete="username" required></label><label>Code d\'activation<input id="c" autocapitalize="characters" autocomplete="one-time-code" placeholder="ABCDE-FGHJK" required></label>' +
    '<label>Mot de passe<input id="p" type="password" autocomplete="new-password" minlength="8" required></label><label>Confirmer le mot de passe<input id="q" type="password" autocomplete="new-password" minlength="8" required></label><button type="submit">Activer</button></form><div id="msg"></div>' +
    '<script>e.value=new URLSearchParams(location.search).get("email")||"";document.getElementById("f").onsubmit=function(ev){ev.preventDefault();var m=document.getElementById("msg");if(p.value!==q.value){m.textContent="Les deux mots de passe sont différents";return}' +
    'fetch("/activation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:e.value,code:c.value,motDePasse:p.value})}).then(function(r){return r.json()}).then(function(j){' +
    'if(j.ok){m.innerHTML="Compte activé. <a href=\\"/\\">Ouvrir l\'application</a>"}else{m.textContent=(j.error&&(j.error.detail||j.error.message))||"Activation impossible"}}).catch(function(){m.textContent="Serveur injoignable"})}</script>');
}
module.exports = { aide, activation };
