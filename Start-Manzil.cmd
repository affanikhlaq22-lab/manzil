@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Node.js 18 or newer is required. No npm install is needed.
 pause
 exit /b 1
)
node.exe "%~dp0server.cjs"
if errorlevel 1 pause
