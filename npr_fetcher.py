"""NPR transcript and audio fetcher.

Supports NPR transcript URLs (https://www.npr.org/transcripts/<id>) and
NPR story URLs (https://www.npr.org/YYYY/MM/DD/<id>/slug), downloading both
the official MP3 audio and parsed speaker-attributed transcript locally.
"""

from __future__ import annotations

import html as html_lib
import json
import re
import threading
import time
from pathlib import Path
from typing import Callable, Optional
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup

# Use a clean, honest HTTP client User-Agent (Akamai flags mismatched Chrome UAs).
HTTP_HEADERS = {
    "User-Agent": "ProsodyPlayer/1.0 (+local-reader)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

# Polite global rate limit: at least 1.0s between consecutive outbound requests to NPR.
REQUEST_MIN_INTERVAL = 1.0
_REQUEST_LOCK = threading.Lock()
_LAST_REQUEST_AT = 0.0


def _npr_get(url: str, retries: int = 3, **kwargs) -> requests.Response:
    """Rate-limited GET with automatic retry on transient DNS/network errors."""
    global _LAST_REQUEST_AT
    last_exc: Exception | None = None
    for attempt in range(max(1, retries)):
        with _REQUEST_LOCK:
            now = time.monotonic()
            if _LAST_REQUEST_AT > 0:
                wait = REQUEST_MIN_INTERVAL - (now - _LAST_REQUEST_AT)
                if wait > 0:
                    time.sleep(wait)
            _LAST_REQUEST_AT = time.monotonic()
        try:
            return requests.get(url, **kwargs)
        except requests.RequestException as exc:
            last_exc = exc
            if attempt + 1 < retries:
                time.sleep(1.2 * (attempt + 1))
    assert last_exc is not None
    raise last_exc

# Match speaker prefixes like:
#   "SACHA PFEIFFER, HOST: ..."
#   "UNIDENTIFIED POLICE OFFICER #1: ..."
#   "NIKI ROBINSON: ..."
#   "PFEIFFER: ..."
#   "MARY LOUISE KELLY, BYLINE: ..."
SPEAKER_RE = re.compile(
    r"^([A-Z][A-Z0-9\s\.\-',#&/]{1,65}?):\s*(.*)$"
)

# Parenthetical stage directions / cues in NPR transcripts:
# e.g., (SOUNDBITE OF ARCHIVED RECORDING), (LAUGHTER), (inaudible), (CROSSTALK)
PURE_CUE_RE = re.compile(r"^\s*\([^)]{2,120}\)\s*$")
INLINE_CUE_RE = re.compile(
    r"\(\s*(?:SOUNDBITE[^)]*|LAUGHTER|CROSSTALK|INAUDIBLE|APPLAUSE|MUSIC|"
    r"UNINTELLIGIBLE|SILENCE|SIGHS?|CHUCKLES?|CHEERING|PH|SP|THROUGH TEARS|"
    r"OVERLAPPING[^)]*|BEEP|BLEEPED)\s*\)",
    re.IGNORECASE,
)


def normalize_npr_url(url: str) -> tuple[str, str]:
    """Return (transcript_url, episode_id) for an NPR story or transcript URL."""
    url = url.strip()
    if not url:
        raise ValueError("URL cannot be empty")
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    if "npr.org" not in host:
        raise ValueError(f"Currently supports npr.org URLs (got {host})")

    path = parsed.path.rstrip("/")

    # Match /transcripts/<id>
    m = re.search(r"/transcripts/([A-Za-z0-9\-_]+)", path)
    if m:
        ep_id = m.group(1)
        return f"https://www.npr.org/transcripts/{ep_id}", ep_id

    # Match /YYYY/MM/DD/<id>/slug or /<id>
    m = re.search(r"/(nx-s1-\d+|\d{6,12})(?:/|$)", path)
    if m:
        ep_id = m.group(1)
        return f"https://www.npr.org/transcripts/{ep_id}", ep_id

    raise ValueError(
        "Could not extract an NPR story ID from URL. "
        "Example: https://www.npr.org/transcripts/nx-s1-6011503"
    )


def _extract_audio_metadata(soup: BeautifulSoup, raw_html: str) -> dict:
    """Extract audio URL, title, duration, show, and date from NPR HTML."""
    meta: dict = {
        "title": "",
        "audio_url": "",
        "story_url": "",
        "duration": None,
        "show": "",
        "date": "",
    }

    # 1. Look for data-audio JSON attribute (most reliable on NPR transcript pages)
    for el in soup.find_all(attrs={"data-audio": True}):
        try:
            data = json.loads(el["data-audio"])
            audio_url = data.get("audioUrl") or ""
            if audio_url:
                meta["audio_url"] = audio_url
                meta["title"] = data.get("title") or meta["title"]
                meta["story_url"] = data.get("storyUrl") or meta["story_url"]
                meta["duration"] = data.get("duration") or meta["duration"]
                break
        except Exception:
            continue

    # 2. Fallback: regex scan for ondemand.npr.org mp3 URL
    if not meta["audio_url"]:
        mp3s = re.findall(
            r"https?://[^\s\"'\\<>]+?\.mp3[^\s\"'\\<>]*", raw_html
        )
        for cand in mp3s:
            cleaned = html_lib.unescape(cand.replace("\\/", "/"))
            if "npr" in cleaned:
                meta["audio_url"] = cleaned
                break

    # 3. Title fallback
    if not meta["title"] and soup.title and soup.title.string:
        meta["title"] = re.sub(r"\s*:\s*NPR\s*$", "", soup.title.string.strip())

    # 4. Program / show name
    prog = soup.find(class_=re.compile(r"program-block|slug|audio-module-title"))
    if prog:
        txt = prog.get_text(" ", strip=True)
        if txt and len(txt) < 80 and txt != meta["title"]:
            meta["show"] = txt

    # 5. Date from meta tag or story_url
    date_meta = soup.find("meta", attrs={"name": "date"}) or soup.find(
        "meta", attrs={"property": "article:published_time"}
    )
    if date_meta and date_meta.get("content"):
        meta["date"] = date_meta["content"][:10]
    elif meta["story_url"]:
        dm = re.search(r"/(\d{4})/(\d{2})/(\d{2})/", meta["story_url"])
        if dm:
            meta["date"] = f"{dm.group(1)}-{dm.group(2)}-{dm.group(3)}"

    return meta


def _parse_transcript_paragraphs(raw_html: str) -> list[str]:
    """Parse raw paragraphs inside <div class="transcript storytext">.

    NPR transcript pages often emit unclosed `<p><p>` tags, which causes
    standard HTML parsers to nest paragraphs inside each other. Splitting the
    transcript block on `<p>` tags yields clean, non-duplicated paragraphs.
    """
    start_m = re.search(
        r'<div[^>]+class="[^"]*transcript[^"]*storytext[^"]*"[^>]*>',
        raw_html,
        re.IGNORECASE,
    )
    if not start_m:
        raise ValueError(
            "No transcript section found on this NPR page. "
            "Some NPR stories do not have a published transcript."
        )

    start_idx = start_m.end()
    # Transcript ends before disclaimer or closing share-tools / article section
    end_candidates = []
    for marker in (
        '<p class="disclaimer"',
        "class='disclaimer'",
        '<div class="share-tools',
        "<!-- END CLASS=\"TRANSCRIPT",
        "</article>",
    ):
        pos = raw_html.find(marker, start_idx)
        if pos != -1:
            end_candidates.append(pos)

    end_idx = min(end_candidates) if end_candidates else len(raw_html)
    block = raw_html[start_idx:end_idx]

    # Strip the leading transcript header badge (<b class="icn-story-transcript-wrap">...</b>)
    block = re.sub(
        r'<b[^>]+class="[^"]*icn-story-transcript-wrap[^"]*"[^>]*>.*?</b>',
        "",
        block,
        flags=re.S | re.IGNORECASE,
    )

    # Split on <p ...> or </p>
    chunks = re.split(r"</?p(?:\s[^>]*)?>", block, flags=re.IGNORECASE)
    paragraphs: list[str] = []
    for chunk in chunks:
        # Remove any remaining inline HTML tags
        text = re.sub(r"<[^>]+>", " ", chunk)
        text = html_lib.unescape(text)
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            continue
        if text.startswith("Copyright ©") or "Visit our website" in text:
            continue
        paragraphs.append(text)

    return paragraphs


def parse_turns(paragraphs: list[str]) -> list[dict]:
    """Convert raw transcript paragraphs into speaker-attributed spoken turns."""
    turns: list[dict] = []
    current_speaker = ""
    pending_speaker_only = ""

    for para in paragraphs:
        # Pure parenthetical cue like "(SOUNDBITE OF ARCHIVED RECORDING)"
        if PURE_CUE_RE.match(para):
            turns.append(
                {
                    "speaker": "",
                    "text": para.strip(),
                    "spoken_text": "",
                    "is_cue": True,
                }
            )
            continue

        speaker = current_speaker
        body = para

        m = SPEAKER_RE.match(para)
        if m:
            cand_speaker = m.group(1).strip()
            rest = m.group(2).strip()
            # Guard against false positives (e.g., "NOTE: ...")
            if len(cand_speaker.split()) <= 8 and not cand_speaker.startswith(
                ("HTTP", "NOTE", "UPDATE")
            ):
                speaker = cand_speaker
                current_speaker = cand_speaker
                body = rest
                if not body:
                    # NPR sometimes puts "SACHA PFEIFFER, HOST:" in its own <p>
                    # followed by the speech text in the next <p>.
                    pending_speaker_only = cand_speaker
                    continue
        elif pending_speaker_only:
            speaker = pending_speaker_only
            pending_speaker_only = ""

        # Clean inline non-spoken stage cues like "(inaudible)" from alignment text
        spoken = INLINE_CUE_RE.sub(" ", body)
        spoken = re.sub(r"\s+", " ", spoken).strip()

        if not spoken:
            turns.append(
                {
                    "speaker": speaker,
                    "text": body,
                    "spoken_text": "",
                    "is_cue": True,
                }
            )
            continue

        turns.append(
            {
                "speaker": speaker,
                "text": body,
                "spoken_text": spoken,
                "is_cue": False,
            }
        )

    return turns


def fetch_npr_episode(
    url: str,
    data_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Download an NPR episode's transcript and MP3 audio to `data_dir/<episode_id>/`."""
    transcript_url, episode_id = normalize_npr_url(url)
    ep_dir = data_dir / episode_id
    ep_dir.mkdir(parents=True, exist_ok=True)

    if progress_cb:
        progress_cb("正在获取 NPR 页面与文本...", 0.05)

    resp = _npr_get(transcript_url, headers=HTTP_HEADERS, timeout=30)
    if resp.status_code != 200:
        raise RuntimeError(
            f"Failed to fetch NPR transcript page (HTTP {resp.status_code}): {transcript_url}"
        )

    raw_html = resp.text
    soup = BeautifulSoup(raw_html, "html.parser")
    meta = _extract_audio_metadata(soup, raw_html)
    paragraphs = _parse_transcript_paragraphs(raw_html)
    turns = parse_turns(paragraphs)

    spoken_turns = [t for t in turns if not t["is_cue"] and t["spoken_text"]]
    if not spoken_turns:
        raise ValueError("Parsed transcript has no spoken text.")

    if not meta["audio_url"]:
        # Try fetching the canonical story page if transcript page lacked data-audio
        story_url = meta.get("story_url") or f"https://www.npr.org/{episode_id}"
        sresp = _npr_get(story_url, headers=HTTP_HEADERS, timeout=30)
        if sresp.status_code == 200:
            ssoup = BeautifulSoup(sresp.text, "html.parser")
            smeta = _extract_audio_metadata(ssoup, sresp.text)
            if smeta["audio_url"]:
                meta["audio_url"] = smeta["audio_url"]
                meta["duration"] = meta["duration"] or smeta["duration"]
                meta["title"] = meta["title"] or smeta["title"]

    if not meta["audio_url"]:
        raise ValueError("Could not find an MP3 audio URL on this NPR page.")

    # Save readable transcript.txt
    transcript_lines = []
    for t in turns:
        if t["is_cue"]:
            transcript_lines.append(t["text"])
        elif t["speaker"]:
            transcript_lines.append(f"{t['speaker']}: {t['text']}")
        else:
            transcript_lines.append(t["text"])
    (ep_dir / "transcript.txt").write_text(
        "\n\n".join(transcript_lines), encoding="utf-8"
    )

    # Download MP3 audio (skip if already downloaded and non-empty)
    audio_path = ep_dir / "audio.mp3"
    if not audio_path.exists() or audio_path.stat().st_size < 10_000:
        if progress_cb:
            progress_cb("正在下载 NPR 音频文件...", 0.12)
        with _npr_get(
            meta["audio_url"], headers=HTTP_HEADERS, stream=True, timeout=60
        ) as aresp:
            if aresp.status_code != 200:
                raise RuntimeError(
                    f"Failed to download audio (HTTP {aresp.status_code})"
                )
            total = int(aresp.headers.get("content-length") or 0)
            downloaded = 0
            tmp_path = ep_dir / "audio.mp3.part"
            with open(tmp_path, "wb") as f:
                for chunk in aresp.iter_content(chunk_size=65536):
                    if not chunk:
                        continue
                    f.write(chunk)
                    downloaded += len(chunk)
                    if progress_cb and total > 0:
                        frac = 0.12 + 0.18 * min(1.0, downloaded / total)
                        progress_cb(
                            f"正在下载音频 ({downloaded / 1e6:.1f} / {total / 1e6:.1f} MB)...",
                            frac,
                        )
            tmp_path.replace(audio_path)

    episode_meta = {
        "id": episode_id,
        "title": meta["title"] or episode_id,
        "show": meta["show"],
        "date": meta["date"],
        "duration": meta["duration"],
        "source_url": transcript_url,
        "story_url": meta["story_url"],
        "audio_url": meta["audio_url"],
        "audio_file": "audio.mp3",
        "turn_count": len(spoken_turns),
        "turns": turns,
    }
    (ep_dir / "meta.json").write_text(
        json.dumps(episode_meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return episode_meta


# ---------------------------------------------------------------------------
# NPR Transcript-Backed Audio Catalog Discovery
# ---------------------------------------------------------------------------

NPR_PROGRAMS = [
    ("all-things-considered", "All Things Considered", "ATC"),
    ("morning-edition", "Morning Edition", "Morning"),
    ("weekend-edition-saturday", "Weekend Edition Sat", "Weekend"),
    ("weekend-edition-sunday", "Weekend Edition Sun", "Weekend"),
    ("fresh-air", "Fresh Air", "Fresh Air"),
]

# NPR flagship podcasts folded into the NPR category (fetched via official NPR RSS feeds)
NPR_PODCAST_FEEDS = [
    ("up-first", "Up First", "Up First", "https://feeds.npr.org/510318/podcast.xml"),
    ("planet-money", "Planet Money", "Planet Money", "https://feeds.npr.org/510289/podcast.xml"),
    ("throughline", "Throughline", "Throughline", "https://feeds.npr.org/510333/podcast.xml"),
    ("short-wave", "Short Wave", "Short Wave", "https://feeds.npr.org/510351/podcast.xml"),
]

CATALOG_CACHE_TTL = 1800  # 30 minutes
CATALOG_SCHEMA_VERSION = 2


def _scrape_program_page(slug: str, name: str, tag: str) -> list[dict]:
    """Scrape a single NPR program page for stories that have BOTH audio and transcript."""
    url = f"https://www.npr.org/programs/{slug}/"
    resp = _npr_get(url, headers=HTTP_HEADERS, timeout=18)
    if resp.status_code != 200:
        return []

    soup = BeautifulSoup(resp.text, "html.parser")
    page_date = ""
    time_el = soup.find("time", attrs={"datetime": True})
    if time_el and time_el.get("datetime"):
        page_date = str(time_el["datetime"])[:10]

    items: list[dict] = []
    seen_local: set[str] = set()

    for art in soup.select("article.rundown-segment, article.item"):
        tr_a = art.find("a", href=re.compile(r"/transcripts/[A-Za-z0-9\-_]+"))
        audio_el = art.find(attrs={"data-audio": True})
        if not tr_a or not audio_el:
            continue

        tr_href = str(tr_a.get("href") or "")
        m = re.search(r"/transcripts/([A-Za-z0-9\-_]+)", tr_href)
        if not m:
            continue
        ep_id = m.group(1)
        if ep_id in seen_local:
            continue

        try:
            da = json.loads(audio_el["data-audio"])
        except Exception:
            continue

        if not da.get("available", True) or not da.get("audioUrl"):
            continue

        seen_local.add(ep_id)

        h_el = (
            art.find(["h3", "h2"], class_=re.compile(r"title|rundown-segment__title"))
            or art.find(["h3", "h2"])
        )
        title = h_el.get_text(" ", strip=True) if h_el else (da.get("title") or ep_id)
        story_url = da.get("storyUrl") or ""
        item_date = page_date
        if not item_date and story_url:
            dm = re.search(r"/(\d{4})/(\d{2})/(\d{2})/", story_url)
            if dm:
                item_date = f"{dm.group(1)}-{dm.group(2)}-{dm.group(3)}"

        items.append(
            {
                "id": ep_id,
                "title": title,
                "program": name,
                "program_tag": tag,
                "program_slug": slug,
                "date": item_date,
                "duration": int(da.get("duration") or 0),
                "transcript_url": f"https://www.npr.org/transcripts/{ep_id}",
                "story_url": story_url,
            }
        )

    return items


def _fetch_npr_podcast_feed(
    slug: str, name: str, tag: str, rss_url: str, max_items: int = 5
) -> list[dict]:
    """Fetch latest episodes from an official NPR podcast RSS feed."""
    from podcast_fetcher import _make_feed_id, parse_rss_feed_xml

    resp = _npr_get(rss_url, headers=HTTP_HEADERS, timeout=20)
    if resp.status_code != 200:
        return []
    feed_id = _make_feed_id(rss_url)
    _, raw_items = parse_rss_feed_xml(
        resp.content,
        rss_url,
        feed_id,
        custom_title=name,
        custom_tag=tag,
    )
    out: list[dict] = []
    for idx, it in enumerate(raw_items[:max_items]):
        entry = dict(it)
        entry["source"] = "podcast"
        entry["program"] = name
        entry["program_tag"] = tag
        entry["program_slug"] = slug
        # Only the single latest episode appears in "最新"; all recent episodes appear under the show's chip
        entry["is_latest"] = idx == 0
        out.append(entry)
    return out


def fetch_npr_catalog(
    data_dir: Path, force_refresh: bool = False
) -> dict:
    """Fetch NPR's latest audio stories across flagship radio shows and NPR podcasts."""
    cache_path = data_dir / "_npr_catalog.json"
    now = time.time()

    if not force_refresh and cache_path.exists():
        try:
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            if (
                cached.get("schema_version") == CATALOG_SCHEMA_VERSION
                and cached.get("items")
                and now - float(cached.get("fetched_at", 0)) < CATALOG_CACHE_TTL
            ):
                return cached
        except Exception:
            pass

    # Fetch program pages & NPR podcast RSS sequentially (spaced >= 1s apart by _npr_get)
    items: list[dict] = []
    seen_ids: set[str] = set()
    errors: list[str] = []

    for slug, name, tag in NPR_PROGRAMS:
        try:
            prog_items = _scrape_program_page(slug, name, tag)
            for it in prog_items:
                if it["id"] not in seen_ids:
                    seen_ids.add(it["id"])
                    it["is_latest"] = True
                    items.append(it)
        except Exception as exc:
            errors.append(f"{slug}: {exc}")

    for slug, name, tag, rss_url in NPR_PODCAST_FEEDS:
        try:
            pod_items = _fetch_npr_podcast_feed(slug, name, tag, rss_url, max_items=5)
            for it in pod_items:
                if it["id"] not in seen_ids:
                    seen_ids.add(it["id"])
                    items.append(it)
        except Exception as exc:
            errors.append(f"{slug}: {exc}")

    if not items and cache_path.exists():
        # Network hiccup fallback to stale cache if available
        try:
            stale = json.loads(cache_path.read_text(encoding="utf-8"))
            if stale.get("items"):
                return stale
        except Exception:
            pass

    payload = {
        "schema_version": CATALOG_SCHEMA_VERSION,
        "fetched_at": now,
        "count": len(items),
        "items": items,
        "errors": errors,
    }
    if items:
        data_dir.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    return payload


if __name__ == "__main__":
    import sys

    target = sys.argv[1] if len(sys.argv) > 1 else "https://www.npr.org/transcripts/nx-s1-6011503"
    info = fetch_npr_episode(
        target,
        Path(__file__).parent / "data",
        progress_cb=lambda msg, p: print(f"[{int(p*100):3d}%] {msg}"),
    )
    print(f"Title: {info['title']}")
    print(f"Duration: {info['duration']}s, Spoken turns: {info['turn_count']}")
    for t in info["turns"][:10]:
        tag = "[CUE]" if t["is_cue"] else f"[{t['speaker']}]"
        print(f"  {tag} {t['text'][:100]}")
