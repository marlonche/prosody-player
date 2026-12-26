#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-8765}"
HOST="${HOST:-127.0.0.1}"
WITH_DEMUCS=0
SKIP_VC=0
CLI_VC_ENGINE=""
show_help() {
  cat <<'EOF'
用法: ./start.sh [选项]

选项:
  -h, --help          显示此帮助信息并退出
  --lan               监听 0.0.0.0，允许局域网内其他设备通过本机 IP 访问
  --with-demucs       在纯 CPU 机器上强制安装可选依赖 demucs（用于人声/背景音分离）
                      注：检测到 NVIDIA CUDA 或 Apple Silicon MPS 时会自动安装，无需此参数
  --openvoice         选用并记住 OpenVoice V2（速度优先，默认，约 125 MB）
  --seedvc            选用并记住 Seed-VC（音质优先，约 2.3 GB）
  --vc=NAME           等同于 --openvoice / --seedvc（NAME 为 openvoice 或 seedvc）
                      注：一旦显式指定过，后续不带参数启动会沿用上次选择，直到再次显式指定
  --skip-vc           跳过「我的音色」模型检查与下载，直接启动主服务

环境变量（可选）:
  HOST                监听地址，默认 127.0.0.1（传 --lan 时等同于 0.0.0.0）
  PORT                监听端口，默认 8765
  NO_OPEN=1           启动后不自动打开浏览器
  FORCE_VENV=1        强制创建并使用项目本地 .venv 虚拟环境
  VC_ENGINE           临时指定音色转换引擎（openvoice / seedvc），不覆盖已记住的选择

示例:
  ./start.sh                 # 首次默认 OpenVoice V2；之后沿用上次选择
  ./start.sh --seedvc        # 切换并记住 Seed-VC（音质优先）
  ./start.sh --openvoice     # 切换并记住 OpenVoice V2（速度优先）
  ./start.sh --lan
  ./start.sh --skip-vc
EOF
}
for arg in "$@"; do
  case "$arg" in
    -h|--help) show_help; exit 0 ;;
    --lan) HOST="0.0.0.0" ;;
    --with-demucs) WITH_DEMUCS=1 ;;
    --openvoice|--with-openvoice|--vc=openvoice) CLI_VC_ENGINE="openvoice" ;;
    --seedvc|--with-seedvc|--vc=seedvc) CLI_VC_ENGINE="seedvc" ;;
    --skip-vc|--skip-seedvc) SKIP_VC=1 ;;
  esac
done
URL="http://127.0.0.1:${PORT}"

check_deps() {
  "$1" -c "import aiohttp, requests, bs4, numpy, scipy, torch, transformers, parselmouth, pyphen, imageio_ffmpeg, yt_dlp, edge_tts" >/dev/null 2>&1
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

# Optional dependency: Demucs vocal separation
# Auto-installs on CUDA/MPS GPUs (ignoring --with-demucs); on CPU-only machines requires --with-demucs
if ! "$PYTHON_BIN" -c "import demucs" >/dev/null 2>&1; then
  INSTALL_DEMUCS=0
  DEMUCS_REASON=""
  if "$PYTHON_BIN" -c "import sys, torch; sys.exit(0 if (torch.cuda.is_available() or (hasattr(torch.backends,'mps') and torch.backends.mps.is_available())) else 1)" >/dev/null 2>&1; then
    INSTALL_DEMUCS=1
    DEMUCS_REASON="检测到 GPU/MPS 加速"
  elif [ "$WITH_DEMUCS" = "1" ]; then
    INSTALL_DEMUCS=1
    DEMUCS_REASON="检测到 --with-demucs"
  fi
  if [ "$INSTALL_DEMUCS" = "1" ]; then
    echo "${DEMUCS_REASON}，正在安装可选依赖 demucs>=4.0..."
    "$PYTHON_BIN" -m pip install "demucs>=4.0" || echo "⚠️ 安装 demucs 失败，已跳过此功能，继续启动主服务..."
  fi
fi

# Resolve & persist active voice conversion engine (sticky selection)
# Priority: CLI flag (persists to data/_vc_engine) > VC_ENGINE env > saved data/_vc_engine > openvoice
VC_ENGINE_FILE="$DIR/data/_vc_engine"
if [ -n "$CLI_VC_ENGINE" ]; then
  mkdir -p "$DIR/data"
  printf '%s\n' "$CLI_VC_ENGINE" > "$VC_ENGINE_FILE"
  ACTIVE_VC_ENGINE="$CLI_VC_ENGINE"
  echo "已切换并记住音色转换引擎: ${ACTIVE_VC_ENGINE}"
elif [ -n "${VC_ENGINE:-}" ]; then
  ACTIVE_VC_ENGINE="$VC_ENGINE"
elif [ -f "$VC_ENGINE_FILE" ]; then
  SAVED_VC="$(tr -d '[:space:]' < "$VC_ENGINE_FILE" | tr '[:upper:]' '[:lower:]')"
  if [ "$SAVED_VC" = "seedvc" ] || [ "$SAVED_VC" = "openvoice" ]; then
    ACTIVE_VC_ENGINE="$SAVED_VC"
  else
    ACTIVE_VC_ENGINE="openvoice"
  fi
else
  ACTIVE_VC_ENGINE="openvoice"
fi
export VC_ENGINE="$ACTIVE_VC_ENGINE"

# Prepare active voice conversion engine ("openvoice" default or "seedvc" when chosen)
if [ "$SKIP_VC" != "1" ]; then
  if [ "$ACTIVE_VC_ENGINE" = "seedvc" ] && [ -f "$DIR/setup_seed_vc.py" ]; then
    if ! "$PYTHON_BIN" "$DIR/setup_seed_vc.py" --check >/dev/null 2>&1; then
      echo "正在检查并准备 Seed-VC（「我的音色」·音质优先）..."
      "$PYTHON_BIN" "$DIR/setup_seed_vc.py" || echo "⚠️ Seed-VC 下载未完成（下次启动会继续，也可运行 ./start.sh --openvoice 切回轻量模式或加 --skip-vc 跳过），继续启动主服务..."
    fi
  elif [ "$ACTIVE_VC_ENGINE" = "openvoice" ] && [ -f "$DIR/setup_openvoice.py" ]; then
    if ! "$PYTHON_BIN" "$DIR/setup_openvoice.py" --check >/dev/null 2>&1; then
      echo "正在检查并准备 OpenVoice V2（「我的音色」·速度优先，约 125 MB）..."
      "$PYTHON_BIN" "$DIR/setup_openvoice.py" || echo "⚠️ OpenVoice V2 下载未完成（下次启动会继续，也可加 --skip-vc 跳过），继续启动主服务..."
    fi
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
echo "  音色引擎: ${ACTIVE_VC_ENGINE}（可用 --openvoice / --seedvc 切换并记住）"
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

exec env HOST="$HOST" PORT="$PORT" VC_ENGINE="$ACTIVE_VC_ENGINE" "$PYTHON_BIN" "$DIR/server.py"
