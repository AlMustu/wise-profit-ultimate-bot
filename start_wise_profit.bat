@echo off
title Wise Profit Ultimate Launcher
color 0A

echo ========================================================
echo       WISE PROFIT INTELLIGENCE - SYSTEM LAUNCHER
echo ========================================================
echo.

:: 1. Start Backend (Overlord Supervisor)
echo [LAUNCHER] Awakening Overlord...
start "Wise Profit Overlord (Backend)" cmd /k "call venv\Scripts\activate && cd backend && python overlord.py"

:: 2. Wait a moment for backend to initialize
timeout /t 5 /nobreak >nul

:: 3. Start Frontend
echo [LAUNCHER] Launching Command Interface...
start "Wise Profit Frontend" cmd /k "cd frontend && npm start"

echo.
echo [SUCCESS] Neural Links Established.
echo [INFO] Backend is running under Overlord supervision.
echo [INFO] Frontend is compiling... browser will open automatically.
echo [INFO] Backend running at http://localhost:8000
echo.
echo Press any key to exit this launcher (Systems will keep running).
pause >nul
