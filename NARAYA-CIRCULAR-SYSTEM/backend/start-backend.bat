@echo off
setlocal
cd /d "%~dp0"
set "PHP_EXE=php"
if exist "C:\xampp\php\php.exe" set "PHP_EXE=C:\xampp\php\php.exe"
echo ============================================
echo   NARAYA CIRCULAR SYSTEM - PHP API SERVER
echo ============================================
echo API: http://127.0.0.1:8000
echo Keep this window open while using the app.
echo Press Ctrl+C to stop the server.
echo.
"%PHP_EXE%" -S 127.0.0.1:8000 -t public public/router.php
if errorlevel 1 (
  echo.
  echo Server gagal dijalankan. Pastikan PHP/XAMPP sudah terpasang.
  pause
)
endlocal
