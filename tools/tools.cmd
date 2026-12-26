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
echo    1. LOCAL : essayer mes modifications sur mon PC
echo    2. TEST  : livrer la version a une autre personne
echo    3. PROD  : passer en production la version testee
echo.
echo    4. Envoyer vers GitHub
echo    5. Autres actions (tests, etat, adresse GitHub...)
echo.
echo    0. Quitter
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
set "S="
if "%CHOIX%"=="1" set "S=_local"
if "%CHOIX%"=="2" set "S=_test"
if "%CHOIX%"=="3" set "S=_prod"
if "%CHOIX%"=="4" set "S=_envoyer"
if "%CHOIX%"=="5" goto autres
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
