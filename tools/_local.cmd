@echo off
rem Lance l'environnement LOCAL (poste de developpement) : espace dev, ports 8643 et 8280.
cd /d "%~dp0.."
echo Donnees dans serveur\donnees_local. Ctrl+C pour arreter.
node serveur\construire.js
set "SCANPOCKET_PROFIL=local"
if not exist "serveur\donnees_local" node serveur\serveur.js installer
node serveur\serveur.js
