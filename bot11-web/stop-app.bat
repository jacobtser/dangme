@echo off
REM ============================================================
REM  Convenience shim.
REM
REM  The real stopper lives in the project root (one level up):
REM      ..\stop-app.bat
REM
REM  Mirrored here so "stop-app.bat" works from any folder.
REM ============================================================
call "%~dp0..\stop-app.bat" %*
