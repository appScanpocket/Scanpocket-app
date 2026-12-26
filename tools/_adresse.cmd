@echo off
rem Affiche ou change l'adresse GitHub (remote origin).
cd /d "%~dp0.."
git remote -v
echo.
set "URL="
set /p "URL=Nouvelle adresse (vide = ne rien changer) : "
if not defined URL exit /b
git remote remove origin >nul 2>&1
git remote add origin "%URL%"
git remote -v
