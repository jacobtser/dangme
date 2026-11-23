@echo off
setlocal enableextensions
title Dangme Kannelo - Stop

REM ============================================================
REM  Stops the Dangme Kannelo stack:
REM    - supervisor (stack.ps1)
REM    - Flask backend
REM    - Next.js front-end
REM    - Cloudflare tunnel
REM    - the tunnel-link window
REM  Uses the PIDs recorded in stack-status.json and falls back
REM  to matching this project's command lines.
REM ============================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%\stack.ps1" -Stop

echo.
if /i not "%1"=="auto" pause
