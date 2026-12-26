@echo off
rem Scanpocket - demarre le serveur local.
rem   demarrer.bat           : mode manuel, la fenetre affiche le journal (Ctrl+C pour arreter)
rem   demarrer.bat service   : mode service (tache planifiee), le journal va dans donnees\serveur.log
setlocal
cd /d "%~dp0"
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
"%NODE%" --version >nul 2>&1
if errorlevel 1 (
  echo Node.js est introuvable.
  echo Installez Node.js 24 ou plus ^(https://nodejs.org^) ou placez node.exe dans le dossier runtime.
  if /i not "%~1"=="service" pause
  exit /b 1
)
if not exist "donnees" mkdir "donnees"
if /i "%~1"=="service" goto service

:manuel
"%NODE%" serveur.js
echo.
echo Le serveur s'est arrete. Relance dans 10 secondes ^(Ctrl+C pour abandonner^)...
timeout /t 10 /nobreak >nul
goto manuel

:service
rem journal limite : au-dela de 5 Mo, l'ancien est mis de cote
if exist "donnees\serveur.log" for %%F in ("donnees\serveur.log") do if %%~zF GTR 5000000 move /y "donnees\serveur.log" "donnees\serveur.ancien.log" >nul
:boucle
"%NODE%" serveur.js >> "donnees\serveur.log" 2>&1
echo %date% %time% arret du serveur, redemarrage dans 10 secondes >> "donnees\serveur.log"
timeout /t 10 /nobreak >nul
goto boucle
