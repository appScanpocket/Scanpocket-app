@echo off
rem Arrete un serveur demarre depuis ce menu (local, test ou prod).
cd /d "%~dp0.."
setlocal EnableDelayedExpansion
call "%~dp0_etat_serveurs.cmd"
echo.
echo    1. LOCAL   2. TEST   3. PROD
set "C="
set /p "C=Quel serveur arreter ? (1/2/3, vide = annuler) : "
set "P="
if "%C%"=="1" set "P=8643"
if "%C%"=="2" set "P=8543"
if "%C%"=="3" set "P=8443"
if not defined P exit /b
set "TROUVE="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:":%P% .*LISTENING"') do (
  taskkill /f /pid %%a >nul 2>&1 && set "TROUVE=1"
)
if defined TROUVE (echo Serveur arrete.) else (echo Aucun serveur en marche sur ce port, ou arret refuse ^(serveur installe en service Windows^).)
