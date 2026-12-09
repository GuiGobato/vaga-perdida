@echo off
rem Liga a API e a tela, e abre o navegador. Para parar: Ctrl + C.
cd /d "%~dp0"
start "" /b cmd /c "ping -n 5 127.0.0.1 >nul & start http://localhost:5173"
npm run dev
