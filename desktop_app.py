#!/usr/bin/env python3
"""
Prosody Stage — Cross-Platform Desktop App Launcher (macOS / Windows / Ubuntu)

Click icon -> opens standalone frameless app window (no address bar / tabs / terminal)
Close window (red X / Cmd+Q / Alt+F4) -> cleanly stops server.py and exits completely.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
LOCK_FILE = DATA_DIR / "_desktop_app.json"
LOG_FILE = DATA_DIR / "_desktop_app.log"
PROFILE_DIR = DATA_DIR / "_app_profile"
VC_ENGINE_FILE = DATA_DIR / "_vc_engine"

CORE_IMPORTS = (
    "import aiohttp, requests, bs4, numpy, scipy, torch, transformers, "
    "parselmouth, pyphen, imageio_ffmpeg, yt_dlp, edge_tts"
)


def _is_windows() -> bool:
    return platform.system() == "Windows"


def _is_macos() -> bool:
    return platform.system() == "Darwin"


def _no_window_kwargs() -> dict:
    if _is_windows():
        return {"creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)}
    return {}


def _check_python_deps(py_bin: str) -> bool:
    try:
        r = subprocess.run(
            [py_bin, "-c", CORE_IMPORTS],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=12,
            **_no_window_kwargs(),
        )
        return r.returncode == 0
    except Exception:
        return False


def find_ready_python() -> str | None:
    """Find a Python interpreter with Prosody Stage dependencies installed."""
    candidates: list[str] = []
    if _is_windows():
        candidates.append(str(ROOT / ".venv" / "Scripts" / "python.exe"))
        if sys.executable:
            candidates.append(sys.executable)
    else:
        candidates.append(str(ROOT / ".venv" / "bin" / "python"))
        home = Path.home()
        for p in (
            sys.executable,
            str(home / "miniconda3" / "bin" / "python3"),
            str(home / "anaconda3" / "bin" / "python3"),
            "/opt/homebrew/bin/python3",
            "/usr/local/bin/python3",
            shutil.which("python3") or "",
        ):
            if p:
                candidates.append(p)

    seen: set[str] = set()
    for cand in candidates:
        if not cand or cand in seen:
            continue
        seen.add(cand)
        if Path(cand).is_file() and _check_python_deps(cand):
            return cand
    return None


def bootstrap_first_run() -> str | None:
    """Create .venv and install requirements on a brand-new computer."""
    venv_dir = ROOT / ".venv"
    venv_py = (
        venv_dir / "Scripts" / "python.exe"
        if _is_windows()
        else venv_dir / "bin" / "python"
    )
    if not venv_py.is_file():
        subprocess.run([sys.executable, "-m", "venv", str(venv_dir)], check=True)
    subprocess.run([str(venv_py), "-m", "pip", "install", "--upgrade", "pip"], check=False)
    subprocess.run(
        [str(venv_py), "-m", "pip", "install", "-r", str(ROOT / "requirements.txt")],
        check=True,
    )
    if _check_python_deps(str(venv_py)):
        return str(venv_py)
    return None


def _is_pid_alive(pid: int) -> bool:
    if not pid or pid <= 0:
        return False
    try:
        if _is_windows():
            r = subprocess.run(
                ["tasklist", "/FI", f"PID eq {pid}", "/NH"],
                capture_output=True,
                text=True,
                timeout=3,
                **_no_window_kwargs(),
            )
            return str(pid) in (r.stdout or "")
        os.kill(pid, 0)
        return True
    except Exception:
        return False


def _health_ok(url: str, timeout: float = 0.8) -> bool:
    try:
        with urllib.request.urlopen(f"{url}/api/health", timeout=timeout) as resp:
            return resp.status == 200
    except Exception:
        return False


def _terminate_proc(proc: subprocess.Popen | None, wait_sec: float = 3.0) -> None:
    if proc is None or proc.poll() is not None:
        return
    try:
        proc.terminate()
    except Exception:
        pass
    deadline = time.time() + wait_sec
    while time.time() < deadline:
        if proc.poll() is not None:
            return
        time.sleep(0.08)
    try:
        proc.kill()
    except Exception:
        pass


def _stop_pid(pid: int) -> None:
    if not pid or pid <= 0 or not _is_pid_alive(pid):
        return
    try:
        if _is_windows():
            subprocess.run(
                ["taskkill", "/PID", str(pid), "/F"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                **_no_window_kwargs(),
            )
        else:
            os.kill(pid, signal.SIGTERM)
            for _ in range(25):
                if not _is_pid_alive(pid):
                    break
                time.sleep(0.1)
    except Exception:
        pass


def _stop_stale_port_listener(port: int) -> None:
    """Stop an old terminal-launched server.py listening on the same port."""
    try:
        if _is_windows():
            r = subprocess.run(
                ["netstat", "-ano"],
                capture_output=True,
                text=True,
                timeout=3,
                **_no_window_kwargs(),
            )
            for line in (r.stdout or "").splitlines():
                if f":{port} " in line and "LISTENING" in line:
                    parts = line.split()
                    if parts and parts[-1].isdigit():
                        _stop_pid(int(parts[-1]))
        else:
            lsof = shutil.which("lsof")
            if lsof:
                r = subprocess.run(
                    [lsof, f"-tiTCP:{port}", "-sTCP:LISTEN"],
                    capture_output=True,
                    text=True,
                    timeout=3,
                )
                for tok in (r.stdout or "").split():
                    if tok.isdigit():
                        _stop_pid(int(tok))
    except Exception:
        pass


def find_macos_app_bundle() -> str | None:
    """Locate a Chromium .app bundle on macOS to launch via LaunchServices (`open -n -W -a`)."""
    candidates = [
        "/Applications/Google Chrome.app",
        "/Applications/Microsoft Edge.app",
        "/Applications/Brave Browser.app",
        "/Applications/Chromium.app",
        "/Applications/Vivaldi.app",
        str(Path.home() / "Applications/Google Chrome.app"),
        str(Path.home() / "Applications/Microsoft Edge.app"),
    ]
    for c in candidates:
        if Path(c).is_dir():
            return c
    return None


def _find_macos_profile_browser_pids(profile_dir: Path) -> list[int]:
    """Return main browser PID(s) launched with our isolated --user-data-dir (never touches user's normal Chrome)."""
    marker = f"--user-data-dir={profile_dir}"
    pids: list[int] = []
    try:
        r = subprocess.run(
            ["ps", "-axo", "pid=,command="],
            capture_output=True,
            text=True,
            timeout=3,
        )
        for line in (r.stdout or "").splitlines():
            if marker not in line:
                continue
            if ".app/Contents/MacOS/" not in line:
                continue
            if " Helper" in line or "--type=" in line:
                continue
            parts = line.strip().split(None, 1)
            if parts and parts[0].isdigit():
                pids.append(int(parts[0]))
    except Exception:
        pass
    return pids


def _stop_macos_profile_browser(profile_dir: Path) -> None:
    """Gracefully quit our isolated Chrome/Edge app instance when the window is closed."""
    pids = _find_macos_profile_browser_pids(profile_dir)
    for pid in pids:
        try:
            os.kill(pid, signal.SIGTERM)
        except Exception:
            pass
    deadline = time.time() + 3.0
    while pids and time.time() < deadline:
        pids = [p for p in pids if _is_pid_alive(p)]
        if not pids:
            return
        time.sleep(0.08)


def find_app_browser() -> str | None:
    """Locate a Chromium-based browser supporting --app standalone window mode."""
    if _is_macos():
        return find_macos_app_bundle()
    elif _is_windows():
        pf = os.environ.get("ProgramFiles", r"C:\Program Files")
        pf86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        local_app = os.environ.get("LocalAppData", "")
        candidates = [
            os.path.join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
            os.path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
            os.path.join(pf, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(local_app, "Google", "Chrome", "Application", "chrome.exe"),
            os.path.join(pf, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
        ]
        for c in candidates:
            if c and Path(c).is_file():
                return c
    else:
        for name in (
            "google-chrome",
            "google-chrome-stable",
            "chromium",
            "chromium-browser",
            "microsoft-edge",
            "brave-browser",
        ):
            found = shutil.which(name)
            if found:
                return found
    return None


def _focus_existing_window(browser_pid: int | None) -> None:
    if _is_macos():
        pids = _find_macos_profile_browser_pids(PROFILE_DIR)
        target_pid = pids[0] if pids else browser_pid
        if target_pid:
            try:
                script = (
                    f'tell application "System Events" to set frontmost of '
                    f'(first process whose unix id is {int(target_pid)}) to true'
                )
                subprocess.run(["osascript", "-e", script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=2)
            except Exception:
                pass


def _resolve_vc_engine(cli_vc: str | None) -> str:
    if cli_vc in ("openvoice", "seedvc"):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        VC_ENGINE_FILE.write_text(cli_vc + "\n", encoding="utf-8")
        return cli_vc
    env_vc = (os.environ.get("VC_ENGINE") or "").strip().lower()
    if env_vc in ("openvoice", "seedvc"):
        return env_vc
    if VC_ENGINE_FILE.is_file():
        saved = VC_ENGINE_FILE.read_text(encoding="utf-8").strip().lower()
        if saved in ("openvoice", "seedvc"):
            return saved
    return "openvoice"


def _show_error_dialog(msg: str) -> None:
    if _is_macos():
        safe = msg.replace("\\", "\\\\").replace('"', '\\"')
        subprocess.run(
            ["osascript", "-e", f'display dialog "{safe}" with title "Prosody Stage" buttons {{"好"}} default button 1 with icon stop'],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    elif _is_windows():
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, msg, "Prosody Stage", 0x10)
        except Exception:
            print(msg, file=sys.stderr)
    else:
        print(msg, file=sys.stderr)


def main() -> int:
    parser = argparse.ArgumentParser(description="Prosody Stage 独立桌面窗口启动器")
    parser.add_argument("--lan", action="store_true", help="监听 0.0.0.0，允许局域网内其他设备访问")
    parser.add_argument("--port", type=int, default=int((os.environ.get("PORT") or "8765").strip()), help="服务端口（默认 8765）")
    parser.add_argument("--openvoice", action="store_true", help="选用并记住 OpenVoice V2 音色引擎")
    parser.add_argument("--seedvc", action="store_true", help="选用并记住 Seed-VC 音色引擎")
    args = parser.parse_args()

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    host = "0.0.0.0" if args.lan else ((os.environ.get("HOST") or "127.0.0.1").strip() or "127.0.0.1")
    port = args.port
    base_url = f"http://127.0.0.1:{port}"
    app_url = f"{base_url}/?desktop_app=1"

    # 1. Single-instance check: if Prosody Stage desktop app is already running, focus it and exit
    if LOCK_FILE.is_file():
        try:
            info = json.loads(LOCK_FILE.read_text(encoding="utf-8"))
            old_launcher = int(info.get("launcher_pid") or 0)
            old_server = int(info.get("server_pid") or 0)
            old_browser = int(info.get("browser_pid") or 0)
            if _is_pid_alive(old_launcher) and _is_pid_alive(old_server) and _health_ok(base_url):
                _focus_existing_window(old_browser)
                return 0
        except Exception:
            pass

    # 2. Find ready Python interpreter (or bootstrap .venv on first run)
    py_bin = find_ready_python()
    if not py_bin:
        try:
            py_bin = bootstrap_first_run()
        except Exception as exc:
            _show_error_dialog(f"首次初始化 Python 依赖失败：\n{exc}\n\n也可先运行 start.sh / start.bat 查看详细日志。")
            return 1
    if not py_bin:
        _show_error_dialog("未能找到已安装依赖的 Python 环境，请先运行一次 start.sh / start.bat。")
        return 1

    browser_bin = find_app_browser()
    if not browser_bin:
        _show_error_dialog("未检测到 Chrome / Edge / Brave / Chromium 浏览器，无法创建独立应用窗口。")
        return 1

    # Stop any leftover non-app server holding this port
    if _health_ok(base_url, timeout=0.4):
        _stop_stale_port_listener(port)
        time.sleep(0.3)

    cli_vc = "seedvc" if args.seedvc else ("openvoice" if args.openvoice else None)
    vc_engine = _resolve_vc_engine(cli_vc)

    # 3. Launch server.py silently in desktop-app mode
    srv_env = os.environ.copy()
    srv_env["HOST"] = host
    srv_env["PORT"] = str(port)
    srv_env["VC_ENGINE"] = vc_engine
    srv_env["PROSODY_DESKTOP_APP"] = "1"
    srv_env["PROSODY_DESKTOP_GRACE"] = "2.5"
    srv_env["PYTHONUNBUFFERED"] = "1"

    log_fp = open(LOG_FILE, "w", encoding="utf-8")
    server_proc: subprocess.Popen | None = None
    browser_proc: subprocess.Popen | None = None

    def _cleanup(*_a):
        if _is_macos():
            _stop_macos_profile_browser(PROFILE_DIR)
        _terminate_proc(browser_proc, wait_sec=2.5)
        _terminate_proc(server_proc, wait_sec=2.5)
        try:
            if LOCK_FILE.is_file():
                LOCK_FILE.unlink()
        except Exception:
            pass
        try:
            log_fp.close()
        except Exception:
            pass

    for sig_name in ("SIGINT", "SIGTERM"):
        sig = getattr(signal, sig_name, None)
        if sig is not None:
            try:
                signal.signal(sig, lambda *_: (_cleanup(), sys.exit(0)))
            except Exception:
                pass

    try:
        server_proc = subprocess.Popen(
            [py_bin, str(ROOT / "server.py")],
            cwd=str(ROOT),
            env=srv_env,
            stdout=log_fp,
            stderr=subprocess.STDOUT,
            **_no_window_kwargs(),
        )

        # Wait until /api/health responds
        ready = False
        for _ in range(150):
            if server_proc.poll() is not None:
                break
            if _health_ok(base_url, timeout=0.5):
                ready = True
                break
            time.sleep(0.15)

        if not ready:
            _cleanup()
            _show_error_dialog(f"Prosody Stage 后台服务启动失败，请查看日志：\n{LOG_FILE}")
            return 1

        # 4. Launch standalone Chromium app window with isolated persistent profile
        PROFILE_DIR.mkdir(parents=True, exist_ok=True)
        chrome_args = [
            f"--app={app_url}",
            f"--user-data-dir={PROFILE_DIR}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--disable-component-update",
            "--disable-features=Translate,TranslateUI",
            "--window-size=1440,920",
        ]
        if _is_macos():
            # Launch via macOS LaunchServices (`open -n -W -a`) so Chrome runs under Google's own
            # app identity rather than inheriting Prosody Stage's TCC responsible process.
            browser_cmd = ["/usr/bin/open", "-n", "-W", "-a", browser_bin, "--args", *chrome_args]
        else:
            browser_cmd = [browser_bin, *chrome_args]
            if not _is_windows():
                browser_cmd.append("--class=ProsodyStage")

        browser_proc = subprocess.Popen(
            browser_cmd,
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        LOCK_FILE.write_text(
            json.dumps(
                {
                    "launcher_pid": os.getpid(),
                    "server_pid": server_proc.pid,
                    "browser_pid": browser_proc.pid,
                    "port": port,
                    "started_at": time.time(),
                },
                indent=2,
            ),
            encoding="utf-8",
        )

        # 5. Monitor both processes:
        #    - Red X window close -> WebSocket disconnects -> server_proc exits after 2.5s -> terminate browser_proc
        #    - Cmd+Q / Alt+F4     -> browser_proc exits immediately -> terminate server_proc
        while True:
            if server_proc.poll() is not None:
                break
            if browser_proc.poll() is not None:
                break
            time.sleep(0.25)

    finally:
        _cleanup()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
