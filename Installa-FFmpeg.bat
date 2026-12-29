@echo off
where winget >nul 2>nul
if errorlevel 1 (
  echo WinGet non disponibile. Installa App Installer dal Microsoft Store.
  pause
  exit /b 1
)
winget install --id Gyan.FFmpeg --exact --source winget
if errorlevel 1 echo Installazione non completata. Verificare il messaggio WinGet.
echo Chiudi e riapri Avvia-Windows.bat per aggiornare il PATH.
pause
