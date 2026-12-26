@echo off
rem Demarre un serveur sur ce PC : local, test ou prod (la fenetre affiche le journal ; Ctrl+C pour arreter).
rem Test et prod tournent depuis serveur\env\<test|prod>, installes a partir de la derniere livraison ;
rem leurs donnees (dossier donnees) ne sont jamais ecrasees par une nouvelle livraison.
cd /d "%~dp0.."
setlocal EnableDelayedExpansion
echo    1. LOCAL  (poste de developpement, ports 8643 / 8280)
echo    2. TEST   (derniere livraison test, ports 8543 / 8180)
echo    3. PROD   (derniere livraison prod, ports 8443 / 8080)
echo.
set "C="
set /p "C=Quel serveur demarrer ? (1/2/3, vide = annuler) : "
if "%C%"=="1" call "%~dp0_local.cmd" & exit /b
set "E="
if "%C%"=="2" set "E=test"
if "%C%"=="3" set "E=prod"
if not defined E exit /b
set "SRC=%CD%\serveur\livraison\Scanpocket-%E%"
set "DST=%CD%\serveur\env\%E%"
if not exist "%SRC%\serveur.js" if not exist "%DST%\serveur.js" (
  echo Aucune livraison %E% : faites d'abord la livraison %E% dans le menu.
  exit /b 1
)
if not exist "%DST%\serveur.js" (
  echo Installation de la livraison %E% dans serveur\env\%E% ...
  robocopy "%SRC%" "%DST%" /E /NFL /NDL /NJH /NJS /NP >nul
  if errorlevel 8 (echo ERREUR de copie. & exit /b 1)
) else if exist "%SRC%\VERSION" (
  set "VNEW="
  set "VCUR="
  set /p VNEW=<"%SRC%\VERSION"
  set /p VCUR=<"%DST%\VERSION"
  if not "!VNEW!"=="!VCUR!" (
    echo Livraison %E% plus recente : !VNEW! ^(installee : !VCUR!^).
    set "OK="
    set /p "OK=Mettre a jour ce serveur avant de le demarrer ? Les donnees sont conservees. (O/n) : "
    if /i not "!OK!"=="n" (
      for %%d in (app serveur service regles licences-tierces) do if exist "%DST%\%%d" rmdir /s /q "%DST%\%%d"
      robocopy "%SRC%" "%DST%" /E /XD donnees /XF config.json /NFL /NDL /NJH /NJS /NP >nul
      if errorlevel 8 (echo ERREUR de copie. & exit /b 1)
    )
  )
)
set "NODE=node"
if exist "%DST%\runtime\node.exe" set "NODE=%DST%\runtime\node.exe"
cd /d "%DST%"
if not exist "donnees\scanpocket.db" (
  echo Premiere utilisation de ce serveur : creation du premier SuperAdmin.
  "%NODE%" serveur.js installer
)
echo.
echo Serveur %E% : Ctrl+C pour arreter.
"%NODE%" serveur.js
