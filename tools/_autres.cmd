@echo off
rem Autres actions (moins courantes).
cd /d "%~dp0.."
:menu
cls
echo ==========================================================
echo    Autres actions
echo ==========================================================
echo.
echo    1. Construire l application seulement
echo    2. Etat du projet (fichiers modifies)
echo    3. Enregistrer les modifications sans livrer
echo    4. Voir / changer l'adresse GitHub
echo    5. Lancer les tests
echo.
echo    0. Retour
echo.
set "CHOIX="
set /p "CHOIX=Votre choix : "
set "S="
if "%CHOIX%"=="1" set "S=_construire"
if "%CHOIX%"=="2" set "S=_etat"
if "%CHOIX%"=="3" set "S=_enregistrer"
if "%CHOIX%"=="4" set "S=_adresse"
if "%CHOIX%"=="5" set "S=_tests"
if "%CHOIX%"=="0" exit /b 0
if not defined S goto menu
echo.
call "%~dp0%S%.cmd"
cd /d "%~dp0.."
echo.
pause
goto menu
