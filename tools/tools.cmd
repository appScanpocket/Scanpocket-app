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
echo  Serveurs sur ce PC :
call "%~dp0_etat_serveurs.cmd"
echo.
echo    1. DEMARRER un serveur : local, test ou prod
echo    2. ARRETER un serveur
echo    3. TEST  : livrer la version a une autre personne
echo    4. PROD  : passer en production la version testee
echo    5. Envoyer vers GitHub
echo    6. Autres actions (tests, etat, adresse GitHub...)
echo.
echo    0. Quitter
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
set "S="
if "%CHOIX%"=="1" set "S=_demarrer"
if "%CHOIX%"=="2" set "S=_arreter"
if "%CHOIX%"=="3" set "S=_test"
if "%CHOIX%"=="4" set "S=_prod"
if "%CHOIX%"=="5" set "S=_envoyer"
if "%CHOIX%"=="6" goto autres
if "%CHOIX%"=="0" exit /b 0
if not defined S goto menu
echo.
call "%~dp0%S%.cmd"
cd /d "%~dp0.."
echo.
pause
goto menu

:autres
call "%~dp0_autres.cmd"
goto menu
