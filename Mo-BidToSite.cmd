@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
 echo Cai Node.js 22.16+ hoac 24 truoc khi chay.
 pause
 exit /b 1
)
if not exist node_modules\.bin\vite.cmd (
 call npm.cmd ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
call npm.cmd start -- --port 5173 --strictPort
if errorlevel 1 (
 echo Kiem tra ung dung tai http://127.0.0.1:5173 neu cong dang duoc su dung.
 pause
)

