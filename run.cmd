@echo off
REM ============================================================
REM  Dangme platform - simplest launcher
REM ------------------------------------------------------------
REM  run            -> redesigned UI  (bot11)      http://127.0.0.1:10000
REM  run original   -> untouched app  (app.py)      http://127.0.0.1:10000
REM
REM  Double-click this file, or type "run" in cmd from the repo root.
REM  Stop the server with Ctrl+C.
REM ============================================================
setlocal
cd /d "%~dp0"

set "PY=py -3.9"

if /i "%~1"=="original" goto original

echo.
echo   Starting REDESIGNED app (bot11)  -^>  http://127.0.0.1:10000
echo   (run "run original" for the untouched app. Ctrl+C to stop.)
echo.
%PY% bot11\run.py
goto :eof

:original
echo.
echo   Starting ORIGINAL app  -^>  http://127.0.0.1:10000
echo   (Ctrl+C to stop.)
echo.
%PY% app.py
goto :eof
