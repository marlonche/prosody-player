@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "WITH_DEMUCS=0"
:parse_args
if "%~1"=="" goto args_done
if "%~1"=="--lan" set "HOST=0.0.0.0"
if "%~1"=="--with-demucs" set "WITH_DEMUCS=1"
shift
goto parse_args
:args_done

if defined PORT set "PORT=%PORT: =%"
if defined HOST set "HOST=%HOST: =%"
if not defined PORT set "PORT=8765"
if not defined HOST set "HOST=127.0.0.1"
if "%PORT%"=="" set "PORT=8765"
if "%HOST%"=="" set "HOST=127.0.0.1"
set "URL=http://127.0.0.1:%PORT%"

set PYTHON_BIN=%~dp0.venv\Scripts\python.exe

if not exist "%PYTHON_BIN%" (
    set BASE_PY=
    py -3 -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>nul
    if not errorlevel 1 (
        set BASE_PY=py -3
    ) else (
        python -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>nul
        if not errorlevel 1 (
            set BASE_PY=python
        )
    )

    if "!BASE_PY!"=="" (
        echo [Error] 未检测到 Python 3.10+，请先安装 Python 3.10-3.13: https://www.python.org/downloads/
        echo         安装时请勾选 "Add Python to PATH"
        pause
        exit /b 1
    )

    echo 首次运行：正在创建独立虚拟环境 .venv 并安装依赖（需要联网）...
    !BASE_PY! -m venv "%~dp0.venv"
    if errorlevel 1 (
        echo [Error] 创建虚拟环境失败。
        pause
        exit /b 1
    )
    "%PYTHON_BIN%" -m pip install --upgrade pip
    "%PYTHON_BIN%" -m pip install -r "%~dp0requirements.txt"
    if errorlevel 1 (
        echo [Error] 安装 Python 依赖失败，请检查网络连接后重试。
        pause
        exit /b 1
    )
) else (
    "%PYTHON_BIN%" -c "import aiohttp, requests, bs4, numpy, scipy, torch, transformers, parselmouth, pyphen, imageio_ffmpeg, yt_dlp" >nul 2>nul
    if errorlevel 1 (
        echo 检测到缺失依赖，正在自动补齐...
        "%PYTHON_BIN%" -m pip install -r "%~dp0requirements.txt"
        if errorlevel 1 (
            echo [Error] 补齐依赖失败，请检查网络连接。
            pause
            exit /b 1
        )
    )
)

rem Optional dependency: Demucs vocal separation (only installed when --with-demucs is passed)
if "%WITH_DEMUCS%"=="1" (
    "%PYTHON_BIN%" -c "import demucs" >nul 2>nul
    if errorlevel 1 (
        echo 检测到 --with-demucs，正在安装可选依赖 demucs>=4.0...
        "%PYTHON_BIN%" -m pip install "demucs>=4.0"
        if errorlevel 1 (
            echo [Warning] 安装 demucs 失败，已跳过此功能，继续启动主服务...
        )
    )
)

rem If an older server is already listening on PORT, stop it cleanly first
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr /R /C:":%PORT% .*LISTENING"') do (
    if not "%%a"=="0" (
        echo 检测到端口 %PORT% 已有旧服务运行，正在重启...
        taskkill /PID %%a /F >nul 2>nul
    )
)

echo ==========================================
echo   Prosody Stage 正在启动...
echo   访问地址: %URL%
echo   按 Ctrl+C 停止服务
echo ==========================================

if not "%NO_OPEN%"=="1" (
    start /b "" "%PYTHON_BIN%" -c "import sys,time,urllib.request,webbrowser; u=sys.argv[1]; exec('''for _ in range(80):\n try:\n  urllib.request.urlopen(u+'/api/health',timeout=1)\n  webbrowser.open(u)\n  break\n except Exception:\n  time.sleep(0.15)''')" "%URL%" >nul 2>nul
)

"%PYTHON_BIN%" "%~dp0server.py"
pause
