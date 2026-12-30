@echo off
setlocal
call "%~dp0build.cmd"
if errorlevel 1 goto failed
"%~dp0build\gektor-desktop.exe" workflows %*
if not errorlevel 1 exit /b 0

:failed
set "GEKTOR_EXIT=%errorlevel%"
pause
exit /b %GEKTOR_EXIT%
