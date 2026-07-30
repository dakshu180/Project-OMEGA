@echo off
:: Set Window Size for a cinematic wide-screen look
mode con cols=110 lines=40
title OMEGA CORE :: APEX BOOT SEQUENCE
color 0c

echo ====================================================================================================
echo                               [ FATAL SECURITY PROTOCOL INITIATED ]
echo ====================================================================================================
echo.
echo WARNING: UNREGISTERED SIGNATURE DETECTED IN PERIMETER.
timeout /t 1 /nobreak > NUL
echo INITIATING HOSTILE TRACE...
timeout /t 1 /nobreak > NUL
echo SCANNING BIOMETRIC TOPOLOGY AND RETINA MARKERS...
timeout /t 2 /nobreak > NUL
echo.
echo ^> MATCH FOUND: ARCHITECT DAKSH JAIN.
timeout /t 1 /nobreak > NUL
echo ^> LIVENESS: VERIFIED.
echo ^> THREAT LEVEL: ZERO.
timeout /t 1 /nobreak > NUL

:: Switch to Cyberpunk Cyan
color 0b
cls
echo ====================================================================================================
echo   ██████╗ ███╗   ███╗███████╗ ██████╗  █████╗ 
echo  ██╔═══██╗████╗ ████║██╔════╝██╔════╝ ██╔══██╗
echo  ██║   ██║██╔████╔██║█████╗  ██║  ███╗███████║
echo  ██║   ██║██║╚██╔╝██║██╔══╝  ██║   ██║██╔══██║
echo  ╚██████╔╝██║ ╚═╝ ██║███████╗╚██████╔╝██║  ██║
echo   ╚═════╝ ╚═╝     ╚═╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝
echo ====================================================================================================
echo                       ^>^>^> THE SOVEREIGN INTELLECT IS WAKING UP ^<^<^<
echo ====================================================================================================
echo.

:: Navigate to your project directory
cd /d "C:\Users\jaind\kreo-2.0"

echo [SYSTEM] Mounting Core Subsystems...
timeout /t 1 /nobreak > NUL
echo  [-] Neural Network Vault  : [ ONLINE ]
echo  [-] Acoustic Sentry Mode  : [ ACTIVE ]
echo  [-] Visual Cortex AR      : [ SYNCED ]
echo  [-] Hardware Telemetry    : [ LOCKED ]
echo.

echo [1/3] IGNITING NODE.JS MASTER BACKEND...
echo ^> Establishing persistent data streams...
:: Opens Backend in a Purple terminal
start "OMEGA BACKEND [NODE]" cmd /k "color 0d & echo [OMEGA BACKEND ONLINE] & node server.js"
timeout /t 2 /nobreak > NUL
echo  [OK] Node.js Engine Active.
echo.

echo [2/3] BOOTING TITANIUM KINETIC COPROCESSOR...
echo ^> Loading Python Matrix, MediaPipe, and OpenCV...
:: Opens Coprocessor in a Hacker Green terminal
start "OMEGA KINETIC [PYTHON]" cmd /k "color 0a & echo [OMEGA KINETIC ONLINE] & python kinetic_brain.py"
timeout /t 2 /nobreak > NUL
echo  [OK] Python AI Coprocessor Active.
echo.

echo [3/3] LAUNCHING REACT NEURAL INTERFACE...
echo ^> Compiling UI Webpack and linking DOM...
:: Opens Frontend in a Yellow terminal
start "OMEGA FRONTEND [REACT]" cmd /k "color 0e & echo [OMEGA FRONTEND ONLINE] & npm run dev"
timeout /t 4 /nobreak > NUL
echo  [OK] React Neural Interface Active.
echo.

echo ====================================================================================================
echo                 ^>^>^> ALL SYSTEMS NOMINAL. LAUNCHING THE MATRIX. ^<^<^<
echo ====================================================================================================
timeout /t 2 /nobreak > NUL

:: Launch Chrome in App Mode (Without tabs/address bar for a clean UI look)
start chrome --app="http://localhost:3000"

:: Final Green Success Screen
color 0a
cls
echo.
echo ====================================================================================================
echo  [ OMEGA IS FULLY ONLINE AND LISTENING ]
echo.
echo  "Welcome back, Architect Daksh. Awaiting your directives."
echo ====================================================================================================
echo.
timeout /t 4 /nobreak > NUL
exit