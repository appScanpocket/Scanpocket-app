@echo off
rem Enregistre les modifications (commit local).
cd /d "%~dp0.."
git status --short
echo.
set "MSG="
set /p "MSG=Description des modifications (vide = annuler) : "
if not defined MSG exit /b
git add -A
git commit -m "%MSG%"
