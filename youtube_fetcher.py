"""YouTube audio & English subtitle fetcher for Prosody Stage.

Uses `yt-dlp` to download ONLY the compact audio stream (for local wav2vec2
alignment & Praat pitch tracking) plus English captions (manual CC preferred,
falling back to auto-generated English captions), while playback uses the
embedded YouTube IFrame Player API.
"""

from __future__ import annotations

import html as html_lib
import json
import re
from pathlib import Path
from typing import Callable, Optional
from urllib.parse import parse_qs, urlparse

import requests
import yt_dlp

YT_ID_RE = re.compile(r"^[A-Za-z0-9_\-]{11}$")
BRACKET_CUE_RE = re.compile(
    r"\[(?:music|applause|laughter|cheering|cheers|silence|inaudible|sighs?|groans?|clapping|singing|♪[^]]*)\]"
    r"|\((?:music|applause|laughter|cheering|cheers|inaudible)\)",
    re.IGNORECASE,
)
MUSIC_SYMBOL_RE = re.compile(r"[♪♫]+")


def parse_youtube_id(url: str) -> str:
    """Extract the 11-character YouTube video ID from any common YouTube URL."""
    url = (url or "").strip()
    if not url:
        raise ValueError("请输入 YouTube 视频链接")
    if YT_ID_RE.match(url):
        return url
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    path = parsed.path or ""

    if host in ("youtu.be", "www.youtu.be"):
        cand = path.strip("/").split("/")[0]
        if YT_ID_RE.match(cand):
            return cand

    if "youtube.com" in host or "youtube-nocookie.com" in host:
        qs = parse_qs(parsed.query)
        if "v" in qs and qs["v"] and YT_ID_RE.match(qs["v"][0]):
            return qs["v"][0]
        for prefix in ("/shorts/", "/embed/", "/live/", "/v/"):
            if path.startswith(prefix):
                cand = path[len(prefix) :].split("/")[0]
                if YT_ID_RE.match(cand):
                    return cand

    raise ValueError(
        "无法识别的 YouTube 链接，示例：https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    )


def _clean_caption_text(raw: str) -> str:
    txt = html_lib.unescape(raw or "")
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = MUSIC_SYMBOL_RE.sub(" ", txt)
    txt = BRACKET_CUE_RE.sub(" ", txt)
    txt = txt.replace("\n", " ").replace("\r", " ")
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def _parse_json3_subtitles(raw_json: str, default_speaker: str) -> list[dict]:
    """Parse YouTube json3 timedtext into clean spoken turns."""
    data = json.loads(raw_json)
    events = data.get("events") or []

    turns: list[dict] = []
    cur_parts: list[str] = []
    last_end_ms: Optional[int] = None
    speaker_idx = 0

    def flush():
        nonlocal cur_parts
        text = re.sub(r"\s+", " ", " ".join(cur_parts)).strip()
        cur_parts = []
        if not text:
            return
        sp = default_speaker if speaker_idx == 0 else f"SPEAKER {speaker_idx + 1}"
        turns.append(
            {
                "speaker": sp,
                "text": text,
                "spoken_text": text,
                "is_cue": False,
            }
        )

    for ev in events:
        segs = ev.get("segs")
        if not segs:
            continue
        raw = "".join(str(s.get("utf8") or "") for s in segs)
        if not raw.strip():
            continue

        start_ms = int(ev.get("tStartMs") or 0)
        dur_ms = int(ev.get("dDurationMs") or 0)

        # YouTube uses ">>" to mark speaker transitions
        speaker_change = ">>" in raw
        raw_no_marker = raw.replace(">>", " ")
        cleaned = _clean_caption_text(raw_no_marker)
        if not cleaned:
            continue

        if speaker_change and cur_parts:
            flush()
            speaker_idx += 1
        elif last_end_ms is not None and start_ms - last_end_ms > 2200 and cur_parts:
            flush()

        # Avoid adjacent duplicate segments from rolling auto-captions
        if not cur_parts or cur_parts[-1].lower() != cleaned.lower():
            cur_parts.append(cleaned)

        last_end_ms = max(last_end_ms or 0, start_ms + dur_ms)

    flush()
    return turns


def _parse_vtt_subtitles(raw_vtt: str, default_speaker: str) -> list[dict]:
    """Parse WebVTT captions, deduplicating YouTube's rolling 2-line captions."""
    lines = raw_vtt.splitlines()
    raw_texts: list[str] = []
    for ln in lines:
        s = ln.strip()
        if (
            not s
            or s.startswith("WEBVTT")
            or s.startswith("Kind:")
            or s.startswith("Language:")
            or "-->" in s
            or s.isdigit()
        ):
            continue
        cleaned = _clean_caption_text(s.replace(">>", " "))
        if not cleaned:
            continue
        if raw_texts and raw_texts[-1].lower() == cleaned.lower():
            continue
        # Handle rolling cue overlap where new line starts with previous line
        if raw_texts and cleaned.lower().startswith(raw_texts[-1].lower()):
            tail = cleaned[len(raw_texts[-1]) :].strip()
            if tail:
                raw_texts.append(tail)
            continue
        raw_texts.append(cleaned)

    full = re.sub(r"\s+", " ", " ".join(raw_texts)).strip()
    if not full:
        return []
    return [
        {
            "speaker": default_speaker,
            "text": full,
            "spoken_text": full,
            "is_cue": False,
        }
    ]


def _pick_english_subtitle_track(info: dict) -> Optional[tuple[str, str]]:
    """Return `(sub_url, ext)` preferring manual English captions over auto-captions."""
    lang_priority = ("en", "en-US", "en-GB", "en-orig", "en-CA", "en-AU")
    fmt_priority = ("json3", "vtt")

    for source_key in ("subtitles", "automatic_captions"):
        tracks_by_lang = info.get(source_key) or {}
        if not isinstance(tracks_by_lang, dict):
            continue
        # Match exact priority languages first, then any en-* variant
        cand_langs = [l for l in lang_priority if l in tracks_by_lang]
        for l in tracks_by_lang:
            if l.lower().startswith("en") and l not in cand_langs:
                cand_langs.append(l)

        for lang in cand_langs:
            formats = tracks_by_lang.get(lang) or []
            for fmt in fmt_priority:
                for entry in formats:
                    if entry.get("ext") == fmt and entry.get("url"):
                        return str(entry["url"]), fmt
    return None


def _format_upload_date(raw_date: str) -> str:
    s = str(raw_date or "").strip()
    if len(s) == 8 and s.isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return s


def fetch_youtube_episode(
    url: str,
    data_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Download a YouTube video's audio stream + English subtitles into `data_dir/yt-<id>/`."""
    video_id = parse_youtube_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"
    ep_id = f"yt-{video_id}"
    ep_dir = data_dir / ep_id
    ep_dir.mkdir(parents=True, exist_ok=True)

    if progress_cb:
        progress_cb("正在获取 YouTube 视频信息与英文字幕...", 0.05)

    base_opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
    }
    with yt_dlp.YoutubeDL(base_opts) as ydl:
        info = ydl.extract_info(canonical_url, download=False)

    if not info:
        raise RuntimeError("无法获取该 YouTube 视频信息")

    title = str(info.get("title") or video_id).strip()
    channel = str(info.get("channel") or info.get("uploader") or "YouTube").strip()
    duration = int(round(info.get("duration") or 0))
    upload_date = _format_upload_date(info.get("upload_date") or "")

    # 1. Fetch & parse English captions
    sub_pick = _pick_english_subtitle_track(info)
    if not sub_pick:
        raise ValueError(
            "该 YouTube 视频没有英文字幕（人工字幕或自动英文字幕），暂无法生成韵律对齐。"
        )

    sub_url, sub_ext = sub_pick
    if progress_cb:
        progress_cb("正在下载并解析英文字幕...", 0.10)

    sub_resp = requests.get(
        sub_url,
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=25,
    )
    if sub_resp.status_code != 200 or not sub_resp.text.strip():
        raise RuntimeError(f"下载 YouTube 字幕失败 (HTTP {sub_resp.status_code})")

    if sub_ext == "json3":
        turns = _parse_json3_subtitles(sub_resp.text, channel.upper()[:36])
    else:
        turns = _parse_vtt_subtitles(sub_resp.text, channel.upper()[:36])

    spoken_turns = [t for t in turns if not t["is_cue"] and t["spoken_text"]]
    if not spoken_turns:
        raise ValueError("解析后的英文字幕内容为空，请更换带英文字幕的视频。")

    # Save readable transcript.txt
    (ep_dir / "transcript.txt").write_text(
        "\n\n".join(f"{t['speaker']}: {t['text']}" if t["speaker"] else t["text"] for t in spoken_turns),
        encoding="utf-8",
    )

    # 2. Download compact audio stream only (video plays via embedded YouTube IFrame Player!)
    existing_audio = None
    for ext in ("m4a", "mp3", "webm", "opus", "ogg", "wav"):
        cand = ep_dir / f"audio.{ext}"
        if cand.exists() and cand.stat().st_size > 10_000:
            existing_audio = cand
            break

    audio_path = existing_audio
    if audio_path is None:
        if progress_cb:
            progress_cb("正在下载 YouTube 音轨用于韵律分析...", 0.14)

        def dl_hook(d: dict):
            if not progress_cb:
                return
            if d.get("status") == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                done = d.get("downloaded_bytes") or 0
                if total > 0:
                    frac = 0.14 + 0.16 * min(1.0, done / total)
                    progress_cb(
                        f"正在下载 YouTube 音轨 ({done / 1e6:.1f} / {total / 1e6:.1f} MB)...",
                        frac,
                    )

        dl_opts = {
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
            "format": "bestaudio[ext=m4a]/bestaudio/best",
            "outtmpl": str(ep_dir / "audio.%(ext)s"),
            "progress_hooks": [dl_hook],
            "overwrites": True,
        }
        with yt_dlp.YoutubeDL(dl_opts) as ydl:
            ydl.download([canonical_url])

        for ext in ("m4a", "webm", "opus", "mp3", "ogg", "mp4", "wav"):
            cand = ep_dir / f"audio.{ext}"
            if cand.exists() and cand.stat().st_size > 10_000:
                audio_path = cand
                break

    if audio_path is None:
        raise RuntimeError("YouTube 音轨下载失败，请稍后重试")

    episode_meta = {
        "id": ep_id,
        "media_type": "youtube",
        "youtube_id": video_id,
        "title": title,
        "show": channel,
        "date": upload_date,
        "duration": duration,
        "source_url": canonical_url,
        "story_url": canonical_url,
        "audio_file": audio_path.name,
        "turn_count": len(spoken_turns),
        "turns": spoken_turns,
    }
    (ep_dir / "meta.json").write_text(
        json.dumps(episode_meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return episode_meta
