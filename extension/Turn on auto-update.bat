@echo off
title Turn on Fontial auto-update
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0updater\auto-update.ps1" & echo. & pause & exit /b
