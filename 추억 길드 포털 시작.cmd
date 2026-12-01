@echo off
chcp 65001 >nul
setlocal
set "CHUEOK_PORTAL_SOURCE_ROOT=%~dp0app"
pushd "%~dp0app"
node scripts\start-local.mjs
set "EXIT_CODE=%ERRORLEVEL%"
popd
if not "%EXIT_CODE%"=="0" pause
exit /b %EXIT_CODE%
