@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
  call SETUP.bat --quiet
  if errorlevel 1 exit /b 1
)
call npm run desktop
if errorlevel 1 (
  echo Operation failed. Check the messages above.
  pause
  exit /b 1
)
exit /b 0
