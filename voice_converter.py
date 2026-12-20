"""Local zero-shot voice conversion (Seed-VC) for Prosody Player.

Extracts the user's voiceprint reference sample from speaking practice recordings
(`data/_my_voice.wav`), and converts episode audio to the user's timbre while
preserving the original speaker's F0 pitch contour, rhythm, and timing
(`data/<ep_id>/myvoice.m4a`).
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Callable, Optional

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
SEED_VC_DIR = BASE_DIR / "models" / "seed-vc"
SEED_VC_SCRIPT = SEED_VC_DIR / "inference.py"

MY_VOICE_WAV = DATA_DIR / "_my_voice.wav"
MY_VOICE_META = DATA_DIR / "_my_voice.json"

TARGET_SR = 24000
MAX_REF_SECONDS = 25.0
MIN_REF_SECONDS = 2.0

VC_LOCK = threading.Lock()


def _resolve_ffmpeg_exe() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("未找到 ffmpeg，无法处理音频") from exc


def is_seed_vc_available() -> bool:
    return SEED_VC_DIR.exists() and SEED_VC_SCRIPT.exists()


def _probe_duration_sec(audio_path: Path) -> float:
    """Measure audio duration by decoding raw PCM length via ffmpeg."""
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


def get_my_voice_status() -> dict:
    has_voice = MY_VOICE_WAV.exists() and MY_VOICE_WAV.stat().st_size > 1000
    meta: dict = {}
    if has_voice and MY_VOICE_META.exists():
        try:
            meta = json.loads(MY_VOICE_META.read_text(encoding="utf-8"))
        except Exception:
            meta = {}
    duration = float(meta.get("duration") or 0.0)
    if has_voice and duration <= 0:
        duration = _probe_duration_sec(MY_VOICE_WAV)
    return {
        "has_voice": has_voice,
        "duration": round(duration, 2),
        "updated_at": meta.get("updated_at") or (MY_VOICE_WAV.stat().st_mtime if has_voice else 0),
        "seed_vc_available": is_seed_vc_available(),
    }


def save_my_voice_sample(raw_bytes: bytes, ext_hint: str = "webm") -> dict:
    """Normalize uploaded speaking-practice audio into a clean reference WAV."""
    if not raw_bytes or len(raw_bytes) < 1024:
        raise ValueError("录音数据过短，请先在口语练习中录制一段清晰人声（建议 10~30 秒）")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg = _resolve_ffmpeg_exe()
    safe_ext = "".join(ch for ch in (ext_hint or "webm").lower() if ch.isalnum())[:8] or "webm"

    with tempfile.TemporaryDirectory(prefix="myvoice_") as tmp_dir:
        tmp = Path(tmp_dir)
        in_path = tmp / f"input.{safe_ext}"
        in_path.write_bytes(raw_bytes)

        trimmed_path = tmp / "trimmed.wav"
        # Convert to mono 24kHz PCM, trim leading/trailing silence, cap at MAX_REF_SECONDS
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
            # Retry without aggressive silence removal in case recording is quiet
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

        tmp_out = DATA_DIR / "_my_voice.wav.tmp"
        shutil.copyfile(trimmed_path, tmp_out)
        tmp_out.replace(MY_VOICE_WAV)

    meta = {
        "duration": round(duration, 2),
        "updated_at": time.time(),
        "voice_mtime": MY_VOICE_WAV.stat().st_mtime,
    }
    tmp_meta = DATA_DIR / "_my_voice.json.tmp"
    tmp_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_meta.replace(MY_VOICE_META)
    return {"ok": True, **get_my_voice_status()}


def is_episode_myvoice_fresh(ep_dir: Path) -> bool:
    out_audio = ep_dir / "myvoice.m4a"
    meta_path = ep_dir / "myvoice.meta.json"
    if not MY_VOICE_WAV.exists() or not out_audio.exists() or out_audio.stat().st_size < 1000:
        return False
    if not meta_path.exists():
        return False
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        return float(meta.get("voice_mtime") or 0) >= MY_VOICE_WAV.stat().st_mtime
    except Exception:
        return False


def _pick_episode_source_audio(ep_dir: Path) -> Optional[Path]:
    # Prefer Demucs pure vocal track if available so BGM doesn't get distorted
    for name in ("vocals.m4a", "vocals.mp3", "vocals.wav", "vocals.ogg"):
        cand = ep_dir / name
        if cand.exists():
            return cand
    for name in ("audio.mp3", "audio.m4a", "audio.webm", "audio.opus", "audio.wav", "audio.ogg", "audio.flac"):
        cand = ep_dir / name
        if cand.exists():
            return cand
    return None


def convert_episode_to_my_voice(
    ep_id: str,
    ep_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> Path:
    """Run Seed-VC zero-shot voice conversion preserving source pitch & rhythm."""
    if not MY_VOICE_WAV.exists():
        raise RuntimeError("尚未提取个人音色，请先在「口语练习」中录制 10~30 秒人声并点击「提取我的音色」")
    if not is_seed_vc_available():
        raise RuntimeError("未找到 Seed-VC 模型目录（models/seed-vc）")

    src_audio = _pick_episode_source_audio(ep_dir)
    if src_audio is None:
        raise FileNotFoundError("未找到该节目的源音频文件")

    out_audio = ep_dir / "myvoice.m4a"
    meta_path = ep_dir / "myvoice.meta.json"
    voice_mtime = MY_VOICE_WAV.stat().st_mtime

    with VC_LOCK:
        if is_episode_myvoice_fresh(ep_dir):
            if progress_cb:
                progress_cb("已有最新音色转换缓存", 1.0)
            return out_audio

        if progress_cb:
            progress_cb("正在准备音频与 Seed-VC 音色转换（首次需下载模型权重）...", 0.12)

        ffmpeg = _resolve_ffmpeg_exe()
        with tempfile.TemporaryDirectory(prefix=f"seedvc_{ep_id}_") as tmp_dir:
            tmp = Path(tmp_dir)
            src_wav = tmp / "source.wav"
            out_dir = tmp / "results"
            out_dir.mkdir(parents=True, exist_ok=True)

            # Decode episode audio to clean mono 24kHz WAV for Seed-VC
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

            if progress_cb:
                progress_cb("正在用 Seed-VC 替换音色（保留原音调与节奏）...", 0.25)

            # Run Seed-VC in speech-to-speech mode with F0 conditioning enabled
            # and auto-f0-adjust disabled so the original pitch contour stays locked!
            cmd_vc = [
                sys.executable,
                str(SEED_VC_SCRIPT),
                "--source",
                str(src_wav),
                "--target",
                str(MY_VOICE_WAV),
                "--output",
                str(out_dir),
                "--diffusion-steps",
                "25",
                "--length-adjust",
                "1.0",
                "--inference-cfg-rate",
                "0.7",
                "--f0-condition",
                "True",
                "--auto-f0-adjust",
                "False",
                "--semi-tone-shift",
                "0",
                "--fp16",
                "False",
            ]
            proc = subprocess.Popen(
                cmd_vc,
                cwd=str(SEED_VC_DIR),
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

            vc_wav = wav_files[0]
            if progress_cb:
                progress_cb("正在编码为 m4a 音频...", 0.90)

            tmp_m4a = ep_dir / "myvoice.m4a.tmp"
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
        "source": src_audio.name,
        "voice_mtime": voice_mtime,
        "updated_at": time.time(),
    }
    tmp_meta = ep_dir / "myvoice.meta.json.tmp"
    tmp_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_meta.replace(meta_path)

    if progress_cb:
        progress_cb("我的音色转换完成！", 1.0)
    return out_audio
