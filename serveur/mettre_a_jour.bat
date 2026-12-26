@echo off
rem Scanpocket - installe une nouvelle version PAR-DESSUS l'installation existante, sans toucher aux donnees.
rem Appele par scanpocket.bat (choix M) depuis une copie temporaire : %1 = dossier installe, %2 = dossier de la nouvelle version.
setlocal EnableDelayedExpansion
set "OLD=%~1"
set "NEW=%~2"
if "%OLD%"=="" goto usage
if "%NEW%"=="" goto usage
if not defined SCANPOCKET_ESSAI (
  net session >nul 2>&1
  if errorlevel 1 (
    echo Les droits administrateur sont necessaires. Une fenetre de confirmation Windows va s'ouvrir...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -ArgumentList '\"%OLD%\"','\"%NEW%\"' -Verb RunAs"
    exit /b
  )
)
set "NODE=node"
if exist "%OLD%\runtime\node.exe" set "NODE=%OLD%\runtime\node.exe"
echo.
echo === Mise a jour de Scanpocket ===
if not exist "%OLD%\serveur.js" (echo Le dossier installe est introuvable : %OLD% & goto fin)
if not exist "%NEW%\serveur.js" (echo Ce dossier n'est pas une livraison Scanpocket : %NEW% & goto fin)
if not exist "%NEW%\VERSION" (echo Ce dossier n'est pas une livraison Scanpocket ^(fichier VERSION absent^). & goto fin)

set "NOMOLD="
set "NOMNEW="
for /f "usebackq delims=" %%n in (`""%NODE%" "%OLD%\serveur.js" nom 2^>nul"`) do set "NOMOLD=%%n"
for /f "usebackq delims=" %%n in (`""%NODE%" "%NEW%\serveur.js" nom 2^>nul"`) do set "NOMNEW=%%n"
if not "%NOMOLD%"=="%NOMNEW%" (
  echo ERREUR : environnements differents ^(installe : %NOMOLD%, nouvelle version : %NOMNEW%^). Mise a jour refusee.
  goto fin
)
set "VOLD="
set "VNEW="
for /f "usebackq delims=" %%v in (`""%NODE%" "%OLD%\serveur.js" version 2^>nul"`) do set "VOLD=%%v"
set /p VNEW=<"%NEW%\VERSION"
echo Environnement : %NOMOLD%
echo Version installee : %VOLD%
echo Nouvelle version  : %VNEW%
echo Vos donnees (dossier donnees) et vos reglages (config.json) sont conserves.
echo.
set "OK="
set /p "OK=Mettre a jour maintenant ? (o/N) : "
if /i not "%OK%"=="o" goto fin

echo.
echo [1/5] Arret du serveur
if not defined SCANPOCKET_ESSAI (
  schtasks /end /tn "%NOMOLD%" >nul 2>&1
  set "PHTTPS="
  for /f "usebackq tokens=1 delims=," %%p in (`""%NODE%" "%OLD%\serveur.js" ports 2^>nul"`) do set "PHTTPS=%%p"
  if not "!PHTTPS!"=="" for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:":!PHTTPS! .*LISTENING"') do taskkill /f /pid %%a >nul 2>&1
)
echo [2/5] Sauvegarde de securite des donnees
"%NODE%" "%OLD%\serveur.js" sauvegarder
if errorlevel 1 (echo ERREUR : la sauvegarde a echoue. Mise a jour annulee. & goto fin)
echo [3/5] Remplacement du programme
for %%d in (app serveur service regles licences-tierces) do if exist "%OLD%\%%d" rmdir /s /q "%OLD%\%%d"
robocopy "%NEW%" "%OLD%" /E /XD donnees /XF config.json /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (echo ERREUR : la copie a echoue. Relancez la mise a jour. & goto fin)
echo [4/5] Verification
"%NODE%" "%OLD%\serveur.js" version
echo [5/5] Redemarrage
if not defined SCANPOCKET_ESSAI (
  schtasks /run /tn "%NOMOLD%" >nul 2>&1
  if errorlevel 1 echo La tache "%NOMOLD%" n'existe pas : lancez installer.bat.
)
echo.
echo Mise a jour terminee : version %VNEW%.
echo Vous pouvez supprimer le dossier de la nouvelle version : %NEW%
goto fin

:usage
echo Usage : appele par scanpocket.bat ^(choix M^).
:fin
echo.
pause
exit /b 0
