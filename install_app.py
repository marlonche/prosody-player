#!/usr/bin/env python3
"""
One-click desktop App icon installer for Prosody Stage (macOS / Windows / Ubuntu).

- macOS:   Creates /Applications/Prosody Stage.app (and optional ~/Desktop copy with --desktop)
- Windows: Creates Prosody Stage.vbs (silent launcher) + Desktop shortcut with custom .ico icon
- Linux:   Creates ~/.local/share/applications/prosody-stage.desktop
"""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ICON_PNG = ROOT / "static" / "app-icon.png"
ICON_ICO = ROOT / "static" / "app-icon.ico"
APP_NAME = "Prosody Stage"


def _build_macos_icns(dest_icns: Path) -> bool:
    if not ICON_PNG.is_file():
        return False
    sips = shutil.which("sips")
    iconutil = shutil.which("iconutil")
    if not sips or not iconutil:
        return False

    with tempfile.TemporaryDirectory() as tmp:
        iconset = Path(tmp) / "AppIcon.iconset"
        iconset.mkdir()
        sizes = [
            (16, "icon_16x16.png"),
            (32, "icon_16x16@2x.png"),
            (32, "icon_32x32.png"),
            (64, "icon_32x32@2x.png"),
            (128, "icon_128x128.png"),
            (256, "icon_128x128@2x.png"),
            (256, "icon_256x256.png"),
            (512, "icon_256x256@2x.png"),
            (512, "icon_512x512.png"),
            (1024, "icon_512x512@2x.png"),
        ]
        for px, fname in sizes:
            subprocess.run(
                [sips, "-z", str(px), str(px), str(ICON_PNG), "--out", str(iconset / fname)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
            )
        dest_icns.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [iconutil, "-c", "icns", str(iconset), "-o", str(dest_icns)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
    return dest_icns.is_file()


def _c_escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace('"', '\\"')


def _build_macos_native_launcher(exe_path: Path, py_hint: str, lan: bool = False) -> bool:
    """Compile a tiny native Mach-O launcher so macOS attributes the app to 'Prosody Stage' (not python3.13)."""
    cc = shutil.which("clang") or shutil.which("cc")
    if not cc:
        return False

    repo_c = _c_escape(str(ROOT))
    py_hint_c = _c_escape(py_hint or "")
    home_c = _c_escape(str(Path.home()))
    script_c = _c_escape(str(ROOT / "desktop_app.py"))
    lan_flag = "1" if lan else "0"

    c_src = f"""#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static volatile pid_t g_child = -1;

static void forward_sig(int sig) {{
    if (g_child > 0) {{
        kill(g_child, sig);
    }}
}}

int main(int argc, char *argv[]) {{
    (void)argc;
    (void)argv;
    const char *cands[] = {{
        "{repo_c}/.venv/bin/python",
        "{py_hint_c}",
        "{home_c}/miniconda3/bin/python3",
        "{home_c}/anaconda3/bin/python3",
        "/opt/homebrew/bin/python3",
        "/usr/local/bin/python3",
        "/usr/bin/python3",
        NULL
    }};
    const char *py = NULL;
    for (int i = 0; cands[i] != NULL; i++) {{
        if (cands[i][0] != '\\0' && access(cands[i], X_OK) == 0) {{
            py = cands[i];
            break;
        }}
    }}
    if (!py) {{
        return 1;
    }}

    signal(SIGINT, forward_sig);
    signal(SIGTERM, forward_sig);

    pid_t pid = fork();
    if (pid < 0) {{
        return 1;
    }}
    if (pid == 0) {{
        if (chdir("{repo_c}") != 0) {{
            /* continue anyway */
        }}
        if ({lan_flag}) {{
            char *args[] = {{ (char *)py, "{script_c}", "--lan", NULL }};
            execv(py, args);
        }} else {{
            char *args[] = {{ (char *)py, "{script_c}", NULL }};
            execv(py, args);
        }}
        _exit(127);
    }}

    g_child = pid;
    int status = 0;
    while (waitpid(pid, &status, 0) < 0) {{
        /* retry on EINTR */
    }}
    return WIFEXITED(status) ? WEXITSTATUS(status) : 0;
}}
"""
    with tempfile.TemporaryDirectory() as tmp:
        src_file = Path(tmp) / "launcher.c"
        src_file.write_text(c_src, encoding="utf-8")
        r = subprocess.run(
            [cc, "-O2", "-Wall", "-o", str(exe_path), str(src_file)],
            capture_output=True,
            text=True,
        )
        return r.returncode == 0 and exe_path.is_file()


def _create_macos_bundle(app_bundle: Path, lan: bool = False) -> Path:
    contents = app_bundle / "Contents"
    macos_dir = contents / "MacOS"
    res_dir = contents / "Resources"
    if app_bundle.exists():
        shutil.rmtree(app_bundle)
    macos_dir.mkdir(parents=True, exist_ok=True)
    res_dir.mkdir(parents=True, exist_ok=True)

    has_icns = _build_macos_icns(res_dir / "AppIcon.icns")
    extra_flag = " --lan" if lan else ""
    py_hint = sys.executable or ""
    exe_name = APP_NAME
    exe_path = macos_dir / exe_name

    built_native = _build_macos_native_launcher(exe_path, py_hint=py_hint, lan=lan)
    if not built_native:
        # Fallback for Macs without Xcode Command Line Tools
        launch_script = f"""#!/usr/bin/env bash
set -euo pipefail
REPO="{ROOT}"
PY=""
for cand in "$REPO/.venv/bin/python" "{py_hint}" "$HOME/miniconda3/bin/python3" "$HOME/anaconda3/bin/python3" "/opt/homebrew/bin/python3" "/usr/local/bin/python3" "/usr/bin/python3"; do
  if [ -n "$cand" ] && [ -x "$cand" ]; then
    PY="$cand"
    break
  fi
done
if [ -z "$PY" ]; then
  osascript -e 'display dialog "未找到 Python 3，请先安装 Python 3.10+。" with title "Prosody Stage" buttons {{"好"}} default button 1 with icon stop'
  exit 1
fi
exec "$PY" "$REPO/desktop_app.py"{extra_flag}
"""
        exe_path.write_text(launch_script, encoding="utf-8")
    exe_path.chmod(exe_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

    icon_entry = "  <key>CFBundleIconFile</key>\n  <string>AppIcon</string>\n" if has_icns else ""
    plist = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>{APP_NAME}</string>
  <key>CFBundleDisplayName</key>
  <string>{APP_NAME}</string>
  <key>CFBundleIdentifier</key>
  <string>com.prosodystage.desktop</string>
  <key>CFBundleVersion</key>
  <string>1.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>{exe_name}</string>
{icon_entry}  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSMicrophoneUsageDescription</key>
  <string>Prosody Stage 需要麦克风权限用于口语跟读练习与个人音色采集。</string>
</dict>
</plist>
"""
    (contents / "Info.plist").write_text(plist, encoding="utf-8")

    # Ad-hoc sign the bundle so macOS recognizes its bundle identity ('Prosody Stage') cleanly
    codesign = shutil.which("codesign")
    if codesign and built_native:
        subprocess.run(
            [codesign, "--force", "--deep", "--sign", "-", "--identifier", "com.prosodystage.desktop", str(app_bundle)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    # Refresh macOS LaunchServices icon cache
    subprocess.run(["touch", str(app_bundle)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return app_bundle


def install_macos(also_desktop: bool = False, lan: bool = False, system_wide: bool = False) -> None:
    # Default to ~/Applications so macOS never prompts for system /Applications 'App Management' permission
    if system_wide:
        target = Path("/Applications") / f"{APP_NAME}.app"
    else:
        target = Path.home() / "Applications" / f"{APP_NAME}.app"

    try:
        _create_macos_bundle(target, lan=lan)
        print(f"✅ 已创建 macOS 应用（原生签名二进制）：{target}")
    except PermissionError:
        fallback = Path.home() / "Applications" / f"{APP_NAME}.app"
        _create_macos_bundle(fallback, lan=lan)
        target = fallback
        print(f"✅ 已创建 macOS 应用（原生签名二进制）：{target}")

    if also_desktop:
        desk = Path.home() / "Desktop" / f"{APP_NAME}.app"
        _create_macos_bundle(desk, lan=lan)
        print(f"✅ 同时已在桌面创建：{desk}")

    print("💡 可直接从 Spotlight / 访达「~/Applications」启动，或拖到程序坞（Dock）。关闭窗口即自动停止后台服务。")


def install_windows(lan: bool = False) -> None:
    extra_flag = " --lan" if lan else ""
    pyw = ROOT / ".venv" / "Scripts" / "pythonw.exe"
    if not pyw.is_file():
        pyw_sys = Path(sys.executable).with_name("pythonw.exe")
        pyw = pyw_sys if pyw_sys.is_file() else Path(sys.executable)

    vbs_path = ROOT / f"{APP_NAME}.vbs"
    vbs_code = (
        'Set WshShell = CreateObject("WScript.Shell")\n'
        f'WshShell.CurrentDirectory = "{ROOT}"\n'
        f'WshShell.Run """{pyw}"" ""{ROOT / "desktop_app.py"}""{extra_flag}", 0, False\n'
    )
    vbs_path.write_text(vbs_code, encoding="utf-8")
    print(f"✅ 已生成无黑框启动脚本：{vbs_path}")

    desktop = Path.home() / "Desktop"
    lnk_path = desktop / f"{APP_NAME}.lnk"
    ps_cmd = (
        f'$s=(New-Object -COM WScript.Shell).CreateShortcut("{lnk_path}");'
        f'$s.TargetPath="wscript.exe";'
        f'$s.Arguments=\'"{vbs_path}"\';'
        f'$s.WorkingDirectory="{ROOT}";'
        f'$s.IconLocation="{ICON_ICO},0";'
        f'$s.Description="Prosody Stage 独立桌面应用";'
        "$s.Save()"
    )
    r = subprocess.run(["powershell", "-NoProfile", "-Command", ps_cmd], capture_output=True, text=True)
    if r.returncode == 0 and lnk_path.is_file():
        print(f"✅ 已在桌面创建快捷方式：{lnk_path}")
        print("💡 双击桌面「Prosody Stage」图标即可启动独立窗口，关闭窗口自动停止后台服务。")
    else:
        print(f"⚠️ 创建桌面快捷方式失败，可直接双击 {vbs_path} 启动。{r.stderr.strip()}")


def install_linux(lan: bool = False) -> None:
    extra_flag = " --lan" if lan else ""
    py_bin = ROOT / ".venv" / "bin" / "python"
    if not py_bin.is_file():
        py_bin = Path(sys.executable)

    apps_dir = Path.home() / ".local" / "share" / "applications"
    apps_dir.mkdir(parents=True, exist_ok=True)
    desktop_file = apps_dir / "prosody-stage.desktop"
    content = f"""[Desktop Entry]
Type=Application
Name={APP_NAME}
Comment=Prosody Stage — 语调韵律可视化播放器与精读工作台
Exec="{py_bin}" "{ROOT / 'desktop_app.py'}"{extra_flag}
Path={ROOT}
Icon={ICON_PNG}
Terminal=false
Categories=Education;AudioVideo;
StartupWMClass=ProsodyStage
"""
    desktop_file.write_text(content, encoding="utf-8")
    desktop_file.chmod(desktop_file.stat().st_mode | stat.S_IXUSR)
    print(f"✅ 已创建桌面应用入口：{desktop_file}")
    print("💡 现在可在 Ubuntu 应用菜单中搜索「Prosody Stage」并固定到侧边栏。关闭窗口即自动停止服务。")


def _ensure_pywebview() -> None:
    """Best-effort install pywebview so desktop app uses native OS window (falls back to Chrome/Edge if skipped)."""
    py_cands = []
    if platform.system() == "Windows":
        py_cands.append(ROOT / ".venv" / "Scripts" / "python.exe")
    else:
        py_cands.append(ROOT / ".venv" / "bin" / "python")
    py_cands.append(Path(sys.executable))

    py_bin = next((str(p) for p in py_cands if p and p.is_file()), sys.executable)
    chk = subprocess.run([py_bin, "-c", "import webview"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if chk.returncode == 0:
        return
    print("正在安装原生窗口组件 pywebview（失败将自动回退为 Chrome/Edge 独立窗口）...")
    r = subprocess.run([py_bin, "-m", "pip", "install", "-q", "pywebview>=5.0"])
    if r.returncode == 0:
        print("✅ pywebview 已就绪（将优先使用原生桌面窗口与专属 Dock/任务栏图标）。")
    else:
        print("⚠️ pywebview 安装未成功，桌面应用将自动使用 Chrome / Edge 独立窗口模式。")


def main() -> int:
    parser = argparse.ArgumentParser(description="为 Prosody Stage 安装一键点击的桌面应用图标")
    parser.add_argument("--desktop", action="store_true", help="macOS 下同时在桌面生成一份 .app")
    parser.add_argument("--system", action="store_true", help="macOS 下安装到系统 /Applications 而非 ~/Applications")
    parser.add_argument("--lan", action="store_true", help="让桌面应用默认监听 0.0.0.0（允许局域网设备访问）")
    parser.add_argument("--no-webview", action="store_true", help="跳过 pywebview 安装，直接使用 Chrome/Edge 独立窗口")
    args = parser.parse_args()

    if not args.no_webview:
        _ensure_pywebview()

    sys_name = platform.system()
    if sys_name == "Darwin":
        install_macos(also_desktop=args.desktop, lan=args.lan, system_wide=args.system)
    elif sys_name == "Windows":
        install_windows(lan=args.lan)
    else:
        install_linux(lan=args.lan)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
