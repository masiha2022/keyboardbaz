@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting Kelidban offline server on http://localhost:8080 ...
start "" "http://localhost:8080"
where python >nul 2>nul
if %ERRORLEVEL%==0 (
  python -m http.server 8080
  exit /b 0
)
where py >nul 2>nul
if %ERRORLEVEL%==0 (
  py -m http.server 8080
  exit /b 0
)
where npx >nul 2>nul
if %ERRORLEVEL%==0 (
  npx --yes serve -l 8080 .
  exit /b 0
)
echo Please install Python 3 or Node.js to run the local server.
pause
