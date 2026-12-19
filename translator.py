"""Sentence segmentation and Google Translate helper for bilingual view."""

from __future__ import annotations

import re
import time
from typing import Any

import requests

TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
_ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
_MULTI_SPACE_RE = re.compile(r"\s+")
_TERM_PUNCT_RE = re.compile(r"([.!?])[\"'”’)\]]*$")
_ELLIPSIS_RE = re.compile(r"(\.\.\.|…)[\"'”’)\]]*$")
_SINGLE_INITIAL_RE = re.compile(r"^[A-Z]\.$")

_ABBREVIATIONS = {
    "mr.", "mrs.", "ms.", "dr.", "prof.", "sr.", "jr.", "st.", "mt.",
    "sen.", "rep.", "gov.", "gen.", "col.", "lt.", "sgt.", "capt.", "maj.",
    "pres.", "rev.", "hon.", "vs.", "v.", "etc.", "e.g.", "i.e.", "cf.",
    "u.s.", "u.k.", "u.n.", "e.u.", "a.m.", "p.m.", "no.", "fig.", "vol.",
    "inc.", "ltd.", "corp.", "co.", "jan.", "feb.", "mar.", "apr.", "jun.",
    "jul.", "aug.", "sep.", "sept.", "oct.", "nov.", "dec.",
}


def _clean_text(text: str) -> str:
    if not text:
        return ""
    text = _ZERO_WIDTH_RE.sub("", text)
    return _MULTI_SPACE_RE.sub(" ", text).strip()


def _is_sentence_end(token: str) -> bool:
    t = token.strip()
    if not t:
        return False
    if _ELLIPSIS_RE.search(t):
        return False
    if not _TERM_PUNCT_RE.search(t):
        return False
    stripped = t.rstrip("\"'”’)]")
    low = stripped.lower()
    if low in _ABBREVIATIONS:
        return False
    if _SINGLE_INITIAL_RE.match(stripped):
        return False
    # Dotted acronyms like U.S. / Ph.D.
    if re.match(r"^(?:[A-Za-z]\.){2,}$", stripped):
        return False
    return True


def build_bilingual_sentences(prosody_data: dict[str, Any]) -> list[dict[str, Any]]:
    """Merge fragmented display lines into complete English sentences."""
    lines = prosody_data.get("lines") or []
    words = prosody_data.get("words") or []
    sentences: list[dict[str, Any]] = []

    buf_tokens: list[str] = []
    cur_speaker = ""
    cur_canon = ""
    cur_start = 0.0
    cur_end = 0.0
    cur_line_idx = 0

    def flush() -> None:
        nonlocal buf_tokens, cur_speaker, cur_canon, cur_start, cur_end, cur_line_idx
        if not buf_tokens:
            return
        text = _clean_text(" ".join(buf_tokens))
        buf_tokens = []
        if not text:
            return
        sentences.append(
            {
                "index": len(sentences),
                "speaker": cur_speaker,
                "canon_speaker": cur_canon,
                "start": round(float(cur_start), 3),
                "end": round(float(cur_end), 3),
                "line_idx": cur_line_idx,
                "en": text,
                "zh": "",
            }
        )

    for line_idx, ln in enumerate(lines):
        speaker = _clean_text(ln.get("speaker") or "")
        canon = _clean_text(ln.get("canon_speaker") or speaker)
        ln_start = float(ln.get("start") or 0.0)
        ln_end = float(ln.get("end") or ln_start)

        if buf_tokens and canon and cur_canon and canon != cur_canon:
            flush()

        w_start = ln.get("word_start")
        w_end = ln.get("word_end")
        line_items: list[tuple[str, float, float]] = []

        if isinstance(w_start, int) and isinstance(w_end, int) and 0 <= w_start <= w_end < len(words):
            for wid in range(w_start, w_end + 1):
                w = words[wid]
                wt = _clean_text(w.get("text") or "")
                if not wt:
                    continue
                ws = float(w.get("start") if w.get("start") is not None else ln_start)
                we = float(w.get("end") if w.get("end") is not None else ws)
                line_items.append((wt, ws, we))
        else:
            raw_text = _clean_text(ln.get("text") or "")
            if raw_text:
                tokens = raw_text.split(" ")
                for tok in tokens:
                    if tok:
                        line_items.append((tok, ln_start, ln_end))

        for tok, ws, we in line_items:
            if not buf_tokens:
                cur_speaker = speaker
                cur_canon = canon
                cur_start = ws
                cur_line_idx = line_idx
            buf_tokens.append(tok)
            cur_end = we

            if _is_sentence_end(tok):
                flush()
            elif len(buf_tokens) >= 60 and tok.endswith((",", ";", ":", "—", "-")):
                # Safety split for very long unpunctuated auto-captions
                flush()

        # Safety cap if a transcript has no punctuation at all
        if len(buf_tokens) >= 85:
            flush()

    flush()
    return sentences


def _google_translate_raw(text: str, source: str = "en", target: str = "zh-CN", timeout: float = 15.0) -> str:
    resp = requests.get(
        TRANSLATE_URL,
        params={
            "client": "gtx",
            "sl": source,
            "tl": target,
            "dt": "t",
            "q": text,
        },
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=timeout,
    )
    resp.raise_for_status()
    data = resp.json()
    if not isinstance(data, list) or not data or not isinstance(data[0], list):
        return ""
    return "".join(seg[0] for seg in data[0] if isinstance(seg, list) and seg and seg[0])


def _translate_batch(batch: list[str], source: str = "en", target: str = "zh-CN") -> list[str]:
    if not batch:
        return []
    joined = "\n".join(batch)
    last_err: Exception | None = None
    for _ in range(2):
        try:
            translated = _google_translate_raw(joined, source=source, target=target)
            parts = [p.strip() for p in translated.split("\n")]
            if len(parts) == len(batch):
                return parts
            # Fallback: translate individually so sentence alignment stays exact
            out: list[str] = []
            for item in batch:
                try:
                    t = _google_translate_raw(item, source=source, target=target).strip()
                    out.append(t.replace("\n", " "))
                except Exception:
                    out.append("")
            return out
        except Exception as exc:
            last_err = exc
    if last_err is not None:
        raise last_err
    return [""] * len(batch)


def translate_sentences(
    sentences: list[dict[str, Any]],
    source: str = "en",
    target: str = "zh-CN",
    max_batch_chars: int = 2400,
    batch_delay: float = 0.35,
) -> list[dict[str, Any]]:
    """Populate `zh` field for each sentence dict using sequential batched Google Translate."""
    if not sentences:
        return sentences

    batches: list[tuple[list[int], list[str]]] = []
    cur_indices: list[int] = []
    cur_texts: list[str] = []
    cur_len = 0

    for idx, sent in enumerate(sentences):
        en = _clean_text(sent.get("en") or "")
        if not en:
            continue
        if cur_texts and (cur_len + len(en) + 1 > max_batch_chars or len(cur_texts) >= 25):
            batches.append((cur_indices, cur_texts))
            cur_indices = []
            cur_texts = []
            cur_len = 0
        cur_indices.append(idx)
        cur_texts.append(en)
        cur_len += len(en) + 1

    if cur_texts:
        batches.append((cur_indices, cur_texts))

    for batch_idx, (indices, texts) in enumerate(batches):
        if batch_idx > 0 and batch_delay > 0:
            time.sleep(batch_delay)
        translated = _translate_batch(texts, source=source, target=target)
        for i, zh in zip(indices, translated):
            sentences[i]["zh"] = zh

    return sentences
