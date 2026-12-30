"""Optional offline vocal separation (Demucs) for removing background music on YouTube clips.

Supports two modes:
1. Full-track separation at YouTube import time (opt-in, off by default) -> saves `vocals.m4a`.
2. On-demand local 2-3s word-clip separation on single-word click (cached in LRU memory) -> returns WAV bytes.

Gracefully degrades when `demucs` is not installed or on CPU-only machines.
"""

from __future__ import annotations

import importlib.util
import io
import platform
import shutil
import subprocess
import sys
import threading
import wave
from collections import OrderedDict
from pathlib import Path
from typing import Callable, Optional

import numpy as np

MODEL_NAME = "htdemucs"
DEMUCS_SR = 44100

_MODEL_LOCK = threading.Lock()
_MODEL_CACHE: dict = {}
_CAP_CACHE: Optional[dict] = None

_CLIP_CACHE_LOCK = threading.Lock()
_CLIP_CACHE: OrderedDict[tuple[str, int, int], bytes] = OrderedDict()
_MAX_CLIP_CACHE = 128


def _resolve_ffmpeg_exe() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("未找到 ffmpeg，无法处理音频") from exc


def is_demucs_installed() -> bool:
    return importlib.util.find_spec("demucs") is not None


def _detect_gpu_device_lightweight() -> str:
    """Detect MPS/CUDA hardware without eagerly importing ~350MB PyTorch on server startup."""
    if "torch" in sys.modules:
        try:
            import torch

            if torch.cuda.is_available():
                return "cuda"
            if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                return "mps"
            return "cpu"
        except Exception:
            return "cpu"

    if importlib.util.find_spec("torch") is None:
        return "cpu"

    sys_name = platform.system()
    if sys_name == "Darwin" and platform.machine() == "arm64":
        try:
            ver = platform.mac_ver()[0]
            major = int(ver.split(".")[0]) if ver else 0
            if major >= 13:
                return "mps"
        except Exception:
            return "mps"

    nvidia_smi = shutil.which("nvidia-smi")
    if nvidia_smi:
        try:
            r = subprocess.run(
                [nvidia_smi, "-L"],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=2,
            )
            if r.returncode == 0 and "GPU " in (r.stdout or ""):
                return "cuda"
        except Exception:
            pass
    return "cpu"


def get_vocal_capabilities() -> dict:
    """Detect whether Demucs is installed and whether GPU/MPS acceleration is available."""
    global _CAP_CACHE
    if _CAP_CACHE is not None:
        return dict(_CAP_CACHE)

    available = is_demucs_installed()
    device = _detect_gpu_device_lightweight() if available else "cpu"

    has_gpu = device in ("cuda", "mps")
    _CAP_CACHE = {
        "available": available,
        "device": device,
        "has_gpu": has_gpu,
        # Auto-enable on-demand single-word BGM removal only on GPU/MPS machines
        "recommended": bool(available and has_gpu),
    }
    return dict(_CAP_CACHE)


def _get_demucs_model():
    with _MODEL_LOCK:
        if "model" in _MODEL_CACHE:
            return _MODEL_CACHE["model"], _MODEL_CACHE["device"], _MODEL_CACHE["vocals_idx"]

        if not is_demucs_installed():
            raise RuntimeError("未安装 demucs（可选安装：pip install demucs）")

        import torch
        from demucs.pretrained import get_model

        if torch.cuda.is_available():
            device = "cuda"
        elif torch.backends.mps.is_available():
            device = "mps"
        else:
            device = "cpu"

        model = get_model(MODEL_NAME)
        model.to(device)
        model.eval()
        vocals_idx = model.sources.index("vocals")

        _MODEL_CACHE["model"] = model
        _MODEL_CACHE["device"] = device
        _MODEL_CACHE["vocals_idx"] = vocals_idx
        return model, device, vocals_idx


def _decode_stereo_segment(
    audio_path: Path,
    start_sec: Optional[float] = None,
    duration_sec: Optional[float] = None,
    sr: int = DEMUCS_SR,
) -> np.ndarray:
    """Decode audio (full or segment) to shape (2, N) float32 numpy array via ffmpeg."""
    ffmpeg = _resolve_ffmpeg_exe()
    cmd = [ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error"]
    if start_sec is not None and start_sec > 0:
        cmd += ["-ss", f"{start_sec:.3f}"]
    cmd += ["-i", str(audio_path)]
    if duration_sec is not None and duration_sec > 0:
        cmd += ["-t", f"{duration_sec:.3f}"]
    cmd += ["-ac", "2", "-ar", str(sr), "-f", "f32le", "pipe:1"]

    proc = subprocess.run(cmd, capture_output=True, check=True)
    raw = np.frombuffer(proc.stdout, dtype=np.float32)
    if raw.size < 2:
        raise RuntimeError("解码音频片段为空")
    n_frames = raw.size // 2
    stereo = raw[: n_frames * 2].reshape(n_frames, 2).T.copy()  # (2, N)
    return stereo


def _pcm_to_wav_bytes(audio_2ch_or_1ch: np.ndarray, sr: int = DEMUCS_SR) -> bytes:
    """Encode float32 audio in [-1, 1] to 16-bit PCM WAV bytes."""
    if audio_2ch_or_1ch.ndim == 2:
        # Mix stereo vocals to clean mono for crisp, compact word playback
        mono = np.mean(audio_2ch_or_1ch, axis=0)
    else:
        mono = audio_2ch_or_1ch

    mono = np.asarray(mono, dtype=np.float32)
    n = mono.size
    if n == 0:
        raise RuntimeError("人声片段为空")

    # Gentle 8ms fade-in/out to prevent edge clicks
    fade_n = min(int(sr * 0.008), n // 4)
    if fade_n > 1:
        ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fade_n, dtype=np.float32)))
        mono[:fade_n] *= ramp
        mono[-fade_n:] *= ramp[::-1]

    # Gentle peak limit (avoid clipping)
    peak = float(np.max(np.abs(mono)))
    if peak > 0.96:
        mono = mono * (0.95 / peak)

    pcm16 = np.clip(mono * 32767.0, -32768, 32767).astype("<i2")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    return buf.getvalue()


def extract_raw_word_wav(audio_path: Path, start_sec: float, end_sec: float) -> bytes:
    """Fast direct ffmpeg slice to WAV (used when a pre-separated `vocals` track already exists)."""
    start_sec = max(0.0, float(start_sec))
    dur = max(0.06, float(end_sec) - start_sec)
    stereo = _decode_stereo_segment(audio_path, start_sec=start_sec, duration_sec=dur, sr=DEMUCS_SR)
    return _pcm_to_wav_bytes(stereo, sr=DEMUCS_SR)


def extract_clean_word_wav(
    audio_path: Path,
    start_sec: float,
    end_sec: float,
    pad_context: float = 1.05,
) -> bytes:
    """Separate vocals on a tiny ~2.5s window around [start_sec, end_sec] and return clean WAV bytes."""
    start_sec = max(0.0, float(start_sec))
    end_sec = max(start_sec + 0.06, min(float(end_sec), start_sec + 4.0))

    cache_key = (str(audio_path.resolve()), int(round(start_sec * 1000)), int(round(end_sec * 1000)))
    with _CLIP_CACHE_LOCK:
        hit = _CLIP_CACHE.get(cache_key)
        if hit is not None:
            _CLIP_CACHE.move_to_end(cache_key)
            return hit

    ctx_start = max(0.0, start_sec - pad_context)
    ctx_dur = (end_sec + pad_context) - ctx_start
    stereo = _decode_stereo_segment(audio_path, start_sec=ctx_start, duration_sec=ctx_dur, sr=DEMUCS_SR)

    import torch
    from demucs.apply import apply_model

    model, device, vocals_idx = _get_demucs_model()
    wav_t = torch.from_numpy(stereo).unsqueeze(0).to(device)  # (1, 2, N)

    with _MODEL_LOCK:
        with torch.no_grad():
            sources = apply_model(
                model,
                wav_t,
                shifts=0,
                split=True,
                overlap=0.1,
                progress=False,
            )
            vocals = sources[0, vocals_idx].detach().cpu().numpy()  # (2, N)

    rel_s = int(round((start_sec - ctx_start) * DEMUCS_SR))
    rel_e = int(round((end_sec - ctx_start) * DEMUCS_SR))
    rel_s = max(0, min(rel_s, vocals.shape[1] - 1))
    rel_e = max(rel_s + int(DEMUCS_SR * 0.05), min(rel_e, vocals.shape[1]))
    word_vocals = vocals[:, rel_s:rel_e]

    wav_bytes = _pcm_to_wav_bytes(word_vocals, sr=DEMUCS_SR)

    with _CLIP_CACHE_LOCK:
        _CLIP_CACHE[cache_key] = wav_bytes
        if len(_CLIP_CACHE) > _MAX_CLIP_CACHE:
            _CLIP_CACHE.popitem(last=False)

    return wav_bytes


def separate_full_vocals(
    audio_path: Path,
    out_path: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> Path:
    """Separate full-track vocals via Demucs and save compact M4A/MP3/WAV to `out_path`."""
    if progress_cb:
        progress_cb("正在加载 Demucs 人声分离模型...", 0.27)

    stereo = _decode_stereo_segment(audio_path, sr=DEMUCS_SR)
    total_samples = stereo.shape[1]

    import torch
    from demucs.apply import apply_model

    model, device, vocals_idx = _get_demucs_model()

    # Process in 30-second chunks with 1s overlap to keep RAM low and report smooth progress
    chunk_len = DEMUCS_SR * 30
    overlap_len = DEMUCS_SR * 1
    out_vocals = np.zeros_like(stereo, dtype=np.float32)
    weight = np.zeros(total_samples, dtype=np.float32)

    starts = list(range(0, total_samples, max(1, chunk_len - overlap_len)))
    for idx, s0 in enumerate(starts):
        s1 = min(total_samples, s0 + chunk_len)
        if progress_cb:
            frac = idx / max(1, len(starts))
            progress_cb(
                f"正在分离纯人声去背景音乐 ({idx + 1}/{len(starts)})...",
                0.28 + frac * 0.24,
            )
        seg = stereo[:, s0:s1]
        wav_t = torch.from_numpy(seg).unsqueeze(0).to(device)
        with _MODEL_LOCK:
            with torch.no_grad():
                sources = apply_model(
                    model,
                    wav_t,
                    shifts=0,
                    split=True,
                    overlap=0.15,
                    progress=False,
                )
                v_seg = sources[0, vocals_idx].detach().cpu().numpy()

        seg_n = v_seg.shape[1]
        w = np.ones(seg_n, dtype=np.float32)
        if s0 > 0 and overlap_len > 0:
            fade = min(overlap_len, seg_n // 2)
            w[:fade] = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        if s1 < total_samples and overlap_len > 0:
            fade = min(overlap_len, seg_n // 2)
            w[-fade:] = np.linspace(1.0, 0.0, fade, dtype=np.float32)

        out_vocals[:, s0 : s0 + seg_n] += v_seg * w[None, :]
        weight[s0 : s0 + seg_n] += w

    weight = np.maximum(weight, 1e-6)
    out_vocals /= weight[None, :]

    if progress_cb:
        progress_cb("正在保存纯人声音轨...", 0.53)

    # Encode cleanly to compact M4A (AAC 128k) via ffmpeg
    ffmpeg = _resolve_ffmpeg_exe()
    interleaved = np.clip(out_vocals.T, -1.0, 1.0).astype(np.float32).tobytes()
    tmp_out = out_path.with_suffix(".tmp" + out_path.suffix)
    cmd = [
        ffmpeg,
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        str(DEMUCS_SR),
        "-ac",
        "2",
        "-i",
        "pipe:0",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        str(tmp_out),
    ]
    subprocess.run(cmd, input=interleaved, capture_output=True, check=True)
    tmp_out.replace(out_path)
    return out_path
