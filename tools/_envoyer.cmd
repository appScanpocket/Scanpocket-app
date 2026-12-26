@echo off
rem Envoie la branche main (et les etiquettes de version) vers GitHub.
cd /d "%~dp0.."
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  echo Aucune adresse GitHub n'est configuree. Menu : Autres actions, puis Adresse GitHub.
  exit /b
)
echo Envoi vers :
git remote get-url origin
echo.
git status --short | findstr /r "." >nul && echo ATTENTION : des modifications ne sont pas enregistrees (Autres actions, puis Enregistrer). Elles ne seront pas envoyees.
set "OK="
set /p "OK=Envoyer la branche main vers GitHub ? (o/N) : "
if /i not "%OK%"=="o" exit /b
git push -u origin main
if not errorlevel 1 git push origin --tags
