"""Generic Podcast RSS / Atom subscription manager & episode fetcher.

Supports subscribing to any standard Podcast RSS 2.0 or Atom feed URL:
- Persists user subscriptions in `data/_podcasts.json`
- Caches parsed episode catalogs in `data/_podcast_cache.json` (30-min TTL)
- Supports Podcasting 2.0 `<podcast:transcript>` tags (VTT / SRT / TXT / JSON)
- Automatically falls back to local offline Whisper transcription (`whisper_asr.py`)
  when a podcast episode does not provide an official transcript.
"""

from __future__ import annotations

import email.utils
import hashlib
import html as html_lib
import json
import re
import threading
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Optional
from urllib.parse import urlparse

import requests

HTTP_HEADERS = {
    "User-Agent": "ProsodyPlayer/1.0 (+local-podcast-reader)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

CATALOG_CACHE_TTL = 1800  # 30 minutes
MAX_ITEMS_PER_FEED = 20

_SUBS_LOCK = threading.Lock()
_CACHE_LOCK = threading.Lock()

# Curated verified English news & learning podcast RSS feeds grouped by publisher/company
# (NPR flagship podcasts now live directly under the top-level "NPR" category)
CURATED_PODCAST_PRESETS = [
    {
        "group": "BBC",
        "title": "BBC 6 Minute English",
        "tag": "6 Min Eng",
        "url": "https://podcasts.files.bbci.co.uk/p02pc9tn.rss",
        "desc": "BBC 经典 6 分钟英语精听（纯正英音 · 节奏清晰）",
    },
    {
        "group": "BBC",
        "title": "BBC Learning English from the News",
        "tag": "BBC NewsRev",
        "url": "https://podcasts.files.bbci.co.uk/p05hw4bq.rss",
        "desc": "BBC 新闻英语精讲（原 News Review · 纯正英音）",
    },
    {
        "group": "BBC",
        "title": "BBC Learning English Conversations",
        "tag": "BBC Conv",
        "url": "https://podcasts.files.bbci.co.uk/p02pc9zn.rss",
        "desc": "BBC 地道英文对话与表达（纯正英音）",
    },
    {
        "group": "BBC",
        "title": "BBC Global News Podcast",
        "tag": "BBC Global",
        "url": "https://podcasts.files.bbci.co.uk/p02nq0gn.rss",
        "desc": "BBC 全球每日新闻广播（英音 · 常速新闻）",
    },
    {
        "group": "VOA",
        "title": "VOA Learning English (As It Is)",
        "tag": "VOA AsItIs",
        "url": "https://learningenglish.voanews.com/podcast/?count=20&zoneId=3521",
        "desc": "VOA 慢速标准美音新闻精选（适合精听跟读）",
    },
    {
        "group": "VOA",
        "title": "VOA Learning English Podcast",
        "tag": "VOA Podcast",
        "url": "https://learningenglish.voanews.com/podcast/?count=20&zoneId=1689",
        "desc": "VOA 英语学习每日新闻播客（标准美音）",
    },
    {
        "group": "PBS",
        "title": "PBS NewsHour (Segments)",
        "tag": "PBS News",
        "url": "https://www.pbs.org/newshour/feeds/rss/podcasts/segments",
        "desc": "PBS 美式深度新闻单条精选（5–12 分钟/条）",
    },
    {
        "group": "NYT",
        "title": "The Daily (NYT)",
        "tag": "The Daily",
        "url": "https://feeds.simplecast.com/54nAGcIl",
        "desc": "纽约时报深度新闻每日播客（美音）",
    },
    {
        "group": "TAL",
        "title": "This American Life",
        "tag": "TAL",
        "url": "https://www.thisamericanlife.org/podcast/rss.xml",
        "desc": "美国纪实故事广播（优先拉取官网官方逐字稿）",
    },
    {
        "group": "Freakonomics",
        "title": "Freakonomics Radio",
        "tag": "Freakonomics",
        "url": "https://feeds.simplecast.com/Y8lFbOT4",
        "desc": "魔鬼经济学深度访谈播客（美音）",
    },
    {
        "group": "TED",
        "title": "TED Talks Daily",
        "tag": "TED Daily",
        "url": "https://feeds.feedburner.com/TEDTalks_audio",
        "desc": "TED 每日演讲音频（多元口音 · 思想演讲）",
    },
]

_PRESET_BY_URL = {p["url"]: p for p in CURATED_PODCAST_PRESETS}


def infer_podcast_group(url: str = "", title: str = "", author: str = "") -> str:
    """Group podcasts cleanly by publisher / company name (BBC, VOA, PBS, NYT, TED, etc.)."""
    u = (url or "").strip()
    if u in _PRESET_BY_URL:
        return _PRESET_BY_URL[u]["group"]
    hay = f"{u} {title} {author}".lower()
    rules = [
        ("bbc", "BBC"),
        ("voanews", "VOA"),
        ("voa ", "VOA"),
        ("pbs.org", "PBS"),
        ("newshour", "PBS"),
        ("nytimes", "NYT"),
        ("new york times", "NYT"),
        ("the daily", "NYT"),
        ("54nagcil", "NYT"),
        ("thisamericanlife", "TAL"),
        ("this american life", "TAL"),
        ("freakonomics", "Freakonomics"),
        ("tedtalks", "TED"),
        ("ted talks", "TED"),
        ("npr.org", "NPR"),
        ("economist", "Economist"),
        ("reuters", "Reuters"),
        ("bloomberg", "Bloomberg"),
        ("wsj", "WSJ"),
        ("wall street journal", "WSJ"),
        ("abc.net.au", "ABC"),
        ("cbc.ca", "CBC"),
        ("cnn", "CNN"),
    ]
    for needle, grp in rules:
        if needle in hay:
            return grp
    return _make_short_tag(author or title or urlparse(u).netloc, max_len=12)


def _local_tag(tag: str) -> str:
    """Strip XML namespace prefix `{uri}local` -> `local`."""
    if "}" in tag:
        return tag.rsplit("}", 1)[1].lower()
    return tag.lower()


def _normalize_feed_url(url: str) -> str:
    url = (url or "").strip()
    if not url:
        raise ValueError("RSS 链接不能为空")
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    parsed = urlparse(url)
    if not parsed.netloc or "." not in parsed.netloc:
        raise ValueError("请输入有效的 RSS / XML 订阅链接（例如 https://...）")
    return url


def _make_feed_id(url: str) -> str:
    return "feed-" + hashlib.sha1(url.strip().encode("utf-8")).hexdigest()[:10]


def _make_episode_id(feed_id: str, guid_or_url: str) -> str:
    raw = f"{feed_id}|{guid_or_url.strip()}"
    return "pod-" + hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]


def _make_short_tag(title: str, max_len: int = 14) -> str:
    t = re.sub(r"\s+", " ", (title or "").strip())
    # Drop noisy prefixes/suffixes for compact filter chip labels
    t = re.sub(r"^(?:The|BBC|NPR)\s+", "", t, flags=re.IGNORECASE).strip() or t
    t = re.sub(r"\s+Podcast$", "", t, flags=re.IGNORECASE).strip() or t
    if len(t) <= max_len:
        return t
    return t[: max_len - 1].rstrip() + "…"


def _parse_pub_date(raw: str) -> str:
    raw = (raw or "").strip()
    if not raw:
        return ""
    # RFC 2822 (standard RSS <pubDate>)
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt is not None:
            return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        pass
    # ISO 8601 (Atom <published> / <updated>)
    m = re.match(r"(\d{4}-\d{2}-\d{2})", raw)
    if m:
        return m.group(1)
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt.strftime("%Y-%m-%d")
    except Exception:
        return ""


def _parse_duration_sec(raw: str) -> int:
    raw = (raw or "").strip()
    if not raw:
        return 0
    if raw.isdigit():
        return int(raw)
    parts = [p.strip() for p in raw.split(":")]
    try:
        nums = [int(float(p)) for p in parts]
        if len(nums) == 3:
            return nums[0] * 3600 + nums[1] * 60 + nums[2]
        if len(nums) == 2:
            return nums[0] * 60 + nums[1]
        if len(nums) == 1:
            return nums[0]
    except Exception:
        pass
    return 0


def _strip_html(raw: str) -> str:
    if not raw:
        return ""
    txt = re.sub(r"<[^>]+>", " ", raw)
    txt = html_lib.unescape(txt)
    return re.sub(r"\s+", " ", txt).strip()


def _http_get_with_retry(url: str, retries: int = 3, **kwargs) -> requests.Response:
    last_exc: Exception | None = None
    for attempt in range(max(1, retries)):
        try:
            resp = requests.get(url, **kwargs)
            return resp
        except requests.RequestException as exc:
            last_exc = exc
            if attempt + 1 < retries:
                time.sleep(1.0 * (attempt + 1))
    assert last_exc is not None
    raise last_exc


def _pick_best_transcript(candidates: list[tuple[str, str]]) -> tuple[str, str]:
    """Pick the cleanest transcript URL from `<podcast:transcript>` entries."""
    if not candidates:
        return "", ""
    priority = {
        "text/vtt": 0,
        "text/srt": 1,
        "application/srt": 1,
        "application/x-subrip": 1,
        "text/plain": 2,
        "application/json": 3,
        "text/html": 4,
    }
    candidates.sort(key=lambda pair: priority.get(pair[1].split(";")[0].strip().lower(), 5))
    return candidates[0]


def parse_rss_feed_xml(
    xml_bytes: bytes,
    feed_url: str,
    feed_id: str,
    custom_title: str = "",
    custom_tag: str = "",
    custom_group: str = "",
) -> tuple[dict, list[dict]]:
    """Parse RSS 2.0 or Atom XML bytes into (feed_meta, episode_items)."""
    # Strip leading BOM / whitespace before XML declaration
    cleaned = xml_bytes.lstrip(b"\xef\xbb\xbf \t\r\n")
    try:
        root = ET.fromstring(cleaned)
    except ET.ParseError as exc:
        raise ValueError(f"无法解析该 RSS/XML 内容：{exc}") from exc

    root_tag = _local_tag(root.tag)
    feed_title = ""
    feed_author = ""
    feed_desc = ""
    feed_link = ""
    feed_image = ""
    items: list[dict] = []

    if root_tag == "rss" or root.find("channel") is not None:
        channel = root.find("channel")
        if channel is None:
            raise ValueError("无效的 RSS Feed：缺少 <channel> 节点")
        for child in channel:
            lt = _local_tag(child.tag)
            if lt == "title" and not feed_title:
                feed_title = (child.text or "").strip()
            elif lt == "author" and not feed_author and child.text:
                feed_author = child.text.strip()
            elif lt == "description" and not feed_desc:
                feed_desc = _strip_html(child.text or "")[:240]
            elif lt == "link" and not feed_link and child.text:
                feed_link = child.text.strip()
            elif lt == "image":
                href = child.attrib.get("href") or ""
                if not href:
                    url_el = child.find("url")
                    if url_el is not None and url_el.text:
                        href = url_el.text.strip()
                if href and not feed_image:
                    feed_image = href

        final_title = custom_title.strip() or feed_title or urlparse(feed_url).netloc
        final_tag = custom_tag.strip() or _make_short_tag(final_title)
        final_group = custom_group.strip() or infer_podcast_group(feed_url, final_title, feed_author)

        for item in channel.findall("item"):
            if len(items) >= MAX_ITEMS_PER_FEED:
                break
            ep_title = ""
            ep_link = ""
            ep_guid = ""
            ep_date = ""
            ep_dur = 0
            audio_url = ""
            transcript_cands: list[tuple[str, str]] = []

            for child in item:
                lt = _local_tag(child.tag)
                if lt == "title" and not ep_title:
                    ep_title = _strip_html(child.text or "")
                elif lt == "link" and not ep_link and child.text:
                    ep_link = child.text.strip()
                elif lt == "guid" and child.text:
                    ep_guid = child.text.strip()
                elif lt == "pubdate" and not ep_date:
                    ep_date = _parse_pub_date(child.text or "")
                elif lt == "duration" and not ep_dur:
                    ep_dur = _parse_duration_sec(child.text or "")
                elif lt == "enclosure":
                    u = (child.attrib.get("url") or "").strip()
                    tp = (child.attrib.get("type") or "").lower()
                    if u and (not tp or tp.startswith("audio/") or u.lower().split("?")[0].endswith((".mp3", ".m4a", ".ogg", ".wav", ".opus"))):
                        audio_url = u
                elif lt == "content" and not audio_url:
                    # <media:content url="..." type="audio/mpeg"/>
                    u = (child.attrib.get("url") or "").strip()
                    tp = (child.attrib.get("type") or "").lower()
                    if u and tp.startswith("audio/"):
                        audio_url = u
                elif lt == "transcript":
                    tu = (child.attrib.get("url") or "").strip()
                    tt = (child.attrib.get("type") or "text/plain").strip()
                    if tu:
                        transcript_cands.append((tu, tt))

            if not audio_url:
                continue

            tr_url, tr_type = _pick_best_transcript(transcript_cands)
            ep_id = _make_episode_id(feed_id, ep_guid or audio_url)
            items.append(
                {
                    "id": ep_id,
                    "source": "podcast",
                    "feed_id": feed_id,
                    "group": final_group,
                    "title": ep_title or "Untitled Episode",
                    "program": final_title,
                    "program_tag": final_tag,
                    "program_slug": feed_id,
                    "date": ep_date,
                    "duration": ep_dur,
                    "audio_url": audio_url,
                    "story_url": ep_link or feed_link,
                    "transcript_url": tr_url,
                    "transcript_type": tr_type,
                    "has_transcript": bool(tr_url),
                }
            )

    elif root_tag == "feed":
        # Atom feed support
        for child in root:
            lt = _local_tag(child.tag)
            if lt == "title" and not feed_title:
                feed_title = (child.text or "").strip()
            elif lt == "author" and not feed_author:
                name_el = child.find("name")
                feed_author = (name_el.text if name_el is not None and name_el.text else (child.text or "")).strip()
            elif lt == "subtitle" and not feed_desc:
                feed_desc = _strip_html(child.text or "")[:240]
            elif lt == "link" and child.attrib.get("rel", "alternate") == "alternate" and not feed_link:
                feed_link = (child.attrib.get("href") or "").strip()
            elif lt in ("logo", "icon") and not feed_image and child.text:
                feed_image = child.text.strip()

        final_title = custom_title.strip() or feed_title or urlparse(feed_url).netloc
        final_tag = custom_tag.strip() or _make_short_tag(final_title)
        final_group = custom_group.strip() or infer_podcast_group(feed_url, final_title, feed_author)

        for entry in root:
            if _local_tag(entry.tag) != "entry":
                continue
            if len(items) >= MAX_ITEMS_PER_FEED:
                break
            ep_title = ""
            ep_link = ""
            ep_guid = ""
            ep_date = ""
            ep_dur = 0
            audio_url = ""
            transcript_cands = []

            for child in entry:
                lt = _local_tag(child.tag)
                if lt == "title" and not ep_title:
                    ep_title = _strip_html(child.text or "")
                elif lt == "id" and child.text:
                    ep_guid = child.text.strip()
                elif lt in ("published", "updated") and not ep_date:
                    ep_date = _parse_pub_date(child.text or "")
                elif lt == "duration" and not ep_dur:
                    ep_dur = _parse_duration_sec(child.text or "")
                elif lt == "link":
                    rel = (child.attrib.get("rel") or "alternate").lower()
                    href = (child.attrib.get("href") or "").strip()
                    tp = (child.attrib.get("type") or "").lower()
                    if rel == "enclosure" and href and (not tp or tp.startswith("audio/")):
                        audio_url = href
                    elif rel == "alternate" and href and not ep_link:
                        ep_link = href
                elif lt == "transcript":
                    tu = (child.attrib.get("url") or "").strip()
                    tt = (child.attrib.get("type") or "text/plain").strip()
                    if tu:
                        transcript_cands.append((tu, tt))

            if not audio_url:
                continue

            tr_url, tr_type = _pick_best_transcript(transcript_cands)
            ep_id = _make_episode_id(feed_id, ep_guid or audio_url)
            items.append(
                {
                    "id": ep_id,
                    "source": "podcast",
                    "feed_id": feed_id,
                    "group": final_group,
                    "title": ep_title or "Untitled Episode",
                    "program": final_title,
                    "program_tag": final_tag,
                    "program_slug": feed_id,
                    "date": ep_date,
                    "duration": ep_dur,
                    "audio_url": audio_url,
                    "story_url": ep_link or feed_link,
                    "transcript_url": tr_url,
                    "transcript_type": tr_type,
                    "has_transcript": bool(tr_url),
                }
            )
    else:
        raise ValueError(f"不支持的 Feed 格式（根节点 <{root_tag}>，需要 RSS 或 Atom）")

    if not items:
        raise ValueError("该 RSS 源中未找到可播放的音频节目（缺少 audio enclosure）")

    feed_meta = {
        "id": feed_id,
        "url": feed_url,
        "group": final_group,
        "title": final_title,
        "tag": final_tag,
        "description": feed_desc,
        "link": feed_link,
        "image": feed_image,
        "item_count": len(items),
    }
    return feed_meta, items


# ---------------------------------------------------------------------------
# Subscription & Catalog Cache Persistence
# ---------------------------------------------------------------------------

def _subs_path(data_dir: Path) -> Path:
    return data_dir / "_podcasts.json"


def _cache_path(data_dir: Path) -> Path:
    return data_dir / "_podcast_cache.json"


def list_podcast_feeds(data_dir: Path) -> list[dict]:
    p = _subs_path(data_dir)
    if not p.exists():
        return []
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        feeds = data.get("feeds", []) if isinstance(data, dict) else []
        out = []
        for f in feeds:
            if not isinstance(f, dict) or not f.get("url"):
                continue
            item = dict(f)
            if not item.get("group"):
                item["group"] = infer_podcast_group(item.get("url", ""), item.get("title", ""))
            out.append(item)
        return out
    except Exception:
        return []


def _save_podcast_feeds(data_dir: Path, feeds: list[dict]) -> None:
    p = _subs_path(data_dir)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps({"feeds": feeds}, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _read_podcast_cache(data_dir: Path) -> dict:
    p = _cache_path(data_dir)
    if not p.exists():
        return {}
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _write_podcast_cache(data_dir: Path, cache: dict) -> None:
    p = _cache_path(data_dir)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def add_podcast_feed(
    url: str,
    data_dir: Path,
    custom_title: str = "",
    custom_tag: str = "",
    custom_group: str = "",
) -> tuple[dict, list[dict]]:
    """Fetch, validate, and persist a Podcast RSS subscription."""
    norm_url = _normalize_feed_url(url)
    feed_id = _make_feed_id(norm_url)

    resp = _http_get_with_retry(norm_url, headers=HTTP_HEADERS, timeout=25)
    if resp.status_code != 200:
        raise RuntimeError(f"拉取 RSS 失败（HTTP {resp.status_code}）")

    feed_meta, items = parse_rss_feed_xml(
        resp.content,
        norm_url,
        feed_id,
        custom_title=custom_title,
        custom_tag=custom_tag,
        custom_group=custom_group,
    )
    feed_meta["added_at"] = time.time()

    with _SUBS_LOCK:
        feeds = list_podcast_feeds(data_dir)
        feeds = [f for f in feeds if f.get("id") != feed_id and f.get("url") != norm_url]
        feeds.insert(0, feed_meta)
        _save_podcast_feeds(data_dir, feeds)

    with _CACHE_LOCK:
        cache = _read_podcast_cache(data_dir)
        cache[feed_id] = {
            "fetched_at": time.time(),
            "items": items,
            "error": "",
        }
        _write_podcast_cache(data_dir, cache)

    return feed_meta, items


def remove_podcast_feed(feed_id: str, data_dir: Path) -> bool:
    with _SUBS_LOCK:
        feeds = list_podcast_feeds(data_dir)
        new_feeds = [f for f in feeds if f.get("id") != feed_id]
        if len(new_feeds) == len(feeds):
            return False
        _save_podcast_feeds(data_dir, new_feeds)

    with _CACHE_LOCK:
        cache = _read_podcast_cache(data_dir)
        if feed_id in cache:
            del cache[feed_id]
            _write_podcast_cache(data_dir, cache)
    return True


def fetch_podcast_catalog(data_dir: Path, force_refresh: bool = False) -> dict:
    """Fetch/merge episodes across all subscribed Podcast RSS feeds."""
    feeds = list_podcast_feeds(data_dir)
    if not feeds:
        return {"fetched_at": time.time(), "feeds": [], "items": [], "errors": []}

    cache = _read_podcast_cache(data_dir)
    now = time.time()
    all_items: list[dict] = []
    errors: list[str] = []
    cache_dirty = False

    for feed in feeds:
        fid = feed["id"]
        furl = feed["url"]
        entry = cache.get(fid) if isinstance(cache.get(fid), dict) else None
        is_fresh = (
            not force_refresh
            and entry is not None
            and isinstance(entry.get("items"), list)
            and (now - float(entry.get("fetched_at") or 0)) < CATALOG_CACHE_TTL
        )

        if is_fresh:
            grp = feed.get("group") or infer_podcast_group(furl, feed.get("title") or "")
            for it in entry["items"]:
                if not it.get("group"):
                    it["group"] = grp
            all_items.extend(entry["items"])
            continue

        try:
            resp = _http_get_with_retry(furl, headers=HTTP_HEADERS, timeout=25)
            if resp.status_code != 200:
                raise RuntimeError(f"HTTP {resp.status_code}")
            _, items = parse_rss_feed_xml(
                resp.content,
                furl,
                fid,
                custom_title=feed.get("title") or "",
                custom_tag=feed.get("tag") or "",
                custom_group=feed.get("group") or "",
            )
            cache[fid] = {"fetched_at": time.time(), "items": items, "error": ""}
            cache_dirty = True
            all_items.extend(items)
        except Exception as exc:
            errors.append(f"{feed.get('title') or furl}: {exc}")
            # Fall back to stale cached items if available
            if entry and isinstance(entry.get("items"), list):
                all_items.extend(entry["items"])

    if cache_dirty:
        with _CACHE_LOCK:
            _write_podcast_cache(data_dir, cache)

    # Sort newest first by date (preserving feed order on ties)
    all_items.sort(key=lambda it: it.get("date") or "", reverse=True)
    return {
        "fetched_at": time.time(),
        "feeds": feeds,
        "items": all_items,
        "errors": errors,
    }


# ---------------------------------------------------------------------------
# Official Transcript Parser (VTT / SRT / JSON / Plain Text) + Audio Download
# ---------------------------------------------------------------------------

_VTT_TIME_RE = re.compile(r"^\s*\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->")


def _parse_official_transcript(raw_text: str, content_type: str = "") -> list[dict]:
    """Parse VTT, SRT, Podcasting 2.0 JSON, or plain-text transcript into spoken turns."""
    from npr_fetcher import parse_turns

    ct = (content_type or "").lower()
    raw_text = (raw_text or "").strip()
    if not raw_text:
        return []

    # JSON transcript (Podcasting 2.0 segments)
    if "json" in ct or raw_text.startswith("{"):
        try:
            data = json.loads(raw_text)
            segs = data.get("segments") if isinstance(data, dict) else None
            if isinstance(segs, list) and segs:
                turns: list[dict] = []
                for seg in segs:
                    body = _strip_html(str(seg.get("body") or seg.get("text") or ""))
                    speaker = str(seg.get("speaker") or "").strip()
                    if not body:
                        continue
                    if turns and turns[-1]["speaker"] == speaker and len(turns[-1]["text"].split()) < 45:
                        turns[-1]["text"] += " " + body
                        turns[-1]["spoken_text"] += " " + body
                    else:
                        turns.append(
                            {
                                "speaker": speaker,
                                "text": body,
                                "spoken_text": body,
                                "is_cue": False,
                            }
                        )
                if turns:
                    return turns
        except Exception:
            pass

    # WebVTT / SRT subtitle format
    if "vtt" in ct or "srt" in ct or "subrip" in ct or raw_text.startswith("WEBVTT") or _VTT_TIME_RE.search(raw_text):
        lines: list[str] = []
        for ln in raw_text.splitlines():
            s = ln.strip()
            if not s or s == "WEBVTT" or s.startswith(("NOTE", "Kind:", "Language:")):
                continue
            if s.isdigit() or _VTT_TIME_RE.match(s):
                continue
            s = re.sub(r"<[^>]+>", "", s)
            s = html_lib.unescape(s).strip()
            if s:
                lines.append(s)
        from whisper_asr import _group_sentences_to_turns
        return _group_sentences_to_turns(lines)

    # HTML or plain text
    if "<p" in raw_text.lower() or "<html" in raw_text.lower():
        raw_text = _strip_html(raw_text)
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", raw_text) if p.strip()]
    return parse_turns(paragraphs)


def _guess_audio_ext(audio_url: str, content_type: str = "") -> str:
    ct = (content_type or "").lower()
    if "mp4" in ct or "m4a" in ct or "aac" in ct:
        return "m4a"
    if "ogg" in ct:
        return "ogg"
    if "wav" in ct:
        return "wav"
    if "mpeg" in ct or "mp3" in ct:
        return "mp3"
    path = urlparse(audio_url).path.lower()
    for ext in ("m4a", "mp3", "ogg", "wav", "opus"):
        if path.endswith("." + ext):
            return ext
    return "mp3"


def _try_fetch_web_transcript(
    story_url: str,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> list[dict]:
    """Try fetching an official web transcript for known podcast publishers (NPR, TAL).

    Returns an empty list if unavailable so caller cleanly falls back to local Whisper ASR.
    """
    story_url = (story_url or "").strip()
    if not story_url:
        return []
    host = (urlparse(story_url).netloc or "").lower()

    # 1. NPR podcasts (Up First, Planet Money, Throughline, Short Wave, etc.)
    if "npr.org" in host:
        try:
            from npr_fetcher import _parse_transcript_paragraphs, normalize_npr_url, parse_turns

            tr_url, _ = normalize_npr_url(story_url)
            if progress_cb:
                progress_cb("正在尝试获取 NPR 官方逐字稿...", 0.17)
            resp = _http_get_with_retry(tr_url, headers=HTTP_HEADERS, timeout=20)
            if resp.status_code == 200:
                paras = _parse_transcript_paragraphs(resp.text)
                turns = parse_turns(paras)
                spoken = [t for t in turns if not t.get("is_cue") and t.get("spoken_text")]
                if len(spoken) >= 3:
                    return turns
        except Exception:
            return []

    # 2. This American Life (https://www.thisamericanlife.org/<episode_num>/transcript)
    if "thisamericanlife.org" in host:
        m = re.search(r"thisamericanlife\.org/(\d+)(?:/|$)", story_url)
        if m:
            tr_url = f"https://www.thisamericanlife.org/{m.group(1)}/transcript"
            try:
                from bs4 import BeautifulSoup

                if progress_cb:
                    progress_cb("正在获取 This American Life 官方逐字稿...", 0.17)
                resp = _http_get_with_retry(tr_url, headers=HTTP_HEADERS, timeout=20)
                if resp.status_code == 200:
                    soup = BeautifulSoup(resp.text, "html.parser")
                    turns: list[dict] = []
                    for block in soup.select("div.act-inner > div"):
                        sp_el = block.find("h4")
                        speaker = sp_el.get_text(" ", strip=True) if sp_el else ""
                        paras = [p.get_text(" ", strip=True) for p in block.find_all("p")]
                        body = re.sub(r"\s+", " ", " ".join(p for p in paras if p)).strip()
                        if not body:
                            continue
                        turns.append(
                            {
                                "speaker": speaker,
                                "text": body,
                                "spoken_text": body,
                                "is_cue": False,
                            }
                        )
                    if len(turns) >= 5:
                        return turns
            except Exception:
                return []

    return []


def fetch_podcast_episode(
    episode: dict,
    data_dir: Path,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Download a podcast episode's audio and obtain transcript (official or local Whisper)."""
    ep_id = (episode.get("id") or "").strip()
    audio_url = (episode.get("audio_url") or "").strip()
    if not ep_id or not audio_url:
        raise ValueError("缺少播客节目 ID 或音频链接")

    ep_dir = data_dir / ep_id
    ep_dir.mkdir(parents=True, exist_ok=True)

    # 1. Download audio (reuse existing file if already downloaded & non-empty)
    existing_audio = None
    for ext in ("mp3", "m4a", "ogg", "wav", "opus"):
        cand = ep_dir / f"audio.{ext}"
        if cand.exists() and cand.stat().st_size >= 10_000:
            existing_audio = cand
            break

    audio_path = existing_audio
    if audio_path is None:
        if progress_cb:
            progress_cb("正在下载播客音频...", 0.04)

        last_exc: Exception | None = None
        for attempt in range(3):
            try:
                with requests.get(audio_url, headers=HTTP_HEADERS, stream=True, timeout=60, allow_redirects=True) as aresp:
                    if aresp.status_code != 200:
                        raise RuntimeError(f"下载播客音频失败（HTTP {aresp.status_code}）")
                    ext = _guess_audio_ext(aresp.url or audio_url, aresp.headers.get("content-type") or "")
                    target_path = ep_dir / f"audio.{ext}"
                    tmp_path = ep_dir / f"audio.{ext}.part"
                    total = int(aresp.headers.get("content-length") or 0)
                    downloaded = 0
                    with open(tmp_path, "wb") as f:
                        for chunk in aresp.iter_content(chunk_size=65536):
                            if not chunk:
                                continue
                            f.write(chunk)
                            downloaded += len(chunk)
                            if progress_cb and total > 0:
                                frac = 0.04 + 0.12 * min(1.0, downloaded / total)
                                progress_cb(
                                    f"正在下载播客音频 ({downloaded / 1e6:.1f} / {total / 1e6:.1f} MB)...",
                                    frac,
                                )
                    if downloaded < 5_000:
                        raise RuntimeError("下载的音频文件异常过小")
                    tmp_path.replace(target_path)
                    audio_path = target_path
                    break
            except Exception as exc:
                last_exc = exc
                if attempt < 2:
                    if progress_cb:
                        progress_cb(f"音频下载波动，正在第 {attempt + 2} 次重试...", 0.05)
                    time.sleep(1.5 * (attempt + 1))
        if audio_path is None:
            assert last_exc is not None
            raise last_exc

    # 2. Obtain transcript: prefer official <podcast:transcript>, else local Whisper ASR
    turns: list[dict] = []
    transcript_source = "whisper"
    tr_url = (episode.get("transcript_url") or "").strip()
    tr_type = (episode.get("transcript_type") or "").strip()

    if tr_url:
        try:
            if progress_cb:
                progress_cb("正在下载播客官方文稿...", 0.17)
            tresp = _http_get_with_retry(tr_url, headers=HTTP_HEADERS, timeout=25)
            if tresp.status_code == 200 and tresp.text.strip():
                turns = _parse_official_transcript(tresp.text, tr_type or tresp.headers.get("content-type", ""))
                if turns:
                    transcript_source = "official"
        except Exception:
            turns = []

    if not turns:
        story_url = (episode.get("story_url") or "").strip()
        if story_url:
            turns = _try_fetch_web_transcript(story_url, progress_cb=progress_cb)
            if turns:
                transcript_source = "official"

    if not turns:
        from whisper_asr import transcribe_audio_to_turns

        turns = transcribe_audio_to_turns(
            audio_path,
            progress_cb=progress_cb,
            prog_start=0.16,
            prog_end=0.44,
        )
        transcript_source = "whisper"

    spoken_turns = [t for t in turns if not t.get("is_cue") and t.get("spoken_text")]
    if not spoken_turns:
        raise ValueError("未能获取到有效的英文字幕文本")

    # 3. Save transcript.txt & meta.json (same schema as NPR & Local Upload)
    transcript_lines = []
    for t in turns:
        if t.get("speaker"):
            transcript_lines.append(f"{t['speaker']}: {t['text']}")
        else:
            transcript_lines.append(t["text"])
    (ep_dir / "transcript.txt").write_text("\n\n".join(transcript_lines), encoding="utf-8")

    episode_meta = {
        "id": ep_id,
        "media_type": "podcast",
        "title": (episode.get("title") or ep_id).strip(),
        "show": (episode.get("program") or episode.get("show") or "Podcast").strip(),
        "program_tag": (episode.get("program_tag") or "").strip(),
        "feed_id": (episode.get("feed_id") or "").strip(),
        "date": (episode.get("date") or "").strip(),
        "duration": int(episode.get("duration") or 0) or None,
        "source_url": (episode.get("story_url") or audio_url).strip(),
        "audio_url": audio_url,
        "audio_file": audio_path.name,
        "transcript_source": transcript_source,
        "turn_count": len(spoken_turns),
        "turns": turns,
    }
    (ep_dir / "meta.json").write_text(
        json.dumps(episode_meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return episode_meta
