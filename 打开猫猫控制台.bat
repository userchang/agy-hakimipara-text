@echo off
chcp 65001 >nul
node "%~dp0scripts\open-console.mjs"
if errorlevel 1 pause
