@echo off
chcp 65001 >nul
setlocal

set "SOURCE=D:\albumflow-site"
set "BACKUP_ROOT=D:\BACKUP"

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format dd.MM.yyyy"') do set "TODAY=%%i"

set "DEST=%BACKUP_ROOT%\%TODAY%"

if not exist "%SOURCE%" exit /b 1
if not exist "%BACKUP_ROOT%" mkdir "%BACKUP_ROOT%"
if not exist "%DEST%" mkdir "%DEST%"

robocopy "%SOURCE%" "%DEST%" /E /R:1 /W:1 /XF *.bat *.url repomix-output.md CLAUDE.md AGENTS.md npm-debug.log yarn-debug.log yarn-error.log pnpm-debug.log /XD node_modules .next .vercel .git .vs dist build out coverage .turbo .cache .idea .vscode >nul

exit /b 0