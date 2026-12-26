@echo off
rem Lance les 5 suites de tests ; code de sortie 1 si l'une echoue.
cd /d "%~dp0.."
set "ECHEC="
for %%T in (regles rest comptes service serveur) do (
  echo --- test_%%T
  node serveur\tests\test_%%T.js || set "ECHEC=1"
)
if defined ECHEC (
  echo.
  echo ECHEC : au moins un test a echoue.
  exit /b 1
)
echo.
echo Tous les tests sont reussis.
