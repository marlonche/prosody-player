@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "PY_BIN=%~dp0.venv\Scripts\python.exe"
if not exist "%PY_BIN%" (
    py -3 -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>nul
    if not errorlevel 1 (
        set "PY_BIN=py -3"
    ) else (
        set "PY_BIN=python"
    )
)

%PY_BIN% "%~dp0install_app.py" %*
echo.
pause
