#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-8765}"
HOST="${HOST:-127.0.0.1}"
WITH_DEMUCS=0
for arg in "$@"; do
  case "$arg" in
    --lan) HOST="0.0.0.0" ;;
    --with-demucs) WITH_DEMUCS=1 ;;
  esac
done
URL="http://127.0.0.1:${PORT}"

check_deps() {
  "$1" -c "import aiohttp, requests, bs4, numpy, scipy, torch, transformers, parselmouth, pyphen, imageio_ffmpeg, yt_dlp" >/dev/null 2>&1
}

find_python() {
  # 1. Prefer project-local .venv if present
  if [ -x "$DIR/.venv/bin/python" ]; then
    echo "$DIR/.venv/bin/python"
    return 0
  fi

  # 2. If FORCE_VENV is not set, reuse an existing python3 that already has all deps
  if [ "${FORCE_VENV:-0}" != "1" ]; then
    for cand in "$(command -v python3 2>/dev/null || true)" \
                "$HOME/miniconda3/bin/python3" \
                "$HOME/anaconda3/bin/python3" \
                "/opt/homebrew/bin/python3" \
                "/usr/local/bin/python3"; do
      if [ -n "$cand" ] && [ -x "$cand" ] && check_deps "$cand"; then
        echo "$cand"
        return 0
      fi
    done
  fi

  # 3. Auto-bootstrap isolated .venv on a new computer
  BASE_PY="$(command -v python3 2>/dev/null || true)"
  if [ -z "$BASE_PY" ]; then
    echo "❌ 未检测到 Python 3，请先安装 Python 3.10+ (https://www.python.org/downloads/)" >&2
    exit 1
  fi

  echo "首次运行：正在创建独立虚拟环境 (.venv) 并安装依赖..." >&2
  if ! "$BASE_PY" -m venv "$DIR/.venv"; then
    echo "❌ 创建虚拟环境失败。Ubuntu / Debian 请先运行：sudo apt update && sudo apt install -y python3-venv" >&2
    exit 1
  fi
  "$DIR/.venv/bin/python" -m pip install --upgrade pip
  "$DIR/.venv/bin/python" -m pip install -r "$DIR/requirements.txt"
  echo "$DIR/.venv/bin/python"
}

PYTHON_BIN="$(find_python)"

# Double-check dependencies if .venv already existed but was incomplete
if ! check_deps "$PYTHON_BIN"; then
  echo "正在补齐缺失的 Python 依赖..."
  "$PYTHON_BIN" -m pip install -r "$DIR/requirements.txt"
fi

# Optional dependency: Demucs vocal separation (only installed when --with-demucs is passed)
if [ "$WITH_DEMUCS" = "1" ]; then
  if ! "$PYTHON_BIN" -c "import demucs" >/dev/null 2>&1; then
    echo "检测到 --with-demucs，正在安装可选依赖 demucs>=4.0..."
    "$PYTHON_BIN" -m pip install "demucs>=4.0" || echo "⚠️ 安装 demucs 失败，已跳过此功能，继续启动主服务..."
  fi
fi

# If an older Prosody Stage server is already running on this port, stop it cleanly first
if command -v lsof >/dev/null 2>&1; then
  OLD_PIDS="$(lsof -tiTCP:"${PORT}" -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "$OLD_PIDS" ]; then
    echo "检测到端口 ${PORT} 已有旧服务运行，正在重启..."
    kill $OLD_PIDS >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      if ! lsof -tiTCP:"${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
        break
      fi
      sleep 0.2
    done
  fi
elif command -v fuser >/dev/null 2>&1; then
  if fuser "${PORT}/tcp" >/dev/null 2>&1; then
    echo "检测到端口 ${PORT} 已有旧服务运行，正在重启..."
    fuser -k "${PORT}/tcp" >/dev/null 2>&1 || true
    sleep 0.5
  fi
fi

echo "=========================================="
echo "  Prosody Stage 正在启动..."
echo "  访问地址: ${URL}"
echo "  按 Ctrl+C 停止服务"
echo "=========================================="

# Automatically open browser ONLY after /api/health responds (unless NO_OPEN=1)
if [ "${NO_OPEN:-0}" != "1" ]; then
  (
    for _ in $(seq 1 80); do
      READY=0
      if command -v curl >/dev/null 2>&1; then
        curl -sf "${URL}/api/health" >/dev/null 2>&1 && READY=1
      else
        "$PYTHON_BIN" -c "import urllib.request; urllib.request.urlopen('${URL}/api/health', timeout=1)" >/dev/null 2>&1 && READY=1
      fi
      if [ "$READY" = "1" ]; then
        if command -v open >/dev/null 2>&1; then
          open "$URL" >/dev/null 2>&1 || true
        elif command -v xdg-open >/dev/null 2>&1; then
          xdg-open "$URL" >/dev/null 2>&1 || true
        fi
        break
      fi
      sleep 0.15
    done
  ) &
fi

exec env HOST="$HOST" PORT="$PORT" "$PYTHON_BIN" "$DIR/server.py"
