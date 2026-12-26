@echo off
rem Livre une version en TEST : tests, numero de version, enregistrement, zip a donner a la personne qui teste.
cd /d "%~dp0.."
echo [1/4] Tests
call "%~dp0_tests.cmd"
if errorlevel 1 exit /b 1
echo.
echo [2/4] Numero de version
set /p VER=<VERSION
set "CHG="
git status --short | findstr /r "." >nul && set "CHG=1"
if defined CHG (
  echo Le code a change depuis la version %VER% : un nouveau numero est necessaire.
) else (
  echo Aucune modification depuis la version %VER%.
)
echo Exemples : 1.0.1 (correction), 1.1.0 (nouveaute), 2.0.0 (changement majeur)
:numero
set "NV="
if defined CHG (set /p "NV=Nouveau numero : ") else (set /p "NV=Nouveau numero (Entree = garder %VER%) : ")
if not defined NV (
  if defined CHG goto numero
  goto zip
)
> VERSION echo %NV%
set "VER=%NV%"
echo.
echo [3/4] Enregistrement de la version %VER%
git add -A
git commit -m "Version %VER%"
git tag v%VER%
git tag test-v%VER%
:zip
echo.
echo [4/4] Livraison TEST de la version %VER%
set "AVECNODE="
set /p "AVECNODE=Inclure Node.js dans la livraison ? (o/N) : "
if /i "%AVECNODE%"=="o" (node serveur\livrer.js --env test --avec-node) else (node serveur\livrer.js --env test)
git tag test-v%VER% >nul 2>&1
echo.
echo Donnez le zip a la personne qui teste, ou publiez-le sur GitHub.
set "PUB="
set /p "PUB=Publier le zip sur GitHub ? (o/N) : "
if /i "%PUB%"=="o" call "%~dp0_publier.cmd" test
echo.
echo Si le test est concluant : choix 3 du menu (Passer en PROD).
