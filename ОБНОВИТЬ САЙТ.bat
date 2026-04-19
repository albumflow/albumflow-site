@echo off
cd /d D:\albumflow-site || goto error

call npx vercel --prod
set "RC=%ERRORLEVEL%"

if not "%RC%"=="0" goto error

exit /b 0

:error
echo.
echo Была ошибка. Проверь сообщения выше.
echo Код ошибки: %RC%
pause
exit /b 1