@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 server.py
) else (
  python server.py
)
if errorlevel 1 echo Installare Python 3 e riprovare. Controllare che la porta 8765 sia libera.
pause
