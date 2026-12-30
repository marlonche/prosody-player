"""Text-only RSS / Atom article subscription manager, full-text extractor, and edge-tts synthesizer.

Supports subscribing to any standard text RSS 2.0 or Atom feed (news, blogs, Substack, essays):
- Persists user subscriptions in `data/_articles.json`
- Caches parsed article catalogs in `data/_article_cache.json` (30-min TTL)
- Extracts clean full-text paragraphs from RSS `<content:encoded>` or the article webpage
- Synthesizes broadcast-quality neural English audio via `edge-tts` and saves `audio.mp3`,
  `transcript.txt`, and `meta.json` ready for `aligner.py` (`wav2vec2` + `Praat`) prosody analysis.
"""

from __future__ import annotations

import asyncio
import email.utils
import hashlib
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Optional
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

RSS_HEADERS = {
    "User-Agent": "ProsodyPlayer/1.0 (+local-rss-reader)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

WEB_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

CATALOG_CACHE_TTL = 1800  # 30 minutes
MAX_ITEMS_PER_FEED = 25
MAX_ARTICLE_CHARS = 22000  # ~20 min of speech max to keep synthesis & alignment snappy

DEFAULT_TTS_VOICE = "en-US-AndrewMultilingualNeural"

_RAW_OLLAMA_HOST = (os.environ.get("OLLAMA_HOST") or "http://127.0.0.1:11434").strip()
if not _RAW_OLLAMA_HOST.startswith(("http://", "https://")):
    _RAW_OLLAMA_HOST = "http://" + _RAW_OLLAMA_HOST
OLLAMA_BASE_URL = _RAW_OLLAMA_HOST.rstrip("/")
DEFAULT_AI_SUMMARY_MODEL = (os.environ.get("AI_SUMMARY_MODEL") or "gemma4:12b-agent").strip() or "gemma4:12b-agent"
MAX_AI_SUMMARY_CHARS = 12000

ARTICLE_TTS_VOICES = [
    {"id": "en-US-AndrewMultilingualNeural", "label": "美音男声 · Andrew（自然播音）"},
    {"id": "en-US-AvaMultilingualNeural", "label": "美音女声 · Ava（清晰自然）"},
    {"id": "en-GB-SoniaNeural", "label": "英音女声 · Sonia（BBC 质感）"},
    {"id": "en-GB-RyanNeural", "label": "英音男声 · Ryan（沉稳英音）"},
]

CURATED_ARTICLE_PRESETS = [
    {
        "group": "BBC",
        "title": "BBC News - World",
        "tag": "BBC World",
        "url": "https://feeds.bbci.co.uk/news/world/rss.xml",
        "desc": "BBC 国际新闻精选（完整全文 + 配图 · 英式表达）",
    },
    {
        "group": "BBC",
        "title": "BBC News - Technology",
        "tag": "BBC Tech",
        "url": "https://feeds.bbci.co.uk/news/technology/rss.xml",
        "desc": "BBC 科技新闻报道（完整全文 + 配图）",
    },
    {
        "group": "CBC",
        "title": "CBC News - World",
        "tag": "CBC World",
        "url": "https://www.cbc.ca/webfeed/rss/rss-world",
        "desc": "加拿大广播公司国际深度报道（完整全文 + 配图）",
    },
    {
        "group": "ABC AU",
        "title": "ABC News (Australia)",
        "tag": "ABC AU",
        "url": "https://www.abc.net.au/news/feed/51120/rss.xml",
        "desc": "澳大利亚广播公司国际与亚太新闻（完整全文 + 配图）",
    },
    {
        "group": "NPR",
        "title": "NPR News",
        "tag": "NPR Text",
        "url": "https://feeds.npr.org/1001/rss.xml",
        "desc": "NPR 图文新闻头条（完整全文 + 配图）",
    },
    {
        "group": "Ars",
        "title": "Ars Technica",
        "tag": "Ars",
        "url": "https://feeds.arstechnica.com/arstechnica/index",
        "desc": "硬核科技与科学深度长文（完整全文 + 配图）",
    },
    {
        "group": "The Verge",
        "title": "The Verge",
        "tag": "The Verge",
        "url": "https://www.theverge.com/rss/index.xml",
        "desc": "科技、AI 与消费电子深度报道（完整全文 + 配图）",
    },
    {
        "group": "TechCrunch",
        "title": "TechCrunch",
        "tag": "TechCrunch",
        "url": "https://techcrunch.com/feed/",
        "desc": "硅谷创投与科技资讯（完整全文 + 配图）",
    },
    {
        "group": "MIT Tech",
        "title": "MIT Technology Review",
        "tag": "MIT Tech",
        "url": "https://www.technologyreview.com/feed/",
        "desc": "麻省理工科技评论（前沿 AI 与科技趋势）",
    },
    {
        "group": "Aeon",
        "title": "Aeon Essays",
        "tag": "Aeon",
        "url": "https://aeon.co/feed.rss",
        "desc": "思想、哲学、心理与科学英文随笔（高级阅读）",
    },
]

_PRESET_BY_URL = {p["url"]: p for p in CURATED_ARTICLE_PRESETS}
_SUBS_LOCK = threading.Lock()
_CACHE_LOCK = threading.Lock()


def _local_tag(tag: str) -> str:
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
        raise ValueError("请输入有效的 RSS / Atom 链接（例如 https://...）")
    return url


def _make_feed_id(url: str) -> str:
    return "af-" + hashlib.sha1(url.strip().encode("utf-8")).hexdigest()[:10]


def _make_article_id(feed_id: str, guid_or_link: str) -> str:
    return "art-" + hashlib.sha1(f"{feed_id}|{guid_or_link.strip()}".encode("utf-8")).hexdigest()[:12]


def _make_short_tag(title: str, max_len: int = 14) -> str:
    t = re.sub(r"\s+", " ", (title or "").strip())
    t = re.sub(r"^(?:The)\s+", "", t, flags=re.IGNORECASE).strip() or t
    if len(t) <= max_len:
        return t
    return t[: max_len - 1].rstrip() + "…"


def infer_article_group(url: str = "", title: str = "") -> str:
    u = (url or "").strip()
    if u in _PRESET_BY_URL:
        return _PRESET_BY_URL[u]["group"]
    hay = f"{u} {title}".lower()
    rules = [
        ("bbci.co.uk", "BBC"),
        ("bbc.co", "BBC"),
        ("cbc.ca", "CBC"),
        ("abc.net.au", "ABC AU"),
        ("theguardian", "Guardian"),
        ("arstechnica", "Ars"),
        ("technologyreview", "MIT Tech"),
        ("techcrunch", "TechCrunch"),
        ("aeon.co", "Aeon"),
        ("npr.org", "NPR"),
        ("nytimes", "NYT"),
        ("voanews", "VOA"),
        ("reuters", "Reuters"),
        ("economist", "Economist"),
        ("substack", "Substack"),
        ("theverge", "The Verge"),
        ("wired.com", "WIRED"),
        ("bloomberg", "Bloomberg"),
        ("wsj.com", "WSJ"),
        ("nature.com", "Nature"),
        ("sciencedaily", "Science"),
        ("paulgraham", "Essays"),
    ]
    for needle, grp in rules:
        if needle in hay:
            return grp
    host = (urlparse(u).netloc or "").lower().removeprefix("www.").removeprefix("feeds.")
    base = host.split(".")[0] if host else ""
    return _make_short_tag(title or base or "RSS", max_len=12)


def _parse_pub_date(raw: str) -> str:
    raw = (raw or "").strip()
    if not raw:
        return ""
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt is not None:
            return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        pass
    m = re.match(r"(\d{4}-\d{2}-\d{2})", raw)
    if m:
        return m.group(1)
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt.strftime("%Y-%m-%d")
    except Exception:
        return ""


def _strip_html_plain(raw: str) -> str:
    if not raw:
        return ""
    txt = re.sub(r"<[^>]+>", " ", raw)
    txt = html_lib.unescape(txt)
    return re.sub(r"\s+", " ", txt).strip()


def _http_get_with_retry(url: str, headers: dict, retries: int = 3, timeout: int = 22) -> requests.Response:
    last_exc: Exception | None = None
    for attempt in range(max(1, retries)):
        try:
            return requests.get(url, headers=headers, timeout=timeout, allow_redirects=True)
        except requests.RequestException as exc:
            last_exc = exc
            if attempt + 1 < retries:
                time.sleep(0.9 * (attempt + 1))
    assert last_exc is not None
    raise last_exc


def parse_article_feed_xml(
    xml_bytes: bytes,
    feed_url: str,
    feed_id: str,
    custom_title: str = "",
    custom_tag: str = "",
    custom_group: str = "",
) -> tuple[dict, list[dict]]:
    """Parse text RSS 2.0 or Atom XML bytes into (feed_meta, article_items)."""
    cleaned = xml_bytes.lstrip(b"\xef\xbb\xbf \t\r\n")
    try:
        root = ET.fromstring(cleaned)
    except ET.ParseError as exc:
        raise ValueError(f"无法解析该 RSS/Atom XML：{exc}") from exc

    root_tag = _local_tag(root.tag)
    feed_title = ""
    feed_desc = ""
    feed_link = ""
    items: list[dict] = []

    if root_tag == "rss" or root.find("channel") is not None:
        channel = root.find("channel")
        if channel is None:
            raise ValueError("无效的 RSS Feed：缺少 <channel> 节点")
        for child in channel:
            lt = _local_tag(child.tag)
            if lt == "title" and not feed_title:
                feed_title = _strip_html_plain(child.text or "")
            elif lt == "description" and not feed_desc:
                feed_desc = _strip_html_plain(child.text or "")[:240]
            elif lt == "link" and not feed_link and child.text:
                feed_link = child.text.strip()

        final_title = custom_title.strip() or feed_title or urlparse(feed_url).netloc
        final_tag = custom_tag.strip() or _make_short_tag(final_title)
        final_group = custom_group.strip() or infer_article_group(feed_url, final_title)

        for item in channel.findall("item"):
            if len(items) >= MAX_ITEMS_PER_FEED:
                break
            ep_title = ""
            ep_link = ""
            ep_guid = ""
            ep_date = ""
            ep_desc = ""
            ep_encoded = ""

            for child in item:
                lt = _local_tag(child.tag)
                if lt == "title" and not ep_title:
                    ep_title = _strip_html_plain(child.text or "")
                elif lt == "link" and not ep_link and child.text:
                    ep_link = child.text.strip()
                elif lt == "guid" and child.text:
                    ep_guid = child.text.strip()
                elif lt in ("pubdate", "date", "published", "updated") and not ep_date:
                    ep_date = _parse_pub_date(child.text or "")
                elif lt == "description" and not ep_desc and child.text:
                    ep_desc = child.text.strip()
                elif lt == "encoded" and child.text:
                    ep_encoded = child.text.strip()

            if not ep_title and not ep_link:
                continue
            art_id = _make_article_id(feed_id, ep_guid or ep_link or ep_title)
            summary = _strip_html_plain(ep_desc)[:360]
            content_html = ep_encoded if len(_strip_html_plain(ep_encoded)) > len(summary) else ep_desc
            items.append(
                {
                    "id": art_id,
                    "source": "article",
                    "media_type": "article",
                    "feed_id": feed_id,
                    "group": final_group,
                    "title": ep_title or ep_link,
                    "program": final_title,
                    "program_tag": final_tag,
                    "program_slug": feed_id,
                    "date": ep_date,
                    "duration": 0,
                    "article_url": ep_link or feed_link,
                    "story_url": ep_link or feed_link,
                    "summary": summary,
                    "content_html": content_html[:40000],
                    "has_full_rss": len(_strip_html_plain(content_html).split()) >= 140,
                }
            )

    elif root_tag == "feed":
        for child in root:
            lt = _local_tag(child.tag)
            if lt == "title" and not feed_title:
                feed_title = _strip_html_plain(child.text or "")
            elif lt == "subtitle" and not feed_desc:
                feed_desc = _strip_html_plain(child.text or "")[:240]
            elif lt == "link" and child.attrib.get("rel", "alternate") == "alternate" and not feed_link:
                feed_link = (child.attrib.get("href") or "").strip()

        final_title = custom_title.strip() or feed_title or urlparse(feed_url).netloc
        final_tag = custom_tag.strip() or _make_short_tag(final_title)
        final_group = custom_group.strip() or infer_article_group(feed_url, final_title)

        for entry in root:
            if _local_tag(entry.tag) != "entry":
                continue
            if len(items) >= MAX_ITEMS_PER_FEED:
                break
            ep_title = ""
            ep_link = ""
            ep_guid = ""
            ep_date = ""
            ep_desc = ""
            ep_content = ""

            for child in entry:
                lt = _local_tag(child.tag)
                if lt == "title" and not ep_title:
                    ep_title = _strip_html_plain(child.text or "")
                elif lt == "id" and child.text:
                    ep_guid = child.text.strip()
                elif lt in ("published", "updated") and not ep_date:
                    ep_date = _parse_pub_date(child.text or "")
                elif lt == "link":
                    rel = (child.attrib.get("rel") or "alternate").lower()
                    href = (child.attrib.get("href") or "").strip()
                    if rel == "alternate" and href and not ep_link:
                        ep_link = href
                elif lt == "summary" and not ep_desc and child.text:
                    ep_desc = child.text.strip()
                elif lt == "content" and child.text:
                    ep_content = child.text.strip()

            if not ep_title and not ep_link:
                continue
            art_id = _make_article_id(feed_id, ep_guid or ep_link or ep_title)
            summary = _strip_html_plain(ep_desc)[:360]
            content_html = ep_content if len(_strip_html_plain(ep_content)) > len(summary) else ep_desc
            items.append(
                {
                    "id": art_id,
                    "source": "article",
                    "media_type": "article",
                    "feed_id": feed_id,
                    "group": final_group,
                    "title": ep_title or ep_link,
                    "program": final_title,
                    "program_tag": final_tag,
                    "program_slug": feed_id,
                    "date": ep_date,
                    "duration": 0,
                    "article_url": ep_link or feed_link,
                    "story_url": ep_link or feed_link,
                    "summary": summary,
                    "content_html": content_html[:40000],
                    "has_full_rss": len(_strip_html_plain(content_html).split()) >= 140,
                }
            )
    else:
        raise ValueError(f"不支持的 Feed 格式（根节点 <{root_tag}>，需要 RSS 或 Atom）")

    if not items:
        raise ValueError("该 RSS 源中未找到任何文章条目")

    feed_meta = {
        "id": feed_id,
        "url": feed_url,
        "group": final_group,
        "title": final_title,
        "tag": final_tag,
        "description": feed_desc,
        "link": feed_link,
        "item_count": len(items),
    }
    return feed_meta, items


# ---------------------------------------------------------------------------
# Subscription & Catalog Cache Persistence
# ---------------------------------------------------------------------------

def _subs_path(data_dir: Path) -> Path:
    return data_dir / "_articles.json"


def _cache_path(data_dir: Path) -> Path:
    return data_dir / "_article_cache.json"


def list_article_feeds(data_dir: Path) -> list[dict]:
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
                item["group"] = infer_article_group(item.get("url", ""), item.get("title", ""))
            out.append(item)
        return out
    except Exception:
        return []


def _save_article_feeds(data_dir: Path, feeds: list[dict]) -> None:
    p = _subs_path(data_dir)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps({"feeds": feeds}, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _read_article_cache(data_dir: Path) -> dict:
    p = _cache_path(data_dir)
    if not p.exists():
        return {}
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _write_article_cache(data_dir: Path, cache: dict) -> None:
    p = _cache_path(data_dir)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _is_comments_feed_url(url: str, title: str = "") -> bool:
    u = (url or "").lower()
    t = (title or "").lower()
    return ("/comments/feed" in u) or ("comments" in t and "feed" in t) or ("comment" in u and "feed" in u)


def _extract_feed_candidates_from_html(html_text: str, page_url: str) -> list[str]:
    """Extract candidate RSS / Atom feed URLs declared in a blog or website HTML page."""
    soup = BeautifulSoup(html_text or "", "html.parser")
    primary: list[str] = []
    secondary: list[str] = []
    comments: list[str] = []

    # 1. Standard <link rel="alternate" type="application/rss+xml|atom+xml">
    for link in soup.find_all("link", href=True):
        href = (link.get("href") or "").strip()
        if not href:
            continue
        ltype = (link.get("type") or "").lower()
        rel = " ".join(link.get("rel") or []).lower()
        title = (link.get("title") or "").strip()
        full = urljoin(page_url, href)
        if not full.startswith(("http://", "https://")):
            continue
        if any(k in ltype for k in ("rss+xml", "atom+xml")):
            (comments if _is_comments_feed_url(full, title) else primary).append(full)
        elif "alternate" in rel and ("xml" in ltype or any(k in href.lower() for k in ("rss", "atom", "feed"))):
            (comments if _is_comments_feed_url(full, title) else secondary).append(full)

    # 2. Visible <a href="..."> links pointing to RSS / Atom feeds
    for a in soup.find_all("a", href=True):
        href = (a.get("href") or "").strip()
        if not href or href.startswith(("#", "javascript:", "mailto:")):
            continue
        hl = href.lower()
        text_l = (a.get_text(" ", strip=True) or "").lower()
        is_feed_href = (
            hl.endswith((".xml", "/rss", "/rss/", "/feed", "/feed/", "/atom", "/atom/"))
            or any(k in hl for k in ("/rss.xml", "/feed.xml", "/atom.xml", "/index.xml", "format=rss", "feedburner.com"))
            or (text_l in ("rss", "atom", "rss feed", "subscribe via rss") and any(k in hl for k in ("rss", "feed", "atom", "xml")))
        )
        if not is_feed_href:
            continue
        full = urljoin(page_url, href)
        if not full.startswith(("http://", "https://")):
            continue
        (comments if _is_comments_feed_url(full, text_l) else secondary).append(full)

    # 3. Common fallback paths under current blog path and site root
    parsed = urlparse(page_url)
    root_base = f"{parsed.scheme}://{parsed.netloc}/"
    path_dir = parsed.path or "/"
    if not path_dir.endswith("/"):
        path_dir = path_dir.rsplit("/", 1)[0] + "/"
    dir_base = f"{parsed.scheme}://{parsed.netloc}{path_dir}"

    common_suffixes = ("rss.xml", "feed.xml", "atom.xml", "feed/", "rss/", "index.xml")
    probes: list[str] = []
    if dir_base != root_base:
        for suf in common_suffixes:
            probes.append(urljoin(dir_base, suf))
    for suf in common_suffixes:
        probes.append(urljoin(root_base, suf))

    seen: set[str] = set()
    ordered: list[str] = []
    for cand in primary + secondary + probes + comments:
        c = cand.strip()
        if c and c not in seen and c != page_url:
            seen.add(c)
            ordered.append(c)
    return ordered


def _discover_and_parse_article_feed(
    norm_url: str,
    custom_title: str = "",
    custom_tag: str = "",
    custom_group: str = "",
) -> tuple[str, str, dict, list[dict]]:
    """Fetch `norm_url`; if it's a blog/website HTML page, auto-discover its RSS/Atom feed."""
    resp = _http_get_with_retry(norm_url, headers=RSS_HEADERS, timeout=22)
    if resp.status_code != 200:
        raise RuntimeError(f"拉取链接失败（HTTP {resp.status_code}）")

    final_url = (resp.url or norm_url).strip()
    feed_id = _make_feed_id(norm_url)

    # Fast path: URL is already a valid RSS / Atom XML feed
    first_err: Exception | None = None
    try:
        feed_meta, items = parse_article_feed_xml(
            resp.content,
            norm_url,
            feed_id,
            custom_title=custom_title,
            custom_tag=custom_tag,
            custom_group=custom_group,
        )
        return norm_url, feed_id, feed_meta, items
    except Exception as exc:
        first_err = exc

    # Fallback: treat page as HTML and auto-discover embedded/common RSS/Atom feeds
    ct = (resp.headers.get("Content-Type") or "").lower()
    head_snip = (resp.text or "")[:1200].lower()
    looks_html = ("html" in ct) or ("<html" in head_snip) or ("<!doctype html" in head_snip) or ("<head" in head_snip)
    if not looks_html:
        raise first_err

    candidates = _extract_feed_candidates_from_html(resp.text, final_url)
    for cand_url in candidates[:10]:
        try:
            r = _http_get_with_retry(cand_url, headers=RSS_HEADERS, retries=1, timeout=12)
            if r.status_code != 200 or not r.content:
                continue
            cand_final = (r.url or cand_url).strip()
            cand_fid = _make_feed_id(cand_final)
            feed_meta, items = parse_article_feed_xml(
                r.content,
                cand_final,
                cand_fid,
                custom_title=custom_title,
                custom_tag=custom_tag,
                custom_group=custom_group,
            )
            return cand_final, cand_fid, feed_meta, items
        except Exception:
            continue

    raise ValueError("该网页不是有效的 RSS 源，也未能自动发现 RSS / Atom 订阅链接（请确认网站是否提供 RSS）")


def add_article_feed(
    url: str,
    data_dir: Path,
    custom_title: str = "",
    custom_tag: str = "",
    custom_group: str = "",
) -> tuple[dict, list[dict]]:
    raw_norm_url = _normalize_feed_url(url)
    norm_url, feed_id, feed_meta, items = _discover_and_parse_article_feed(
        raw_norm_url,
        custom_title=custom_title,
        custom_tag=custom_tag,
        custom_group=custom_group,
    )
    feed_meta["added_at"] = time.time()

    with _SUBS_LOCK:
        feeds = list_article_feeds(data_dir)
        feeds = [f for f in feeds if f.get("id") != feed_id and f.get("url") != norm_url]
        feeds.insert(0, feed_meta)
        _save_article_feeds(data_dir, feeds)

    with _CACHE_LOCK:
        cache = _read_article_cache(data_dir)
        cache[feed_id] = {"fetched_at": time.time(), "items": items, "error": ""}
        _write_article_cache(data_dir, cache)

    return feed_meta, items


def remove_article_feed(feed_id: str, data_dir: Path) -> bool:
    with _SUBS_LOCK:
        feeds = list_article_feeds(data_dir)
        new_feeds = [f for f in feeds if f.get("id") != feed_id]
        if len(new_feeds) == len(feeds):
            return False
        _save_article_feeds(data_dir, new_feeds)

    with _CACHE_LOCK:
        cache = _read_article_cache(data_dir)
        if feed_id in cache:
            del cache[feed_id]
            _write_article_cache(data_dir, cache)
    return True


def fetch_article_catalog(data_dir: Path, force_refresh: bool = False) -> dict:
    feeds = list_article_feeds(data_dir)
    if not feeds:
        return {"fetched_at": time.time(), "feeds": [], "items": [], "errors": []}

    cache = _read_article_cache(data_dir)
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
            grp = feed.get("group") or infer_article_group(furl, feed.get("title") or "")
            for it in entry["items"]:
                if not it.get("group"):
                    it["group"] = grp
            all_items.extend(entry["items"])
            continue

        try:
            resp = _http_get_with_retry(furl, headers=RSS_HEADERS, timeout=22)
            if resp.status_code != 200:
                raise RuntimeError(f"HTTP {resp.status_code}")
            _, items = parse_article_feed_xml(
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
            if entry and isinstance(entry.get("items"), list):
                all_items.extend(entry["items"])

    if cache_dirty:
        with _CACHE_LOCK:
            _write_article_cache(data_dir, cache)

    all_items.sort(key=lambda it: it.get("date") or "", reverse=True)
    return {
        "fetched_at": time.time(),
        "feeds": feeds,
        "items": all_items,
        "errors": errors,
    }


def lookup_cached_article_item(data_dir: Path, art_id: str) -> dict | None:
    cache = _read_article_cache(data_dir)
    for entry in cache.values():
        if not isinstance(entry, dict):
            continue
        for it in entry.get("items") or []:
            if it.get("id") == art_id:
                return it
    return None


# ---------------------------------------------------------------------------
# Full-Article HTML Paragraph Extraction
# ---------------------------------------------------------------------------

_BOILERPLATE_RE = re.compile(
    r"^(?:advertisement|subscribe|sign up|follow us|share this|read more|"
    r"copyright\s*©|all rights reserved|image caption|image source|"
    r"getty images|related topics|more on this story|cookie|privacy policy|"
    r"this article originally appeared|continue reading)",
    re.IGNORECASE,
)


def _extract_paragraphs_from_html_fragment(raw_html: str) -> list[str]:
    if not raw_html or not raw_html.strip():
        return []
    soup = BeautifulSoup(raw_html, "html.parser")
    for bad in soup.find_all(["script", "style", "noscript", "iframe", "figure", "figcaption", "svg", "nav", "footer", "aside", "form", "button"]):
        bad.decompose()

    paras: list[str] = []
    for p in soup.find_all(["p", "li"]):
        txt = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
        if len(txt) < 22 or _BOILERPLATE_RE.match(txt):
            continue
        if paras and paras[-1] == txt:
            continue
        paras.append(txt)

    if not paras:
        plain = _strip_html_plain(raw_html)
        if len(plain) >= 20:
            paras = [plain]
    return paras


def _extract_paragraphs_from_webpage(html_text: str) -> list[str]:
    soup = BeautifulSoup(html_text, "html.parser")
    for bad in soup.find_all(["script", "style", "noscript", "iframe", "svg", "nav", "header", "footer", "aside", "form", "button", "figure", "figcaption"]):
        bad.decompose()
    for bad in soup.select(
        "[role='navigation'], [role='complementary'], [role='banner'], [role='contentinfo'], "
        ".related, .newsletter, .advertisement, .ad, .share, .comments, .promo, .byline, .caption"
    ):
        bad.decompose()

    # Site-friendly priority containers -> generic <article> -> <main> -> densest container
    selectors = [
        "[data-component='text-block']",
        ".article-body-commercial-selector",
        "[itemprop='articleBody']",
        "article",
        "main",
    ]
    best_paras: list[str] = []

    # BBC News uses multiple `[data-component='text-block']` blocks
    bbc_blocks = soup.select("[data-component='text-block'] p")
    if len(bbc_blocks) >= 3:
        cand = []
        for p in bbc_blocks:
            txt = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
            if len(txt) >= 22 and not _BOILERPLATE_RE.match(txt):
                cand.append(txt)
        if len(" ".join(cand).split()) >= 70:
            return cand

    for sel in selectors[1:]:
        container = soup.select_one(sel)
        if container is None:
            continue
        cand = []
        for p in container.find_all("p"):
            txt = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
            if len(txt) < 25 or _BOILERPLATE_RE.match(txt):
                continue
            if cand and cand[-1] == txt:
                continue
            cand.append(txt)
        if len(" ".join(cand).split()) > len(" ".join(best_paras).split()):
            best_paras = cand

    if len(" ".join(best_paras).split()) >= 70:
        return best_paras

    # Fallback: all clean <p> tags in body
    body = soup.body or soup
    fallback = []
    for p in body.find_all("p"):
        txt = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
        if len(txt) < 35 or _BOILERPLATE_RE.match(txt):
            continue
        if fallback and fallback[-1] == txt:
            continue
        fallback.append(txt)
    return fallback if len(" ".join(fallback).split()) > len(" ".join(best_paras).split()) else best_paras


def extract_article_turns(
    article: dict,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> list[dict]:
    """Extract clean English paragraphs from RSS full text or article webpage."""
    title = (article.get("title") or "").strip()
    content_html = (article.get("content_html") or "").strip()
    summary = (article.get("summary") or "").strip()
    article_url = (article.get("article_url") or article.get("story_url") or "").strip()

    rss_paras = _extract_paragraphs_from_html_fragment(content_html)
    rss_words = len(" ".join(rss_paras).split())
    paras = rss_paras

    if rss_words < 300 and article_url:
        try:
            if progress_cb:
                progress_cb("正在抓取文章正文...", 0.06)
            resp = _http_get_with_retry(article_url, headers=WEB_HEADERS, retries=2, timeout=18)
            if resp.status_code == 200 and resp.text:
                web_paras = _extract_paragraphs_from_webpage(resp.text)
                if len(" ".join(web_paras).split()) > max(rss_words, 50):
                    paras = web_paras
        except Exception:
            pass

    if not paras and summary:
        paras = [summary]

    # Prepend headline so listener hears the title clearly at the start
    if title:
        clean_title = title if title[-1] in ".!?" else title + "."
        if not paras or not paras[0].lower().startswith(title[:28].lower()):
            paras = [clean_title] + paras

    # Trim to MAX_ARTICLE_CHARS on paragraph boundaries
    trimmed: list[str] = []
    acc_chars = 0
    for p in paras:
        clean = re.sub(r"\s+", " ", p).strip()
        if not clean:
            continue
        if trimmed and acc_chars + len(clean) > MAX_ARTICLE_CHARS:
            break
        trimmed.append(clean)
        acc_chars += len(clean)

    if not trimmed:
        raise ValueError("未能从该 RSS 文章提取到有效英文正文")

    return [
        {"speaker": "", "text": p, "spoken_text": p, "is_cue": False}
        for p in trimmed
    ]


# ---------------------------------------------------------------------------
# Neural TTS Synthesis via `edge-tts`
# ---------------------------------------------------------------------------

def _find_ffmpeg() -> str:
    sys_ff = shutil.which("ffmpeg")
    if sys_ff:
        return sys_ff
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("未找到 ffmpeg，无法拼接合成音频") from exc


def _batch_turns_for_tts(turns: list[dict], max_chars: int = 1200) -> list[str]:
    batches: list[str] = []
    cur: list[str] = []
    cur_len = 0
    for t in turns:
        txt = (t.get("spoken_text") or t.get("text") or "").strip()
        if not txt:
            continue
        if cur and cur_len + len(txt) > max_chars:
            batches.append("\n\n".join(cur))
            cur = [txt]
            cur_len = len(txt)
        else:
            cur.append(txt)
            cur_len += len(txt)
    if cur:
        batches.append("\n\n".join(cur))
    return batches


async def _synthesize_batches_async(
    batches: list[str],
    voice: str,
    part_paths: list[Path],
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> None:
    import edge_tts

    total = max(1, len(batches))
    sem = asyncio.Semaphore(3)
    done_count = 0

    async def synth_one(idx: int, text: str, out_path: Path) -> None:
        nonlocal done_count
        async with sem:
            last_exc: Exception | None = None
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(text, voice=voice)
                    await comm.save(str(out_path))
                    if out_path.exists() and out_path.stat().st_size > 1000:
                        last_exc = None
                        break
                    raise RuntimeError("合成返回空音频")
                except Exception as exc:
                    last_exc = exc
                    if attempt < 2:
                        await asyncio.sleep(1.0 * (attempt + 1))
            if last_exc is not None:
                raise RuntimeError(f"神经语音合成失败：{last_exc}") from last_exc
            done_count += 1
            if progress_cb:
                frac = 0.12 + 0.32 * (done_count / total)
                pct = int(round((done_count / total) * 100))
                progress_cb(f"正在神经语音朗读合成 ({pct}% · {done_count}/{total})...", frac)

    await asyncio.gather(*(synth_one(i, txt, p) for i, (txt, p) in enumerate(zip(batches, part_paths))))


def synthesize_article_audio(
    turns: list[dict],
    out_mp3: Path,
    voice: str = DEFAULT_TTS_VOICE,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> None:
    valid_ids = {v["id"] for v in ARTICLE_TTS_VOICES}
    if voice not in valid_ids:
        voice = DEFAULT_TTS_VOICE

    batches = _batch_turns_for_tts(turns)
    if not batches:
        raise ValueError("文章正文为空，无法合成音频")

    if progress_cb:
        progress_cb(f"正在调用神经语音合成 ({voice})...", 0.12)

    with tempfile.TemporaryDirectory() as td:
        tmp_dir = Path(td)
        parts = [tmp_dir / f"part_{i:03d}.mp3" for i in range(len(batches))]

        loop = asyncio.new_event_loop()
        try:
            loop.run_until_complete(
                _synthesize_batches_async(batches, voice, parts, progress_cb=progress_cb)
            )
        finally:
            loop.close()

        tmp_out = out_mp3.with_name(f".{out_mp3.stem}_tmp.mp3")
        if len(parts) == 1:
            shutil.copy2(parts[0], tmp_out)
        else:
            ffmpeg_bin = _find_ffmpeg()
            list_file = tmp_dir / "concat.txt"
            list_file.write_text(
                "\n".join(f"file '{p.as_posix()}'" for p in parts),
                encoding="utf-8",
            )
            proc = subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    str(list_file),
                    "-c",
                    "copy",
                    "-f",
                    "mp3",
                    str(tmp_out),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                check=False,
            )
            if proc.returncode != 0 or not tmp_out.exists() or tmp_out.stat().st_size < 2000:
                subprocess.run(
                    [
                        ffmpeg_bin,
                        "-y",
                        "-f",
                        "concat",
                        "-safe",
                        "0",
                        "-i",
                        str(list_file),
                        "-c:a",
                        "libmp3lame",
                        "-q:a",
                        "4",
                        "-f",
                        "mp3",
                        str(tmp_out),
                    ],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.PIPE,
                    check=True,
                )
        tmp_out.replace(out_mp3)


# ---------------------------------------------------------------------------
# Rich Editorial Reader Extraction (Original Publication Style + Safe HTML)
# ---------------------------------------------------------------------------

PUBLISHER_STYLES = {
    "BBC": {"accent": "#bb1919", "font": "sans", "label": "BBC News"},
    "CBC": {"accent": "#e60505", "font": "sans", "label": "CBC News"},
    "ABC AU": {"accent": "#005eb8", "font": "sans", "label": "ABC News"},
    "The Verge": {"accent": "#e1127a", "font": "sans", "label": "The Verge"},
    "Guardian": {"accent": "#052962", "font": "serif", "label": "The Guardian"},
    "NYT": {"accent": "#121212", "font": "serif", "label": "The New York Times"},
    "Aeon": {"accent": "#a83226", "font": "serif", "label": "Aeon"},
    "Ars": {"accent": "#ff4e00", "font": "sans", "label": "Ars Technica"},
    "MIT Tech": {"accent": "#006699", "font": "sans", "label": "MIT Technology Review"},
    "TechCrunch": {"accent": "#0a9e01", "font": "sans", "label": "TechCrunch"},
    "NPR": {"accent": "#d62021", "font": "sans", "label": "NPR"},
}

_ALLOWED_TAGS = {
    "h2", "h3", "h4", "p", "blockquote", "ul", "ol", "li",
    "figure", "figcaption", "img", "strong", "b", "em", "i",
    "a", "code", "pre", "hr", "br",
}


def _pick_img_src(img_tag, base_url: str) -> str:
    for attr in ("src", "data-src", "data-lazy-src", "data-original"):
        val = (img_tag.get(attr) or "").strip()
        if val and not val.startswith("data:"):
            return urljoin(base_url, val)
    srcset = (img_tag.get("srcset") or img_tag.get("data-srcset") or "").strip()
    if srcset:
        first = srcset.split(",")[0].strip().split()[0]
        if first and not first.startswith("data:"):
            return urljoin(base_url, first)
    return ""


def _sanitize_node_to_html(container, base_url: str) -> tuple[str, list[str], str]:
    """Convert an article DOM container into safe, clean editorial HTML + plain paragraphs."""
    # Deep-copy via re-parse so we never mutate caller's soup
    frag = BeautifulSoup(str(container), "html.parser")

    for bad in frag.find_all([
        "script", "style", "noscript", "iframe", "svg", "nav", "header", "footer",
        "aside", "form", "button", "input", "select", "textarea", "canvas", "video", "audio",
    ]):
        bad.decompose()
    for bad in frag.select(
        "[role='navigation'], [role='complementary'], [role='banner'], [role='contentinfo'], "
        ".related, .newsletter, .advertisement, .ad, .share, .comments, .promo, .byline, "
        ".social, .subscribe, .sign-up, .most-popular, [data-component='links-block'], "
        "[data-component='tag-list'], [data-component='ad-slot']"
    ):
        bad.decompose()

    blocks_html: list[str] = []
    plain_paras: list[str] = []
    first_img_url = ""

    def clean_inline(el) -> str:
        parts: list[str] = []
        for child in el.children:
            if isinstance(child, str):
                parts.append(html_lib.escape(child))
                continue
            name = (child.name or "").lower()
            if name == "br":
                parts.append("<br/>")
            elif name in ("strong", "b"):
                inner = clean_inline(child).strip()
                if inner:
                    parts.append(f"<strong>{inner}</strong>")
            elif name in ("em", "i"):
                inner = clean_inline(child).strip()
                if inner:
                    parts.append(f"<em>{inner}</em>")
            elif name == "code":
                inner = html_lib.escape(child.get_text())
                if inner:
                    parts.append(f"<code>{inner}</code>")
            elif name == "a":
                href = (child.get("href") or "").strip()
                inner = clean_inline(child).strip()
                if not inner:
                    continue
                if href and not href.lower().startswith(("javascript:", "data:")):
                    abs_href = html_lib.escape(urljoin(base_url, href), quote=True)
                    parts.append(f'<a href="{abs_href}" target="_blank" rel="noopener noreferrer">{inner}</a>')
                else:
                    parts.append(inner)
            elif name == "img":
                src = _pick_img_src(child, base_url)
                if src:
                    alt = html_lib.escape((child.get("alt") or "").strip(), quote=True)
                    parts.append(f'<img src="{html_lib.escape(src, quote=True)}" alt="{alt}" loading="lazy" referrerpolicy="no-referrer"/>')
            else:
                parts.append(clean_inline(child))
        return "".join(parts)

    seen_texts: set[str] = set()
    for el in frag.find_all(["h2", "h3", "h4", "p", "blockquote", "ul", "ol", "figure", "pre", "hr"]):
        # Skip nested elements already handled by an ancestor block (e.g. <p> inside <blockquote> or <figure>)
        if el.find_parent(["blockquote", "ul", "ol", "figure", "pre"]):
            continue
        name = (el.name or "").lower()

        if name == "hr":
            blocks_html.append("<hr/>")
            continue

        if name == "figure":
            img = el.find("img")
            src = _pick_img_src(img, base_url) if img else ""
            if not src:
                continue
            if not first_img_url:
                first_img_url = src
            alt = html_lib.escape((img.get("alt") or "").strip(), quote=True)
            cap_el = el.find("figcaption")
            cap_txt = re.sub(r"\s+", " ", cap_el.get_text(" ", strip=True)).strip() if cap_el else ""
            cap_html = f"<figcaption>{html_lib.escape(cap_txt)}</figcaption>" if cap_txt else ""
            blocks_html.append(
                f'<figure class="reader-figure"><img src="{html_lib.escape(src, quote=True)}" alt="{alt}" loading="lazy" referrerpolicy="no-referrer"/>{cap_html}</figure>'
            )
            continue

        if name == "pre":
            code_txt = el.get_text().strip()
            if code_txt:
                blocks_html.append(f"<pre><code>{html_lib.escape(code_txt)}</code></pre>")
            continue

        if name in ("ul", "ol"):
            li_htmls = []
            for li in el.find_all("li", recursive=False):
                plain = re.sub(r"\s+", " ", li.get_text(" ", strip=True)).strip()
                if len(plain) < 4 or _BOILERPLATE_RE.match(plain):
                    continue
                li_htmls.append(f"<li>{clean_inline(li).strip()}</li>")
                if len(plain) >= 18:
                    plain_paras.append(plain)
            if li_htmls:
                blocks_html.append(f"<{name}>{''.join(li_htmls)}</{name}>")
            continue

        if name == "blockquote":
            plain = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
            if len(plain) < 12 or _BOILERPLATE_RE.match(plain) or plain in seen_texts:
                continue
            seen_texts.add(plain)
            blocks_html.append(f"<blockquote>{clean_inline(el).strip()}</blockquote>")
            plain_paras.append(plain)
            continue

        if name in ("h2", "h3", "h4"):
            plain = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
            if len(plain) < 3 or len(plain) > 180 or _BOILERPLATE_RE.match(plain) or plain in seen_texts:
                continue
            seen_texts.add(plain)
            blocks_html.append(f"<{name}>{html_lib.escape(plain)}</{name}>")
            plain_paras.append(plain if plain[-1] in ".!?:;" else plain + ".")
            continue

        # <p>
        # Check standalone image wrapped in <p>
        img_only = el.find("img")
        plain = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
        if img_only and not plain:
            src = _pick_img_src(img_only, base_url)
            if src:
                if not first_img_url:
                    first_img_url = src
                alt = html_lib.escape((img_only.get("alt") or "").strip(), quote=True)
                blocks_html.append(
                    f'<figure class="reader-figure"><img src="{html_lib.escape(src, quote=True)}" alt="{alt}" loading="lazy" referrerpolicy="no-referrer"/></figure>'
                )
            continue
        if len(plain) < 18 or _BOILERPLATE_RE.match(plain) or plain in seen_texts:
            continue
        seen_texts.add(plain)
        inner_html = clean_inline(el).strip()
        if inner_html:
            blocks_html.append(f"<p>{inner_html}</p>")
            plain_paras.append(plain)

    return "\n".join(blocks_html), plain_paras, first_img_url


def _extract_webpage_reader_bundle(html_text: str, page_url: str) -> dict:
    soup = BeautifulSoup(html_text, "html.parser")

    # Metadata: hero image, author, site name
    hero_image = ""
    for prop in ("og:image", "twitter:image"):
        m = soup.find("meta", attrs={"property": prop}) or soup.find("meta", attrs={"name": prop})
        if m and m.get("content"):
            hero_image = urljoin(page_url, m["content"].strip())
            break

    author = ""
    for attr_name in ("author", "byl", "article:author"):
        m = soup.find("meta", attrs={"name": attr_name}) or soup.find("meta", attrs={"property": attr_name})
        if m and m.get("content"):
            cand = m["content"].strip()
            if cand and not cand.startswith("http") and len(cand) < 80:
                author = cand
                break

    # BBC News uses discrete `[data-component='text-block']` / `[data-component='image-block']` / `[data-component='subheadline-block']`
    bbc_article = soup.find("article")
    if bbc_article and len(bbc_article.select("[data-component='text-block']")) >= 3:
        wrapper = BeautifulSoup("<div></div>", "html.parser").div
        for blk in bbc_article.select("[data-component='text-block'], [data-component='subheadline-block'], [data-component='image-block']"):
            wrapper.append(BeautifulSoup(str(blk), "html.parser"))
        body_html, paras, first_img = _sanitize_node_to_html(wrapper, page_url)
        if len(" ".join(paras).split()) >= 60:
            return {
                "body_html": body_html,
                "paragraphs": paras,
                "hero_image": "" if (hero_image and hero_image == first_img) else hero_image,
                "author": author,
            }

    best_html = ""
    best_paras: list[str] = []
    best_first_img = ""

    for sel in (".article-body-commercial-selector", "[itemprop='articleBody']", "article", "main"):
        node = soup.select_one(sel)
        if node is None:
            continue
        h, ps, fimg = _sanitize_node_to_html(node, page_url)
        if len(" ".join(ps).split()) > len(" ".join(best_paras).split()):
            best_html, best_paras, best_first_img = h, ps, fimg

    if len(" ".join(best_paras).split()) < 60:
        body = soup.body or soup
        h, ps, fimg = _sanitize_node_to_html(body, page_url)
        if len(" ".join(ps).split()) > len(" ".join(best_paras).split()):
            best_html, best_paras, best_first_img = h, ps, fimg

    return {
        "body_html": best_html,
        "paragraphs": best_paras,
        "hero_image": "" if (hero_image and hero_image == best_first_img) else hero_image,
        "author": author,
    }


def _reader_cache_path(data_dir: Path, art_id: str) -> Path:
    d = data_dir / "_article_pages"
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{art_id}.json"


# ---------------------------------------------------------------------------
# Article Highlights & Notes Persistence (`data/_article_pages/<art_id>_annotations.json`)
# ---------------------------------------------------------------------------

_ARTICLE_ANNOT_COLORS = ("yellow", "green", "blue", "pink", "purple")
_ARTICLE_ANNOT_LOCK = threading.Lock()


def _article_annotations_path(data_dir: Path, art_id: str) -> Path:
    d = data_dir / "_article_pages"
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{art_id}_annotations.json"


def _read_article_annotations_unlocked(data_dir: Path, art_id: str) -> list[dict]:
    p = _article_annotations_path(data_dir, art_id)
    if not p.exists():
        return []
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
        items = raw.get("items", []) if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
        return [it for it in items if isinstance(it, dict) and it.get("id")]
    except Exception:
        return []


def _write_article_annotations_unlocked(data_dir: Path, art_id: str, items: list[dict]) -> None:
    p = _article_annotations_path(data_dir, art_id)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps({"items": items}, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _sort_article_annotations(items: list[dict]) -> list[dict]:
    return sorted(
        items,
        key=lambda it: (
            int(it.get("block_idx") or 0),
            int(it.get("start_offset") or 0),
            float(it.get("created_at") or 0),
        ),
    )


def list_article_annotations(art_id: str, data_dir: Path) -> list[dict]:
    art_id = (art_id or "").strip()
    if not art_id:
        return []
    with _ARTICLE_ANNOT_LOCK:
        items = _read_article_annotations_unlocked(data_dir, art_id)
    return _sort_article_annotations(items)


def create_article_annotation(art_id: str, payload: dict, data_dir: Path) -> dict:
    art_id = (art_id or "").strip()
    if not art_id:
        raise ValueError("缺少文章 ID")
    text = re.sub(r"\s+", " ", str(payload.get("text") or "")).strip()
    if not text:
        raise ValueError("高亮文本不能为空")
    if len(text) > 2000:
        text = text[:2000].rstrip()

    color = str(payload.get("color") or "yellow").strip().lower()
    if color not in _ARTICLE_ANNOT_COLORS:
        color = "yellow"

    note = str(payload.get("note") or "").strip()[:8000]
    block_idx = max(0, int(payload.get("block_idx") or 0))
    end_block_idx = max(block_idx, int(payload.get("end_block_idx") if payload.get("end_block_idx") is not None else block_idx))
    start_offset = max(0, int(payload.get("start_offset") or 0))
    end_offset = max(0, int(payload.get("end_offset") or 0))

    now = time.time()
    ann_id = f"aann-{int(now * 1000)}-{hashlib.sha1(f'{art_id}|{now}|{text[:40]}'.encode('utf-8')).hexdigest()[:6]}"
    item = {
        "id": ann_id,
        "text": text,
        "color": color,
        "note": note,
        "block_idx": block_idx,
        "end_block_idx": end_block_idx,
        "start_offset": start_offset,
        "end_offset": end_offset,
        "created_at": now,
        "updated_at": now,
    }
    with _ARTICLE_ANNOT_LOCK:
        items = _read_article_annotations_unlocked(data_dir, art_id)
        items.append(item)
        items = _sort_article_annotations(items)
        _write_article_annotations_unlocked(data_dir, art_id, items)
    return item


def update_article_annotation(art_id: str, ann_id: str, payload: dict, data_dir: Path) -> dict:
    with _ARTICLE_ANNOT_LOCK:
        items = _read_article_annotations_unlocked(data_dir, art_id)
        target = next((it for it in items if it.get("id") == ann_id), None)
        if target is None:
            raise FileNotFoundError("未找到该标注")
        if "color" in payload and payload["color"] is not None:
            c = str(payload["color"]).strip().lower()
            if c in _ARTICLE_ANNOT_COLORS:
                target["color"] = c
        if "note" in payload and payload["note"] is not None:
            target["note"] = str(payload["note"]).strip()[:8000]
        target["updated_at"] = time.time()
        _write_article_annotations_unlocked(data_dir, art_id, items)
        return dict(target)


def delete_article_annotation(art_id: str, ann_id: str, data_dir: Path) -> bool:
    with _ARTICLE_ANNOT_LOCK:
        items = _read_article_annotations_unlocked(data_dir, art_id)
        new_items = [it for it in items if it.get("id") != ann_id]
        if len(new_items) == len(items):
            return False
        _write_article_annotations_unlocked(data_dir, art_id, new_items)
    return True


def _reader_assets_dir(data_dir: Path, art_id: str) -> Path:
    d = data_dir / "_article_pages" / f"{art_id}_assets"
    d.mkdir(parents=True, exist_ok=True)
    return d


_IMG_CT_EXT = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/avif": ".avif",
    "image/svg+xml": ".svg",
}


def _download_article_image(img_url: str, art_id: str, assets_dir: Path) -> str:
    """Download an external image locally for offline article reading; returns local URL or original on failure."""
    raw = (img_url or "").strip()
    if not raw or raw.startswith("/api/articles/assets/") or raw.startswith("data:"):
        return raw
    if not (raw.startswith("http://") or raw.startswith("https://")):
        return raw

    url_hash = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]
    # Reuse already-downloaded file if present
    for existing in assets_dir.glob(f"{url_hash}.*"):
        if existing.is_file() and existing.stat().st_size > 0:
            return f"/api/articles/assets/{art_id}/{existing.name}"

    try:
        resp = requests.get(
            raw,
            headers={
                "User-Agent": WEB_HEADERS["User-Agent"],
                "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            },
            timeout=10,
            stream=True,
        )
        if resp.status_code != 200:
            return raw
        ct = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        ext = _IMG_CT_EXT.get(ct)
        if not ext:
            path_ext = Path(urlparse(raw).path).suffix.lower()
            if path_ext in (".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg"):
                ext = ".jpg" if path_ext == ".jpeg" else path_ext
            else:
                ext = ".jpg"

        chunks = []
        total = 0
        max_bytes = 10 * 1024 * 1024
        for chunk in resp.iter_content(chunk_size=65536):
            if not chunk:
                continue
            total += len(chunk)
            if total > max_bytes:
                return raw
            chunks.append(chunk)
        if not chunks:
            return raw

        fname = f"{url_hash}{ext}"
        out_path = assets_dir / fname
        tmp_path = assets_dir / f"{fname}.tmp"
        tmp_path.write_bytes(b"".join(chunks))
        tmp_path.replace(out_path)
        return f"/api/articles/assets/{art_id}/{fname}"
    except Exception:
        return raw


def cache_article_offline_assets(article: dict, data_dir: Path) -> dict:
    """Fetch & cache article reader HTML + all embedded/hero images locally for full offline reading."""
    art_id = (article.get("id") or "").strip()
    if not art_id:
        raise ValueError("缺少文章 ID")

    page = fetch_article_reader_content(article, data_dir, force_refresh=False)
    page = dict(page)
    assets_dir = _reader_assets_dir(data_dir, art_id)
    changed = False

    hero = (page.get("hero_image") or "").strip()
    if hero and (hero.startswith("http://") or hero.startswith("https://")):
        local_hero = _download_article_image(hero, art_id, assets_dir)
        if local_hero != hero:
            page["hero_image"] = local_hero
            changed = True

    body_html = page.get("body_html") or ""
    if body_html and "<img" in body_html:
        soup = BeautifulSoup(body_html, "html.parser")
        img_changed = False
        for img in soup.find_all("img"):
            src = (img.get("src") or "").strip()
            if src.startswith("http://") or src.startswith("https://"):
                local_src = _download_article_image(src, art_id, assets_dir)
                if local_src != src:
                    img["src"] = local_src
                    img_changed = True
        if img_changed:
            page["body_html"] = str(soup)
            changed = True

    if changed or not page.get("offline_assets_cached"):
        page["offline_assets_cached"] = True
        cache_file = _reader_cache_path(data_dir, art_id)
        try:
            tmp = cache_file.with_suffix(".tmp")
            tmp.write_text(json.dumps(page, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(cache_file)
        except Exception:
            pass

    return page


def delete_article_local_cache(art_id: str, data_dir: Path) -> None:
    """Delete locally cached reader JSON and offline images for an article."""
    if not art_id or not re.match(r"^[A-Za-z0-9_\-]+$", art_id):
        return
    pages_dir = data_dir / "_article_pages"
    json_path = pages_dir / f"{art_id}.json"
    if json_path.exists():
        try:
            json_path.unlink()
        except Exception:
            pass
    assets_dir = pages_dir / f"{art_id}_assets"
    if assets_dir.exists() and assets_dir.is_dir():
        try:
            shutil.rmtree(assets_dir)
        except Exception:
            pass


def fetch_article_reader_content(
    article: dict,
    data_dir: Path,
    force_refresh: bool = False,
) -> dict:
    """Fetch & cache clean editorial-style HTML + paragraphs for instant reading (NO TTS!)."""
    art_id = (article.get("id") or "").strip()
    if not art_id:
        raise ValueError("缺少文章 ID")

    cache_file = _reader_cache_path(data_dir, art_id)
    stale_cached_fallback: dict | None = None
    if not force_refresh and cache_file.exists():
        try:
            cached_page = json.loads(cache_file.read_text(encoding="utf-8"))
            if cached_page.get("body_html"):
                if "is_excerpt_only" not in cached_page:
                    cached_page["is_excerpt_only"] = (
                        not bool(cached_page.get("fetched_full_web"))
                        and int(cached_page.get("word_count") or 0) < 260
                    )
                if not cached_page.get("summary"):
                    rss_sum = (article.get("summary") or "").strip()
                    if not rss_sum:
                        rss_cached = lookup_cached_article_item(data_dir, art_id)
                        rss_sum = ((rss_cached or {}).get("summary") or "").strip()
                    if not rss_sum and cached_page.get("paragraphs"):
                        rss_sum = str(cached_page["paragraphs"][0]).strip()
                    cached_page["summary"] = rss_sum[:360]

                # Auto-heal previously poisoned transient network failures (status=0, excerpt only)
                # unless this page was explicitly saved for offline use.
                was_network_fail = (
                    bool(cached_page.get("is_excerpt_only"))
                    and not bool(cached_page.get("fetched_full_web"))
                    and int(cached_page.get("web_fetch_status") or 0) == 0
                    and bool(cached_page.get("article_url") or article.get("article_url") or article.get("story_url"))
                    and not bool(cached_page.get("offline_assets_cached"))
                )
                if was_network_fail:
                    stale_cached_fallback = cached_page
                else:
                    return cached_page
        except Exception:
            pass

    if not article.get("content_html"):
        rss_cached = lookup_cached_article_item(data_dir, art_id)
        if rss_cached:
            article = {**rss_cached, **{k: v for k, v in article.items() if v}}

    title = (article.get("title") or art_id).strip()
    article_url = (article.get("article_url") or article.get("story_url") or "").strip()
    content_html = (article.get("content_html") or "").strip()
    summary = (article.get("summary") or "").strip()
    group = (article.get("group") or infer_article_group(article_url, article.get("program") or "")).strip()
    pub_style = PUBLISHER_STYLES.get(group, {"accent": "#ffbe4d", "font": "serif", "label": article.get("program") or group or "RSS"})

    rss_html, rss_paras, rss_first_img = ("", [], "")
    if content_html:
        rss_html, rss_paras, rss_first_img = _sanitize_node_to_html(
            BeautifulSoup(f"<div>{content_html}</div>", "html.parser").div,
            article_url or "https://example.com/",
        )
    rss_words = len(" ".join(rss_paras).split())

    body_html = rss_html
    paras = rss_paras
    hero_image = ""
    author = ""
    fetched_full_web = False
    web_fetch_status = 0
    attempted_web_fetch = False

    if rss_words < 300 and article_url:
        attempted_web_fetch = True
        try:
            resp = _http_get_with_retry(article_url, headers=WEB_HEADERS, retries=2, timeout=18)
            web_fetch_status = int(resp.status_code)
            if resp.status_code == 200 and resp.text:
                bundle = _extract_webpage_reader_bundle(resp.text, resp.url or article_url)
                web_words = len(" ".join(bundle["paragraphs"]).split())
                if web_words > max(rss_words, 45):
                    body_html = bundle["body_html"]
                    paras = bundle["paragraphs"]
                    hero_image = bundle["hero_image"]
                    author = bundle["author"]
                    fetched_full_web = True
                elif bundle["hero_image"] and not rss_first_img:
                    hero_image = bundle["hero_image"]
        except Exception:
            pass

    if not body_html:
        if stale_cached_fallback is not None:
            return stale_cached_fallback
        fallback_txt = summary or "该来源仅提供标题链接，可点击右上角「原文网页 ↗」直接查看原文。"
        body_html = f"<p>{html_lib.escape(fallback_txt)}</p>"
        paras = [fallback_txt] if summary else []

    word_count = len(" ".join(paras).split())
    read_minutes = max(1, int(round(word_count / 210))) if word_count else 1
    is_excerpt_only = (not fetched_full_web) and (word_count < 260)
    final_summary = summary or (paras[0] if paras else "")
    if len(final_summary) > 360:
        final_summary = final_summary[:357].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"

    result = {
        "id": art_id,
        "title": title,
        "program": (article.get("program") or pub_style["label"]).strip(),
        "group": group,
        "date": (article.get("date") or "").strip(),
        "author": author,
        "article_url": article_url,
        "summary": final_summary,
        "hero_image": hero_image,
        "body_html": body_html,
        "paragraphs": paras,
        "word_count": word_count,
        "read_minutes": read_minutes,
        "fetched_full_web": fetched_full_web,
        "web_fetch_status": web_fetch_status,
        "is_excerpt_only": is_excerpt_only,
        "style": pub_style,
        "fetched_at": time.time(),
    }

    # Avoid poisoning the disk cache when a transient network error (status=0) prevented
    # fetching the full webpage; allow immediate retry next time the user opens the article.
    transient_web_error = attempted_web_fetch and not fetched_full_web and web_fetch_status == 0
    if not transient_web_error:
        try:
            tmp = cache_file.with_suffix(".tmp")
            tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(cache_file)
        except Exception:
            pass
    return result


# ---------------------------------------------------------------------------
# On-Demand Bilingual AI Article Summary (Local Ollama + OpenAI-Compatible Fallback)
# ---------------------------------------------------------------------------

def list_ollama_models() -> dict:
    """Query local Ollama for installed models; returns available=False if not running."""
    models: list[str] = []
    available = False
    try:
        resp = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=2.5)
        if resp.status_code == 200:
            data = resp.json()
            for m in data.get("models") or []:
                name = (m.get("name") or "").strip()
                if name and name not in models:
                    models.append(name)
            available = True
    except Exception:
        available = False

    default_model = DEFAULT_AI_SUMMARY_MODEL
    if models and default_model not in models:
        # Prefer any gemma4:12b* variant if present, otherwise first installed model
        preferred = next((m for m in models if "gemma4:12b" in m.lower()), None)
        default_model = preferred or models[0]

    return {
        "available": available,
        "base_url": OLLAMA_BASE_URL,
        "models": models,
        "default_model": default_model,
    }


def build_context_explain_messages(selected: str, paragraph: str = "", title: str = "") -> list[dict]:
    """Build concise, high-value English-learning prompt messages for contextual LLM explanation."""
    sel_clean = re.sub(r"\s+", " ", str(selected or "")).strip()[:800]
    para_clean = re.sub(r"\s+", " ", str(paragraph or "")).strip()[:1600]
    title_clean = re.sub(r"\s+", " ", str(title or "")).strip()[:180]

    sys_prompt = (
        "你是一位资深英语精读与双语语言教练。请结合用户提供的所在段落语境，精炼讲解选中的英文词、短语或句子。\n"
        "要求：\n"
        "1. 直接输出中文要点（配简短地道英文例句），禁止任何开场白、寒暄或总结废话。\n"
        "2. 只挑当前语境下真正有学习价值的维度（不必强求凑满每一项，总计约 200–380 字，清晰易扫读）：\n"
        "   - **语境精解**：结合段落准确说明此处含义、微妙语气（nuance）或句中作用。\n"
        "   - **常用搭配与用法**：高频固定搭配（collocations）、常见结构及 1–2 个简短地道例句。\n"
        "   - **地道替换 / 口语表达**：在当前语境下其他自然表达（可区分书面与口语）。\n"
        "   - **反义表达 / 表达误区**：易混词辨析、中式英语误区或常见反义说法（如有）。\n"
        "   - **文化 / 专业背景**：习语典故、隐喻来源或专业术语背景（仅当确实存在时补充）。\n"
        "3. 每条用 `- **小标题**：内容` 的简洁 Markdown 列表格式，不要使用 # 大标题或代码块围栏。"
    )

    user_parts: list[str] = []
    if title_clean:
        user_parts.append(f"【文章/书籍】{title_clean}")
    if para_clean and para_clean.lower() != sel_clean.lower():
        user_parts.append(f"【所在段落】\n{para_clean}")
    user_parts.append(f"【选中内容】\n{sel_clean}")

    return [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": "\n\n".join(user_parts)},
    ]


def _extract_json_object(raw_text: str) -> dict:
    s = (raw_text or "").strip()
    if not s:
        raise ValueError("模型返回为空")
    # Strip markdown code fences if present
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
        s = re.sub(r"\s*```$", "", s).strip()
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass
    m = re.search(r"\{[\s\S]*\}", s)
    if m:
        obj = json.loads(m.group(0))
        if isinstance(obj, dict):
            return obj
    raise ValueError("未能解析模型返回的 JSON 摘要格式")


def _call_ollama_bilingual_summary(title: str, body_text: str, model: str) -> dict:
    prompt = (
        "You are an expert bilingual English-Chinese editorial analyst. "
        "Summarize the following English article into concise, accurate bilingual key points.\n\n"
        "Return ONLY valid JSON with this exact schema:\n"
        "{\n"
        '  "tldr_zh": "一句话中文核心总结（30-60字，直击主题）",\n'
        '  "tldr_en": "One crisp English sentence capturing the core takeaway.",\n'
        '  "points": [\n'
        '    {"en": "Concise English key point (1 sentence).", "zh": "对应精炼中文要点（1句话）。"}\n'
        "  ]\n"
        "}\n\n"
        "Rules:\n"
        "- Provide 3 to 5 key points covering the most important facts, arguments, or conclusions.\n"
        "- Stay strictly faithful to the article; do not invent facts.\n"
        "- Keep both English and Chinese natural, clear, and concise.\n\n"
        f"Title: {title}\n\n"
        f"Article:\n{body_text}"
    )

    payload = {
        "model": model,
        "stream": False,
        "think": False,
        "format": "json",
        "messages": [
            {"role": "user", "content": prompt},
        ],
        "options": {
            "temperature": 0.2,
            "num_predict": 1000,
        },
    }

    try:
        resp = requests.post(
            f"{OLLAMA_BASE_URL}/api/chat",
            json=payload,
            timeout=120,
        )
    except requests.ConnectionError as exc:
        raise RuntimeError(
            f"无法连接本地 Ollama（{OLLAMA_BASE_URL}），请确认 Ollama 已启动"
        ) from exc
    except requests.Timeout as exc:
        raise RuntimeError("本地模型生成超时，请重试或换用更轻量模型") from exc

    if resp.status_code == 404:
        raise RuntimeError(f"Ollama 中未找到模型「{model}」，请先拉取或在下拉框选择已安装模型")
    if resp.status_code != 200:
        raise RuntimeError(f"Ollama 请求失败（HTTP {resp.status_code}）：{resp.text[:200]}")

    data = resp.json()
    content = ((data.get("message") or {}).get("content") or "").strip()
    parsed = _extract_json_object(content)

    tldr_zh = str(parsed.get("tldr_zh") or "").strip()
    tldr_en = str(parsed.get("tldr_en") or "").strip()
    raw_points = parsed.get("points") or []
    points: list[dict] = []
    if isinstance(raw_points, list):
        for pt in raw_points:
            if isinstance(pt, dict):
                en = str(pt.get("en") or "").strip()
                zh = str(pt.get("zh") or "").strip()
                if en or zh:
                    points.append({"en": en, "zh": zh})
            elif isinstance(pt, str) and pt.strip():
                points.append({"en": pt.strip(), "zh": ""})

    if not tldr_zh and not tldr_en and not points:
        raise RuntimeError("模型未返回有效摘要内容")

    return {
        "tldr_zh": tldr_zh,
        "tldr_en": tldr_en,
        "points": points[:6],
        "model": model,
        "generated_at": time.time(),
    }


def generate_article_ai_summary(
    art_id: str,
    data_dir: Path,
    model: str = "",
    force_refresh: bool = False,
    article: dict | None = None,
) -> dict:
    """Generate (or return cached) bilingual AI summary for an article using local Ollama."""
    art_id = (art_id or "").strip()
    if not art_id:
        raise ValueError("缺少文章 ID")

    cache_file = _reader_cache_path(data_dir, art_id)
    page: dict | None = None
    if cache_file.exists():
        try:
            page = json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            page = None

    if not page:
        base_art = dict(article or {})
        base_art["id"] = art_id
        page = fetch_article_reader_content(base_art, data_dir, force_refresh=False)

    existing = page.get("ai_summary")
    if (
        not force_refresh
        and isinstance(existing, dict)
        and (existing.get("points") or existing.get("tldr_zh") or existing.get("tldr_en"))
    ):
        return existing

    chosen_model = (model or "").strip()
    if not chosen_model:
        info = list_ollama_models()
        chosen_model = info["default_model"]

    title = (page.get("title") or (article or {}).get("title") or art_id).strip()
    paras = page.get("paragraphs") or []
    body_text = "\n\n".join(str(p).strip() for p in paras if str(p).strip())
    if not body_text:
        body_text = (page.get("summary") or (article or {}).get("summary") or "").strip()
    if not body_text:
        raise ValueError("文章正文为空，无法生成 AI 摘要")
    if len(body_text) > MAX_AI_SUMMARY_CHARS:
        body_text = body_text[:MAX_AI_SUMMARY_CHARS].rsplit(" ", 1)[0] + "\n...[truncated]"

    ai_summary = _call_ollama_bilingual_summary(title, body_text, chosen_model)

    page["ai_summary"] = ai_summary
    try:
        tmp = cache_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(page, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(cache_file)
    except Exception:
        pass
    return ai_summary


_TRANSLATABLE_BLOCK_TAGS = ("h2", "h3", "h4", "p", "blockquote", "li", "figcaption")


def _extract_block_text_with_code(node) -> str:
    """Extract clean readable text from an HTML block, preserving inline <code>, <strong>/<b>, and <em>/<i>."""
    def _walk(el) -> str:
        if isinstance(el, str):
            return str(el)
        name = (getattr(el, "name", None) or "").lower()
        if name == "br":
            return " "
        if name == "code":
            txt = el.get_text()
            return f"`{txt}`" if txt else ""
        inner = "".join(_walk(c) for c in getattr(el, "children", []))
        if not inner.strip():
            return inner
        if name in ("strong", "b"):
            lead = inner[:len(inner) - len(inner.lstrip())]
            trail = inner[len(inner.rstrip()):]
            core = inner.strip()
            return f"{lead}**{core}**{trail}"
        if name in ("em", "i"):
            lead = inner[:len(inner) - len(inner.lstrip())]
            trail = inner[len(inner.rstrip()):]
            core = inner.strip()
            return f"{lead}*{core}*{trail}"
        return inner

    raw = "".join(_walk(c) for c in getattr(node, "children", []))
    return re.sub(r"\s+", " ", raw).strip()


def _render_translated_inline_html(zh_text: str) -> str:
    """Safely escape translated Chinese text and restore inline `code`, **bold**, and *italic* spans."""
    escaped = html_lib.escape((zh_text or "").strip())
    # Protect inline `code` first so asterisks inside code aren't parsed as emphasis
    code_slots: list[str] = []

    def _stash_code(m):
        code_slots.append(f"<code>{m.group(1)}</code>")
        return f"\x00CODE{len(code_slots) - 1}\x00"

    escaped = re.sub(r"`([^`\n]{1,160})`", _stash_code, escaped)
    escaped = re.sub(r"\*\*\*([^\*\n]{1,200}?)\*\*\*", r"<strong><em>\1</em></strong>", escaped)
    escaped = re.sub(r"\*\*([^\*\n]{1,240}?)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"(?<!\*)\*([^\*\n]{1,200}?)\*(?!\*)", r"<em>\1</em>", escaped)
    for idx, html_code in enumerate(code_slots):
        escaped = escaped.replace(f"\x00CODE{idx}\x00", html_code)
    return escaped


def _call_ollama_translate_chunk(
    article_title: str,
    chunk_items: list[dict],
    model: str,
) -> dict[int, str]:
    """Translate a batch of indexed text blocks into natural Simplified Chinese via local Ollama."""
    items_json = json.dumps(chunk_items, ensure_ascii=False)
    prompt = (
        "You are a professional English-to-Simplified-Chinese editorial translator.\n"
        "Translate EVERY item in the input JSON array into fluent, accurate, idiomatic Simplified Chinese.\n\n"
        "Return ONLY valid JSON with this exact schema:\n"
        '{"translations": [{"id": 0, "zh": "中文译文"}]}\n\n'
        "Rules:\n"
        "- Translate EVERY item and keep the EXACT same numeric `id` for each item.\n"
        "- Preserve inline Markdown formatting: keep **bold**, *italic*, and `code` markers wrapped around the corresponding translated phrases or terms.\n"
        "- Preserve proper technical terms, citations, and numbers accurately.\n"
        "- Do NOT omit, merge, summarize, or add commentary.\n"
        "- Use natural Chinese punctuation and fluent journalistic/essay prose.\n\n"
        f"Article Title (context): {article_title}\n\n"
        f"Input items:\n{items_json}"
    )

    payload = {
        "model": model,
        "stream": False,
        "think": False,
        "format": "json",
        "messages": [
            {"role": "user", "content": prompt},
        ],
        "options": {
            "temperature": 0.2,
            "num_predict": 4096,
        },
    }

    try:
        resp = requests.post(
            f"{OLLAMA_BASE_URL}/api/chat",
            json=payload,
            timeout=180,
        )
    except requests.ConnectionError as exc:
        raise RuntimeError(
            f"无法连接本地 Ollama（{OLLAMA_BASE_URL}），请确认 Ollama 已启动"
        ) from exc
    except requests.Timeout as exc:
        raise RuntimeError("本地模型翻译超时，请重试或换用更轻量模型") from exc

    if resp.status_code == 404:
        raise RuntimeError(f"Ollama 中未找到模型「{model}」，请先拉取或在下拉框选择已安装模型")
    if resp.status_code != 200:
        raise RuntimeError(f"Ollama 翻译请求失败（HTTP {resp.status_code}）：{resp.text[:200]}")

    data = resp.json()
    content = ((data.get("message") or {}).get("content") or "").strip()
    parsed = _extract_json_object(content)

    out: dict[int, str] = {}
    raw_list = parsed.get("translations")
    if isinstance(raw_list, list):
        for entry in raw_list:
            if isinstance(entry, dict) and "id" in entry:
                try:
                    bid = int(entry["id"])
                except Exception:
                    continue
                zh = str(entry.get("zh") or entry.get("text") or entry.get("translation") or "").strip()
                if zh:
                    out[bid] = zh
    elif isinstance(raw_list, dict):
        for k, v in raw_list.items():
            try:
                bid = int(k)
            except Exception:
                continue
            zh = str(v or "").strip()
            if zh:
                out[bid] = zh
    else:
        # Fallback if model returned direct {"0": "...", "1": "..."}
        for k, v in parsed.items():
            try:
                bid = int(k)
            except Exception:
                continue
            zh = str(v or "").strip()
            if zh:
                out[bid] = zh

    return out


def generate_article_ai_translation(
    art_id: str,
    data_dir: Path,
    model: str = "",
    force_refresh: bool = False,
    article: dict | None = None,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Translate full article HTML into Chinese while preserving original layout, and cache locally."""
    art_id = (art_id or "").strip()
    if not art_id:
        raise ValueError("缺少文章 ID")

    cache_file = _reader_cache_path(data_dir, art_id)
    page: dict | None = None
    if cache_file.exists():
        try:
            page = json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            page = None

    if not page:
        base_art = dict(article or {})
        base_art["id"] = art_id
        page = fetch_article_reader_content(base_art, data_dir, force_refresh=False)

    existing = page.get("ai_translation")
    if (
        not force_refresh
        and isinstance(existing, dict)
        and existing.get("body_html_zh")
    ):
        return existing

    chosen_model = (model or "").strip()
    if not chosen_model:
        info = list_ollama_models()
        chosen_model = info["default_model"]

    title = (page.get("title") or (article or {}).get("title") or art_id).strip()
    body_html = (page.get("body_html") or "").strip()
    if not body_html:
        raise ValueError("文章正文为空，无法进行 AI 翻译")

    soup = BeautifulSoup(body_html, "html.parser")

    # Collect leaf translatable blocks in exact DOM order (keeping figures, imgs, pre/code, hr intact)
    nodes: list = []
    source_items: list[dict] = []

    if title:
        source_items.append({"id": 0, "text": title})

    next_id = 1
    for tag in soup.find_all(_TRANSLATABLE_BLOCK_TAGS):
        if tag.find_parent("pre") is not None:
            continue
        # If a container like <blockquote> or <li> contains nested translatable blocks (e.g. <p>),
        # translate the inner blocks instead so sub-structure is preserved cleanly.
        if tag.find(_TRANSLATABLE_BLOCK_TAGS) is not None:
            continue
        txt = _extract_block_text_with_code(tag)
        if not txt:
            continue
        nodes.append((next_id, tag, txt))
        source_items.append({"id": next_id, "text": txt})
        next_id += 1

    if not source_items:
        raise ValueError("未找到可翻译的文章正文段落")

    # Group items into balanced chunks (~2000 chars or max 12 items per chunk)
    chunks: list[list[dict]] = []
    cur_chunk: list[dict] = []
    cur_chars = 0
    for item in source_items:
        item_len = len(item["text"])
        if cur_chunk and (cur_chars + item_len > 2000 or len(cur_chunk) >= 12):
            chunks.append(cur_chunk)
            cur_chunk = []
            cur_chars = 0
        cur_chunk.append(item)
        cur_chars += item_len
    if cur_chunk:
        chunks.append(cur_chunk)

    translated_map: dict[int, str] = {}
    total_chunks = len(chunks)
    for idx, chunk in enumerate(chunks, start=1):
        if progress_cb:
            progress_cb(f"正在 AI 翻译第 {idx}/{total_chunks} 段…", 0.05 + 0.90 * ((idx - 1) / total_chunks))
        batch_res = _call_ollama_translate_chunk(title, chunk, chosen_model)
        translated_map.update(batch_res)
        # Retry once for any missed items in this chunk
        missed = [it for it in chunk if it["id"] not in translated_map]
        if missed and len(missed) < len(chunk):
            try:
                retry_res = _call_ollama_translate_chunk(title, missed, chosen_model)
                translated_map.update(retry_res)
            except Exception:
                pass
        if progress_cb:
            progress_cb(f"已完成第 {idx}/{total_chunks} 段翻译", 0.05 + 0.90 * (idx / total_chunks))

    if not translated_map:
        raise RuntimeError("模型未返回有效的中文译文")

    title_zh = translated_map.get(0) or title

    # Inject translated Chinese back into exact original DOM nodes, keeping layout & media intact
    for bid, tag, orig_txt in nodes:
        zh = translated_map.get(bid)
        if not zh:
            continue
        # Preserve any nested <img> if a paragraph/figure had one alongside text
        kept_imgs = [img.extract() for img in tag.find_all("img")]
        tag.clear()
        for img in kept_imgs:
            tag.append(img)
        frag = BeautifulSoup(_render_translated_inline_html(zh), "html.parser")
        for child in list(frag.contents):
            tag.append(child)

    body_html_zh = str(soup)

    ai_translation = {
        "title_zh": title_zh,
        "body_html_zh": body_html_zh,
        "model": chosen_model,
        "block_count": len(nodes),
        "generated_at": time.time(),
    }

    page["ai_translation"] = ai_translation
    try:
        tmp = cache_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(page, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(cache_file)
    except Exception:
        pass
    return ai_translation


def fetch_article_episode(
    article: dict,
    data_dir: Path,
    voice: str = DEFAULT_TTS_VOICE,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    """Extract full article text (reusing cached reader paragraphs if available), synthesize neural speech MP3, and write meta.json."""
    ep_id = (article.get("id") or "").strip()
    if not ep_id:
        raise ValueError("缺少文章 ID")

    # Fill content_html from local RSS cache if caller only sent summary/URL
    if not article.get("content_html"):
        cached = lookup_cached_article_item(data_dir, ep_id)
        if cached and cached.get("content_html"):
            article = {**cached, **article, "content_html": cached["content_html"]}

    ep_dir = data_dir / ep_id
    ep_dir.mkdir(parents=True, exist_ok=True)

    # Reuse already-extracted reader page paragraphs (0 extra network fetch!)
    reader_cache = _reader_cache_path(data_dir, ep_id)
    turns: list[dict] = []
    if reader_cache.exists():
        try:
            rc = json.loads(reader_cache.read_text(encoding="utf-8"))
            cached_paras = rc.get("paragraphs") or []
            title = (article.get("title") or rc.get("title") or "").strip()
            if cached_paras:
                if title:
                    clean_title = title if title[-1] in ".!?" else title + "."
                    if not cached_paras[0].lower().startswith(title[:28].lower()):
                        cached_paras = [clean_title] + cached_paras
                trimmed: list[str] = []
                acc = 0
                for p in cached_paras:
                    clean = re.sub(r"\s+", " ", str(p)).strip()
                    if not clean:
                        continue
                    if trimmed and acc + len(clean) > MAX_ARTICLE_CHARS:
                        break
                    trimmed.append(clean)
                    acc += len(clean)
                turns = [{"speaker": "", "text": p, "spoken_text": p, "is_cue": False} for p in trimmed]
        except Exception:
            turns = []

    if not turns:
        turns = extract_article_turns(article, progress_cb=progress_cb)
    audio_path = ep_dir / "audio.mp3"
    synthesize_article_audio(turns, audio_path, voice=voice, progress_cb=progress_cb)

    (ep_dir / "transcript.txt").write_text(
        "\n\n".join(t["text"] for t in turns),
        encoding="utf-8",
    )

    episode_meta = {
        "id": ep_id,
        "media_type": "article",
        "title": (article.get("title") or ep_id).strip(),
        "show": (article.get("program") or article.get("show") or "Article").strip(),
        "program_tag": (article.get("program_tag") or "").strip(),
        "feed_id": (article.get("feed_id") or "").strip(),
        "group": (article.get("group") or "").strip(),
        "date": (article.get("date") or "").strip(),
        "duration": None,
        "source_url": (article.get("article_url") or article.get("story_url") or "").strip(),
        "audio_file": "audio.mp3",
        "tts_voice": voice,
        "turn_count": len(turns),
        "turns": turns,
    }
    (ep_dir / "meta.json").write_text(
        json.dumps(episode_meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return episode_meta
