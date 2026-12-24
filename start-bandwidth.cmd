@echo off
setlocal
cd /d "%~dp0"
if not exist rates.exe call build-rates.cmd
if not exist rates.exe exit /b 1
set OPENBLAS_NUM_THREADS=1
set OMP_NUM_THREADS=1
if not exist .venv\Scripts\python.exe python -m venv .venv
.venv\Scripts\python.exe -c "import psutil,sklearn" 2>nul
if errorlevel 1 .venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py --rates
pause
