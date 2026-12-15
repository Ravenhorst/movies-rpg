@echo off
setlocal
set "HERO_GROOM_ONLY=1"
call "%~dp0START.bat" %*
exit /b %ERRORLEVEL%
