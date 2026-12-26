@echo off
rem Scanpocket - (re)demarre le serveur installe par installer.bat.
setlocal
cd /d "%~dp0"
net session >nul 2>&1
if errorlevel 1 (
  echo Une fenetre de confirmation Windows va s'ouvrir ^(droits administrateur^)...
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
schtasks /run /tn "%TACHE%"
if errorlevel 1 (
  echo La tache "%TACHE%" n'existe pas : lancez d'abord installer.bat.
  pause
  exit /b 1
)
timeout /t 6 /nobreak >nul
"%NODE%" serveur.js adresses
pause
