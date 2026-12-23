@echo off
rem Double-click this on Windows to start Sandlot.
setlocal
cd /d "%~dp0"
title Sandlot
set "npm_config_update_notifier=false"
echo.
echo   Starting Sandlot...

set "VERSION=v24.24.0"
set "NAME=win-x64"
set "SUM=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "NAME=win-arm64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "SUM=e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f"

rem Use the Node on this computer, or put a private copy in this folder.
node -e "process.exit(+process.versions.node.split('.')[0] >= 20 ? 0 : 1)" >nul 2>nul
if not errorlevel 1 goto packages
set "PATH=%~dp0.runtime\node-%VERSION%-%NAME%;%PATH%"
if exist ".runtime\node-%VERSION%-%NAME%\node.exe" goto packages

echo   First time here: downloading what Sandlot needs, about 35 MB...
if not exist .runtime mkdir .runtime
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/%VERSION%/node-%VERSION%-%NAME%.zip' -OutFile '.runtime\node.zip'; if ((Get-FileHash '.runtime\node.zip' -Algorithm SHA256).Hash -ne '%SUM%') { throw 'The download was damaged.' }; Expand-Archive '.runtime\node.zip' '.runtime' -Force; Remove-Item '.runtime\node.zip'"
if errorlevel 1 goto problem

:packages
if exist "node_modules\@electric-sql\pglite" if exist "node_modules\pg-copy-streams" goto run
echo   Adding the database program...
call npm ci --omit=dev --no-audit --no-fund --loglevel=error
if errorlevel 1 goto problem

:run
node src\server.js --open
if errorlevel 1 goto problem
exit /b 0

:problem
echo.
echo   That did not work. Check your internet connection and try again.
echo.
pause
exit /b 1
