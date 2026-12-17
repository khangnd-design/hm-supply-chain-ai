@echo off
set "ROOT=%~dp0"

echo Dang khoi dong Backend FastAPI (port 8000)...
start "HM Backend (8000)" cmd /k "cd /d "%ROOT%backend" && .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"

echo Dang khoi dong Frontend Vite (port 5173)...
start "HM Frontend (5173)" cmd /k "cd /d "%ROOT%frontend" && npm.cmd run dev -- --port 5173"

echo Dang cho Backend san sang (/api/health)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "for ($i=0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 0"

start "" "http://localhost:5173"
