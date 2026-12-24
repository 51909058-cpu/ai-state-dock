@echo off
cd /d "%~dp0"
python -B build.py --studio
if errorlevel 1 pause
