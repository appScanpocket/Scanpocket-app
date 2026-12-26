@echo off
rem Scanpocket - outils de developpement (poste de developpement, pas sur le PC serveur).
rem Double-cliquez sur ce fichier.
setlocal EnableDelayedExpansion
cd /d "%~dp0.."
title Scanpocket - outils de developpement
set /p VER=<VERSION
:menu
cls
echo ==========================================================
echo    SCANPOCKET - outils de developpement - version %VER%
echo ==========================================================
echo.
echo    1. Construire l'application locale   (serveur\app)
echo    2. Lancer les tests
echo    3. Preparer une livraison TEST ou PROD (zip)
echo    4. Etat du projet (fichiers modifies)
echo    5. Enregistrer les modifications     (commit local)
echo    6. ENVOYER VERS GITHUB               (push de la branche main)
echo    7. Voir l'adresse GitHub / la changer
echo    8. Lancer l'environnement LOCAL ici    (poste de developpement)
echo    9. Creer une nouvelle version        (numero + etiquette git)
echo.
echo    0. Quitter
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
if "%CHOIX%"=="1" goto construire
if "%CHOIX%"=="2" goto tests
if "%CHOIX%"=="3" goto livrer
if "%CHOIX%"=="4" goto etat
if "%CHOIX%"=="5" goto commit
if "%CHOIX%"=="6" goto envoyer
if "%CHOIX%"=="7" goto adresse
if "%CHOIX%"=="9" goto version
if "%CHOIX%"=="8" goto local
if "%CHOIX%"=="0" exit /b 0
goto menu

:construire
echo.
node serveur\construire.js
goto retour

:tests
echo.
for %%T in (regles rest comptes service serveur) do (
  echo --- test_%%T
  node serveur\tests\test_%%T.js
)
goto retour

:livrer
echo.
set "ENVL="
set /p "ENVL=Environnement (test / prod) : "
if /i not "%ENVL%"=="test" if /i not "%ENVL%"=="prod" goto menu
set "AVECNODE="
set /p "AVECNODE=Inclure Node.js dans la livraison ? (o/N) : "
if /i "%AVECNODE%"=="o" (node serveur\livrer.js --env %ENVL% --avec-node) else (node serveur\livrer.js --env %ENVL%)
goto retour

:local
echo.
echo Environnement LOCAL : espace dev, ports 8643 et 8280, donnees dans serveur\donnees_local
echo Ctrl+C pour arreter.
node serveur\construire.js
set "SCANPOCKET_PROFIL=local"
if not exist "serveur\donnees_local" node serveur\serveur.js installer
node serveur\serveur.js
goto retour

:etat
echo.
git status --short
git log --oneline -5
goto retour

:commit
echo.
git status --short
echo.
set "MSG="
set /p "MSG=Description des modifications (vide = annuler) : "
if not defined MSG goto menu
git add -A
git commit -m "%MSG%"
goto retour

:envoyer
echo.
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  echo Aucune adresse GitHub n'est configuree. Utilisez d'abord le choix 7.
  goto retour
)
echo Envoi vers :
git remote get-url origin
echo.
git status --short | findstr /r "." >nul && echo ATTENTION : des modifications ne sont pas enregistrees (choix 5). Elles ne seront pas envoyees.
set "OK="
set /p "OK=Envoyer la branche main vers GitHub ? (o/N) : "
if /i not "%OK%"=="o" goto menu
git push -u origin main
if not errorlevel 1 git push origin --tags
goto retour

:adresse
echo.
git remote -v
echo.
set "URL="
set /p "URL=Nouvelle adresse (vide = ne rien changer) : "
if not defined URL goto menu
git remote remove origin >nul 2>&1
git remote add origin "%URL%"
git remote -v
goto retour

:version
echo.
echo Version actuelle : %VER%
echo Exemples : 1.0.1 (correction), 1.1.0 (nouveaute), 2.0.0 (changement majeur)
set "NV="
set /p "NV=Nouveau numero (vide = annuler) : "
if not defined NV goto menu
git status --short | findstr /r "." >nul && (echo Enregistrez d'abord les modifications ^(choix 5^). & goto retour)
> VERSION echo %NV%
git add VERSION
git commit -m "Version %NV%"
git tag v%NV%
echo.
echo Version %NV% creee. Pour la publier : choix 6 ^(envoie aussi les etiquettes^).
goto retour

:retour
echo.
pause
goto menu
