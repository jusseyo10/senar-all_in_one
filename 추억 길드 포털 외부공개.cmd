@echo off
chcp 65001 >nul
setlocal

set "CF_EXE=cloudflared"
where cloudflared >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
    set "CF_EXE=C:\Program Files (x86)\cloudflared\cloudflared.exe"
  ) else if exist "C:\Program Files\cloudflared\cloudflared.exe" (
    set "CF_EXE=C:\Program Files\cloudflared\cloudflared.exe"
  ) else (
    echo [ERROR] cloudflared not found.
    pause
    exit /b 1
  )
)

echo ========================================================
echo  추억 길드 포털 외부 공개 (Cloudflare 무료 터널)
echo  - 대상: http://127.0.0.1:5180
echo  - 아래에 표시되는 https://xxxx.trycloudflare.com 주소로 접속하세요.
echo  - 이 창을 닫으면 외부 접속이 즉시 종료됩니다.
echo ========================================================
echo.

powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:5180/' -TimeoutSec 1 -UseBasicParsing | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo [안내] 로컬 포털이 실행 중이지 않아 먼저 시작합니다...
  start "추억 길드 포털 서버" "%~dp0추억 길드 포털 시작.cmd"
  powershell -NoProfile -Command "Start-Sleep -Seconds 5"
)

"%CF_EXE%" tunnel --url http://127.0.0.1:5180
pause
