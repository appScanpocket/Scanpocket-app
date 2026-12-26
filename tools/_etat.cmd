@echo off
rem Etat du projet : fichiers modifies et derniers enregistrements.
cd /d "%~dp0.."
git status --short
git log --oneline -5
