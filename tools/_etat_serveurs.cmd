@echo off
rem Affiche, pour chaque environnement, la version installee et si le serveur tourne.
cd /d "%~dp0.."
setlocal EnableDelayedExpansion
set "V="
set /p V=<VERSION
call :ligne LOCAL 8643 "!V!"
set "V=non installe"
if exist "serveur\env\test\VERSION" set /p V=<"serveur\env\test\VERSION"
call :ligne TEST 8543 "!V!"
set "V=non installe"
if exist "serveur\env\prod\VERSION" set /p V=<"serveur\env\prod\VERSION"
call :ligne PROD 8443 "!V!"
exit /b 0

:ligne
set "ETAT=arrete"
netstat -ano | findstr /r /c:":%2 .*LISTENING" >nul && set "ETAT=EN MARCHE"
echo    %1 : version %~3 - !ETAT! (port %2)
exit /b 0
