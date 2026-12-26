"""Offline English Speech-to-Text (Whisper) module using installed torch + transformers.

Automatically transcribes podcast/audio files that lack an official transcript,
using `openai/whisper-small.en` cached locally in `./models/whisper-small.en/`.
Uses 20ms RMS silence-valley chunking (21-29.5s windows) so words are never
chopped across Whisper's 30-second context boundary.
"""

from __future__ import annotations

import os
import re
import threading
from pathlib import Path
from typing import Callable, Optional

import numpy as np
import torch

SAMPLE_RATE = 16000
DEFAULT_WHISPER_MODEL = os.environ.get("WHISPER_MODEL", "openai/whisper-small.en").strip() or "openai/whisper-small.en"
MODELS_DIR = Path(__file__).parent / "models"

_WHISPER_CACHE: dict = {}
_WHISPER_LOCK = threading.Lock()

# Common Whisper hallucinations on pure music / near-silence segments
_HALLUCINATION_RE = re.compile(
    r"^(?:thank you(?:\s+for\s+(?:watching|listening))?\.?|"
    r"thanks\s+for\s+(?:watching|listening)\.?|"
    r"subscribe\.?|"
    r"you\.?|"
    r"bye\.?|"
    r"\[(?:music|applause|laughter|silence)\]|\((?:music|applause|laughter|silence)\))$",
    re.IGNORECASE,
)


def _model_local_dir(model_id: str) -> Path:
    slug = model_id.split("/")[-1].strip() or "whisper-small.en"
    slug = re.sub(r"[^A-Za-z0-9._\-]+", "_", slug)
    return MODELS_DIR / slug


def _select_device() -> tuple[torch.device, torch.dtype]:
    if torch.cuda.is_available():
        return torch.device("cuda"), torch.float16
    if getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
        # float32 on MPS avoids occasional half-precision NaN / attention kernel issues
        return torch.device("mps"), torch.float32
    return torch.device("cpu"), torch.float32


def _load_whisper(
    model_id: str = DEFAULT_WHISPER_MODEL,
    progress_cb: Optional[Callable[[str, float], None]] = None,
):
    with _WHISPER_LOCK:
        cached = _WHISPER_CACHE.get(model_id)
        if cached is not None:
            return cached

        from transformers import WhisperForConditionalGeneration, WhisperProcessor

        local_dir = _model_local_dir(model_id)
        device, dtype = _select_device()

        if local_dir.exists() and (local_dir / "config.json").exists():
            if progress_cb:
                progress_cb(f"正在加载本地 Whisper 模型 ({local_dir.name})...", 0.16)
            processor = WhisperProcessor.from_pretrained(str(local_dir))
            model = WhisperForConditionalGeneration.from_pretrained(str(local_dir), dtype=dtype)
        else:
            if progress_cb:
                progress_cb(f"首次使用：正在下载 Whisper 语音识别模型 ({model_id})...", 0.16)
            processor = WhisperProcessor.from_pretrained(model_id)
            model = WhisperForConditionalGeneration.from_pretrained(model_id, dtype=dtype)
            try:
                local_dir.mkdir(parents=True, exist_ok=True)
                processor.save_pretrained(str(local_dir))
                model.save_pretrained(str(local_dir))
            except Exception:
                pass

        model.to(device)
        model.eval()
        if getattr(model, "generation_config", None) is not None:
            model.generation_config.max_length = None
        bundle = (processor, model, device, dtype)
        _WHISPER_CACHE[model_id] = bundle
        return bundle


def _split_audio_at_valleys(
    samples: np.ndarray,
    sr: int = SAMPLE_RATE,
    min_chunk_s: float = 21.0,
    max_chunk_s: float = 29.2,
) -> list[tuple[int, int]]:
    """Split audio into <=30s chunks cut at lowest-energy silence valleys."""
    total = len(samples)
    if total == 0:
        return []
    max_len = int(max_chunk_s * sr)
    if total <= max_len:
        return [(0, total)]

    # Precompute 20ms frame RMS energy
    hop = int(0.02 * sr)  # 320 samples
    n_frames = max(1, total // hop)
    trimmed = samples[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(trimmed * trimmed, axis=1) + 1e-12)

    chunks: list[tuple[int, int]] = []
    pos = 0
    min_len = int(min_chunk_s * sr)

    while pos < total:
        if total - pos <= max_len:
            chunks.append((pos, total))
            break
        lo_frame = min(n_frames - 1, (pos + min_len) // hop)
        hi_frame = min(n_frames - 1, (pos + max_len) // hop)
        if hi_frame > lo_frame:
            # Smooth over 5 frames (100ms) to pick genuine pauses, not single zero-crossings
            seg = rms[lo_frame : hi_frame + 1]
            if len(seg) >= 5:
                kernel = np.ones(5, dtype=np.float32) / 5.0
                smooth = np.convolve(seg, kernel, mode="same")
                best_rel = int(np.argmin(smooth))
            else:
                best_rel = int(np.argmin(seg))
            cut = (lo_frame + best_rel) * hop
        else:
            cut = pos + max_len
        cut = max(pos + sr, min(total, cut))
        chunks.append((pos, cut))
        pos = cut

    return chunks


def _group_sentences_to_turns(raw_texts: list[str], speaker: str = "") -> list[dict]:
    """Merge transcribed chunk strings into clean, well-punctuated spoken turns."""
    joined = " ".join(t.strip() for t in raw_texts if t and t.strip())
    joined = re.sub(r"\s+", " ", joined).strip()
    if not joined:
        return []

    # Split into sentences at . ! ? followed by space + uppercase/quote
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z\"'\(\[])", joined)
    sentences = [s.strip() for s in sentences if s.strip()]
    if not sentences:
        sentences = [joined]

    turns: list[dict] = []
    buf: list[str] = []
    word_acc = 0
    for sent in sentences:
        wc = len(sent.split())
        if buf and (word_acc + wc > 55 or len(buf) >= 3):
            block = " ".join(buf).strip()
            turns.append(
                {
                    "speaker": speaker,
                    "text": block,
                    "spoken_text": block,
                    "is_cue": False,
                }
            )
            buf = [sent]
            word_acc = wc
        else:
            buf.append(sent)
            word_acc += wc

    if buf:
        block = " ".join(buf).strip()
        turns.append(
            {
                "speaker": speaker,
                "text": block,
                "spoken_text": block,
                "is_cue": False,
            }
        )
    return turns


def transcribe_audio_to_turns(
    audio_path: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
    prog_start: float = 0.16,
    prog_end: float = 0.44,
    model_id: str = DEFAULT_WHISPER_MODEL,
) -> list[dict]:
    """Decode audio and transcribe English speech locally with Whisper."""
    from aligner import load_audio_16k

    if progress_cb:
        progress_cb("正在解码音频准备本地 Whisper 识别...", prog_start)

    samples = load_audio_16k(audio_path)
    if len(samples) < SAMPLE_RATE // 4:
        raise ValueError("音频过短，无法进行语音识别")

    processor, model, device, dtype = _load_whisper(model_id=model_id, progress_cb=progress_cb)
    chunks = _split_audio_at_valleys(samples, SAMPLE_RATE)
    total_chunks = max(1, len(chunks))

    # Build generation kwargs (english-only `.en` models don't take language/task tokens)
    is_en_only = model_id.lower().endswith(".en")
    gen_kwargs: dict = {
        "max_new_tokens": 224,
        "no_repeat_ngram_size": 4,
    }
    if not is_en_only:
        gen_kwargs["language"] = "en"
        gen_kwargs["task"] = "transcribe"

    raw_texts: list[str] = []
    with torch.no_grad():
        for idx, (s0, s1) in enumerate(chunks):
            seg = samples[s0:s1]
            seg_rms = float(np.sqrt(np.mean(seg * seg) + 1e-12))
            if seg_rms < 0.0015:
                continue

            feats = processor(
                seg,
                sampling_rate=SAMPLE_RATE,
                return_tensors="pt",
            ).input_features.to(device=device, dtype=dtype)

            pred_ids = model.generate(feats, **gen_kwargs)
            text = processor.batch_decode(pred_ids, skip_special_tokens=True)[0]
            text = re.sub(r"\s+", " ", text).strip()

            # Drop near-silent music hallucinations
            if not text or (seg_rms < 0.012 and _HALLUCINATION_RE.match(text)):
                continue
            raw_texts.append(text)

            if progress_cb:
                frac = prog_start + (prog_end - prog_start) * ((idx + 1) / total_chunks)
                pct = int(round(((idx + 1) / total_chunks) * 100))
                progress_cb(
                    f"正在本地 Whisper 识别字幕 ({pct}% · {idx + 1}/{total_chunks})...",
                    frac,
                )

    # Free GPU scratch memory before wav2vec2 forced alignment runs
    try:
        if device.type == "cuda":
            torch.cuda.empty_cache()
        elif device.type == "mps" and hasattr(torch, "mps"):
            torch.mps.empty_cache()
    except Exception:
        pass

    turns = _group_sentences_to_turns(raw_texts)
    if not turns:
        raise ValueError("Whisper 未能从该音频中识别出有效英文语音")
    return turns
