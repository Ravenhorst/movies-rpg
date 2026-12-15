@echo off
setlocal
set "DEST=%~1"
if not defined DEST set "DEST=C:\Git\movies-rpg"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0AKTUALIZOVAT.ps1" -Destination "%DEST%"
if errorlevel 1 (echo Update failed. Check output and backup. & pause & exit /b 1)
pause
