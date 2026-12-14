@echo off
chcp 65001 >nul
title LexVen - Asistente Juridico Local (Presentacion)
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INICIAR_PORTABLE.ps1"
if errorlevel 1 (
    echo.
    echo [LexVen] Ocurrio un problema al iniciar. Revisa el mensaje anterior.
    pause
)
