@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where npm >nul 2>nul || goto missing
if exist package-lock.json (
  call npm ci
) else (
  call npm install
)
if errorlevel 1 goto failed
echo Setup OK.
if /i not "%~1"=="--quiet" pause
exit /b 0
:missing
echo Node.js or npm not found. Install Node.js LTS.
goto failed
:failed
echo Setup failed. Check the messages above.
pause
exit /b 1
