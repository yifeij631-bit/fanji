@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to launch the Fanji prototype.
  echo Install Node.js, or run "npm install" and "npm run preview" in this folder.
  pause
  exit /b 1
)
node scripts\open-preview.mjs
if errorlevel 1 pause
