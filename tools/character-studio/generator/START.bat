@echo off
setlocal
cd /d "%~dp0"
set "BLENDER="
if not "%~1"=="" if exist "%~1" set "BLENDER=%~1"
if not defined BLENDER if exist "%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe" set "BLENDER=%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe"
if not defined BLENDER for /f "delims=" %%B in ('where blender.exe 2^>nul') do if not defined BLENDER set "BLENDER=%%B"
if not defined BLENDER for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do if exist "%%~fD\blender.exe" set "BLENDER=%%~fD\blender.exe"
if not defined BLENDER (
 echo Blender nebyl nalezen. Pretahni blender.exe na START.bat a spust znovu.
 pause
 exit /b 1
)
if not exist "vystup" mkdir "vystup"
echo Blender: %BLENDER%
echo Vytvarim vlastni civilni postavu a nahledy. Prubeh se zapisuje do vystup\log.txt.
"%BLENDER%" --background --python-exit-code 1 --python "%~dp0create_hero.py" > "%~dp0vystup\log.txt" 2>&1
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" (
 echo CHYBA. Posli mi soubor vystup\log.txt.
 type "%~dp0vystup\log.txt"
) else (
 echo Hotovo. Oteviram slozku s vysledky.
 start "" "%~dp0vystup"
)
pause
exit /b %RESULT%
