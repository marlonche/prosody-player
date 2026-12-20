"""Bootstrap Seed-VC repository, lightweight Python dependencies, and model weights.

Designed to be called by `start.sh` / `start.bat` (auto-run on GPU/MPS machines,
or with `--with-seedvc` on CPU machines). Supports `HF_ENDPOINT` for mirrors
(e.g. `HF_ENDPOINT=https://hf-mirror.com ./start.sh`).
"""

from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SEED_VC_DIR = BASE_DIR / "models" / "seed-vc"
SEED_VC_REPO = "https://github.com/Plachtaa/seed-vc.git"
CACHE_DIR = SEED_VC_DIR / "checkpoints"
HF_HUB_CACHE = CACHE_DIR / "hf_cache"

DIT_REPO = "Plachta/Seed-VC"
DIT_CKPT = "DiT_seed_v2_uvit_whisper_base_f0_44k_bigvgan_pruned_ft_ema_v2.pth"
DIT_CFG = "config_dit_mel_seed_uvit_whisper_base_f0_44k.yml"
RMVPE_REPO = "lj1995/VoiceConversionWebUI"
RMVPE_FILE = "rmvpe.pt"
CAMPPLUS_REPO = "funasr/campplus"
CAMPPLUS_FILE = "campplus_cn_common.bin"


def _ensure_repo() -> None:
    if (SEED_VC_DIR / "inference.py").exists():
        return
    print("[Seed-VC] 正在克隆 Plachtaa/seed-vc 到 models/seed-vc ...")
    SEED_VC_DIR.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call(["git", "clone", "--depth", "1", SEED_VC_REPO, str(SEED_VC_DIR)])


def _ensure_python_deps() -> None:
    missing = [p for p in ("munch", "soundfile", "librosa") if importlib.util.find_spec(p) is None]
    need_torchaudio = importlib.util.find_spec("torchaudio") is None
    if need_torchaudio:
        print("[Seed-VC] 正在安装 torchaudio（--no-deps，避免改动现有 torch）...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--no-deps", "torchaudio"])
    if missing:
        print(f"[Seed-VC] 正在安装依赖: {', '.join(missing)} ...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", *missing])


def _is_hf_file_cached(repo_id: str, filename: str, cache_dir: Path) -> bool:
    from huggingface_hub import hf_hub_download

    try:
        hf_hub_download(
            repo_id=repo_id,
            filename=filename,
            cache_dir=str(cache_dir),
            local_files_only=True,
        )
        return True
    except Exception:
        return False


def _download_hf_file(repo_id: str, filename: str, cache_dir: Path) -> Path:
    from huggingface_hub import hf_hub_download

    if _is_hf_file_cached(repo_id, filename, cache_dir):
        path = hf_hub_download(
            repo_id=repo_id,
            filename=filename,
            cache_dir=str(cache_dir),
            local_files_only=True,
        )
        return Path(path)
    print(f"[Seed-VC] 正在下载 {repo_id} / {filename} ...")
    path = hf_hub_download(
        repo_id=repo_id,
        filename=filename,
        cache_dir=str(cache_dir),
    )
    return Path(path)


def _download_hf_repo_snapshot(repo_id: str, cache_dir: Path, allow_patterns=None) -> None:
    from huggingface_hub import snapshot_download

    try:
        snapshot_download(
            repo_id=repo_id,
            cache_dir=str(cache_dir),
            allow_patterns=allow_patterns,
            local_files_only=True,
        )
        return
    except Exception:
        pass
    print(f"[Seed-VC] 正在下载 {repo_id} ...")
    snapshot_download(
        repo_id=repo_id,
        cache_dir=str(cache_dir),
        allow_patterns=allow_patterns,
    )


def _ensure_models() -> None:
    import yaml

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    HF_HUB_CACHE.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("HF_HUB_CACHE", str(HF_HUB_CACHE))

    cfg_path = _download_hf_file(DIT_REPO, DIT_CFG, CACHE_DIR)
    _download_hf_file(DIT_REPO, DIT_CKPT, CACHE_DIR)
    _download_hf_file(RMVPE_REPO, RMVPE_FILE, CACHE_DIR)
    _download_hf_file(CAMPPLUS_REPO, CAMPPLUS_FILE, CACHE_DIR)

    cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
    vocoder_name = (cfg.get("model_params") or {}).get("vocoder", {}).get("name")
    tokenizer_name = (cfg.get("model_params") or {}).get("speech_tokenizer", {}).get("name")

    if vocoder_name:
        _download_hf_repo_snapshot(
            vocoder_name,
            HF_HUB_CACHE,
            allow_patterns=["config.json", "bigvgan_generator.pt", "*.json", "*.pt", "*.safetensors"],
        )
    if tokenizer_name:
        _download_hf_repo_snapshot(
            tokenizer_name,
            HF_HUB_CACHE,
            allow_patterns=[
                "config.json",
                "preprocessor_config.json",
                "model.safetensors",
                "pytorch_model.bin",
            ],
        )


def is_fully_ready() -> bool:
    """Fast local check (no network)."""
    if not (SEED_VC_DIR / "inference.py").exists():
        return False
    for p in ("torchaudio", "munch", "soundfile", "librosa"):
        if importlib.util.find_spec(p) is None:
            return False
    try:
        import yaml

        if not _is_hf_file_cached(DIT_REPO, DIT_CFG, CACHE_DIR):
            return False
        if not _is_hf_file_cached(DIT_REPO, DIT_CKPT, CACHE_DIR):
            return False
        if not _is_hf_file_cached(RMVPE_REPO, RMVPE_FILE, CACHE_DIR):
            return False
        if not _is_hf_file_cached(CAMPPLUS_REPO, CAMPPLUS_FILE, CACHE_DIR):
            return False

        from huggingface_hub import hf_hub_download, snapshot_download

        cfg_path = Path(
            hf_hub_download(
                repo_id=DIT_REPO,
                filename=DIT_CFG,
                cache_dir=str(CACHE_DIR),
                local_files_only=True,
            )
        )
        cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
        vocoder_name = (cfg.get("model_params") or {}).get("vocoder", {}).get("name")
        tokenizer_name = (cfg.get("model_params") or {}).get("speech_tokenizer", {}).get("name")
        if vocoder_name:
            snapshot_download(repo_id=vocoder_name, cache_dir=str(HF_HUB_CACHE), local_files_only=True)
        if tokenizer_name:
            snapshot_download(repo_id=tokenizer_name, cache_dir=str(HF_HUB_CACHE), local_files_only=True)
        return True
    except Exception:
        return False


def main() -> int:
    if "--check" in sys.argv:
        return 0 if is_fully_ready() else 1

    if is_fully_ready():
        return 0

    _ensure_repo()
    _ensure_python_deps()
    _ensure_models()
    print("[Seed-VC] 全部模型与依赖已就绪！")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
