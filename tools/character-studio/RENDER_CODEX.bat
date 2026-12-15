@echo off
setlocal
cd /d "%~dp0generator"
set "BLENDER=%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe"
if not "%~2"=="" set "BLENDER=%~2"
if not exist "%BLENDER%" (
  echo Blender not found: %BLENDER%
  exit /b 1
)
set "HERO_GROOM_ONLY="
if /i "%~1"=="head" set "HERO_GROOM_ONLY=1"
if /i not "%~1"=="head" if /i not "%~1"=="full" (
  echo Usage: RENDER_CODEX.bat head^|full [blender.exe path]
  exit /b 2
)
if not exist "vystup" mkdir "vystup"
"%BLENDER%" --background --python-exit-code 1 --python "%CD%\create_hero.py" > "%CD%\vystup\codex-render.log" 2>&1
set "RESULT=%ERRORLEVEL%"
type "%CD%\vystup\codex-render.log"
exit /b %RESULT%
