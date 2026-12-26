@echo off
rem Scanpocket - installation sur le PC serveur (a lancer UNE fois, droits administrateur : la fenetre les demande).
rem 1) configuration (SuperAdmin, import facultatif)  2) pare-feu  3) demarrage automatique avec Windows  4) demarrage immediat
setlocal
cd /d "%~dp0"
net session >nul 2>&1
if errorlevel 1 (
  echo Les droits administrateur sont necessaires ^(pare-feu et demarrage automatique^).
  echo Une fenetre de confirmation Windows va s'ouvrir...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
set "TACHE=Scanpocket"
for /f "usebackq delims=" %%n in (`"%NODE%" serveur.js nom 2^>nul`) do set "TACHE=%%n"
"%NODE%" --version >nul 2>&1
if errorlevel 1 (
  echo Node.js est introuvable.
  echo Installez Node.js 24 ou plus ^(https://nodejs.org^), ou placez node.exe dans le dossier runtime, puis relancez installer.bat.
  pause
  exit /b 1
)

echo.
echo === [1/4] Configuration ===
"%NODE%" serveur.js installer
if errorlevel 1 goto erreur

echo.
echo === [2/4] Pare-feu Windows ===
set "PORTS="
for /f "usebackq delims=" %%p in (`"%NODE%" serveur.js ports`) do set "PORTS=%%p"
if "%PORTS%"=="" goto erreur
netsh advfirewall firewall delete rule name="%TACHE%" >nul 2>&1
netsh advfirewall firewall add rule name="%TACHE%" dir=in action=allow protocol=TCP localport=%PORTS% profile=any remoteip=localsubnet >nul
if errorlevel 1 goto erreur
echo Ports %PORTS% ouverts pour le reseau local uniquement.

echo.
echo === [3/4] Demarrage automatique avec Windows ===
call :arreter
schtasks /create /tn "%TACHE%" /tr "\"%~dp0demarrer.bat\" service" /sc onstart /ru SYSTEM /rl HIGHEST /f >nul
if errorlevel 1 goto erreur
echo Tache planifiee "%TACHE%" creee.

echo.
echo === [4/4] Demarrage ===
schtasks /run /tn "%TACHE%" >nul
if errorlevel 1 goto erreur
timeout /t 6 /nobreak >nul
"%NODE%" serveur.js adresses
echo.
echo Installation terminee. Le journal du serveur est dans donnees\serveur.log
pause
exit /b 0

:arreter
rem arrete une ancienne instance : la tache, puis le processus qui ecoute encore sur le port HTTPS
schtasks /end /tn "%TACHE%" >nul 2>&1
for /f "tokens=1 delims=," %%a in ("%PORTS%") do set "PHTTPS=%%a"
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:":%PHTTPS% .*LISTENING"') do taskkill /f /pid %%a >nul 2>&1
exit /b 0

:erreur
echo.
echo L'installation a echoue ^(voir les messages ci-dessus^). Rien n'est supprime ; vous pouvez relancer installer.bat.
pause
exit /b 1
