@echo off
echo ============================================
echo   WISE PROFIT ULTIMATE - STOP ALL SERVERS
echo ============================================
echo.

echo [1/3] Killing Python/Uvicorn processes...
taskkill /F /IM python.exe /T 2>nul
taskkill /F /IM pythonw.exe /T 2>nul
taskkill /F /IM uvicorn.exe /T 2>nul

echo [2/3] Killing Node/React processes...
taskkill /F /IM node.exe /T 2>nul

echo [3/3] Waiting for ports to release (5 seconds)...
timeout /t 5 /nobreak >nul

echo.
echo ============================================
echo   ALL SERVERS STOPPED
echo   Port 8000 (Backend) and 3000 (Frontend) cleared
echo ============================================
echo.
pause
