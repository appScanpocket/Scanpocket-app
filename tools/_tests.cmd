@echo off
rem Lance les 5 suites de tests.
cd /d "%~dp0.."
for %%T in (regles rest comptes service serveur) do (
  echo --- test_%%T
  node serveur\tests\test_%%T.js
)
