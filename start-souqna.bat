@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo             SOUQNA - سوقنا
echo ========================================

if not exist package.json (
  echo ERROR: package.json was not found. Open the folder containing package.json.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js is not installed. Install Node.js 20.9 or newer, then reopen this window.
  pause
  exit /b 1
)

node -e "const [major,minor]=process.versions.node.split('.').map(Number); if(major<20 || (major===20 && minor<9)) { console.error('Node.js 20.9 or newer is required. Current version: '+process.version); process.exit(1); }"
if errorlevel 1 (
  pause
  exit /b 1
)

echo Preparing local environment...
node scripts\bootstrap-env.cjs
if errorlevel 1 goto fail

if not exist node_modules\next\package.json (
  echo Installing project dependencies. This step needs an internet connection...
  call npm install
  if errorlevel 1 goto fail
)

if not exist node_modules\prisma\build\index.js (
  echo Prisma CLI is missing. Installing project dependencies again...
  call npm install
  if errorlevel 1 goto fail
)

echo Generating Prisma Client from the local SQLite schema...
call npm run db:generate
if errorlevel 1 goto fail

echo Creating/updating local database tables...
call npm run db:push
if errorlevel 1 goto fail

echo Adding demo accounts and sample products (existing passwords are preserved)...
call npm run db:seed
if errorlevel 1 goto fail

echo Starting Souqna...
call npm run dev
exit /b 0

:fail
echo.
echo SETUP FAILED. Copy the last 15 terminal lines and send them for troubleshooting.
pause
exit /b 1
