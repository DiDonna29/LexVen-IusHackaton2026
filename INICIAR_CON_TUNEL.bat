@echo off
chcp 65001 >nul
title LexVen - Local + Tunel Publico (Cloudflare)
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INICIAR_PORTABLE.ps1" -WithTunnel
if errorlevel 1 (
    echo.
    echo [LexVen] Ocurrio un problema al iniciar con tunel. Revisa el mensaje anterior.
    pause
)
