@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================
echo   AquillarAi Dev Environment
echo ========================================
echo   API:         http://localhost:3001
echo   Admin (Vue): http://localhost:3000
echo   AI:          http://localhost:8000  (Dr Juan / Plant Doctor)
echo   Mobile:      Expo dev client (SDK 57)
echo.
echo   Demo password (all accounts): Demo1234!
echo   Admin:    admin@aquillarai.ph
echo   Investor: investor@aquillarai.ph  (1000 trees in Laguna Plot A)
echo   Steward:  maria@aquillarai.ph
echo   User:     user@aquillarai.ph     (Plant Doctor only)
echo.
echo   Mobile: install the dev build once from EAS (@xai26/juantreeph),
echo   then open the app while Metro is running below.
echo   Physical device: set EXPO_PUBLIC_API_URL in apps\mobile\.env
echo   to your PC LAN IP (not localhost).
echo ========================================
echo.

echo Starting MySQL (Docker)...
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker is not running — trying to start Docker Desktop...
  if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (
    start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
    echo Waiting for Docker to start...
    set /a DOCKER_RETRIES=0
    :wait_docker
    timeout /t 3 /nobreak >nul
    docker info >nul 2>&1
    if not errorlevel 1 goto docker_ready
    set /a DOCKER_RETRIES+=1
    if !DOCKER_RETRIES! geq 40 (
      echo.
      echo Docker did not start in time. Open Docker Desktop manually, then run again.
      pause
      exit /b 1
    )
    goto wait_docker
    :docker_ready
    echo Docker is ready.
  ) else (
    echo.
    echo Docker is not running. Start Docker Desktop, then run this script again.
    pause
    exit /b 1
  )
)

docker compose up -d mysql
if errorlevel 1 (
  echo.
  echo Failed to start MySQL container. Check Docker, then try again.
  pause
  exit /b 1
)

echo Waiting for MySQL to be ready...
set /a RETRIES=0
:wait_mysql
docker compose exec -T mysql mysqladmin ping -h localhost -uaquillarai -paquillarai >nul 2>&1
if not errorlevel 1 goto mysql_ready
set /a RETRIES+=1
if %RETRIES% geq 30 (
  echo.
  echo MySQL did not become ready in time. Check: docker compose logs mysql
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait_mysql
:mysql_ready
echo MySQL is ready.
echo.

echo Preparing database...
call npx prisma db push --accept-data-loss
if errorlevel 1 (
  echo.
  echo Prisma db push failed. Check MySQL is running, then try again.
  pause
  exit /b 1
)

call npm run db:generate
if errorlevel 1 (
  echo.
  echo Prisma generate failed.
  pause
  exit /b 1
)

echo Seeding demo database...
call npm run db:seed
if errorlevel 1 (
  echo.
  echo Seed failed. Check MySQL is running, then try again.
  pause
  exit /b 1
)
echo.

start "AquillarAi API" cmd /k "cd /d %~dp0 && npm run dev:api"
timeout /t 2 /nobreak >nul
start "AquillarAi Admin" cmd /k "cd /d %~dp0 && npm run dev:admin"

echo Restarting Plant Doctor AI (port 8000)...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%P >nul 2>&1
)
timeout /t 1 /nobreak >nul
start "AquillarAi AI" cmd /k "cd /d %~dp0apps\ai-service && .\.venv\Scripts\activate && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
start "AquillarAi Mobile" cmd /k "cd /d %~dp0 && npm run dev:mobile"

echo.
echo All servers launched in separate windows.
echo Mobile uses expo-dev-client — open the EAS dev build on your phone.
echo EAS project: https://expo.dev/accounts/xai26/projects/juantreeph
