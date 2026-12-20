"""Bootstrap Seed-VC repository, lightweight Python dependencies, and model weights.

Designed to be called by `start.sh` / `start.bat` (auto-run on GPU/MPS machines,
or with `--with-seedvc` on CPU machines).
- Uses built-in 8-thread HTTP Range download for large model weights (no `axel`
  1024-char URL limit, works cross-platform on macOS/Windows/Linux), while
  populating the exact `huggingface_hub` cache layout so `inference.py` hits
  100% local cache.
- Reuses `models/seed-vc/campplus_cn_common.bin` directly when size matches.
- Disables `hf_xet` so fallback HTTP downloads never stall on "reconstructing file".
"""

from __future__ import annotations

import fnmatch
import importlib.util
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Optional

# Disable Hugging Face Xet chunked downloader (often stalls or drops to tens of kB/s
# behind proxies); use direct HTTP range download instead.
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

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

AXEL_CONNECTIONS = int(os.environ.get("SEEDVC_AXEL_CONNS") or "8")
AXEL_MIN_BYTES = 5 * 1024 * 1024  # Use axel for files >= 5 MB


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
    if importlib.util.find_spec("dac") is None:
        print("[Seed-VC] 正在安装 descript-audio-codec（--no-deps）...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--no-deps", "descript-audio-codec"])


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


def _repo_cache_folder(cache_dir: Path, repo_id: str) -> Path:
    return cache_dir / ("models--" + repo_id.replace("/", "--"))


def _place_into_hf_cache(
    cache_dir: Path,
    repo_id: str,
    filename: str,
    commit_hash: str,
    etag: str,
    blob_path: Path,
) -> Path:
    repo_dir = _repo_cache_folder(cache_dir, repo_id)
    refs_main = repo_dir / "refs" / "main"
    refs_main.parent.mkdir(parents=True, exist_ok=True)
    refs_main.write_text(commit_hash, encoding="utf-8")

    snap_file = repo_dir / "snapshots" / commit_hash / filename
    snap_file.parent.mkdir(parents=True, exist_ok=True)
    if snap_file.exists() or snap_file.is_symlink():
        snap_file.unlink()
    try:
        rel_target = os.path.relpath(blob_path, snap_file.parent)
        snap_file.symlink_to(rel_target)
    except OSError:
        shutil.copyfile(blob_path, snap_file)
    return snap_file


def _download_ranges_parallel(url: str, dest_path: Path, total_size: int, num_conns: int = 8) -> bool:
    """Download a large file using parallel HTTP Range requests (no URL-length limit)."""
    import concurrent.futures
    import threading
    import time
    import requests

    chunk_size = 4 * 1024 * 1024  # 4 MB per slice
    ranges = [(start, min(start + chunk_size - 1, total_size - 1)) for start in range(0, total_size, chunk_size)]
    state_lock = threading.Lock()
    done_bytes = 0
    t0 = time.time()
    last_print = 0.0

    # Pre-allocate destination file
    with open(dest_path, "wb") as f:
        f.truncate(total_size)

    def _fetch_range(rng: tuple[int, int]) -> None:
        nonlocal done_bytes, last_print
        start, end = rng
        expected = end - start + 1
        for attempt in range(4):
            try:
                with requests.get(
                    url,
                    headers={"Range": f"bytes={start}-{end}", "User-Agent": "Mozilla/5.0"},
                    stream=True,
                    timeout=(10, 30),
                ) as resp:
                    if resp.status_code not in (200, 206):
                        raise RuntimeError(f"HTTP {resp.status_code}")
                    if resp.status_code == 200 and start > 0:
                        raise RuntimeError("Server ignored Range header")
                    pos = start
                    local_written = 0
                    with open(dest_path, "r+b") as out_f:
                        out_f.seek(start)
                        for buf in resp.iter_content(chunk_size=128 * 1024):
                            if not buf:
                                continue
                            remaining = expected - local_written
                            if remaining <= 0:
                                break
                            if len(buf) > remaining:
                                buf = buf[:remaining]
                            out_f.write(buf)
                            n = len(buf)
                            pos += n
                            local_written += n
                            with state_lock:
                                done_bytes += n
                                now = time.time()
                                if now - last_print >= 0.4 or done_bytes >= total_size:
                                    last_print = now
                                    elapsed = max(0.01, now - t0)
                                    speed = done_bytes / elapsed / (1024 * 1024)
                                    pct = done_bytes * 100.0 / total_size
                                    mb_done = done_bytes / (1024 * 1024)
                                    mb_tot = total_size / (1024 * 1024)
                                    print(
                                        f"\r  -> {pct:5.1f}%  {mb_done:6.1f} / {mb_tot:.1f} MB  ({speed:.2f} MB/s)   ",
                                        end="",
                                        flush=True,
                                    )
                    if local_written == expected:
                        return
                    # Undo partial count before retry
                    with state_lock:
                        done_bytes -= local_written
                    raise RuntimeError(f"Short read {local_written}/{expected}")
            except Exception:
                if attempt == 3:
                    raise
                time.sleep(0.8 * (attempt + 1))

    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, num_conns)) as pool:
            futs = [pool.submit(_fetch_range, rng) for rng in ranges]
            for fut in concurrent.futures.as_completed(futs):
                fut.result()
        print("", flush=True)
        return dest_path.exists() and dest_path.stat().st_size == total_size
    except Exception as exc:
        print(f"\n[Seed-VC] 多线程下载异常：{exc}，回退到普通 HTTP 下载...", flush=True)
        try:
            dest_path.unlink(missing_ok=True)
        except Exception:
            pass
        return False


def _try_download_with_axel(
    repo_id: str,
    filename: str,
    cache_dir: Path,
    local_override: Optional[Path] = None,
) -> Optional[Path]:
    from huggingface_hub import get_hf_file_metadata, hf_hub_url

    has_local_override = local_override is not None and local_override.exists()

    url = hf_hub_url(repo_id=repo_id, filename=filename)
    meta = get_hf_file_metadata(url)
    if not meta.commit_hash or not meta.etag or not meta.size:
        return None

    etag = meta.etag.strip('"')
    repo_dir = _repo_cache_folder(cache_dir, repo_id)
    blobs_dir = repo_dir / "blobs"
    blobs_dir.mkdir(parents=True, exist_ok=True)
    blob_path = blobs_dir / etag

    # 1. Reuse already-cloned local file (e.g. campplus_cn_common.bin) when size matches
    if has_local_override and local_override.stat().st_size == meta.size:
        print(f"[Seed-VC] 直接复用本地已有文件 {local_override.name}（跳过下载）")
        if not blob_path.exists() or blob_path.stat().st_size != meta.size:
            shutil.copyfile(local_override, blob_path)
        return _place_into_hf_cache(cache_dir, repo_id, filename, meta.commit_hash, etag, blob_path)

    # 2. Only use parallel Range downloader for large files
    if meta.size < AXEL_MIN_BYTES or not meta.location:
        return None

    if blob_path.exists() and blob_path.stat().st_size == meta.size:
        return _place_into_hf_cache(cache_dir, repo_id, filename, meta.commit_hash, etag, blob_path)

    part_path = blobs_dir / f"{etag}.mrange"
    size_mb = meta.size / (1024 * 1024)
    print(f"[Seed-VC] 多线程 ({AXEL_CONNECTIONS} 并发) 下载 {repo_id} / {filename} ({size_mb:.1f} MB) ...")

    if not _download_ranges_parallel(meta.location, part_path, meta.size, num_conns=AXEL_CONNECTIONS):
        return None

    part_path.replace(blob_path)
    return _place_into_hf_cache(cache_dir, repo_id, filename, meta.commit_hash, etag, blob_path)


def _download_hf_file(
    repo_id: str,
    filename: str,
    cache_dir: Path,
    local_override: Optional[Path] = None,
) -> Path:
    from huggingface_hub import hf_hub_download

    if _is_hf_file_cached(repo_id, filename, cache_dir):
        path = hf_hub_download(
            repo_id=repo_id,
            filename=filename,
            cache_dir=str(cache_dir),
            local_files_only=True,
        )
        return Path(path)

    fast_path = _try_download_with_axel(repo_id, filename, cache_dir, local_override=local_override)
    if fast_path is not None:
        return fast_path

    print(f"[Seed-VC] 正在下载 {repo_id} / {filename} ...")
    path = hf_hub_download(
        repo_id=repo_id,
        filename=filename,
        cache_dir=str(cache_dir),
    )
    return Path(path)


def _download_hf_repo_snapshot(repo_id: str, cache_dir: Path, allow_patterns=None) -> None:
    from huggingface_hub import HfApi, snapshot_download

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

    # Download matching files individually so large weights can use axel
    try:
        files = HfApi().list_repo_files(repo_id=repo_id)
        if allow_patterns:
            files = [f for f in files if any(fnmatch.fnmatch(f, pat) for pat in allow_patterns)]
        for fname in files:
            _download_hf_file(repo_id, fname, cache_dir)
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
    _download_hf_file(
        CAMPPLUS_REPO,
        CAMPPLUS_FILE,
        CACHE_DIR,
        local_override=SEED_VC_DIR / CAMPPLUS_FILE,
    )

    cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
    vocoder_name = (cfg.get("model_params") or {}).get("vocoder", {}).get("name")
    tokenizer_name = (cfg.get("model_params") or {}).get("speech_tokenizer", {}).get("name")

    if vocoder_name:
        _download_hf_repo_snapshot(
            vocoder_name,
            HF_HUB_CACHE,
            allow_patterns=["config.json", "bigvgan_generator.pt"],
        )
    if tokenizer_name:
        _download_hf_repo_snapshot(
            tokenizer_name,
            HF_HUB_CACHE,
            allow_patterns=[
                "config.json",
                "preprocessor_config.json",
                "model.safetensors",
            ],
        )


def is_fully_ready() -> bool:
    """Fast local check (no network)."""
    if not (SEED_VC_DIR / "inference.py").exists():
        return False
    for p in ("torchaudio", "munch", "soundfile", "librosa", "dac"):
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
