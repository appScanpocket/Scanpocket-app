@echo off
rem Scanpocket - menu de developpement. Double-cliquez sur ce fichier.
rem Chaque choix lance un script _xxx.cmd du meme dossier.
setlocal
cd /d "%~dp0.."
title Scanpocket - outils de developpement
:menu
set /p VER=<VERSION
cls
echo ==========================================================
echo    SCANPOCKET - outils de developpement - version %VER%
echo ==========================================================
echo.
echo    1. Construire l'application          (_construire)
echo    2. Lancer les tests                  (_tests)
echo    3. Preparer une livraison TEST/PROD  (_livrer)
echo    4. Etat du projet                    (_etat)
echo    5. Enregistrer les modifications     (_enregistrer)
echo    6. ENVOYER VERS GITHUB               (_envoyer)
echo    7. Voir / changer l'adresse GitHub   (_adresse)
echo    8. Lancer l'environnement LOCAL      (_local)
echo    9. Creer une nouvelle version        (_version)
echo.
echo    0. Quitter
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
set "S="
if "%CHOIX%"=="1" set "S=_construire"
if "%CHOIX%"=="2" set "S=_tests"
if "%CHOIX%"=="3" set "S=_livrer"
if "%CHOIX%"=="4" set "S=_etat"
if "%CHOIX%"=="5" set "S=_enregistrer"
if "%CHOIX%"=="6" set "S=_envoyer"
if "%CHOIX%"=="7" set "S=_adresse"
if "%CHOIX%"=="8" set "S=_local"
if "%CHOIX%"=="9" set "S=_version"
if "%CHOIX%"=="0" exit /b 0
if not defined S goto menu
echo.
call "%~dp0%S%.cmd"
cd /d "%~dp0.."
echo.
pause
goto menu
