@echo off
rem Cria as tabelas, gera os dados ficticios e calcula o risco.
rem Apaga as decisoes anteriores.
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
chcp 65001 >nul
.venv\Scripts\python -m vaga_perdida.gerar_dados || goto erro
.venv\Scripts\python -m vaga_perdida.modelo || goto erro
echo.
echo Pronto. Agora rode: iniciar
exit /b 0

:erro
echo.
echo Nao deu certo. Confira a senha no arquivo .env e se o PostgreSQL esta ligado.
exit /b 1
