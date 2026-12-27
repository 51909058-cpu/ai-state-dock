@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0python\pythonw.exe" (
  start "" "%~dp0python\pythonw.exe" "%~dp0start_service.py"
  exit /b 0
)
where pyw >nul 2>nul
if not errorlevel 1 (
  start "" pyw -3 "%~dp0start_service.py"
  exit /b 0
)
where pythonw >nul 2>nul
if not errorlevel 1 (
  start "" pythonw "%~dp0start_service.py"
  exit /b 0
)
echo Python 3.11+ was not found. Use the portable package that includes the python folder.
pause
exit /b 1
