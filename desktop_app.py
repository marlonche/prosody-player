#!/usr/bin/env python3
"""
Prosody Stage — Cross-Platform Desktop App Launcher (macOS / Windows / Ubuntu)

Priority:
  1. Native desktop window via pywebview (macOS WKWebView / Windows Edge WebView2 / Linux WebKitGTK)
     -> Native Dock / Taskbar Prosody Stage icon, zero browser chrome/popups, instant exit on close.
  2. Automatic fallback to standalone Chrome / Edge --app window if pywebview is unavailable.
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
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
LOCK_FILE = DATA_DIR / "_desktop_app.json"
LOG_FILE = DATA_DIR / "_desktop_app.log"
WINDOW_STATE_FILE = DATA_DIR / "_desktop_window.json"
WEBVIEW_STORAGE_DIR = DATA_DIR / "_webview_storage"
PROFILE_DIR = DATA_DIR / "_app_profile"
VC_ENGINE_FILE = DATA_DIR / "_vc_engine"
ICON_PNG = ROOT / "static" / "app-icon.png"
ICON_ICO = ROOT / "static" / "app-icon.ico"

CORE_MODULES = (
    "aiohttp", "requests", "bs4", "numpy", "scipy", "torch", "transformers",
    "parselmouth", "pyphen", "imageio_ffmpeg", "yt_dlp", "edge_tts",
)
CORE_SPEC_CHECK = (
    "import importlib.util, sys; "
    f"mods = {CORE_MODULES!r}; "
    "sys.exit(0 if all(importlib.util.find_spec(m) is not None for m in mods) else 1)"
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
        # Fast spec check in current interpreter without spawning a subprocess
        if Path(py_bin).resolve() == Path(sys.executable).resolve():
            import importlib.util
            return all(importlib.util.find_spec(m) is not None for m in CORE_MODULES)
        r = subprocess.run(
            [py_bin, "-c", CORE_SPEC_CHECK],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=8,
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
    subprocess.run([str(venv_py), "-m", "pip", "install", "pywebview>=5.0"], check=False)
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


def _focus_existing_window(target_pid: int | None, mode: str = "native") -> None:
    if _is_macos():
        pid = target_pid
        if mode == "chrome":
            pids = _find_macos_profile_browser_pids(PROFILE_DIR)
            if pids:
                pid = pids[0]
        if pid:
            try:
                script = (
                    f'tell application "System Events" to set frontmost of '
                    f'(first process whose unix id is {int(pid)}) to true'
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


def _load_window_geometry() -> dict:
    defaults = {"width": 1440, "height": 920, "x": None, "y": None}
    if not WINDOW_STATE_FILE.is_file():
        return defaults
    try:
        d = json.loads(WINDOW_STATE_FILE.read_text(encoding="utf-8"))
        w = int(d.get("width") or 1440)
        h = int(d.get("height") or 920)
        x = d.get("x")
        y = d.get("y")
        return {
            "width": max(900, min(3840, w)),
            "height": max(600, min(2160, h)),
            "x": int(x) if isinstance(x, (int, float)) else None,
            "y": int(y) if isinstance(y, (int, float)) else None,
        }
    except Exception:
        return defaults


def _save_window_geometry(win) -> None:
    try:
        w = int(getattr(win, "width", 0) or 0)
        h = int(getattr(win, "height", 0) or 0)
        x = getattr(win, "x", None)
        y = getattr(win, "y", None)
        if w >= 600 and h >= 400:
            WINDOW_STATE_FILE.write_text(
                json.dumps({"width": w, "height": h, "x": x, "y": y}, indent=2),
                encoding="utf-8",
            )
    except Exception:
        pass


def _configure_macos_native_webview(webview_mod) -> None:
    """Configure macOS app name, microphone capture grant, and inline media playback for WKWebView."""
    if not _is_macos():
        return
    try:
        from Foundation import NSBundle

        info = NSBundle.mainBundle().infoDictionary()
        if info is not None:
            info["CFBundleName"] = "Prosody Stage"
            info["CFBundleDisplayName"] = "Prosody Stage"
    except Exception:
        pass

    try:
        from webview.platforms import cocoa

        # Allow local microphone access (getUserMedia) inside WKWebView for Speaking Practice
        delegate_cls = cocoa.BrowserView.BrowserDelegate
        if not hasattr(
            delegate_cls,
            "webView_requestMediaCapturePermissionForOrigin_initiatedByFrame_type_decisionHandler_",
        ):
            def _grant_media_capture(self, webview_obj, origin, frame, media_type, decision_handler):
                try:
                    host = str(origin.host() or "")
                    if host in ("127.0.0.1", "localhost", "::1"):
                        decision_handler(1)  # WKPermissionDecisionGrant
                    else:
                        decision_handler(0)  # WKPermissionDecisionPrompt
                except Exception:
                    decision_handler(1)

            setattr(
                delegate_cls,
                "webView_requestMediaCapturePermissionForOrigin_initiatedByFrame_type_decisionHandler_",
                _grant_media_capture,
            )
    except Exception:
        pass


def _patch_macos_window_after_shown() -> None:
    """Enable unrestricted audio/video playback (no autoplay block) and reinforce Dock icon on macOS."""
    if not _is_macos():
        return
    try:
        import AppKit
        from webview.platforms import cocoa

        if ICON_PNG.is_file():
            img = AppKit.NSImage.alloc().initByReferencingFile_(str(ICON_PNG))
            if img is not None:
                cocoa.BrowserView.app.setApplicationIconImage_(img)
        for inst in list(cocoa.BrowserView.instances.values()):
            wk = getattr(inst, "webview", None)
            if wk is not None:
                cfg = wk.configuration()
                if cfg is not None and hasattr(cfg, "setMediaTypesRequiringUserActionForPlayback_"):
                    cfg.setMediaTypesRequiringUserActionForPlayback_(0)  # WKAudiovisualMediaTypeNone
    except Exception:
        pass


def _try_run_native_webview(
    base_url: str,
    server_pid: int,
    port: int,
    log_fp,
) -> bool:
    """Attempt to run Prosody Stage inside a native pywebview window. Returns False to fall back to Chrome."""
    try:
        import webview  # type: ignore
    except Exception as exc:
        log_fp.write(f"[desktop_app] pywebview unavailable ({exc}); will fall back to Chrome/Edge --app.\n")
        log_fp.flush()
        return False

    try:
        webview.settings["ALLOW_DOWNLOADS"] = True
        webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True
        webview.settings["SHOW_DEFAULT_MENUS"] = True

        _configure_macos_native_webview(webview)

        window_holder: dict = {"win": None, "pre_fs_frame": None, "pre_fs_geom": None, "entered_native_fs": False}

        class DesktopApi:
            def set_fullscreen(self, on: bool) -> dict:
                win = window_holder.get("win")
                if win is None:
                    return {"ok": False, "fullscreen": False}
                want = bool(on)
                if _is_macos():
                    try:
                        from PyObjCTools import AppHelper
                        from webview.platforms import cocoa

                        inst = next(iter(cocoa.BrowserView.instances.values()), None)
                        ns_win = getattr(inst, "window", None) if inst is not None else None
                        if ns_win is not None:
                            ns_fs_mask = 1 << 14  # NSWindowStyleMaskFullScreen

                            def _apply_mac_fs():
                                try:
                                    actual_fs = bool(int(ns_win.styleMask()) & ns_fs_mask)
                                    if want and not actual_fs:
                                        f = ns_win.frame()
                                        window_holder["pre_fs_frame"] = (
                                            float(f.origin.x),
                                            float(f.origin.y),
                                            float(f.size.width),
                                            float(f.size.height),
                                        )
                                        window_holder["entered_native_fs"] = True
                                        beh = int(ns_win.collectionBehavior()) | (1 << 7)  # NSWindowCollectionBehaviorFullScreenPrimary
                                        ns_win.setCollectionBehavior_(beh)
                                        ns_win.toggleFullScreen_(None)
                                        inst.is_fullscreen = True
                                    elif not want and actual_fs:
                                        window_holder["entered_native_fs"] = False
                                        ns_win.toggleFullScreen_(None)
                                        inst.is_fullscreen = False
                                except Exception:
                                    pass

                            AppHelper.callAfter(_apply_mac_fs)
                            return {"ok": True, "fullscreen": want}
                    except Exception:
                        pass

                # Non-macOS native pywebview fallback
                try:
                    cur = bool(window_holder.get("entered_native_fs"))
                    if want and not cur:
                        window_holder["pre_fs_geom"] = {
                            "width": int(getattr(win, "width", 1440) or 1440),
                            "height": int(getattr(win, "height", 920) or 920),
                            "x": getattr(win, "x", None),
                            "y": getattr(win, "y", None),
                        }
                        window_holder["entered_native_fs"] = True
                        win.toggle_fullscreen()
                    elif not want and cur:
                        window_holder["entered_native_fs"] = False
                        win.toggle_fullscreen()
                        g = window_holder.get("pre_fs_geom")
                        if g:
                            try:
                                win.resize(g["width"], g["height"])
                                if g["x"] is not None and g["y"] is not None:
                                    win.move(g["x"], g["y"])
                            except Exception:
                                pass
                    return {"ok": True, "fullscreen": want}
                except Exception:
                    return {"ok": False, "fullscreen": False}

            def save_text_file(self, filename: str, content: str) -> dict:
                win = window_holder.get("win")
                if win is None:
                    return {"saved": False, "error": "窗口未就绪"}
                safe_name = os.path.basename((filename or "notes.md").strip()) or "notes.md"
                save_type = getattr(getattr(webview, "FileDialog", None), "SAVE", getattr(webview, "SAVE_DIALOG", 30))
                res = win.create_file_dialog(save_type, save_filename=safe_name)
                target = res[0] if isinstance(res, (list, tuple)) and res else (res if isinstance(res, str) else "")
                if not target:
                    return {"saved": False, "cancelled": True}
                Path(target).write_text(str(content or ""), encoding="utf-8")
                return {"saved": True, "path": str(target)}

            def save_url_file(self, url_path: str, suggested_name: str = "") -> dict:
                win = window_holder.get("win")
                if win is None:
                    return {"saved": False, "error": "窗口未就绪"}
                full_url = url_path if url_path.startswith("http") else f"{base_url}{url_path}"
                with urllib.request.urlopen(full_url, timeout=60) as resp:
                    fname = (suggested_name or "").strip()
                    if not fname:
                        cd = resp.headers.get("Content-Disposition") or ""
                        if "filename*=" in cd:
                            raw = cd.split("filename*=", 1)[1].split(";", 1)[0].strip()
                            if "''" in raw:
                                fname = urllib.parse.unquote(raw.split("''", 1)[1])
                        elif "filename=" in cd:
                            fname = cd.split("filename=", 1)[1].split(";", 1)[0].strip().strip('"')
                    fname = os.path.basename(fname) or "download"
                    data = resp.read()

                save_type = getattr(getattr(webview, "FileDialog", None), "SAVE", getattr(webview, "SAVE_DIALOG", 30))
                res = win.create_file_dialog(save_type, save_filename=fname)
                target = res[0] if isinstance(res, (list, tuple)) and res else (res if isinstance(res, str) else "")
                if not target:
                    return {"saved": False, "cancelled": True}
                Path(target).write_bytes(data)
                return {"saved": True, "path": str(target)}

        geom = _load_window_geometry()
        api = DesktopApi()
        win = webview.create_window(
            "Prosody Stage",
            url=base_url,
            js_api=api,
            width=geom["width"],
            height=geom["height"],
            x=geom["x"],
            y=geom["y"],
            min_size=(900, 600),
            resizable=True,
            background_color="#1d2428",
            text_select=True,
            zoomable=True,
        )
        if win is None:
            return False
        window_holder["win"] = win

        def _on_shown():
            _patch_macos_window_after_shown()
            if _is_macos():
                try:
                    import Foundation
                    from webview.platforms import cocoa

                    inst = next(iter(cocoa.BrowserView.instances.values()), None)
                    ns_win = getattr(inst, "window", None) if inst is not None else None
                    if ns_win is not None:
                        class _FsExitObserver(Foundation.NSObject):
                            def onDidExitFullScreen_(self, _note):
                                try:
                                    inst.is_fullscreen = False
                                    window_holder["entered_native_fs"] = False
                                    pf = window_holder.get("pre_fs_frame")
                                    if pf is not None:
                                        window_holder["pre_fs_frame"] = None
                                        try:
                                            rx, ry, rw, rh = pf
                                            cf = ns_win.frame()
                                            if (
                                                abs(float(cf.size.width) - rw) > 2.0
                                                or abs(float(cf.size.height) - rh) > 2.0
                                                or abs(float(cf.origin.x) - rx) > 2.0
                                                or abs(float(cf.origin.y) - ry) > 2.0
                                            ):
                                                ns_win.setFrame_display_(Foundation.NSMakeRect(rx, ry, rw, rh), True)
                                        except Exception:
                                            pass
                                    wk = getattr(inst, "webview", None)
                                    if wk is not None:
                                        # Non-blocking native WKWebView eval on main thread (avoids pywebview evaluate_js deadlock!)
                                        wk.evaluateJavaScript_completionHandler_(
                                            "window.__onNativeFullscreenExit && window.__onNativeFullscreenExit();",
                                            None,
                                        )
                                except Exception:
                                    pass

                        obs = _FsExitObserver.alloc().init()
                        nc = Foundation.NSNotificationCenter.defaultCenter()
                        nc.addObserver_selector_name_object_(
                            obs,
                            "onDidExitFullScreen:",
                            "NSWindowDidExitFullScreenNotification",
                            ns_win,
                        )
                        window_holder["fs_observer"] = obs
                except Exception:
                    pass

        def _on_closing():
            obs = window_holder.get("fs_observer")
            if obs is not None and _is_macos():
                try:
                    import Foundation
                    Foundation.NSNotificationCenter.defaultCenter().removeObserver_(obs)
                except Exception:
                    pass
                window_holder["fs_observer"] = None
            if window_holder.get("entered_native_fs"):
                pf = window_holder.get("pre_fs_frame")
                pg = window_holder.get("pre_fs_geom")
                if pf is not None:
                    try:
                        rx, ry, rw, rh = pf
                        WINDOW_STATE_FILE.write_text(
                            json.dumps(
                                {
                                    "width": int(rw),
                                    "height": int(rh),
                                    "x": int(rx),
                                    "y": int(ry),
                                },
                                indent=2,
                            ),
                            encoding="utf-8",
                        )
                        return
                    except Exception:
                        pass
                if pg is not None:
                    try:
                        WINDOW_STATE_FILE.write_text(json.dumps(pg, indent=2), encoding="utf-8")
                        return
                    except Exception:
                        pass
            _save_window_geometry(win)

        win.events.shown += _on_shown
        win.events.closing += _on_closing

        LOCK_FILE.write_text(
            json.dumps(
                {
                    "mode": "native",
                    "launcher_pid": os.getpid(),
                    "server_pid": server_pid,
                    "browser_pid": os.getpid(),
                    "port": port,
                    "started_at": time.time(),
                },
                indent=2,
            ),
            encoding="utf-8",
        )

        WEBVIEW_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        icon_path = str(ICON_ICO if (_is_windows() and ICON_ICO.is_file()) else ICON_PNG)
        start_kwargs: dict = {
            "private_mode": False,
            "storage_path": str(WEBVIEW_STORAGE_DIR),
        }
        if Path(icon_path).is_file():
            start_kwargs["icon"] = icon_path

        webview.start(**start_kwargs)
        return True
    except Exception as exc:
        log_fp.write(f"[desktop_app] Native pywebview failed ({exc}); falling back to Chrome/Edge --app.\n")
        log_fp.flush()
        return False


def _run_chrome_fallback(
    app_url: str,
    server_proc: subprocess.Popen,
    port: int,
    browser_bin: str,
) -> subprocess.Popen | None:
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
                "mode": "chrome",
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

    while True:
        if server_proc.poll() is not None:
            break
        if browser_proc.poll() is not None:
            break
        time.sleep(0.25)

    return browser_proc


def _can_use_pywebview() -> bool:
    try:
        import webview  # noqa: F401
        return True
    except Exception:
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Prosody Stage 独立桌面窗口启动器（优先原生窗口，失败自动回退 Chrome/Edge）")
    parser.add_argument("--lan", action="store_true", help="监听 0.0.0.0，允许局域网内其他设备访问")
    parser.add_argument("--port", type=int, default=int((os.environ.get("PORT") or "8765").strip()), help="服务端口（默认 8765）")
    parser.add_argument("--chrome", action="store_true", help="强制使用 Chrome/Edge 独立窗口模式")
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
            old_mode = str(info.get("mode") or "native")
            if _is_pid_alive(old_launcher) and _is_pid_alive(old_server) and _health_ok(base_url):
                _focus_existing_window(old_browser or old_launcher, mode=old_mode)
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

    # If launched from system Python without pywebview while the ready Python has it, re-exec into ready Python
    if not args.chrome and not _can_use_pywebview() and not _is_windows():
        try:
            if Path(py_bin).resolve() != Path(sys.executable).resolve():
                os.execv(py_bin, [py_bin, str(Path(__file__).resolve()), *sys.argv[1:]])
        except Exception:
            pass

    prefer_native = (not args.chrome) and _can_use_pywebview()
    browser_bin = None if prefer_native else find_app_browser()
    if not prefer_native and not browser_bin:
        _show_error_dialog("未检测到 pywebview 或 Chrome / Edge / Brave / Chromium，无法创建独立应用窗口。")
        return 1

    # Stop any leftover non-app server holding this port
    if _health_ok(base_url, timeout=0.4):
        _stop_stale_port_listener(port)
        time.sleep(0.3)

    cli_vc = "seedvc" if args.seedvc else ("openvoice" if args.openvoice else None)
    vc_engine = _resolve_vc_engine(cli_vc)

    # 3. Launch server:
    #    - Native pywebview mode: run aiohttp in-process on a background thread (single Python process,
    #      saves ~180MB RAM and starts in ~0.3s!).
    #    - Chrome fallback mode: run server.py as a child subprocess with PROSODY_DESKTOP_APP=1.
    os.environ["HOST"] = host
    os.environ["PORT"] = str(port)
    os.environ["VC_ENGINE"] = vc_engine
    os.environ["PROSODY_DESKTOP_APP"] = "0" if prefer_native else "1"
    os.environ["PROSODY_DESKTOP_GRACE"] = "2.5"
    os.environ["PYTHONUNBUFFERED"] = "1"

    log_fp = open(LOG_FILE, "w", encoding="utf-8")
    server_proc: subprocess.Popen | None = None
    server_thread_ctrl: dict | None = None
    browser_proc: subprocess.Popen | None = None
    used_chrome = False

    def _stop_server_thread():
        nonlocal server_thread_ctrl
        if server_thread_ctrl is not None:
            try:
                import server as _srv
                _srv.stop_background_thread(server_thread_ctrl, timeout=3.0)
            except Exception:
                pass
            server_thread_ctrl = None

    def _cleanup(*_a):
        if used_chrome and _is_macos():
            _stop_macos_profile_browser(PROFILE_DIR)
        _terminate_proc(browser_proc, wait_sec=2.5)
        _stop_server_thread()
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
        native_ok = False
        if prefer_native:
            try:
                if str(ROOT) not in sys.path:
                    sys.path.insert(0, str(ROOT))
                import server as _srv

                server_thread_ctrl = _srv.start_in_background_thread(host, port)
                server_thread_ctrl["ready"].wait(timeout=15.0)
                if server_thread_ctrl.get("error") is not None:
                    raise server_thread_ctrl["error"]
                if not _health_ok(base_url, timeout=1.5):
                    raise RuntimeError("内嵌后台服务未响应 /api/health")
                log_fp.write(f"[desktop_app] Single-process native mode ready at http://{host}:{port}\n")
                log_fp.flush()
                native_ok = _try_run_native_webview(base_url, os.getpid(), port, log_fp)
            except Exception as exc:
                log_fp.write(f"[desktop_app] In-process native startup failed ({exc}); falling back to Chrome.\n")
                log_fp.flush()
                _stop_server_thread()
                native_ok = False

        # 4. Fallback to standalone Chrome / Edge --app window if native failed or --chrome was requested
        if not native_ok:
            _stop_server_thread()
            if not browser_bin:
                browser_bin = find_app_browser()
            if not browser_bin:
                _cleanup()
                _show_error_dialog("原生窗口启动失败，且未检测到 Chrome / Edge / Brave / Chromium。")
                return 1

            srv_env = os.environ.copy()
            srv_env["PROSODY_DESKTOP_APP"] = "1"
            server_proc = subprocess.Popen(
                [py_bin, str(ROOT / "server.py")],
                cwd=str(ROOT),
                env=srv_env,
                stdout=log_fp,
                stderr=subprocess.STDOUT,
                **_no_window_kwargs(),
            )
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

            used_chrome = True
            browser_proc = _run_chrome_fallback(app_url, server_proc, port, browser_bin)

    finally:
        _cleanup()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
