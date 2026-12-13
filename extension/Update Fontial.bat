@echo off
title Update Fontial
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0updater\update-fontial.ps1" & echo. & pause & exit /b
