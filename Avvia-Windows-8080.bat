@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 server.py --port 8080
) else (
  python server.py --port 8080
)
if errorlevel 1 echo Controllare Python 3 e che la porta 8080 sia libera.
pause
