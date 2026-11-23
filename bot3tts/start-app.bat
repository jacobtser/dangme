@echo off
setlocal enableextensions
title Dangme Kannelo - Start

REM ============================================================
REM  Starts the Dangme Kannelo stack: Flask backend, Next.js
REM  front-end and the Cloudflare tunnel.
REM
REM  Ports are chosen automatically:
REM    - backend  : 10000, or the next free port if taken
REM    - frontend : 3100, or the next free port if taken
REM
REM  A window opens with the public tunnel link to use on your
REM  phone. That link is also saved to tunnel-url.txt.
REM
REM  Safe to run repeatedly - an already-running stack is reused.
REM  Stop everything with stop-app.bat.
REM ============================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo ============================================
echo    Dangme Kannelo - starting the stack
echo ============================================
echo    root : %ROOT%
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%\stack.ps1" -Start

echo.
echo   The link window will open in a moment. If it is already open,
echo   check it for the current public link.
echo.
timeout /t 4 /nobreak >nul 2>&1
if errorlevel 1 ping -n 5 127.0.0.1 >nul
