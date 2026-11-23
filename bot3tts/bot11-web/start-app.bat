@echo off
REM ============================================================
REM  Convenience shim.
REM
REM  The real launcher lives in the project root (one level up):
REM      ..\start-app.bat
REM
REM  It is mirrored here so that "start-app.bat" works no matter
REM  which folder your command prompt happens to be in.
REM
REM  Double-click either copy to start the Flask backend (:10000)
REM  and this Next.js front-end (:3100) in their own windows.
REM ============================================================
call "%~dp0..\start-app.bat" %*
