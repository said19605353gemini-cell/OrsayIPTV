@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo OrsayIPTV TV Kurulum (Develop Sync - Port 80) baslatiliyor...
echo Not: Port 80 icin "Yonetici olarak calistir" gerekebilir.
echo.
node remote\tv_sync.js 80 192.168.1.6
pause
