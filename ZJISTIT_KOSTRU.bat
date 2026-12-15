@echo off
setlocal
cd /d "%~dp0"
node tools\hero-rig-report.mjs
if errorlevel 1 (echo Rig report failed. & pause & exit /b 1)
echo Copy the content of hero-rig-report.txt to ChatGPT.
pause
