@echo off
setlocal
title PE Publisher - Build Windows .exe

echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 goto :fail_install

if not exist "node_modules\electron\dist\electron.exe" (
  echo Ensuring Electron binary is downloaded...
  call node node_modules\electron\install.js
  if errorlevel 1 goto :fail_install
)

echo [2/3] Building UI and Electron main process...
call npm run build
if errorlevel 1 goto :fail_build

echo [3/3] Packaging Windows .exe installer and portable build...
if exist "release" rmdir /s /q "release"
call npm run dist:win
if errorlevel 1 goto :fail_dist

echo.
echo Done! Check the "release" folder for your .exe files.
pause
exit /b 0

:fail_install
echo.
echo [ERROR] npm install failed. Make sure Node.js 20+ (LTS) is installed.
pause
exit /b 1

:fail_build
echo.
echo [ERROR] Build failed. Check the TypeScript/Vite output above.
pause
exit /b 1

:fail_dist
echo.
echo [ERROR] electron-builder failed.
pause
exit /b 1
