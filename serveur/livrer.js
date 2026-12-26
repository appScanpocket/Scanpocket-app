'use strict';
/* Prepare la livraison : local\livraison\Scanpocket-<env>\ (+ un .zip), pret a copier sur le PC serveur.
   Usage : node livrer.js [--avec-node]     --avec-node ajoute runtime\node.exe (copie du Node utilise ici) : le PC cible n'a alors rien a installer. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const avecNode = process.argv.includes('--avec-node');
const iEnv = process.argv.indexOf('--env'), profil = iEnv > -1 ? process.argv[iEnv + 1] : 'prod';
if (['test', 'prod'].indexOf(profil) < 0) throw new Error('usage : node livrer.js --env test|prod [--avec-node]');
const PROFILS = require('./serveur/config.js').PROFILS;
const ici = __dirname, racine = path.resolve(ici, '..'), sortie = path.join(ici, 'livraison'), dossier = path.join(sortie, 'Scanpocket-' + profil);

console.log('Construction de l\'application...');
cp.execFileSync(process.execPath, [path.join(ici, 'construire.js')], { stdio: 'inherit' });

if (fs.existsSync(dossier)) fs.rmSync(dossier, { recursive: true, force: true }); /* uniquement le dossier genere par ce script */
fs.mkdirSync(dossier, { recursive: true });
const copier = (de, vers) => { fs.mkdirSync(path.dirname(path.join(dossier, vers)), { recursive: true }); fs.cpSync(de, path.join(dossier, vers), { recursive: true }); };
copier(path.join(ici, 'serveur.js'), 'serveur.js');
copier(path.join(ici, 'serveur'), 'serveur');
copier(path.join(ici, 'app'), 'app');
copier(path.join(racine, 'regles', 'regles.json'), path.join('regles', 'rules.json'));
copier(path.join(racine, 'service', 'Code.gs'), path.join('service', 'Code.gs'));
['scanpocket.bat', 'mettre_a_jour.bat', 'demarrer.bat', 'installer.bat', 'desinstaller.bat', 'arreter.bat', 'relancer.bat'].forEach(f => copier(path.join(ici, f), f));
copier(path.join(ici, 'GUIDE_INSTALLATION.md'), 'LISEZMOI.md');
copier(path.join(racine, 'VERSION'), 'VERSION');
const version = fs.readFileSync(path.join(racine, 'VERSION'), 'utf8').trim();
copier(path.join(racine, 'application', 'src', 'vendor', 'LICENSE-html5-qrcode-Apache-2.0.txt'), path.join('licences-tierces', 'html5-qrcode-Apache-2.0.txt'));
copier(path.join(racine, 'application', 'bl', 'LICENCES.md'), path.join('licences-tierces', 'lecture-bons-de-livraison.md'));
fs.writeFileSync(path.join(dossier, 'config.json'), JSON.stringify({ profil: profil }, null, 2) + '\n'); /* l'environnement est fixe a la livraison : ports, espace de donnees, titre */
if (avecNode) copier(process.execPath, path.join('runtime', 'node.exe'));

let git = ''; try { git = cp.execSync('git rev-parse --short HEAD', { cwd: racine, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* pas de git */ }
const d = new Date(), pad = n => String(n).padStart(2, '0'), horo = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
fs.writeFileSync(path.join(dossier, 'VERSION.txt'), 'Scanpocket ' + version + ' (' + profil + ', ports ' + PROFILS[profil].port + '/' + PROFILS[profil].portHttp + ') - livraison du ' + d.toISOString() + (git ? '\nsources : ' + git : '') + '\nNode : ' + process.version + (avecNode ? ' (fourni dans runtime\\node.exe)' : ' (a installer sur le PC cible)') + '\n');

const zip = path.join(sortie, 'Scanpocket-' + version + '-' + profil + '-' + horo + (avecNode ? '-avec-node' : '') + '.zip');
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe') : 'tar';
cp.execFileSync(TAR, ['-a', '-c', '-f', zip, '-C', sortie, 'Scanpocket-' + profil], { stdio: 'inherit' });
console.log('Livraison prete :\n  dossier : ' + dossier + '\n  archive : ' + zip + ' (' + (fs.statSync(zip).size / 1e6).toFixed(1) + ' Mo)');
