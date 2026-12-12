@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo OrsayIPTV Uzaktan Kumanda ve Yayin Aynasi baslatiliyor...
echo.
start "" http://localhost:8787
node remote\tv_kumanda.js 8787
pause
