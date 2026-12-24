@echo off
cd /d "%~dp0"
python -B build.py --lab
if errorlevel 1 pause
