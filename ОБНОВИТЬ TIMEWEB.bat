@echo off
chcp 65001 >nul
title Обновление Timeweb
cd /d D:\albumflow-site || (
  echo.
  echo ОШИБКА: папка D:\albumflow-site не найдена
  echo.
  pause
  exit /b 1
)

echo.
echo ===== ОБНОВЛЕНИЕ TIMEWEB =====
echo.

git --version >nul 2>&1
if errorlevel 1 (
  echo ОШИБКА: Git не найден в системе
  echo.
  pause
  exit /b 1
)

echo Текущая папка:
echo %cd%
echo.

set /p COMMIT_MSG=Введите комментарий коммита ^(если пусто, будет update^): 
if "%COMMIT_MSG%"=="" set COMMIT_MSG=update

echo.
echo ===== git add . =====
git add .
if errorlevel 1 (
  echo.
  echo ОШИБКА на этапе git add .
  echo.
  pause
  exit /b 1
)

echo.
echo ===== git commit =====
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo.
  echo Возможно, нет изменений для коммита или произошла ошибка.
  echo.
  git status
  echo.
  pause
  exit /b 1
)

echo.
echo ===== git push =====
git push
if errorlevel 1 (
  echo.
  echo ОШИБКА на этапе git push
  echo.
  pause
  exit /b 1
)

echo.
echo ===== ГОТОВО =====
echo Изменения отправлены в GitHub.
echo Timeweb должен сам начать новый деплой.
echo.
pause