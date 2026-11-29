@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   ENVIANDO ATUALIZACOES PARA O GITHUB
echo ========================================
echo.

git status --short
echo.

git add .
git diff --cached --quiet
if %errorlevel%==0 (
    echo Nenhuma alteracao nova encontrada para enviar.
    echo.
    pause
    exit /b 0
)

git commit -m "Atualizacao %date% %time%"
if errorlevel 1 goto erro

git pull --rebase
if errorlevel 1 goto erro

git push
if errorlevel 1 goto erro

echo.
echo ========================================
echo   SUCESSO! Deploy iniciado no GitHub.
echo ========================================
echo.
pause
exit /b 0

:erro
echo.
echo ========================================
echo   ERRO NO ENVIO! Veja a mensagem acima.
echo ========================================
echo.
pause
exit /b 1