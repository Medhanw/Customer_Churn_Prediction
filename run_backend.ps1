$Host.UI.RawUI.WindowTitle = "ChurnIQ Backend API Server"
Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host "Starting ChurnIQ Backend API Server (FastAPI + Scikit-Learn 1.6.1)..." -ForegroundColor Cyan
Write-Host "=====================================================================" -ForegroundColor Cyan

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$PythonExe = Join-Path $ScriptDir "backend\.venv\Scripts\python.exe"

if (Test-Path $PythonExe) {
    Write-Host "Using virtual environment Python at: $PythonExe" -ForegroundColor Green
    & $PythonExe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
} else {
    Write-Host "Error: $PythonExe not found!" -ForegroundColor Red
}
