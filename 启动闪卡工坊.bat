@echo off
chcp 65001 >nul
title Holo Card Web Studio - 本地闪卡工坊
cd /d "%~dp0"

echo ==================================================
echo   正在启动 Holo Card Web Studio (3D 全息闪卡工坊)
echo   默认地址: http://127.0.0.1:5173/
echo   关闭本窗口即可停止本地服务
echo ==================================================
echo.

:: 延迟 2 秒后自动用默认浏览器打开页面
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:5173/"

:: 启动固定 5173 端口的 Vite 服务
call npm run dev
pause
