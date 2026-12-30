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
    launch_path = macos_dir / "launch"
    launch_path.write_text(launch_script, encoding="utf-8")
    launch_path.chmod(launch_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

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
  <string>launch</string>
{icon_entry}  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
"""
    (contents / "Info.plist").write_text(plist, encoding="utf-8")
    # Refresh macOS LaunchServices icon cache
    subprocess.run(["touch", str(app_bundle)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return app_bundle


def install_macos(also_desktop: bool = False, lan: bool = False) -> None:
    target = Path("/Applications") / f"{APP_NAME}.app"
    try:
        _create_macos_bundle(target, lan=lan)
        print(f"✅ 已创建 macOS 应用：{target}")
    except PermissionError:
        fallback = Path.home() / "Applications" / f"{APP_NAME}.app"
        _create_macos_bundle(fallback, lan=lan)
        target = fallback
        print(f"✅ 已创建 macOS 应用：{target}")

    if also_desktop:
        desk = Path.home() / "Desktop" / f"{APP_NAME}.app"
        _create_macos_bundle(desk, lan=lan)
        print(f"✅ 同时已在桌面创建：{desk}")

    print("💡 可直接从「应用程序」/ Spotlight 启动，或拖到程序坞（Dock）。关闭窗口即自动停止后台服务。")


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


def main() -> int:
    parser = argparse.ArgumentParser(description="为 Prosody Stage 安装一键点击的桌面应用图标")
    parser.add_argument("--desktop", action="store_true", help="macOS 下同时在桌面生成一份 .app")
    parser.add_argument("--lan", action="store_true", help="让桌面应用默认监听 0.0.0.0（允许局域网设备访问）")
    args = parser.parse_args()

    sys_name = platform.system()
    if sys_name == "Darwin":
        install_macos(also_desktop=args.desktop, lan=args.lan)
    elif sys_name == "Windows":
        install_windows(lan=args.lan)
    else:
        install_linux(lan=args.lan)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
