@echo off
rem Prepare une livraison (zip) : test ou prod, avec ou sans Node.
cd /d "%~dp0.."
set "ENVL="
set /p "ENVL=Environnement (test / prod) : "
if /i not "%ENVL%"=="test" if /i not "%ENVL%"=="prod" exit /b
set "AVECNODE="
set /p "AVECNODE=Inclure Node.js dans la livraison ? (o/N) : "
if /i "%AVECNODE%"=="o" (node serveur\livrer.js --env %ENVL% --avec-node) else (node serveur\livrer.js --env %ENVL%)
