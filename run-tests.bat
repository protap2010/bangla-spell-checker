@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Running Bangla spell checker tests...
echo.
node --test
echo.
pause
