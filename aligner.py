"""Acoustic Forced Alignment & Prosody Analysis Engine.

Pipeline:
1. Decode MP3 -> 16 kHz mono float32 audio via ffmpeg.
2. Run `facebook/wav2vec2-base-960h` (on Apple Silicon MPS if available) in
   overlapping 30s windows to obtain 50 Hz (20 ms) CTC log-probabilities.
3. Stage A (Coarse Anchors): Greedy-decode wav2vec2 emissions and align to
   normalized NPR transcript words via sequence matching, producing monotonic
   anchors robust to music beds, soundbites, crosstalk, and minor edits.
4. Stage B (Fine Alignment): Run exact character-level Viterbi CTC forced
   alignment inside each anchored window to recover per-word and per-character
   timestamps.
5. Syllable & Duration Analysis: Segment words into syllables (pyphen + vowel
   fallback), refine acoustic word bounds with energy envelope, and compute
   per-syllable / per-character relative duration ratios.
6. Praat Pitch (F0) & Loudness: Extract 10 ms F0 and intensity contours via
   `praat-parselmouth`, clean octave jumps, compute speaker-adaptive median F0
   baselines in semitones, interpolate smoothly across unvoiced consonants, and
   sample exact pitch contours onto every character.
7. Group words into natural 1-2 line display segments and export `prosody.json`.
"""

from __future__ import annotations

import difflib
import json
import math
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Callable, Optional

import numpy as np
import parselmouth
import pyphen
import torch
from scipy.ndimage import gaussian_filter1d, median_filter
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

MODEL_ID = "facebook/wav2vec2-base-960h"
LOCAL_MODEL_DIR = Path(__file__).parent / "models" / "wav2vec2-base-960h"
SAMPLE_RATE = 16000
VOWELS = set("aeiouyAEIOUY")

_MODEL_CACHE: dict = {}
_HYPHENATOR = pyphen.Pyphen(lang="en_US")


# ---------------------------------------------------------------------------
# English Speech Normalization (for CTC alignment against spoken audio)
# ---------------------------------------------------------------------------

_ONES = [
    "", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE",
    "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN",
    "SEVENTEEN", "EIGHTEEN", "NINETEEN",
]
_TENS = [
    "", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY",
]
_ORDINAL_MAP = {
    1: "FIRST", 2: "SECOND", 3: "THIRD", 4: "FOURTH", 5: "FIFTH",
    6: "SIXTH", 7: "SEVENTH", 8: "EIGHTH", 9: "NINTH", 10: "TENTH",
    11: "ELEVENTH", 12: "TWELFTH", 13: "THIRTEENTH", 14: "FOURTEENTH",
    15: "FIFTEENTH", 16: "SIXTEENTH", 17: "SEVENTEENTH", 18: "EIGHTEENTH",
    19: "NINETEENTH", 20: "TWENTIETH", 30: "THIRTIETH", 40: "FORTIETH",
    50: "FIFTIETH", 60: "SIXTIETH", 70: "SEVENTIETH", 80: "EIGHTIETH",
    90: "NINETIETH",
}
_ABBREV_MAP = {
    "MR": "MISTER",
    "MRS": "MISSUS",
    "MS": "MIZ",
    "DR": "DOCTOR",
    "ST": "SAINT",
    "JR": "JUNIOR",
    "SR": "SENIOR",
    "VS": "VERSUS",
    "ETC": "ET CETERA",
    "OK": "OKAY",
    "U.S": "U S",
    "U.S.A": "U S A",
}


def _int_to_words(n: int) -> str:
    if n == 0:
        return "ZERO"
    if n < 0:
        return "MINUS " + _int_to_words(-n)
    parts: list[str] = []
    if n >= 1_000_000_000:
        parts.append(_int_to_words(n // 1_000_000_000) + " BILLION")
        n %= 1_000_000_000
    if n >= 1_000_000:
        parts.append(_int_to_words(n // 1_000_000) + " MILLION")
        n %= 1_000_000
    if n >= 1000:
        parts.append(_int_to_words(n // 1000) + " THOUSAND")
        n %= 1000
    if n >= 100:
        parts.append(_ONES[n // 100] + " HUNDRED")
        n %= 100
    if n >= 20:
        ten = _TENS[n // 10]
        one = _ONES[n % 10]
        parts.append(f"{ten} {one}".strip())
    elif n > 0:
        parts.append(_ONES[n])
    return " ".join(parts)


def _number_str_to_words(num_str: str) -> str:
    clean = num_str.replace(",", "")
    if clean == "911":
        return "NINE ONE ONE"
    if clean == "411":
        return "FOUR ONE ONE"
    if "." in clean:
        left, right = clean.split(".", 1)
        left_w = _int_to_words(int(left)) if left.isdigit() else ""
        right_w = " ".join(_ONES[int(d)] if d != "0" else "ZERO" for d in right if d.isdigit())
        return f"{left_w} POINT {right_w}".strip()
    if not clean.isdigit():
        return ""
    val = int(clean)
    # 4-digit years like 1998, 2022, 2026
    if len(clean) == 4 and 1900 <= val <= 2099:
        hi = val // 100
        lo = val % 100
        if lo == 0:
            if hi == 20:
                return "TWO THOUSAND"
            return f"{_int_to_words(hi)} HUNDRED"
        if hi == 20 and lo < 10:
            return f"TWO THOUSAND {_int_to_words(lo)}"
        if lo < 10:
            return f"{_int_to_words(hi)} OH {_int_to_words(lo)}"
        return f"{_int_to_words(hi)} {_int_to_words(lo)}"
    return _int_to_words(val)


def normalize_word_for_ctc(raw_word: str) -> list[str]:
    """Convert a display word into 0+ uppercase CTC token words (A-Z and ')."""
    w = raw_word.strip()
    if not w:
        return []

    # Strip surrounding quotes/brackets/punctuation
    w_core = re.sub(r"^[^A-Za-z0-9$]+|[^A-Za-z0-9%]+$", "", w)
    if not w_core:
        return []

    # Currency e.g. $55 or $1,200
    m = re.match(r"^\$([\d,]+(?:\.\d+)?)$", w_core)
    if m:
        spoken = _number_str_to_words(m.group(1))
        return (spoken + " DOLLARS").split()

    # Percentage e.g. 50%
    m = re.match(r"^([\d,]+(?:\.\d+)?)%$", w_core)
    if m:
        spoken = _number_str_to_words(m.group(1))
        return (spoken + " PERCENT").split()

    # Ordinals e.g. 1st, 2nd, 23rd
    m = re.match(r"^(\d+)(?:st|nd|rd|th)$", w_core, re.IGNORECASE)
    if m:
        val = int(m.group(1))
        if val in _ORDINAL_MAP:
            return [_ORDINAL_MAP[val]]
        if val < 100:
            hi = (val // 10) * 10
            lo = val % 10
            return f"{_TENS[hi // 10]} {_ORDINAL_MAP.get(lo, _ONES[lo])}".split()
        return _int_to_words(val).split()

    # Decades e.g. 1990s, 80s
    m = re.match(r"^(\d+)s$", w_core, re.IGNORECASE)
    if m:
        spoken = _number_str_to_words(m.group(1))
        if spoken.endswith("Y"):
            spoken = spoken[:-1] + "IES"
        else:
            spoken = spoken + "S"
        return spoken.split()

    # Pure numbers (possibly with commas or decimal)
    if re.match(r"^[\d,]+(?:\.\d+)?$", w_core):
        spoken = _number_str_to_words(w_core)
        return spoken.split()

    # Abbreviations
    upper = w_core.upper().rstrip(".")
    if upper in _ABBREV_MAP:
        return _ABBREV_MAP[upper].split()

    # Split hyphenated / slashed words (e.g. anti-swatting -> ANTI SWATTING)
    parts = re.split(r"[-/—–]+", w_core)
    tokens: list[str] = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if re.match(r"^[\d,]+(?:\.\d+)?$", p):
            tokens.extend(_number_str_to_words(p).split())
            continue
        # Normalize fancy apostrophes
        p = p.replace("’", "'").replace("‘", "'")
        cleaned = re.sub(r"[^A-Za-z']", "", p).upper()
        cleaned = cleaned.strip("'")
        if cleaned:
            tokens.append(cleaned)
    return tokens


# ---------------------------------------------------------------------------
# Syllabification
# ---------------------------------------------------------------------------

def syllabify_word(display_word: str) -> list[int]:
    """Return a syllable index (0, 1, 2, ...) for each character in display_word.

    Uses pyphen's English hyphenation dictionary with a clean vowel-cluster
    fallback so every letter maps cleanly to a syllable.
    """
    n = len(display_word)
    if n == 0:
        return []

    # Extract core letters range (leading/trailing punctuation attaches to adjacent syllable)
    letter_indices = [i for i, ch in enumerate(display_word) if ch.isalpha()]
    if not letter_indices:
        return [0] * n

    first_l, last_l = letter_indices[0], letter_indices[-1]
    core = display_word[first_l : last_l + 1]

    # Split on hyphens first
    segments = re.split(r"([-—–])", core)
    syl_ids_core: list[int] = []
    cur_syl = 0

    for seg in segments:
        if not seg:
            continue
        if seg in "-—–":
            syl_ids_core.append(max(0, cur_syl - 1))
            continue

        # Handle apostrophes inside contractions (e.g., "what's", "you're", "didn't")
        clean_alpha = re.sub(r"[^A-Za-z]", "", seg)
        if len(clean_alpha) <= 3:
            syl_ids_core.extend([cur_syl] * len(seg))
            cur_syl += 1
            continue

        hyphenated = _HYPHENATOR.inserted(seg, hyphen="\u00ad")
        parts = [p for p in hyphenated.split("\u00ad") if p]

        # If pyphen didn't split a clearly multi-syllable word, apply vowel-nucleus fallback
        if len(parts) == 1 and len(clean_alpha) >= 5:
            parts = _fallback_syllabify(seg)

        for part in parts:
            syl_ids_core.extend([cur_syl] * len(part))
            cur_syl += 1

    # Pad leading/trailing punctuation
    result = [0] * n
    for idx in range(first_l):
        result[idx] = syl_ids_core[0] if syl_ids_core else 0
    for offset, sid in enumerate(syl_ids_core):
        if first_l + offset < n:
            result[first_l + offset] = sid
    last_sid = syl_ids_core[-1] if syl_ids_core else 0
    for idx in range(last_l + 1, n):
        result[idx] = last_sid
    return result


def _fallback_syllabify(word: str) -> list[str]:
    """Simple English vowel-cluster syllabifier when pyphen returns 1 chunk."""
    # Find vowel clusters (ignoring silent trailing 'e')
    lower = word.lower()
    clusters: list[tuple[int, int]] = []
    i = 0
    while i < len(lower):
        if lower[i] in "aeiouy":
            j = i
            while j < len(lower) and lower[j] in "aeiouy":
                j += 1
            clusters.append((i, j))
            i = j
        else:
            i += 1
    # Drop silent trailing 'e'
    if (
        len(clusters) > 1
        and clusters[-1][0] == len(lower) - 1
        and lower[-1] == "e"
        and (len(lower) < 2 or lower[-2] != "l")
    ):
        clusters.pop()

    if len(clusters) <= 1:
        return [word]

    # Split between consecutive vowel clusters (put single consonant with next syllable)
    cuts = [0]
    for k in range(len(clusters) - 1):
        end_v1 = clusters[k][1]
        start_v2 = clusters[k + 1][0]
        gap = start_v2 - end_v1
        if gap <= 1:
            cut = end_v1
        else:
            cut = end_v1 + gap // 2
        cuts.append(cut)
    cuts.append(len(word))
    return [word[cuts[k] : cuts[k + 1]] for k in range(len(cuts) - 1) if cuts[k] < cuts[k + 1]]


# ---------------------------------------------------------------------------
# Audio Loading & Wav2Vec2 Emissions
# ---------------------------------------------------------------------------

def _resolve_ffmpeg_exe() -> str:
    """Find ffmpeg on PATH, or fall back to bundled imageio-ffmpeg binary."""
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError(
            "未找到 ffmpeg，请安装 ffmpeg 或运行 pip install imageio-ffmpeg"
        ) from exc


def load_audio_16k(audio_path: Path) -> np.ndarray:
    """Decode any audio file to 16 kHz mono float32 numpy array via ffmpeg."""
    ffmpeg_exe = _resolve_ffmpeg_exe()
    cmd = [
        ffmpeg_exe,
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(audio_path),
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        "-f",
        "f32le",
        "pipe:1",
    ]
    proc = subprocess.run(cmd, capture_output=True, check=True)
    samples = np.frombuffer(proc.stdout, dtype=np.float32).copy()
    if samples.size == 0:
        raise RuntimeError(f"ffmpeg decoded empty audio from {audio_path}")
    return samples


def _get_wav2vec2(progress_cb: Optional[Callable[[str, float], None]] = None):
    if "model" in _MODEL_CACHE:
        return _MODEL_CACHE["processor"], _MODEL_CACHE["model"], _MODEL_CACHE["device"]

    if progress_cb:
        progress_cb("正在加载本地语音对齐模型 (wav2vec2)...", 0.34)

    if torch.cuda.is_available():
        device = "cuda"
    elif torch.backends.mps.is_available():
        device = "mps"
    else:
        device = "cpu"

    if (LOCAL_MODEL_DIR / "config.json").exists():
        model_source = str(LOCAL_MODEL_DIR)
        local_only = True
    else:
        model_source = MODEL_ID
        local_only = False

    processor = Wav2Vec2Processor.from_pretrained(
        model_source, local_files_only=local_only
    )
    model = Wav2Vec2ForCTC.from_pretrained(
        model_source, local_files_only=local_only
    )
    model.eval()
    model.to(device)

    _MODEL_CACHE["processor"] = processor
    _MODEL_CACHE["model"] = model
    _MODEL_CACHE["device"] = device
    return processor, model, device


def compute_ctc_emissions(
    samples: np.ndarray,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> tuple[np.ndarray, dict[str, int], float]:
    """Compute full-audio log-softmax CTC emission matrix `(T, V)` in chunks.

    Returns `(emissions_np, vocab_dict, frame_duration_sec)`.
    """
    processor, model, device = _get_wav2vec2(progress_cb)
    vocab = processor.tokenizer.get_vocab()

    chunk_sec = 30.0
    pad_sec = 2.0
    chunk_samples = int(chunk_sec * SAMPLE_RATE)
    pad_samples = int(pad_sec * SAMPLE_RATE)
    stride_samples = 320  # wav2vec2 conv feature extractor exact stride (20 ms)

    total_samples = len(samples)
    total_chunks = max(1, math.ceil(total_samples / chunk_samples))
    emission_parts: list[np.ndarray] = []

    with torch.inference_mode():
        for idx in range(total_chunks):
            core_start = idx * chunk_samples
            core_end = min(total_samples, core_start + chunk_samples)

            win_start = max(0, core_start - pad_samples)
            win_end = min(total_samples, core_end + pad_samples)
            wav_chunk = samples[win_start:win_end]

            # Normalize chunk waveform (zero-mean, unit-variance as wav2vec2 expects)
            mean = float(wav_chunk.mean())
            std = float(wav_chunk.std())
            if std > 1e-6:
                wav_norm = (wav_chunk - mean) / std
            else:
                wav_norm = wav_chunk - mean

            inputs = torch.from_numpy(wav_norm).unsqueeze(0).to(device)
            logits = model(inputs).logits[0]  # (T_win, V)
            log_probs = torch.log_softmax(logits, dim=-1).cpu().numpy()

            # Slice back to the exact non-overlapping core region
            left_trim = int(round((core_start - win_start) / stride_samples))
            expected_frames = int(round((core_end - core_start) / stride_samples))
            right_end = min(log_probs.shape[0], left_trim + expected_frames)
            if idx == total_chunks - 1:
                sliced = log_probs[left_trim:]
            else:
                sliced = log_probs[left_trim:right_end]
            emission_parts.append(sliced)

            if progress_cb:
                frac = 0.36 + 0.30 * ((idx + 1) / total_chunks)
                progress_cb(
                    f"正在提取声学帧特征 ({idx + 1}/{total_chunks})...", frac
                )

    emissions = np.concatenate(emission_parts, axis=0).astype(np.float32)
    frame_dur = (total_samples / SAMPLE_RATE) / max(1, emissions.shape[0])
    return emissions, vocab, frame_dur


# ---------------------------------------------------------------------------
# Stage A: Greedy Decode + Anchor Matching
# ---------------------------------------------------------------------------

def greedy_decode_words(
    emissions: np.ndarray, vocab: dict[str, int]
) -> list[tuple[str, int, int]]:
    """Fast CTC greedy decode -> list of (WORD, start_frame, end_frame)."""
    id_to_char = {v: k for k, v in vocab.items()}
    blank_id = vocab.get("<pad>", 0)
    delim_id = vocab.get("|", 4)

    pred_ids = np.argmax(emissions, axis=-1)
    words: list[tuple[str, int, int]] = []

    cur_chars: list[str] = []
    word_start = -1
    word_end = -1
    prev_id = -1

    for t, tok in enumerate(pred_ids):
        tok_int = int(tok)
        if tok_int == prev_id:
            if tok_int != blank_id and tok_int != delim_id and word_start != -1:
                word_end = t + 1
            continue
        prev_id = tok_int

        if tok_int == blank_id:
            continue
        if tok_int == delim_id:
            if cur_chars:
                words.append(("".join(cur_chars), word_start, word_end))
                cur_chars = []
                word_start = -1
                word_end = -1
            continue

        ch = id_to_char.get(tok_int, "")
        if len(ch) == 1 and (ch.isalpha() or ch == "'"):
            if word_start == -1:
                word_start = t
            word_end = t + 1
            cur_chars.append(ch)

    if cur_chars:
        words.append(("".join(cur_chars), word_start, word_end))

    return words


def find_anchors(
    ref_tokens: list[str],
    asr_words: list[tuple[str, int, int]],
    total_frames: int,
) -> list[tuple[int, int, int]]:
    """Find reliable monotonic anchors mapping ref_token_idx -> (frame_start, frame_end).

    Returns a sorted list of `(ref_idx, frame_start, frame_end)`.
    """
    asr_strs = [w[0] for w in asr_words]
    matcher = difflib.SequenceMatcher(None, ref_tokens, asr_strs, autojunk=False)
    blocks = matcher.get_matching_blocks()

    anchors: list[tuple[int, int, int]] = []
    for a, b, size in blocks:
        if size == 0:
            continue
        # Keep multi-word exact matches or distinctive single words (>= 5 chars)
        if size >= 2 or (size == 1 and len(ref_tokens[a]) >= 5):
            for k in range(size):
                _, f0, f1 = asr_words[b + k]
                anchors.append((a + k, f0, f1))

    # Enforce strict monotonicity in both ref index and frame index
    filtered: list[tuple[int, int, int]] = []
    for ref_i, f0, f1 in anchors:
        if filtered:
            prev_i, prev_f0, _ = filtered[-1]
            if ref_i <= prev_i or f0 < prev_f0:
                continue
        filtered.append((ref_i, f0, f1))

    return filtered


# ---------------------------------------------------------------------------
# Stage B: Exact Character-Level Viterbi CTC Forced Alignment
# ---------------------------------------------------------------------------

def viterbi_ctc_align(
    window_emissions: np.ndarray,
    token_ids: list[int],
    blank_id: int = 0,
) -> Optional[list[tuple[int, int, float]]]:
    """Exact Viterbi CTC forced alignment on a `(T, V)` log-prob matrix.

    Returns a list of `(start_frame, end_frame, avg_log_prob)` for each
    element in `token_ids` (relative to `window_emissions`), or `None` if
    `window_emissions` is too short for `token_ids`.
    """
    T = window_emissions.shape[0]
    L = len(token_ids)
    if L == 0 or T == 0:
        return []

    # Expanded CTC state sequence: [blank, tok_0, blank, tok_1, ..., blank]
    S = 2 * L + 1
    ext_tokens = np.full(S, blank_id, dtype=np.int32)
    ext_tokens[1::2] = token_ids

    # Minimum frames needed to emit all tokens (with required blanks between identical adjacent tokens)
    min_frames = L + sum(
        1 for i in range(1, L) if token_ids[i] == token_ids[i - 1]
    )
    if T < min_frames:
        return None

    # Pre-check which states can skip from s-2 -> s (allowed when ext_tokens[s] != blank and != ext_tokens[s-2])
    can_skip = np.zeros(S, dtype=bool)
    for s in range(2, S):
        if ext_tokens[s] != blank_id and ext_tokens[s] != ext_tokens[s - 2]:
            can_skip[s] = True

    NEG_INF = -1e30
    dp = np.full(S, NEG_INF, dtype=np.float64)
    backptr = np.zeros((T, S), dtype=np.int8)  # 0: stay (s), 1: step (s-1), 2: skip (s-2)

    dp[0] = float(window_emissions[0, ext_tokens[0]])
    if S > 1:
        dp[1] = float(window_emissions[0, ext_tokens[1]])

    idx_all = np.arange(S)
    skip_indices = np.where(can_skip)[0]

    for t in range(1, T):
        emit = window_emissions[t, ext_tokens]  # (S,)
        prev = dp

        # Option 0: stay at s
        best = prev.copy()
        bp = np.zeros(S, dtype=np.int8)

        # Option 1: advance from s-1 -> s
        step_scores = prev[:-1]
        better_step = step_scores > best[1:]
        best[1:] = np.where(better_step, step_scores, best[1:])
        bp[1:] = np.where(better_step, 1, bp[1:])

        # Option 2: skip blank from s-2 -> s (only where can_skip[s])
        if skip_indices.size > 0:
            skip_scores = prev[skip_indices - 2]
            better_skip = skip_scores > best[skip_indices]
            best[skip_indices] = np.where(
                better_skip, skip_scores, best[skip_indices]
            )
            bp[skip_indices] = np.where(better_skip, 2, bp[skip_indices])

        dp = best + emit
        backptr[t] = bp

    # End in either final blank (S-1) or final token (S-2)
    cur_s = S - 1 if dp[S - 1] >= dp[S - 2] else S - 2
    if dp[cur_s] <= NEG_INF / 2:
        return None

    # Backtrack state path
    path = np.empty(T, dtype=np.int32)
    for t in range(T - 1, -1, -1):
        path[t] = cur_s
        move = int(backptr[t, cur_s])
        if t > 0:
            cur_s -= move

    # Extract frame span for each non-blank state (odd indices 1, 3, 5, ...)
    spans: list[tuple[int, int, float]] = []
    for k in range(L):
        state = 2 * k + 1
        frames = np.where(path == state)[0]
        if frames.size == 0:
            # Should not happen in valid Viterbi path, safeguard
            f0 = spans[-1][1] if spans else 0
            spans.append((f0, min(T, f0 + 1), -5.0))
        else:
            f0 = int(frames[0])
            f1 = int(frames[-1]) + 1
            score = float(window_emissions[frames, token_ids[k]].mean())
            spans.append((f0, f1, score))

    return spans


def align_transcript_to_emissions(
    display_words: list[dict],
    emissions: np.ndarray,
    vocab: dict[str, int],
    frame_dur: float,
    samples: Optional[np.ndarray] = None,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> list[dict]:
    """Align every display word + character to exact audio timestamps."""
    blank_id = vocab.get("<pad>", 0)
    delim_id = vocab.get("|", 4)
    T = emissions.shape[0]

    # Precompute 20ms frame-aligned RMS energy (dB) matching CTC frames for exact onset/offset trimming
    frame_db: Optional[np.ndarray] = None
    if samples is not None and samples.size > 0:
        hop_s = max(1, int(round(frame_dur * SAMPLE_RATE)))
        n_f = min(T, samples.size // hop_s)
        if n_f > 0:
            trimmed = samples[: n_f * hop_s].reshape(n_f, hop_s)
            rms = np.sqrt(np.mean(trimmed * trimmed, axis=1) + 1e-10)
            frame_db = np.full(T, -90.0, dtype=np.float32)
            frame_db[:n_f] = 20.0 * np.log10(rms)

    # Flatten display words into normalized CTC tokens
    # Each entry: (norm_word, display_word_idx)
    ref_flat: list[tuple[str, int]] = []
    for w_idx, w in enumerate(display_words):
        norm_list = normalize_word_for_ctc(w["text"])
        w["norm_tokens"] = norm_list
        for tok in norm_list:
            ref_flat.append((tok, w_idx))

    if not ref_flat:
        raise ValueError("Transcript has no alignable words.")

    if progress_cb:
        progress_cb("正在定位全局语义锚点...", 0.68)

    asr_words = greedy_decode_words(emissions, vocab)
    ref_strs = [r[0] for r in ref_flat]
    anchors = find_anchors(ref_strs, asr_words, T)

    # Build alignment segments between sparse anchors (aim for ~12-25 tokens per Viterbi window
    # so alignment is both ultra-fast and locally anchored against drift!)
    selected_anchors: list[tuple[int, int, int]] = []
    if anchors:
        selected_anchors.append(anchors[0])
        for anc in anchors[1:]:
            if anc[0] - selected_anchors[-1][0] >= 12:
                selected_anchors.append(anc)
        if selected_anchors[-1][0] != anchors[-1][0]:
            selected_anchors.append(anchors[-1])

    # Build segment list: (ref_start_idx, ref_end_idx, frame_start, frame_end)
    segments: list[tuple[int, int, int, int]] = []
    N_ref = len(ref_flat)
    if not selected_anchors:
        segments.append((0, N_ref, 0, T))
    else:
        first_r, first_f0, first_f1 = selected_anchors[0]
        if first_r > 0:
            # Give generous lead-in before first anchor
            est_lead = max(150, first_r * 25)
            segments.append((0, first_r, max(0, first_f0 - est_lead), min(T, first_f0 + 10)))

        for k in range(len(selected_anchors) - 1):
            r_a, fa0, _ = selected_anchors[k]
            r_b, fb0, fb1 = selected_anchors[k + 1]
            # Include anchor a at start, stop right before anchor b
            win_f0 = max(0, fa0 - 8)
            win_f1 = min(T, fb0 + 8)
            segments.append((r_a, r_b, win_f0, win_f1))

        last_r, last_f0, last_f1 = selected_anchors[-1]
        remaining = N_ref - last_r
        est_tail = max(150, remaining * 25)
        segments.append((last_r, N_ref, max(0, last_f0 - 8), min(T, last_f1 + est_tail)))

    if progress_cb:
        progress_cb("正在执行音节与字母级强制对齐 (Viterbi CTC)...", 0.72)

    # Run character-level Viterbi CTC alignment inside each segment
    # Store per-ref-token character spans AND '|' word-delimiter boundaries
    ref_char_alignments: list[Optional[list[tuple[str, int, int]]]] = [None] * N_ref
    ref_delim_before: list[Optional[tuple[int, int]]] = [None] * N_ref
    ref_delim_after: list[Optional[tuple[int, int]]] = [None] * N_ref

    for seg_idx, (r0, r1, f0, f1) in enumerate(segments):
        if r0 >= r1:
            continue
        seg_tokens = ref_strs[r0:r1]

        # Build CTC char sequence separated by word delimiter '|'
        ctc_ids: list[int] = []
        char_map: list[tuple[int, str]] = []  # (local_token_idx, char) or (-(prev_lt + 1), '|')
        for lt_idx, tok in enumerate(seg_tokens):
            if lt_idx > 0:
                ctc_ids.append(delim_id)
                char_map.append((-lt_idx, "|"))  # delim between lt_idx-1 and lt_idx
            for ch in tok:
                cid = vocab.get(ch)
                if cid is not None:
                    ctc_ids.append(cid)
                    char_map.append((lt_idx, ch))

        win_f0 = max(0, min(f0, T - 1))
        win_f1 = max(win_f0 + 1, min(f1, T))
        win_em = emissions[win_f0:win_f1]

        spans = viterbi_ctc_align(win_em, ctc_ids, blank_id=blank_id)

        if spans is None:
            # Retry once with slightly wider window if segment was cramped
            pad = max(25, len(ctc_ids))
            win_f0 = max(0, win_f0 - pad)
            win_f1 = min(T, win_f1 + pad)
            spans = viterbi_ctc_align(emissions[win_f0:win_f1], ctc_ids, blank_id=blank_id)

        if spans is not None:
            per_tok: list[list[tuple[str, int, int]]] = [[] for _ in range(r1 - r0)]
            for (lt_idx, ch), (sf0, sf1, _score) in zip(char_map, spans):
                if lt_idx >= 0:
                    per_tok[lt_idx].append((ch, win_f0 + sf0, win_f0 + sf1))
                else:
                    # Delimiter between (prev_lt = -lt_idx - 1) and (next_lt = -lt_idx)
                    next_lt = -lt_idx
                    prev_lt = next_lt - 1
                    d_span = (win_f0 + sf0, win_f0 + sf1)
                    if 0 <= prev_lt < (r1 - r0):
                        ref_delim_after[r0 + prev_lt] = d_span
                    if 0 <= next_lt < (r1 - r0):
                        ref_delim_before[r0 + next_lt] = d_span
            for lt_idx in range(r1 - r0):
                ref_char_alignments[r0 + lt_idx] = per_tok[lt_idx]
        else:
            # Linear fallback for severely mismatched / inaudible span
            total_chars = max(1, sum(len(t) for t in seg_tokens))
            cur_f = float(win_f0)
            step = max(0.5, (win_f1 - win_f0) / total_chars)
            for lt_idx, tok in enumerate(seg_tokens):
                c_list = []
                for ch in tok:
                    cf0 = int(round(cur_f))
                    cur_f += step
                    cf1 = max(cf0 + 1, int(round(cur_f)))
                    c_list.append((ch, cf0, cf1))
                ref_char_alignments[r0 + lt_idx] = c_list

    # Group aligned ref tokens back onto each display word
    word_to_ref_indices: dict[int, list[int]] = {}
    for ref_i, (_tok, w_idx) in enumerate(ref_flat):
        word_to_ref_indices.setdefault(w_idx, []).append(ref_i)

    # First pass: assign raw word & character onset times from CTC spikes + '|' delimiters
    for w_idx, w in enumerate(display_words):
        ref_indices = word_to_ref_indices.get(w_idx, [])
        all_ctc_chars: list[tuple[str, int, int]] = []
        for ri in ref_indices:
            ca = ref_char_alignments[ri]
            if ca:
                all_ctc_chars.extend(ca)
        w["_ctc_chars"] = all_ctc_chars
        w["_delim_before"] = ref_delim_before[ref_indices[0]] if ref_indices else None
        w["_delim_after"] = ref_delim_after[ref_indices[-1]] if ref_indices else None

    # Handle any display words with 0 CTC tokens (e.g., standalone punctuation)
    # and recover true acoustic word onsets for word-initial vowels/continuants
    # (where wav2vec2 CTC emits its first letter spike near the END of the initial vowel
    #  while the preceding '|' delimiter marks the true acoustic word boundary).
    last_end_f = 0
    for w_idx, w in enumerate(display_words):
        ctc = w["_ctc_chars"]
        if ctc:
            f0 = ctc[0][1]
            spike_end = ctc[-1][2]
            if len(ctc) >= 2:
                gap0 = ctc[1][1] - ctc[0][2]
                if gap0 > 12:  # > 240 ms dead gap after very first letter
                    f0 = max(f0, ctc[1][1] - 6)

            # Recover true onset between preceding '|' delimiter (or previous word's spike end
            # on segment boundaries) and first char CTC spike
            delim_b = w["_delim_before"]
            if delim_b is not None:
                bound_lo = delim_b[1]
            elif w_idx > 0:
                bound_lo = display_words[w_idx - 1]["raw_f1"] + 1
            else:
                bound_lo = 0

            if bound_lo < f0:
                lo = max(bound_lo, f0 - 12)  # at most 240ms lookback
                if frame_db is not None and f0 < T:
                    peak_db = float(np.max(frame_db[max(lo, f0 - 1) : min(T, f0 + 2)]))
                    if peak_db > -45.0:
                        best_f0 = f0
                        for k in range(f0 - 1, lo - 1, -1):
                            cur_db = float(frame_db[k])
                            # Stop at silence or clear inter-word acoustic valley
                            if cur_db < max(-46.0, peak_db - 18.0):
                                break
                            if k > lo and cur_db < peak_db - 9.0 and float(frame_db[k - 1]) > cur_db + 2.0:
                                break
                            # When no '|' delimiter is available, stop at any clear local dip (< peak - 11 dB)
                            if delim_b is None and cur_db < peak_db - 11.0:
                                break
                            best_f0 = k
                        f0 = best_f0
                elif delim_b is not None and f0 - bound_lo <= 6:
                    f0 = bound_lo

            w["raw_f0"] = max(0, f0)
            w["raw_f1"] = max(w["raw_f0"] + 1, spike_end)
            last_end_f = max(last_end_f, w["raw_f1"])
        else:
            w["raw_f0"] = last_end_f
            w["raw_f1"] = last_end_f + 1

    # Convert CTC spikes into continuous character & word intervals!
    # Pass 2: bound each word's end cleanly at '|' delimiter / next word's true onset
    # so trailing vowels never bleed into the next word's opening syllable.
    for w_idx, w in enumerate(display_words):
        ctc = w["_ctc_chars"]
        next_f0 = (
            display_words[w_idx + 1]["raw_f0"]
            if w_idx + 1 < len(display_words)
            else T
        )
        if ctc:
            f0 = w["raw_f0"]
            spike_end = ctc[-1][2]
            max_tail = int(round(0.22 / frame_dur))

            # Prefer the exact '|' delimiter start as the upper bound for word end
            delim_a = w["_delim_after"]
            if delim_a is not None and delim_a[0] >= spike_end:
                # Allow 1 frame into the delimiter transition, never crossing next word's onset
                delim_bound = min(next_f0, delim_a[0] + 1)
                word_f1 = max(spike_end, min(delim_bound, spike_end + max_tail))
            else:
                word_f1 = max(spike_end, min(next_f0, spike_end + max_tail))
                # If no '|' delimiter (e.g. segment boundary) and a long tail exists, stop at acoustic valley
                if frame_db is not None and word_f1 - spike_end > 4:
                    seg_db = frame_db[spike_end:min(T, word_f1)]
                    if seg_db.size >= 3:
                        valley_rel = int(np.argmin(seg_db))
                        if float(seg_db[valley_rel]) < float(frame_db[min(T - 1, spike_end)]) - 9.0:
                            word_f1 = max(spike_end, spike_end + valley_rel + 1)

            word_f1 = max(f0 + 1, min(word_f1, next_f0) if next_f0 > f0 else word_f1)
            w["start"] = f0 * frame_dur
            w["end"] = word_f1 * frame_dur

            # Continuous spans for CTC chars (clamping abnormal internal gaps)
            ctc_spans: list[tuple[float, float]] = []
            for k in range(len(ctc)):
                c_f0 = f0 if k == 0 else max(f0, ctc[k][1])
                c_t0 = c_f0 * frame_dur
                if k + 1 < len(ctc):
                    nxt_t0 = max(c_t0, ctc[k + 1][1] * frame_dur)
                    c_t1 = max(c_t0 + frame_dur * 0.5, min(nxt_t0, c_t0 + 0.45))
                else:
                    c_t1 = max(c_t0 + frame_dur * 0.5, min(w["end"], c_t0 + 0.35))
                ctc_spans.append((c_t0, c_t1))
            w["_ctc_spans"] = ctc_spans
        else:
            w["start"] = w["raw_f0"] * frame_dur
            w["end"] = max(w["start"] + 0.04, w["raw_f1"] * frame_dur)
            w["_ctc_spans"] = [(w["start"], w["end"])]

    return display_words


# ---------------------------------------------------------------------------
# Praat Pitch (F0) & Energy Envelope + Character Mapping
# ---------------------------------------------------------------------------

def canonical_speaker_key(speaker: str, known_full_names: dict[str, str]) -> str:
    """Merge short speaker labels like 'PFEIFFER' with 'SACHA PFEIFFER, HOST'."""
    if not speaker:
        return "UNKNOWN"
    clean = re.sub(r",\s*(HOST|BYLINE|CORRESPONDENT|REPORTER|ANCHOR).*$", "", speaker).strip()
    if clean in known_full_names:
        return known_full_names[clean]
    return clean


def build_speaker_aliases(turns: list[dict]) -> dict[str, str]:
    """Map surname-only speaker tags (e.g. 'PFEIFFER') to their full canonical speaker."""
    full_speakers: list[str] = []
    for t in turns:
        sp = t.get("speaker") or ""
        if not sp:
            continue
        clean = re.sub(r",\s*(HOST|BYLINE|CORRESPONDENT|REPORTER|ANCHOR).*$", "", sp).strip()
        if " " in clean and not clean.startswith("UNIDENTIFIED"):
            if clean not in full_speakers:
                full_speakers.append(clean)

    aliases: dict[str, str] = {}
    for full in full_speakers:
        parts = full.split()
        if len(parts) >= 2:
            surname = parts[-1]
            aliases.setdefault(surname, full)
        aliases[full] = full
    return aliases


def extract_praat_prosody(
    samples: np.ndarray,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, float]:
    """Extract 10 ms F0 (Hz, 0=unvoiced) and Intensity (dB) contours with Praat."""
    if progress_cb:
        progress_cb("正在使用 Praat 提取基频音高 (F0) 与响度包络...", 0.80)

    hop = 0.01  # 10 ms
    snd = parselmouth.Sound(samples.astype(np.float64), sampling_frequency=SAMPLE_RATE)
    pitch = snd.to_pitch_ac(time_step=hop, pitch_floor=65.0, pitch_ceiling=500.0)
    intensity = snd.to_intensity(time_step=hop, minimum_pitch=65.0)

    dur = len(samples) / SAMPLE_RATE
    times = np.arange(0.0, dur, hop)
    f0 = np.zeros(len(times), dtype=np.float32)
    db = np.zeros(len(times), dtype=np.float32)

    for i, t in enumerate(times):
        v = pitch.get_value_at_time(float(t))
        if v is not None and not math.isnan(v) and v > 0:
            f0[i] = float(v)
        iv = intensity.get_value(float(t))
        if iv is not None and not math.isnan(iv):
            db[i] = float(iv)

    # Clean isolated 1-frame pitch glitches and median-smooth voiced segments
    voiced = f0 > 0
    for i in range(1, len(f0) - 1):
        if voiced[i] and not voiced[i - 1] and not voiced[i + 1]:
            f0[i] = 0.0
            voiced[i] = False

    # Apply 3-point median filter ONLY inside contiguous voiced regions to suppress octave jumps
    i = 0
    n = len(f0)
    while i < n:
        if f0[i] > 0:
            j = i
            while j < n and f0[j] > 0:
                j += 1
            if j - i >= 3:
                f0[i:j] = median_filter(f0[i:j], size=3, mode="nearest")
            i = j
        else:
            i += 1

    return times, f0, db, hop


def _map_ctc_spans_to_display_chars(
    display_text: str,
    ctc_chars: list[tuple[str, int, int]],
    ctc_spans: list[tuple[float, float]],
    word_start: float,
    word_end: float,
) -> list[tuple[float, float]]:
    """Map aligned CTC character spans back onto every character of `display_text`."""
    n = len(display_text)
    if n == 0:
        return []
    if not ctc_spans:
        step = max(0.01, (word_end - word_start) / n)
        return [(word_start + i * step, word_start + (i + 1) * step) for i in range(n)]

    # Indices of core alphanumeric/apostrophe characters in display_text
    core_indices = [i for i, ch in enumerate(display_text) if ch.isalnum() or ch == "'"]
    if not core_indices:
        step = max(0.01, (word_end - word_start) / n)
        return [(word_start + i * step, word_start + (i + 1) * step) for i in range(n)]

    # Direct 1-to-1 match (handles ~95% of English words!)
    if len(core_indices) == len(ctc_spans):
        core_spans = ctc_spans
    else:
        # Proportional mapping when display word expanded (e.g., "55" -> "FIFTY FIVE")
        # Map each core index linearly onto the continuous span array
        m = len(core_indices)
        k = len(ctc_spans)
        core_spans = []
        for idx in range(m):
            pos0 = idx * k / m
            pos1 = (idx + 1) * k / m
            i0 = min(k - 1, int(math.floor(pos0)))
            i1 = min(k - 1, max(i0, int(math.ceil(pos1)) - 1))
            # Interpolate exact sub-span if multiple display chars fall in one CTC span
            t0 = ctc_spans[i0][0]
            t1 = ctc_spans[i1][1]
            if i0 == i1 and pos1 - pos0 < 1.0:
                frac0 = pos0 - i0
                frac1 = pos1 - i0
                span_d = ctc_spans[i0][1] - ctc_spans[i0][0]
                t0 = ctc_spans[i0][0] + frac0 * span_d
                t1 = ctc_spans[i0][0] + frac1 * span_d
            core_spans.append((t0, max(t0 + 0.005, t1)))

    # Assemble full display character spans (leading/trailing punctuation attaches cleanly)
    result: list[tuple[float, float]] = [(word_start, word_end)] * n
    for c_pos, disp_idx in enumerate(core_indices):
        result[disp_idx] = core_spans[c_pos]

    first_core = core_indices[0]
    last_core = core_indices[-1]
    for i in range(first_core):
        t0 = core_spans[0][0]
        result[i] = (t0, t0 + 0.01)
    for i in range(last_core + 1, n):
        t1 = core_spans[-1][1]
        result[i] = (max(word_start, t1 - 0.01), t1)

    # Fill any interior non-alnum chars (like hyphens inside "anti-swatting")
    core_set = set(core_indices)
    for i in range(first_core + 1, last_core):
        if i not in core_set:
            prev_t1 = result[i - 1][1]
            # find next core
            nxt = next((j for j in range(i + 1, n) if j in core_set), last_core)
            nxt_t0 = result[nxt][0]
            mid = 0.5 * (prev_t1 + nxt_t0)
            result[i] = (min(prev_t1, mid), max(nxt_t0, mid + 0.005))

    return result


def compute_prosody_features(
    aligned_words: list[dict],
    turns: list[dict],
    times: np.ndarray,
    f0: np.ndarray,
    db: np.ndarray,
    hop: float,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> list[dict]:
    """Attach refined bounds, syllable/char durations, and speaker-adaptive pitch contours."""
    if progress_cb:
        progress_cb("正在计算音节时长宽度与说话人自适应音高曲线...", 0.88)

    n_frames = len(f0)
    db_valid = db[db > 0]
    db_floor = float(np.percentile(db_valid, 15)) if db_valid.size else 30.0
    db_ceil = float(np.percentile(db_valid, 95)) if db_valid.size else 80.0
    db_span = max(10.0, db_ceil - db_floor)
    silence_thresh = db_floor + 0.18 * db_span

    # Step 1: Refine each word's trailing end using Praat intensity so pauses don't stretch the last letter
    for w_idx, w in enumerate(aligned_words):
        t0, t1 = w["start"], w["end"]
        i0 = max(0, min(n_frames - 1, int(round(t0 / hop))))
        i1 = max(i0 + 1, min(n_frames, int(round(t1 / hop))))
        # Only trim the tail past the last CTC spike
        ctc = w.get("_ctc_chars") or []
        spike_end_t = ctc[-1][2] * 0.02 if ctc else t0 + 0.04
        spike_i = max(i0 + 1, min(i1, int(round(spike_end_t / hop))))

        # Find last frame above silence threshold after spike_i
        active_end = spike_i
        for k in range(spike_i, i1):
            if db[k] >= silence_thresh or f0[k] > 0:
                active_end = k + 1
            elif k - active_end >= 3:
                break
        refined_end = max(spike_end_t + 0.02, min(t1, active_end * hop + 0.02))
        if w_idx + 1 < len(aligned_words):
            refined_end = min(refined_end, max(t0 + 0.04, aligned_words[w_idx + 1]["start"]))
        w["end"] = max(t0 + 0.04, refined_end)

        # Also clamp the last CTC span to refined_end
        if w.get("_ctc_spans"):
            last_s0, _ = w["_ctc_spans"][-1]
            w["_ctc_spans"][-1] = (last_s0, max(last_s0 + 0.015, w["end"]))

    # Step 2: Compute per-speaker median F0 baseline (for speaker-adaptive semitones!)
    aliases = build_speaker_aliases(turns)
    speaker_f0_vals: dict[str, list[np.ndarray]] = {}
    all_voiced = f0[f0 > 0]
    global_med_f0 = float(np.median(all_voiced)) if all_voiced.size else 160.0

    for w in aligned_words:
        canon_sp = canonical_speaker_key(w["speaker"], aliases)
        w["canon_speaker"] = canon_sp
        i0 = max(0, min(n_frames - 1, int(round(w["start"] / hop))))
        i1 = max(i0 + 1, min(n_frames, int(round(w["end"] / hop))))
        seg = f0[i0:i1]
        v = seg[seg > 0]
        if v.size > 0:
            speaker_f0_vals.setdefault(canon_sp, []).append(v)

    speaker_ref_f0: dict[str, float] = {}
    for sp, chunks in speaker_f0_vals.items():
        merged = np.concatenate(chunks)
        speaker_ref_f0[sp] = float(np.median(merged)) if merged.size >= 15 else global_med_f0

    # Step 3: Compute character spans & syllable durations across all words to establish median speech rate
    all_char_durs: list[float] = []
    all_syl_durs: list[float] = []
    for w in aligned_words:
        text = w["text"]
        syl_ids = syllabify_word(text)
        c_spans = _map_ctc_spans_to_display_chars(
            text, w.get("_ctc_chars", []), w.get("_ctc_spans", []), w["start"], w["end"]
        )
        w["_syl_ids"] = syl_ids
        w["_c_spans"] = c_spans

        # Syllable durations
        syl_durs: dict[int, float] = {}
        syl_counts: dict[int, int] = {}
        for ch, sid, (ct0, ct1) in zip(text, syl_ids, c_spans):
            if ch.isalnum():
                d = max(0.012, ct1 - ct0)
                syl_durs[sid] = syl_durs.get(sid, 0.0) + d
                syl_counts[sid] = syl_counts.get(sid, 0) + 1
                all_char_durs.append(d)
        for sid, sd in syl_durs.items():
            cnt = max(1, syl_counts.get(sid, 1))
            all_syl_durs.append(sd / cnt)
        w["_syl_durs"] = syl_durs
        w["_syl_counts"] = syl_counts

    med_char_dur = float(np.median(all_char_durs)) if all_char_durs else 0.062
    med_char_dur = max(0.035, min(0.11, med_char_dur))
    med_syl_char_dur = float(np.median(all_syl_durs)) if all_syl_durs else med_char_dur

    # Step 4: Build final per-word & per-character prosody objects
    output_words: list[dict] = []
    prev_word_st = 0.0

    for w_idx, w in enumerate(aligned_words):
        text = w["text"]
        t0, t1 = w["start"], w["end"]
        ref_f0 = speaker_ref_f0.get(w["canon_speaker"], global_med_f0)

        # Extract F0 contour over the word with a tiny 20ms margin for smooth edge tracking
        i0 = max(0, min(n_frames - 1, int(round((t0 - 0.02) / hop))))
        i1 = max(i0 + 1, min(n_frames, int(round((t1 + 0.02) / hop)) + 1))
        seg_t = times[i0:i1]
        seg_f0 = f0[i0:i1]
        seg_db = db[i0:i1]

        voiced_mask = seg_f0 > 0
        voiced_count = int(voiced_mask.sum())

        if voiced_count >= 2:
            # Convert voiced F0 to semitones relative to speaker median
            st_voiced = 12.0 * np.log2(seg_f0[voiced_mask] / ref_f0)
            # Suppress Praat octave jumps (e.g., +/- 12 semitones on noisy bodycam audio)
            med_st_local = float(np.median(st_voiced))
            for idx_v in range(len(st_voiced)):
                diff = st_voiced[idx_v] - med_st_local
                if diff > 9.0:
                    st_voiced[idx_v] -= 12.0
                elif diff < -9.0:
                    st_voiced[idx_v] += 12.0
            if len(st_voiced) >= 3:
                st_voiced = median_filter(st_voiced, size=3, mode="nearest")
            st_voiced = np.clip(st_voiced, -7.5, 9.5)
            # Interpolate smoothly across unvoiced consonants within the word
            st_interp = np.interp(seg_t, seg_t[voiced_mask], st_voiced)
            # Smooth Gaussian filter (22 ms sigma) preserves real rises/falls cleanly
            st_smooth = gaussian_filter1d(st_interp, sigma=2.2, mode="nearest")
            hz_interp = ref_f0 * (2.0 ** (st_smooth / 12.0))
            word_med_st = float(np.median(st_voiced))
            word_med_hz = float(np.median(seg_f0[voiced_mask]))
            prev_word_st = word_med_st
        elif voiced_count == 1:
            st_val = float(np.clip(12.0 * math.log2(float(seg_f0[voiced_mask][0]) / ref_f0), -10.0, 12.0))
            st_smooth = np.full(len(seg_t), st_val, dtype=np.float64)
            hz_interp = np.full(len(seg_t), float(seg_f0[voiced_mask][0]), dtype=np.float64)
            word_med_st = st_val
            word_med_hz = float(seg_f0[voiced_mask][0])
            prev_word_st = st_val
        else:
            # Unvoiced / whispered word: softly follow low baseline
            fallback_st = max(-4.0, min(0.0, prev_word_st * 0.5 - 1.0))
            st_smooth = np.full(len(seg_t), fallback_st, dtype=np.float64)
            hz_interp = np.zeros(len(seg_t), dtype=np.float64)
            word_med_st = fallback_st
            word_med_hz = 0.0

        # Compute per-character prosody array
        syl_ids = w["_syl_ids"]
        c_spans = w["_c_spans"]
        syl_durs = w["_syl_durs"]
        syl_counts = w["_syl_counts"]

        chars_out: list[dict] = []
        letter_sts: list[float] = []

        for ch, sid, (ct0, ct1) in zip(text, syl_ids, c_spans):
            t_mid = 0.5 * (ct0 + ct1)
            # Sample smoothed pitch at character midpoint
            ch_st = float(np.interp(t_mid, seg_t, st_smooth))
            ch_hz = float(np.interp(t_mid, seg_t, hz_interp))
            ch_db_raw = float(np.interp(t_mid, seg_t, seg_db)) if seg_db.size else db_floor
            ch_db = float(np.clip((ch_db_raw - db_floor) / db_span, 0.0, 1.0))

            if ch.isalnum():
                letter_sts.append(ch_st)
                # Primarily syllable-duration driven (88%) so stretched syllables widen
                # smoothly as a unit without silent trailing letters spiking awkwardly
                syl_avg_char = syl_durs.get(sid, med_syl_char_dur) / max(1, syl_counts.get(sid, 1))
                syl_ratio = float(np.clip(syl_avg_char / med_syl_char_dur, 0.42, 3.2))
                char_ratio = float(np.clip(max(0.015, ct1 - ct0) / med_char_dur, 0.5, 2.2))
                dur_rel = 0.88 * syl_ratio + 0.12 * char_ratio
                # When a syllable is stretched (>1.12x), vowels visually carry a bit more stretch
                if dur_rel > 1.12:
                    if ch in VOWELS:
                        dur_rel = 1.0 + (dur_rel - 1.0) * 1.15
                    else:
                        dur_rel = 1.0 + (dur_rel - 1.0) * 0.90
                dur_rel = float(np.clip(dur_rel, 0.42, 3.3))
            else:
                # Punctuation / apostrophe stays compact
                dur_rel = 1.0

            chars_out.append(
                {
                    "c": ch,
                    "t0": round(ct0, 3),
                    "t1": round(ct1, 3),
                    "syl": int(sid),
                    "st": round(ch_st, 2),
                    "hz": round(ch_hz, 1),
                    "dr": round(dur_rel, 3),
                    "db": round(ch_db, 2),
                }
            )

        # Classify intonation contour of the word for hover tooltips
        if len(letter_sts) >= 2:
            slope = letter_sts[-1] - letter_sts[0]
            mid_peak = max(letter_sts) - max(letter_sts[0], letter_sts[-1])
            if slope >= 1.3:
                contour = "rising"
            elif slope <= -1.3:
                contour = "falling"
            elif mid_peak >= 1.6:
                contour = "rise-fall"
            else:
                contour = "level"
        else:
            slope = 0.0
            contour = "level"

        output_words.append(
            {
                "id": w_idx,
                "text": text,
                "speaker": w["speaker"],
                "canon_speaker": w["canon_speaker"],
                "turn_idx": w["turn_idx"],
                "start": round(t0, 3),
                "end": round(t1, 3),
                "dur_ms": int(round((t1 - t0) * 1000)),
                "pitch_st": round(word_med_st, 2),
                "pitch_hz": round(word_med_hz, 1),
                "slope_st": round(slope, 2),
                "contour": contour,
                "syl_count": max(syl_ids) + 1 if syl_ids else 1,
                "chars": chars_out,
            }
        )

    return output_words


# ---------------------------------------------------------------------------
# Smart 1-2 Line Grouping & Waveform Envelope
# ---------------------------------------------------------------------------

def build_display_lines(words: list[dict]) -> list[dict]:
    """Group words into crisp, natural display lines (ideal for 1- or 2-line stage)."""
    lines: list[dict] = []
    cur: list[dict] = []
    cur_weight = 0.0

    def flush():
        nonlocal cur, cur_weight
        if not cur:
            return
        lines.append(
            {
                "id": len(lines),
                "speaker": cur[0]["speaker"],
                "canon_speaker": cur[0]["canon_speaker"],
                "start": cur[0]["start"],
                "end": cur[-1]["end"],
                "word_start": cur[0]["id"],
                "word_end": cur[-1]["id"],
                "text": " ".join(w["text"] for w in cur),
            }
        )
        cur = []
        cur_weight = 0.0

    for i, w in enumerate(words):
        # Compute visual width weight of this word (accounting for stretched syllables)
        w_vis = sum(min(2.2, max(0.7, c["dr"] ** 0.55)) for c in w["chars"]) + 1.4

        if cur:
            prev = cur[-1]
            speaker_changed = w["speaker"] != prev["speaker"]
            pause_gap = w["start"] - prev["end"]
            prev_sent_end = bool(re.search(r'[.!?]["\']?$', prev["text"]))
            prev_clause_end = bool(re.search(r'[,;:—–]["\']?$', prev["text"]))

            should_break = False
            if speaker_changed:
                should_break = True
            elif prev_sent_end and (len(cur) >= 3 or cur_weight >= 22):
                should_break = True
            elif pause_gap >= 0.65 and len(cur) >= 3:
                should_break = True
            elif prev_clause_end and (len(cur) >= 6 or cur_weight >= 38):
                should_break = True
            elif cur_weight + w_vis > 54 or len(cur) >= 10:
                should_break = True

            if should_break:
                flush()

        cur.append(w)
        cur_weight += w_vis

    flush()
    return lines


def build_timeline_envelope(
    f0: np.ndarray, db: np.ndarray, duration: float, bins: int = 420
) -> dict:
    """Create compact downsampled energy & pitch arrays for the scrubber bar."""
    n = len(db)
    if n == 0:
        return {"bins": 0, "energy": [], "pitch": []}
    db_valid = db[db > 0]
    lo = float(np.percentile(db_valid, 10)) if db_valid.size else 30.0
    hi = float(np.percentile(db_valid, 95)) if db_valid.size else 80.0
    span = max(10.0, hi - lo)

    f0_valid = f0[f0 > 0]
    f0_med = float(np.median(f0_valid)) if f0_valid.size else 160.0

    energy_out: list[float] = []
    pitch_out: list[float] = []
    for b in range(bins):
        i0 = int(b * n / bins)
        i1 = max(i0 + 1, int((b + 1) * n / bins))
        e = float(np.mean(db[i0:i1]))
        energy_out.append(round(float(np.clip((e - lo) / span, 0.05, 1.0)), 2))
        seg_f0 = f0[i0:i1]
        v = seg_f0[seg_f0 > 0]
        if v.size > 0:
            st = 12.0 * math.log2(float(np.median(v)) / f0_med)
            p_norm = float(np.clip((st + 8.0) / 16.0, 0.0, 1.0))
        else:
            p_norm = 0.0
        pitch_out.append(round(p_norm, 2))

    return {"bins": bins, "duration": round(duration, 2), "energy": energy_out, "pitch": pitch_out}


# ---------------------------------------------------------------------------
# End-to-End Episode Analysis Entry Point
# ---------------------------------------------------------------------------

def analyze_episode(
    ep_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Run full forced alignment + Praat pitch analysis and save `prosody.json`."""
    t_start = time.time()
    meta_path = ep_dir / "meta.json"
    audio_path = ep_dir / "audio.mp3"
    if not audio_path.exists():
        # Support m4a/webm/opus/wav/ogg for YouTube & local uploads
        for ext in ("m4a", "webm", "opus", "wav", "ogg", "flac", "mp4"):
            cand = ep_dir / f"audio.{ext}"
            if cand.exists():
                audio_path = cand
                break
    if not meta_path.exists() or not audio_path.exists():
        raise FileNotFoundError(f"Missing meta.json or audio file in {ep_dir}")

    # Prefer pre-separated clean vocals track (when user enabled BGM removal) for alignment & F0
    vocals_path = None
    for ext in ("m4a", "mp3", "wav", "ogg"):
        vcand = ep_dir / f"vocals.{ext}"
        if vcand.exists():
            vocals_path = vcand
            break
    analysis_audio_path = vocals_path or audio_path

    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    turns = meta.get("turns") or []

    # Tokenize spoken turns into display words
    display_words: list[dict] = []
    for t_idx, turn in enumerate(turns):
        if turn.get("is_cue"):
            continue
        spoken = (turn.get("spoken_text") or turn.get("text") or "").strip()
        if not spoken:
            continue
        speaker = turn.get("speaker") or ""
        raw_tokens = spoken.split()
        # Attach standalone dashes/punctuation onto adjacent word so every token is clean
        cleaned_tokens: list[str] = []
        for tok in raw_tokens:
            if re.match(r"^[-—–]+$", tok):
                if cleaned_tokens:
                    cleaned_tokens[-1] += " —"
                continue
            cleaned_tokens.append(tok)

        for tok in cleaned_tokens:
            display_words.append(
                {
                    "text": tok,
                    "speaker": speaker,
                    "turn_idx": t_idx,
                }
            )

    if not display_words:
        raise ValueError("No spoken words found in transcript.")

    if progress_cb:
        progress_cb("正在解码音频波形 (16kHz)...", 0.56 if vocals_path else 0.31)
    samples = load_audio_16k(analysis_audio_path)
    duration = len(samples) / SAMPLE_RATE

    emissions, vocab, frame_dur = compute_ctc_emissions(samples, progress_cb=progress_cb)
    aligned = align_transcript_to_emissions(
        display_words, emissions, vocab, frame_dur, samples=samples, progress_cb=progress_cb
    )
    times, f0, db, hop = extract_praat_prosody(samples, progress_cb=progress_cb)
    words_out = compute_prosody_features(
        aligned, turns, times, f0, db, hop, progress_cb=progress_cb
    )
    lines_out = build_display_lines(words_out)
    envelope = build_timeline_envelope(f0, db, duration)

    # Distinct speakers list (for consistent color assignment in UI)
    speakers: list[str] = []
    for w in words_out:
        sp = w["canon_speaker"]
        if sp and sp not in speakers:
            speakers.append(sp)

    elapsed = round(time.time() - t_start, 2)
    result = {
        "id": meta["id"],
        "media_type": meta.get("media_type") or "audio",
        "youtube_id": meta.get("youtube_id") or "",
        "title": meta.get("title") or meta["id"],
        "show": meta.get("show") or "",
        "date": meta.get("date") or "",
        "source_url": meta.get("source_url") or "",
        "story_url": meta.get("story_url") or "",
        "audio_file": audio_path.name,
        "has_vocals": vocals_path is not None,
        "duration": round(duration, 3),
        "word_count": len(words_out),
        "line_count": len(lines_out),
        "speakers": speakers,
        "analysis_seconds": elapsed,
        "envelope": envelope,
        "lines": lines_out,
        "words": words_out,
    }

    if progress_cb:
        progress_cb("正在保存解析结果...", 0.97)

    (ep_dir / "prosody.json").write_text(
        json.dumps(result, ensure_ascii=False), encoding="utf-8"
    )

    if progress_cb:
        progress_cb(f"解析完成！共对齐 {len(words_out)} 个单词 ({elapsed}s)", 1.0)

    return result


if __name__ == "__main__":
    import sys

    ep_id = sys.argv[1] if len(sys.argv) > 1 else "nx-s1-6011503"
    ep_dir = Path(__file__).parent / "data" / ep_id
    res = analyze_episode(
        ep_dir, progress_cb=lambda msg, p: print(f"[{int(p*100):3d}%] {msg}")
    )
    print(
        f"\nDone: {res['title']} | {res['duration']}s | "
        f"{res['word_count']} words | {res['line_count']} lines | "
        f"in {res['analysis_seconds']}s"
    )
    print("\nSample lines & rising/stretched words:")
    for ln in res["lines"][:12]:
        print(f"  [{ln['start']:6.2f}-{ln['end']:6.2f}] ({ln['speaker']}) {ln['text']}")
    print("\nInspecting question words (Female?, out?, calling?):")
    for w in res["words"][:180]:
        if "?" in w["text"] or w["text"].lower().startswith(("extreme", "female", "milwaukee", "nothing")):
            ch_info = " ".join(f"{c['c']}(dr={c['dr']:.2f},st={c['st']:+.1f})" for c in w["chars"])
            print(f"  [{w['start']:6.2f}-{w['end']:6.2f}] {w['text']:12s} {w['contour']:9s} slope={w['slope_st']:+.1f}st | {ch_info}")
