@echo off
setlocal
cd /d "%~dp0"

node --check owner.js
if errorlevel 1 exit /b 1

git add -A
git diff --cached --quiet
if errorlevel 1 git commit -m "Deploy site update"

git push origin main