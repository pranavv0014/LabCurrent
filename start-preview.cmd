@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (echo Run start.cmd once to prepare dependencies. & exit /b 1)
.venv\Scripts\python.exe -B preview20.py
