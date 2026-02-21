@echo off
TITLE Wise Profit Ultimate - Project Citadel
COLOR 0A

echo ===================================================
echo     WISE PROFIT ULTIMATE: PROJECT CITADEL
echo     Mode: HYBRID (Simulation / Real)
echo ===================================================
echo.
echo [1/2] Launching Overlord Supervisor...
echo       (This process manages the Backend and auto-restarts it if it crashes)
start "Project Citadel - Overlord" cmd /k "venv\Scripts\python.exe overlord.py"

echo.
echo Waiting 5 seconds for Backend Initialization...
timeout /t 5 /nobreak > nul

echo.
echo [2/2] Launching Frontend Interface...
echo       (Please ensure Node.js is installed)
start "Project Citadel - Frontend" cmd /k "cd frontend && npm start"

echo.
echo ===================================================
echo   SYSTEM ONLINE.
echo   Frontend: http://localhost:3000
echo   Backend:  http://localhost:8000
echo ===================================================
echo.
echo You can minimize this window, but DO NOT CLOSE IT.
pause
