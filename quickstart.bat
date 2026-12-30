@echo off
rem Sets up Gaia the first time and starts it. Double-click it whenever you want to use Gaia.
setlocal
title Gaia trip planner
cd /d "%~dp0"
set "PORT=3000"
if not exist "server.js" goto unzip

rem Already running? Then just open it.
curl.exe -s -m 3 http://localhost:%PORT%/ 2>nul | findstr /c:"<title>Gaia" >nul && goto open

:node
node -e "process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)" >nul 2>nul && goto network
if defined TRIED goto manual
set "TRIED=1"
echo.
echo Gaia needs Node.js, a free program that runs it.
choice /c YN /m "Install Node.js now"
if errorlevel 2 goto manual
where winget >nul 2>nul || goto manual
winget install --exact --id OpenJS.NodeJS.LTS --source winget
set "PATH=%ProgramFiles%\nodejs;%PATH%"
goto node

:network
set "SHARE="
if exist "data\this-computer-only.txt" goto run
set "SHARE=--share"
netsh advfirewall firewall show rule name="Gaia trip planner" >nul 2>nul && goto run
echo.
echo Gaia can also open on phones and computers in your home network.
echo Windows Firewall has to allow that. Only say yes on a network you trust.
choice /c YN /m "Use Gaia on other devices too"
if errorlevel 2 goto alone
echo Windows will now ask for permission. Choose Yes.
powershell -NoProfile -Command "Start-Process netsh -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList 'advfirewall firewall add rule name=\"Gaia trip planner\" dir=in action=allow protocol=TCP localport=3000 remoteip=localsubnet'" >nul 2>nul
netsh advfirewall firewall show rule name="Gaia trip planner" >nul 2>nul && goto run
echo That didn't work, so Gaia only opens on this computer for now.
set "SHARE="
goto run

:alone
set "SHARE="
if not exist "data" mkdir "data"
>"data\this-computer-only.txt" echo Delete this file to be asked about other devices again.

:run
echo.
echo Starting Gaia. Keep this window open while you use it, and close it to stop.
echo.
node server.js --open %SHARE%
echo.
echo Gaia has stopped.
pause
exit /b

:open
echo Gaia is already running. Opening it in your browser.
start "" http://localhost:%PORT%/
exit /b

:manual
echo.
echo Please install Node.js from the page that opens now. Then double-click quickstart again.
start "" https://nodejs.org/en/download
pause
exit /b 1

:unzip
echo.
echo Some files are missing. If you downloaded a ZIP, right-click it, choose "Extract All",
echo and open quickstart in the new folder.
pause
exit /b 1
