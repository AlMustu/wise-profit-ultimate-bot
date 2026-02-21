@echo off
echo ============================================
echo   WISE PROFIT ULTIMATE - KILL ALL PROCESSES
echo ============================================
echo.

echo [1/3] Stopping all Python processes...
taskkill /F /IM python.exe /T 2>nul
taskkill /F /IM pythonw.exe /T 2>nul

echo [2/3] Stopping Node.js processes (Frontend)...
taskkill /F /IM node.exe /T 2>nul

echo [3/3] Waiting for ports to clear...
timeout /t 5 /nobreak >nul

echo.
echo ============================================
echo   ALL PROCESSES TERMINATED
echo   Port 8000 (Backend) - CLEARED
echo   Port 3000 (Frontend) - CLEARED
echo ============================================
echo.
echo You can now safely restart the application.
echo.
pause
