@echo off
rem Dois cliques: demonstracao do app fora de casa (veja o demonstracao.ps1).
rem "-ExecutionPolicy Bypass" vale so para esta execucao: nada muda no Windows.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0demonstracao.ps1"
pause
