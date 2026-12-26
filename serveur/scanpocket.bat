@echo off
rem Scanpocket - menu principal. Double-cliquez sur ce fichier.
setlocal EnableDelayedExpansion
cd /d "%~dp0"
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
title Scanpocket
set "VER="
for /f "usebackq delims=" %%v in (`"%NODE%" serveur.js version 2^>nul`) do set "VER=%%v"
:menu
cls
echo ==========================================================
echo    SCANPOCKET - serveur local - version %VER%
echo ==========================================================
echo.
echo    1. Installer          (premiere fois, administrateur)
echo    2. Demarrer           (cette fenetre affiche le journal)
echo    3. Arreter
echo    4. Relancer
echo    5. Adresses a utiliser sur les telephones
echo    6. Sauvegarder maintenant
echo    7. Importer une sauvegarde
echo    8. Consulter le journal
echo    9. Desinstaller
echo.
echo    0. Quitter
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
if "%CHOIX%"=="1" call "%~dp0installer.bat" & goto retour
if "%CHOIX%"=="2" call "%~dp0demarrer.bat" & goto retour
if "%CHOIX%"=="3" call "%~dp0arreter.bat" & goto retour
if "%CHOIX%"=="4" call "%~dp0relancer.bat" & goto retour
if "%CHOIX%"=="5" goto adresses
if "%CHOIX%"=="6" goto sauvegarde
if "%CHOIX%"=="7" goto importer
if "%CHOIX%"=="8" goto journal
if "%CHOIX%"=="9" call "%~dp0desinstaller.bat" & goto retour
if "%CHOIX%"=="0" exit /b 0
goto menu

:adresses
echo.
"%NODE%" serveur.js adresses
goto retour

:sauvegarde
echo.
"%NODE%" serveur.js sauvegarder
goto retour

:importer
echo.
echo Glissez le fichier de sauvegarde (.zip) dans cette fenetre, puis appuyez sur Entree.
set "FICHIER="
set /p "FICHIER=Fichier : "
if not defined FICHIER goto menu
set "FICHIER=%FICHIER:"=%"
"%NODE%" serveur.js importer "%FICHIER%"
goto retour

:journal
echo.
if exist "donnees\serveur.log" (
  powershell -NoProfile -Command "Get-Content -Tail 40 -LiteralPath 'donnees\serveur.log'"
) else (
  echo Aucun journal : le serveur n'a pas encore tourne en mode service.
)
goto retour

:retour
echo.
pause
goto menu
