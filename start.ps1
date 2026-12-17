$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"

Write-Host "Khoi dong Backend FastAPI (port 8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendDir'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"

Write-Host "Khoi dong Frontend Vite (port 5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm.cmd run dev"

Write-Host "Hoan tat! Truy cap http://localhost:5173" -ForegroundColor Green
