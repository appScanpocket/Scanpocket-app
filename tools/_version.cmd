@echo off
rem Cree une nouvelle version : numero dans VERSION, commit et etiquette git.
cd /d "%~dp0.."
set /p VER=<VERSION
echo Version actuelle : %VER%
echo Exemples : 1.0.1 (correction), 1.1.0 (nouveaute), 2.0.0 (changement majeur)
set "NV="
set /p "NV=Nouveau numero (vide = annuler) : "
if not defined NV exit /b
git status --short | findstr /r "." >nul && (echo Enregistrez d'abord les modifications ^(choix 5^). & exit /b)
> VERSION echo %NV%
git add VERSION
git commit -m "Version %NV%"
git tag v%NV%
echo.
echo Version %NV% creee. Pour la publier : choix 6 ^(envoie aussi les etiquettes^).
