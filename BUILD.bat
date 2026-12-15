@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd goto setup
if not exist node_modules\@babylonjs\loaders\package.json goto setup
goto launch
:setup
(
  call SETUP.bat --quiet
  if errorlevel 1 exit /b 1
)
:launch
call npm run build:win
if errorlevel 1 (
  echo Operation failed. Check the messages above.
  pause
  exit /b 1
)
echo EXE output: release\
pause
