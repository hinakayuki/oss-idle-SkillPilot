@echo off
chcp 65001 >nul
title SkillPilot One-Click Updater
echo.
echo   ==============================================
echo     SkillPilot 一键安装 / 自动更新器 (7K Mania)
echo   ==============================================
echo.
echo   [1] 安装 / 更新 正式版 (Stable)
echo   [2] 安装 / 更新 抢先体验版 (Pre-release)
echo   [3] 重新选择 oss!idle 游戏目录并更新
echo.
set /p CHOICE=请选择模式 (直接回车默认选 1): 
if "%CHOICE%"=="" set CHOICE=1

set "CH=stable"
set "EXTRA="
if "%CHOICE%"=="2" set "CH=prerelease"
if "%CHOICE%"=="3" set "EXTRA=-ResetPath"

set "LOCAL_PS1=%~dp0install.ps1"
if exist "%LOCAL_PS1%" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%LOCAL_PS1%" -Channel %CH% %EXTRA%
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = Invoke-RestMethod 'https://raw.githubusercontent.com/hinakayuki/oss-idle-SkillPilot/main/scripts/install.ps1'; & ([scriptblock]::Create($s)) -Channel '%CH%' %EXTRA%"
)

echo.
pause
