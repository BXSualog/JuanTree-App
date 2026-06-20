@echo off
cd /d "%~dp0"

echo ========================================
echo   JuanTreePH Dev Environment
echo ========================================
echo   API:         http://localhost:3001
echo   Admin (Vue): http://localhost:3000
echo   AI:          http://localhost:8000  (Dr Juan / Plant Doctor)
echo   Mobile:      Expo dev server
echo.
echo   Demo password (all accounts): Demo1234!
echo   Admin:    admin@juantreeph.ph
echo   Investor: investor@juantreeph.ph  (1000 trees in Laguna Plot A)
echo   Steward:  maria@juantreeph.ph
echo   User:     user@juantreeph.ph     (Plant Doctor only)
echo ========================================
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

start "JuanTreePH API" cmd /k "cd /d %~dp0 && npm run dev:api"
timeout /t 2 /nobreak >nul
start "JuanTreePH Admin" cmd /k "cd /d %~dp0 && npm run dev:admin"

echo Restarting Plant Doctor AI (port 8000)...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%P >nul 2>&1
)
timeout /t 1 /nobreak >nul
start "JuanTreePH AI" cmd /k "cd /d %~dp0apps\ai-service && .\.venv\Scripts\activate && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
start "JuanTreePH Mobile" cmd /k "cd /d %~dp0apps\mobile && npx expo start --clear"

echo All servers launched in separate windows.
echo Dr Juan AI restarts on port 8000 so analyzer fixes are loaded.
