@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "WITH_DEMUCS=0"
set "SKIP_VC=0"
set "CLI_VC_ENGINE="
:parse_args
if "%~1"=="" goto args_done
if "%~1"=="-h" goto show_help
if "%~1"=="--help" goto show_help
if "%~1"=="--lan" set "HOST=0.0.0.0"
if "%~1"=="--with-demucs" set "WITH_DEMUCS=1"
if "%~1"=="--openvoice" set "CLI_VC_ENGINE=openvoice"
if "%~1"=="--with-openvoice" set "CLI_VC_ENGINE=openvoice"
if "%~1"=="--vc=openvoice" set "CLI_VC_ENGINE=openvoice"
if "%~1"=="--seedvc" set "CLI_VC_ENGINE=seedvc"
if "%~1"=="--with-seedvc" set "CLI_VC_ENGINE=seedvc"
if "%~1"=="--vc=seedvc" set "CLI_VC_ENGINE=seedvc"
if "%~1"=="--skip-vc" set "SKIP_VC=1"
if "%~1"=="--skip-seedvc" set "SKIP_VC=1"
shift
goto parse_args
:show_help
echo 用法: start.bat [选项]
echo.
echo 选项:
echo   -h, --help      显示此帮助信息并退出
echo   --lan           监听 0.0.0.0，允许局域网内其他设备通过本机 IP 访问
echo   --with-demucs   在纯 CPU 机器上强制安装可选依赖 demucs（用于人声/背景音分离）
echo                   注：检测到 NVIDIA CUDA 或 Apple Silicon MPS 时会自动安装，无需此参数
echo   --openvoice     选用并记住 OpenVoice V2（速度优先，默认，约 125 MB）
echo   --seedvc        选用并记住 Seed-VC（音质优先，约 2.3 GB）
echo   --vc=NAME       等同于 --openvoice / --seedvc（NAME 为 openvoice 或 seedvc）
echo                   注：一旦显式指定过，后续不带参数启动会沿用上次选择，直到再次显式指定
echo   --skip-vc       跳过「我的音色」模型检查与下载，直接启动主服务
echo.
echo 环境变量（可选）:
echo   HOST            监听地址，默认 127.0.0.1（传 --lan 时等同于 0.0.0.0）
echo   PORT            监听端口，默认 8765
echo   NO_OPEN=1       启动后不自动打开浏览器
echo   VC_ENGINE       临时指定音色转换引擎（openvoice / seedvc），不覆盖已记住的选择
echo.
echo 示例:
echo   .\start.bat
echo   .\start.bat --seedvc
echo   .\start.bat --openvoice
echo   .\start.bat --lan
exit /b 0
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
    "%PYTHON_BIN%" -c "import aiohttp, requests, bs4, numpy, scipy, torch, transformers, parselmouth, pyphen, imageio_ffmpeg, yt_dlp, edge_tts" >nul 2>nul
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

rem Optional dependency: Demucs vocal separation
rem Auto-installs on CUDA/MPS GPUs (ignoring --with-demucs); on CPU-only machines requires --with-demucs
"%PYTHON_BIN%" -c "import demucs" >nul 2>nul
if errorlevel 1 (
    set "INSTALL_DEMUCS=0"
    set "DEMUCS_REASON="
    "%PYTHON_BIN%" -c "import sys, torch; sys.exit(0 if (torch.cuda.is_available() or (hasattr(torch.backends,'mps') and torch.backends.mps.is_available())) else 1)" >nul 2>nul
    if not errorlevel 1 (
        set "INSTALL_DEMUCS=1"
        set "DEMUCS_REASON=检测到 GPU/MPS 加速"
    ) else if "%WITH_DEMUCS%"=="1" (
        set "INSTALL_DEMUCS=1"
        set "DEMUCS_REASON=检测到 --with-demucs"
    )
    if "!INSTALL_DEMUCS!"=="1" (
        echo !DEMUCS_REASON!，正在安装可选依赖 demucs>=4.0...
        "%PYTHON_BIN%" -m pip install "demucs>=4.0"
        if errorlevel 1 (
            echo [Warning] 安装 demucs 失败，已跳过此功能，继续启动主服务...
        )
    )
)

rem Resolve & persist active voice conversion engine (sticky selection)
set "VC_ENGINE_FILE=%~dp0data\_vc_engine"
set "ACTIVE_VC_ENGINE="
if not "%CLI_VC_ENGINE%"=="" (
    if not exist "%~dp0data" mkdir "%~dp0data"
    > "%VC_ENGINE_FILE%" echo %CLI_VC_ENGINE%
    set "ACTIVE_VC_ENGINE=%CLI_VC_ENGINE%"
    echo 已切换并记住音色转换引擎: !ACTIVE_VC_ENGINE!
) else if defined VC_ENGINE (
    set "ACTIVE_VC_ENGINE=%VC_ENGINE%"
) else if exist "%VC_ENGINE_FILE%" (
    set /p ACTIVE_VC_ENGINE=<"%VC_ENGINE_FILE%"
    set "ACTIVE_VC_ENGINE=!ACTIVE_VC_ENGINE: =!"
)
if not "!ACTIVE_VC_ENGINE!"=="seedvc" if not "!ACTIVE_VC_ENGINE!"=="openvoice" (
    set "ACTIVE_VC_ENGINE=openvoice"
)
set "VC_ENGINE=!ACTIVE_VC_ENGINE!"

if not "%SKIP_VC%"=="1" (
    if "!ACTIVE_VC_ENGINE!"=="seedvc" if exist "%~dp0setup_seed_vc.py" (
        "%PYTHON_BIN%" "%~dp0setup_seed_vc.py" --check >nul 2>nul
        if errorlevel 1 (
            echo 正在检查并准备 Seed-VC（「我的音色」·音质优先）...
            "%PYTHON_BIN%" "%~dp0setup_seed_vc.py"
            if errorlevel 1 (
                echo [Warning] Seed-VC 下载未完成（下次启动会继续，也可加 --openvoice 切回轻量模式或 --skip-vc 跳过），继续启动主服务...
            )
        )
    )
    if "!ACTIVE_VC_ENGINE!"=="openvoice" if exist "%~dp0setup_openvoice.py" (
        "%PYTHON_BIN%" "%~dp0setup_openvoice.py" --check >nul 2>nul
        if errorlevel 1 (
            echo 正在检查并准备 OpenVoice V2（「我的音色」·速度优先，约 125 MB）...
            "%PYTHON_BIN%" "%~dp0setup_openvoice.py"
            if errorlevel 1 (
                echo [Warning] OpenVoice V2 下载未完成（下次启动会继续，也可加 --skip-vc 跳过），继续启动主服务...
            )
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
echo   音色引擎: !ACTIVE_VC_ENGINE!（可用 --openvoice / --seedvc 切换并记住）
echo   按 Ctrl+C 停止服务
echo ==========================================

if not "%NO_OPEN%"=="1" (
    start /b "" "%PYTHON_BIN%" -c "import sys,time,urllib.request,webbrowser; u=sys.argv[1]; exec('''for _ in range(80):\n try:\n  urllib.request.urlopen(u+'/api/health',timeout=1)\n  webbrowser.open(u)\n  break\n except Exception:\n  time.sleep(0.15)''')" "%URL%" >nul 2>nul
)

"%PYTHON_BIN%" "%~dp0server.py"
pause
