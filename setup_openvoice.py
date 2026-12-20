"""Bootstrap OpenVoice V2 (Tone Color Converter) repository, deps, and weights.

Default lightweight voice conversion backend (speed-first, ~125 MB total).
Designed to be called by `start.sh` / `start.bat` by default.
Pass `--with-seedvc` to `start.sh` / `start.bat` to use Seed-VC (quality-first) instead.
"""

from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

BASE_DIR = Path(__file__).resolve().parent
OPENVOICE_DIR = BASE_DIR / "models" / "openvoice"
OPENVOICE_REPO = "https://github.com/myshell-ai/OpenVoice.git"
CONVERTER_DIR = OPENVOICE_DIR / "checkpoints_v2" / "converter"

HF_REPO = "myshell-ai/OpenVoiceV2"
CONFIG_FILE = "converter/config.json"
CKPT_FILE = "converter/checkpoint.pth"
CONNS = int(os.environ.get("OPENVOICE_CONNS") or "8")


def _ensure_repo() -> None:
    if (OPENVOICE_DIR / "openvoice" / "models.py").exists():
        return
    print("[OpenVoice V2] 正在克隆 myshell-ai/OpenVoice 到 models/openvoice ...")
    OPENVOICE_DIR.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call(["git", "clone", "--depth", "1", OPENVOICE_REPO, str(OPENVOICE_DIR)])


def _ensure_python_deps() -> None:
    need_torchaudio = importlib.util.find_spec("torchaudio") is None
    missing = [p for p in ("soundfile", "librosa") if importlib.util.find_spec(p) is None]
    if need_torchaudio:
        print("[OpenVoice V2] 正在安装 torchaudio（--no-deps）...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--no-deps", "torchaudio"])
    if missing:
        print(f"[OpenVoice V2] 正在安装依赖: {', '.join(missing)} ...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", *missing])


def _download_file(repo_filename: str, dest_path: Path) -> None:
    from huggingface_hub import get_hf_file_metadata, hf_hub_download, hf_hub_url

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    if dest_path.exists() and dest_path.stat().st_size > 100:
        return

    try:
        url = hf_hub_url(repo_id=HF_REPO, filename=repo_filename)
        meta = get_hf_file_metadata(url)
        if meta.size and meta.size >= 5 * 1024 * 1024 and meta.location:
            # Reuse parallel HTTP Range downloader from setup_seed_vc.py
            from setup_seed_vc import _download_ranges_parallel

            size_mb = meta.size / (1024 * 1024)
            print(f"[OpenVoice V2] 多线程 ({CONNS} 并发) 下载 {repo_filename} ({size_mb:.1f} MB) ...")
            tmp_path = dest_path.with_suffix(dest_path.suffix + ".tmp")
            if _download_ranges_parallel(meta.location, tmp_path, meta.size, num_conns=CONNS):
                tmp_path.replace(dest_path)
                return
    except Exception:
        pass

    print(f"[OpenVoice V2] 正在下载 {repo_filename} ...")
    cached = Path(hf_hub_download(repo_id=HF_REPO, filename=repo_filename))
    tmp_path = dest_path.with_suffix(dest_path.suffix + ".tmp")
    tmp_path.write_bytes(cached.read_bytes())
    tmp_path.replace(dest_path)


def is_fully_ready() -> bool:
    if not (OPENVOICE_DIR / "openvoice" / "models.py").exists():
        return False
    for p in ("torchaudio", "soundfile", "librosa"):
        if importlib.util.find_spec(p) is None:
            return False
    cfg = CONVERTER_DIR / "config.json"
    ckpt = CONVERTER_DIR / "checkpoint.pth"
    return cfg.exists() and cfg.stat().st_size > 100 and ckpt.exists() and ckpt.stat().st_size > 10_000_000


def main() -> int:
    if "--check" in sys.argv:
        return 0 if is_fully_ready() else 1

    if is_fully_ready():
        return 0

    _ensure_repo()
    _ensure_python_deps()
    _download_file(CONFIG_FILE, CONVERTER_DIR / "config.json")
    _download_file(CKPT_FILE, CONVERTER_DIR / "checkpoint.pth")
    print("[OpenVoice V2] 模型与依赖已就绪！")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
