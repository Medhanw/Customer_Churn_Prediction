@echo off
title ChurnIQ Backend API Server
echo =====================================================================
echo Starting ChurnIQ Backend API Server (FastAPI + Scikit-Learn 1.6.1)...
echo =====================================================================

cd /d "%~dp0"

if exist "%~dp0backend\.venv\Scripts\python.exe" (
    echo Using isolated virtual environment: backend\.venv
    "%~dp0backend\.venv\Scripts\python.exe" -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
) else (
    echo Error: backend\.venv\Scripts\python.exe not found!
    echo Please make sure the virtual environment exists.
)

pause
