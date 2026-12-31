"""Local Web Server for Prosody Player (NPR Audio + Kinetic Prosody Visualizer).

Uses aiohttp for lightweight async HTTP serving with native Range-request
support for instant MP3 seeking, background download/alignment jobs, and
local persistent episode storage in `./data/<episode_id>/`.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import shutil
import threading
import time
import uuid
from pathlib import Path

import aiohttp
from aiohttp import web

from dictionary import get_words_ipa_map, lookup_word
from translator import build_bilingual_sentences, translate_sentences, translate_text
from voice_converter import (
    convert_episode_to_my_voice,
    get_episode_myvoice_paths,
    get_my_voice_status,
    is_episode_myvoice_fresh,
    resolve_voice_id,
    save_my_voice_sample,
)
from npr_fetcher import (
    fetch_npr_catalog,
    fetch_npr_episode,
    normalize_npr_url,
    parse_turns,
)
from article_fetcher import (
    ARTICLE_TTS_VOICES,
    CURATED_ARTICLE_PRESETS,
    DEFAULT_AI_SUMMARY_MODEL,
    DEFAULT_TTS_VOICE,
    OLLAMA_BASE_URL,
    add_article_feed,
    build_context_explain_messages,
    cache_article_offline_assets,
    create_article_annotation,
    delete_article_annotation,
    delete_article_local_cache,
    fetch_article_catalog,
    fetch_article_episode,
    fetch_article_reader_content,
    generate_article_ai_summary,
    generate_article_ai_translation,
    list_article_annotations,
    list_article_feeds,
    list_ollama_models,
    remove_article_feed,
    update_article_annotation,
)
from podcast_fetcher import (
    CURATED_PODCAST_PRESETS,
    add_podcast_feed,
    fetch_podcast_catalog,
    fetch_podcast_episode,
    list_podcast_feeds,
    remove_podcast_feed,
)
from youtube_fetcher import fetch_youtube_episode, parse_youtube_id
from book_manager import (
    SUPPORTED_BOOK_EXTS,
    create_book_annotation,
    delete_book,
    delete_book_annotation,
    delete_book_translations,
    detect_book_ext,
    generate_book_ai_summary,
    generate_book_ai_translation,
    get_book_detail,
    get_book_epub_asset,
    get_book_epub_chapter,
    get_book_page_image_path,
    get_book_page_text,
    get_book_translated_export_file,
    get_translated_copy_info,
    list_book_annotations,
    list_books,
    register_book,
    render_pdf_preview_png,
    resolve_pdf_reference,
    search_book_pdf,
    update_book_annotation,
    update_book_progress,
)


def _run_analyze_episode(ep_dir: Path, progress_cb=None):
    # Lazy-import torch/transformers/praat so the web server starts in <0.2s
    from aligner import analyze_episode

    return analyze_episode(ep_dir, progress_cb=progress_cb)

BASE_DIR = Path(__file__).parent.resolve()
STATIC_DIR = BASE_DIR / "static"
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# In-memory background job registry
JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()

# Serialize Google Translate requests globally so nothing runs concurrently
BILINGUAL_LOCK = threading.Lock()
BILINGUAL_INFLIGHT: set[str] = set()
BILINGUAL_INFLIGHT_GUARD = threading.Lock()

# Favorites persistence (`data/_favorites.json`)
FAVORITES_PATH = DATA_DIR / "_favorites.json"
FAVORITES_LOCK = threading.Lock()

# 7-day browse history persistence (`data/_history.json`, audio & articles only)
HISTORY_PATH = DATA_DIR / "_history.json"
HISTORY_LOCK = threading.Lock()
HISTORY_RETENTION_SECONDS = 7 * 86400


def _read_favorites() -> list[dict]:
    with FAVORITES_LOCK:
        if not FAVORITES_PATH.exists():
            return []
        try:
            raw = json.loads(FAVORITES_PATH.read_text(encoding="utf-8"))
            items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
            return [dict(x) for x in items if isinstance(x, dict) and x.get("id")]
        except Exception:
            return []


def _write_favorites(items: list[dict]) -> None:
    with FAVORITES_LOCK:
        payload = {"updated_at": time.time(), "items": items}
        tmp = FAVORITES_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(FAVORITES_PATH)


def _normalize_favorite_entry(entry: dict) -> dict:
    ep_id = str(entry.get("id") or "").strip()
    raw_source = str(entry.get("source") or "").strip().lower()
    raw_media = str(entry.get("media_type") or "").strip().lower()
    raw_kind = str(entry.get("kind") or "").strip().lower()

    if raw_kind == "article" or raw_source == "article" or raw_media == "article" or ep_id.startswith("art-"):
        kind = "article"
        source = "article"
        media_type = "article"
    else:
        kind = "audio"
        if raw_source in ("npr", "podcast", "youtube", "local"):
            source = raw_source
        elif ep_id.startswith("pod-") or raw_media == "podcast":
            source = "podcast"
        elif ep_id.startswith("yt-") or raw_media == "youtube":
            source = "youtube"
        elif ep_id.startswith("local-"):
            source = "local"
        else:
            source = "npr"
        media_type = raw_media or ("youtube" if source == "youtube" else ("podcast" if source == "podcast" else "audio"))

    return {
        "id": ep_id,
        "kind": kind,
        "source": source,
        "media_type": media_type,
        "youtube_id": str(entry.get("youtube_id") or "").strip(),
        "title": str(entry.get("title") or ep_id).strip(),
        "program": str(entry.get("program") or entry.get("show") or "").strip(),
        "program_tag": str(entry.get("program_tag") or entry.get("program") or entry.get("show") or "").strip(),
        "group": str(entry.get("group") or "").strip(),
        "date": str(entry.get("date") or "").strip(),
        "duration": int(round(float(entry.get("duration") or 0))),
        "story_url": str(entry.get("story_url") or entry.get("article_url") or "").strip(),
        "article_url": str(entry.get("article_url") or entry.get("story_url") or "").strip(),
        "transcript_url": str(entry.get("transcript_url") or "").strip(),
        "audio_url": str(entry.get("audio_url") or "").strip(),
        "summary": str(entry.get("summary") or "").strip(),
        "saved_at": float(entry.get("saved_at") or time.time()),
    }


def _upsert_favorite(entry: dict) -> dict:
    norm = _normalize_favorite_entry(entry)
    ep_id = norm["id"]
    with FAVORITES_LOCK:
        items: list[dict] = []
        if FAVORITES_PATH.exists():
            try:
                raw = json.loads(FAVORITES_PATH.read_text(encoding="utf-8"))
                raw_items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
                items = [dict(x) for x in raw_items if isinstance(x, dict) and x.get("id")]
            except Exception:
                items = []
        items = [x for x in items if x.get("id") != ep_id]
        items.insert(0, norm)
        payload = {"updated_at": time.time(), "items": items}
        tmp = FAVORITES_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(FAVORITES_PATH)
    return norm


def _remove_favorite_entry(ep_id: str) -> bool:
    with FAVORITES_LOCK:
        if not FAVORITES_PATH.exists():
            return False
        try:
            raw = json.loads(FAVORITES_PATH.read_text(encoding="utf-8"))
            raw_items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
            items = [dict(x) for x in raw_items if isinstance(x, dict) and x.get("id")]
        except Exception:
            return False
        new_items = [x for x in items if x.get("id") != ep_id]
        if len(new_items) == len(items):
            return False
        payload = {"updated_at": time.time(), "items": new_items}
        tmp = FAVORITES_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(FAVORITES_PATH)
        return True


def _read_history() -> list[dict]:
    cutoff = time.time() - HISTORY_RETENTION_SECONDS
    with HISTORY_LOCK:
        if not HISTORY_PATH.exists():
            return []
        try:
            raw = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
            items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
            kept = [
                dict(x)
                for x in items
                if isinstance(x, dict)
                and x.get("id")
                and not str(x.get("id")).startswith("book-")
                and float(x.get("viewed_at") or x.get("saved_at") or 0) >= cutoff
            ]
            kept.sort(key=lambda x: float(x.get("viewed_at") or x.get("saved_at") or 0), reverse=True)
            return kept
        except Exception:
            return []


def _upsert_history(entry: dict) -> dict:
    now_ts = time.time()
    cutoff = now_ts - HISTORY_RETENTION_SECONDS
    norm = _normalize_favorite_entry(entry)
    norm["viewed_at"] = float(entry.get("viewed_at") or now_ts)
    if entry.get("feed_id"):
        norm["feed_id"] = str(entry.get("feed_id")).strip()
    ep_id = norm["id"]
    with HISTORY_LOCK:
        items: list[dict] = []
        if HISTORY_PATH.exists():
            try:
                raw = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
                raw_items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
                items = [
                    dict(x)
                    for x in raw_items
                    if isinstance(x, dict)
                    and x.get("id")
                    and x.get("id") != ep_id
                    and not str(x.get("id")).startswith("book-")
                    and float(x.get("viewed_at") or x.get("saved_at") or 0) >= cutoff
                ]
            except Exception:
                items = []
        items.insert(0, norm)
        items.sort(key=lambda x: float(x.get("viewed_at") or x.get("saved_at") or 0), reverse=True)
        items = items[:400]
        payload = {"updated_at": now_ts, "items": items}
        tmp = HISTORY_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(HISTORY_PATH)
    return norm


def _remove_history_entry(ep_id: str) -> bool:
    with HISTORY_LOCK:
        if not HISTORY_PATH.exists():
            return False
        try:
            raw = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
            raw_items = raw.get("items") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
            items = [dict(x) for x in raw_items if isinstance(x, dict) and x.get("id")]
        except Exception:
            return False
        new_items = [x for x in items if x.get("id") != ep_id]
        if len(new_items) == len(items):
            return False
        payload = {"updated_at": time.time(), "items": new_items}
        tmp = HISTORY_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(HISTORY_PATH)
        return True


def _enrich_favorite_item(raw: dict, ready_map: dict[str, dict]) -> dict:
    item = _normalize_favorite_entry(raw)
    ep_id = item["id"]
    ep = ready_map.get(ep_id)
    item["cached"] = ep is not None
    if ep is not None:
        if not item["duration"] and ep.get("duration"):
            item["duration"] = int(round(float(ep.get("duration") or 0)))
        if not item["youtube_id"] and ep.get("youtube_id"):
            item["youtube_id"] = str(ep.get("youtube_id") or "")
        if not item["program"] and ep.get("show"):
            item["program"] = str(ep.get("show") or "")
        if not item["program_tag"]:
            item["program_tag"] = item["program"] or ("YouTube" if item["source"] == "youtube" else "本地")
    if item["kind"] == "article":
        page_exists = (DATA_DIR / "_article_pages" / f"{ep_id}.json").exists()
        item["offline_ready"] = bool(page_exists or item["cached"])
    else:
        item["offline_ready"] = bool(item["cached"])
    return item


def _finalize_favorite_if_requested(job_id: str, ep_dir: Path) -> None:
    fav_entry = None
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if job and job.get("favorite_on_done"):
            fav_entry = dict(job["favorite_on_done"])
    if not fav_entry:
        return
    prosody_path = ep_dir / "prosody.json"
    if prosody_path.exists():
        try:
            pdata = json.loads(prosody_path.read_text(encoding="utf-8"))
            if pdata.get("duration"):
                fav_entry["duration"] = int(round(float(pdata.get("duration") or 0)))
            if pdata.get("title") and not fav_entry.get("title"):
                fav_entry["title"] = pdata["title"]
            if pdata.get("date") and not fav_entry.get("date"):
                fav_entry["date"] = pdata["date"]
            if pdata.get("show") and not fav_entry.get("program"):
                fav_entry["program"] = pdata["show"]
            if pdata.get("youtube_id") and not fav_entry.get("youtube_id"):
                fav_entry["youtube_id"] = pdata["youtube_id"]
        except Exception:
            pass
    fav_entry["saved_at"] = time.time()
    _upsert_favorite(fav_entry)


def _update_job(job_id: str, **kwargs) -> None:
    with JOBS_LOCK:
        if job_id in JOBS:
            JOBS[job_id].update(kwargs)
            JOBS[job_id]["updated_at"] = time.time()


def _list_local_episodes() -> list[dict]:
    episodes: list[dict] = []
    if not DATA_DIR.exists():
        return episodes

    for entry in DATA_DIR.iterdir():
        if not entry.is_dir():
            continue
        prosody_path = entry / "prosody.json"
        meta_path = entry / "meta.json"
        if prosody_path.exists():
            try:
                # Read only lightweight header fields if possible, or parse json
                data = json.loads(prosody_path.read_text(encoding="utf-8"))
                episodes.append(
                    {
                        "id": data.get("id") or entry.name,
                        "media_type": data.get("media_type") or (
                            "youtube" if entry.name.startswith("yt-")
                            else ("podcast" if entry.name.startswith("pod-")
                            else ("article" if entry.name.startswith("art-") else "audio"))
                        ),
                        "youtube_id": data.get("youtube_id") or "",
                        "title": data.get("title") or entry.name,
                        "show": data.get("show") or "",
                        "date": data.get("date") or "",
                        "duration": data.get("duration") or 0,
                        "word_count": data.get("word_count") or 0,
                        "line_count": data.get("line_count") or 0,
                        "source_url": data.get("source_url") or "",
                        "ready": True,
                        "mtime": prosody_path.stat().st_mtime,
                    }
                )
            except Exception:
                continue
        elif meta_path.exists():
            try:
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
                episodes.append(
                    {
                        "id": meta.get("id") or entry.name,
                        "title": meta.get("title") or entry.name,
                        "show": meta.get("show") or "",
                        "date": meta.get("date") or "",
                        "duration": meta.get("duration") or 0,
                        "word_count": 0,
                        "line_count": 0,
                        "source_url": meta.get("source_url") or "",
                        "ready": False,
                        "mtime": meta_path.stat().st_mtime,
                    }
                )
            except Exception:
                continue

    episodes.sort(key=lambda e: e.get("mtime", 0), reverse=True)
    return episodes


def _safe_episode_dir(ep_id: str) -> Path:
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        raise web.HTTPBadRequest(text="Invalid episode ID")
    ep_dir = (DATA_DIR / ep_id).resolve()
    if ep_dir.parent != DATA_DIR.resolve():
        raise web.HTTPBadRequest(text="Invalid episode path")
    return ep_dir


# ---------------------------------------------------------------------------
# Route Handlers
# ---------------------------------------------------------------------------

async def handle_index(request: web.Request) -> web.StreamResponse:
    return web.FileResponse(STATIC_DIR / "index.html")


async def handle_list_episodes(request: web.Request) -> web.Response:
    episodes = await asyncio.to_thread(_list_local_episodes)
    return web.json_response({"episodes": episodes})


async def handle_get_prosody(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    prosody_path = ep_dir / "prosody.json"
    if not prosody_path.exists():
        raise web.HTTPNotFound(text="Prosody data not found for episode")
    _start_bilingual_prefetch(ep_id, ep_dir)
    return web.FileResponse(
        prosody_path,
        headers={"Content-Type": "application/json; charset=utf-8"},
    )


def _find_episode_audio(ep_dir: Path, prefer_vocals: bool = False) -> Path | None:
    if prefer_vocals:
        for name in ("vocals.m4a", "vocals.mp3", "vocals.wav", "vocals.ogg"):
            cand = ep_dir / name
            if cand.exists():
                return cand
    for name in ("audio.mp3", "audio.m4a", "audio.webm", "audio.opus", "audio.wav", "audio.ogg", "audio.flac"):
        cand = ep_dir / name
        if cand.exists():
            return cand
    return None


async def handle_get_audio(request: web.Request) -> web.StreamResponse:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    prefer_myvoice = request.query.get("myvoice", "0") in ("1", "true", "yes")
    if prefer_myvoice:
        voice_id = resolve_voice_id(request.query.get("voice_id") or "")
        if voice_id and is_episode_myvoice_fresh(ep_dir, voice_id=voice_id):
            out_audio, _ = get_episode_myvoice_paths(ep_dir, voice_id)
            return web.FileResponse(out_audio)
    prefer_vocals = request.query.get("vocals", "0") in ("1", "true", "yes")
    cand = _find_episode_audio(ep_dir, prefer_vocals=prefer_vocals)
    if cand is not None:
        return web.FileResponse(cand)
    raise web.HTTPNotFound(text="Audio file not found")


async def handle_get_word_clip(request: web.Request) -> web.Response:
    """Return a clean vocal WAV clip for a single clicked word (pre-separated vocals or on-demand Demucs)."""
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    try:
        start = float(request.query.get("start", "0"))
        end = float(request.query.get("end", "0"))
    except ValueError:
        raise web.HTTPBadRequest(text="Invalid start/end query params")

    if end <= start or end - start > 5.0:
        raise web.HTTPBadRequest(text="Invalid word clip duration")

    vocals_cand = None
    for name in ("vocals.m4a", "vocals.mp3", "vocals.wav", "vocals.ogg"):
        c = ep_dir / name
        if c.exists():
            vocals_cand = c
            break

    from vocal_separator import (
        extract_clean_word_wav,
        extract_raw_word_wav,
        is_demucs_installed,
    )

    if vocals_cand is not None:
        wav_bytes = await asyncio.to_thread(extract_raw_word_wav, vocals_cand, start, end)
        return web.Response(
            body=wav_bytes,
            content_type="audio/wav",
            headers={"Cache-Control": "private, max-age=3600"},
        )

    raw_audio = _find_episode_audio(ep_dir, prefer_vocals=False)
    if raw_audio is None:
        raise web.HTTPNotFound(text="Audio file not found")

    if not is_demucs_installed():
        return web.json_response({"error": "demucs not installed"}, status=503)

    try:
        wav_bytes = await asyncio.to_thread(extract_clean_word_wav, raw_audio, start, end)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=503)

    return web.Response(
        body=wav_bytes,
        content_type="audio/wav",
        headers={"Cache-Control": "private, max-age=3600"},
    )


async def handle_get_transcript(request: web.Request) -> web.StreamResponse:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    tr_path = ep_dir / "transcript.txt"
    if not tr_path.exists():
        raise web.HTTPNotFound(text="Transcript file not found")
    return web.FileResponse(
        tr_path,
        headers={
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": f'attachment; filename="{ep_id}_transcript.txt"',
        },
    )


def _is_bilingual_cache_fresh(ep_dir: Path) -> bool:
    prosody_path = ep_dir / "prosody.json"
    cache_path = ep_dir / "bilingual.json"
    if not prosody_path.exists() or not cache_path.exists():
        return False
    try:
        prosody_mtime = prosody_path.stat().st_mtime
        cached = json.loads(cache_path.read_text(encoding="utf-8"))
        return (
            isinstance(cached, dict)
            and isinstance(cached.get("sentences"), list)
            and bool(cached.get("sentences"))
            and float(cached.get("prosody_mtime") or 0) >= prosody_mtime
        )
    except Exception:
        return False


def _load_or_build_bilingual(ep_id: str, ep_dir: Path, refresh: bool = False) -> dict:
    prosody_path = ep_dir / "prosody.json"
    if not prosody_path.exists():
        raise FileNotFoundError("prosody.json not found")

    cache_path = ep_dir / "bilingual.json"

    def read_cached() -> dict | None:
        if not cache_path.exists():
            return None
        try:
            prosody_mtime = prosody_path.stat().st_mtime
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            if (
                isinstance(cached, dict)
                and isinstance(cached.get("sentences"), list)
                and cached.get("sentences")
                and float(cached.get("prosody_mtime") or 0) >= prosody_mtime
            ):
                return {
                    "id": ep_id,
                    "sentences": cached["sentences"],
                    "count": len(cached["sentences"]),
                    "cached": True,
                }
        except Exception:
            return None
        return None

    if not refresh:
        hit = read_cached()
        if hit is not None:
            return hit

    with BILINGUAL_LOCK:
        # Re-check after waiting on the lock (e.g. prefetch just finished)
        if not refresh:
            hit = read_cached()
            if hit is not None:
                return hit

        prosody_mtime = prosody_path.stat().st_mtime
        prosody_data = json.loads(prosody_path.read_text(encoding="utf-8"))
        sentences = build_bilingual_sentences(prosody_data)
        translate_sentences(sentences, source="en", target="zh-CN")

        payload = {
            "id": ep_id,
            "prosody_mtime": prosody_mtime,
            "updated_at": time.time(),
            "sentences": sentences,
        }
        tmp_path = ep_dir / "bilingual.json.tmp"
        tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp_path.replace(cache_path)

        return {
            "id": ep_id,
            "sentences": sentences,
            "count": len(sentences),
            "cached": False,
        }


def _start_bilingual_prefetch(ep_id: str, ep_dir: Path) -> None:
    """Kick off sequential background Google Translate once audio/prosody is ready."""
    if _is_bilingual_cache_fresh(ep_dir):
        return
    with BILINGUAL_INFLIGHT_GUARD:
        if ep_id in BILINGUAL_INFLIGHT:
            return
        BILINGUAL_INFLIGHT.add(ep_id)

    def _bg():
        try:
            _load_or_build_bilingual(ep_id, ep_dir, refresh=False)
        except Exception:
            pass
        finally:
            with BILINGUAL_INFLIGHT_GUARD:
                BILINGUAL_INFLIGHT.discard(ep_id)

    threading.Thread(target=_bg, daemon=True, name=f"bilingual-{ep_id}").start()


async def handle_get_bilingual(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    if not (ep_dir / "prosody.json").exists():
        raise web.HTTPNotFound(text="Episode not found")
    refresh = request.query.get("refresh", "0") in ("1", "true", "yes")
    try:
        result = await asyncio.to_thread(_load_or_build_bilingual, ep_id, ep_dir, refresh)
    except Exception as exc:
        raise web.HTTPBadGateway(text=f"Google Translate request failed: {exc}")
    return web.json_response(result)


async def handle_delete_episode(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    if ep_dir.exists():
        await asyncio.to_thread(shutil.rmtree, ep_dir)
    # If this was an audio episode (not an article with a cached offline reader page),
    # keep Favorites in sync since the local audio files were removed.
    article_page = DATA_DIR / "_article_pages" / f"{ep_id}.json"
    if not article_page.exists():
        await asyncio.to_thread(_remove_favorite_entry, ep_id)
    return web.json_response({"deleted": ep_id})


async def handle_npr_catalog(request: web.Request) -> web.Response:
    """Return NPR stories guaranteed to have both audio and transcript, annotated with local cache status."""
    refresh = request.query.get("refresh", "0") in ("1", "true", "yes")
    catalog = await asyncio.to_thread(fetch_npr_catalog, DATA_DIR, refresh)
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}

    items = []
    seen_ids = set()
    for raw in catalog.get("items", []):
        ep_id = raw["id"]
        seen_ids.add(ep_id)
        item = dict(raw)
        item["cached"] = ep_id in ready_map
        if "is_latest" not in item:
            item["is_latest"] = True
        items.append(item)

    # Also include older previously downloaded local, podcast & YouTube episodes (shown under "已下载" tab only)
    for ep in local_eps:
        if ep.get("ready") and ep["id"] not in seen_ids:
            is_yt = ep.get("media_type") == "youtube" or ep["id"].startswith("yt-")
            is_pod = ep.get("media_type") == "podcast" or ep["id"].startswith("pod-")
            is_art = ep.get("media_type") == "article" or ep["id"].startswith("art-")
            if is_yt:
                tag = "YouTube"
            elif is_pod or is_art:
                tag = ep.get("show") or ("Podcast" if is_pod else "文章")
            elif ep["id"].startswith("local-"):
                tag = "Local"
            else:
                tag = "已缓存"
            items.append(
                {
                    "id": ep["id"],
                    "media_type": "youtube" if is_yt else ("podcast" if is_pod else ("article" if is_art else "audio")),
                    "youtube_id": ep.get("youtube_id") or "",
                    "title": ep.get("title") or ep["id"],
                    "program": ep.get("show") or ("YouTube" if is_yt else ("Podcast" if is_pod else ("文章" if is_art else "已下载"))),
                    "program_tag": tag,
                    "program_slug": "cached",
                    "date": ep.get("date") or "",
                    "duration": int(round(ep.get("duration") or 0)),
                    "transcript_url": ep.get("source_url") or f"https://www.npr.org/transcripts/{ep['id']}",
                    "story_url": "",
                    "cached": True,
                    "is_latest": False,
                }
            )

    return web.json_response(
        {
            "fetched_at": catalog.get("fetched_at", 0),
            "count": len(items),
            "items": items,
        }
    )


async def handle_import_npr(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    url = (payload.get("url") or "").strip()
    force = bool(payload.get("force", False))

    try:
        transcript_url, ep_id = normalize_npr_url(url)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)

    ep_dir = _safe_episode_dir(ep_id)
    if not force and (ep_dir / "prosody.json").exists() and (ep_dir / "audio.mp3").exists():
        return web.json_response(
            {
                "cached": True,
                "episode_id": ep_id,
                "message": "已在本地缓存，立即加载",
            }
        )

    # Reuse existing in-flight job for the same episode to avoid duplicate work
    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing.get("episode_id") == ep_id and existing.get("status") == "running":
                return web.json_response(
                    {"cached": False, "job_id": existing["job_id"], "episode_id": ep_id}
                )

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "准备下载 NPR 音频与文本...",
            "error": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            fetch_npr_episode(transcript_url, DATA_DIR, progress_cb=cb)
            _run_analyze_episode(ep_dir, progress_cb=cb)
            _finalize_favorite_if_requested(job_id, ep_dir)
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="完成！正在打开播放器...",
            )
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"处理失败: {exc}",
            )

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response(
        {"cached": False, "job_id": job_id, "episode_id": ep_id}
    )


async def handle_import_youtube(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    url = (payload.get("url") or "").strip()
    force = bool(payload.get("force", False))
    remove_bgm = bool(payload.get("remove_bgm", False))

    try:
        video_id = parse_youtube_id(url)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)

    ep_id = f"yt-{video_id}"
    ep_dir = _safe_episode_dir(ep_id)
    has_vocals = any((ep_dir / f"vocals.{ext}").exists() for ext in ("m4a", "mp3", "wav", "ogg"))
    if not force and (ep_dir / "prosody.json").exists() and (not remove_bgm or has_vocals):
        return web.json_response(
            {
                "cached": True,
                "episode_id": ep_id,
                "message": "该 YouTube 视频已在本地缓存，立即加载",
            }
        )

    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing.get("episode_id") == ep_id and existing.get("status") == "running":
                return web.json_response(
                    {"cached": False, "job_id": existing["job_id"], "episode_id": ep_id}
                )

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "准备拉取 YouTube 音轨与英文字幕...",
            "error": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            # Skip re-downloading if audio & meta already exist and user only requested BGM removal
            raw_audio = _find_episode_audio(ep_dir, prefer_vocals=False)
            if force or raw_audio is None or not (ep_dir / "meta.json").exists():
                fetch_youtube_episode(url, DATA_DIR, progress_cb=cb)
                raw_audio = _find_episode_audio(ep_dir, prefer_vocals=False)

            if remove_bgm and raw_audio is not None:
                from vocal_separator import is_demucs_installed, separate_full_vocals

                if is_demucs_installed():
                    separate_full_vocals(raw_audio, ep_dir / "vocals.m4a", progress_cb=cb)
                else:
                    cb("未安装 demucs，跳过整轨去背景音乐，继续对齐...", 0.30)

            _run_analyze_episode(ep_dir, progress_cb=cb)
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="YouTube 韵律解析完成！正在打开播放器...",
            )
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"YouTube 处理失败: {exc}",
            )

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response(
        {"cached": False, "job_id": job_id, "episode_id": ep_id}
    )


# ---------------------------------------------------------------------------
# Podcast RSS Subscriptions & Auto-Whisper Import
# ---------------------------------------------------------------------------

async def handle_list_podcast_feeds(request: web.Request) -> web.Response:
    feeds = await asyncio.to_thread(list_podcast_feeds, DATA_DIR)
    return web.json_response({"feeds": feeds, "presets": CURATED_PODCAST_PRESETS})


async def handle_add_podcast_feed(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    url = (payload.get("url") or "").strip()
    custom_title = (payload.get("title") or "").strip()
    custom_tag = (payload.get("tag") or "").strip()
    custom_group = (payload.get("group") or "").strip()
    if not url:
        return web.json_response({"error": "请填写播客 RSS 链接"}, status=400)

    try:
        feed, items = await asyncio.to_thread(
            add_podcast_feed, url, DATA_DIR, custom_title, custom_tag, custom_group
        )
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"订阅失败：{exc}"}, status=502)

    return web.json_response({"feed": feed, "item_count": len(items)})


async def handle_delete_podcast_feed(request: web.Request) -> web.Response:
    feed_id = (request.match_info.get("feed_id") or "").strip()
    if not feed_id or not re.match(r"^[A-Za-z0-9_\-]+$", feed_id):
        raise web.HTTPBadRequest(text="Invalid feed ID")
    removed = await asyncio.to_thread(remove_podcast_feed, feed_id, DATA_DIR)
    if not removed:
        raise web.HTTPNotFound(text="Podcast feed not found")
    return web.json_response({"deleted": feed_id})


async def handle_podcast_catalog(request: web.Request) -> web.Response:
    refresh = request.query.get("refresh", "0") in ("1", "true", "yes")
    catalog = await asyncio.to_thread(fetch_podcast_catalog, DATA_DIR, refresh)
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}

    items = []
    seen_ids = set()
    for raw in catalog.get("items", []):
        ep_id = raw["id"]
        seen_ids.add(ep_id)
        item = dict(raw)
        item["cached"] = ep_id in ready_map
        items.append(item)

    # Also include already-downloaded podcast episodes whose feed was later unsubscribed
    for ep in local_eps:
        if ep.get("ready") and ep["id"].startswith("pod-") and ep["id"] not in seen_ids:
            items.append(
                {
                    "id": ep["id"],
                    "source": "podcast",
                    "feed_id": "cached",
                    "media_type": "podcast",
                    "title": ep.get("title") or ep["id"],
                    "program": ep.get("show") or "Podcast",
                    "program_tag": ep.get("show") or "Podcast",
                    "program_slug": "cached",
                    "date": ep.get("date") or "",
                    "duration": int(round(ep.get("duration") or 0)),
                    "audio_url": "",
                    "story_url": ep.get("source_url") or "",
                    "transcript_url": "",
                    "transcript_type": "",
                    "has_transcript": False,
                    "cached": True,
                }
            )

    return web.json_response(
        {
            "fetched_at": catalog.get("fetched_at", 0),
            "feeds": catalog.get("feeds", []),
            "presets": CURATED_PODCAST_PRESETS,
            "count": len(items),
            "items": items,
            "errors": catalog.get("errors", []),
        }
    )


async def handle_import_podcast(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("episode_id") or payload.get("id") or "").strip()
    audio_url = (payload.get("audio_url") or "").strip()
    force = bool(payload.get("force", False))

    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的播客节目 ID"}, status=400)
    if not audio_url:
        return web.json_response({"error": "缺少播客音频链接"}, status=400)

    ep_dir = _safe_episode_dir(ep_id)
    if not force and (ep_dir / "prosody.json").exists() and _find_episode_audio(ep_dir) is not None:
        return web.json_response(
            {
                "cached": True,
                "episode_id": ep_id,
                "message": "该播客已在本地缓存，立即加载",
            }
        )

    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing.get("episode_id") == ep_id and existing.get("status") == "running":
                return web.json_response(
                    {"cached": False, "job_id": existing["job_id"], "episode_id": ep_id}
                )

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "准备下载播客音频...",
            "error": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    episode_spec = {
        "id": ep_id,
        "audio_url": audio_url,
        "title": payload.get("title") or ep_id,
        "program": payload.get("program") or payload.get("show") or "Podcast",
        "program_tag": payload.get("program_tag") or "",
        "feed_id": payload.get("feed_id") or "",
        "date": payload.get("date") or "",
        "duration": payload.get("duration") or 0,
        "story_url": payload.get("story_url") or "",
        "transcript_url": payload.get("transcript_url") or "",
        "transcript_type": payload.get("transcript_type") or "",
    }

    def worker():
        def fetch_cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        def align_cb(msg: str, prog: float):
            # Map aligner's [0.30..0.98] cleanly into [0.46..0.99] after download + Whisper ASR
            scaled = 0.46 + 0.53 * max(0.0, min(1.0, (float(prog) - 0.25) / 0.75))
            _update_job(job_id, message=msg, progress=round(scaled, 3))

        try:
            fetch_podcast_episode(episode_spec, DATA_DIR, progress_cb=fetch_cb)
            _run_analyze_episode(ep_dir, progress_cb=align_cb)
            _finalize_favorite_if_requested(job_id, ep_dir)
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="播客解析完成！正在打开播放器...",
            )
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"播客处理失败: {exc}",
            )

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response(
        {"cached": False, "job_id": job_id, "episode_id": ep_id}
    )


# ---------------------------------------------------------------------------
# Text-Only Article RSS Subscriptions & Neural TTS Synthesis (edge-tts)
# ---------------------------------------------------------------------------

async def handle_list_article_feeds(request: web.Request) -> web.Response:
    feeds = await asyncio.to_thread(list_article_feeds, DATA_DIR)
    return web.json_response(
        {
            "feeds": feeds,
            "presets": CURATED_ARTICLE_PRESETS,
            "voices": ARTICLE_TTS_VOICES,
            "default_voice": DEFAULT_TTS_VOICE,
        }
    )


async def handle_add_article_feed(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    url = (payload.get("url") or "").strip()
    custom_title = (payload.get("title") or "").strip()
    custom_tag = (payload.get("tag") or "").strip()
    custom_group = (payload.get("group") or "").strip()
    if not url:
        return web.json_response({"error": "请填写文章 RSS 链接"}, status=400)

    try:
        feed, items = await asyncio.to_thread(
            add_article_feed, url, DATA_DIR, custom_title, custom_tag, custom_group
        )
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"订阅失败：{exc}"}, status=502)

    return web.json_response({"feed": feed, "item_count": len(items)})


async def handle_delete_article_feed(request: web.Request) -> web.Response:
    feed_id = (request.match_info.get("feed_id") or "").strip()
    if not feed_id or not re.match(r"^[A-Za-z0-9_\-]+$", feed_id):
        raise web.HTTPBadRequest(text="Invalid feed ID")
    removed = await asyncio.to_thread(remove_article_feed, feed_id, DATA_DIR)
    if not removed:
        raise web.HTTPNotFound(text="Article feed not found")
    return web.json_response({"deleted": feed_id})


async def handle_article_catalog(request: web.Request) -> web.Response:
    refresh = request.query.get("refresh", "0") in ("1", "true", "yes")
    catalog = await asyncio.to_thread(fetch_article_catalog, DATA_DIR, refresh)
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}

    items = []
    seen_ids = set()
    for raw in catalog.get("items", []):
        ep_id = raw["id"]
        seen_ids.add(ep_id)
        # Keep response light by omitting raw HTML body (server reads it from cache on import)
        item = {k: v for k, v in raw.items() if k != "content_html"}
        item["cached"] = ep_id in ready_map
        if ep_id in ready_map:
            item["duration"] = int(round(ready_map[ep_id].get("duration") or 0))
        items.append(item)

    for ep in local_eps:
        if ep.get("ready") and ep["id"].startswith("art-") and ep["id"] not in seen_ids:
            items.append(
                {
                    "id": ep["id"],
                    "source": "article",
                    "media_type": "article",
                    "feed_id": "cached",
                    "group": ep.get("show") or "文章",
                    "title": ep.get("title") or ep["id"],
                    "program": ep.get("show") or "文章",
                    "program_tag": ep.get("show") or "文章",
                    "program_slug": "cached",
                    "date": ep.get("date") or "",
                    "duration": int(round(ep.get("duration") or 0)),
                    "article_url": ep.get("source_url") or "",
                    "story_url": ep.get("source_url") or "",
                    "summary": "",
                    "cached": True,
                }
            )

    return web.json_response(
        {
            "fetched_at": catalog.get("fetched_at", 0),
            "feeds": catalog.get("feeds", []),
            "presets": CURATED_ARTICLE_PRESETS,
            "voices": ARTICLE_TTS_VOICES,
            "default_voice": DEFAULT_TTS_VOICE,
            "count": len(items),
            "items": items,
            "errors": catalog.get("errors", []),
        }
    )


async def handle_get_article_content(request: web.Request) -> web.Response:
    """Fetch & return sanitized editorial HTML for instant reading without running TTS."""
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("episode_id") or payload.get("id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)

    force_refresh = bool(payload.get("refresh", False))
    article_spec = {
        "id": ep_id,
        "title": payload.get("title") or ep_id,
        "program": payload.get("program") or payload.get("show") or "",
        "group": payload.get("group") or "",
        "date": payload.get("date") or "",
        "article_url": payload.get("article_url") or payload.get("story_url") or "",
        "story_url": payload.get("story_url") or payload.get("article_url") or "",
        "summary": payload.get("summary") or "",
    }
    try:
        content = await asyncio.to_thread(fetch_article_reader_content, article_spec, DATA_DIR, force_refresh)
    except Exception as exc:
        return web.json_response({"error": f"获取文章正文失败：{exc}"}, status=502)

    ep_dir = _safe_episode_dir(ep_id)
    has_audio = (ep_dir / "prosody.json").exists() and _find_episode_audio(ep_dir) is not None
    content = dict(content)
    content["has_audio"] = has_audio
    return web.json_response(content)


async def handle_get_article_asset(request: web.Request) -> web.StreamResponse:
    """Serve locally cached article images so favorited articles render 100% offline."""
    art_id = (request.match_info.get("art_id") or "").strip()
    filename = (request.match_info.get("filename") or "").strip()
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        raise web.HTTPBadRequest(text="Invalid article ID")
    if not filename or not re.match(r"^[A-Za-z0-9._\-]+$", filename) or ".." in filename:
        raise web.HTTPBadRequest(text="Invalid asset filename")
    assets_root = (DATA_DIR / "_article_pages" / f"{art_id}_assets").resolve()
    target = (assets_root / filename).resolve()
    if target.parent != assets_root or not target.is_file():
        raise web.HTTPNotFound(text="Article asset not found")
    return web.FileResponse(target, headers={"Cache-Control": "public, max-age=86400"})


async def handle_list_favorites(request: web.Request) -> web.Response:
    """Return all favorited audio episodes and articles (works 100% offline)."""
    raw_items = await asyncio.to_thread(_read_favorites)
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
    items = [_enrich_favorite_item(it, ready_map) for it in raw_items]
    items.sort(key=lambda x: float(x.get("saved_at") or 0), reverse=True)
    return web.json_response({"count": len(items), "items": items})


async def handle_list_history(request: web.Request) -> web.Response:
    """Return audio episodes and articles browsed within the last 7 days, newest first."""
    raw_items = await asyncio.to_thread(_read_history)
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
    items = []
    for raw in raw_items:
        enriched = _enrich_favorite_item(raw, ready_map)
        enriched["viewed_at"] = float(raw.get("viewed_at") or raw.get("saved_at") or 0)
        if raw.get("feed_id"):
            enriched["feed_id"] = raw["feed_id"]
        items.append(enriched)
    items.sort(key=lambda x: float(x.get("viewed_at") or 0), reverse=True)
    return web.json_response({"count": len(items), "items": items})


async def handle_record_history(request: web.Request) -> web.Response:
    """Record a viewed audio episode or article into the 7-day browse history."""
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = str(payload.get("id") or payload.get("episode_id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id) or ep_id.startswith("book-"):
        return web.json_response({"error": "无效的历史记录项目 ID"}, status=400)

    saved = await asyncio.to_thread(_upsert_history, {**payload, "id": ep_id, "viewed_at": time.time()})
    local_eps = await asyncio.to_thread(_list_local_episodes)
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
    enriched = _enrich_favorite_item(saved, ready_map)
    enriched["viewed_at"] = float(saved.get("viewed_at") or time.time())
    if saved.get("feed_id"):
        enriched["feed_id"] = saved["feed_id"]
    return web.json_response({"item": enriched})


async def handle_delete_history(request: web.Request) -> web.Response:
    ep_id = (request.match_info.get("ep_id") or "").strip()
    removed = await asyncio.to_thread(_remove_history_entry, ep_id)
    return web.json_response({"deleted": ep_id, "removed": removed})


async def handle_add_favorite(request: web.Request) -> web.Response:
    """Favorite an audio episode or article and save it locally for offline browsing."""
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("id") or payload.get("episode_id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的项目 ID"}, status=400)

    fav_base = _normalize_favorite_entry({**payload, "id": ep_id, "saved_at": time.time()})

    # 1. Article: fetch & cache full reader HTML + images locally (offline-ready immediately!)
    if fav_base["kind"] == "article":
        article_spec = {
            "id": ep_id,
            "title": fav_base["title"],
            "program": fav_base["program"],
            "group": fav_base["group"],
            "date": fav_base["date"],
            "article_url": fav_base["article_url"] or fav_base["story_url"],
            "story_url": fav_base["story_url"] or fav_base["article_url"],
            "summary": fav_base["summary"],
        }
        try:
            page = await asyncio.to_thread(cache_article_offline_assets, article_spec, DATA_DIR)
        except Exception as exc:
            return web.json_response({"error": f"离线保存文章失败：{exc}"}, status=502)

        fav_base["title"] = page.get("title") or fav_base["title"]
        fav_base["program"] = page.get("program") or fav_base["program"]
        fav_base["program_tag"] = fav_base["program_tag"] or fav_base["program"] or fav_base["group"] or "文章"
        fav_base["group"] = page.get("group") or fav_base["group"]
        fav_base["date"] = page.get("date") or fav_base["date"]
        fav_base["article_url"] = page.get("article_url") or fav_base["article_url"]
        fav_base["story_url"] = fav_base["article_url"] or fav_base["story_url"]
        fav_base["summary"] = page.get("summary") or fav_base["summary"]
        saved = await asyncio.to_thread(_upsert_favorite, fav_base)
        local_eps = await asyncio.to_thread(_list_local_episodes)
        ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
        return web.json_response({
            "status": "saved",
            "cached": True,
            "item": _enrich_favorite_item(saved, ready_map),
        })

    # 2. Audio already downloaded & analyzed locally (NPR cached / Podcast cached / YouTube / Local)
    ep_dir = _safe_episode_dir(ep_id)
    if (ep_dir / "prosody.json").exists() and _find_episode_audio(ep_dir) is not None:
        try:
            pdata = json.loads((ep_dir / "prosody.json").read_text(encoding="utf-8"))
            if pdata.get("title") and fav_base["title"] == ep_id:
                fav_base["title"] = pdata["title"]
            if pdata.get("duration"):
                fav_base["duration"] = int(round(float(pdata.get("duration") or 0)))
            if pdata.get("show") and not fav_base["program"]:
                fav_base["program"] = pdata["show"]
            if pdata.get("date") and not fav_base["date"]:
                fav_base["date"] = pdata["date"]
            if pdata.get("youtube_id") and not fav_base["youtube_id"]:
                fav_base["youtube_id"] = pdata["youtube_id"]
            if pdata.get("source_url") and not fav_base["story_url"]:
                fav_base["story_url"] = pdata["source_url"]
        except Exception:
            pass
        saved = await asyncio.to_thread(_upsert_favorite, fav_base)
        local_eps = await asyncio.to_thread(_list_local_episodes)
        ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
        return web.json_response({
            "status": "saved",
            "cached": True,
            "item": _enrich_favorite_item(saved, ready_map),
        })

    # 3. Audio not yet downloaded locally -> reuse existing running job or launch download + analysis
    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing.get("episode_id") == ep_id and existing.get("status") == "running":
                existing["favorite_on_done"] = fav_base
                return web.json_response({
                    "status": "downloading",
                    "cached": False,
                    "job_id": existing["job_id"],
                    "episode_id": ep_id,
                })

    if fav_base["source"] == "podcast":
        audio_url = fav_base["audio_url"]
        if not audio_url:
            return web.json_response({"error": "缺少播客音频链接，无法下载收藏"}, status=400)
        job_id = uuid.uuid4().hex[:12]
        with JOBS_LOCK:
            JOBS[job_id] = {
                "job_id": job_id,
                "episode_id": ep_id,
                "status": "running",
                "progress": 0.02,
                "message": "正在下载播客音频以离线收藏...",
                "error": None,
                "favorite_on_done": fav_base,
                "created_at": time.time(),
                "updated_at": time.time(),
            }
        episode_spec = {
            "id": ep_id,
            "audio_url": audio_url,
            "title": fav_base["title"],
            "program": fav_base["program"] or "Podcast",
            "program_tag": fav_base["program_tag"],
            "feed_id": str(payload.get("feed_id") or ""),
            "date": fav_base["date"],
            "duration": fav_base["duration"],
            "story_url": fav_base["story_url"],
            "transcript_url": fav_base["transcript_url"],
            "transcript_type": str(payload.get("transcript_type") or ""),
        }

        def pod_worker():
            def fetch_cb(msg: str, prog: float):
                _update_job(job_id, message=msg, progress=round(float(prog), 3))

            def align_cb(msg: str, prog: float):
                scaled = 0.46 + 0.53 * max(0.0, min(1.0, (float(prog) - 0.25) / 0.75))
                _update_job(job_id, message=msg, progress=round(scaled, 3))

            try:
                fetch_podcast_episode(episode_spec, DATA_DIR, progress_cb=fetch_cb)
                _run_analyze_episode(ep_dir, progress_cb=align_cb)
                _finalize_favorite_if_requested(job_id, ep_dir)
                _update_job(job_id, status="done", progress=1.0, message="已离线保存并加入收藏！")
                _start_bilingual_prefetch(ep_id, ep_dir)
            except Exception as exc:
                _update_job(job_id, status="error", error=str(exc), message=f"收藏下载失败: {exc}")

        threading.Thread(target=pod_worker, daemon=True).start()
        return web.json_response({
            "status": "downloading",
            "cached": False,
            "job_id": job_id,
            "episode_id": ep_id,
        })

    # NPR download + analysis
    npr_url = fav_base["transcript_url"] or fav_base["story_url"] or f"https://www.npr.org/transcripts/{ep_id}"
    try:
        transcript_url, norm_id = normalize_npr_url(npr_url)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)

    ep_id = norm_id
    ep_dir = _safe_episode_dir(ep_id)
    fav_base["id"] = ep_id
    fav_base["transcript_url"] = transcript_url

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "正在下载 NPR 音频与文稿以离线收藏...",
            "error": None,
            "favorite_on_done": fav_base,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def npr_worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            fetch_npr_episode(transcript_url, DATA_DIR, progress_cb=cb)
            _run_analyze_episode(ep_dir, progress_cb=cb)
            _finalize_favorite_if_requested(job_id, ep_dir)
            _update_job(job_id, status="done", progress=1.0, message="已离线保存并加入收藏！")
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(job_id, status="error", error=str(exc), message=f"收藏下载失败: {exc}")

    threading.Thread(target=npr_worker, daemon=True).start()
    return web.json_response({
        "status": "downloading",
        "cached": False,
        "job_id": job_id,
        "episode_id": ep_id,
    })


async def handle_delete_favorite(request: web.Request) -> web.Response:
    """Remove an item from Favorites and (by default) delete all its local offline files."""
    ep_id = (request.match_info.get("ep_id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        raise web.HTTPBadRequest(text="Invalid favorite ID")

    delete_local = request.query.get("delete_local", "1") in ("1", "true", "yes")
    await asyncio.to_thread(_remove_favorite_entry, ep_id)

    if delete_local:
        ep_dir = _safe_episode_dir(ep_id)
        if ep_dir.exists():
            await asyncio.to_thread(shutil.rmtree, ep_dir)
        await asyncio.to_thread(delete_article_local_cache, ep_id, DATA_DIR)

    return web.json_response({"deleted": ep_id, "deleted_local": delete_local})


async def handle_list_ai_models(request: web.Request) -> web.Response:
    """List installed local Ollama models available for AI article summaries."""
    info = await asyncio.to_thread(list_ollama_models)
    return web.json_response(info)


async def handle_ai_explain(request: web.Request) -> web.StreamResponse:
    """Stream context-aware English learning explanation from local Ollama for selected text + paragraph."""
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)

    selected = re.sub(r"\s+", " ", str(payload.get("text") or "")).strip()
    paragraph = re.sub(r"\s+", " ", str(payload.get("paragraph") or "")).strip()
    title = re.sub(r"\s+", " ", str(payload.get("title") or "")).strip()
    req_model = str(payload.get("model") or "").strip()

    if not selected:
        return web.json_response({"error": "选中文本不能为空"}, status=400)

    ollama_info = await asyncio.to_thread(list_ollama_models)
    if not ollama_info.get("available") or not ollama_info.get("models"):
        return web.json_response({"error": "未检测到本地 Ollama 模型"}, status=503)

    models = ollama_info["models"]
    model = req_model if (req_model and req_model in models) else ollama_info.get("default_model") or models[0]
    messages = build_context_explain_messages(selected, paragraph, title)

    resp = web.StreamResponse(
        status=200,
        headers={
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
    await resp.prepare(request)

    async def _send_obj(obj: dict) -> None:
        await resp.write((json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8"))

    await _send_obj({"model": model})

    chat_url = f"{OLLAMA_BASE_URL}/api/chat"
    body_base = {
        "model": model,
        "messages": messages,
        "stream": True,
        "options": {"temperature": 0.35, "num_predict": 700},
    }

    async def _stream_upstream(upstream_resp) -> None:
        if upstream_resp.status != 200:
            err_txt = (await upstream_resp.text())[:240]
            await _send_obj({"error": f"Ollama 返回 HTTP {upstream_resp.status}: {err_txt}"})
            return
        async for raw_line in upstream_resp.content:
            line = raw_line.decode("utf-8", errors="ignore").strip()
            if not line:
                continue
            try:
                chunk = json.loads(line)
            except Exception:
                continue
            delta = ((chunk.get("message") or {}).get("content")) or ""
            if delta:
                await _send_obj({"delta": delta})
            if chunk.get("done"):
                break
        await _send_obj({"done": True, "model": model})

    try:
        timeout = aiohttp.ClientTimeout(total=180, sock_read=90)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.post(chat_url, json={**body_base, "think": False}) as upstream:
                if upstream.status == 400:
                    async with session.post(chat_url, json=body_base) as upstream2:
                        await _stream_upstream(upstream2)
                else:
                    await _stream_upstream(upstream)
    except (asyncio.CancelledError, ConnectionResetError):
        return resp
    except Exception as exc:
        try:
            await _send_obj({"error": f"本地 AI 解释失败：{exc}"})
        except Exception:
            pass

    try:
        await resp.write_eof()
    except Exception:
        pass
    return resp


async def handle_article_ai_summary(request: web.Request) -> web.Response:
    """Generate (or return cached) bilingual AI summary for an article on demand."""
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("episode_id") or payload.get("id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)

    model = (payload.get("model") or "").strip()
    force = bool(payload.get("force", False))
    article = {
        "id": ep_id,
        "title": (payload.get("title") or "").strip(),
        "program": (payload.get("program") or "").strip(),
        "group": (payload.get("group") or "").strip(),
        "date": (payload.get("date") or "").strip(),
        "article_url": (payload.get("article_url") or payload.get("story_url") or "").strip(),
        "story_url": (payload.get("story_url") or payload.get("article_url") or "").strip(),
        "summary": (payload.get("summary") or "").strip(),
    }

    try:
        summary = await asyncio.to_thread(
            generate_article_ai_summary,
            ep_id,
            DATA_DIR,
            model,
            force,
            article,
        )
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=502)

    return web.json_response({"id": ep_id, "ai_summary": summary})


async def handle_article_ai_translation(request: web.Request) -> web.Response:
    """Translate full article HTML to Chinese via local Ollama (async job with progress + local cache)."""
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("episode_id") or payload.get("id") or "").strip()
    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)

    model = (payload.get("model") or "").strip()
    force = bool(payload.get("force", False))
    article = {
        "id": ep_id,
        "title": (payload.get("title") or "").strip(),
        "program": (payload.get("program") or "").strip(),
        "group": (payload.get("group") or "").strip(),
        "date": (payload.get("date") or "").strip(),
        "article_url": (payload.get("article_url") or payload.get("story_url") or "").strip(),
        "story_url": (payload.get("story_url") or payload.get("article_url") or "").strip(),
        "summary": (payload.get("summary") or "").strip(),
    }

    # Instant hit if already translated and not forcing regeneration
    if not force:
        cache_file = DATA_DIR / "_article_pages" / f"{ep_id}.json"
        if cache_file.exists():
            try:
                cached_page = json.loads(cache_file.read_text(encoding="utf-8"))
                existing = cached_page.get("ai_translation")
                if isinstance(existing, dict) and existing.get("body_html_zh"):
                    return web.json_response({
                        "cached": True,
                        "id": ep_id,
                        "ai_translation": existing,
                    })
            except Exception:
                pass

    # Reuse existing running translation job for the same article
    with JOBS_LOCK:
        for existing_job in JOBS.values():
            if (
                existing_job.get("job_type") == "article_translate"
                and existing_job.get("episode_id") == ep_id
                and existing_job.get("status") == "running"
            ):
                return web.json_response({
                    "cached": False,
                    "id": ep_id,
                    "job_id": existing_job["job_id"],
                })

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "job_type": "article_translate",
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "正在准备 AI 全文翻译…",
            "error": None,
            "ai_translation": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            tr = generate_article_ai_translation(
                ep_id,
                DATA_DIR,
                model=model,
                force_refresh=force,
                article=article,
                progress_cb=cb,
            )
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="全文 AI 翻译完成",
                ai_translation=tr,
            )
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"AI 翻译失败: {exc}",
            )

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response({"cached": False, "id": ep_id, "job_id": job_id})


async def handle_list_article_annotations(request: web.Request) -> web.Response:
    art_id = (request.match_info.get("art_id") or "").strip()
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)
    items = await asyncio.to_thread(list_article_annotations, art_id, DATA_DIR)
    return web.json_response({"article_id": art_id, "items": items, "count": len(items)})


def _ensure_article_favorited_offline(art_id: str, article_meta: dict | None = None) -> tuple[dict | None, bool]:
    """Ensure an annotated article is saved locally (with offline assets) and added to Favorites."""
    meta = article_meta if isinstance(article_meta, dict) else {}
    existing_favs = _read_favorites()
    existing_entry = next((it for it in existing_favs if it.get("id") == art_id), None)

    cache_file = DATA_DIR / "_article_pages" / f"{art_id}.json"
    cached_page: dict = {}
    if cache_file.exists():
        try:
            cached_page = json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            cached_page = {}

    article_spec = {
        "id": art_id,
        "title": cached_page.get("title") or meta.get("title") or (existing_entry or {}).get("title") or art_id,
        "program": cached_page.get("program") or meta.get("program") or (existing_entry or {}).get("program") or "",
        "program_tag": meta.get("program_tag") or cached_page.get("program") or cached_page.get("group") or meta.get("group") or "文章",
        "group": cached_page.get("group") or meta.get("group") or (existing_entry or {}).get("group") or "",
        "feed_id": meta.get("feed_id") or (existing_entry or {}).get("feed_id") or "",
        "date": cached_page.get("date") or meta.get("date") or (existing_entry or {}).get("date") or "",
        "article_url": cached_page.get("article_url") or meta.get("article_url") or meta.get("story_url") or (existing_entry or {}).get("article_url") or "",
        "story_url": cached_page.get("article_url") or meta.get("story_url") or meta.get("article_url") or (existing_entry or {}).get("story_url") or "",
        "summary": cached_page.get("summary") or meta.get("summary") or (existing_entry or {}).get("summary") or "",
    }

    was_new = existing_entry is None
    if was_new:
        fav_base = _normalize_favorite_entry({
            **article_spec,
            "kind": "article",
            "source": "article",
            "media_type": "article",
            "saved_at": time.time(),
        })
        saved = _upsert_favorite(fav_base)
    else:
        saved = existing_entry

    # Cache full reader HTML + inline/hero images locally in background so annotation stays instant
    if not cached_page.get("offline_assets_cached"):
        def _bg_cache():
            try:
                cache_article_offline_assets(article_spec, DATA_DIR)
            except Exception:
                pass
        threading.Thread(target=_bg_cache, daemon=True).start()

    local_eps = _list_local_episodes()
    ready_map = {e["id"]: e for e in local_eps if e.get("ready")}
    return _enrich_favorite_item(saved, ready_map), was_new


async def handle_create_article_annotation(request: web.Request) -> web.Response:
    art_id = (request.match_info.get("art_id") or "").strip()
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)
    try:
        item = await asyncio.to_thread(create_article_annotation, art_id, payload, DATA_DIR)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"保存标注失败：{exc}"}, status=500)
    fav_item, auto_fav = await asyncio.to_thread(
        _ensure_article_favorited_offline, art_id, payload.get("article")
    )
    return web.json_response({
        "item": item,
        "favorite_item": fav_item,
        "auto_favorited": auto_fav,
    })


async def handle_update_article_annotation(request: web.Request) -> web.Response:
    art_id = (request.match_info.get("art_id") or "").strip()
    ann_id = (request.match_info.get("ann_id") or "").strip()
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)
    try:
        item = await asyncio.to_thread(update_article_annotation, art_id, ann_id, payload, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except Exception as exc:
        return web.json_response({"error": f"更新标注失败：{exc}"}, status=500)
    fav_item, auto_fav = await asyncio.to_thread(
        _ensure_article_favorited_offline, art_id, payload.get("article")
    )
    return web.json_response({
        "item": item,
        "favorite_item": fav_item,
        "auto_favorited": auto_fav,
    })


async def handle_delete_article_annotation(request: web.Request) -> web.Response:
    art_id = (request.match_info.get("art_id") or "").strip()
    ann_id = (request.match_info.get("ann_id") or "").strip()
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)
    deleted = await asyncio.to_thread(delete_article_annotation, art_id, ann_id, DATA_DIR)
    if not deleted:
        return web.json_response({"error": "未找到该标注"}, status=404)
    return web.json_response({"deleted": True, "id": ann_id})


async def handle_import_article(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    ep_id = (payload.get("episode_id") or payload.get("id") or "").strip()
    force = bool(payload.get("force", False))
    voice = (payload.get("voice") or DEFAULT_TTS_VOICE).strip() or DEFAULT_TTS_VOICE

    if not ep_id or not re.match(r"^[A-Za-z0-9_\-]+$", ep_id):
        return web.json_response({"error": "无效的文章 ID"}, status=400)

    ep_dir = _safe_episode_dir(ep_id)
    if not force and (ep_dir / "prosody.json").exists() and _find_episode_audio(ep_dir) is not None:
        return web.json_response(
            {
                "cached": True,
                "episode_id": ep_id,
                "message": "该文章已在本地缓存，立即加载",
            }
        )

    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing.get("episode_id") == ep_id and existing.get("status") == "running":
                return web.json_response(
                    {"cached": False, "job_id": existing["job_id"], "episode_id": ep_id}
                )

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.02,
            "message": "正在提取文章正文并准备神经语音合成...",
            "error": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    article_spec = {
        "id": ep_id,
        "title": payload.get("title") or ep_id,
        "program": payload.get("program") or payload.get("show") or "Article",
        "program_tag": payload.get("program_tag") or "",
        "feed_id": payload.get("feed_id") or "",
        "group": payload.get("group") or "",
        "date": payload.get("date") or "",
        "article_url": payload.get("article_url") or payload.get("story_url") or "",
        "story_url": payload.get("story_url") or payload.get("article_url") or "",
        "summary": payload.get("summary") or "",
    }

    def worker():
        def fetch_cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        def align_cb(msg: str, prog: float):
            scaled = 0.46 + 0.53 * max(0.0, min(1.0, (float(prog) - 0.25) / 0.75))
            _update_job(job_id, message=msg, progress=round(scaled, 3))

        try:
            fetch_article_episode(article_spec, DATA_DIR, voice=voice, progress_cb=fetch_cb)
            _run_analyze_episode(ep_dir, progress_cb=align_cb)
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="文章合成与韵律解析完成！正在打开播放器...",
            )
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"文章处理失败: {exc}",
            )

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response(
        {"cached": False, "job_id": job_id, "episode_id": ep_id}
    )


async def handle_upload_local(request: web.Request) -> web.Response:
    """Support uploading a custom local audio file (optional transcript; falls back to local Whisper ASR)."""
    reader = await request.multipart()
    title = ""
    transcript_text = ""
    remove_bgm = False
    audio_bytes = bytearray()
    audio_ext = "mp3"

    while True:
        part = await reader.next()
        if part is None:
            break
        if part.name == "title":
            title = (await part.text()).strip()
        elif part.name == "transcript":
            transcript_text = (await part.text()).strip()
        elif part.name == "remove_bgm":
            val = (await part.text()).strip().lower()
            remove_bgm = val in ("1", "true", "yes", "on")
        elif part.name == "audio":
            fname = part.filename or "audio.mp3"
            ext = Path(fname).suffix.lower().lstrip(".")
            if ext in ("mp3", "wav", "m4a", "ogg", "flac", "mp4", "webm", "opus"):
                audio_ext = ext
            while True:
                chunk = await part.read_chunk(65536)
                if not chunk:
                    break
                audio_bytes.extend(chunk)

    if not audio_bytes:
        return web.json_response(
            {"error": "请先选择音频文件"}, status=400
        )

    ep_id = f"local-{int(time.time())}-{uuid.uuid4().hex[:5]}"
    ep_dir = _safe_episode_dir(ep_id)
    ep_dir.mkdir(parents=True, exist_ok=True)

    audio_path = ep_dir / f"audio.{audio_ext}"
    audio_path.write_bytes(bytes(audio_bytes))

    has_manual_transcript = bool(transcript_text)
    if has_manual_transcript:
        (ep_dir / "transcript.txt").write_text(transcript_text, encoding="utf-8")
        paragraphs = [p.strip() for p in re.split(r"\n+", transcript_text) if p.strip()]
        turns = parse_turns(paragraphs)
    else:
        turns = []

    meta = {
        "id": ep_id,
        "title": title or f"Local Audio ({ep_id})",
        "show": "Local Upload",
        "date": time.strftime("%Y-%m-%d"),
        "duration": None,
        "source_url": "",
        "story_url": "",
        "audio_file": audio_path.name,
        "transcript_source": "manual" if has_manual_transcript else "whisper",
        "turn_count": len(turns),
        "turns": turns,
    }
    (ep_dir / "meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    init_msg = (
        "已上传本地音频与文本，开始对齐分析..."
        if has_manual_transcript
        else "已上传本地音频，准备本地 Whisper 自动识别字幕..."
    )
    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "episode_id": ep_id,
            "status": "running",
            "progress": 0.25 if has_manual_transcript else 0.12,
            "message": init_msg,
            "error": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            vocals_path = ep_dir / "vocals.m4a"
            if remove_bgm:
                from vocal_separator import is_demucs_installed, separate_full_vocals

                if is_demucs_installed():
                    separate_full_vocals(audio_path, vocals_path, progress_cb=cb)
                else:
                    cb("未安装 demucs，跳过整轨去背景音乐，继续处理...", 0.20 if not has_manual_transcript else 0.30)

            if not has_manual_transcript:
                from whisper_asr import transcribe_audio_to_turns

                asr_source = vocals_path if vocals_path.exists() else audio_path
                asr_turns = transcribe_audio_to_turns(
                    asr_source,
                    progress_cb=cb,
                    prog_start=0.22 if remove_bgm else 0.14,
                    prog_end=0.46,
                )
                spoken_turns = [t for t in asr_turns if not t.get("is_cue") and t.get("spoken_text")]
                if not spoken_turns:
                    raise ValueError("Whisper 未能从该音频中识别出有效英文字幕")

                transcript_lines = [
                    f"{t['speaker']}: {t['text']}" if t.get("speaker") else t["text"]
                    for t in asr_turns
                ]
                (ep_dir / "transcript.txt").write_text("\n\n".join(transcript_lines), encoding="utf-8")
                meta["turns"] = asr_turns
                meta["turn_count"] = len(asr_turns)
                meta["transcript_source"] = "whisper"
                (ep_dir / "meta.json").write_text(
                    json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
                )

            _run_analyze_episode(ep_dir, progress_cb=cb)
            _update_job(job_id, status="done", progress=1.0, message="分析完成！")
            _start_bilingual_prefetch(ep_id, ep_dir)
        except Exception as exc:
            _update_job(job_id, status="error", error=str(exc), message=f"分析失败: {exc}")

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response({"job_id": job_id, "episode_id": ep_id})


SETTINGS_PATH = DATA_DIR / "_settings.json"
PROGRESS_PATH = DATA_DIR / "_progress.json"
_PROGRESS_LOCK = threading.Lock()


def _read_progress_map() -> dict:
    if PROGRESS_PATH.exists():
        try:
            data = json.loads(PROGRESS_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


async def handle_get_progress(request: web.Request) -> web.Response:
    with _PROGRESS_LOCK:
        data = _read_progress_map()
    return web.json_response(data)


async def handle_put_progress(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
        if not isinstance(payload, dict):
            raise ValueError("Expected JSON object")
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON object")

    ep_id = (payload.get("episode_id") or "").strip()
    if not ep_id or not re.fullmatch(r"[A-Za-z0-9._\-]{1,128}", ep_id):
        raise web.HTTPBadRequest(text="Invalid episode_id")

    delete_flag = bool(payload.get("delete", False))
    try:
        pos = max(0.0, float(payload.get("time", 0.0)))
    except Exception:
        pos = 0.0
    updated_at = int(payload.get("updatedAt") or time.time() * 1000)

    with _PROGRESS_LOCK:
        cur = _read_progress_map()
        if delete_flag:
            cur.pop(ep_id, None)
        else:
            cur[ep_id] = {"time": round(pos, 2), "updatedAt": updated_at}
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        tmp_path = DATA_DIR / "_progress.json.tmp"
        tmp_path.write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp_path.replace(PROGRESS_PATH)

    return web.json_response({"ok": True})


async def handle_get_settings(request: web.Request) -> web.Response:
    if SETTINGS_PATH.exists():
        try:
            data = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return web.json_response(data)
        except Exception:
            pass
    return web.json_response({})


async def handle_put_settings(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
        if not isinstance(payload, dict):
            raise ValueError("Expected JSON object")
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON object")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp_path = DATA_DIR / "_settings.json.tmp"
    tmp_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    tmp_path.replace(SETTINGS_PATH)
    return web.json_response({"ok": True})


async def handle_job_status(request: web.Request) -> web.Response:
    job_id = request.match_info["job_id"]
    with JOBS_LOCK:
        job = JOBS.get(job_id)
    if not job:
        raise web.HTTPNotFound(text="Job not found")
    return web.json_response(job)


async def handle_dict_lookup(request: web.Request) -> web.Response:
    word = (request.query.get("w") or "").strip()
    if not word:
        return web.json_response({"word": "", "found": False, "phonetic": "", "zh": [], "en": [], "lemma": "", "form": ""})
    entry = await asyncio.to_thread(lookup_word, word)
    return web.json_response(entry)


async def handle_translate_text(request: web.Request) -> web.Response:
    """Translate a selected word, phrase, or sentence via Google Translate."""
    if request.method == "GET":
        text = (request.query.get("q") or "").strip()
        source = (request.query.get("sl") or "en").strip() or "en"
        target = (request.query.get("tl") or "zh-CN").strip() or "zh-CN"
    else:
        try:
            payload = await request.json()
        except Exception:
            raise web.HTTPBadRequest(text="Expected JSON body")
        text = (payload.get("text") or "").strip()
        source = (payload.get("source") or "en").strip() or "en"
        target = (payload.get("target") or "zh-CN").strip() or "zh-CN"

    if not text:
        return web.json_response({"text": "", "translation": ""})

    try:
        translation = await asyncio.to_thread(translate_text, text, source, target)
    except Exception as exc:
        return web.json_response({"text": text, "translation": "", "error": f"Google 翻译暂不可用：{exc}"}, status=502)

    return web.json_response({"text": text, "translation": translation})


_TTS_SPEAK_CACHE: dict[tuple[str, str], bytes] = {}
_TTS_SPEAK_MAX_CACHE = 256


def _fetch_pronunciation_mp3(text: str, accent: str = "us") -> bytes:
    """Fetch fast studio US/UK pronunciation MP3 via Youdao dictvoice with Google TTS fallback."""
    import requests as _requests

    is_uk = accent in ("uk", "gb", "en-gb")
    headers = {"User-Agent": "Mozilla/5.0"}

    # 1. Youdao dictionary voice (type=2 US, type=1 UK) — ~150ms, studio quality
    if len(text) <= 220:
        try:
            r = _requests.get(
                "https://dict.youdao.com/dictvoice",
                params={"audio": text, "type": "1" if is_uk else "2"},
                headers=headers,
                timeout=5,
            )
            ct = (r.headers.get("content-type") or "").lower()
            if r.status_code == 200 and len(r.content) > 800 and ("audio" in ct or "mpeg" in ct or "octet" in ct):
                return r.content
        except Exception:
            pass

    # 2. Google Translate TTS fallback (handles up to ~200 chars per request)
    try:
        r = _requests.get(
            "https://translate.googleapis.com/translate_tts",
            params={
                "ie": "UTF-8",
                "client": "tw-ob",
                "tl": "en-GB" if is_uk else "en-US",
                "q": text[:200],
            },
            headers=headers,
            timeout=6,
        )
        ct = (r.headers.get("content-type") or "").lower()
        if r.status_code == 200 and len(r.content) > 600 and ("audio" in ct or "mpeg" in ct):
            return r.content
    except Exception:
        pass

    return b""


async def handle_tts_speak(request: web.Request) -> web.Response:
    """Return fast cached US/UK pronunciation MP3 for a selected word or sentence."""
    text = re.sub(r"\s+", " ", (request.query.get("text") or "").strip())
    if not text:
        raise web.HTTPBadRequest(text="Missing text parameter")
    if len(text) > 300:
        text = text[:300].rstrip()

    accent = (request.query.get("accent") or "us").strip().lower()
    norm_accent = "uk" if accent in ("uk", "gb", "en-gb") else "us"

    cache_key = (norm_accent, text.lower())
    audio_bytes = _TTS_SPEAK_CACHE.get(cache_key)

    if audio_bytes is None:
        audio_bytes = await asyncio.to_thread(_fetch_pronunciation_mp3, text, norm_accent)
        if not audio_bytes:
            # Final fallback: edge-tts with a tight timeout
            try:
                import edge_tts

                voice = "en-GB-SoniaNeural" if norm_accent == "uk" else "en-US-AndrewMultilingualNeural"

                async def _run_edge() -> bytes:
                    comm = edge_tts.Communicate(text, voice=voice)
                    buf = bytearray()
                    async for chunk in comm.stream():
                        if chunk.get("type") == "audio" and chunk.get("data"):
                            buf.extend(chunk["data"])
                    return bytes(buf)

                audio_bytes = await asyncio.wait_for(_run_edge(), timeout=6.0)
            except Exception as exc:
                return web.json_response({"error": f"发音获取失败：{exc}"}, status=502)

        if not audio_bytes:
            return web.json_response({"error": "发音获取失败"}, status=502)

        if len(_TTS_SPEAK_CACHE) >= _TTS_SPEAK_MAX_CACHE:
            _TTS_SPEAK_CACHE.clear()
        _TTS_SPEAK_CACHE[cache_key] = audio_bytes

    return web.Response(
        body=audio_bytes,
        content_type="audio/mpeg",
        headers={"Cache-Control": "private, max-age=86400"},
    )


async def handle_get_episode_ipa(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    prosody_path = ep_dir / "prosody.json"
    if not prosody_path.exists():
        raise web.HTTPNotFound(text="Episode not found")

    def _build() -> dict:
        data = json.loads(prosody_path.read_text(encoding="utf-8"))
        words = [w.get("text") or "" for w in (data.get("words") or [])]
        ipa_map = get_words_ipa_map(words)
        return {"id": ep_id, "map": ipa_map, "count": len(ipa_map)}

    result = await asyncio.to_thread(_build)
    return web.json_response(result)


async def handle_get_marks(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    marks_path = ep_dir / "marks.json"
    if marks_path.exists():
        try:
            data = json.loads(marks_path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("word_ids"), list):
                return web.json_response(data)
        except Exception:
            pass
    return web.json_response({"word_ids": [], "updatedAt": 0})


async def handle_put_marks(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    if not ep_dir.exists():
        raise web.HTTPNotFound(text="Episode not found")
    try:
        payload = await request.json()
        word_ids = payload.get("word_ids")
        if not isinstance(word_ids, list):
            raise ValueError("Expected word_ids list")
        clean_ids = sorted({int(x) for x in word_ids if isinstance(x, (int, float))})
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON with word_ids array")

    out = {"word_ids": clean_ids, "updatedAt": int(payload.get("updatedAt") or time.time() * 1000)}
    marks_path = ep_dir / "marks.json"
    tmp_path = ep_dir / "marks.json.tmp"
    tmp_path.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    tmp_path.replace(marks_path)
    return web.json_response({"ok": True, "count": len(clean_ids)})


async def handle_health(request: web.Request) -> web.Response:
    return web.json_response({"ok": True})


async def handle_get_voice_status(request: web.Request) -> web.Response:
    req_voice_id = (request.query.get("voice_id") or "").strip()
    status = get_my_voice_status(req_voice_id)
    active_vid = status.get("active_voice_id") or ""
    ep_id = (request.query.get("ep_id") or "").strip()
    if ep_id:
        try:
            ep_dir = _safe_episode_dir(ep_id)
            status["ep_has_myvoice"] = bool(active_vid and is_episode_myvoice_fresh(ep_dir, voice_id=active_vid))
            with JOBS_LOCK:
                for jid, jdata in JOBS.items():
                    if (
                        jdata.get("type") == "myvoice"
                        and jdata.get("episode_id") == ep_id
                        and (jdata.get("voice_id") or "") == active_vid
                        and jdata.get("status") == "running"
                    ):
                        status["active_job_id"] = jid
                        status["active_job_message"] = jdata.get("message") or ""
                        break
        except Exception:
            status["ep_has_myvoice"] = False
    return web.json_response(status)


async def handle_extract_my_voice(request: web.Request) -> web.Response:
    reader = await request.multipart()
    raw_bytes = b""
    ext_hint = "webm"
    voice_name = ""
    async for field in reader:
        if field.name == "audio":
            if field.filename and "." in field.filename:
                ext_hint = field.filename.rsplit(".", 1)[-1]
            raw_bytes = await field.read(decode=False)
        elif field.name == "name":
            voice_name = (await field.text()).strip()
    if not raw_bytes:
        raise web.HTTPBadRequest(text="未收到音频数据")
    try:
        result = await asyncio.to_thread(save_my_voice_sample, raw_bytes, ext_hint, voice_name)
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc))
    except Exception as exc:
        raise web.HTTPInternalServerError(text=str(exc))
    return web.json_response(result)


async def handle_convert_episode_myvoice(request: web.Request) -> web.Response:
    ep_id = request.match_info["ep_id"]
    ep_dir = _safe_episode_dir(ep_id)
    if not ep_dir.exists():
        raise web.HTTPNotFound(text="Episode not found")

    req_voice_id = (request.query.get("voice_id") or "").strip()
    if not req_voice_id and request.can_read_body:
        try:
            body = await request.json()
            if isinstance(body, dict):
                req_voice_id = str(body.get("voice_id") or "").strip()
        except Exception:
            pass

    st = get_my_voice_status(req_voice_id)
    voice_id = st.get("active_voice_id") or ""
    if not st["has_voice"] or not voice_id:
        raise web.HTTPBadRequest(text="尚未提取个人音色，请先在「口语练习」中录制 10~30 秒人声并点击「提取我的音色」")
    if is_episode_myvoice_fresh(ep_dir, voice_id=voice_id):
        return web.json_response({"already_ready": True, "episode_id": ep_id, "voice_id": voice_id})
    if not st["engine_available"]:
        label = st.get("engine_label") or st.get("engine")
        raise web.HTTPBadRequest(text=f"未检测到 {label} 模型权重，请重新运行 ./start.sh 下载")

    # Deduplicate active job for same (episode, voice_id)
    with JOBS_LOCK:
        for jid, jdata in JOBS.items():
            if (
                jdata.get("type") == "myvoice"
                and jdata.get("episode_id") == ep_id
                and (jdata.get("voice_id") or "") == voice_id
                and jdata.get("status") == "running"
            ):
                return web.json_response({"job_id": jid, "episode_id": ep_id, "voice_id": voice_id, "already_ready": False})
        job_id = uuid.uuid4().hex[:10]
        label = st.get("engine_label") or st.get("engine")
        JOBS[job_id] = {
            "id": job_id,
            "type": "myvoice",
            "episode_id": ep_id,
            "voice_id": voice_id,
            "status": "running",
            "progress": 0.05,
            "message": f"正在启动 {label} 音色转换...",
            "error": "",
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            convert_episode_to_my_voice(ep_id, ep_dir, voice_id=voice_id, progress_cb=cb)
            _update_job(
                job_id,
                status="done",
                progress=1.0,
                message="我的音色转换完成！",
            )
        except Exception as exc:
            _update_job(
                job_id,
                status="error",
                error=str(exc),
                message=f"音色转换失败：{exc}",
            )

    threading.Thread(target=worker, daemon=True, name=f"myvoice-{ep_id}-{voice_id}").start()
    return web.json_response({"job_id": job_id, "episode_id": ep_id, "voice_id": voice_id, "already_ready": False})


async def handle_capabilities(request: web.Request) -> web.Response:
    from vocal_separator import get_vocal_capabilities

    demucs_cap = await asyncio.to_thread(get_vocal_capabilities)
    return web.json_response({"demucs": demucs_cap})


# ---------------------------------------------------------------------------
# Local Book Library & Reader (PDF / DjVu / EPUB)
# ---------------------------------------------------------------------------

async def handle_list_books(request: web.Request) -> web.Response:
    books = await asyncio.to_thread(list_books, DATA_DIR)
    return web.json_response({"count": len(books), "books": books})


async def handle_get_book(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        detail = await asyncio.to_thread(get_book_detail, book_id, DATA_DIR)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except Exception as exc:
        return web.json_response({"error": f"读取书籍失败：{exc}"}, status=500)
    return web.json_response(detail)


async def handle_upload_book(request: web.Request) -> web.Response:
    reader = await request.multipart()
    custom_title = ""
    orig_filename = ""
    book_id = f"book-{uuid.uuid4().hex[:12]}"
    book_dir = DATA_DIR / "_books" / book_id
    saved_path: Path | None = None

    try:
        while True:
            field = await reader.next()
            if field is None:
                break
            if field.name == "title":
                custom_title = (await field.text()).strip()
            elif field.name == "file":
                orig_filename = (field.filename or "").strip()
                ext = detect_book_ext(orig_filename)
                if not ext:
                    return web.json_response(
                        {"error": "仅支持上传 PDF、DjVu、EPUB、FB2、MOBI、AZW/AZW3 格式书籍"},
                        status=400,
                    )
                book_dir.mkdir(parents=True, exist_ok=True)
                saved_path = book_dir / f"source{ext}"
                total = 0
                with open(saved_path, "wb") as fh:
                    while True:
                        chunk = await field.read_chunk(size=256 * 1024)
                        if not chunk:
                            break
                        total += len(chunk)
                        fh.write(chunk)
                if total == 0:
                    return web.json_response({"error": "上传的文件为空"}, status=400)

        if saved_path is None or not saved_path.exists():
            return web.json_response({"error": "请选择要上传的书籍文件"}, status=400)

        detail = await asyncio.to_thread(
            register_book, saved_path, DATA_DIR, "upload", custom_title, orig_filename
        )
        return web.json_response({"book": detail})
    except ValueError as exc:
        if book_dir.exists():
            shutil.rmtree(book_dir, ignore_errors=True)
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        if book_dir.exists():
            shutil.rmtree(book_dir, ignore_errors=True)
        return web.json_response({"error": f"导入书籍失败：{exc}"}, status=500)


async def handle_link_book(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")

    raw_path = (payload.get("path") or "").strip().strip('"').strip("'")
    custom_title = (payload.get("title") or "").strip()
    if not raw_path:
        return web.json_response({"error": "请输入本机书籍文件路径"}, status=400)

    fp = Path(os.path.expanduser(raw_path)).resolve()
    try:
        detail = await asyncio.to_thread(register_book, fp, DATA_DIR, "link", custom_title, fp.name)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"关联书籍失败：{exc}"}, status=500)
    return web.json_response({"book": detail})


async def handle_delete_book(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        removed = await asyncio.to_thread(delete_book, book_id, DATA_DIR)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    if not removed:
        return web.json_response({"error": "未找到该书籍"}, status=404)
    return web.json_response({"deleted": book_id})


async def handle_put_book_progress(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")
    try:
        pos = await asyncio.to_thread(update_book_progress, book_id, payload, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=400)
    return web.json_response({"book_id": book_id, "last_pos": pos})


async def handle_get_book_page_image(request: web.Request) -> web.StreamResponse:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        page_num = int(request.match_info.get("page_num") or "0")
    except ValueError:
        raise web.HTTPBadRequest(text="Invalid page number")
    try:
        target_w = int(request.query.get("w") or "2400")
    except ValueError:
        target_w = 2400
    theme = (request.query.get("theme") or "light").strip().lower()
    variant = (request.query.get("variant") or "orig").strip().lower()
    try:
        img_path = await asyncio.to_thread(
            get_book_page_image_path, book_id, page_num, DATA_DIR, target_w, theme, variant
        )
    except FileNotFoundError as exc:
        raise web.HTTPNotFound(text=str(exc))
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc))
    except Exception as exc:
        raise web.HTTPInternalServerError(text=f"渲染页面失败: {exc}")
    cache_ctl = "no-cache" if variant == "zh" else "public, max-age=86400"
    return web.FileResponse(img_path, headers={"Cache-Control": cache_ctl})


async def handle_get_book_page_text(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        page_num = int(request.match_info.get("page_num") or "0")
    except ValueError:
        return web.json_response({"error": "无效页码"}, status=400)
    variant = (request.query.get("variant") or "orig").strip().lower()
    try:
        data = await asyncio.to_thread(get_book_page_text, book_id, page_num, DATA_DIR, variant)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"提取文字层失败：{exc}"}, status=500)
    return web.json_response(data)


async def handle_search_book(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    query = (request.query.get("q") or "").strip()
    variant = (request.query.get("variant") or "orig").strip().lower()
    case_sensitive = (request.query.get("case") or "0").strip().lower() in ("1", "true", "yes")
    whole_word = (request.query.get("whole") or "0").strip().lower() in ("1", "true", "yes")
    wildcard = (request.query.get("wildcard") or "0").strip().lower() in ("1", "true", "yes")
    if not query:
        return web.json_response({
            "book_id": book_id,
            "query": "",
            "case_sensitive": case_sensitive,
            "whole_word": whole_word,
            "wildcard": wildcard,
            "total_hits": 0,
            "total_pages": 0,
            "truncated": False,
            "hits": [],
        })
    try:
        res = await asyncio.to_thread(
            search_book_pdf, book_id, query, DATA_DIR, variant, case_sensitive, whole_word, wildcard
        )
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"全文搜索失败：{exc}"}, status=500)
    return web.json_response(res)


async def handle_resolve_book_ref(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    ref_text = (request.query.get("ref") or "").strip()
    try:
        from_page = int(request.query.get("from_page") or "1")
    except ValueError:
        from_page = 1
    try:
        res = await asyncio.to_thread(resolve_pdf_reference, book_id, ref_text, from_page, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"解析引用失败：{exc}"}, status=500)
    return web.json_response(res)


async def handle_book_preview_image(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        page_num = int(request.query.get("page") or "1")
        target_y = float(request.query.get("y") or "0")
        req_w = int(request.query.get("w") or "1120")
        hr = float(request.query.get("h") or "0.44")
    except ValueError:
        raise web.HTTPBadRequest(text="Invalid preview parameters")
    theme = (request.query.get("theme") or "dark").strip().lower()
    variant = (request.query.get("variant") or "orig").strip().lower()
    try:
        png_bytes = await asyncio.to_thread(
            render_pdf_preview_png, book_id, page_num, target_y, DATA_DIR, theme, variant, req_w, hr
        )
    except FileNotFoundError as exc:
        raise web.HTTPNotFound(text=str(exc))
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc))
    except Exception as exc:
        raise web.HTTPInternalServerError(text=f"渲染预览失败：{exc}")
    return web.Response(
        body=png_bytes,
        content_type="image/png",
        headers={"Cache-Control": "private, max-age=3600"},
    )


async def handle_list_book_annotations(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        items = await asyncio.to_thread(list_book_annotations, book_id, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    return web.json_response({"book_id": book_id, "items": items, "count": len(items)})


async def handle_create_book_annotation(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)
    try:
        item = await asyncio.to_thread(create_book_annotation, book_id, payload, DATA_DIR)
        detail = await asyncio.to_thread(get_book_detail, book_id, DATA_DIR)
        copy_info = await asyncio.to_thread(get_translated_copy_info, detail, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"保存标注失败：{exc}"}, status=500)
    return web.json_response({
        "item": item,
        "export_ready": bool(copy_info.get("ready")),
        "modified_rel_path": copy_info.get("in_data_rel") or "",
    })


async def handle_update_book_annotation(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    ann_id = (request.match_info.get("ann_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)
    try:
        item = await asyncio.to_thread(update_book_annotation, book_id, ann_id, payload, DATA_DIR)
        detail = await asyncio.to_thread(get_book_detail, book_id, DATA_DIR)
        copy_info = await asyncio.to_thread(get_translated_copy_info, detail, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except Exception as exc:
        return web.json_response({"error": f"更新标注失败：{exc}"}, status=500)
    return web.json_response({
        "item": item,
        "export_ready": bool(copy_info.get("ready")),
        "modified_rel_path": copy_info.get("in_data_rel") or "",
    })


async def handle_delete_book_annotation(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    ann_id = (request.match_info.get("ann_id") or "").strip()
    try:
        ok = await asyncio.to_thread(delete_book_annotation, book_id, ann_id, DATA_DIR)
        detail = await asyncio.to_thread(get_book_detail, book_id, DATA_DIR)
        copy_info = await asyncio.to_thread(get_translated_copy_info, detail, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    if not ok:
        return web.json_response({"error": "未找到该标注"}, status=404)
    return web.json_response({
        "deleted": ann_id,
        "export_ready": bool(copy_info.get("ready")),
        "modified_rel_path": copy_info.get("in_data_rel") or "",
    })


async def handle_get_book_chapter(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        chapter_idx = int(request.match_info.get("chapter_idx") or "0")
    except ValueError:
        return web.json_response({"error": "无效章节索引"}, status=400)
    try:
        data = await asyncio.to_thread(get_book_epub_chapter, book_id, chapter_idx, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"读取章节失败：{exc}"}, status=500)
    return web.json_response(data)


async def handle_get_book_asset(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    asset_path = (request.match_info.get("asset_path") or "").strip()
    try:
        raw, ctype = await asyncio.to_thread(get_book_epub_asset, book_id, asset_path, DATA_DIR)
    except FileNotFoundError:
        raise web.HTTPNotFound(text="Asset not found")
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc))
    return web.Response(body=raw, content_type=ctype, headers={"Cache-Control": "public, max-age=86400"})


async def handle_book_ai_summary(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")
    unit_key = (payload.get("unit_key") or "").strip()
    model = (payload.get("model") or "").strip()
    force = bool(payload.get("force", False))
    try:
        summary = await asyncio.to_thread(generate_book_ai_summary, book_id, unit_key, DATA_DIR, model, force)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=502)
    return web.json_response({"book_id": book_id, "unit_key": unit_key, "ai_summary": summary})


async def handle_book_ai_translation(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")
    unit_key = (payload.get("unit_key") or "").strip()
    model = (payload.get("model") or "").strip()
    force = bool(payload.get("force", False))
    if not unit_key:
        return web.json_response({"error": "缺少页码或章节标识"}, status=400)

    # Instant cache check (require v3 copy-synced translation for non-DjVu books)
    if not force:
        try:
            detail = await asyncio.to_thread(get_book_detail, book_id, DATA_DIR)
            copy_info = await asyncio.to_thread(get_translated_copy_info, detail, DATA_DIR)
            safe = re.sub(r"[^A-Za-z0-9_\-]", "_", unit_key)
            cache_p = DATA_DIR / "_books" / book_id / "ai_cache" / f"{safe}.json"
            if cache_p.exists():
                cd = json.loads(cache_p.read_text(encoding="utf-8"))
                ex = cd.get("ai_translation")
                if isinstance(ex, dict) and ex.get("body_html_zh"):
                    if not copy_info["supported"]:
                        return web.json_response({"cached": True, "book_id": book_id, "unit_key": unit_key, "ai_translation": ex})
                    if (
                        int(ex.get("schema_ver") or 1) >= 3
                        and copy_info["ready"]
                        and unit_key in copy_info["translated_units"]
                    ):
                        enriched = {
                            **ex,
                            "translated_export_ready": copy_info["ready"],
                            "translated_export_ext": copy_info["ext"],
                            "translated_units": copy_info["translated_units"],
                        }
                        return web.json_response({"cached": True, "book_id": book_id, "unit_key": unit_key, "ai_translation": enriched})
        except Exception:
            pass

    job_key = f"{book_id}:{unit_key}"
    with JOBS_LOCK:
        for ex_job in JOBS.values():
            if ex_job.get("job_type") == "book_translate" and ex_job.get("episode_id") == job_key and ex_job.get("status") == "running":
                return web.json_response({"cached": False, "job_id": ex_job["job_id"], "book_id": book_id, "unit_key": unit_key})

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "job_id": job_id,
            "job_type": "book_translate",
            "episode_id": job_key,
            "status": "running",
            "progress": 0.02,
            "message": "正在准备 AI 翻译…",
            "error": None,
            "ai_translation": None,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    def worker():
        def cb(msg: str, prog: float):
            _update_job(job_id, message=msg, progress=round(float(prog), 3))

        try:
            tr = generate_book_ai_translation(book_id, unit_key, DATA_DIR, model=model, force_refresh=force, progress_cb=cb)
            _update_job(job_id, status="done", progress=1.0, message="AI 翻译完成", ai_translation=tr)
        except Exception as exc:
            _update_job(job_id, status="error", error=str(exc), message=f"AI 翻译失败: {exc}")

    threading.Thread(target=worker, daemon=True).start()
    return web.json_response({"cached": False, "job_id": job_id, "book_id": book_id, "unit_key": unit_key})


async def handle_delete_book_translations(request: web.Request) -> web.Response:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Expected JSON body")
    units = payload.get("units") if isinstance(payload, dict) else None
    if not isinstance(units, list) or not units:
        return web.json_response({"error": "缺少要删除的页码或章节列表"}, status=400)
    try:
        result = await asyncio.to_thread(delete_book_translations, book_id, units, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"删除翻译失败：{exc}"}, status=500)
    return web.json_response(result)


async def handle_export_translated_book(request: web.Request) -> web.StreamResponse:
    book_id = (request.match_info.get("book_id") or "").strip()
    try:
        copy_path, dl_name = await asyncio.to_thread(get_book_translated_export_file, book_id, DATA_DIR)
    except FileNotFoundError as exc:
        return web.json_response({"error": str(exc)}, status=404)
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception as exc:
        return web.json_response({"error": f"导出译文副本失败：{exc}"}, status=500)

    from urllib.parse import quote

    ascii_fallback = re.sub(r"[^A-Za-z0-9._\-]+", "_", dl_name).strip("_") or f"{book_id}_zh{copy_path.suffix}"
    disp = f"attachment; filename=\"{ascii_fallback}\"; filename*=UTF-8''{quote(dl_name)}"
    return web.FileResponse(
        copy_path,
        headers={
            "Content-Disposition": disp,
            "Cache-Control": "no-cache",
        },
    )


async def handle_desktop_ws(request: web.Request) -> web.WebSocketResponse:
    """Keep-alive WebSocket used by desktop_app.py to shut down cleanly when the app window closes."""
    ws = web.WebSocketResponse(heartbeat=15.0)
    await ws.prepare(request)

    dstate = request.app["desktop_state"]
    clients = dstate["clients"]
    clients.add(ws)
    dstate["seen"] = True

    pending = dstate.get("shutdown_handle")
    if pending is not None:
        pending.cancel()
        dstate["shutdown_handle"] = None

    try:
        async for msg in ws:
            if msg.type == web.WSMsgType.TEXT and msg.data == "ping":
                await ws.send_str("pong")
    finally:
        clients.discard(ws)
        if os.environ.get("PROSODY_DESKTOP_APP") == "1" and not clients and dstate.get("seen"):
            grace = float(os.environ.get("PROSODY_DESKTOP_GRACE") or "2.5")
            loop = asyncio.get_running_loop()

            def _trigger_shutdown():
                dstate["shutdown_handle"] = None
                if not dstate["clients"]:
                    ev = dstate.get("shutdown_event")
                    if ev is not None:
                        ev.set()

            dstate["shutdown_handle"] = loop.call_later(grace, _trigger_shutdown)

    return ws


@web.middleware
async def no_cache_ui_middleware(request: web.Request, handler):
    resp = await handler(request)
    path = request.path
    if path == "/" or path.startswith("/static/"):
        resp.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        resp.headers["Pragma"] = "no-cache"
    return resp


def create_app() -> web.Application:
    app = web.Application(
        client_max_size=512 * 1024 * 1024,
        middlewares=[no_cache_ui_middleware],
    )
    app["desktop_state"] = {
        "clients": set(),
        "seen": False,
        "shutdown_handle": None,
        "shutdown_event": None,
    }

    app.router.add_get("/", handle_index)
    app.router.add_static("/static", STATIC_DIR, show_index=False)
    app.router.add_get("/api/health", handle_health)
    app.router.add_get("/api/desktop/ws", handle_desktop_ws)
    app.router.add_get("/api/capabilities", handle_capabilities)
    app.router.add_get("/api/settings", handle_get_settings)
    app.router.add_put("/api/settings", handle_put_settings)
    app.router.add_get("/api/progress", handle_get_progress)
    app.router.add_put("/api/progress", handle_put_progress)
    app.router.add_get("/api/dict", handle_dict_lookup)
    app.router.add_get("/api/translate", handle_translate_text)
    app.router.add_post("/api/translate", handle_translate_text)
    app.router.add_get("/api/tts/speak", handle_tts_speak)
    app.router.add_get("/api/npr/catalog", handle_npr_catalog)
    app.router.add_get("/api/podcasts/feeds", handle_list_podcast_feeds)
    app.router.add_post("/api/podcasts/feeds", handle_add_podcast_feed)
    app.router.add_delete("/api/podcasts/feeds/{feed_id}", handle_delete_podcast_feed)
    app.router.add_get("/api/podcasts/catalog", handle_podcast_catalog)
    app.router.add_get("/api/articles/feeds", handle_list_article_feeds)
    app.router.add_post("/api/articles/feeds", handle_add_article_feed)
    app.router.add_delete("/api/articles/feeds/{feed_id}", handle_delete_article_feed)
    app.router.add_get("/api/articles/catalog", handle_article_catalog)
    app.router.add_post("/api/articles/content", handle_get_article_content)
    app.router.add_get("/api/articles/assets/{art_id}/{filename}", handle_get_article_asset)
    app.router.add_post("/api/articles/summary", handle_article_ai_summary)
    app.router.add_post("/api/articles/translate", handle_article_ai_translation)
    app.router.add_get("/api/articles/{art_id}/annotations", handle_list_article_annotations)
    app.router.add_post("/api/articles/{art_id}/annotations", handle_create_article_annotation)
    app.router.add_patch("/api/articles/{art_id}/annotations/{ann_id}", handle_update_article_annotation)
    app.router.add_delete("/api/articles/{art_id}/annotations/{ann_id}", handle_delete_article_annotation)
    app.router.add_get("/api/favorites", handle_list_favorites)
    app.router.add_post("/api/favorites", handle_add_favorite)
    app.router.add_delete("/api/favorites/{ep_id}", handle_delete_favorite)
    app.router.add_get("/api/history", handle_list_history)
    app.router.add_post("/api/history", handle_record_history)
    app.router.add_delete("/api/history/{ep_id}", handle_delete_history)
    app.router.add_get("/api/books", handle_list_books)
    app.router.add_post("/api/books/upload", handle_upload_book)
    app.router.add_post("/api/books/link", handle_link_book)
    app.router.add_get("/api/books/{book_id}", handle_get_book)
    app.router.add_delete("/api/books/{book_id}", handle_delete_book)
    app.router.add_put("/api/books/{book_id}/progress", handle_put_book_progress)
    app.router.add_post("/api/books/{book_id}/progress", handle_put_book_progress)
    app.router.add_get("/api/books/{book_id}/page/{page_num}/image", handle_get_book_page_image)
    app.router.add_get("/api/books/{book_id}/page/{page_num}/text", handle_get_book_page_text)
    app.router.add_get("/api/books/{book_id}/search", handle_search_book)
    app.router.add_get("/api/books/{book_id}/resolve-ref", handle_resolve_book_ref)
    app.router.add_get("/api/books/{book_id}/preview", handle_book_preview_image)
    app.router.add_get("/api/books/{book_id}/annotations", handle_list_book_annotations)
    app.router.add_post("/api/books/{book_id}/annotations", handle_create_book_annotation)
    app.router.add_patch("/api/books/{book_id}/annotations/{ann_id}", handle_update_book_annotation)
    app.router.add_delete("/api/books/{book_id}/annotations/{ann_id}", handle_delete_book_annotation)
    app.router.add_get("/api/books/{book_id}/chapter/{chapter_idx}", handle_get_book_chapter)
    app.router.add_get("/api/books/{book_id}/asset/{asset_path:.+}", handle_get_book_asset)
    app.router.add_post("/api/books/{book_id}/ai/summary", handle_book_ai_summary)
    app.router.add_post("/api/books/{book_id}/ai/translate", handle_book_ai_translation)
    app.router.add_post("/api/books/{book_id}/translations/delete", handle_delete_book_translations)
    app.router.add_get("/api/books/{book_id}/export-translated", handle_export_translated_book)
    app.router.add_get("/api/ai/models", handle_list_ai_models)
    app.router.add_post("/api/ai/explain", handle_ai_explain)
    app.router.add_get("/api/episodes", handle_list_episodes)
    app.router.add_get("/api/episodes/{ep_id}/prosody", handle_get_prosody)
    app.router.add_get("/api/episodes/{ep_id}/audio", handle_get_audio)
    app.router.add_get("/api/episodes/{ep_id}/word-clip", handle_get_word_clip)
    app.router.add_get("/api/episodes/{ep_id}/transcript", handle_get_transcript)
    app.router.add_get("/api/episodes/{ep_id}/bilingual", handle_get_bilingual)
    app.router.add_get("/api/episodes/{ep_id}/ipa", handle_get_episode_ipa)
    app.router.add_get("/api/voice/status", handle_get_voice_status)
    app.router.add_post("/api/voice/extract", handle_extract_my_voice)
    app.router.add_post("/api/episodes/{ep_id}/myvoice/convert", handle_convert_episode_myvoice)
    app.router.add_get("/api/episodes/{ep_id}/marks", handle_get_marks)
    app.router.add_put("/api/episodes/{ep_id}/marks", handle_put_marks)
    app.router.add_delete("/api/episodes/{ep_id}", handle_delete_episode)
    app.router.add_post("/api/import", handle_import_npr)
    app.router.add_post("/api/import/youtube", handle_import_youtube)
    app.router.add_post("/api/import/podcast", handle_import_podcast)
    app.router.add_post("/api/import/article", handle_import_article)
    app.router.add_post("/api/upload", handle_upload_local)
    app.router.add_get("/api/jobs/{job_id}", handle_job_status)
    return app


async def _run_server(
    host: str,
    port: int,
    external_shutdown: asyncio.Event | None = None,
    install_signals: bool = True,
) -> None:
    app = create_app()
    dstate = app["desktop_state"]
    shutdown_event = external_shutdown if external_shutdown is not None else asyncio.Event()
    dstate["shutdown_event"] = shutdown_event

    if install_signals:
        import signal as _sig

        loop = asyncio.get_running_loop()
        for sig_name in ("SIGINT", "SIGTERM"):
            sig = getattr(_sig, sig_name, None)
            if sig is not None:
                try:
                    loop.add_signal_handler(sig, shutdown_event.set)
                except (NotImplementedError, RuntimeError, ValueError):
                    pass

    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, host=host, port=port)
    await site.start()
    print(f"Prosody Player running at http://{host}:{port}", flush=True)
    try:
        await shutdown_event.wait()
    finally:
        pending = dstate.get("shutdown_handle")
        if pending is not None:
            pending.cancel()
        for ws in list(dstate["clients"]):
            try:
                await ws.close()
            except Exception:
                pass
        await runner.cleanup()


def start_in_background_thread(host: str, port: int) -> dict:
    """Start aiohttp server in a background daemon thread (used by single-process desktop_app.py)."""
    ctrl: dict = {"loop": None, "shutdown_event": None, "error": None, "ready": threading.Event()}

    def _runner():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        ctrl["loop"] = loop
        ev = asyncio.Event()
        ctrl["shutdown_event"] = ev

        async def _boot():
            app = create_app()
            dstate = app["desktop_state"]
            dstate["shutdown_event"] = ev
            runner = web.AppRunner(app)
            await runner.setup()
            site = web.TCPSite(runner, host=host, port=port)
            await site.start()
            print(f"Prosody Player running at http://{host}:{port}", flush=True)
            ctrl["ready"].set()
            try:
                await ev.wait()
            finally:
                pending = dstate.get("shutdown_handle")
                if pending is not None:
                    pending.cancel()
                for ws in list(dstate["clients"]):
                    try:
                        await ws.close()
                    except Exception:
                        pass
                await runner.cleanup()

        try:
            loop.run_until_complete(_boot())
        except Exception as exc:
            ctrl["error"] = exc
            ctrl["ready"].set()
        finally:
            try:
                loop.close()
            except Exception:
                pass

    th = threading.Thread(target=_runner, name="prosody-server", daemon=True)
    ctrl["thread"] = th
    th.start()
    return ctrl


def stop_background_thread(ctrl: dict | None, timeout: float = 3.0) -> None:
    if not ctrl:
        return
    loop = ctrl.get("loop")
    ev = ctrl.get("shutdown_event")
    th = ctrl.get("thread")
    if loop is not None and ev is not None and not loop.is_closed():
        try:
            loop.call_soon_threadsafe(ev.set)
        except Exception:
            pass
    if th is not None and th.is_alive():
        th.join(timeout=timeout)


if __name__ == "__main__":
    import signal

    port = int((os.environ.get("PORT") or "8765").strip())
    host = (os.environ.get("HOST") or "127.0.0.1").strip() or "127.0.0.1"
    try:
        asyncio.run(_run_server(host, port))
    except KeyboardInterrupt:
        pass
