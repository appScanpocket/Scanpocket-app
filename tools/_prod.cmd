@echo off
rem Passe en PROD : livre EXACTEMENT la version deja livree en test (aucune modification de code).
cd /d "%~dp0.."
set /p VER=<VERSION
git status --short | findstr /r "." >nul && (
  echo Des modifications ne sont pas enregistrees : la version %VER% n'est plus celle livree en test.
  echo Livrez d'abord une nouvelle version en TEST ^(choix 2^).
  exit /b 1
)
git rev-parse -q --verify "refs/tags/test-v%VER%" >nul
if errorlevel 1 (
  echo La version %VER% n'a pas ete livree en test. Utilisez d'abord le choix 2.
  exit /b 1
)
for /f %%a in ('git rev-parse HEAD') do set "TETE=%%a"
for /f %%a in ('git rev-parse "test-v%VER%^{commit}"') do set "TEST=%%a"
if not "%TETE%"=="%TEST%" (
  echo Le code a change depuis la livraison en test de la version %VER%.
  echo Livrez d'abord une nouvelle version en TEST ^(choix 2^).
  exit /b 1
)
echo Version %VER% : identique a celle livree en test.
set "OK="
set /p "OK=Livrer la version %VER% en PROD ? (o/N) : "
if /i not "%OK%"=="o" exit /b
set "AVECNODE="
set /p "AVECNODE=Inclure Node.js dans la livraison ? (o/N) : "
if /i "%AVECNODE%"=="o" (node serveur\livrer.js --env prod --avec-node) else (node serveur\livrer.js --env prod)
git tag prod-v%VER% >nul 2>&1
echo.
echo Version %VER% livree en PROD. Vous pouvez poursuivre le travail : le prochain changement sera la version suivante.
set "PUB="
set /p "PUB=Publier le zip sur GitHub ? (o/N) : "
if /i "%PUB%"=="o" call "%~dp0_publier.cmd" prod
