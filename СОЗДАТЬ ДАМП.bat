@echo off
title Сборка проекта для ИИ (Repomix Lite)
cd /d "%~dp0"

echo Удаление старого дампа...
if exist repomix-output.md del repomix-output.md

echo [1/2] Запуск облегчённой сборки...
npx repomix@latest --style markdown -o repomix-output.md --include "app/**,src/**,components/**,lib/**,hooks/**,pages/**,styles/**,public/**/*.svg,public/**/*.json,package.json,tsconfig.json,next.config.*,README.md" --ignore ".next/**,out/**,dist/**,build/**,coverage/**,node_modules/**,*.log,*.map,*.min.js,package-lock.json,yarn.lock,pnpm-lock.yaml,public/uploads/**,public/photos/**,repomix-output.*" --no-file-summary --no-directory-structure --remove-comments --remove-empty-lines

if exist repomix-output.md (
    echo.
    echo [УСПЕХ] Файл repomix-output.md готов!
    echo Теперь загрузи его сюда в чат.
) else (
    echo.
    echo [ОШИБКА] Не удалось создать файл.
    echo Убедись, что Node.js установлен и интернет работает.
)

pause