@echo off
title Turn off Fontial auto-update
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0updater\auto-update.ps1" -Off & echo. & pause & exit /b
