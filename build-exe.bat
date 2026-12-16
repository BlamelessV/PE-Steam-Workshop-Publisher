@echo off
setlocal
cd /d "%~dp0" || exit /b 1

echo [1/4] Installing locked dependencies...
call npm.cmd ci --ignore-scripts --no-audit --no-fund || exit /b 1

echo [2/4] Preparing Electron...
node node_modules\electron\install.js || exit /b 1

echo [3/4] Checking the application...
call npm.cmd test || exit /b 1

echo [4/4] Packaging Windows .exe files...
call npm.cmd run dist:win || exit /b 1

echo Done. See the release folder.
