@echo off
if defined _HOLOFY_UTF8 goto :_holofy_utf8_ready
setlocal
set "_HOLOFY_UTF8=1"
chcp 65001 >nul
"%ComSpec%" /d /c call "%~f0" %*
exit /b

:_holofy_utf8_ready
chcp 65001 >nul
setlocal
title Holofy
cd /d "%~dp0"

echo ==================================================
echo   闪卡工坊 Holofy 本地启动器
echo   默认地址: http://127.0.0.1:5173/
echo   (若 5173 端口被占用将自动顺延，请以下方实际输出为准)
echo   关闭本窗口即可停止本地服务
echo ==================================================
echo.

REM Mode 1: Pre-built Release package (dist\ ready, zero npm install required)
if not exist "dist\index.html" goto :_dev_mode
if exist "src\main.js" goto :_dev_mode

where node >nul 2>&1
if not errorlevel 1 if exist "scripts\serve-dist.mjs" goto :_serve_node
if exist "scripts\serve-dist.ps1" goto :_serve_ps
goto :_no_node

:_serve_node
node "scripts\serve-dist.mjs" "%~dp0dist"
if not errorlevel 1 goto :_done
echo.
echo [错误] 服务启动失败，请查看上方报错信息。
pause
exit /b 1

:_serve_ps
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\serve-dist.ps1" -Root "%~dp0dist"
if not errorlevel 1 goto :_done
echo.
echo [错误] 服务启动失败，请查看上方报错信息。
pause
exit /b 1

REM Mode 2: Source code repository (dev server via npm)
:_dev_mode
where node >nul 2>&1
if errorlevel 1 goto :_no_node

if exist "node_modules\.bin\vite.cmd" goto :_start_dev
echo [首次启动] 未检测到本地依赖，正在自动执行 npm install，请稍候...
echo.
call npm install
if errorlevel 1 goto :_install_fail
echo.
echo [完成] 依赖安装成功，正在启动本地服务...
echo.

:_start_dev
call npm run dev -- --open
if not errorlevel 1 goto :_done
echo.
echo [错误] 服务启动失败，请查看上方报错信息。
pause
exit /b 1

:_done
pause
exit /b 0

:_no_node
echo [错误] 未检测到 Node.js 环境。
echo 请先前往 https://nodejs.org/ 安装 Node.js (18 及以上版本)，安装完成后重新双击启动。
echo.
pause
exit /b 1

:_install_fail
echo.
echo [错误] 依赖安装失败，请检查网络连接后重试。
pause
exit /b 1
