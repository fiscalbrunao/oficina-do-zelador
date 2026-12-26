@echo off
title Oficina do Zelador
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta instalar o Node.js: https://nodejs.org & pause & exit /b 1)
rem O bloco abaixo e lido de uma vez: a atualizacao pode trocar este arquivo.
(
  node --no-warnings src\atualizar.ts
  node --no-warnings src\principal.ts --abrir
  pause
  exit /b
)
