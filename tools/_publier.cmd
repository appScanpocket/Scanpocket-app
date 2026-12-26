@echo off
rem Publie le zip de livraison sur GitHub (page "Releases"), pour le donner a une autre personne.
rem Usage : _publier.cmd test|prod
cd /d "%~dp0.."
set "ENVL=%~1"
if "%ENVL%"=="" set "ENVL=test"
set /p VER=<VERSION
set "ZIP="
for /f "delims=" %%f in ('dir /b /o-d "serveur\livraison\Scanpocket-%VER%-%ENVL%-*.zip" 2^>nul') do if not defined ZIP set "ZIP=%%f"
if not defined ZIP (
  echo Aucun zip %ENVL% pour la version %VER% : livrez d'abord cette version.
  exit /b 1
)
set "URL="
for /f "delims=" %%u in ('git remote get-url origin 2^>nul') do set "URL=%%u"
if not defined URL (
  echo Aucune adresse GitHub configuree : menu Autres actions, puis Adresse GitHub.
  exit /b 1
)
set "URL=%URL:.git=%"
echo Zip a publier : serveur\livraison\%ZIP%
echo.
echo 1) Envoi du code et de l'etiquette de version vers GitHub...
call "%~dp0_envoyer.cmd"
echo.
echo 2) La page GitHub va s'ouvrir, ainsi que le dossier du zip.
echo    Sur la page : verifiez l'etiquette v%VER%, ajoutez un titre,
echo    glissez le zip dans la zone "Attach binaries", puis cliquez sur "Publish release".
echo.
pause
start "" "%URL%/releases/new?tag=v%VER%"
explorer /select,"%CD%\serveur\livraison\%ZIP%"
echo.
echo L'autre personne telecharge ensuite le zip ici : %URL%/releases
