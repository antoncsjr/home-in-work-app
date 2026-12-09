@echo off
rem Dois cliques aqui ligam a API e o app (Expo) juntos. Veja o iniciar.ps1.
rem "-ExecutionPolicy Bypass" vale so para esta execucao: nada muda no Windows.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar.ps1"
pause
