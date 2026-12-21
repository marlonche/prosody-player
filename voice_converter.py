"""Local zero-shot voice conversion for Prosody Player.

Supports two backends:
- `openvoice` (default, speed-first): OpenVoice V2 Tone Color Converter (~125 MB).
- `seedvc` (quality-first): Seed-VC with F0 conditioning (~2.3 GB).

The chosen engine is persisted in `data/_vc_engine` (updated whenever the user
explicitly passes `--openvoice` / `--seedvc` / `--vc=...` to `start.sh` / `start.bat`).
If never specified, defaults to `openvoice`.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path
from typing import Callable, Optional

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

SEED_VC_DIR = BASE_DIR / "models" / "seed-vc"
SEED_VC_SCRIPT = SEED_VC_DIR / "inference.py"

OPENVOICE_DIR = BASE_DIR / "models" / "openvoice"
OPENVOICE_CONVERTER_DIR = OPENVOICE_DIR / "checkpoints_v2" / "converter"

MY_VOICE_WAV = DATA_DIR / "_my_voice.wav"
MY_VOICE_META = DATA_DIR / "_my_voice.json"
VOICES_DIR = DATA_DIR / "_voices"
VC_ENGINE_FILE = DATA_DIR / "_vc_engine"

_VOICE_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{1,48}$")

TARGET_SR = 24000
MAX_REF_SECONDS = 25.0
MIN_REF_SECONDS = 2.0

VC_PIPELINE_VERSION = 3  # v3: per-speaker F0 + cross-gender formant shift + per-chunk OV src_se

VC_LOCK = threading.Lock()
_OV_MODEL_LOCK = threading.Lock()
_OV_MODEL_CACHE: dict = {}


def _resolve_ffmpeg_exe() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("未找到 ffmpeg，无法处理音频") from exc


def get_active_vc_engine() -> str:
    env_val = (os.environ.get("VC_ENGINE") or "").strip().lower()
    if env_val in ("openvoice", "seedvc"):
        return env_val
    if VC_ENGINE_FILE.exists():
        try:
            saved = VC_ENGINE_FILE.read_text(encoding="utf-8").strip().lower()
            if saved in ("openvoice", "seedvc"):
                return saved
        except Exception:
            pass
    return "openvoice"


def is_seed_vc_available() -> bool:
    return SEED_VC_DIR.exists() and SEED_VC_SCRIPT.exists()


def is_openvoice_available() -> bool:
    cfg = OPENVOICE_CONVERTER_DIR / "config.json"
    ckpt = OPENVOICE_CONVERTER_DIR / "checkpoint.pth"
    return (
        (OPENVOICE_DIR / "openvoice" / "models.py").exists()
        and cfg.exists()
        and ckpt.exists()
        and ckpt.stat().st_size > 10_000_000
    )


def _probe_duration_sec(audio_path: Path) -> float:
    try:
        import wave

        with wave.open(str(audio_path), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            if rate > 0:
                return round(frames / float(rate), 2)
    except Exception:
        pass
    return 0.0


def _ensure_migrated_legacy_voice() -> None:
    """One-time migration of legacy data/_my_voice.wav into data/_voices/default.wav."""
    if not MY_VOICE_WAV.exists() or MY_VOICE_WAV.stat().st_size <= 1000:
        return
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    if any(VOICES_DIR.glob("*.wav")):
        return
    dst_wav = VOICES_DIR / "default.wav"
    dst_meta = VOICES_DIR / "default.json"
    shutil.copyfile(MY_VOICE_WAV, dst_wav)
    meta: dict = {}
    if MY_VOICE_META.exists():
        try:
            meta = json.loads(MY_VOICE_META.read_text(encoding="utf-8"))
        except Exception:
            meta = {}
    duration = float(meta.get("duration") or 0.0) or _probe_duration_sec(dst_wav)
    out_meta = {
        "id": "default",
        "name": "我的音色",
        "duration": round(duration, 2),
        "updated_at": meta.get("updated_at") or dst_wav.stat().st_mtime,
        "voice_mtime": dst_wav.stat().st_mtime,
    }
    dst_meta.write_text(json.dumps(out_meta, ensure_ascii=False, indent=2), encoding="utf-8")


def _safe_voice_id(voice_id: str) -> str:
    vid = (voice_id or "").strip()
    if not vid or not _VOICE_ID_RE.match(vid):
        return ""
    return vid


def list_voice_profiles() -> list[dict]:
    _ensure_migrated_legacy_voice()
    if not VOICES_DIR.exists():
        return []
    profiles: list[dict] = []
    for wav_path in VOICES_DIR.glob("*.wav"):
        if wav_path.stat().st_size <= 1000:
            continue
        vid = wav_path.stem
        if not _VOICE_ID_RE.match(vid):
            continue
        meta_path = VOICES_DIR / f"{vid}.json"
        meta: dict = {}
        if meta_path.exists():
            try:
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
            except Exception:
                meta = {}
        duration = float(meta.get("duration") or 0.0)
        if duration <= 0:
            duration = _probe_duration_sec(wav_path)
        profiles.append(
            {
                "id": vid,
                "name": (meta.get("name") or vid).strip() or vid,
                "duration": round(duration, 2),
                "updated_at": float(meta.get("updated_at") or wav_path.stat().st_mtime),
            }
        )
    profiles.sort(key=lambda x: x["updated_at"], reverse=True)
    return profiles


def resolve_voice_id(requested_id: str = "") -> str:
    profiles = list_voice_profiles()
    if not profiles:
        return ""
    safe = _safe_voice_id(requested_id)
    if safe:
        for p in profiles:
            if p["id"] == safe:
                return safe
    return profiles[0]["id"]


def get_voice_wav_path(voice_id: str = "") -> Optional[Path]:
    vid = resolve_voice_id(voice_id)
    if not vid:
        return None
    p = VOICES_DIR / f"{vid}.wav"
    return p if p.exists() and p.stat().st_size > 1000 else None


def get_episode_myvoice_paths(ep_dir: Path, voice_id: str = "") -> tuple[Path, Path]:
    vid = resolve_voice_id(voice_id) or "default"
    return ep_dir / f"myvoice_{vid}.m4a", ep_dir / f"myvoice_{vid}.meta.json"


def get_my_voice_status(voice_id: str = "") -> dict:
    profiles = list_voice_profiles()
    active_vid = resolve_voice_id(voice_id)
    active_profile = next((p for p in profiles if p["id"] == active_vid), None)
    has_voice = active_profile is not None

    engine = get_active_vc_engine()
    ov_ok = is_openvoice_available()
    sv_ok = is_seed_vc_available()
    engine_ok = sv_ok if engine == "seedvc" else ov_ok

    return {
        "has_voice": has_voice,
        "voices": profiles,
        "active_voice_id": active_vid,
        "duration": active_profile["duration"] if active_profile else 0.0,
        "updated_at": active_profile["updated_at"] if active_profile else 0,
        "engine": engine,
        "engine_label": "Seed-VC" if engine == "seedvc" else "OpenVoice V2",
        "engine_available": engine_ok,
        "openvoice_available": ov_ok,
        "seed_vc_available": sv_ok,
    }


def save_my_voice_sample(raw_bytes: bytes, ext_hint: str = "webm", name: str = "") -> dict:
    """Normalize uploaded speaking-practice audio into a named reference WAV in data/_voices/."""
    if not raw_bytes or len(raw_bytes) < 1024:
        raise ValueError("录音数据过短，请先在口语练习中录制一段清晰人声（建议 10~30 秒）")

    _ensure_migrated_legacy_voice()
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    clean_name = re.sub(r"[\r\n\t]+", " ", (name or "").strip())[:32] or "我的音色"

    # Reuse existing profile ID if user gave the exact same name (updates in place)
    existing = list_voice_profiles()
    voice_id = ""
    for p in existing:
        if p["name"].lower() == clean_name.lower():
            voice_id = p["id"]
            break
    if not voice_id:
        ascii_slug = re.sub(r"[^A-Za-z0-9_\-]+", "_", clean_name).strip("_")[:24].lower()
        cand = ascii_slug if (ascii_slug and _VOICE_ID_RE.match(ascii_slug)) else f"v_{uuid.uuid4().hex[:8]}"
        if (VOICES_DIR / f"{cand}.wav").exists():
            cand = f"{cand[:16]}_{uuid.uuid4().hex[:6]}"
        voice_id = cand

    ffmpeg = _resolve_ffmpeg_exe()
    safe_ext = "".join(ch for ch in (ext_hint or "webm").lower() if ch.isalnum())[:8] or "webm"

    with tempfile.TemporaryDirectory(prefix="myvoice_") as tmp_dir:
        tmp = Path(tmp_dir)
        in_path = tmp / f"input.{safe_ext}"
        in_path.write_bytes(raw_bytes)

        trimmed_path = tmp / "trimmed.wav"
        cmd = [
            ffmpeg,
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(in_path),
            "-af",
            "silenceremove=start_periods=1:start_duration=0.15:start_threshold=-45dB:"
            "stop_periods=-1:stop_duration=0.6:stop_threshold=-45dB,loudnorm=I=-18:TP=-1.5:LRA=11",
            "-t",
            str(MAX_REF_SECONDS),
            "-ac",
            "1",
            "-ar",
            str(TARGET_SR),
            "-c:a",
            "pcm_s16le",
            str(trimmed_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not trimmed_path.exists() or trimmed_path.stat().st_size < 4000:
            cmd_fallback = [
                ffmpeg,
                "-nostdin",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(in_path),
                "-t",
                str(MAX_REF_SECONDS),
                "-ac",
                "1",
                "-ar",
                str(TARGET_SR),
                "-c:a",
                "pcm_s16le",
                str(trimmed_path),
            ]
            res2 = subprocess.run(cmd_fallback, capture_output=True, text=True)
            if res2.returncode != 0 or not trimmed_path.exists():
                raise RuntimeError(f"音频解码失败：{res2.stderr.strip() or res.stderr.strip()}")

        duration = _probe_duration_sec(trimmed_path)
        if duration < MIN_REF_SECONDS:
            raise ValueError(f"有效人声过短（{duration:.1f} 秒），建议录制 10~30 秒清晰朗读后再提取")

        dst_wav = VOICES_DIR / f"{voice_id}.wav"
        tmp_out = VOICES_DIR / f"{voice_id}.wav.tmp"
        shutil.copyfile(trimmed_path, tmp_out)
        tmp_out.replace(dst_wav)

    meta = {
        "id": voice_id,
        "name": clean_name,
        "duration": round(duration, 2),
        "updated_at": time.time(),
        "voice_mtime": dst_wav.stat().st_mtime,
    }
    dst_meta = VOICES_DIR / f"{voice_id}.json"
    tmp_meta = VOICES_DIR / f"{voice_id}.json.tmp"
    tmp_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_meta.replace(dst_meta)
    return {
        "ok": True,
        "voice": {"id": voice_id, "name": clean_name, "duration": meta["duration"], "updated_at": meta["updated_at"]},
        **get_my_voice_status(voice_id),
    }


def is_episode_myvoice_fresh(ep_dir: Path, voice_id: str = "", engine: Optional[str] = None) -> bool:
    vid = resolve_voice_id(voice_id)
    if not vid:
        return False
    ref_wav = VOICES_DIR / f"{vid}.wav"
    if not ref_wav.exists():
        return False
    out_audio, meta_path = get_episode_myvoice_paths(ep_dir, vid)
    if not out_audio.exists() or out_audio.stat().st_size < 1000 or not meta_path.exists():
        return False
    active_engine = engine or get_active_vc_engine()
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        meta_engine = (meta.get("engine") or "seedvc").strip().lower()
        return (
            float(meta.get("voice_mtime") or 0) >= ref_wav.stat().st_mtime
            and meta_engine == active_engine
            and (meta.get("voice_id") or vid) == vid
            and int(meta.get("pipeline_version") or 1) >= VC_PIPELINE_VERSION
        )
    except Exception:
        return False


def _pick_episode_source_audio(ep_dir: Path) -> Optional[Path]:
    for name in ("vocals.m4a", "vocals.mp3", "vocals.wav", "vocals.ogg"):
        cand = ep_dir / name
        if cand.exists():
            return cand
    for name in ("audio.mp3", "audio.m4a", "audio.webm", "audio.opus", "audio.wav", "audio.ogg", "audio.flac"):
        cand = ep_dir / name
        if cand.exists():
            return cand
    return None


def _get_openvoice_model():
    """Lazy-load OpenVoice V2 Tone Color Converter without importing openvoice.text."""
    with _OV_MODEL_LOCK:
        if "model" in _OV_MODEL_CACHE:
            return (
                _OV_MODEL_CACHE["model"],
                _OV_MODEL_CACHE["hps"],
                _OV_MODEL_CACHE["device"],
                _OV_MODEL_CACHE["spec_fn"],
            )

        import torch

        if str(OPENVOICE_DIR) not in sys.path:
            sys.path.insert(0, str(OPENVOICE_DIR))

        from openvoice import utils
        from openvoice.mel_processing import spectrogram_torch
        from openvoice.models import SynthesizerTrn

        cfg_path = OPENVOICE_CONVERTER_DIR / "config.json"
        ckpt_path = OPENVOICE_CONVERTER_DIR / "checkpoint.pth"
        if not cfg_path.exists() or not ckpt_path.exists():
            raise RuntimeError("未找到 OpenVoice V2 模型权重（请重新运行 ./start.sh 或 python3 setup_openvoice.py）")

        if torch.cuda.is_available():
            device = "cuda"
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            device = "mps"
        else:
            device = "cpu"

        hps = utils.get_hparams_from_file(str(cfg_path))
        model = SynthesizerTrn(
            len(getattr(hps, "symbols", [])),
            hps.data.filter_length // 2 + 1,
            n_speakers=hps.data.n_speakers,
            **hps.model,
        ).to(device)
        model.eval()
        checkpoint_dict = torch.load(str(ckpt_path), map_location=device)
        model.load_state_dict(checkpoint_dict["model"], strict=False)

        _OV_MODEL_CACHE["model"] = model
        _OV_MODEL_CACHE["hps"] = hps
        _OV_MODEL_CACHE["device"] = device
        _OV_MODEL_CACHE["spec_fn"] = spectrogram_torch
        return model, hps, device, spectrogram_torch


def _convert_with_openvoice(
    src_wav: Path,
    ref_wav: Path,
    out_wav: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> None:
    import librosa
    import soundfile as sf
    import torch

    if progress_cb:
        progress_cb("正在加载 OpenVoice V2 音色转换模型...", 0.18)

    model, hps, device, spectrogram_torch = _get_openvoice_model()
    sr = int(hps.data.sampling_rate)

    def _run_on(dev: str) -> None:
        m = model.to(dev)
        ref_audio, _ = librosa.load(str(ref_wav), sr=sr)
        src_audio, _ = librosa.load(str(src_wav), sr=sr)

        with torch.no_grad():
            y_ref = torch.from_numpy(ref_audio).float().unsqueeze(0).to(dev)
            ref_spec = spectrogram_torch(
                y_ref,
                hps.data.filter_length,
                sr,
                hps.data.hop_length,
                hps.data.win_length,
                center=False,
            ).to(dev)
            tgt_se = m.ref_enc(ref_spec.transpose(1, 2)).unsqueeze(-1).detach()

            # Compute source speaker embedding from up to 30s of source audio
            max_se_samples = sr * 30
            y_src_for_se = torch.from_numpy(src_audio[:max_se_samples]).float().unsqueeze(0).to(dev)
            src_se_spec = spectrogram_torch(
                y_src_for_se,
                hps.data.filter_length,
                sr,
                hps.data.hop_length,
                hps.data.win_length,
                center=False,
            ).to(dev)
            src_se = m.ref_enc(src_se_spec.transpose(1, 2)).unsqueeze(-1).detach()

            # Process in 25s chunks with 0.25s linear crossfade to stay memory-light
            chunk_samples = sr * 25
            fade_samples = int(sr * 0.25)
            total = len(src_audio)
            if total <= chunk_samples:
                y_c = torch.from_numpy(src_audio).float().unsqueeze(0).to(dev)
                spec = spectrogram_torch(
                    y_c,
                    hps.data.filter_length,
                    sr,
                    hps.data.hop_length,
                    hps.data.win_length,
                    center=False,
                ).to(dev)
                spec_len = torch.LongTensor([spec.size(-1)]).to(dev)
                if progress_cb:
                    progress_cb("OpenVoice V2 正在转换音色...", 0.55)
                out_audio = m.voice_conversion(spec, spec_len, sid_src=src_se, sid_tgt=tgt_se, tau=0.3)[0][0, 0].cpu().float().numpy()
            else:
                out_buf = np.zeros(total, dtype=np.float32)
                weight_buf = np.zeros(total, dtype=np.float32)
                step = max(1, chunk_samples - fade_samples)
                starts = list(range(0, total, step))
                for idx, s0 in enumerate(starts):
                    s1 = min(total, s0 + chunk_samples)
                    seg = src_audio[s0:s1]
                    if len(seg) < hps.data.filter_length * 2:
                        continue
                    y_c = torch.from_numpy(seg).float().unsqueeze(0).to(dev)
                    spec = spectrogram_torch(
                        y_c,
                        hps.data.filter_length,
                        sr,
                        hps.data.hop_length,
                        hps.data.win_length,
                        center=False,
                    ).to(dev)
                    # Extract per-chunk source timbre so multi-speaker dialogues (e.g. male host
                    # + female reporter) subtract the actual current speaker's timbre.
                    chunk_src_se = (
                        m.ref_enc(spec.transpose(1, 2)).unsqueeze(-1).detach()
                        if len(seg) >= sr * 3
                        else src_se
                    )
                    spec_len = torch.LongTensor([spec.size(-1)]).to(dev)
                    conv = m.voice_conversion(spec, spec_len, sid_src=chunk_src_se, sid_tgt=tgt_se, tau=0.3)[0][0, 0].cpu().float().numpy()
                    seg_len = min(len(conv), s1 - s0)
                    w = np.ones(seg_len, dtype=np.float32)
                    fl = min(fade_samples, seg_len // 4)
                    if fl > 0 and s0 > 0:
                        w[:fl] = np.linspace(0.0, 1.0, fl, dtype=np.float32)
                    if fl > 0 and s1 < total:
                        w[-fl:] = np.linspace(1.0, 0.0, fl, dtype=np.float32)
                    out_buf[s0 : s0 + seg_len] += conv[:seg_len] * w
                    weight_buf[s0 : s0 + seg_len] += w
                    if progress_cb:
                        frac = 0.25 + 0.60 * ((idx + 1) / len(starts))
                        progress_cb(f"OpenVoice V2 转换中 ({idx + 1}/{len(starts)})...", frac)
                out_audio = np.where(weight_buf > 1e-6, out_buf / np.maximum(weight_buf, 1e-6), 0.0)

        sf.write(str(out_wav), out_audio, sr)

    try:
        _run_on(device)
    except Exception:
        if device == "cpu":
            raise
        # Graceful CPU fallback if any MPS op fails
        _OV_MODEL_CACHE["device"] = "cpu"
        _run_on("cpu")


def _align_pitch_per_speaker(
    src_wav: Path,
    ref_wav: Path,
    ep_dir: Path,
    out_wav: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> Path:
    """Shift each speaker's median F0 to match the target voice's natural pitch range
    while preserving 100% of relative semitone intonation, rhythm, and timing.
    """
    try:
        import parselmouth
        from parselmouth.praat import call
    except Exception:
        return src_wav

    try:
        ref_snd = parselmouth.Sound(str(ref_wav))
        ref_pitch = ref_snd.to_pitch(time_step=0.01, pitch_floor=65.0, pitch_ceiling=500.0)
        ref_f0 = ref_pitch.selected_array["frequency"]
        ref_voiced = ref_f0[(ref_f0 >= 65.0) & (ref_f0 <= 500.0)]
        if len(ref_voiced) < 10:
            return src_wav
        target_med = float(np.median(ref_voiced))

        src_snd = parselmouth.Sound(str(src_wav))
        total_dur = float(src_snd.get_total_duration())
        if total_dur <= 0.1:
            return src_wav

        src_pitch = src_snd.to_pitch(time_step=0.01, pitch_floor=65.0, pitch_ceiling=500.0)
        src_times = src_pitch.xs()
        src_f0 = src_pitch.selected_array["frequency"]

        # Build contiguous speaker intervals from prosody.json
        segments: list[tuple[str, float, float]] = []
        prosody_path = ep_dir / "prosody.json"
        if prosody_path.exists():
            try:
                pdata = json.loads(prosody_path.read_text(encoding="utf-8"))
                lines = pdata.get("lines") or []
                for ln in lines:
                    spk = (ln.get("canon_speaker") or ln.get("speaker") or "SPEAKER").strip() or "SPEAKER"
                    s0 = max(0.0, float(ln.get("start") or 0.0))
                    s1 = min(total_dur, float(ln.get("end") or s0))
                    if s1 <= s0:
                        continue
                    if segments and segments[-1][0] == spk and s0 - segments[-1][2] <= 1.5:
                        segments[-1] = (spk, segments[-1][1], max(segments[-1][2], s1))
                    else:
                        segments.append((spk, s0, s1))
            except Exception:
                segments = []

        if not segments:
            segments = [("SPEAKER", 0.0, total_dur)]

        # Expand segment boundaries slightly to cover midpoints of silences between speakers
        expanded: list[tuple[str, float, float]] = []
        for idx, (spk, s0, s1) in enumerate(segments):
            left = 0.0 if idx == 0 else (segments[idx - 1][2] + s0) * 0.5
            right = total_dur if idx == len(segments) - 1 else (s1 + segments[idx + 1][1]) * 0.5
            if right > left:
                expanded.append((spk, left, right))

        # Compute median F0 per speaker across all their segments
        spk_f0_vals: dict[str, list[np.ndarray]] = {}
        for spk, s0, s1 in expanded:
            mask = (src_times >= s0) & (src_times <= s1) & (src_f0 >= 65.0) & (src_f0 <= 500.0)
            if np.any(mask):
                spk_f0_vals.setdefault(spk, []).append(src_f0[mask])

        spk_ratio: dict[str, float] = {}
        for spk, chunks in spk_f0_vals.items():
            vals = np.concatenate(chunks)
            if len(vals) < 10:
                continue
            med = float(np.median(vals))
            if med <= 0:
                continue
            # Clamp shift to ~[-11, +11] semitones to keep PSOLA clean and natural
            ratio = float(np.clip(target_med / med, 0.52, 1.92))
            if abs(ratio - 1.0) >= 0.04:
                spk_ratio[spk] = ratio

        if not spk_ratio:
            return src_wav

        if progress_cb:
            progress_cb("正在按说话人对齐基准音域与共振峰（保留原相对语调起伏）...", 0.16)

        sr = int(round(float(src_snd.sampling_frequency)))
        raw_samples = src_snd.values[0].astype(np.float32, copy=False)
        total_samples = len(raw_samples)
        out_buf = np.zeros(total_samples, dtype=np.float32)
        weight_buf = np.zeros(total_samples, dtype=np.float32)
        fade_samples = int(sr * 0.015)  # 15ms crossfade at speaker boundaries
        pad_sec = 0.04

        for idx, (spk, s0, s1) in enumerate(expanded):
            i0 = max(0, int(round(s0 * sr)))
            i1 = min(total_samples, int(round(s1 * sr)))
            if i1 <= i0:
                continue
            ratio = spk_ratio.get(spk)
            seg_len = i1 - i0

            if ratio is None or seg_len < int(sr * 0.12):
                proc_seg = raw_samples[i0:i1]
            else:
                # Apply gentle vocal-tract formant scaling for cross-gender shifts
                # (e.g. female 210Hz -> male 135Hz: ratio=0.64 -> formant_shift=0.85)
                formant_shift = (
                    float(np.clip(ratio ** 0.36, 0.82, 1.18))
                    if (ratio < 0.86 or ratio > 1.16)
                    else 1.0
                )
                p0 = max(0.0, s0 - pad_sec)
                p1 = min(total_dur, s1 + pad_sec)
                seg_snd = src_snd.extract_part(from_time=p0, to_time=p1, preserve_times=False)
                try:
                    if formant_shift != 1.0:
                        seg_pitch = seg_snd.to_pitch(time_step=0.01, pitch_floor=65.0, pitch_ceiling=500.0)
                        seg_f0 = seg_pitch.selected_array["frequency"]
                        seg_voiced = seg_f0[(seg_f0 >= 65.0) & (seg_f0 <= 500.0)]
                        new_med = float(np.median(seg_voiced)) * ratio if len(seg_voiced) >= 5 else target_med
                        new_med = float(np.clip(new_med, 70.0, 450.0))
                        resynth_seg = call(
                            seg_snd,
                            "Change gender",
                            65.0,
                            500.0,
                            formant_shift,
                            new_med,
                            1.0,
                            1.0,
                        )
                    else:
                        manip = call(seg_snd, "To Manipulation", 0.01, 65.0, 500.0)
                        pt = call(manip, "Extract pitch tier")
                        call(pt, "Multiply frequencies", 0.0, float(seg_snd.get_total_duration()), float(ratio))
                        call([pt, manip], "Replace pitch tier")
                        resynth_seg = call(manip, "Get resynthesis (overlap-add)")

                    vals = resynth_seg.values[0].astype(np.float32, copy=False)
                    lead = int(round((s0 - p0) * sr))
                    proc_seg = vals[lead : lead + seg_len]
                    if len(proc_seg) < seg_len:
                        proc_seg = np.pad(proc_seg, (0, seg_len - len(proc_seg)))
                except Exception:
                    proc_seg = raw_samples[i0:i1]

            w = np.ones(seg_len, dtype=np.float32)
            fl = min(fade_samples, seg_len // 4)
            if fl > 0 and idx > 0:
                w[:fl] = np.linspace(0.0, 1.0, fl, dtype=np.float32)
            if fl > 0 and idx < len(expanded) - 1:
                w[-fl:] = np.linspace(1.0, 0.0, fl, dtype=np.float32)
            out_buf[i0:i1] += proc_seg[:seg_len] * w
            weight_buf[i0:i1] += w

        final_samples = np.where(weight_buf > 1e-6, out_buf / np.maximum(weight_buf, 1e-6), raw_samples)
        import soundfile as sf

        sf.write(str(out_wav), final_samples, sr)
        if out_wav.exists() and out_wav.stat().st_size > 4000:
            return out_wav
    except Exception:
        pass
    return src_wav


def _convert_with_seedvc(
    src_wav: Path,
    ref_wav: Path,
    out_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> Path:
    if not is_seed_vc_available():
        raise RuntimeError("未找到 Seed-VC 模型目录（models/seed-vc）")

    if progress_cb:
        progress_cb("正在用 Seed-VC 替换音色（保留原音调与节奏）...", 0.25)

    # Seed-VC uses a 30s context window shared between reference prompt and source chunk:
    # max_source_window = 30s - len(ref). A 25s reference leaves only ~5s per chunk (very slow!).
    # Trimming the reference copy passed to Seed-VC to 9s expands each source chunk to ~21s (~4x faster)
    # with virtually identical timbre fidelity while keeping `data/_my_voice.wav` untouched.
    prompt_ref_wav = ref_wav
    try:
        ffmpeg = _resolve_ffmpeg_exe()
        short_ref = out_dir.parent / "ref_prompt_9s.wav"
        res_ref = subprocess.run(
            [
                ffmpeg,
                "-nostdin",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(ref_wav),
                "-t",
                "9",
                "-ac",
                "1",
                "-ar",
                str(TARGET_SR),
                "-c:a",
                "pcm_s16le",
                str(short_ref),
            ],
            capture_output=True,
            text=True,
        )
        if res_ref.returncode == 0 and short_ref.exists() and short_ref.stat().st_size > 10000:
            prompt_ref_wav = short_ref
    except Exception:
        prompt_ref_wav = ref_wav

    # Run inference.py with a lightweight namespace shim for `dac`/`dac.nn` so
    # `from dac.nn.quantize import VectorQuantize` works without pulling in
    # training-only packages (tensorboard, gradio, protobuf<3.20, etc.).
    shim_code = (
        "import importlib.util, pathlib, runpy, sys, types\n"
        "spec = importlib.util.find_spec('dac')\n"
        "if spec and spec.origin:\n"
        "    dac_dir = pathlib.Path(spec.origin).parent\n"
        "    for n, d in (('dac', dac_dir), ('dac.nn', dac_dir / 'nn')):\n"
        "        m = types.ModuleType(n)\n"
        "        m.__path__ = [str(d)]\n"
        "        sys.modules[n] = m\n"
        "import huggingface_hub.hub_mixin as _hm\n"
        "import numpy as _np, soundfile as _sf, torch as _torch, torchaudio as _ta\n"
        "def _sf_save(uri, src, sample_rate, **kw):\n"
        "    arr = src.detach().cpu().float().numpy()\n"
        "    if arr.ndim == 2:\n"
        "        arr = arr.T\n"
        "    _sf.write(str(uri), arr, int(sample_rate))\n"
        "_ta.save = _sf_save\n"
        "if hasattr(_torch.backends, 'mps') and _torch.backends.mps.is_available():\n"
        "    _orig_fn = _torch.from_numpy\n"
        "    def _mps_fn(arr):\n"
        "        if isinstance(arr, _np.ndarray) and arr.dtype == _np.float64:\n"
        "            arr = arr.astype(_np.float32)\n"
        "        return _orig_fn(arr)\n"
        "    _torch.from_numpy = _mps_fn\n"
        "_orig_fp = _hm.PyTorchModelHubMixin._from_pretrained.__func__\n"
        "try:\n"
        "    sys.path.insert(0, '.')\n"
        "    from modules.bigvgan import bigvgan as _bv\n"
        "    _orig_bv_fp = _bv.BigVGAN._from_pretrained.__func__\n"
        "    @classmethod\n"
        "    def _compat_bv_fp(cls, **kw):\n"
        "        kw.setdefault('proxies', None)\n"
        "        kw.setdefault('resume_download', False)\n"
        "        kw.setdefault('local_files_only', True)\n"
        "        return _orig_bv_fp(cls, **kw)\n"
        "    _bv.BigVGAN._from_pretrained = _compat_bv_fp\n"
        "except Exception:\n"
        "    pass\n"
        "script = sys.argv[1]\n"
        "sys.argv = sys.argv[1:]\n"
        "runpy.run_path(script, run_name='__main__')\n"
    )
    cmd_vc = [
        sys.executable,
        "-c",
        shim_code,
        str(SEED_VC_SCRIPT),
        "--source",
        str(src_wav),
        "--target",
        str(prompt_ref_wav),
        "--output",
        str(out_dir),
        "--diffusion-steps",
        "20",
        "--length-adjust",
        "1.0",
        "--inference-cfg-rate",
        "0.8",
        "--f0-condition",
        "True",
        "--auto-f0-adjust",
        "False",
        "--semi-tone-shift",
        "0",
        "--fp16",
        "False",
    ]
    seedvc_hf_cache = str(SEED_VC_DIR / "checkpoints" / "hf_cache")
    proc = subprocess.Popen(
        cmd_vc,
        cwd=str(SEED_VC_DIR),
        env={
            **os.environ,
            "HF_HUB_DISABLE_XET": "1",
            "HF_HUB_CACHE": seedvc_hf_cache,
            "TRANSFORMERS_CACHE": seedvc_hf_cache,
            "HF_HUB_OFFLINE": "1",
        },
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    tail_lines: list[str] = []
    assert proc.stdout is not None
    for raw_line in proc.stdout:
        line = raw_line.strip()
        if not line:
            continue
        tail_lines.append(line)
        if len(tail_lines) > 25:
            tail_lines.pop(0)
        if progress_cb and ("%" in line or "Loading" in line or "Downloading" in line):
            progress_cb(f"Seed-VC: {line[:80]}", 0.55)
    ret = proc.wait()
    wav_files = sorted(out_dir.glob("*.wav"))
    if ret != 0 or not wav_files:
        detail = "\n".join(tail_lines[-8:])
        raise RuntimeError(f"Seed-VC 转换失败（code {ret}）：{detail}")
    return wav_files[0]


def convert_episode_to_my_voice(
    ep_id: str,
    ep_dir: Path,
    voice_id: str = "",
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> Path:
    """Convert episode audio to the chosen voice profile using the active VC engine."""
    vid = resolve_voice_id(voice_id)
    ref_wav = get_voice_wav_path(vid)
    if not vid or ref_wav is None:
        raise RuntimeError("尚未提取个人音色，请先在「口语练习」中录制 10~30 秒人声并点击「提取我的音色」")

    engine = get_active_vc_engine()
    if engine == "seedvc" and not is_seed_vc_available():
        raise RuntimeError("未找到 Seed-VC（请运行 ./start.sh --seedvc）")
    if engine == "openvoice" and not is_openvoice_available():
        raise RuntimeError("未找到 OpenVoice V2（请运行 ./start.sh --openvoice 或 python3 setup_openvoice.py）")

    src_audio = _pick_episode_source_audio(ep_dir)
    if src_audio is None:
        raise FileNotFoundError("未找到该节目的源音频文件")

    out_audio, meta_path = get_episode_myvoice_paths(ep_dir, vid)
    voice_mtime = ref_wav.stat().st_mtime

    with VC_LOCK:
        if is_episode_myvoice_fresh(ep_dir, voice_id=vid, engine=engine):
            if progress_cb:
                progress_cb("已有最新音色转换缓存", 1.0)
            return out_audio

        label = "Seed-VC" if engine == "seedvc" else "OpenVoice V2"
        if progress_cb:
            progress_cb(f"正在准备音频与 {label} 音色转换...", 0.12)

        ffmpeg = _resolve_ffmpeg_exe()
        with tempfile.TemporaryDirectory(prefix=f"vc_{ep_id}_{vid}_") as tmp_dir:
            tmp = Path(tmp_dir)
            src_wav = tmp / "source.wav"
            out_dir = tmp / "results"
            out_dir.mkdir(parents=True, exist_ok=True)

            cmd_dec = [
                ffmpeg,
                "-nostdin",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(src_audio),
                "-ac",
                "1",
                "-ar",
                str(TARGET_SR),
                "-c:a",
                "pcm_s16le",
                str(src_wav),
            ]
            res_dec = subprocess.run(cmd_dec, capture_output=True, text=True)
            if res_dec.returncode != 0 or not src_wav.exists():
                raise RuntimeError(f"源音频解码失败：{res_dec.stderr.strip()}")

            # Align each speaker's median F0 to the target voice's natural pitch range
            # while keeping relative intonation (rises/falls/stress) and timing intact.
            aligned_wav = _align_pitch_per_speaker(
                src_wav,
                ref_wav,
                ep_dir,
                tmp / "source_pitch_aligned.wav",
                progress_cb=progress_cb,
            )

            if engine == "seedvc":
                vc_wav = _convert_with_seedvc(aligned_wav, ref_wav, out_dir, progress_cb=progress_cb)
            else:
                vc_wav = out_dir / "openvoice_out.wav"
                _convert_with_openvoice(aligned_wav, ref_wav, vc_wav, progress_cb=progress_cb)

            if progress_cb:
                progress_cb("正在编码为 m4a 音频...", 0.90)

            tmp_m4a = ep_dir / f"myvoice_{vid}.tmp.m4a"
            cmd_enc = [
                ffmpeg,
                "-nostdin",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(vc_wav),
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-f",
                "mp4",
                "-movflags",
                "+faststart",
                str(tmp_m4a),
            ]
            res_enc = subprocess.run(cmd_enc, capture_output=True, text=True)
            if res_enc.returncode != 0 or not tmp_m4a.exists():
                raise RuntimeError(f"m4a 编码失败：{res_enc.stderr.strip()}")
            tmp_m4a.replace(out_audio)

    meta = {
        "id": ep_id,
        "voice_id": vid,
        "engine": engine,
        "pipeline_version": VC_PIPELINE_VERSION,
        "source": src_audio.name,
        "voice_mtime": voice_mtime,
        "updated_at": time.time(),
    }
    tmp_meta = ep_dir / f"myvoice_{vid}.meta.json.tmp"
    tmp_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_meta.replace(meta_path)

    if progress_cb:
        progress_cb(f"{label} 音色转换完成！", 1.0)
    return out_audio
