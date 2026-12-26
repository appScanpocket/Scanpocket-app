@echo off
rem Scanpocket - arrete le serveur, retire le demarrage automatique et la regle de pare-feu. Les donnees (dossier donnees) ne sont PAS supprimees.
setlocal
cd /d "%~dp0"
net session >nul 2>&1
if errorlevel 1 (
  echo Les droits administrateur sont necessaires. Une fenetre de confirmation Windows va s'ouvrir...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
set "TACHE=Scanpocket"
for /f "usebackq delims=" %%n in (`"%NODE%" serveur.js nom 2^>nul`) do set "TACHE=%%n"
set "PHTTPS="
for /f "usebackq tokens=1 delims=," %%p in (`"%NODE%" serveur.js ports 2^>nul`) do set "PHTTPS=%%p"
schtasks /end /tn "%TACHE%" >nul 2>&1
if not "%PHTTPS%"=="" for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r /c:":%PHTTPS% .*LISTENING"') do taskkill /f /pid %%a >nul 2>&1
schtasks /delete /tn "%TACHE%" /f >nul 2>&1
netsh advfirewall firewall delete rule name="%TACHE%" >nul 2>&1
echo Serveur arrete, demarrage automatique et regle de pare-feu retires.
echo Les donnees sont conservees dans le dossier donnees ^(supprimez-le vous-meme si vous le souhaitez^).
pause
