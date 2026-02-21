@echo off
TITLE Wise Profit Ultimate - Trading System
COLOR 0A
cls

echo.
echo  ========================================================
echo   WISE PROFIT ULTIMATE - INSTITUTIONAL TRADING SYSTEM
echo  ========================================================
echo.

:: Get the directory where this script is located
set SCRIPT_DIR=%~dp0
echo [INFO] Starting from: %SCRIPT_DIR%

:: Change to script directory
cd /d "%SCRIPT_DIR%"

:: Check required folders exist
if not exist backend (
    echo [ERROR] Cannot find backend folder!
    pause
    exit /b 1
)

if not exist frontend (
    echo [ERROR] Cannot find frontend folder!
    pause
    exit /b 1
)

if not exist venv (
    echo [ERROR] Python virtual environment not found!
    echo [INFO] Please run: python -m venv venv
    pause
    exit /b 1
)

echo.
echo [STEP 1] Starting Backend API Server...
echo.
cd /d "%SCRIPT_DIR%backend"
start "BACKEND" "%SCRIPT_DIR%_start_backend.bat"

echo [INFO] Waiting 10 seconds for backend to initialize...
timeout /t 10 /nobreak > nul

echo.
echo [STEP 2] Starting Frontend Dashboard...
echo.
cd /d "%SCRIPT_DIR%frontend"
start "FRONTEND" "%SCRIPT_DIR%_start_frontend.bat"

echo.
echo  ========================================================
echo   SYSTEM STARTED!
echo  ========================================================
echo.
echo   Dashboard: http://localhost:3000
echo   API Docs:  http://localhost:8000/docs
echo.
echo   Two windows should now be open:
echo   - BLUE window  = Backend Server
echo   - YELLOW window = Frontend Server
echo.
echo   Press any key to open browser...
pause > nul

start http://localhost:3000
