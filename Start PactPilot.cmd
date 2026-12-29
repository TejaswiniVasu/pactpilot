@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer first. & pause & exit /b 1)
echo Open http://127.0.0.1:4310/ in Chrome. Keep this window open.
node server.js
pause
