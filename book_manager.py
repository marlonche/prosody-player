"""Local Book Library & Reader Backend (PDF, DjVu, EPUB, FB2, MOBI, AZW/AZW3).

Supports:
- Importing books either by uploading files (`data/_books/<book_id>/source.<ext>`)
  or by linking an existing local file path in-place (zero duplication for large scans).
- PDF parsing, TOC extraction, HiDPI lazy page rendering & selectable word boxes via PyMuPDF (`fitz`).
- DjVu parsing, bookmark/outline S-expression extraction, lazy page rendering & OCR text layer
  extraction via `djvulibre` (`djvused`, `ddjvu`) + Pillow.
- EPUB 2 & EPUB 3 parsing (OPF manifest/spine, NCX/Nav TOC, sanitized chapter HTML & embedded
  media assets) using Python stdlib (`zipfile`, `xml.etree.ElementTree`) + BeautifulSoup.
- FB2 (`.fb2`, `.fb2.zip`) FictionBook 2.0 XML parsing with nested section TOC & base64 `<binary>` image extraction.
- MOBI / PRC / AZW / AZW3 / KF8 (plus `.awz`) unpacking via `mobi` (KindleUnpack) into EPUB, MOBI7 HTML+NCX, or PDF.
- On-demand local Ollama bilingual AI summary and Chinese AI translation per page/chapter.
"""

from __future__ import annotations

import base64
import hashlib
import html as html_lib
import json
import mimetypes
import os
import posixpath
import re
import shutil
import subprocess
import tempfile
import threading
import time
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Callable, Optional
from urllib.parse import quote, unquote

from bs4 import BeautifulSoup

from article_fetcher import (
    MAX_AI_SUMMARY_CHARS,
    _call_ollama_bilingual_summary,
    _call_ollama_translate_chunk,
    _extract_block_text_with_code,
    _render_translated_inline_html,
    list_ollama_models,
)

SUPPORTED_BOOK_EXTS = {
    ".pdf",
    ".djvu",
    ".epub",
    ".fb2",
    ".fb2.zip",
    ".mobi",
    ".prc",
    ".azw",
    ".azw3",
    ".kf8",
    ".awz",
}
MOBI_LIKE_FORMATS = {"mobi", "prc", "azw", "azw3", "kf8", "awz"}
CHAPTER_DEFAULT_FORMATS = {"epub", "fb2"} | MOBI_LIKE_FORMATS
_BOOKS_LOCK = threading.Lock()


def detect_book_ext(filename_or_path: str | Path) -> str:
    """Return normalized supported extension (including '.fb2.zip'), or '' if unsupported."""
    name = Path(str(filename_or_path)).name.lower()
    if name.endswith(".fb2.zip"):
        return ".fb2.zip"
    ext = Path(name).suffix.lower()
    return ext if ext in SUPPORTED_BOOK_EXTS else ""


def normalize_book_format(ext: str) -> str:
    ext_l = (ext or "").lower()
    if ext_l == ".fb2.zip":
        return "fb2"
    return ext_l.lstrip(".")


def _strip_book_stem(filename: str) -> str:
    name = Path(str(filename)).name
    if name.lower().endswith(".fb2.zip"):
        return name[:-8]
    return Path(name).stem


def get_book_render_mode(book: dict) -> str:
    rm = str(book.get("render_mode") or "").lower()
    if rm in ("page", "chapter"):
        return rm
    fmt = str(book.get("format") or "").lower()
    return "chapter" if fmt in CHAPTER_DEFAULT_FORMATS else "page"


def get_book_content_source(book: dict) -> str:
    cs = str(book.get("content_source") or "").lower()
    if cs in ("pdf", "djvu", "epub", "chapters"):
        return cs
    fmt = str(book.get("format") or "").lower()
    if fmt in ("pdf", "djvu", "epub"):
        return fmt
    return "chapters"
_RENDER_LOCKS: dict[str, threading.Lock] = {}
_RENDER_LOCKS_GUARD = threading.Lock()
_TWILIGHT_LUTS: tuple | None = None


def _get_twilight_luts():
    """Precompute 256-entry sRGB LUTs mapping inverted lightness to exact Twilight (#2d3639 bg, #bfb5a7 ink).

    Uses gamma=1.24 so anti-aliased serif hairlines on dark background stay razor-thin and crisp
    (matching native macOS CoreGraphics/Preview rendering without browser SVG filter blur).
    """
    global _TWILIGHT_LUTS
    if _TWILIGHT_LUTS is None:
        import numpy as np

        t = np.power(np.arange(256, dtype=np.float32) / 255.0, 1.24)
        lut_r = np.clip(np.round(45.0 + t * (191.0 - 45.0)), 0, 255).astype(np.uint8)
        lut_g = np.clip(np.round(54.0 + t * (181.0 - 54.0)), 0, 255).astype(np.uint8)
        lut_b = np.clip(np.round(57.0 + t * (167.0 - 57.0)), 0, 255).astype(np.uint8)
        _TWILIGHT_LUTS = (lut_r, lut_g, lut_b)
    return _TWILIGHT_LUTS


def _apply_twilight_rgb(rgb_arr):
    """Hue-preserving lightness inversion + exact Twilight LUT in native pixel resolution."""
    import numpy as np

    lut_r, lut_g, lut_b = _get_twilight_luts()
    r = rgb_arr[:, :, 0]
    g = rgb_arr[:, :, 1]
    b = rgb_arr[:, :, 2]
    mx = np.maximum(np.maximum(r, g), b).astype(np.int16)
    mn = np.minimum(np.minimum(r, g), b).astype(np.int16)
    shift = 255 - (mx + mn)
    ir = np.clip(r.astype(np.int16) + shift, 0, 255)
    ig = np.clip(g.astype(np.int16) + shift, 0, 255)
    ib = np.clip(b.astype(np.int16) + shift, 0, 255)
    out = np.empty_like(rgb_arr)
    out[:, :, 0] = lut_r[ir]
    out[:, :, 1] = lut_g[ig]
    out[:, :, 2] = lut_b[ib]
    return out


def _get_render_lock(key: str) -> threading.Lock:
    with _RENDER_LOCKS_GUARD:
        lk = _RENDER_LOCKS.get(key)
        if lk is None:
            lk = threading.Lock()
            _RENDER_LOCKS[key] = lk
        return lk


def _books_root(data_dir: Path) -> Path:
    d = data_dir / "_books"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _registry_path(data_dir: Path) -> Path:
    return data_dir / "_books.json"


def _book_dir(data_dir: Path, book_id: str) -> Path:
    if not book_id or not re.match(r"^[A-Za-z0-9_\-]+$", book_id):
        raise ValueError("无效的书籍 ID")
    root = _books_root(data_dir).resolve()
    target = (root / book_id).resolve()
    if target.parent != root:
        raise ValueError("无效的书籍路径")
    return target


def _make_book_id(seed: str) -> str:
    return "book-" + hashlib.sha1(seed.encode("utf-8")).hexdigest()[:12]


def _read_registry(data_dir: Path) -> list[dict]:
    with _BOOKS_LOCK:
        p = _registry_path(data_dir)
        if not p.exists():
            return []
        try:
            raw = json.loads(p.read_text(encoding="utf-8"))
            items = raw.get("books") if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
            return [dict(x) for x in items if isinstance(x, dict) and x.get("id")]
        except Exception:
            return []


def _write_registry(data_dir: Path, books: list[dict]) -> None:
    with _BOOKS_LOCK:
        p = _registry_path(data_dir)
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps({"updated_at": time.time(), "books": books}, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(p)


def _is_path_in_data_dir(fp: Path, data_dir: Path) -> bool:
    try:
        fp.resolve().relative_to(data_dir.resolve())
        return True
    except Exception:
        return False


def _strip_ps_annots_in_memory(page) -> None:
    """Remove ProsodyStage-tagged annotations from an in-memory page before web PNG rendering (never saved)."""
    try:
        for annot in list(page.annots() or []):
            subj = str((annot.info or {}).get("subject") or "")
            if subj.startswith("ps-ann:"):
                page.delete_annot(annot)
    except Exception:
        pass


def _resolve_book_file(book: dict, data_dir: Path) -> Path:
    fp = Path(book.get("file_path") or "")
    if not fp.is_absolute():
        fp = (data_dir / fp).resolve()
    return fp


def _resolve_content_file(book: dict, data_dir: Path) -> Path:
    """Resolve the effective backing file (converted.epub/pdf if unpacked from MOBI/AZW, else original)."""
    conv = (book.get("converted_path") or "").strip()
    if conv and book.get("id"):
        bdir = _book_dir(data_dir, book["id"])
        cand = (bdir / conv).resolve()
        if cand.is_file():
            return cand
    return _resolve_book_file(book, data_dir)


def _build_page_range_toc(page_count: int) -> list[dict]:
    if page_count <= 0:
        return []
    step = 10 if page_count <= 80 else (20 if page_count <= 400 else 25)
    toc: list[dict] = []
    start = 1
    while start <= page_count:
        end = min(page_count, start + step - 1)
        label = f"第 {start} 页" if start == end else f"第 {start} – {end} 页"
        toc.append({"id": f"p-{start}", "title": label, "level": 1, "page": start})
        start = end + 1
    return toc


# ---------------------------------------------------------------------------
# DjVu S-Expression Parser & Tool Wrappers (djvulibre)
# ---------------------------------------------------------------------------

def _is_djvulibre_available() -> bool:
    return bool(shutil.which("djvused") and shutil.which("ddjvu"))


def _parse_sexpr(text: str):
    """Parse djvused S-expression output (bookmarks / print-txt) into nested Python lists & strings."""
    s = text or ""
    n = len(s)
    i = 0

    def skip_ws():
        nonlocal i
        while i < n and s[i] in " \t\r\n":
            i += 1

    def parse_string() -> str:
        nonlocal i
        assert s[i] == '"'
        i += 1
        out: list[str] = []
        while i < n:
            ch = s[i]
            if ch == '"':
                i += 1
                break
            if ch == "\\" and i + 1 < n:
                nxt = s[i + 1]
                if nxt in "01234567":
                    # Octal escape sequence(s) -> decode UTF-8 bytes if multiple consecutive
                    oct_bytes = bytearray()
                    while i + 1 < n and s[i] == "\\" and s[i + 1] in "01234567":
                        j = i + 1
                        digits = []
                        while j < n and len(digits) < 3 and s[j] in "01234567":
                            digits.append(s[j])
                            j += 1
                        oct_bytes.append(int("".join(digits), 8) & 0xFF)
                        i = j
                    out.append(oct_bytes.decode("utf-8", errors="replace"))
                    continue
                esc_map = {"n": "\n", "r": "\r", "t": "\t", '"': '"', "\\": "\\"}
                out.append(esc_map.get(nxt, nxt))
                i += 2
                continue
            out.append(ch)
            i += 1
        return "".join(out)

    def parse_atom():
        nonlocal i
        start = i
        while i < n and s[i] not in ' \t\r\n()"':
            i += 1
        tok = s[start:i]
        try:
            return int(tok)
        except ValueError:
            return tok

    def parse_expr():
        nonlocal i
        skip_ws()
        if i >= n:
            return None
        ch = s[i]
        if ch == "(":
            i += 1
            lst = []
            while True:
                skip_ws()
                if i >= n:
                    break
                if s[i] == ")":
                    i += 1
                    break
                lst.append(parse_expr())
            return lst
        if ch == '"':
            return parse_string()
        return parse_atom()

    results = []
    while True:
        skip_ws()
        if i >= n:
            break
        if s[i] == ")":
            i += 1
            continue
        expr = parse_expr()
        if expr is not None:
            results.append(expr)
    return results


def _run_djvused(file_path: Path, script: str, timeout: int = 20) -> str:
    if not shutil.which("djvused"):
        raise RuntimeError("系统未安装 djvulibre（缺少 djvused），请先运行 brew install djvulibre")
    proc = subprocess.run(
        ["djvused", "-u", str(file_path), "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )
    if proc.returncode != 0 and not proc.stdout.strip():
        raise RuntimeError((proc.stderr or f"djvused 退出码 {proc.returncode}").strip())
    return proc.stdout


def _djvu_extract_metadata(file_path: Path) -> dict:
    if not _is_djvulibre_available():
        raise RuntimeError("读取 DjVu 需要安装 djvulibre（macOS: brew install djvulibre）")

    raw_n = _run_djvused(file_path, "n", timeout=15).strip()
    page_count = int(re.search(r"\d+", raw_n).group(0)) if re.search(r"\d+", raw_n) else 0
    if page_count <= 0:
        raise ValueError("无法读取 DjVu 页数或文件已损坏")

    # Get first page size as fast default aspect ratio (and parse djvudump if available for all pages)
    default_w, default_h = 1600, 2200
    try:
        sz_out = _run_djvused(file_path, "select 1; size", timeout=15)
        mw = re.search(r"width=(\d+)", sz_out)
        mh = re.search(r"height=(\d+)", sz_out)
        if mw and mh:
            default_w, default_h = max(100, int(mw.group(1))), max(100, int(mh.group(1)))
    except Exception:
        pass

    page_sizes = [[default_w, default_h] for _ in range(page_count)]
    # Quickly fill exact per-page dimensions via djvudump when available
    if shutil.which("djvudump"):
        try:
            dp = subprocess.run(
                ["djvudump", str(file_path)],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=15,
            )
            if dp.returncode == 0 and dp.stdout:
                dims = re.findall(r"DjVu\s+(\d+)x(\d+)", dp.stdout)
                if len(dims) >= page_count:
                    page_sizes = [[max(100, int(w)), max(100, int(h))] for w, h in dims[:page_count]]
        except Exception:
            pass

    # Extract outline / bookmarks
    toc: list[dict] = []
    try:
        out_str = _run_djvused(file_path, "print-outline", timeout=15).strip()
        if out_str:
            exprs = _parse_sexpr(out_str)

            def walk_bm(nodes, level: int):
                for node in nodes:
                    if not isinstance(node, list) or len(node) < 2:
                        continue
                    title = str(node[0]).strip() if isinstance(node[0], str) else ""
                    target = str(node[1]).strip() if isinstance(node[1], str) else ""
                    pg = 1
                    m_pg = re.search(r"#(\d+)", target)
                    if m_pg:
                        pg = max(1, min(page_count, int(m_pg.group(1))))
                    elif target.isdigit():
                        pg = max(1, min(page_count, int(target)))
                    if title:
                        toc.append({
                            "id": f"bm-{len(toc)}",
                            "title": title,
                            "level": min(level, 4),
                            "page": pg,
                        })
                    if len(node) > 2:
                        walk_bm(node[2:], level + 1)

            for ex in exprs:
                if isinstance(ex, list) and ex and ex[0] == "bookmarks":
                    walk_bm(ex[1:], 1)
    except Exception:
        toc = []

    if not toc:
        toc = _build_page_range_toc(page_count)

    return {
        "title": file_path.stem,
        "author": "",
        "page_count": page_count,
        "chapter_count": 0,
        "page_sizes": page_sizes,
        "toc": toc,
    }


def _render_djvu_page_png(
    file_path: Path,
    page_num: int,
    out_png: Path,
    target_width: int = 2400,
    theme: str = "light",
) -> Path:
    if not shutil.which("ddjvu"):
        raise RuntimeError("系统未安装 djvulibre（缺少 ddjvu）")
    import numpy as np
    from PIL import Image

    out_png.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".tif", delete=False) as tf:
        tmp_tif = Path(tf.name)
    tmp_png = out_png.with_name(f".tmp_{out_png.name}")
    req_w = max(600, min(4200, int(target_width or 2400)))
    req_h = int(round(req_w * 2.2))
    try:
        proc = subprocess.run(
            ["ddjvu", "-format=tiff", f"-page={page_num}", f"-size={req_w}x{req_h}", str(file_path), str(tmp_tif)],
            capture_output=True,
            text=True,
            timeout=45,
        )
        if proc.returncode != 0 or not tmp_tif.exists() or tmp_tif.stat().st_size == 0:
            raise RuntimeError((proc.stderr or "ddjvu 渲染失败").strip())
        with Image.open(tmp_tif) as im:
            rgb = im.convert("RGB")
            if theme == "dark":
                arr = np.asarray(rgb, dtype=np.uint8)
                rgb = Image.fromarray(_apply_twilight_rgb(arr), mode="RGB")
            rgb.save(tmp_png, format="PNG", compress_level=1)
        tmp_png.replace(out_png)
        return out_png
    finally:
        for p in (tmp_tif, tmp_png):
            try:
                if p.exists():
                    p.unlink()
            except Exception:
                pass


def _extract_djvu_page_text(file_path: Path, page_num: int) -> dict:
    raw = _run_djvused(file_path, f"select {page_num}; size; print-txt", timeout=20)
    mw = re.search(r"width=(\d+)", raw)
    mh = re.search(r"height=(\d+)", raw)
    pw = int(mw.group(1)) if mw else 0
    ph = int(mh.group(1)) if mh else 0

    paren_idx = raw.find("(")
    if paren_idx == -1:
        return {"page": page_num, "width": pw, "height": ph, "lines": [], "plain_text": ""}

    exprs = _parse_sexpr(raw[paren_idx:])
    lines: list[dict] = []
    plain_lines: list[str] = []

    def walk(node):
        nonlocal pw, ph
        if not isinstance(node, list) or len(node) < 6:
            return
        kind = node[0]
        if kind == "page" and all(isinstance(x, int) for x in node[1:5]):
            if pw <= 0 and node[3] > 0:
                pw = node[3]
            if ph <= 0 and node[4] > 0:
                ph = node[4]
        if kind == "line" and all(isinstance(x, int) for x in node[1:5]):
            # Collect words inside this line
            words_txt: list[str] = []
            lx0, ly0, lx1, ly1 = node[1], node[2], node[3], node[4]
            for child in node[5:]:
                if isinstance(child, list) and len(child) >= 6 and child[0] == "word":
                    txt = str(child[5]).strip()
                    if txt:
                        words_txt.append(txt)
                elif isinstance(child, str) and child.strip():
                    words_txt.append(child.strip())
            line_str = " ".join(words_txt).strip()
            if line_str and pw > 0 and ph > 0:
                # DjVu coordinates have origin at bottom-left; convert to top-down [0..1]
                nx0 = max(0.0, min(1.0, lx0 / pw))
                nx1 = max(0.0, min(1.0, lx1 / pw))
                ny0 = max(0.0, min(1.0, 1.0 - (ly1 / ph)))
                ny1 = max(0.0, min(1.0, 1.0 - (ly0 / ph)))
                if nx1 > nx0 and ny1 > ny0:
                    lines.append({
                        "x0": round(nx0, 5),
                        "y0": round(ny0, 5),
                        "x1": round(nx1, 5),
                        "y1": round(ny1, 5),
                        "text": line_str,
                    })
                    plain_lines.append(line_str)
            return
        for child in node[5:]:
            if isinstance(child, list):
                walk(child)

    for ex in exprs:
        walk(ex)

    return {
        "page": page_num,
        "width": pw,
        "height": ph,
        "lines": lines,
        "plain_text": "\n".join(plain_lines).strip(),
    }


# ---------------------------------------------------------------------------
# PDF Engine (PyMuPDF / fitz)
# ---------------------------------------------------------------------------

def _pdf_extract_metadata(file_path: Path) -> dict:
    import fitz

    doc = fitz.open(str(file_path))
    try:
        page_count = doc.page_count
        if page_count <= 0:
            raise ValueError("PDF 文件不包含任何页面")
        meta = doc.metadata or {}
        title = (meta.get("title") or "").strip() or file_path.stem
        author = (meta.get("author") or "").strip()
        page_sizes = []
        for p in doc:
            r = p.rect
            page_sizes.append([round(float(r.width), 1), round(float(r.height), 1)])

        raw_toc = doc.get_toc(simple=True) or []
        toc: list[dict] = []
        for idx, entry in enumerate(raw_toc):
            if len(entry) < 3:
                continue
            lvl, t, pg = entry[0], str(entry[1] or "").strip(), int(entry[2] or 1)
            if not t:
                continue
            toc.append({
                "id": f"toc-{idx}",
                "title": t,
                "level": max(1, min(4, int(lvl))),
                "page": max(1, min(page_count, pg)),
            })
        if not toc:
            toc = _build_page_range_toc(page_count)

        return {
            "title": title,
            "author": author,
            "page_count": page_count,
            "chapter_count": 0,
            "page_sizes": page_sizes,
            "toc": toc,
        }
    finally:
        doc.close()


def _render_pdf_page_png(
    file_path: Path,
    page_num: int,
    out_png: Path,
    target_width: int = 2400,
    theme: str = "light",
) -> Path:
    import fitz
    import numpy as np
    from PIL import Image

    out_png.parent.mkdir(parents=True, exist_ok=True)
    tmp_png = out_png.with_name(f".tmp_{out_png.name}")
    req_w = max(600, min(4200, int(target_width or 2400)))
    doc = fitz.open(str(file_path))
    try:
        if page_num < 1 or page_num > doc.page_count:
            raise ValueError(f"页码超出范围（1–{doc.page_count}）")
        page = doc[page_num - 1]
        _strip_ps_annots_in_memory(page)
        rect = page.rect
        # Exact 1:1 physical Retina pixel rendering so browser performs ZERO bilinear resampling!
        scale = max(1.0, min(6.0, float(req_w) / max(1.0, float(rect.width))))
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        if theme == "dark":
            arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
            out_arr = _apply_twilight_rgb(arr)
            Image.fromarray(out_arr, mode="RGB").save(tmp_png, format="PNG", compress_level=1)
        else:
            pix.save(str(tmp_png))
        tmp_png.replace(out_png)
        return out_png
    finally:
        doc.close()
        if tmp_png.exists():
            try:
                tmp_png.unlink()
            except Exception:
                pass


_PDF_CITATION_RE = re.compile(
    r"(?P<bracket>\[\s*\d{1,3}(?:\s*[,;–\-]\s*\d{1,3})*\s*\])"
    r"|(?P<named>\b(?:Figures?|Figs?\.|Tables?|Tabs?\.|Equations?|Eqs?\.|Theorems?|Thms?\.|Lemmas?|Propositions?|Props?\.|Corollaries|Definitions?|Defs?\.|Algorithms?|Algs?\.|Sections?|Secs?\.)\s*\(?\d+(?:\.\d+)*\)?)",
    re.IGNORECASE,
)


def _rect_overlaps_any(box: tuple[float, float, float, float], existing: list[dict], pad: float = 0.004) -> bool:
    x0, y0, x1, y1 = box
    for item in existing:
        if x0 <= item["x1"] + pad and x1 >= item["x0"] - pad and y0 <= item["y1"] + pad and y1 >= item["y0"] - pad:
            return True
    return False


def _extract_pdf_page_links(doc, page, pw: float, ph: float, lines: list[dict]) -> list[dict]:
    import fitz

    links: list[dict] = []
    embedded_boxes: list[dict] = []

    try:
        raw_links = page.get_links() or []
    except Exception:
        raw_links = []

    resolved_names_cache: dict | None = None

    for lnk in raw_links:
        frm = lnk.get("from")
        if not frm:
            continue
        r = fitz.Rect(frm)
        x0 = max(0.0, min(1.0, float(r.x0) / pw))
        y0 = max(0.0, min(1.0, float(r.y0) / ph))
        x1 = max(0.0, min(1.0, float(r.x1) / pw))
        y1 = max(0.0, min(1.0, float(r.y1) / ph))
        if x1 - x0 < 0.004 or y1 - y0 < 0.004:
            continue
        # Skip huge full-page overlay links
        if (x1 - x0) > 0.85 and (y1 - y0) > 0.5:
            continue

        kind = lnk.get("kind")
        if kind == fitz.LINK_GOTO:
            t_idx = int(lnk.get("page", -1))
            if 0 <= t_idx < doc.page_count:
                t_page = doc[t_idx]
                t_ph = max(1.0, float(t_page.rect.height))
                to_pt = lnk.get("to")
                # PyMuPDF LINK_GOTO `to.y` is already top-down
                ty = max(0.0, min(0.98, float(to_pt.y) / t_ph)) if to_pt is not None else 0.0
                entry = {
                    "kind": "goto",
                    "x0": round(x0, 5),
                    "y0": round(y0, 5),
                    "x1": round(x1, 5),
                    "y1": round(y1, 5),
                    "target_page": t_idx + 1,
                    "target_y": round(ty, 4),
                    "label": f"第 {t_idx + 1} 页",
                }
                links.append(entry)
                embedded_boxes.append(entry)
        elif kind == fitz.LINK_NAMED:
            try:
                t_idx = lnk.get("page")
                to_pt = lnk.get("to")
                dest_name = str(lnk.get("nameddest") or lnk.get("name") or "").strip()
                if (t_idx is None or int(t_idx) < 0) and dest_name:
                    if resolved_names_cache is None:
                        resolved_names_cache = doc.resolve_names() or {}
                    info = resolved_names_cache.get(dest_name)
                    if isinstance(info, dict) and info.get("page") is not None:
                        t_idx = int(info["page"])
                        to_pt = info.get("to")
                if t_idx is not None and 0 <= int(t_idx) < doc.page_count:
                    t_idx = int(t_idx)
                    t_page = doc[t_idx]
                    t_ph = max(1.0, float(t_page.rect.height))
                    # PyMuPDF LINK_NAMED `to.y` is PDF bottom-up (0 = bottom, t_ph = top)
                    if to_pt is not None:
                        raw_y = float(to_pt.y) if hasattr(to_pt, "y") else float(to_pt[1])
                        ty = max(0.0, min(0.98, (t_ph - raw_y) / t_ph))
                    else:
                        ty = 0.0
                    short_dest = dest_name[:32] if dest_name else ""
                    lbl = f"第 {t_idx + 1} 页 · {short_dest}" if short_dest else f"第 {t_idx + 1} 页"
                    entry = {
                        "kind": "goto",
                        "x0": round(x0, 5),
                        "y0": round(y0, 5),
                        "x1": round(x1, 5),
                        "y1": round(y1, 5),
                        "target_page": t_idx + 1,
                        "target_y": round(ty, 4),
                        "label": lbl,
                    }
                    links.append(entry)
                    embedded_boxes.append(entry)
            except Exception:
                pass
        elif kind == fitz.LINK_URI:
            uri = str(lnk.get("uri") or "").strip()
            if uri.startswith(("http://", "https://", "mailto:")):
                entry = {
                    "kind": "uri",
                    "x0": round(x0, 5),
                    "y0": round(y0, 5),
                    "x1": round(x1, 5),
                    "y1": round(y1, 5),
                    "uri": uri,
                    "label": uri[:80],
                }
                links.append(entry)
                embedded_boxes.append(entry)

    # Plain-text citation / figure / table / equation fallback hotspots (skip areas already covered by embedded links)
    for ln in lines:
        txt = ln.get("text") or ""
        tlen = len(txt)
        if tlen < 3:
            continue
        lx0, ly0, lx1, ly1 = float(ln["x0"]), float(ln["y0"]), float(ln["x1"]), float(ln["y1"])
        lw = max(0.001, lx1 - lx0)
        for m in _PDF_CITATION_RE.finditer(txt):
            # Ignore a bibliography entry label right at the start of a line (e.g. "[12] Smith et al...")
            if m.group("bracket") and m.start() <= 1:
                continue
            # Ignore caption headings at the start of a line (e.g. "Figure 3: Overview...")
            if m.group("named") and m.start() <= 1:
                after = txt[m.end() : m.end() + 3]
                if after.startswith((":", ".", "—", "–", "-")):
                    continue
            mx0 = lx0 + (m.start() / tlen) * lw
            mx1 = lx0 + (m.end() / tlen) * lw
            if mx1 - mx0 < 0.008:
                pad_x = (0.008 - (mx1 - mx0)) * 0.5
                mx0 = max(0.0, mx0 - pad_x)
                mx1 = min(1.0, mx1 + pad_x)
            box = (mx0, ly0, mx1, ly1)
            if _rect_overlaps_any(box, embedded_boxes):
                continue
            ref_str = m.group(0).strip()
            links.append({
                "kind": "ref",
                "x0": round(mx0, 5),
                "y0": round(ly0, 5),
                "x1": round(mx1, 5),
                "y1": round(ly1, 5),
                "ref": ref_str,
                "label": f"预览引用 {ref_str}",
            })
            if len(links) >= 240:
                return links

    return links


def _extract_pdf_page_text(file_path: Path, page_num: int) -> dict:
    import fitz

    doc = fitz.open(str(file_path))
    try:
        if page_num < 1 or page_num > doc.page_count:
            raise ValueError(f"页码超出范围（1–{doc.page_count}）")
        page = doc[page_num - 1]
        rect = page.rect
        pw = max(1.0, float(rect.width))
        ph = max(1.0, float(rect.height))

        text_dict = page.get_text("dict", sort=True)
        lines: list[dict] = []
        plain_blocks: list[str] = []

        for blk in text_dict.get("blocks") or []:
            if blk.get("type") != 0:
                continue
            blk_lines: list[str] = []
            for ln in blk.get("lines") or []:
                spans = ln.get("spans") or []
                txt = "".join(str(sp.get("text") or "") for sp in spans)
                txt = re.sub(r"\s+", " ", txt).strip()
                if not txt:
                    continue
                bbox = ln.get("bbox")
                if not bbox or len(bbox) != 4:
                    continue
                x0, y0, x1, y1 = [float(v) for v in bbox]
                nx0 = max(0.0, min(1.0, x0 / pw))
                ny0 = max(0.0, min(1.0, y0 / ph))
                nx1 = max(0.0, min(1.0, x1 / pw))
                ny1 = max(0.0, min(1.0, y1 / ph))
                if nx1 <= nx0 or ny1 <= ny0:
                    continue
                lines.append({
                    "x0": round(nx0, 5),
                    "y0": round(ny0, 5),
                    "x1": round(nx1, 5),
                    "y1": round(ny1, 5),
                    "text": txt,
                })
                blk_lines.append(txt)
            if blk_lines:
                plain_blocks.append(" ".join(blk_lines))

        raw_words = page.get_text("words", sort=True) or []
        words: list[list] = []
        for w in raw_words:
            if len(w) < 5:
                continue
            wtxt = str(w[4] or "").strip()
            if not wtxt:
                continue
            wx0 = max(0.0, min(1.0, float(w[0]) / pw))
            wy0 = max(0.0, min(1.0, float(w[1]) / ph))
            wx1 = max(0.0, min(1.0, float(w[2]) / pw))
            wy1 = max(0.0, min(1.0, float(w[3]) / ph))
            if wx1 <= wx0 or wy1 <= wy0:
                continue
            words.append([
                round(wx0, 5),
                round(wy0, 5),
                round(wx1, 5),
                round(wy1, 5),
                wtxt,
            ])

        links = _extract_pdf_page_links(doc, page, pw, ph, lines)

        return {
            "page": page_num,
            "width": round(pw, 1),
            "height": round(ph, 1),
            "lines": lines,
            "words": words,
            "links": links,
            "links_v": 6,
            "plain_text": "\n\n".join(plain_blocks).strip(),
        }
    finally:
        doc.close()


# ---------------------------------------------------------------------------
# EPUB Engine (Pure Python stdlib zipfile + ElementTree + BeautifulSoup)
# ---------------------------------------------------------------------------

def _strip_ns(tag: str) -> str:
    return tag.split("}", 1)[-1].lower() if "}" in tag else tag.lower()


def _zip_norm(base_dir: str, rel_href: str) -> str:
    clean_href = rel_href.split("#", 1)[0].split("?", 1)[0]
    from urllib.parse import unquote
    clean_href = unquote(clean_href).strip()
    if not clean_href:
        return ""
    joined = posixpath.join(base_dir, clean_href) if base_dir else clean_href
    return posixpath.normpath(joined).lstrip("/")


def _epub_parse_structure(file_path: Path) -> dict:
    with zipfile.ZipFile(str(file_path), "r") as zf:
        names = set(zf.namelist())
        opf_path = ""
        if "META-INF/container.xml" in names:
            c_root = ET.fromstring(zf.read("META-INF/container.xml"))
            for el in c_root.iter():
                if _strip_ns(el.tag) == "rootfile" and el.attrib.get("full-path"):
                    opf_path = el.attrib["full-path"].strip().lstrip("/")
                    break
        if not opf_path:
            opf_path = next((n for n in zf.namelist() if n.lower().endswith(".opf")), "")
        if not opf_path or opf_path not in names:
            raise ValueError("无效的 EPUB 文件（缺少 OPF 清单）")

        opf_dir = posixpath.dirname(opf_path)
        opf_root = ET.fromstring(zf.read(opf_path))

        title = ""
        author = ""
        manifest: dict[str, dict] = {}
        spine_ids: list[str] = []
        ncx_id = ""
        nav_href = ""

        for el in opf_root.iter():
            tag = _strip_ns(el.tag)
            if tag == "title" and not title and el.text and el.text.strip():
                title = el.text.strip()
            elif tag == "creator" and not author and el.text and el.text.strip():
                author = el.text.strip()
            elif tag == "item":
                iid = el.attrib.get("id") or ""
                href = el.attrib.get("href") or ""
                mtype = (el.attrib.get("media-type") or "").lower()
                props = (el.attrib.get("properties") or "").lower()
                if iid and href:
                    zpath = _zip_norm(opf_dir, href)
                    manifest[iid] = {"href": zpath, "media_type": mtype, "properties": props}
                    if "nav" in props.split():
                        nav_href = zpath
            elif tag == "spine":
                if el.attrib.get("toc"):
                    ncx_id = el.attrib["toc"]
            elif tag == "itemref":
                idref = el.attrib.get("idref") or ""
                if idref:
                    spine_ids.append(idref)

        chapters: list[dict] = []
        href_to_ch_idx: dict[str, int] = {}
        for idref in spine_ids:
            m = manifest.get(idref)
            if not m:
                continue
            zpath = m["href"]
            if zpath not in names:
                continue
            idx = len(chapters)
            chapters.append({"index": idx, "path": zpath, "title": f"Section {idx + 1}"})
            href_to_ch_idx[zpath] = idx
            href_to_ch_idx[zpath.lower()] = idx

        if not chapters:
            raise ValueError("EPUB 中未找到可阅读的章节内容")

        toc: list[dict] = []

        # 1. Try EPUB 3 Nav Document
        if nav_href and nav_href in names:
            try:
                nav_dir = posixpath.dirname(nav_href)
                nav_soup = BeautifulSoup(zf.read(nav_href), "html.parser")
                toc_nav = None
                for nav in nav_soup.find_all("nav"):
                    ep_type = (nav.get("epub:type") or nav.get("type") or nav.get("role") or "").lower()
                    if "toc" in ep_type:
                        toc_nav = nav
                        break
                if toc_nav is None:
                    toc_nav = nav_soup.find("nav")
                if toc_nav is not None:
                    def walk_ol(ol_el, level: int):
                        for li in ol_el.find_all("li", recursive=False):
                            a = li.find("a", href=True)
                            if a:
                                lbl = re.sub(r"\s+", " ", a.get_text(" ", strip=True)).strip()
                                raw_href = a["href"].strip()
                                anchor = raw_href.split("#", 1)[1] if "#" in raw_href else ""
                                ztarget = _zip_norm(nav_dir, raw_href)
                                ch_idx = href_to_ch_idx.get(ztarget, href_to_ch_idx.get(ztarget.lower()))
                                if lbl and ch_idx is not None:
                                    toc.append({
                                        "id": f"epub-{len(toc)}",
                                        "title": lbl,
                                        "level": min(level, 4),
                                        "chapter_idx": ch_idx,
                                        "anchor": anchor,
                                    })
                                    if chapters[ch_idx]["title"].startswith("Section "):
                                        chapters[ch_idx]["title"] = lbl
                            sub_ol = li.find(["ol", "ul"], recursive=False)
                            if sub_ol:
                                walk_ol(sub_ol, level + 1)
                    top_ol = toc_nav.find(["ol", "ul"])
                    if top_ol:
                        walk_ol(top_ol, 1)
            except Exception:
                toc = []

        # 2. Fallback to EPUB 2 NCX
        if not toc:
            ncx_path = ""
            if ncx_id and ncx_id in manifest:
                ncx_path = manifest[ncx_id]["href"]
            if not ncx_path:
                for m in manifest.values():
                    if "ncx" in m["media_type"] or m["href"].lower().endswith(".ncx"):
                        ncx_path = m["href"]
                        break
            if ncx_path and ncx_path in names:
                try:
                    ncx_dir = posixpath.dirname(ncx_path)
                    ncx_root = ET.fromstring(zf.read(ncx_path))

                    def walk_np(parent_el, level: int):
                        for child in list(parent_el):
                            if _strip_ns(child.tag) != "navpoint":
                                continue
                            lbl = ""
                            src = ""
                            for sub in list(child):
                                stag = _strip_ns(sub.tag)
                                if stag == "navlabel":
                                    for t_el in sub.iter():
                                        if _strip_ns(t_el.tag) == "text" and t_el.text:
                                            lbl = re.sub(r"\s+", " ", t_el.text).strip()
                                            break
                                elif stag == "content":
                                    src = (sub.attrib.get("src") or "").strip()
                            if lbl and src:
                                anchor = src.split("#", 1)[1] if "#" in src else ""
                                ztarget = _zip_norm(ncx_dir, src)
                                ch_idx = href_to_ch_idx.get(ztarget, href_to_ch_idx.get(ztarget.lower()))
                                if ch_idx is not None:
                                    toc.append({
                                        "id": f"epub-{len(toc)}",
                                        "title": lbl,
                                        "level": min(level, 4),
                                        "chapter_idx": ch_idx,
                                        "anchor": anchor,
                                    })
                                    if chapters[ch_idx]["title"].startswith("Section "):
                                        chapters[ch_idx]["title"] = lbl
                            walk_np(child, level + 1)

                    for el in ncx_root.iter():
                        if _strip_ns(el.tag) == "navmap":
                            walk_np(el, 1)
                            break
                except Exception:
                    toc = []

        # 3. Fallback to spine items
        if not toc:
            for ch in chapters:
                toc.append({
                    "id": f"epub-{ch['index']}",
                    "title": ch["title"],
                    "level": 1,
                    "chapter_idx": ch["index"],
                    "anchor": "",
                })

        return {
            "title": title or file_path.stem,
            "author": author,
            "page_count": 0,
            "chapter_count": len(chapters),
            "page_sizes": [],
            "chapters": chapters,
            "toc": toc,
        }


def _sanitize_html_body(soup: BeautifulSoup, body, base_dir: str, book_id: str, *, asset_prefix: str = "") -> tuple[str, str, str]:
    """Sanitize an HTML/XHTML body element into clean editorial HTML + plain text, rewriting images."""
    ch_heading = ""
    h_el = body.find(["h1", "h2", "h3"])
    if h_el:
        ch_heading = re.sub(r"\s+", " ", h_el.get_text(" ", strip=True)).strip()

    for bad in body.find_all(["script", "style", "iframe", "form", "object", "embed", "noscript"]):
        bad.decompose()

    # Preserve legacy <a name="..."> anchors as id="..."
    for a in body.find_all("a"):
        nm = (a.get("name") or "").strip()
        if nm and not a.get("id"):
            a["id"] = nm

    # Rewrite <img> and SVG <image> sources to local /api/books/{book_id}/asset/{path}
    for img in body.find_all("img"):
        src = (img.get("src") or "").strip()
        if not src:
            img.decompose()
            continue
        if not src.startswith(("http://", "https://", "data:", "/")):
            ztarget = _zip_norm(base_dir, src)
            if asset_prefix and not ztarget.startswith(asset_prefix):
                ztarget = posixpath.join(asset_prefix, ztarget).lstrip("/")
            img["src"] = f"/api/books/{quote(book_id)}/asset/{quote(ztarget, safe='/')}"
        img["loading"] = "lazy"
        for attr in ("width", "height", "style"):
            if attr in img.attrs:
                del img.attrs[attr]

    for svg_img in body.find_all("image"):
        href = (svg_img.get("xlink:href") or svg_img.get("href") or "").strip()
        if href and not href.startswith(("http://", "https://", "data:", "/")):
            ztarget = _zip_norm(base_dir, href)
            local_url = f"/api/books/{quote(book_id)}/asset/{quote(ztarget, safe='/')}"
            parent_svg = svg_img.find_parent("svg")
            if parent_svg is not None:
                new_img = soup.new_tag("img", src=local_url, loading="lazy")
                parent_svg.replace_with(new_img)

    # Strip inline style/class clutter and external script handlers
    for el in body.find_all(True):
        keep_attrs = {}
        if el.get("id"):
            keep_attrs["id"] = el.get("id")
        if el.name == "img":
            for k in ("src", "alt", "loading"):
                if el.get(k):
                    keep_attrs[k] = el.get(k)
        elif el.name == "a":
            href = (el.get("href") or "").strip()
            if href.startswith(("http://", "https://")):
                keep_attrs["href"] = href
                keep_attrs["target"] = "_blank"
                keep_attrs["rel"] = "noopener noreferrer"
            elif href.startswith("#"):
                keep_attrs["href"] = href
        elif el.name in ("td", "th"):
            for k in ("colspan", "rowspan"):
                if el.get(k):
                    keep_attrs[k] = el.get(k)
        el.attrs = keep_attrs

    inner_html = body.decode_contents().strip()
    plain_text = re.sub(r"\n{3,}", "\n\n", body.get_text("\n", strip=True)).strip()
    return inner_html, plain_text, ch_heading


def _sanitize_epub_chapter_html(raw_bytes: bytes, chapter_zpath: str, book_id: str) -> tuple[str, str, str]:
    """Sanitize EPUB XHTML chapter into clean editorial HTML + plain text while rewriting embedded images."""
    soup = BeautifulSoup(raw_bytes, "html.parser")
    body = soup.body or soup
    ch_dir = posixpath.dirname(chapter_zpath)
    return _sanitize_html_body(soup, body, ch_dir, book_id)


# ---------------------------------------------------------------------------
# FB2 Engine (FictionBook 2.0 XML: .fb2 & .fb2.zip)
# ---------------------------------------------------------------------------

def _fb2_get_attr_local(el, local_name: str) -> str:
    for k, v in (el.attrib or {}).items():
        if _strip_ns(k) == local_name and v:
            return str(v).strip()
    return ""


def _fb2_parse_xml(raw_bytes: bytes):
    """Parse FB2 XML robustly, handling encoding declarations and minor real-world XML errors."""
    try:
        from lxml import etree as lxml_etree  # type: ignore

        parser = lxml_etree.XMLParser(recover=True, huge_tree=True, resolve_entities=False)
        root = lxml_etree.fromstring(raw_bytes, parser=parser)
        if root is not None:
            return root
    except Exception:
        pass

    try:
        return ET.fromstring(raw_bytes)
    except ET.ParseError:
        cleaned = re.sub(rb"[\x00-\x08\x0b\x0c\x0e-\x1f]", b"", raw_bytes)
        return ET.fromstring(cleaned)


def _fb2_text_clean(el) -> str:
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def _fb2_resolve_img_url(href: str, bin_map: dict[str, str]) -> str:
    ref = (href or "").strip()
    if ref.startswith("#"):
        ref = ref[1:]
    if not ref:
        return ""
    return bin_map.get(ref) or bin_map.get(ref.lower()) or ""


def _fb2_inline_html(el, bin_map: dict[str, str]) -> str:
    """Render inline content of an FB2 element (text + children + tails) to safe HTML."""
    parts: list[str] = []
    if el.text:
        parts.append(html_lib.escape(el.text))
    for child in list(el):
        tag = _strip_ns(child.tag)
        inner = _fb2_inline_html(child, bin_map)
        if tag == "emphasis":
            parts.append(f"<em>{inner}</em>")
        elif tag == "strong":
            parts.append(f"<strong>{inner}</strong>")
        elif tag == "strikethrough":
            parts.append(f"<del>{inner}</del>")
        elif tag == "sub":
            parts.append(f"<sub>{inner}</sub>")
        elif tag == "sup":
            parts.append(f"<sup>{inner}</sup>")
        elif tag == "code":
            parts.append(f"<code>{inner}</code>")
        elif tag == "a":
            href = _fb2_get_attr_local(child, "href")
            if href.startswith(("http://", "https://")):
                parts.append(
                    f'<a href="{html_lib.escape(href)}" target="_blank" rel="noopener noreferrer">{inner}</a>'
                )
            elif href.startswith("#"):
                parts.append(f'<a href="{html_lib.escape(href)}">{inner}</a>')
            else:
                parts.append(inner)
        elif tag == "image":
            src = _fb2_resolve_img_url(_fb2_get_attr_local(child, "href"), bin_map)
            if src:
                alt = html_lib.escape(_fb2_get_attr_local(child, "alt"))
                parts.append(f'<img src="{html_lib.escape(src)}" alt="{alt}" loading="lazy" />')
        else:
            parts.append(inner)
        if child.tail:
            parts.append(html_lib.escape(child.tail))
    return "".join(parts)


def _fb2_title_text(title_el) -> str:
    lines: list[str] = []
    for child in list(title_el):
        t = _fb2_text_clean(child)
        if t:
            lines.append(t)
    if not lines:
        t = _fb2_text_clean(title_el)
        if t:
            lines.append(t)
    return " — ".join(lines).strip()


def _fb2_block_html(el, bin_map: dict[str, str], heading_level: int = 2) -> str:
    tag = _strip_ns(el.tag)
    el_id = (el.attrib.get("id") or "").strip() if hasattr(el, "attrib") else ""
    id_attr = f' id="{html_lib.escape(el_id)}"' if el_id else ""

    if tag == "title":
        hl = max(1, min(4, heading_level))
        chunks = []
        for child in list(el):
            ctag = _strip_ns(child.tag)
            if ctag == "p":
                c_html = _fb2_inline_html(child, bin_map).strip()
                if c_html:
                    chunks.append(c_html)
            elif ctag == "empty-line":
                continue
        if not chunks:
            raw_t = _fb2_inline_html(el, bin_map).strip()
            if raw_t:
                chunks.append(raw_t)
        if not chunks:
            return ""
        return f"<h{hl}{id_attr}>{'<br/>'.join(chunks)}</h{hl}>"

    if tag == "subtitle":
        inner = _fb2_inline_html(el, bin_map).strip()
        return f"<h4{id_attr}>{inner}</h4>" if inner else ""

    if tag == "p":
        inner = _fb2_inline_html(el, bin_map).strip()
        return f"<p{id_attr}>{inner}</p>" if inner else ""

    if tag == "empty-line":
        return "<p>&nbsp;</p>"

    if tag == "text-author":
        inner = _fb2_inline_html(el, bin_map).strip()
        return f"<p{id_attr}><em>— {inner}</em></p>" if inner else ""

    if tag in ("epigraph", "cite", "annotation"):
        inner_blocks = [_fb2_block_html(c, bin_map, heading_level=min(4, heading_level + 1)) for c in list(el)]
        inner_blocks = [b for b in inner_blocks if b]
        return f"<blockquote{id_attr}>\n" + "\n".join(inner_blocks) + "\n</blockquote>" if inner_blocks else ""

    if tag == "poem":
        poem_parts: list[str] = []
        for child in list(el):
            ctag = _strip_ns(child.tag)
            if ctag == "stanza":
                verses = []
                for v in list(child):
                    vtag = _strip_ns(v.tag)
                    if vtag == "v":
                        vh = _fb2_inline_html(v, bin_map).strip()
                        if vh:
                            verses.append(vh)
                    elif vtag == "title":
                        th = _fb2_block_html(v, bin_map, heading_level=4)
                        if th:
                            poem_parts.append(th)
                if verses:
                    poem_parts.append("<p>" + "<br/>".join(verses) + "</p>")
            else:
                bh = _fb2_block_html(child, bin_map, heading_level=4)
                if bh:
                    poem_parts.append(bh)
        return f"<blockquote{id_attr}>\n" + "\n".join(poem_parts) + "\n</blockquote>" if poem_parts else ""

    if tag == "image":
        src = _fb2_resolve_img_url(_fb2_get_attr_local(el, "href"), bin_map)
        if not src:
            return ""
        alt = html_lib.escape(_fb2_get_attr_local(el, "alt"))
        return f'<figure{id_attr}><img src="{html_lib.escape(src)}" alt="{alt}" loading="lazy" /></figure>'

    if tag == "table":
        rows_html: list[str] = []
        for tr in list(el):
            if _strip_ns(tr.tag) != "tr":
                continue
            cells_html: list[str] = []
            for cell in list(tr):
                ctag = _strip_ns(cell.tag)
                if ctag not in ("td", "th"):
                    continue
                attrs = ""
                if cell.attrib.get("colspan"):
                    attrs += f' colspan="{html_lib.escape(str(cell.attrib["colspan"]))}"'
                if cell.attrib.get("rowspan"):
                    attrs += f' rowspan="{html_lib.escape(str(cell.attrib["rowspan"]))}"'
                cells_html.append(f"<{ctag}{attrs}>{_fb2_inline_html(cell, bin_map)}</{ctag}>")
            if cells_html:
                rows_html.append("<tr>" + "".join(cells_html) + "</tr>")
        return f"<table{id_attr}>" + "".join(rows_html) + "</table>" if rows_html else ""

    if tag == "section":
        sec_blocks = [_fb2_block_html(c, bin_map, heading_level=min(4, heading_level + 1)) for c in list(el)]
        sec_blocks = [b for b in sec_blocks if b]
        if not sec_blocks:
            return ""
        if id_attr:
            return f"<div{id_attr}>\n" + "\n".join(sec_blocks) + "\n</div>"
        return "\n".join(sec_blocks)

    inner = _fb2_inline_html(el, bin_map).strip()
    return f"<p{id_attr}>{inner}</p>" if inner else ""


def _fb2_render_section_with_toc(
    sec_el,
    bin_map: dict[str, str],
    chapter_idx: int,
    base_level: int,
    toc_out: list[dict],
    anchor_counter: list[int],
    add_self_toc: bool = False,
) -> tuple[str, str]:
    """Render an FB2 <section> (and any nested subsections) into HTML, registering nested TOC anchors."""
    parts: list[str] = []
    sec_title = ""
    sec_id = (sec_el.attrib.get("id") or "").strip() if hasattr(sec_el, "attrib") else ""
    heading_anchor = sec_id

    for child in list(sec_el):
        ctag = _strip_ns(child.tag)
        if ctag == "title":
            sec_title = _fb2_title_text(child)
            if add_self_toc and sec_title:
                if not heading_anchor:
                    anchor_counter[0] += 1
                    heading_anchor = f"fb2-sec-{anchor_counter[0]}"
                toc_out.append({
                    "id": f"fb2-{len(toc_out)}",
                    "title": sec_title,
                    "level": min(4, max(1, base_level)),
                    "chapter_idx": chapter_idx,
                    "anchor": heading_anchor,
                })
            h_html = _fb2_block_html(child, bin_map, heading_level=min(4, max(2, base_level + 1)))
            if h_html and heading_anchor and ' id="' not in h_html[:40]:
                h_html = re.sub(r"^<(h[1-4])", rf'<\1 id="{html_lib.escape(heading_anchor)}"', h_html, count=1)
            if h_html:
                parts.append(h_html)
        elif ctag == "section":
            sub_html, _ = _fb2_render_section_with_toc(
                child,
                bin_map,
                chapter_idx=chapter_idx,
                base_level=base_level + 1,
                toc_out=toc_out,
                anchor_counter=anchor_counter,
                add_self_toc=True,
            )
            if sub_html:
                parts.append(sub_html)
        else:
            bh = _fb2_block_html(child, bin_map, heading_level=min(4, base_level + 1))
            if bh:
                # Avoid consecutive empty-line spacers
                if bh == "<p>&nbsp;</p>" and parts and parts[-1] == "<p>&nbsp;</p>":
                    continue
                parts.append(bh)

    html_out = "\n".join(parts).strip()
    if sec_id and html_out and f'id="{html_lib.escape(sec_id)}"' not in html_out:
        html_out = f'<div id="{html_lib.escape(sec_id)}">\n{html_out}\n</div>'
    return html_out, sec_title


def _save_chapter_json(chapters_dir: Path, idx: int, title: str, body_html: str) -> dict:
    soup = BeautifulSoup(body_html, "html.parser")
    plain_text = re.sub(r"\n{3,}", "\n\n", soup.get_text("\n", strip=True)).strip()
    rel_path = f"chapters/ch_{idx}.json"
    out_p = chapters_dir / f"ch_{idx}.json"
    payload = {
        "title": title,
        "body_html": body_html,
        "plain_text": plain_text,
    }
    tmp = out_p.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    tmp.replace(out_p)
    return {"index": idx, "path": rel_path, "title": title}


def _fb2_parse_and_cache(file_path: Path, book_id: str, bdir: Path) -> dict:
    """Parse an FB2 (.fb2 or .fb2.zip) book, extract binaries & chapters, and build multi-level TOC."""
    if file_path.name.lower().endswith(".zip"):
        with zipfile.ZipFile(str(file_path), "r") as zf:
            fb2_name = next((n for n in zf.namelist() if n.lower().endswith(".fb2") and not n.endswith("/")), "")
            if not fb2_name:
                raise ValueError("ZIP 压缩包中未找到 .fb2 电子书文件")
            raw_bytes = zf.read(fb2_name)
    else:
        raw_bytes = file_path.read_bytes()

    if not raw_bytes.strip():
        raise ValueError("FB2 文件内容为空")

    try:
        root = _fb2_parse_xml(raw_bytes)
    except Exception as exc:
        raise ValueError(f"无法解析 FB2 XML 文件：{exc}") from exc

    # 1. Extract metadata from <description><title-info>
    title = ""
    authors: list[str] = []
    cover_href = ""
    annotation_el = None

    title_info = None
    for el in root.iter():
        if _strip_ns(el.tag) == "title-info":
            title_info = el
            break

    if title_info is not None:
        for child in list(title_info):
            ctag = _strip_ns(child.tag)
            if ctag == "book-title" and not title:
                title = _fb2_text_clean(child)
            elif ctag == "author":
                fn = mn = ln = nick = ""
                for ac in list(child):
                    atag = _strip_ns(ac.tag)
                    val = _fb2_text_clean(ac)
                    if atag == "first-name":
                        fn = val
                    elif atag == "middle-name":
                        mn = val
                    elif atag == "last-name":
                        ln = val
                    elif atag == "nickname":
                        nick = val
                full_name = " ".join(p for p in (fn, mn, ln) if p).strip() or nick
                if full_name:
                    authors.append(full_name)
            elif ctag == "coverpage" and not cover_href:
                for ic in child.iter():
                    if _strip_ns(ic.tag) == "image":
                        cover_href = _fb2_get_attr_local(ic, "href")
                        if cover_href:
                            break
            elif ctag == "annotation" and annotation_el is None:
                annotation_el = child

    author = ", ".join(authors)

    # 2. Extract embedded <binary> assets to book_dir/assets/
    assets_dir = bdir / "assets"
    if assets_dir.exists():
        shutil.rmtree(assets_dir, ignore_errors=True)
    assets_dir.mkdir(parents=True, exist_ok=True)
    bin_map: dict[str, str] = {}
    ext_by_ctype = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/gif": ".gif",
        "image/webp": ".webp",
        "image/svg+xml": ".svg",
    }

    bin_idx = 0
    for el in root.iter():
        if _strip_ns(el.tag) != "binary":
            continue
        bid = (el.attrib.get("id") or "").strip() if hasattr(el, "attrib") else ""
        if not bid:
            continue
        b64_text = re.sub(r"\s+", "", "".join(el.itertext()))
        if not b64_text:
            continue
        try:
            raw_img = base64.b64decode(b64_text)
        except Exception:
            continue
        ctype = (el.attrib.get("content-type") or "image/jpeg").strip().lower()
        safe_name = re.sub(r"[^A-Za-z0-9._\-]", "_", bid).lstrip(".")
        if not safe_name:
            bin_idx += 1
            safe_name = f"bin_{bin_idx}"
        if "." not in safe_name:
            safe_name += ext_by_ctype.get(ctype, ".jpg")
        (assets_dir / safe_name).write_bytes(raw_img)
        url = f"/api/books/{quote(book_id)}/asset/{quote(safe_name, safe='/')}"
        bin_map[bid] = url
        bin_map[bid.lower()] = url

    # 3. Extract bodies & sections into chapter JSON files
    chapters_dir = bdir / "chapters"
    if chapters_dir.exists():
        shutil.rmtree(chapters_dir, ignore_errors=True)
    chapters_dir.mkdir(parents=True, exist_ok=True)

    bodies = [c for c in list(root) if _strip_ns(c.tag) == "body"]
    if not bodies:
        raise ValueError("FB2 文件中未找到正文 <body> 内容")

    main_body = bodies[0]
    extra_bodies = bodies[1:]

    chapters: list[dict] = []
    toc: list[dict] = []
    anchor_counter = [0]

    # Build optional front-matter (cover + annotation + body-level epigraphs)
    front_parts: list[str] = []
    cover_url = _fb2_resolve_img_url(cover_href, bin_map)
    if cover_url:
        front_parts.append(f'<figure><img src="{html_lib.escape(cover_url)}" alt="Cover" loading="lazy" /></figure>')
    if title:
        front_parts.append(f"<h1>{html_lib.escape(title)}</h1>")
    if author:
        front_parts.append(f"<p><em>{html_lib.escape(author)}</em></p>")
    if annotation_el is not None:
        ann_html = _fb2_block_html(annotation_el, bin_map, heading_level=3)
        if ann_html:
            front_parts.append(ann_html)

    direct_sections: list = []
    body_preamble: list[str] = []
    for child in list(main_body):
        ctag = _strip_ns(child.tag)
        if ctag == "section":
            direct_sections.append(child)
        elif ctag == "title":
            t_txt = _fb2_title_text(child)
            if t_txt and t_txt.lower() != title.lower():
                body_preamble.append(_fb2_block_html(child, bin_map, heading_level=2))
        else:
            bh = _fb2_block_html(child, bin_map, heading_level=3)
            if bh:
                body_preamble.append(bh)

    if direct_sections:
        if front_parts or body_preamble:
            intro_html = "\n".join(front_parts + body_preamble).strip()
            if cover_url or annotation_el is not None or body_preamble:
                idx = len(chapters)
                ch_title = title or "封面与简介"
                chapters.append(_save_chapter_json(chapters_dir, idx, ch_title, intro_html))
                toc.append({
                    "id": f"fb2-{len(toc)}",
                    "title": ch_title,
                    "level": 1,
                    "chapter_idx": idx,
                    "anchor": "",
                })

        def emit_section_unit(sec, level: int):
            sub_secs = [c for c in list(sec) if _strip_ns(c.tag) == "section"]
            sec_text_len = len("".join(sec.itertext()))
            # If this top-level section is a large Part container with multiple child chapters, split at child sections
            if level == 1 and len(sub_secs) >= 2 and sec_text_len > 25000:
                part_title = ""
                part_intro_parts: list[str] = []
                for c in list(sec):
                    ctag = _strip_ns(c.tag)
                    if ctag == "section":
                        continue
                    if ctag == "title":
                        part_title = _fb2_title_text(c)
                        h = _fb2_block_html(c, bin_map, heading_level=2)
                        if h:
                            part_intro_parts.append(h)
                    else:
                        bh = _fb2_block_html(c, bin_map, heading_level=3)
                        if bh:
                            part_intro_parts.append(bh)
                part_ch_idx = len(chapters)
                if part_intro_parts:
                    p_title = part_title or f"Part {part_ch_idx + 1}"
                    chapters.append(_save_chapter_json(chapters_dir, part_ch_idx, p_title, "\n".join(part_intro_parts)))
                    toc.append({
                        "id": f"fb2-{len(toc)}",
                        "title": p_title,
                        "level": 1,
                        "chapter_idx": part_ch_idx,
                        "anchor": "",
                    })
                elif part_title:
                    toc.append({
                        "id": f"fb2-{len(toc)}",
                        "title": part_title,
                        "level": 1,
                        "chapter_idx": part_ch_idx,
                        "anchor": "",
                    })
                for sub in sub_secs:
                    emit_section_unit(sub, level + 1)
                return

            ch_idx = len(chapters)
            toc_insert_pos = len(toc)
            ch_html, ch_title = _fb2_render_section_with_toc(
                sec,
                bin_map,
                chapter_idx=ch_idx,
                base_level=level,
                toc_out=toc,
                anchor_counter=anchor_counter,
                add_self_toc=False,
            )
            if not ch_html.strip():
                return
            disp_title = ch_title or f"Section {ch_idx + 1}"
            chapters.append(_save_chapter_json(chapters_dir, ch_idx, disp_title, ch_html))
            toc.insert(toc_insert_pos, {
                "id": f"fb2-ch-{ch_idx}",
                "title": disp_title,
                "level": min(4, max(1, level)),
                "chapter_idx": ch_idx,
                "anchor": "",
            })

        for sec in direct_sections:
            emit_section_unit(sec, 1)
    else:
        all_html = "\n".join(front_parts + body_preamble).strip()
        if all_html:
            ch_title = title or _strip_book_stem(file_path.name)
            chapters.append(_save_chapter_json(chapters_dir, 0, ch_title, all_html))
            toc.append({
                "id": "fb2-0",
                "title": ch_title,
                "level": 1,
                "chapter_idx": 0,
                "anchor": "",
            })

    # Secondary bodies (e.g. <body name="notes"> footnotes/comments)
    for eb in extra_bodies:
        eb_name = (eb.attrib.get("name") or "").strip() if hasattr(eb, "attrib") else ""
        eb_parts: list[str] = []
        eb_title = ""
        for child in list(eb):
            ctag = _strip_ns(child.tag)
            if ctag == "title" and not eb_title:
                eb_title = _fb2_title_text(child)
            bh = _fb2_block_html(child, bin_map, heading_level=2)
            if bh:
                eb_parts.append(bh)
        if eb_parts:
            idx = len(chapters)
            disp = eb_title or ("注释" if eb_name.lower() == "notes" else (eb_name or f"附录 {idx + 1}"))
            chapters.append(_save_chapter_json(chapters_dir, idx, disp, "\n".join(eb_parts)))
            toc.append({
                "id": f"fb2-extra-{idx}",
                "title": disp,
                "level": 1,
                "chapter_idx": idx,
                "anchor": "",
            })

    if not chapters:
        raise ValueError("FB2 文件中未提取到可阅读章节")

    return {
        "title": title or _strip_book_stem(file_path.name),
        "author": author,
        "render_mode": "chapter",
        "content_source": "chapters",
        "page_count": 0,
        "chapter_count": len(chapters),
        "page_sizes": [],
        "chapters": chapters,
        "toc": toc,
    }


# ---------------------------------------------------------------------------
# MOBI / AZW / AZW3 / KF8 / PRC / AWZ Engine (via mobi / KindleUnpack)
# ---------------------------------------------------------------------------

def _parse_mobi7_ncx(ncx_path: Path) -> list[tuple[str, int, str]]:
    """Parse mobi7/toc.ncx into [(title, level, anchor_id), ...]."""
    if not ncx_path.is_file():
        return []
    entries: list[tuple[str, int, str]] = []
    try:
        ncx_root = ET.fromstring(ncx_path.read_bytes())

        def walk_np(parent_el, level: int):
            for child in list(parent_el):
                if _strip_ns(child.tag) != "navpoint":
                    continue
                lbl = ""
                src = ""
                for sub in list(child):
                    stag = _strip_ns(sub.tag)
                    if stag == "navlabel":
                        for t_el in sub.iter():
                            if _strip_ns(t_el.tag) == "text" and t_el.text:
                                lbl = re.sub(r"\s+", " ", t_el.text).strip()
                                break
                    elif stag == "content":
                        src = (sub.attrib.get("src") or "").strip()
                if lbl:
                    anchor = src.split("#", 1)[1] if "#" in src else ""
                    entries.append((lbl, min(4, level), anchor))
                walk_np(child, level + 1)

        for el in ncx_root.iter():
            if _strip_ns(el.tag) == "navmap":
                walk_np(el, 1)
                break
    except Exception:
        return []
    return entries


def _parse_mobi7_opf_meta(opf_path: Path) -> tuple[str, str]:
    if not opf_path.is_file():
        return "", ""
    title = ""
    author = ""
    try:
        root = ET.fromstring(opf_path.read_bytes())
        for el in root.iter():
            tag = _strip_ns(el.tag)
            if tag == "title" and not title and el.text and el.text.strip():
                title = el.text.strip()
            elif tag == "creator" and not author and el.text and el.text.strip():
                author = el.text.strip()
    except Exception:
        pass
    return title, author


def _is_mobi_pagebreak_node(node) -> bool:
    name = (getattr(node, "name", None) or "").lower()
    if name in ("mbp:pagebreak", "pagebreak"):
        return True
    if name == "hr":
        cls = " ".join(node.get("class") or []).lower() if hasattr(node, "get") else ""
        if "pagebreak" in cls:
            return True
    return False


def _extract_node_ids(node) -> set[str]:
    ids: set[str] = set()
    if not hasattr(node, "get"):
        return ids
    for attr in ("id", "name"):
        v = (node.get(attr) or "").strip()
        if v:
            ids.add(v)
    if hasattr(node, "find_all"):
        for sub in node.find_all(True):
            for attr in ("id", "name"):
                v = (sub.get(attr) or "").strip()
                if v:
                    ids.add(v)
    return ids


def _mobi7_parse_html_and_cache(html_path: Path, book_id: str, bdir: Path, orig_file_path: Path) -> dict:
    """Convert unpacked mobi7/book.html + toc.ncx + Images/ into cached chapters + assets."""
    mobi7_dir = html_path.parent
    title, author = _parse_mobi7_opf_meta(mobi7_dir / "content.opf")
    ncx_entries = _parse_mobi7_ncx(mobi7_dir / "toc.ncx")

    # Copy images / media assets to book_dir/assets/
    assets_dir = bdir / "assets"
    if assets_dir.exists():
        shutil.rmtree(assets_dir, ignore_errors=True)
    assets_dir.mkdir(parents=True, exist_ok=True)
    media_exts = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp"}
    for sub in mobi7_dir.rglob("*"):
        if sub.is_file() and sub.suffix.lower() in media_exts:
            rel = sub.relative_to(mobi7_dir)
            dest = assets_dir / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(sub, dest)

    raw_bytes = html_path.read_bytes()
    soup = BeautifulSoup(raw_bytes, "html.parser")
    if not title and soup.title and soup.title.string:
        title = re.sub(r"\s+", " ", soup.title.string).strip()

    body = soup.body or soup
    # Unwrap top-level single layout wrapper <div>s so we can split at block/chapter level
    for _ in range(4):
        real_children = [c for c in list(body.children) if getattr(c, "name", None) or str(c).strip()]
        if len(real_children) == 1 and getattr(real_children[0], "name", None) in ("div", "section", "main", "article"):
            body = real_children[0]
        else:
            break

    blocks = [c for c in list(body.children) if getattr(c, "name", None) or str(c).strip()]

    # Determine split strategy
    split_indices: set[int] = set()
    block_ids_list = [_extract_node_ids(b) for b in blocks]

    # Strategy 1: Top-level NCX anchors present in body blocks
    if ncx_entries:
        min_lvl = min(lvl for _, lvl, _ in ncx_entries)
        top_anchors = {anc for _, lvl, anc in ncx_entries if lvl == min_lvl and anc}
        all_anchors = {anc for _, _, anc in ncx_entries if anc}
        matched_top = [i for i, b_ids in enumerate(block_ids_list) if b_ids & top_anchors]
        if len(matched_top) >= 2:
            split_indices = set(matched_top)
        else:
            matched_all = [i for i, b_ids in enumerate(block_ids_list) if b_ids & all_anchors]
            if len(matched_all) >= 2:
                split_indices = set(matched_all)

    # Strategy 2: <mbp:pagebreak> tags
    if not split_indices:
        pb_hits = [i for i, b in enumerate(blocks) if _is_mobi_pagebreak_node(b)]
        if len(pb_hits) >= 2:
            split_indices = set(pb_hits)

    # Strategy 3: <h1> / <h2> headings
    if not split_indices:
        h_hits = [
            i for i, b in enumerate(blocks)
            if getattr(b, "name", None) in ("h1", "h2")
        ]
        if len(h_hits) >= 2:
            split_indices = set(h_hits)

    # Build raw chapter block groups
    raw_groups: list[list] = []
    if split_indices:
        cur: list = []
        for i, blk in enumerate(blocks):
            if i in split_indices and cur:
                # Only split if current chunk has actual text or an image
                cur_txt = "".join(
                    (c.get_text(" ", strip=True) if hasattr(c, "get_text") else str(c).strip())
                    for c in cur
                ).strip()
                has_img = any(hasattr(c, "find") and (getattr(c, "name", "") == "img" or c.find("img")) for c in cur)
                if cur_txt or has_img:
                    raw_groups.append(cur)
                    cur = []
            if not _is_mobi_pagebreak_node(blk):
                cur.append(blk)
        if cur:
            raw_groups.append(cur)
    else:
        # Strategy 4: Size-based chunking (~15,000 chars) if book is large and unsplit
        total_chars = sum(len(b.get_text(" ", strip=True) if hasattr(b, "get_text") else str(b)) for b in blocks)
        if total_chars > 18000 and len(blocks) > 4:
            cur = []
            cur_len = 0
            for blk in blocks:
                if _is_mobi_pagebreak_node(blk):
                    continue
                blen = len(blk.get_text(" ", strip=True) if hasattr(blk, "get_text") else str(blk))
                if cur and cur_len + blen > 15000:
                    raw_groups.append(cur)
                    cur = []
                    cur_len = 0
                cur.append(blk)
                cur_len += blen
            if cur:
                raw_groups.append(cur)
        else:
            raw_groups = [[b for b in blocks if not _is_mobi_pagebreak_node(b)]]

    chapters_dir = bdir / "chapters"
    if chapters_dir.exists():
        shutil.rmtree(chapters_dir, ignore_errors=True)
    chapters_dir.mkdir(parents=True, exist_ok=True)

    chapters: list[dict] = []
    id_to_ch_idx: dict[str, int] = {}

    for grp in raw_groups:
        frag_html = "".join(str(x) for x in grp)
        frag_soup = BeautifulSoup(f"<div>{frag_html}</div>", "html.parser")
        container = frag_soup.div
        inner_html, plain_text, ch_heading = _sanitize_html_body(frag_soup, container, "", book_id)
        if not inner_html.strip():
            continue
        ch_idx = len(chapters)
        # Map every element id in this sanitized chapter for NCX TOC lookup
        for el in container.find_all(id=True):
            eid = (el.get("id") or "").strip()
            if eid and eid not in id_to_ch_idx:
                id_to_ch_idx[eid] = ch_idx
        ch_title = ch_heading or f"Section {ch_idx + 1}"
        chapters.append(_save_chapter_json(chapters_dir, ch_idx, ch_title, inner_html))

    if not chapters:
        raise ValueError("MOBI 文件中未提取到可阅读的正文内容")

    # Build TOC from NCX entries (mapping anchors to exact chapter_idx), fallback to chapter headings
    toc: list[dict] = []
    if ncx_entries:
        for lbl, lvl, anchor in ncx_entries:
            ch_idx = id_to_ch_idx.get(anchor) if anchor else 0
            if ch_idx is None:
                continue
            toc.append({
                "id": f"mobi-{len(toc)}",
                "title": lbl,
                "level": lvl,
                "chapter_idx": ch_idx,
                "anchor": anchor,
            })
            if chapters[ch_idx]["title"].startswith("Section "):
                chapters[ch_idx]["title"] = lbl
                # Update cached title in chapter json too
                ch_p = bdir / chapters[ch_idx]["path"]
                if ch_p.is_file():
                    try:
                        cd = json.loads(ch_p.read_text(encoding="utf-8"))
                        cd["title"] = lbl
                        ch_p.write_text(json.dumps(cd, ensure_ascii=False), encoding="utf-8")
                    except Exception:
                        pass

    if not toc:
        for ch in chapters:
            toc.append({
                "id": f"mobi-{ch['index']}",
                "title": ch["title"],
                "level": 1,
                "chapter_idx": ch["index"],
                "anchor": "",
            })

    return {
        "title": title or _strip_book_stem(orig_file_path.name),
        "author": author,
        "render_mode": "chapter",
        "content_source": "chapters",
        "page_count": 0,
        "chapter_count": len(chapters),
        "page_sizes": [],
        "chapters": chapters,
        "toc": toc,
    }


def _mobi_unpack_and_parse(file_path: Path, book_id: str, bdir: Path) -> dict:
    """Unpack MOBI / PRC / AZW / AZW3 / KF8 / AWZ via `mobi` (KindleUnpack) and index its content."""
    try:
        import mobi  # type: ignore
    except ImportError as exc:
        raise RuntimeError("未安装 mobi 解析库，请先运行 pip install mobi") from exc

    tempdir = ""
    try:
        try:
            tempdir, extracted_path_str = mobi.extract(str(file_path))
        except Exception as exc:
            msg = str(exc)
            low = msg.lower()
            if any(k in low for k in ("drm", "encrypt", "decrypt", "pid", "kindle drm")):
                raise ValueError("该电子书受 DRM 加密保护，暂不支持直接读取（请先去除 DRM 或转换为无加密格式）") from exc
            raise ValueError(f"无法解析该 MOBI/AZW 电子书（可能已加密或文件损坏）：{msg}") from exc

        extracted_path = Path(extracted_path_str)
        if not extracted_path.is_file():
            raise ValueError("MOBI/AZW 解包后未生成可读内容文件")

        bdir.mkdir(parents=True, exist_ok=True)
        ext_low = extracted_path.suffix.lower()

        if ext_low == ".epub":
            conv_epub = bdir / "converted.epub"
            shutil.copy2(extracted_path, conv_epub)
            struct = _epub_parse_structure(conv_epub)
            if struct.get("title") == conv_epub.stem:
                struct["title"] = _strip_book_stem(file_path.name)
            struct["render_mode"] = "chapter"
            struct["content_source"] = "epub"
            struct["converted_path"] = "converted.epub"
            return struct

        if ext_low == ".pdf":
            conv_pdf = bdir / "converted.pdf"
            shutil.copy2(extracted_path, conv_pdf)
            struct = _pdf_extract_metadata(conv_pdf)
            if struct.get("title") == conv_pdf.stem:
                struct["title"] = _strip_book_stem(file_path.name)
            struct["render_mode"] = "page"
            struct["content_source"] = "pdf"
            struct["converted_path"] = "converted.pdf"
            return struct

        if ext_low in (".html", ".htm", ".xhtml"):
            return _mobi7_parse_html_and_cache(extracted_path, book_id, bdir, file_path)

        raise ValueError(f"MOBI/AZW 解包出暂不支持的内部格式：{ext_low}")
    finally:
        if tempdir and os.path.isdir(tempdir):
            shutil.rmtree(tempdir, ignore_errors=True)


# ---------------------------------------------------------------------------
# Public Book Library Management API
# ---------------------------------------------------------------------------

def list_books(data_dir: Path) -> list[dict]:
    books = _read_registry(data_dir)
    out = []
    for b in books:
        item = dict(b)
        fp = _resolve_book_file(item, data_dir)
        item["file_exists"] = fp.is_file()
        item["render_mode"] = get_book_render_mode(item)
        item["content_source"] = get_book_content_source(item)
        out.append(item)
    out.sort(key=lambda x: float(x.get("added_at") or 0), reverse=True)
    return out


def get_book_detail(book_id: str, data_dir: Path) -> dict:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")

    bdir = _book_dir(data_dir, book_id)
    toc_path = bdir / "toc.json"
    meta_cache: dict = {}
    if toc_path.exists():
        try:
            meta_cache = json.loads(toc_path.read_text(encoding="utf-8"))
        except Exception:
            meta_cache = {}

    if not meta_cache:
        fp = _resolve_book_file(book, data_dir)
        if not fp.is_file():
            raise FileNotFoundError(f"原书籍文件不存在：{fp}")
        bdir.mkdir(parents=True, exist_ok=True)
        meta_cache = _extract_book_structure(fp, book["format"], book_id, bdir)
        tmp = toc_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(meta_cache, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(toc_path)

    merged = {
        **book,
        "render_mode": book.get("render_mode") or meta_cache.get("render_mode") or get_book_render_mode(book),
        "content_source": book.get("content_source") or meta_cache.get("content_source") or get_book_content_source(book),
        "converted_path": book.get("converted_path") or meta_cache.get("converted_path") or "",
        "file_exists": _resolve_book_file(book, data_dir).is_file(),
        "toc": meta_cache.get("toc") or [],
        "page_sizes": meta_cache.get("page_sizes") or [],
        "chapters": meta_cache.get("chapters") or [],
    }
    copy_info = get_translated_copy_info(merged, data_dir)
    merged["translated_export_supported"] = copy_info["supported"]
    merged["translated_export_ready"] = copy_info["ready"]
    merged["translated_export_ext"] = copy_info["ext"]
    merged["translated_units"] = copy_info["translated_units"]
    merged["modified_rel_path"] = copy_info.get("in_data_rel") or ""
    return merged


def _extract_book_structure(file_path: Path, fmt: str, book_id: str = "", bdir: Path | None = None) -> dict:
    if fmt == "pdf":
        res = _pdf_extract_metadata(file_path)
        res["render_mode"] = "page"
        res["content_source"] = "pdf"
        return res
    if fmt == "djvu":
        res = _djvu_extract_metadata(file_path)
        res["render_mode"] = "page"
        res["content_source"] = "djvu"
        return res
    if fmt == "epub":
        res = _epub_parse_structure(file_path)
        res["render_mode"] = "chapter"
        res["content_source"] = "epub"
        return res
    if fmt == "fb2":
        if not bdir:
            raise ValueError("缺少书籍缓存目录")
        return _fb2_parse_and_cache(file_path, book_id, bdir)
    if fmt in MOBI_LIKE_FORMATS:
        if not bdir:
            raise ValueError("缺少书籍缓存目录")
        return _mobi_unpack_and_parse(file_path, book_id, bdir)
    raise ValueError(f"不支持的书籍格式：{fmt}")


def register_book(
    file_path: Path,
    data_dir: Path,
    mode: str,
    custom_title: str = "",
    orig_filename: str = "",
) -> dict:
    """Parse metadata + TOC and add a supported book (PDF/DjVu/EPUB/FB2/MOBI/AZW/AZW3) to data/_books.json."""
    ext = detect_book_ext(orig_filename or file_path.name) or detect_book_ext(file_path.name)
    if not ext:
        raise ValueError("仅支持 PDF、DjVu、EPUB、FB2、MOBI、AZW/AZW3 格式书籍")
    if not file_path.is_file():
        raise FileNotFoundError(f"文件不存在：{file_path}")

    fmt = normalize_book_format(ext)

    if mode == "upload":
        # book_id is already encoded in parent dir name `book-xxxx`
        book_id = file_path.parent.name
        stored_path = str(file_path.relative_to(data_dir))
    else:
        resolved = str(file_path.resolve())
        book_id = _make_book_id(f"link|{resolved}")
        stored_path = resolved

    bdir = _book_dir(data_dir, book_id)
    existed_before = bdir.exists()
    bdir.mkdir(parents=True, exist_ok=True)

    try:
        struct = _extract_book_structure(file_path, fmt, book_id, bdir)
    except Exception:
        if mode != "upload" and not existed_before and bdir.exists():
            shutil.rmtree(bdir, ignore_errors=True)
        raise

    fallback_stem = _strip_book_stem(orig_filename) if orig_filename else _strip_book_stem(file_path.name)
    raw_title = (struct.get("title") or "").strip()
    if raw_title and raw_title.lower() in ("source", "source.fb2", "converted"):
        raw_title = ""
    title = (custom_title or "").strip() or raw_title or fallback_stem
    author = (struct.get("author") or "").strip()

    render_mode = struct.get("render_mode") or ("chapter" if fmt in CHAPTER_DEFAULT_FORMATS else "page")
    content_source = struct.get("content_source") or (fmt if fmt in ("pdf", "djvu", "epub") else "chapters")
    converted_path = (struct.get("converted_path") or "").strip()

    toc_path = bdir / "toc.json"
    tmp = toc_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(struct, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(toc_path)

    entry = {
        "id": book_id,
        "title": title,
        "author": author,
        "format": fmt,
        "render_mode": render_mode,
        "content_source": content_source,
        "converted_path": converted_path,
        "mode": mode,
        "file_path": stored_path,
        "file_size": file_path.stat().st_size,
        "page_count": int(struct.get("page_count") or 0),
        "chapter_count": int(struct.get("chapter_count") or 0),
        "added_at": time.time(),
        "last_pos": {"chapter_idx": 0} if render_mode == "chapter" else {"page": 1},
    }

    books = _read_registry(data_dir)
    # Preserve last_pos if re-linking same file
    old = next((b for b in books if b.get("id") == book_id), None)
    if old and isinstance(old.get("last_pos"), dict):
        entry["last_pos"] = old["last_pos"]
    books = [b for b in books if b.get("id") != book_id]
    books.insert(0, entry)
    _write_registry(data_dir, books)
    return {
        **entry,
        "file_exists": True,
        "toc": struct.get("toc") or [],
        "page_sizes": struct.get("page_sizes") or [],
        "chapters": struct.get("chapters") or [],
    }


def delete_book(book_id: str, data_dir: Path) -> bool:
    books = _read_registry(data_dir)
    new_books = [b for b in books if b.get("id") != book_id]
    if len(new_books) == len(books):
        return False
    _write_registry(data_dir, new_books)
    bdir = _book_dir(data_dir, book_id)
    if bdir.exists():
        # For linked books, bdir only contains toc.json / pages cache / ai_cache; external original file is untouched!
        shutil.rmtree(bdir, ignore_errors=True)
    return True


def update_book_progress(book_id: str, pos: dict, data_dir: Path) -> dict:
    books = _read_registry(data_dir)
    target = None
    for b in books:
        if b.get("id") == book_id:
            target = b
            break
    if target is None:
        raise FileNotFoundError("未找到该书籍")
    clean_pos = dict(target.get("last_pos") or {})
    if "page" in pos and pos["page"] is not None:
        clean_pos["page"] = max(1, int(pos["page"]))
    if "page_offset_ratio" in pos and pos["page_offset_ratio"] is not None:
        clean_pos["page_offset_ratio"] = round(max(0.0, min(1.0, float(pos["page_offset_ratio"]))), 5)
    if "chapter_idx" in pos and pos["chapter_idx"] is not None:
        clean_pos["chapter_idx"] = max(0, int(pos["chapter_idx"]))
    if "scroll_ratio" in pos and pos["scroll_ratio"] is not None:
        clean_pos["scroll_ratio"] = round(max(0.0, min(1.0, float(pos["scroll_ratio"]))), 5)
    if "block_idx" in pos and pos["block_idx"] is not None:
        clean_pos["block_idx"] = max(0, int(pos["block_idx"]))
    if "block_offset" in pos and pos["block_offset"] is not None:
        clean_pos["block_offset"] = round(max(0.0, min(1.0, float(pos["block_offset"]))), 4)
    clean_pos["updated_at"] = time.time()
    target["last_pos"] = clean_pos
    _write_registry(data_dir, books)
    return clean_pos


# ---------------------------------------------------------------------------
# Book Highlights & Notes Persistence (`data/_books/<book_id>/annotations.json`)
# ---------------------------------------------------------------------------

VALID_ANNOTATION_COLORS = ("yellow", "green", "blue", "pink", "purple")
_PDF_HIGHLIGHT_RGB = {
    "yellow": (1.0, 0.90, 0.35),
    "green": (0.52, 0.88, 0.52),
    "blue": (0.48, 0.78, 1.0),
    "pink": (1.0, 0.60, 0.72),
    "purple": (0.78, 0.62, 1.0),
}
_EPUB_HIGHLIGHT_HEX = {
    "yellow": "#fff3a3",
    "green": "#c8f5c8",
    "blue": "#c5e4ff",
    "pink": "#ffd0dc",
    "purple": "#e5d1ff",
}
_ANNOT_LOCK = threading.Lock()


def _annotations_path(data_dir: Path, book_id: str) -> Path:
    return _book_dir(data_dir, book_id) / "annotations.json"


def _read_annotations_unlocked(data_dir: Path, book_id: str) -> list[dict]:
    p = _annotations_path(data_dir, book_id)
    if not p.exists():
        return []
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
        items = raw.get("items", []) if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
        return [it for it in items if isinstance(it, dict) and it.get("id")]
    except Exception:
        return []


def _write_annotations_unlocked(data_dir: Path, book_id: str, items: list[dict]) -> None:
    p = _annotations_path(data_dir, book_id)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps({"items": items}, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _sort_annotations(items: list[dict]) -> list[dict]:
    def key_fn(it: dict):
        if it.get("kind") == "chapter":
            return (1, int(it.get("chapter_idx") or 0), int(it.get("block_idx") or 0), int(it.get("start_offset") or 0), float(it.get("created_at") or 0))
        rects = it.get("rects") or []
        y0 = float(rects[0][1]) if rects and len(rects[0]) >= 2 else 0.0
        x0 = float(rects[0][0]) if rects and len(rects[0]) >= 1 else 0.0
        return (0, int(it.get("page") or 1), round(y0, 4), round(x0, 4), float(it.get("created_at") or 0))

    return sorted(items, key=key_fn)


def list_book_annotations(book_id: str, data_dir: Path) -> list[dict]:
    books = _read_registry(data_dir)
    if not any(b.get("id") == book_id for b in books):
        raise FileNotFoundError("未找到该书籍")
    with _ANNOT_LOCK:
        items = _read_annotations_unlocked(data_dir, book_id)
    return _sort_annotations(items)


def _apply_ps_annotations_to_pdf_page(
    page,
    page_items: list[dict],
    is_translated_page: bool = False,
) -> None:
    """Replace ProsodyStage-tagged PDF /Highlight annotations on `page` with `page_items`."""
    import fitz

    # Remove only our previous annotations; preserve all pre-existing third-party PDF annotations
    for annot in list(page.annots() or []):
        subj = str((annot.info or {}).get("subject") or "")
        if subj.startswith("ps-ann:"):
            try:
                page.delete_annot(annot)
            except Exception:
                pass

    if not page_items:
        return

    rect = page.rect
    pw = max(1.0, float(rect.width))
    ph = max(1.0, float(rect.height))

    for ann in page_items:
        ann_variant = str(ann.get("variant") or "orig").lower()
        if is_translated_page:
            raw_rects = ann.get("rects") if ann_variant == "zh" else ann.get("zh_rects")
        else:
            raw_rects = None if ann_variant == "zh" else ann.get("rects")
        if not raw_rects:
            continue
        fitz_rects = []
        for r in raw_rects:
            if isinstance(r, (list, tuple)) and len(r) == 4:
                x0 = rect.x0 + max(0.0, min(1.0, float(r[0]))) * pw
                y0 = rect.y0 + max(0.0, min(1.0, float(r[1]))) * ph
                x1 = rect.x0 + max(0.0, min(1.0, float(r[2]))) * pw
                y1 = rect.y0 + max(0.0, min(1.0, float(r[3]))) * ph
                if x1 > x0 + 0.5 and y1 > y0 + 0.5:
                    fitz_rects.append(fitz.Rect(x0, y0, x1, y1))
        if not fitz_rects:
            continue
        try:
            hl = page.add_highlight_annot(fitz_rects)
            rgb = _PDF_HIGHLIGHT_RGB.get(str(ann.get("color") or "yellow").lower(), _PDF_HIGHLIGHT_RGB["yellow"])
            hl.set_colors(stroke=rgb)
            hl.set_opacity(0.45)
            hl.set_info(
                title="ProsodyStage",
                subject=f"ps-ann:{ann.get('id')}",
                content=str(ann.get("note") or ""),
            )
            hl.update()
        except Exception:
            pass


def _sync_pdf_annotations_to_copy(book: dict, data_dir: Path, target_pages: set[int]) -> None:
    """Immediately persist PDF highlight & note annotations into the working PDF in `data/`."""
    import fitz

    if not target_pages:
        return
    book_id = book.get("id") or ""
    info = get_translated_copy_info(book, data_dir)
    if not info.get("supported") or get_book_content_source(book) != "pdf":
        return
    target_pdf: Path | None = info.get("copy_path")
    if target_pdf is None:
        return
    orig_fp = _resolve_content_file(book, data_dir)
    if not orig_fp.is_file():
        return

    all_items = _read_annotations_unlocked(data_dir, book_id)
    by_page: dict[int, list[dict]] = {}
    for it in all_items:
        if it.get("kind") == "page":
            pg = int(it.get("page") or 0)
            if pg >= 1:
                by_page.setdefault(pg, []).append(it)

    with _get_render_lock(f"{book_id}:translated_copy"):
        target_pdf.parent.mkdir(parents=True, exist_ok=True)
        if not target_pdf.is_file():
            shutil.copy2(orig_fp, target_pdf)

        doc = fitz.open(str(target_pdf))
        translated_units = set(info.get("translated_units") or [])
        try:
            changed = False
            for pg in sorted(target_pages):
                if 1 <= pg <= doc.page_count:
                    page = doc[pg - 1]
                    _apply_ps_annotations_to_pdf_page(
                        page,
                        by_page.get(pg, []),
                        is_translated_page=(f"p-{pg}" in translated_units),
                    )
                    changed = True
            if changed:
                if doc.can_save_incrementally():
                    doc.saveIncr()
                else:
                    tmp_pdf = target_pdf.with_name(f".tmp_{target_pdf.name}")
                    doc.save(str(tmp_pdf), garbage=2, deflate=True)
                    tmp_pdf.replace(target_pdf)
        finally:
            doc.close()


def _sync_epub_annotations_to_copy(book: dict, data_dir: Path, chapter_indices: set[int]) -> None:
    """Immediately persist EPUB chapter highlights & notes into the working EPUB in `data/`."""
    if not chapter_indices:
        return
    book_id = book.get("id") or ""
    info = get_translated_copy_info(book, data_dir)
    if not info.get("supported") or get_book_content_source(book) != "epub":
        return
    target_epub: Path | None = info.get("copy_path")
    if target_epub is None:
        return
    orig_epub = _resolve_content_file(book, data_dir)
    if not orig_epub.is_file():
        return

    detail = get_book_detail(book_id, data_dir)
    chapters = detail.get("chapters") or []
    all_items = _read_annotations_unlocked(data_dir, book_id)

    with _get_render_lock(f"{book_id}:translated_copy"):
        target_epub.parent.mkdir(parents=True, exist_ok=True)
        if not target_epub.is_file():
            shutil.copy2(orig_epub, target_epub)

        updated_map: dict[str, bytes] = {}
        with zipfile.ZipFile(str(target_epub), "r") as zf:
            names = set(zf.namelist())
            for ch_idx in sorted(chapter_indices):
                if ch_idx < 0 or ch_idx >= len(chapters):
                    continue
                zpath = (chapters[ch_idx].get("href") or "").strip()
                if not zpath or zpath not in names:
                    continue
                raw = zf.read(zpath)
                soup = BeautifulSoup(raw, "html.parser")
                for old_note in soup.find_all("span", attrs={"data-ps-note": True}):
                    old_note.decompose()
                for old_mark in soup.find_all("mark", attrs={"data-ps-ann": True}):
                    old_mark.unwrap()

                ch_anns = [a for a in all_items if a.get("kind") == "chapter" and int(a.get("chapter_idx") or -1) == ch_idx]
                body = soup.body or soup
                blocks = body.find_all(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "pre", "figcaption"])
                for ann in ch_anns:
                    b_idx = int(ann.get("block_idx") or 0)
                    txt = str(ann.get("text") or "").strip()
                    if not txt or b_idx < 0 or b_idx >= len(blocks):
                        continue
                    blk = blocks[b_idx]
                    bg = _EPUB_HIGHLIGHT_HEX.get(str(ann.get("color") or "yellow").lower(), "#fff3a3")
                    note_txt = str(ann.get("note") or "").strip()
                    replaced = False
                    for tnode in list(blk.find_all(string=True)):
                        s = str(tnode)
                        pos = s.find(txt)
                        if pos < 0:
                            continue
                        before = s[:pos]
                        after = s[pos + len(txt) :]
                        mark = soup.new_tag("mark")
                        mark["data-ps-ann"] = str(ann.get("id") or "")
                        mark["style"] = f"background:{bg};padding:0 2px;border-radius:3px;"
                        if note_txt:
                            mark["title"] = note_txt
                        mark.string = txt
                        nodes_to_insert = []
                        if before:
                            nodes_to_insert.append(before)
                        nodes_to_insert.append(mark)
                        if note_txt:
                            nspan = soup.new_tag("span")
                            nspan["data-ps-note"] = str(ann.get("id") or "")
                            nspan["style"] = "font-size:0.84em;color:#555;margin-left:3px;"
                            nspan.string = f" [笔记: {note_txt}]"
                            nodes_to_insert.append(nspan)
                        if after:
                            nodes_to_insert.append(after)
                        tnode.replace_with(*nodes_to_insert)
                        replaced = True
                        break
                    if not replaced and note_txt:
                        nspan = soup.new_tag("span")
                        nspan["data-ps-note"] = str(ann.get("id") or "")
                        nspan["style"] = f"font-size:0.84em;background:{bg};padding:1px 4px;border-radius:3px;margin-left:4px;"
                        nspan.string = f"[笔记: {note_txt}]"
                        blk.append(nspan)

                updated_map[zpath] = str(soup).encode("utf-8")

        if updated_map:
            tmp_epub = target_epub.with_name(f".tmp_{target_epub.name}")
            with zipfile.ZipFile(str(target_epub), "r") as zin, zipfile.ZipFile(str(tmp_epub), "w") as zout:
                for zi in zin.infolist():
                    data_bytes = updated_map.get(zi.filename)
                    if data_bytes is None:
                        data_bytes = zin.read(zi.filename)
                    if zi.filename == "mimetype":
                        zout.writestr(zi, data_bytes, compress_type=zipfile.ZIP_STORED)
                    else:
                        zout.writestr(zi, data_bytes, compress_type=zipfile.ZIP_DEFLATED)
            tmp_epub.replace(target_epub)


def _sync_book_annotations_to_working_file(book: dict, data_dir: Path, pages: set[int] | None = None, chapters: set[int] | None = None) -> None:
    cs = get_book_content_source(book)
    try:
        if cs == "pdf" and pages:
            _sync_pdf_annotations_to_copy(book, data_dir, pages)
        elif cs == "epub" and chapters:
            _sync_epub_annotations_to_copy(book, data_dir, chapters)
    except Exception:
        pass


def create_book_annotation(book_id: str, payload: dict, data_dir: Path) -> dict:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")

    text = re.sub(r"\s+", " ", str(payload.get("text") or "")).strip()
    if not text:
        raise ValueError("高亮文本不能为空")
    if len(text) > 2000:
        text = text[:2000].rstrip()

    color = str(payload.get("color") or "yellow").strip().lower()
    if color not in VALID_ANNOTATION_COLORS:
        color = "yellow"

    note = str(payload.get("note") or "").strip()
    if len(note) > 8000:
        note = note[:8000].rstrip()

    kind = str(payload.get("kind") or ("chapter" if get_book_render_mode(book) == "chapter" else "page")).strip().lower()
    if kind not in ("page", "chapter"):
        kind = "page"

    now = time.time()
    ann_id = f"ann-{int(now * 1000)}-{hashlib.sha1(f'{book_id}|{now}|{text[:40]}'.encode('utf-8')).hexdigest()[:6]}"
    item: dict = {
        "id": ann_id,
        "kind": kind,
        "text": text,
        "color": color,
        "note": note,
        "created_at": now,
        "updated_at": now,
    }

    if kind == "page":
        page = max(1, int(payload.get("page") or 1))
        raw_rects = payload.get("rects") or []
        clean_rects: list[list[float]] = []
        if isinstance(raw_rects, list):
            for r in raw_rects[:60]:
                if isinstance(r, (list, tuple)) and len(r) == 4:
                    x0 = round(max(0.0, min(1.0, float(r[0]))), 5)
                    y0 = round(max(0.0, min(1.0, float(r[1]))), 5)
                    x1 = round(max(0.0, min(1.0, float(r[2]))), 5)
                    y1 = round(max(0.0, min(1.0, float(r[3]))), 5)
                    if x1 > x0 and y1 > y0:
                        clean_rects.append([x0, y0, x1, y1])
        if not clean_rects:
            raise ValueError("缺少有效的高亮区域坐标")
        item["page"] = page
        item["rects"] = clean_rects
        ann_variant = str(payload.get("variant") or "orig").strip().lower()
        item["variant"] = "zh" if ann_variant == "zh" else "orig"
    else:
        item["chapter_idx"] = max(0, int(payload.get("chapter_idx") or 0))
        item["chapter_title"] = str(payload.get("chapter_title") or "").strip()[:160]
        item["block_idx"] = max(0, int(payload.get("block_idx") or 0))
        item["end_block_idx"] = max(item["block_idx"], int(payload.get("end_block_idx") if payload.get("end_block_idx") is not None else item["block_idx"]))
        item["start_offset"] = max(0, int(payload.get("start_offset") or 0))
        item["end_offset"] = max(0, int(payload.get("end_offset") or 0))

    with _ANNOT_LOCK:
        items = _read_annotations_unlocked(data_dir, book_id)
        items.append(item)
        items = _sort_annotations(items)
        _write_annotations_unlocked(data_dir, book_id, items)

    if item.get("kind") == "page":
        _sync_book_annotations_to_working_file(book, data_dir, pages={int(item["page"])})
    else:
        _sync_book_annotations_to_working_file(book, data_dir, chapters={int(item["chapter_idx"])})

    return item


def update_book_annotation(book_id: str, ann_id: str, payload: dict, data_dir: Path) -> dict:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")

    with _ANNOT_LOCK:
        items = _read_annotations_unlocked(data_dir, book_id)
        target = next((it for it in items if it.get("id") == ann_id), None)
        if target is None:
            raise FileNotFoundError("未找到该标注")
        if "color" in payload and payload["color"] is not None:
            c = str(payload["color"]).strip().lower()
            if c in VALID_ANNOTATION_COLORS:
                target["color"] = c
        if "note" in payload and payload["note"] is not None:
            n = str(payload["note"]).strip()
            target["note"] = n[:8000]
        target["updated_at"] = time.time()
        _write_annotations_unlocked(data_dir, book_id, items)
        saved = dict(target)

    if saved.get("kind") == "page":
        _sync_book_annotations_to_working_file(book, data_dir, pages={int(saved["page"])})
    else:
        _sync_book_annotations_to_working_file(book, data_dir, chapters={int(saved["chapter_idx"])})
    return saved


def delete_book_annotation(book_id: str, ann_id: str, data_dir: Path) -> bool:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")

    removed: dict | None = None
    with _ANNOT_LOCK:
        items = _read_annotations_unlocked(data_dir, book_id)
        new_items = []
        for it in items:
            if it.get("id") == ann_id:
                removed = dict(it)
            else:
                new_items.append(it)
        if removed is None:
            return False
        _write_annotations_unlocked(data_dir, book_id, new_items)

    if removed.get("kind") == "page":
        _sync_book_annotations_to_working_file(book, data_dir, pages={int(removed["page"])})
    else:
        _sync_book_annotations_to_working_file(book, data_dir, chapters={int(removed["chapter_idx"])})
    return True


# ---------------------------------------------------------------------------
# Page / Chapter Content Serving & Caching
# ---------------------------------------------------------------------------

def _ai_cache_path(data_dir: Path, book_id: str, unit_key: str) -> Path:
    d = _book_dir(data_dir, book_id) / "ai_cache"
    d.mkdir(parents=True, exist_ok=True)
    safe = re.sub(r"[^A-Za-z0-9_\-]", "_", unit_key)
    return d / f"{safe}.json"


def _read_unit_ai_cache(data_dir: Path, book_id: str, unit_key: str) -> dict:
    p = _ai_cache_path(data_dir, book_id, unit_key)
    if not p.exists():
        return {}
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def _write_unit_ai_cache(data_dir: Path, book_id: str, unit_key: str, data: dict) -> None:
    p = _ai_cache_path(data_dir, book_id, unit_key)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)


def _translated_manifest_path(data_dir: Path, book_id: str) -> Path:
    return _book_dir(data_dir, book_id) / "translated_manifest.json"


def _read_translated_manifest(data_dir: Path, book_id: str) -> dict:
    p = _translated_manifest_path(data_dir, book_id)
    if not p.is_file():
        return {"units": {}}
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
        if isinstance(d, dict) and isinstance(d.get("units"), dict):
            return d
    except Exception:
        pass
    return {"units": {}}


def _record_translated_unit(data_dir: Path, book_id: str, unit_key: str, model: str) -> list[str]:
    p = _translated_manifest_path(data_dir, book_id)
    man = _read_translated_manifest(data_dir, book_id)
    units = man.setdefault("units", {})
    units[unit_key] = {"model": model, "updated_at": time.time()}
    man["updated_at"] = time.time()
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)
    return sorted(units.keys())


def get_translated_copy_info(book: dict, data_dir: Path) -> dict:
    """Return unified modified working book metadata & readiness (translations + highlights + notes).

    Storage rule:
    - If the original book already resides inside `data/`, modify it directly in-place.
    - If the original book resides outside `data/`, copy it into `data/_books/<book_id>/` on first modification.
    - DjVu is excluded from binary writeback by design.
    """
    cs = get_book_content_source(book)
    fmt = str(book.get("format") or "").lower()
    if cs == "djvu" or fmt == "djvu":
        return {
            "supported": False,
            "copy_path": None,
            "in_data_rel": "",
            "is_direct_in_data": False,
            "ext": "",
            "ready": False,
            "has_translations": False,
            "has_annotations": False,
            "translated_units": [],
        }

    book_id = book.get("id") or ""
    bdir = _book_dir(data_dir, book_id)
    orig_fp = _resolve_content_file(book, data_dir)

    if cs == "pdf":
        default_copy, ext = bdir / "translated.pdf", ".pdf"
    elif cs == "epub":
        default_copy, ext = bdir / "translated.epub", ".epub"
    elif fmt == "fb2":
        default_copy, ext = bdir / "translated.fb2", ".fb2"
    else:
        default_copy, ext = bdir / "translated.epub", ".epub"

    is_direct_in_data = bool(
        orig_fp.is_file()
        and _is_path_in_data_dir(orig_fp, data_dir)
        and (orig_fp.suffix.lower() == ext or (fmt == "fb2" and orig_fp.name.lower().endswith(".fb2")))
    )
    copy_path = orig_fp if is_direct_in_data else default_copy

    man = _read_translated_manifest(data_dir, book_id)
    units = sorted((man.get("units") or {}).keys())
    has_translations = bool(units)
    has_annotations = bool(_read_annotations_unlocked(data_dir, book_id))
    ready = bool(copy_path.is_file() and copy_path.stat().st_size > 0 and (has_translations or has_annotations))
    try:
        in_data_rel = str(copy_path.resolve().relative_to(data_dir.resolve()))
    except Exception:
        in_data_rel = copy_path.name
    return {
        "supported": True,
        "copy_path": copy_path,
        "in_data_rel": in_data_rel,
        "is_direct_in_data": is_direct_in_data,
        "ext": ext,
        "ready": ready,
        "has_translations": has_translations,
        "has_annotations": has_annotations,
        "translated_units": units,
    }


def get_book_translated_export_file(book_id: str, data_dir: Path) -> tuple[Path, str]:
    """Return (copy_path, suggested_download_filename) for exporting the modified book (translations/highlights/notes)."""
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    info = get_translated_copy_info(book, data_dir)
    if not info["supported"]:
        raise ValueError("DjVu 书籍暂不支持导出修改后的副本")
    copy_path: Path | None = info["copy_path"]
    if not info["ready"] or copy_path is None or not copy_path.is_file():
        raise FileNotFoundError("尚未对该书做过翻译或高亮笔记修改")
    raw_title = (book.get("title") or book_id).strip()
    safe_title = re.sub(r'[\\/:*?"<>|\r\n]+', "_", raw_title).strip(" ._") or book_id
    if info["has_translations"] and info["has_annotations"]:
        suffix = "_中文标注"
    elif info["has_translations"]:
        suffix = "_中文"
    else:
        suffix = "_标注"
    dl_name = f"{safe_title}{suffix}{info['ext']}"
    return copy_path, dl_name


def get_book_page_image_path(
    book_id: str,
    page_num: int,
    data_dir: Path,
    target_width: int = 2400,
    theme: str = "light",
    variant: str = "orig",
) -> Path:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    if get_book_render_mode(book) != "page":
        raise ValueError("该书籍格式不支持按页图片渲染")
    cs = get_book_content_source(book)
    page_count = int(book.get("page_count") or 0)
    if page_num < 1 or (page_count and page_num > page_count):
        raise ValueError(f"页码超出范围（1–{page_count}）")

    use_zh = str(variant or "orig").lower() == "zh" and cs == "pdf"
    if use_zh:
        info = get_translated_copy_info(book, data_dir)
        copy_path: Path | None = info.get("copy_path")
        if copy_path and copy_path.is_file() and f"p-{page_num}" in info["translated_units"]:
            fp = copy_path
        else:
            use_zh = False
            fp = _resolve_content_file(book, data_dir)
    else:
        fp = _resolve_content_file(book, data_dir)

    if not fp.is_file():
        raise FileNotFoundError(f"原书籍文件不存在：{fp}")

    clean_theme = "dark" if str(theme).lower() == "dark" else "light"
    req_w = max(600, min(4200, int(target_width or 2400)))
    pages_dir = _book_dir(data_dir, book_id) / "pages"
    prefix = f"p{page_num}_zh_{clean_theme}" if use_zh else f"p{page_num}_{clean_theme}"
    out_png = pages_dir / f"{prefix}_{req_w}.png"
    if out_png.exists() and out_png.stat().st_size > 0:
        return out_png

    with _get_render_lock(f"{book_id}:img:{prefix}:{req_w}"):
        if out_png.exists() and out_png.stat().st_size > 0:
            return out_png
        # Clean older widths for same (page, variant, theme) to avoid disk bloat on repeated zoom changes
        if pages_dir.exists():
            for old in pages_dir.glob(f"{prefix}_*.png"):
                if old != out_png:
                    try:
                        old.unlink()
                    except Exception:
                        pass
            if not use_zh:
                for legacy in (pages_dir / f"p{page_num}.png", pages_dir / f"p{page_num}_r2.png"):
                    if legacy.exists():
                        try:
                            legacy.unlink()
                        except Exception:
                            pass
        if cs == "djvu":
            return _render_djvu_page_png(fp, page_num, out_png, target_width=req_w, theme=clean_theme)
        return _render_pdf_page_png(fp, page_num, out_png, target_width=req_w, theme=clean_theme)


def get_book_page_text(book_id: str, page_num: int, data_dir: Path, variant: str = "orig") -> dict:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    if get_book_render_mode(book) != "page":
        raise ValueError("该书籍格式不支持按页提取文字层")
    cs = get_book_content_source(book)
    page_count = int(book.get("page_count") or 0)
    if page_num < 1 or (page_count and page_num > page_count):
        raise ValueError(f"页码超出范围（1–{page_count}）")

    use_zh = str(variant or "orig").lower() == "zh" and cs == "pdf"
    copy_info = get_translated_copy_info(book, data_dir) if cs == "pdf" else {"ready": False, "translated_units": [], "copy_path": None}
    if use_zh and copy_info["copy_path"] and copy_info["copy_path"].is_file() and f"p-{page_num}" in copy_info["translated_units"]:
        fp = copy_info["copy_path"]
        out_json = _book_dir(data_dir, book_id) / "pages" / f"p{page_num}_zh.json"
        lock_key = f"{book_id}:txt_zh:{page_num}"
    else:
        use_zh = False
        fp = _resolve_content_file(book, data_dir)
        out_json = _book_dir(data_dir, book_id) / "pages" / f"p{page_num}.json"
        lock_key = f"{book_id}:txt:{page_num}"

    if not fp.is_file():
        raise FileNotFoundError(f"原书籍文件不存在：{fp}")

    page_data: dict | None = None
    if out_json.exists():
        try:
            cached_d = json.loads(out_json.read_text(encoding="utf-8"))
            if cs != "pdf" or cached_d.get("links_v") == 6:
                page_data = cached_d
        except Exception:
            page_data = None

    if page_data is None:
        with _get_render_lock(lock_key):
            if out_json.exists():
                try:
                    cached_d = json.loads(out_json.read_text(encoding="utf-8"))
                    if cs != "pdf" or cached_d.get("links_v") == 6:
                        page_data = cached_d
                except Exception:
                    page_data = None
            if page_data is None:
                if use_zh and cs == "pdf":
                    orig_fp = _resolve_content_file(book, data_dir)
                    _migrate_translated_pdf_page_links_if_needed(book_id, orig_fp, fp, page_num, force_realign=True)
                page_data = _extract_djvu_page_text(fp, page_num) if cs == "djvu" else _extract_pdf_page_text(fp, page_num)
                out_json.parent.mkdir(parents=True, exist_ok=True)
                tmp = out_json.with_suffix(".tmp")
                tmp.write_text(json.dumps(page_data, ensure_ascii=False), encoding="utf-8")
                tmp.replace(out_json)

    annotations_updated = False
    if use_zh and cs == "pdf":
        orig_fp = _resolve_content_file(book, data_dir)
        annotations_updated = _migrate_translated_pdf_page_annotations_if_needed(
            book_id, orig_fp, fp, page_num, data_dir
        )

    ai_cache = _read_unit_ai_cache(data_dir, book_id, f"p-{page_num}")
    ai_trans = ai_cache.get("ai_translation") or None
    if cs == "pdf" and isinstance(ai_trans, dict):
        # Require v3 in-place translated.pdf page to exist; otherwise prompt fresh in-place translation
        if not ai_trans.get("in_place_pdf") or f"p-{page_num}" not in copy_info["translated_units"] or not copy_info["ready"]:
            ai_trans = None
    return {
        **page_data,
        "variant": "zh" if use_zh else "orig",
        "annotations_updated": annotations_updated,
        "ai_summary": ai_cache.get("ai_summary") or None,
        "ai_translation": ai_trans,
    }


def _resolve_pdf_file_for_variant(book: dict, data_dir: Path, variant: str = "orig") -> Path:
    cs = get_book_content_source(book)
    if cs != "pdf":
        raise ValueError("该功能仅支持 PDF 书籍")
    if str(variant or "orig").lower() == "zh":
        info = get_translated_copy_info(book, data_dir)
        copy_path = info.get("copy_path")
        if copy_path and copy_path.is_file():
            return copy_path
    fp = _resolve_content_file(book, data_dir)
    if not fp.is_file():
        raise FileNotFoundError(f"原书籍文件不存在：{fp}")
    return fp


def _build_pdf_search_regex(
    query: str,
    case_sensitive: bool = False,
    whole_word: bool = False,
    wildcard: bool = False,
) -> re.Pattern:
    """Compile a regex for PDF full-text search supporting case, whole-word, and */? wildcards."""
    q = re.sub(r"\s+", " ", (query or "").strip())
    if not q:
        raise ValueError("搜索关键词不能为空")

    has_space = " " in q
    if wildcard:
        # Tokenize literal spans, spaces, `*`, and `?`
        parts: list[str] = []
        n = len(q)
        for i, ch in enumerate(q):
            if ch == "*":
                is_at_end = i == n - 1
                is_at_start = i == 0
                if whole_word and not has_space:
                    parts.append(r"[A-Za-z0-9_\-]*")
                elif is_at_end or is_at_start:
                    # Leading/trailing `*` expands to the rest of the word (e.g. `agent*` -> `agentic`)
                    parts.append(r"[A-Za-z0-9_\u4e00-\u9fff\-]*")
                else:
                    # Mid-pattern `*` can span characters/words non-greedily within a line/paragraph
                    parts.append(r"[^\n]{0,60}?")
            elif ch == "?":
                parts.append(r"[A-Za-z0-9_\-]" if (whole_word and not has_space) else r"[^\n]")
            elif ch == " ":
                parts.append(r"\s+")
            else:
                parts.append(re.escape(ch))
        expr = "".join(parts)
    else:
        expr = re.escape(q).replace(r"\ ", r"\s+")

    if whole_word:
        first_ch = q[0]
        last_ch = q[-1]
        if first_ch.isalnum() or first_ch in ("_", "*", "?"):
            expr = r"(?<![A-Za-z0-9_])" + expr
        if last_ch.isalnum() or last_ch in ("_", "*", "?"):
            expr = expr + r"(?![A-Za-z0-9_])"

    flags = 0 if case_sensitive else re.IGNORECASE
    return re.compile(expr, flags)


def _make_snippet_at(text: str, start: int, end: int, radius: int = 44) -> str:
    if not text:
        return ""
    s0 = max(0, start - radius)
    s1 = min(len(text), end + radius)
    prefix = "…" if s0 > 0 else ""
    suffix = "…" if s1 < len(text) else ""
    return f"{prefix}{text[s0:s1].strip()}{suffix}"


def _extract_page_block_char_streams(page) -> list[tuple[str, list[tuple[int, tuple[float, float, float, float]] | None]]]:
    """Extract normalized text and per-character (line_id, bbox) stream for each text block on a PDF page."""
    raw = page.get_text("rawdict", sort=True)
    streams: list[tuple[str, list[tuple[int, tuple[float, float, float, float]] | None]]] = []
    line_seq = 0

    for blk in raw.get("blocks") or []:
        if blk.get("type") != 0:
            continue
        chars_out: list[str] = []
        boxes_out: list[tuple[int, tuple[float, float, float, float]] | None] = []

        for ln in blk.get("lines") or []:
            line_chars: list[str] = []
            line_boxes: list[tuple[int, tuple[float, float, float, float]] | None] = []
            for sp in ln.get("spans") or []:
                for ch_obj in sp.get("chars") or []:
                    c = str(ch_obj.get("c") or "")
                    if not c:
                        continue
                    bb = ch_obj.get("bbox")
                    box = (float(bb[0]), float(bb[1]), float(bb[2]), float(bb[3])) if bb and len(bb) == 4 else None
                    if c.isspace():
                        if line_chars and line_chars[-1] != " ":
                            line_chars.append(" ")
                            line_boxes.append((line_seq, box) if box else None)
                    else:
                        line_chars.append(c)
                        line_boxes.append((line_seq, box) if box else None)
            # Trim leading/trailing spaces on this line
            while line_chars and line_chars[0] == " ":
                line_chars.pop(0)
                line_boxes.pop(0)
            while line_chars and line_chars[-1] == " ":
                line_chars.pop()
                line_boxes.pop()
            if not line_chars:
                continue
            if chars_out:
                chars_out.append(" ")
                boxes_out.append(None)
            chars_out.extend(line_chars)
            boxes_out.extend(line_boxes)
            line_seq += 1

        if chars_out:
            streams.append(("".join(chars_out), boxes_out))
    return streams


def search_book_pdf(
    book_id: str,
    query: str,
    data_dir: Path,
    variant: str = "orig",
    case_sensitive: bool = False,
    whole_word: bool = False,
    wildcard: bool = False,
    max_hits: int = 240,
) -> dict:
    """Full-text search across all pages of a PDF book with case-sensitivity, whole-word, and */? wildcards."""
    import fitz

    q = re.sub(r"\s+", " ", (query or "").strip())
    if not q:
        return {
            "book_id": book_id,
            "query": "",
            "case_sensitive": bool(case_sensitive),
            "whole_word": bool(whole_word),
            "wildcard": bool(wildcard),
            "total_hits": 0,
            "total_pages": 0,
            "truncated": False,
            "hits": [],
        }

    pattern = _build_pdf_search_regex(
        q,
        case_sensitive=bool(case_sensitive),
        whole_word=bool(whole_word),
        wildcard=bool(wildcard),
    )

    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    fp = _resolve_pdf_file_for_variant(book, data_dir, variant=variant)

    hits: list[dict] = []
    matched_pages = 0
    truncated = False

    doc = fitz.open(str(fp))
    try:
        for p_idx in range(doc.page_count):
            page = doc[p_idx]
            # Fast Stage-1 pre-filter on plain page text
            plain = re.sub(r"\s+", " ", page.get_text("text") or "")
            if not plain or not pattern.search(plain):
                continue

            pw = max(1.0, float(page.rect.width))
            ph = max(1.0, float(page.rect.height))
            streams = _extract_page_block_char_streams(page)
            page_had_hit = False

            for blk_text, blk_boxes in streams:
                for m in pattern.finditer(blk_text):
                    if m.start() == m.end():
                        continue
                    # Group character bboxes by line_id so multi-line matches produce crisp per-line rects
                    by_line: dict[int, list[float]] = {}
                    for ci in range(m.start(), m.end()):
                        item = blk_boxes[ci]
                        if item is None:
                            continue
                        lid, (x0, y0, x1, y1) = item
                        if x1 <= x0 or y1 <= y0:
                            continue
                        acc = by_line.get(lid)
                        if acc is None:
                            by_line[lid] = [x0, y0, x1, y1]
                        else:
                            if x0 < acc[0]: acc[0] = x0
                            if y0 < acc[1]: acc[1] = y0
                            if x1 > acc[2]: acc[2] = x1
                            if y1 > acc[3]: acc[3] = y1

                    if not by_line:
                        continue

                    norm_rects: list[list[float]] = []
                    for lid in sorted(by_line.keys()):
                        x0, y0, x1, y1 = by_line[lid]
                        norm_rects.append([
                            round(max(0.0, min(1.0, x0 / pw)), 5),
                            round(max(0.0, min(1.0, y0 / ph)), 5),
                            round(max(0.0, min(1.0, x1 / pw)), 5),
                            round(max(0.0, min(1.0, y1 / ph)), 5),
                        ])

                    if len(hits) >= max_hits:
                        truncated = True
                        break

                    page_had_hit = True
                    hits.append({
                        "index": len(hits),
                        "page": p_idx + 1,
                        "rect": norm_rects[0],
                        "rects": norm_rects,
                        "match_text": m.group(0),
                        "snippet": _make_snippet_at(blk_text, m.start(), m.end()),
                    })
                if truncated:
                    break

            if page_had_hit:
                matched_pages += 1
            if truncated:
                break
    finally:
        doc.close()

    return {
        "book_id": book_id,
        "query": q,
        "case_sensitive": bool(case_sensitive),
        "whole_word": bool(whole_word),
        "wildcard": bool(wildcard),
        "total_hits": len(hits),
        "total_pages": matched_pages,
        "truncated": truncated,
        "hits": hits,
    }


def resolve_pdf_reference(
    book_id: str,
    ref_text: str,
    from_page: int,
    data_dir: Path,
) -> dict:
    """Resolve a plain-text citation/figure/table/equation/theorem reference to (target_page, target_y)."""
    import fitz

    raw = (ref_text or "").strip()
    if not raw:
        return {"found": False, "label": ""}

    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    fp = _resolve_pdf_file_for_variant(book, data_dir, variant="orig")

    doc = fitz.open(str(fp))
    try:
        n_pages = doc.page_count
        if n_pages <= 0:
            return {"found": False, "label": raw}

        # 1. Bracketed numeric citation like [12] or [3, 14] -> resolve first number in References section
        m_br = re.match(r"^\[\s*(\d{1,3})", raw)
        if m_br:
            num = m_br.group(1)
            pat_bracket = re.compile(rf"^\s*\[{re.escape(num)}\]\s*\S")
            pat_dot = re.compile(rf"^\s*{re.escape(num)}\.\s+[A-Z\"'\[A-Za-z]")
            # Search from back to front (References / Bibliography usually sit at the end)
            for pass_pat in (pat_bracket, pat_dot):
                for p_idx in range(n_pages - 1, -1, -1):
                    if p_idx + 1 == from_page and pass_pat is pat_dot:
                        continue
                    page = doc[p_idx]
                    ph = max(1.0, float(page.rect.height))
                    tdict = page.get_text("dict", sort=True)
                    for blk in tdict.get("blocks") or []:
                        if blk.get("type") != 0:
                            continue
                        for ln in blk.get("lines") or []:
                            txt = "".join(str(sp.get("text") or "") for sp in (ln.get("spans") or [])).strip()
                            if pass_pat.match(txt) and len(txt) >= len(num) + 6:
                                y0 = float(ln["bbox"][1])
                                return {
                                    "found": True,
                                    "target_page": p_idx + 1,
                                    "target_y": round(max(0.0, min(0.95, y0 / ph)), 4),
                                    "label": f"参考文献 [{num}] · 第 {p_idx + 1} 页",
                                }
            return {"found": False, "label": f"未在文中找到参考文献 [{num}]"}

        # 2. Named reference: Figure / Table / Equation / Theorem / Lemma / Section
        m_named = re.match(
            r"^(Figures?|Figs?\.|Tables?|Tabs?\.|Equations?|Eqs?\.|Theorems?|Thms?\.|Lemmas?|Propositions?|Props?\.|Corollaries|Definitions?|Defs?\.|Algorithms?|Algs?\.|Sections?|Secs?\.)\s*\(?(\d+(?:\.\d+)*)\)?$",
            raw,
            re.IGNORECASE,
        )
        if m_named:
            kind_raw = m_named.group(1).lower().rstrip(".")
            num = m_named.group(2)

            # Equation (N): look for "(N)" near the right margin or end of line
            if kind_raw.startswith("eq"):
                eq_pat = re.compile(rf"\(\s*{re.escape(num)}\s*\)\s*$")
                order = sorted(range(n_pages), key=lambda i: abs((i + 1) - from_page))
                for p_idx in order:
                    page = doc[p_idx]
                    pw = max(1.0, float(page.rect.width))
                    ph = max(1.0, float(page.rect.height))
                    tdict = page.get_text("dict", sort=True)
                    for blk in tdict.get("blocks") or []:
                        if blk.get("type") != 0:
                            continue
                        for ln in blk.get("lines") or []:
                            txt = "".join(str(sp.get("text") or "") for sp in (ln.get("spans") or [])).strip()
                            if eq_pat.search(txt):
                                x1 = float(ln["bbox"][2]) / pw
                                if x1 >= 0.65 or len(txt) <= len(num) + 6:
                                    y0 = float(ln["bbox"][1])
                                    return {
                                        "found": True,
                                        "target_page": p_idx + 1,
                                        "target_y": round(max(0.0, min(0.95, max(0.0, y0 / ph - 0.04))), 4),
                                        "label": f"公式 ({num}) · 第 {p_idx + 1} 页",
                                    }
                return {"found": False, "label": f"未找到公式 ({num})"}

            # Section N: try TOC first
            if kind_raw.startswith("sec"):
                toc = book.get("toc") or []
                sec_toc_pat = re.compile(rf"^(?:section\s+)?{re.escape(num)}(?:\b|[.:\s])", re.IGNORECASE)
                for t in toc:
                    if sec_toc_pat.match(str(t.get("title") or "").strip()):
                        tp = max(1, min(n_pages, int(t.get("page") or 1)))
                        return {
                            "found": True,
                            "target_page": tp,
                            "target_y": 0.0,
                            "label": f"{t.get('title')} · 第 {tp} 页",
                        }

            # Build canonical prefixes for caption/heading search
            prefix_map = {
                "fig": r"(?:Figures?|Figs?\.)",
                "tab": r"(?:Tables?|Tabs?\.)",
                "thm": r"(?:Theorems?|Thms?\.)",
                "the": r"(?:Theorems?|Thms?\.)",
                "lem": r"Lemmas?",
                "pro": r"(?:Propositions?|Props?\.)",
                "cor": r"(?:Corollary|Corollaries)",
                "def": r"(?:Definitions?|Defs?\.)",
                "alg": r"(?:Algorithms?|Algs?\.)",
                "sec": r"(?:Sections?|Secs?\.)?",
            }
            key3 = kind_raw[:3]
            pref_rx = prefix_map.get(key3, re.escape(kind_raw))
            if key3 == "sec":
                cap_pat = re.compile(rf"^\s*(?:(?:Sections?|Secs?\.)\s+)?{re.escape(num)}(?:\.|\s)+[A-Z]", re.IGNORECASE)
            else:
                cap_pat = re.compile(rf"^\s*{pref_rx}\s*{re.escape(num)}(?:\s*[:.—–\-]|\s+[A-Z])", re.IGNORECASE)

            order = sorted(range(n_pages), key=lambda i: abs((i + 1) - from_page))
            for p_idx in order:
                page = doc[p_idx]
                ph = max(1.0, float(page.rect.height))
                tdict = page.get_text("dict", sort=True)
                for blk in tdict.get("blocks") or []:
                    if blk.get("type") != 0:
                        continue
                    for ln in blk.get("lines") or []:
                        txt = "".join(str(sp.get("text") or "") for sp in (ln.get("spans") or [])).strip()
                        if cap_pat.match(txt):
                            y0 = float(ln["bbox"][1])
                            # For figures, the graphic is often ABOVE the caption; shift clip slightly higher
                            y_frac = y0 / ph
                            if key3 == "fig":
                                y_frac = max(0.0, y_frac - 0.24)
                            return {
                                "found": True,
                                "target_page": p_idx + 1,
                                "target_y": round(max(0.0, min(0.92, y_frac)), 4),
                                "label": f"{raw} · 第 {p_idx + 1} 页",
                            }

        return {"found": False, "label": f"未找到引用目标「{raw}」"}
    finally:
        doc.close()


def render_pdf_preview_png(
    book_id: str,
    page_num: int,
    target_y: float,
    data_dir: Path,
    theme: str = "dark",
    variant: str = "orig",
    target_width: int = 1120,
    height_ratio: float = 0.44,
) -> bytes:
    """Render a crisp HiDPI cropped PNG around (page_num, target_y) for Smart-Jump popover preview."""
    import io
    import fitz
    import numpy as np
    from PIL import Image

    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None:
        raise FileNotFoundError("未找到该书籍")
    fp = _resolve_pdf_file_for_variant(book, data_dir, variant=variant)

    clean_theme = "dark" if str(theme).lower() == "dark" else "light"
    req_w = max(560, min(2200, int(target_width or 1120)))
    hr = max(0.22, min(0.85, float(height_ratio or 0.44)))

    doc = fitz.open(str(fp))
    try:
        if page_num < 1 or page_num > doc.page_count:
            raise ValueError(f"页码超出范围（1–{doc.page_count}）")
        page = doc[page_num - 1]
        _strip_ps_annots_in_memory(page)
        rect = page.rect
        pw = max(1.0, float(rect.width))
        ph = max(1.0, float(rect.height))

        ty = max(0.0, min(0.98, float(target_y or 0.0)))
        y0_frac = max(0.0, ty - 0.045)
        y1_frac = min(1.0, y0_frac + hr)
        if y1_frac - y0_frac < hr:
            y0_frac = max(0.0, y1_frac - hr)

        clip = fitz.Rect(rect.x0, rect.y0 + y0_frac * ph, rect.x1, rect.y0 + y1_frac * ph)
        scale = max(1.2, min(4.0, float(req_w) / pw))
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=clip, alpha=False)

        if clean_theme == "dark":
            arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
            out_arr = _apply_twilight_rgb(arr)
            buf = io.BytesIO()
            Image.fromarray(out_arr, mode="RGB").save(buf, format="PNG", compress_level=1)
            return buf.getvalue()
        return pix.tobytes("png")
    finally:
        doc.close()


def get_book_epub_chapter(book_id: str, chapter_idx: int, data_dir: Path) -> dict:
    detail = get_book_detail(book_id, data_dir)
    if get_book_render_mode(detail) != "chapter":
        raise ValueError("该书籍格式不支持章节 HTML 阅读")
    chapters = detail.get("chapters") or []
    if chapter_idx < 0 or chapter_idx >= len(chapters):
        raise ValueError(f"章节索引超出范围（0–{max(0, len(chapters) - 1)}）")

    ch = chapters[chapter_idx]
    cs = get_book_content_source(detail)
    bdir = _book_dir(data_dir, book_id)

    if cs == "chapters":
        ch_file = (bdir / ch["path"]).resolve()
        if not ch_file.is_file():
            # Auto-rebuild cached chapters if missing while source file still exists
            src_fp = _resolve_book_file(detail, data_dir)
            if not src_fp.is_file():
                raise FileNotFoundError(f"章节缓存及原书籍文件不存在：{src_fp}")
            _extract_book_structure(src_fp, detail["format"], book_id, bdir)
            ch_file = (bdir / ch["path"]).resolve()
            if not ch_file.is_file():
                raise FileNotFoundError(f"章节缓存不存在：{ch['path']}")
        ch_json = json.loads(ch_file.read_text(encoding="utf-8"))
        body_html = ch_json.get("body_html") or ""
        plain_text = ch_json.get("plain_text") or ""
        ch_heading = ch_json.get("title") or ""
    else:
        fp = _resolve_content_file(detail, data_dir)
        if not fp.is_file():
            raise FileNotFoundError(f"原书籍文件不存在：{fp}")
        zpath = ch["path"]
        with zipfile.ZipFile(str(fp), "r") as zf:
            raw = zf.read(zpath)
        body_html, plain_text, ch_heading = _sanitize_epub_chapter_html(raw, zpath, book_id)

    ai_cache = _read_unit_ai_cache(data_dir, book_id, f"ch-{chapter_idx}")
    ai_trans = ai_cache.get("ai_translation")
    if isinstance(ai_trans, dict) and int(ai_trans.get("schema_ver") or 1) < 2:
        ai_trans = None
    return {
        "book_id": book_id,
        "chapter_idx": chapter_idx,
        "chapter_count": len(chapters),
        "title": ch_heading or ch.get("title") or f"Section {chapter_idx + 1}",
        "body_html": body_html,
        "plain_text": plain_text,
        "ai_summary": ai_cache.get("ai_summary") or None,
        "ai_translation": ai_trans,
    }


def get_book_epub_asset(book_id: str, asset_path: str, data_dir: Path) -> tuple[bytes, str]:
    books = _read_registry(data_dir)
    book = next((b for b in books if b.get("id") == book_id), None)
    if book is None or get_book_render_mode(book) != "chapter":
        raise FileNotFoundError("未找到该电子书")

    clean_rel = posixpath.normpath(unquote(asset_path)).lstrip("/")
    if not clean_rel or clean_rel.startswith(".."):
        raise ValueError("非法资源路径")

    # 1. Check extracted local assets directory first (used by FB2 and MOBI7 HTML)
    bdir = _book_dir(data_dir, book_id)
    assets_root = (bdir / "assets").resolve()
    if assets_root.is_dir():
        cand = (assets_root / clean_rel).resolve()
        if str(cand).startswith(str(assets_root) + os.sep) and cand.is_file():
            ctype, _ = mimetypes.guess_type(str(cand))
            return cand.read_bytes(), (ctype or "application/octet-stream")
        # Case-insensitive or basename fallback within assets_root
        low_rel = clean_rel.lower()
        low_base = posixpath.basename(clean_rel).lower()
        base_match: Path | None = None
        for sub in assets_root.rglob("*"):
            if not sub.is_file():
                continue
            rel_s = sub.relative_to(assets_root).as_posix().lower()
            if rel_s == low_rel:
                ctype, _ = mimetypes.guess_type(str(sub))
                return sub.read_bytes(), (ctype or "application/octet-stream")
            if base_match is None and sub.name.lower() == low_base:
                base_match = sub
        if base_match is not None:
            ctype, _ = mimetypes.guess_type(str(base_match))
            return base_match.read_bytes(), (ctype or "application/octet-stream")

    # 2. Fall back to EPUB zip container (native EPUB or MOBI/AZW3 converted.epub)
    if get_book_content_source(book) != "epub":
        raise FileNotFoundError(f"书籍资源不存在：{clean_rel}")

    fp = _resolve_content_file(book, data_dir)
    if not fp.is_file():
        raise FileNotFoundError("电子书文件不存在")

    with zipfile.ZipFile(str(fp), "r") as zf:
        names = set(zf.namelist())
        target = clean_rel if clean_rel in names else next((n for n in names if n.lower() == clean_rel.lower()), None)
        if not target:
            raise FileNotFoundError(f"电子书资源不存在：{clean_rel}")
        data = zf.read(target)
    ctype, _ = mimetypes.guess_type(target)
    return data, (ctype or "application/octet-stream")


# ---------------------------------------------------------------------------
# Book AI Summary & AI Translation (Local Ollama)
# ---------------------------------------------------------------------------

def generate_book_ai_summary(
    book_id: str,
    unit_key: str,
    data_dir: Path,
    model: str = "",
    force_refresh: bool = False,
) -> dict:
    ai_cache = _read_unit_ai_cache(data_dir, book_id, unit_key)
    existing = ai_cache.get("ai_summary")
    if (
        not force_refresh
        and isinstance(existing, dict)
        and (existing.get("points") or existing.get("tldr_zh") or existing.get("tldr_en"))
    ):
        return existing

    detail = get_book_detail(book_id, data_dir)
    rm = get_book_render_mode(detail)
    if unit_key.startswith("ch-") and rm == "chapter":
        ch_idx = int(unit_key[3:])
        ch = get_book_epub_chapter(book_id, ch_idx, data_dir)
        title = f"{detail['title']} — {ch['title']}"
        body_text = ch.get("plain_text") or ""
    elif unit_key.startswith("p-") and rm == "page":
        pg = int(unit_key[2:])
        pg_data = get_book_page_text(book_id, pg, data_dir)
        title = f"{detail['title']} (Page {pg})"
        body_text = pg_data.get("plain_text") or ""
    else:
        raise ValueError("无效的书籍章节或页码标识")

    if not body_text.strip():
        raise ValueError("当前页/章节没有可提取的文本（纯图片扫描页无法直接生成 AI 摘要）")

    if len(body_text) > MAX_AI_SUMMARY_CHARS:
        body_text = body_text[:MAX_AI_SUMMARY_CHARS].rsplit(" ", 1)[0] + "\n...[truncated]"

    chosen_model = (model or "").strip()
    if not chosen_model:
        chosen_model = list_ollama_models()["default_model"]

    summary = _call_ollama_bilingual_summary(title, body_text, chosen_model)
    ai_cache["ai_summary"] = summary
    _write_unit_ai_cache(data_dir, book_id, unit_key, ai_cache)
    return summary


_EPUB_TRANSLATE_TAGS = ("h1", "h2", "h3", "h4", "p", "div", "blockquote", "li", "figcaption", "dt", "dd", "td", "th")


def _build_page_paragraphs_from_lines(lines: list[dict]) -> list[str]:
    """Group PDF/DjVu visual lines into clean reading paragraphs based on vertical gaps."""
    if not lines:
        return []
    paras: list[str] = []
    cur_parts: list[str] = []
    prev_y1 = None
    prev_h = None

    for ln in lines:
        txt = str(ln.get("text") or "").strip()
        if not txt:
            continue
        y0 = float(ln.get("y0") or 0)
        y1 = float(ln.get("y1") or 0)
        h = max(0.008, y1 - y0)
        if prev_y1 is not None and prev_h is not None:
            gap = y0 - prev_y1
            if gap > max(prev_h * 0.9, 0.016) or y0 < prev_y1 - prev_h * 1.5:
                if cur_parts:
                    paras.append(_join_hyphenated_lines(cur_parts))
                    cur_parts = []
        cur_parts.append(txt)
        prev_y1 = y1
        prev_h = h

    if cur_parts:
        paras.append(_join_hyphenated_lines(cur_parts))
    return [p for p in paras if p.strip()]


def _join_hyphenated_lines(parts: list[str]) -> str:
    out = ""
    for p in parts:
        if not out:
            out = p
        elif out.endswith("-") and len(out) >= 2 and out[-2].isalpha() and p and p[0].islower():
            out = out[:-1] + p
        else:
            out = out + " " + p
    return re.sub(r"\s+", " ", out).strip()


# ---------------------------------------------------------------------------
# In-Place Copy-on-Translate Engines (PDF, EPUB, FB2, MOBI/AZW -> EPUB)
# Note: DjVu intentionally remains text-overlay view without modifying file copy.
# ---------------------------------------------------------------------------

_PDF_MATH_CHARS = set("=+-−×÷∑∫∏≤≥≠≈∈∉∀∃→←↔⇒⇔√∞∂∇^_|~∝±·°∠⊥∥⊂⊃⊆⊇∪∩αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΥΦΨΩ")


def _pdf_color_to_hex(color_int: int) -> str:
    try:
        r = (int(color_int) >> 16) & 0xFF
        g = (int(color_int) >> 8) & 0xFF
        b = int(color_int) & 0xFF
        # Keep near-black crisp #111111 so Twilight LUT maps it cleanly to #bfb5a7
        if r < 45 and g < 45 and b < 45:
            return "#111111"
        return f"#{r:02x}{g:02x}{b:02x}"
    except Exception:
        return "#111111"


def _is_pdf_block_translatable(
    text: str,
    rect,
    img_rects: list,
    page_rect,
    is_mono: bool,
    line_count: int,
) -> bool:
    s = (text or "").strip()
    if len(s) < 2:
        return False

    # Skip pure numbers / punctuation / isolated section numbers / bare citations like "[12]"
    non_space = re.sub(r"\s+", "", s)
    if not non_space:
        return False
    alpha_chars = [ch for ch in non_space if ch.isalpha()]
    if len(alpha_chars) < 3:
        return False
    words = re.findall(r"[A-Za-z\u00C0-\u024F\u0400-\u04FF]{2,}", s)
    if not words:
        return False

    # Skip bare URL / footnote-URL lines (e.g. "1https://...")
    if re.match(r"^\d*\s*https?://\S+$", s, re.IGNORECASE):
        return False

    # Skip running header / footer lines carrying a page number (e.g. "1.2 CONCEPTS 17", "14 CONTENTS")
    page_h = max(1.0, float(page_rect.height))
    if line_count <= 2 and len(s) < 80:
        if (rect.y1 < page_h * 0.15 or rect.y0 > page_h * 0.90) and re.search(r"(^\d+\b|\b\d+$)", s):
            return False

    # Skip short diagram/chart labels sitting on top of a raster image
    blk_area = max(1.0, float(rect.width * rect.height))
    for ir in img_rects:
        inter = rect & ir
        if not inter.is_empty:
            overlap_ratio = float(inter.width * inter.height) / blk_area
            if overlap_ratio > 0.35 and len(s) < 55:
                return False

    # Skip multi-line monospace code listings
    if is_mono and line_count >= 2:
        if any(tok in s for tok in ("{", "}", ";", "def ", "class ", "import ", "return ", "=>", "==")):
            return False

    # Skip display math equations (high density of math symbols & few normal >=4-letter words)
    math_hits = sum(1 for ch in non_space if ch in _PDF_MATH_CHARS)
    long_words = [w for w in words if len(w) >= 4]
    if math_hits >= 3 and (math_hits / max(1, len(non_space))) > 0.25 and len(long_words) < 4:
        return False

    return True


def _format_pdf_block_inline_markdown(lines: list[dict], block_bold: bool, block_italic: bool) -> str:
    """Reconstruct block text preserving inline **bold** and *italic* spans (unless the whole block has that style)."""
    line_strs: list[str] = []
    for ln in lines:
        spans = ln.get("spans") or []
        runs: list[tuple[bool, bool, str]] = []
        for sp in spans:
            raw_t = str(sp.get("text") or "")
            if not raw_t:
                continue
            flags = int(sp.get("flags") or 0)
            fname = str(sp.get("font") or "").lower()
            sp_bold = (not block_bold) and bool(
                (flags & 16) or any(k in fname for k in ("bold", "medi", "demi", "black", "heavy"))
            )
            sp_ital = (not block_italic) and bool(
                (flags & 2) or any(k in fname for k in ("ital", "obli", "slant"))
            )
            if not raw_t.strip():
                if runs:
                    pb, pi, pt = runs[-1]
                    runs[-1] = (pb, pi, pt + raw_t)
                else:
                    runs.append((False, False, raw_t))
                continue
            if runs and runs[-1][0] == sp_bold and runs[-1][1] == sp_ital:
                pb, pi, pt = runs[-1]
                runs[-1] = (pb, pi, pt + raw_t)
            else:
                runs.append((sp_bold, sp_ital, raw_t))

        merged: list[tuple[bool, bool, str]] = []
        for rb, ri, rt in runs:
            if merged and merged[-1][0] == rb and merged[-1][1] == ri:
                pb, pi, pt = merged[-1]
                merged[-1] = (pb, pi, pt + rt)
            else:
                merged.append((rb, ri, rt))

        parts: list[str] = []
        for rb, ri, rt in merged:
            if not rt.strip():
                parts.append(rt)
                continue
            lead = rt[:len(rt) - len(rt.lstrip())]
            trail = rt[len(rt.rstrip()):]
            core = rt.strip()
            if (rb or ri) and any(ch.isalnum() for ch in core):
                if rb and ri:
                    parts.append(f"{lead}***{core}***{trail}")
                elif rb:
                    parts.append(f"{lead}**{core}**{trail}")
                else:
                    parts.append(f"{lead}*{core}*{trail}")
            else:
                parts.append(rt)
        ln_out = "".join(parts).strip()
        if ln_out:
            line_strs.append(ln_out)
    return _join_hyphenated_lines(line_strs)


def _extract_pdf_translatable_blocks(page) -> list[dict]:
    """Extract prose/heading/caption text blocks from a PDF page with exact geometry, inline bold/italic & hanging indent."""
    import fitz  # type: ignore

    page_rect = page.rect
    page_w = max(1.0, float(page_rect.width))
    d = page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)
    raw_blocks = d.get("blocks") or []

    img_rects = [fitz.Rect(b["bbox"]) for b in raw_blocks if b.get("type") == 1]
    all_raw_rects = [fitz.Rect(b["bbox"]) for b in raw_blocks if b.get("bbox")]

    candidates: list[dict] = []
    for raw_idx, b in enumerate(raw_blocks):
        if b.get("type") != 0:
            continue
        bbox = b.get("bbox")
        if not bbox or len(bbox) != 4:
            continue
        rect = fitz.Rect(bbox)
        if rect.width < 12 or rect.height < 6:
            continue

        lines = b.get("lines") or []
        line_texts: list[str] = []
        total_chars = 0
        weighted_size = 0.0
        bold_chars = 0
        italic_chars = 0
        mono_chars = 0
        sans_chars = 0
        color_counts: dict[int, int] = {}

        for ln in lines:
            spans = ln.get("spans") or []
            ln_str = "".join(str(sp.get("text") or "") for sp in spans).strip()
            if ln_str:
                line_texts.append(ln_str)
            for sp in spans:
                t = str(sp.get("text") or "").strip()
                if not t:
                    continue
                n = len(t)
                total_chars += n
                weighted_size += float(sp.get("size") or 10.0) * n
                flags = int(sp.get("flags") or 0)
                fname = str(sp.get("font") or "").lower()
                if (flags & 16) or any(k in fname for k in ("bold", "medi", "demi", "black", "heavy")):
                    bold_chars += n
                if (flags & 2) or any(k in fname for k in ("ital", "obli", "slant")):
                    italic_chars += n
                if (flags & 8) or any(k in fname for k in ("mono", "courier", "consolas", "cmtt", "code")):
                    mono_chars += n
                if any(k in fname for k in ("sans", "helv", "arial", "gothic", "calibri", "roboto", "inter", "cmss", "sfss", "lato", "avenir", "myriad", "frutiger")):
                    sans_chars += n
                elif not (flags & 4) and not any(k in fname for k in ("serif", "roman", "rom", "times", "cmr", "cmti", "cmbx", "georgia", "garamond", "palatino", "charis", "cambria", "book", "minion", "baskerville", "linlibertine")):
                    if "grotesk" in fname or "verdana" in fname or "tahoma" in fname:
                        sans_chars += n
                col = int(sp.get("color") or 0)
                color_counts[col] = color_counts.get(col, 0) + n

        if not line_texts or total_chars == 0:
            continue

        joined_plain = _join_hyphenated_lines(line_texts)
        is_mono = (mono_chars / total_chars) > 0.65
        if not _is_pdf_block_translatable(joined_plain, rect, img_rects, page_rect, is_mono, len(line_texts)):
            continue

        avg_size = max(6.5, min(28.0, weighted_size / total_chars))
        is_bold = (bold_chars / total_chars) > 0.72
        is_italic = (italic_chars / total_chars) > 0.72
        is_sans = (sans_chars / total_chars) > 0.55
        dom_color = max(color_counts.items(), key=lambda kv: kv[1])[0] if color_counts else 0
        color_hex = _pdf_color_to_hex(dom_color)

        styled_text = _format_pdf_block_inline_markdown(lines, is_bold, is_italic) or joined_plain

        # Count distinct visual rows (LaTeX often splits "4.3" and "Title" on same y into 2 line entries)
        row_ys: list[float] = []
        for ln in lines:
            lb = ln.get("bbox")
            if not lb or len(lb) != 4:
                continue
            ym = (float(lb[1]) + float(lb[3])) * 0.5
            if not any(abs(ym - ry) < max(3.5, avg_size * 0.45) for ry in row_ys):
                row_ys.append(ym)
        visual_lines = max(1, len(row_ys)) if row_ys else len(line_texts)

        candidates.append({
            "raw_indices": {raw_idx},
            "bbox": [float(rect.x0), float(rect.y0), float(rect.x1), float(rect.y1)],
            "plain_text": joined_plain,
            "text": styled_text,
            "font_size": round(avg_size, 2),
            "is_bold": is_bold,
            "is_italic": is_italic,
            "is_sans": is_sans,
            "color": color_hex,
            "line_count": visual_lines,
            "hanging_indent": 0.0,
        })

    # Merge hanging-indent description-list pairs (e.g., "**SmolLM** [Allal et al.] ..." line 1 + indented lines 2-5)
    merged_blocks: list[dict] = []
    i = 0
    while i < len(candidates):
        cur = candidates[i]
        if i + 1 < len(candidates):
            nxt = candidates[i + 1]
            cx0, cy0, cx1, cy1 = cur["bbox"]
            nx0, ny0, nx1, ny1 = nxt["bbox"]
            indent = nx0 - cx0
            vgap = ny0 - cy1
            if (
                cur["line_count"] <= 2
                and not cur["is_bold"]
                and not nxt["is_bold"]
                and 8.0 <= indent <= 75.0
                and -3.0 <= vgap <= cur["font_size"] * 0.55
                and abs(cur["font_size"] - nxt["font_size"]) <= 0.8
                and (cx1 - cx0) >= page_w * 0.42
                and nx1 <= cx1 + 15.0
                and (not _ends_with_sentence_terminal(cur["plain_text"]) or cur["text"].startswith("**"))
            ):
                cur = {
                    **cur,
                    "raw_indices": cur["raw_indices"] | nxt["raw_indices"],
                    "bbox": [min(cx0, nx0), min(cy0, ny0), max(cx1, nx1), max(cy1, ny1)],
                    "plain_text": _join_hyphenated_lines([cur["plain_text"], nxt["plain_text"]]),
                    "text": _join_hyphenated_lines([cur["text"], nxt["text"]]),
                    "line_count": cur["line_count"] + nxt["line_count"],
                    "hanging_indent": round(indent, 2),
                }
                i += 2
                merged_blocks.append(cur)
                continue
        merged_blocks.append(cur)
        i += 1

    # Compute safe target_bbox with generous vertical headroom for single-line headings so relative font sizes never shrink
    out: list[dict] = []
    for blk in merged_blocks:
        rect = fitz.Rect(blk["bbox"])
        avg_size = float(blk["font_size"])
        line_count = int(blk["line_count"])
        raw_set = blk["raw_indices"]

        blk_center = (rect.x0 + rect.x1) * 0.5
        if line_count <= 2 and rect.width < page_w * 0.62 and abs(blk_center - page_w * 0.5) < 14.0:
            align = "center"
        elif line_count >= 3 and rect.width > page_w * 0.35:
            align = "justify"
        else:
            align = "left"

        pad_r = min(4.0, max(0.0, page_rect.x1 - rect.x1 - 4.0))
        max_pad_b = max(14.0, avg_size * 1.25) if line_count <= 2 else max(8.0, avg_size * 0.65)
        pad_b = min(max_pad_b, max(0.0, page_rect.y1 - rect.y1 - 4.0))
        for j, other in enumerate(all_raw_rects):
            if j in raw_set:
                continue
            if other.x0 < rect.x1 + 2.0 and other.x1 > rect.x0 - 2.0 and other.y0 >= rect.y1 - 0.5:
                gap_b = max(0.0, other.y0 - rect.y1 - 1.5)
                if gap_b < pad_b:
                    pad_b = gap_b
            if other.y0 < rect.y1 + 1.0 and other.y1 > rect.y0 - 1.0 and other.x0 >= rect.x1 - 0.5:
                gap_r = max(0.0, other.x0 - rect.x1 - 2.0)
                if gap_r < pad_r:
                    pad_r = gap_r

        if line_count == 1 and (blk["is_bold"] or avg_size >= 11.0) and pad_r >= 2.5:
            extra_r = min(140.0, max(0.0, page_rect.x1 - rect.x1 - 36.0))
            for j, other in enumerate(all_raw_rects):
                if j in raw_set:
                    continue
                if other.y0 < rect.y1 + 2.0 and other.y1 > rect.y0 - 2.0 and other.x0 >= rect.x1 - 0.5:
                    extra_r = min(extra_r, max(0.0, other.x0 - rect.x1 - 4.0))
            pad_r = max(pad_r, extra_r)

        target_bbox = [
            float(rect.x0),
            max(0.0, float(rect.y0) - 0.8),
            min(float(page_rect.x1), float(rect.x1) + pad_r),
            min(float(page_rect.y1), float(rect.y1) + pad_b),
        ]

        out.append({
            "id": len(out),
            "bbox": blk["bbox"],
            "target_bbox": target_bbox,
            "plain_text": blk["plain_text"],
            "text": blk["text"],
            "font_size": blk["font_size"],
            "is_bold": blk["is_bold"],
            "is_italic": blk["is_italic"],
            "is_sans": blk["is_sans"],
            "color": blk["color"],
            "align": align,
            "line_count": line_count,
            "hanging_indent": blk["hanging_indent"],
        })
    return out


_PDF_CJK_FONT_LOCK = threading.Lock()


def _ensure_songti_ttfs(data_dir: Path) -> tuple[Path | None, Path | None]:
    """Ensure Songti SC Regular/Bold TTFs are extracted once from macOS Songti.ttc into data/_fonts/."""
    fonts_dir = data_dir / "_fonts"
    reg_ttf = fonts_dir / "SongtiSC-Regular.ttf"
    bold_ttf = fonts_dir / "SongtiSC-Bold.ttf"
    ttc_path = Path("/System/Library/Fonts/Supplemental/Songti.ttc")

    if not (reg_ttf.is_file() and bold_ttf.is_file()):
        with _PDF_CJK_FONT_LOCK:
            fonts_dir.mkdir(parents=True, exist_ok=True)
            if not (reg_ttf.is_file() and bold_ttf.is_file()) and ttc_path.is_file():
                try:
                    from fontTools.ttLib import TTCollection  # type: ignore

                    ttc = TTCollection(str(ttc_path))
                    reg_face = None
                    bold_face = None
                    for f in ttc.fonts:
                        ps = (f["name"].getDebugName(6) or "").lower()
                        full = (f["name"].getDebugName(4) or "").lower()
                        if "songti-sc-regular" in ps or full == "songti sc regular":
                            reg_face = f
                        elif "songti-sc-bold" in ps or full == "songti sc bold":
                            bold_face = f
                    if reg_face is not None and not reg_ttf.is_file():
                        tmp_r = reg_ttf.with_suffix(".tmp")
                        reg_face.save(str(tmp_r))
                        tmp_r.replace(reg_ttf)
                    if bold_face is not None and not bold_ttf.is_file():
                        tmp_b = bold_ttf.with_suffix(".tmp")
                        bold_face.save(str(tmp_b))
                        tmp_b.replace(bold_ttf)
                except Exception:
                    pass

    return (
        reg_ttf if reg_ttf.is_file() else None,
        bold_ttf if bold_ttf.is_file() else None,
    )


def _subset_ttf_to_path(src_ttf: Path, dst_ttf: Path, text: str, slant_deg: float = 0.0) -> bool:
    """Subset a TTF to only the characters present in `text` via fontTools, optionally shearing into true oblique italic."""
    try:
        import logging
        import math
        from fontTools.subset import Options, Subsetter  # type: ignore
        from fontTools.ttLib import TTFont  # type: ignore

        logging.getLogger("fontTools.subset").setLevel(logging.ERROR)
        logging.getLogger("fontTools.ttLib").setLevel(logging.ERROR)
        chars = "".join(sorted(set(text or "")))
        if not chars:
            return False
        font = TTFont(str(src_ttf))
        try:
            opts = Options()
            opts.layout_features = ["*"]
            opts.name_IDs = ["*"]
            subsetter = Subsetter(options=opts)
            subsetter.populate(text=chars)
            subsetter.subset(font)
            if abs(slant_deg) > 0.1 and "glyf" in font:
                shear = math.tan(math.radians(slant_deg))
                glyf = font["glyf"]
                for gname in glyf.keys():
                    g = glyf[gname]
                    if g.isComposite():
                        for comp in g.components:
                            if hasattr(comp, "x") and hasattr(comp, "y"):
                                comp.x = int(round(comp.x + comp.y * shear))
                    elif g.numberOfContours > 0 and hasattr(g, "coordinates"):
                        coords = g.coordinates
                        for ci in range(len(coords)):
                            x, y = coords[ci]
                            coords[ci] = (int(round(x + y * shear)), y)
                        g.recalcBounds(glyf)
                if "head" in font:
                    font["head"].macStyle |= 0x0002
                if "OS/2" in font:
                    font["OS/2"].fsSelection = (font["OS/2"].fsSelection & ~0x0040) | 0x0001
                if "post" in font:
                    font["post"].italicAngle = -float(slant_deg)
            font.save(str(dst_ttf))
        finally:
            font.close()
        return dst_ttf.is_file() and dst_ttf.stat().st_size > 0
    except Exception:
        return False


_LATIN_FONT_PATHS = {
    ("serif", False, False): Path("/System/Library/Fonts/Supplemental/Times New Roman.ttf"),
    ("serif", True, False): Path("/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf"),
    ("serif", False, True): Path("/System/Library/Fonts/Supplemental/Times New Roman Italic.ttf"),
    ("serif", True, True): Path("/System/Library/Fonts/Supplemental/Times New Roman Bold Italic.ttf"),
    ("sans", False, False): Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
    ("sans", True, False): Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    ("sans", False, True): Path("/System/Library/Fonts/Supplemental/Arial Italic.ttf"),
    ("sans", True, True): Path("/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf"),
}


_LATIN_SPAN_RE = re.compile(r"[\u0020-\u1FFF]+")
_HAS_LATIN_ALNUM_RE = re.compile(r"[A-Za-z0-9\u00C0-\u024F\u0370-\u04FF]")


_INLINE_MD_TOKEN_RE = re.compile(
    r"`([^`\n]{1,160})`"
    r"|\*\*\*([^\*\n]{1,200}?)\*\*\*"
    r"|\*\*([^\*\n]{1,240}?)\*\*"
    r"|(?<!\*)\*([^\*\n]{1,200}?)\*(?!\*)"
)


def _iter_inline_styled_segments(text: str, base_bold: bool, base_italic: bool):
    """Yield (eff_bold, eff_italic, is_code, plain_segment) from text with **bold**, *italic*, `code`."""
    pos = 0
    for m in _INLINE_MD_TOKEN_RE.finditer(text or ""):
        if m.start() > pos:
            yield (base_bold, base_italic, False, text[pos:m.start()])
        if m.group(1) is not None:
            yield (base_bold, base_italic, True, m.group(1))
        elif m.group(2) is not None:
            yield (True, True, False, m.group(2))
        elif m.group(3) is not None:
            yield (True, base_italic, False, m.group(3))
        elif m.group(4) is not None:
            yield (base_bold, True, False, m.group(4))
        pos = m.end()
    if pos < len(text or ""):
        yield (base_bold, base_italic, False, (text or "")[pos:])


def _wrap_latin_runs_in_escaped(plain_seg: str, use_latin_span: bool) -> str:
    if not use_latin_span:
        return html_lib.escape(plain_seg)
    parts: list[str] = []
    pos = 0
    for m in _LATIN_SPAN_RE.finditer(plain_seg):
        seg = m.group(0)
        if not _HAS_LATIN_ALNUM_RE.search(seg):
            continue
        if m.start() > pos:
            parts.append(html_lib.escape(plain_seg[pos:m.start()]))
        parts.append(f'<span class="lat">{html_lib.escape(seg)}</span>')
        pos = m.end()
    if pos < len(plain_seg):
        parts.append(html_lib.escape(plain_seg[pos:]))
    return "".join(parts)


def _build_mixed_zh_latin_html(zh_text: str, use_latin_span: bool, base_bold: bool = False, base_italic: bool = False) -> str:
    """Render **bold**, *italic*, `code` + <span class='lat'> runs for crisp Times/Arial + Songti/Kaiti pairing."""
    out_parts: list[str] = []
    for eff_b, eff_i, is_code, seg in _iter_inline_styled_segments(zh_text, base_bold, base_italic):
        if not seg:
            continue
        if is_code:
            out_parts.append(f"<code>{html_lib.escape(seg)}</code>")
            continue
        inner = _wrap_latin_runs_in_escaped(seg, use_latin_span)
        add_b = eff_b and not base_bold
        add_i = eff_i and not base_italic
        if add_b and add_i:
            out_parts.append(f"<strong><em>{inner}</em></strong>")
        elif add_b:
            out_parts.append(f"<strong>{inner}</strong>")
        elif add_i:
            out_parts.append(f"<em>{inner}</em>")
        else:
            out_parts.append(inner)
    return "<p>" + "".join(out_parts) + "</p>"


def _write_pdf_translated_pages_batch(
    orig_pdf: Path,
    translated_pdf: Path,
    page_entries: list[tuple[int, list[dict], dict[int, str], bool]],
    bdir: Path,
    book_id: str,
    model: str = "",
) -> None:
    """Apply selective text redaction + Latin (Times/Arial) & Songti/Kaiti paired htmlbox replacement."""
    import fitz  # type: ignore

    if not page_entries:
        return

    data_dir = bdir.parent.parent
    reg_ttf, bold_ttf = _ensure_songti_ttfs(data_dir)

    cjk_reg_chars: set[str] = set()
    cjk_bold_chars: set[str] = set()
    cjk_ital_chars: set[str] = set()
    cjk_bold_ital_chars: set[str] = set()
    latin_chars_by_style: dict[tuple[str, bool, bool], set[str]] = {}

    for _, blocks, translated_map, _ in page_entries:
        for blk in blocks:
            zh = (translated_map.get(blk["id"]) or "").strip()
            if not zh:
                continue
            base_b = bool(blk.get("is_bold"))
            base_i = bool(blk.get("is_italic"))
            lkind = "sans" if blk.get("is_sans") else "serif"
            for eff_b, eff_i, is_code, seg in _iter_inline_styled_segments(zh, base_b, base_i):
                if is_code:
                    continue
                lbucket = latin_chars_by_style.setdefault((lkind, eff_b, eff_i), set())
                if eff_b and eff_i:
                    cjk_bucket = cjk_bold_ital_chars
                elif eff_i:
                    cjk_bucket = cjk_ital_chars
                elif eff_b:
                    cjk_bucket = cjk_bold_chars
                else:
                    cjk_bucket = cjk_reg_chars
                for ch in seg:
                    if ord(ch) < 0x2000:
                        lbucket.add(ch)
                        if not _HAS_LATIN_ALNUM_RE.match(ch):
                            cjk_bucket.add(ch)
                    else:
                        cjk_bucket.add(ch)

    with tempfile.TemporaryDirectory(prefix="zhfont_") as font_tmp_dir:
        font_tmp = Path(font_tmp_dir)
        css_faces: list[str] = []
        has_song = False
        has_latin_serif = False
        has_latin_sans = False

        if reg_ttf is not None:
            reg_cjk_str = "".join(sorted(cjk_reg_chars or cjk_bold_chars or cjk_ital_chars or cjk_bold_ital_chars))
            sub_reg = font_tmp / "SongtiSC-Regular.ttf"
            if reg_cjk_str and _subset_ttf_to_path(reg_ttf, sub_reg, reg_cjk_str):
                css_faces.append('@font-face { font-family: "zhSong"; src: url("SongtiSC-Regular.ttf"); font-weight: normal; font-style: normal; }')
                has_song = True
        if bold_ttf is not None and cjk_bold_chars:
            sub_bold = font_tmp / "SongtiSC-Bold.ttf"
            if _subset_ttf_to_path(bold_ttf, sub_bold, "".join(sorted(cjk_bold_chars))):
                css_faces.append('@font-face { font-family: "zhSong"; src: url("SongtiSC-Bold.ttf"); font-weight: bold; font-style: normal; }')
                has_song = True
        if reg_ttf is not None and cjk_ital_chars:
            sub_ital = font_tmp / "SongtiSC-Italic.ttf"
            if _subset_ttf_to_path(reg_ttf, sub_ital, "".join(sorted(cjk_ital_chars)), slant_deg=13.5):
                css_faces.append('@font-face { font-family: "zhSong"; src: url("SongtiSC-Italic.ttf"); font-weight: normal; font-style: italic; }')
                has_song = True
        if (bold_ttf or reg_ttf) is not None and cjk_bold_ital_chars:
            sub_bi = font_tmp / "SongtiSC-BoldItalic.ttf"
            if _subset_ttf_to_path(bold_ttf or reg_ttf, sub_bi, "".join(sorted(cjk_bold_ital_chars)), slant_deg=13.5):
                css_faces.append('@font-face { font-family: "zhSong"; src: url("SongtiSC-BoldItalic.ttf"); font-weight: bold; font-style: italic; }')
                has_song = True

        for (lkind, is_b, is_i), ch_set in latin_chars_by_style.items():
            if not ch_set:
                continue
            src_p = _LATIN_FONT_PATHS.get((lkind, is_b, is_i)) or _LATIN_FONT_PATHS.get((lkind, False, False))
            if not src_p or not src_p.is_file():
                continue
            fname = f"latin_{lkind}_{'b' if is_b else 'r'}_{'i' if is_i else 'n'}.ttf"
            dst_p = font_tmp / fname
            if _subset_ttf_to_path(src_p, dst_p, "".join(sorted(ch_set))):
                fam_name = "latinSans" if lkind == "sans" else "latinSerif"
                fw = "bold" if is_b else "normal"
                fs_style = "italic" if is_i else "normal"
                css_faces.append(
                    f'@font-face {{ font-family: "{fam_name}"; src: url("{fname}"); font-weight: {fw}; font-style: {fs_style}; }}'
                )
                if lkind == "sans":
                    has_latin_sans = True
                else:
                    has_latin_serif = True

        font_archive = fitz.Archive(str(font_tmp)) if css_faces else None
        font_face_css = ("\n".join(css_faces) + "\n") if css_faces else ""

        with _get_render_lock(f"{book_id}:translated_copy"):
            is_same_file = orig_pdf.resolve() == translated_pdf.resolve()
            translated_pdf.parent.mkdir(parents=True, exist_ok=True)
            if not is_same_file and not translated_pdf.is_file():
                shutil.copy2(orig_pdf, translated_pdf)

            doc = fitz.open(str(translated_pdf))
            orig_doc = None
            with _ANNOT_LOCK:
                all_anns = _read_annotations_unlocked(data_dir, book_id)
            anns_by_page: dict[int, list[dict]] = {}
            for a in all_anns:
                if a.get("kind") == "page":
                    pg_k = int(a.get("page") or 0)
                    if pg_k >= 1:
                        anns_by_page.setdefault(pg_k, []).append(a)
            anns_modified = False
            try:
                if not is_same_file and any(was_prev for _, _, _, was_prev in page_entries):
                    orig_doc = fitz.open(str(orig_pdf))

                for page_num, blocks, translated_map, was_previously_translated in page_entries:
                    pg_idx = page_num - 1
                    if pg_idx < 0 or pg_idx >= len(doc):
                        raise ValueError(f"页码超出范围：{page_num}")

                    if not is_same_file and was_previously_translated and orig_doc is not None:
                        doc.delete_page(pg_idx)
                        doc.insert_pdf(orig_doc, from_page=pg_idx, to_page=pg_idx, start_at=pg_idx)

                    page = doc[pg_idx]
                    orig_links = list(page.get_links())
                    orig_words = page.get_text("words", sort=True) or []
                    active_pairs: list[tuple[dict, str]] = []
                    for blk in blocks:
                        zh = (translated_map.get(blk["id"]) or "").strip()
                        if not zh:
                            continue
                        active_pairs.append((blk, zh))
                        r = fitz.Rect(blk["bbox"])
                        page.add_redact_annot(r, fill=False)

                    if active_pairs:
                        page.apply_redactions(
                            images=fitz.PDF_REDACT_IMAGE_NONE,
                            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
                        )
                        for blk, zh in active_pairs:
                            trect = fitz.Rect(blk["target_bbox"])
                            fs = max(6.5, min(26.0, float(blk["font_size"]) * 0.96))
                            is_sans = bool(blk.get("is_sans"))
                            is_single_line = int(blk.get("line_count") or 1) == 1
                            hanging = float(blk.get("hanging_indent") or 0.0)
                            lh = 1.12 if is_single_line else 1.28
                            base_fam = '"zhSong", serif' if has_song else ("sans-serif" if is_sans else "serif")
                            latin_fam = ('"latinSans", sans-serif' if has_latin_sans else "sans-serif") if is_sans else ('"latinSerif", serif' if has_latin_serif else "serif")
                            use_latin_span = has_latin_sans if is_sans else has_latin_serif
                            weight = "bold" if blk["is_bold"] else "normal"
                            style = "italic" if blk["is_italic"] else "normal"
                            color = blk.get("color") or "#111111"
                            align = blk.get("align") or "left"
                            indent_css = f"padding-left: {hanging:.2f}pt; text-indent: -{hanging:.2f}pt;" if hanging > 1.0 else ""
                            css = (
                                f"{font_face_css}"
                                f'* {{ font-family: {base_fam}; font-size: {fs:.2f}pt; font-weight: {weight}; '
                                f'font-style: {style}; line-height: {lh:.2f}; color: {color}; '
                                f'text-align: {align}; margin: 0; padding: 0; }}\n'
                                f'p {{ {indent_css} }}\n'
                                f'strong, b {{ font-weight: bold; }}\n'
                                f'em, i {{ font-style: italic; }}\n'
                                f'code {{ font-family: monospace; font-size: {max(6.5, fs * 0.92):.2f}pt; }}\n'
                                f'.lat {{ font-family: {latin_fam}; }}\n'
                                f'strong .lat, b .lat {{ font-family: {latin_fam}; font-weight: bold; }}\n'
                                f'em .lat, i .lat {{ font-family: {latin_fam}; font-style: italic; }}\n'
                                f'strong em .lat, em strong .lat {{ font-family: {latin_fam}; font-weight: bold; font-style: italic; }}'
                            )
                            zh_html = _build_mixed_zh_latin_html(
                                zh,
                                use_latin_span,
                                base_bold=bool(blk["is_bold"]),
                                base_italic=bool(blk["is_italic"]),
                            )
                            try:
                                page.insert_htmlbox(trect, zh_html, css=css, archive=font_archive)
                            except Exception:
                                fallback_css = f"* {{ font-family: serif; font-size: {fs:.2f}pt; line-height: {lh:.2f}; color: #111111; margin: 0; padding: 0; }}"
                                page.insert_htmlbox(trect, f"<p>{html_lib.escape(zh)}</p>", css=fallback_css)

                        if orig_links:
                            _relocate_pdf_page_links(
                                orig_links=orig_links,
                                orig_words=orig_words,
                                zh_page=page,
                                block_bboxes=[fitz.Rect(blk["bbox"]) for blk, _ in active_pairs],
                                target_bboxes=[fitz.Rect(blk["target_bbox"]) for blk, _ in active_pairs],
                            )

                    # Relocate existing English highlights to their aligned Chinese spans (or hide cleanly if unaligned)
                    if anns_by_page.get(page_num):
                        if _relocate_pdf_page_annotations(
                            anns_by_page[page_num],
                            zh_page=page,
                            active_pairs=active_pairs,
                            model=model,
                        ):
                            anns_modified = True
                        _apply_ps_annotations_to_pdf_page(page, anns_by_page[page_num], is_translated_page=True)

                tmp_pdf = translated_pdf.with_name(f".tmp_{translated_pdf.name}")
                doc.save(str(tmp_pdf), garbage=4, deflate=True, use_objstms=1)
                tmp_pdf.replace(translated_pdf)
                if anns_modified:
                    with _ANNOT_LOCK:
                        _write_annotations_unlocked(data_dir, book_id, all_anns)
            finally:
                if orig_doc is not None:
                    orig_doc.close()
                doc.close()

            # Invalidate cached rendered PNGs and text layers for all updated pages
            pages_dir = bdir / "pages"
            if pages_dir.exists():
                for page_num, _, _, _ in page_entries:
                    for stale in pages_dir.glob(f"p{page_num}_zh_*"):
                        try:
                            stale.unlink()
                        except Exception:
                            pass
                    zh_txt = pages_dir / f"p{page_num}_zh.json"
                    if zh_txt.exists():
                        try:
                            zh_txt.unlink()
                        except Exception:
                            pass
                    if is_same_file:
                        for stale in pages_dir.glob(f"p{page_num}_*"):
                            try:
                                stale.unlink()
                            except Exception:
                                pass
                        orig_txt = pages_dir / f"p{page_num}.json"
                        if orig_txt.exists():
                            try:
                                orig_txt.unlink()
                            except Exception:
                                pass


def _build_relocated_link_dict(orig_link: dict, rect, doc=None) -> dict | None:
    import fitz

    if orig_link.get("uri"):
        return {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(rect),
            "uri": str(orig_link["uri"]),
        }
    pg = orig_link.get("page")
    to_pt = orig_link.get("to")
    zoom = float(orig_link.get("zoom") or 0.0)
    if (not isinstance(pg, int) or pg < 0) and doc is not None:
        try:
            resolved = doc.resolve_link(orig_link)
            if isinstance(resolved, dict) and isinstance(resolved.get("page"), int) and resolved["page"] >= 0:
                pg = int(resolved["page"])
                if resolved.get("to") is not None:
                    to_pt = resolved["to"]
                if resolved.get("zoom") is not None:
                    zoom = float(resolved["zoom"] or 0.0)
        except Exception:
            pass
    if isinstance(pg, int) and pg >= 0:
        if not isinstance(to_pt, fitz.Point):
            to_pt = fitz.Point(0, 0)
        return {
            "kind": fitz.LINK_GOTO,
            "from": fitz.Rect(rect),
            "page": int(pg),
            "to": to_pt,
            "zoom": zoom,
        }
    named = orig_link.get("nameddest") or orig_link.get("name")
    if named:
        return {
            "kind": fitz.LINK_NAMED,
            "from": fitz.Rect(rect),
            "name": str(named),
        }
    return None


def _relocate_pdf_page_links(
    orig_links: list[dict],
    orig_words: list,
    zh_page,
    block_bboxes: list | None = None,
    target_bboxes: list | None = None,
) -> int:
    """Relocate original PDF link annotations (citations, cross-refs, URLs) to their new positions on a translated page."""
    import fitz

    if not orig_links:
        return 0

    def _target_key(l: dict) -> tuple:
        return (
            l.get("kind"),
            l.get("page"),
            str(l.get("nameddest") or l.get("name") or ""),
            str(l.get("uri") or ""),
        )

    def _extract_anchor_text(r: fitz.Rect) -> str:
        parts: list[str] = []
        for w in orig_words:
            if len(w) < 5:
                continue
            wx0, wy0, wx1, wy1 = float(w[0]), float(w[1]), float(w[2]), float(w[3])
            mx, my = (wx0 + wx1) * 0.5, (wy0 + wy1) * 0.5
            if r.x0 - 1.5 <= mx <= r.x1 + 1.5 and r.y0 - 1.0 <= my <= r.y1 + 1.0:
                wt = str(w[4] or "").strip()
                if wt:
                    parts.append(wt)
        return " ".join(parts).strip()

    def _find_block_idx(r: fitz.Rect) -> int:
        if not block_bboxes:
            return -1
        cx, cy = (r.x0 + r.x1) * 0.5, (r.y0 + r.y1) * 0.5
        best_i = -1
        best_area = 0.0
        for idx, bb in enumerate(block_bboxes):
            if bb.x0 - 3 <= cx <= bb.x1 + 3 and bb.y0 - 3 <= cy <= bb.y1 + 3:
                return idx
            inter = bb & r
            area = max(0.0, inter.width) * max(0.0, inter.height)
            if area > best_area:
                best_area = area
                best_i = idx
        return best_i if best_area > 0.5 else -1

    # Group consecutive links sharing the exact same destination (e.g. LaTeX hyperref "[Wang et al.," + "2022]")
    groups: list[dict] = []
    for l in orig_links:
        rf = l.get("from")
        if not rf:
            continue
        r = fitz.Rect(rf)
        if r.width <= 0.5 or r.height <= 0.5:
            continue
        k = _target_key(l)
        txt = _extract_anchor_text(r)
        bidx = _find_block_idx(r)
        if (
            groups
            and groups[-1]["key"] == k
            and groups[-1]["block_idx"] == bidx
            and abs(r.y0 - groups[-1]["last_r"].y0) < 22.0
        ):
            if txt:
                groups[-1]["texts"].append(txt)
            groups[-1]["rects"].append(r)
            groups[-1]["last_r"] = r
        else:
            groups.append({
                "key": k,
                "link": l,
                "texts": [txt] if txt else [],
                "rects": [r],
                "first_r": r,
                "last_r": r,
                "block_idx": bidx,
            })

    def _build_candidates(raw_text: str, uri_str: str) -> list[str]:
        cands: list[str] = []

        def _add(s: str):
            s = re.sub(r"\s+", " ", (s or "").strip())
            if s and s not in cands:
                cands.append(s)

        clean = re.sub(r"^[\[\(\{,;:\.\s]+|[\]\)\},;:\.\s]+$", "", raw_text or "")
        if clean:
            _add(clean)
            if "[" in clean and "]" not in clean:
                _add(clean + "]")
            if "(" in clean and ")" not in clean:
                _add(clean + ")")
            # Common LLM punctuation & Chinese citation variants (et al. -> 等. / 等人 / 等, and -> 和 / 与)
            base_variants = list(cands)
            for bv in base_variants:
                if re.search(r"\bet\s+al\.?", bv, flags=re.IGNORECASE):
                    for rep in ("等.", "等人", "等"):
                        _add(re.sub(r"\bet\s+al\.?", rep, bv, flags=re.IGNORECASE))
                        _add(re.sub(r"\bet\s+al\.?\s*,\s*", f"{rep}，", bv, flags=re.IGNORECASE))
                        _add(re.sub(r"\bet\s+al\.?\s*,\s*", f"{rep}, ", bv, flags=re.IGNORECASE))
                if re.search(r"\band\b", bv):
                    for rep in ("和", "与", "&"):
                        _add(re.sub(r"\band\b", rep, bv))
                if ", " in bv:
                    _add(bv.replace(", ", "，"))
                alt_yr = re.sub(r"\s*[\[\(](\d{4}[a-z]?)[\]\)]?", r", \1", bv)
                _add(alt_yr)
                alt_yr2 = re.sub(r"\s*[\[\(](\d{4}[a-z]?)[\]\)]?", r" [\1]", bv)
                _add(alt_yr2)
            # Author-only fallback if year was split/reformatted
            auth_only = re.sub(r"\s*[\[\(,]?\s*\d{4}[a-z]?[\]\)]?$", "", clean).strip().rstrip(".,;:")
            if len(auth_only) >= 5:
                _add(auth_only)
                if re.search(r"\bet\s+al\.?", auth_only, flags=re.IGNORECASE):
                    for rep in ("等.", "等人", "等"):
                        _add(re.sub(r"\bet\s+al\.?", rep, auth_only, flags=re.IGNORECASE))
        if uri_str:
            _add(uri_str)
            _add(re.sub(r"^https?://", "", uri_str).rstrip("/"))
        return cands

    def _group_wrapped_search_hits(hits: list, cand: str) -> list[list]:
        """Group consecutive search_for rects that belong to a single line-wrapped match."""
        if not hits:
            return []
        grouped: list[list] = []
        i = 0
        n = len(hits)
        while i < n:
            cur = [hits[i]]
            if len(cand) >= 4:
                cur_txt = re.sub(r"\s+", "", zh_page.get_textbox(hits[i]) or "")
                cand_compact = re.sub(r"\s+", "", cand)
                while i + 1 < n and len(cur_txt) < max(3, int(len(cand_compact) * 0.82)):
                    nxt = hits[i + 1]
                    last = cur[-1]
                    same_line = abs(nxt.y0 - last.y0) <= 3.5 and -2.0 <= (nxt.x0 - last.x1) <= 14.0
                    next_line = 3.0 < (nxt.y0 - last.y0) < 24.0 and nxt.x0 < last.x0
                    if same_line:
                        i += 1
                        cur[-1] = fitz.Rect(
                            min(last.x0, nxt.x0),
                            min(last.y0, nxt.y0),
                            max(last.x1, nxt.x1),
                            max(last.y1, nxt.y1),
                        )
                        cur_txt += re.sub(r"\s+", "", zh_page.get_textbox(nxt) or "")
                    elif next_line:
                        i += 1
                        cur.append(nxt)
                        cur_txt += re.sub(r"\s+", "", zh_page.get_textbox(nxt) or "")
                    else:
                        break
            grouped.append(cur)
            i += 1
        return grouped

    used_rects: list[fitz.Rect] = []
    inserted = 0
    zrect = zh_page.rect
    zpw = max(1.0, float(zrect.width))
    zph = max(1.0, float(zrect.height))
    zdoc = getattr(zh_page, "parent", None)

    def _merge_same_line_fitz_rects(frects: list) -> list:
        if len(frects) <= 1:
            return frects
        merged = [fitz.Rect(frects[0])]
        for r in frects[1:]:
            last = merged[-1]
            if abs(r.y0 - last.y0) <= 4.5 and abs(r.y1 - last.y1) <= 4.5 and r.x0 >= last.x0 - 2.0 and (r.x0 - last.x1) <= 24.0:
                merged[-1] = fitz.Rect(min(last.x0, r.x0), min(last.y0, r.y0), max(last.x1, r.x1), max(last.y1, r.y1))
            else:
                merged.append(fitz.Rect(r))
        return merged

    for g in groups:
        orig_link = g["link"]
        bidx = g["block_idx"]
        # Link outside all translated blocks: keep at exact original coordinates
        if block_bboxes is not None and bidx < 0:
            for r in g["rects"]:
                nl = _build_relocated_link_dict(orig_link, r, doc=zdoc)
                if nl:
                    try:
                        zh_page.insert_link(nl)
                        inserted += 1
                    except Exception:
                        pass
            continue

        clip_rect = None
        if target_bboxes is not None and 0 <= bidx < len(target_bboxes):
            tb = target_bboxes[bidx]
            clip_rect = fitz.Rect(tb.x0 - 6, tb.y0 - 6, tb.x1 + 6, tb.y1 + 6)

        raw_txt = " ".join(g["texts"]).strip()
        cands = _build_candidates(raw_txt, str(orig_link.get("uri") or ""))
        if not cands:
            continue

        oy = float(g["first_r"].y0)
        max_dy = 150.0 if clip_rect is None else 9999.0
        picked_cluster: list | None = None

        # Primary: character-stream matching (handles mixed CJK/Latin, LaTeX diacritics like B¨ack, and line wraps!)
        stream_clip = clip_rect if clip_rect is not None else fitz.Rect(zrect.x0, max(zrect.y0, oy - 130), zrect.x1, min(zrect.y1, oy + 130))
        for cand in cands:
            norm_rects = _find_text_rects_in_pdf_page(zh_page, cand, clip_rect=stream_clip)
            if not norm_rects:
                continue
            frects = _merge_same_line_fitz_rects([
                fitz.Rect(zrect.x0 + r[0] * zpw, zrect.y0 + r[1] * zph, zrect.x0 + r[2] * zpw, zrect.y0 + r[3] * zph)
                for r in norm_rects
            ])
            r0 = frects[0]
            if any(abs(r0.x0 - u.x0) < 2.0 and abs(r0.y0 - u.y0) < 2.0 for u in used_rects):
                continue
            if abs(float(r0.y0) - oy) <= max_dy:
                picked_cluster = frects
                break

        # Fallback: PyMuPDF search_for (e.g. multiple identical short tokens like "6.1" in the same block)
        if picked_cluster is None:
            for cand in cands:
                try:
                    hits = zh_page.search_for(cand, clip=clip_rect) if clip_rect is not None else zh_page.search_for(cand)
                except Exception:
                    hits = []
                if not hits:
                    continue
                clusters = _group_wrapped_search_hits(hits, cand)
                best_c = None
                best_dy = max_dy
                for cl in clusters:
                    r0 = cl[0]
                    if any(abs(r0.x0 - u.x0) < 2.0 and abs(r0.y0 - u.y0) < 2.0 for u in used_rects):
                        continue
                    dy = abs(float(r0.y0) - oy)
                    if dy <= best_dy:
                        best_dy = dy
                        best_c = cl
                if best_c is not None:
                    picked_cluster = best_c
                    break

        if picked_cluster:
            for r in picked_cluster:
                used_rects.append(r)
                nl = _build_relocated_link_dict(orig_link, r, doc=zdoc)
                if nl:
                    try:
                        zh_page.insert_link(nl)
                        inserted += 1
                    except Exception:
                        pass

    return inserted


_ZH_PUNCT_NORM = str.maketrans({
    "，": ",",
    "。": ".",
    "：": ":",
    "；": ";",
    "（": "(",
    "）": ")",
    "【": "[",
    "】": "]",
    "“": '"',
    "”": '"',
    "‘": "'",
    "’": "'",
    "！": "!",
    "？": "?",
    "—": "-",
    "–": "-",
    "－": "-",
})


def _compact_norm_for_match(s: str) -> str:
    return re.sub(r"\s+", "", (s or "").translate(_ZH_PUNCT_NORM).lower())


def _find_text_rects_in_pdf_page(page, phrase: str, clip_rect=None) -> list[list[float]]:
    """Locate exact per-line normalized [x0, y0, x1, y1] rects for `phrase` on `page` using character streams."""
    norm_q = _compact_norm_for_match(phrase)
    if len(norm_q) < 2:
        return []

    rect = page.rect
    pw = max(1.0, float(rect.width))
    ph = max(1.0, float(rect.height))
    streams = _extract_page_block_char_streams(page)

    def _collect_rects(boxes_slice: list) -> list[list[float]]:
        by_line: dict[int, list[float]] = {}
        line_order: list[int] = []
        for entry in boxes_slice:
            if not entry:
                continue
            lid, bb = entry
            if not bb:
                continue
            if lid not in by_line:
                by_line[lid] = [bb[0], bb[1], bb[2], bb[3]]
                line_order.append(lid)
            else:
                cur = by_line[lid]
                cur[0] = min(cur[0], bb[0])
                cur[1] = min(cur[1], bb[1])
                cur[2] = max(cur[2], bb[2])
                cur[3] = max(cur[3], bb[3])
        out: list[list[float]] = []
        for lid in line_order:
            x0, y0, x1, y1 = by_line[lid]
            nx0 = round(max(0.0, min(1.0, (x0 - rect.x0) / pw)), 5)
            ny0 = round(max(0.0, min(1.0, (y0 - rect.y0) / ph)), 5)
            nx1 = round(max(0.0, min(1.0, (x1 - rect.x0) / pw)), 5)
            ny1 = round(max(0.0, min(1.0, (y1 - rect.y0) / ph)), 5)
            if nx1 > nx0 and ny1 > ny0:
                out.append([nx0, ny0, nx1, ny1])
        return out

    # Flatten each block (filtering to clip_rect when supplied) and also keep a whole-page fallback stream
    block_compacts: list[tuple[str, list]] = []
    page_chars: list[str] = []
    page_boxes: list = []
    for txt, boxes in streams:
        c_chars: list[str] = []
        c_boxes: list = []
        for ch, bx in zip(txt, boxes):
            if ch.isspace():
                continue
            if clip_rect is not None and bx and bx[1]:
                bb = bx[1]
                mx, my = (bb[0] + bb[2]) * 0.5, (bb[1] + bb[3]) * 0.5
                if not (clip_rect.x0 - 8 <= mx <= clip_rect.x1 + 8 and clip_rect.y0 - 8 <= my <= clip_rect.y1 + 8):
                    continue
            nc = ch.translate(_ZH_PUNCT_NORM).lower()
            c_chars.append(nc)
            c_boxes.append(bx)
        if c_chars:
            s_blk = "".join(c_chars)
            block_compacts.append((s_blk, c_boxes))
            page_chars.extend(c_chars)
            page_boxes.extend(c_boxes)

    search_pools = list(block_compacts)
    if page_chars:
        search_pools.append(("".join(page_chars), page_boxes))

    # 1. Exact normalized substring match
    for pool_str, pool_boxes in search_pools:
        idx = pool_str.find(norm_q)
        if idx >= 0:
            rects = _collect_rects(pool_boxes[idx : idx + len(norm_q)])
            if rects:
                return rects

    # 2. Anchor head+tail span match for longer sentences (tolerates 1-2 char punctuation/space variation)
    if len(norm_q) >= 14:
        for anchor_len in (10, 7, 5):
            head = norm_q[:anchor_len]
            tail = norm_q[-anchor_len:]
            for pool_str, pool_boxes in search_pools:
                s_idx = pool_str.find(head)
                if s_idx < 0:
                    continue
                min_end = s_idx + max(anchor_len, int(len(norm_q) * 0.55))
                max_end = min(len(pool_str), s_idx + int(len(norm_q) * 1.45) + 12)
                e_idx = pool_str.find(tail, max(s_idx + 1, min_end - anchor_len), max_end)
                if e_idx >= 0:
                    rects = _collect_rects(pool_boxes[s_idx : e_idx + anchor_len])
                    if rects:
                        return rects
    return []


def _align_english_highlight_to_zh_substr(
    en_para: str,
    zh_para: str,
    en_quote: str,
    model: str = "",
) -> str:
    """Ask local Ollama to extract the exact Chinese substring in `zh_para` corresponding to `en_quote`."""
    import urllib.request
    from article_fetcher import OLLAMA_BASE_URL

    if not en_quote or not zh_para:
        return ""
    chosen = (model or "").strip()
    if not chosen:
        try:
            chosen = list_ollama_models().get("default_model") or ""
        except Exception:
            chosen = ""
    if not chosen:
        return ""

    prompt = (
        "下面是一段英文原文和对应的中文译文。请从【中文译文】中找出与【英文高亮片段】语义精确对应的连续中文子串。\n"
        "严格要求：\n"
        "1. 必须直接从【中文译文】中一字不差地截取，不要改写、不要增删字。\n"
        "2. 只输出截取出的那段中文子串本身，不要加引号、书名号、解释或任何多余文字。\n"
        "3. 如果中文译文中完全找不到对应内容，只输出空行。\n\n"
        f"【英文原文】\n{en_para[:1600]}\n\n"
        f"【中文译文】\n{zh_para[:1600]}\n\n"
        f"【英文高亮片段】\n{en_quote[:600]}"
    )
    req_body = json.dumps({
        "model": chosen,
        "stream": False,
        "think": False,
        "options": {"temperature": 0.0, "num_predict": 320},
        "messages": [{"role": "user", "content": prompt}],
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{OLLAMA_BASE_URL}/api/chat",
        data=req_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = json.loads(resp.read().decode("utf-8", errors="replace"))
        msg = (raw.get("message") or {}).get("content") or ""
        cand = str(msg).strip()
        # Strip accidental surrounding quotes or markdown backticks
        cand = re.sub(r"^[\s`\"'「」『』“”‘’]+|[\s`\"'「」『』“”‘’]+$", "", cand).strip()
        if "\n" in cand:
            cand = " ".join(ln.strip() for ln in cand.splitlines() if ln.strip())
        return cand
    except Exception:
        return ""


def _relocate_pdf_page_annotations(
    page_anns: list[dict],
    zh_page,
    active_pairs: list[tuple[dict, str]] | None = None,
    orig_page=None,
    model: str = "",
) -> bool:
    """Relocate `orig` highlights on a translated PDF page to their corresponding Chinese text rects.

    Returns True if any annotation's `zh_rects` / `zh_text` was updated.
    """
    import fitz

    if not page_anns:
        return False

    rect = zh_page.rect
    pw = max(1.0, float(rect.width))
    ph = max(1.0, float(rect.height))
    changed = False

    for ann in page_anns:
        if str(ann.get("variant") or "orig").lower() == "zh":
            continue
        en_text = str(ann.get("text") or "").strip()
        orig_rects = ann.get("rects") or []
        if not en_text or not orig_rects:
            if ann.get("zh_rects") != []:
                ann["zh_rects"] = []
                ann["zh_text"] = ""
                changed = True
            continue

        # Bounding rect of the original highlight in PDF points
        hx0 = min(float(r[0]) for r in orig_rects) * pw + rect.x0
        hy0 = min(float(r[1]) for r in orig_rects) * ph + rect.y0
        hx1 = max(float(r[2]) for r in orig_rects) * pw + rect.x0
        hy1 = max(float(r[3]) for r in orig_rects) * ph + rect.y0
        hl_rect = fitz.Rect(hx0, hy0, hx1, hy1)

        matched_blk = None
        matched_zh = ""
        clip_rect = None
        if active_pairs is not None:
            best_area = 0.0
            for blk, zh in active_pairs:
                bb = fitz.Rect(blk["bbox"])
                inter = bb & hl_rect
                area = max(0.0, inter.width) * max(0.0, inter.height)
                if area > best_area:
                    best_area = area
                    matched_blk = blk
                    matched_zh = zh
            if matched_blk is None or best_area <= 0.5:
                # Highlight sits outside all translated text blocks (e.g. figure/table): keep original position
                if ann.get("zh_rects") != orig_rects:
                    ann["zh_rects"] = [list(r) for r in orig_rects]
                    ann["zh_text"] = en_text
                    changed = True
                continue
            clip_rect = fitz.Rect(matched_blk["target_bbox"])
            en_para = str(matched_blk.get("text") or "")
            zh_para = matched_zh
        else:
            # Migration path for an already-translated page: extract local English & Chinese context around hl_rect
            band_orig = fitz.Rect(rect.x0, max(rect.y0, hy0 - 90), rect.x1, min(rect.y1, hy1 + 90))
            band_zh = fitz.Rect(rect.x0, max(rect.y0, hy0 - 110), rect.x1, min(rect.y1, hy1 + 110))
            en_para = orig_page.get_textbox(band_orig).strip() if orig_page is not None else en_text
            zh_para = zh_page.get_textbox(band_zh).strip()
            clip_rect = band_zh

        # Tier 1: Verbatim match directly on the translated page (e.g. preserved English technical terms/citations)
        new_rects = _find_text_rects_in_pdf_page(zh_page, en_text, clip_rect=clip_rect)
        new_zh_text = en_text if new_rects else ""

        # Tier 2: Local Ollama semantic substring alignment inside the translated paragraph
        if not new_rects and zh_para:
            zh_sub = _align_english_highlight_to_zh_substr(en_para, zh_para, en_text, model=model)
            if zh_sub:
                new_rects = _find_text_rects_in_pdf_page(zh_page, zh_sub, clip_rect=clip_rect)
                if not new_rects:
                    new_rects = _find_text_rects_in_pdf_page(zh_page, zh_sub, clip_rect=None)
                if new_rects:
                    new_zh_text = zh_sub

        # Tier 3: Never leave a misaligned highlight over wrong Chinese words
        if ann.get("zh_rects") != new_rects or ann.get("zh_text") != new_zh_text:
            ann["zh_rects"] = new_rects
            ann["zh_text"] = new_zh_text
            changed = True

    return changed


def _migrate_translated_pdf_page_annotations_if_needed(
    book_id: str,
    orig_pdf: Path,
    translated_pdf: Path,
    page_num: int,
    data_dir: Path,
) -> bool:
    """One-time migration: align pre-existing `orig` highlights on an already-translated page (or hide if unaligned)."""
    if not orig_pdf.is_file() or not translated_pdf.is_file():
        return False
    with _ANNOT_LOCK:
        all_anns = _read_annotations_unlocked(data_dir, book_id)
    pending = [
        a for a in all_anns
        if a.get("kind") == "page"
        and int(a.get("page") or 0) == page_num
        and str(a.get("variant") or "orig").lower() != "zh"
        and "zh_rects" not in a
    ]
    if not pending:
        return False

    import fitz

    man = _read_translated_manifest(data_dir, book_id)
    unit_meta = (man.get("units") or {}).get(f"p-{page_num}") or {}
    model = str(unit_meta.get("model") or "").strip()

    with _get_render_lock(f"{book_id}:translated_copy"):
        try:
            doc_o = fitz.open(str(orig_pdf))
            doc_z = fitz.open(str(translated_pdf))
        except Exception:
            return False
        try:
            pg_idx = page_num - 1
            if pg_idx < 0 or pg_idx >= len(doc_o) or pg_idx >= len(doc_z):
                return False
            po = doc_o[pg_idx]
            pz = doc_z[pg_idx]
            with _ANNOT_LOCK:
                all_anns = _read_annotations_unlocked(data_dir, book_id)
                page_anns = [a for a in all_anns if a.get("kind") == "page" and int(a.get("page") or 0) == page_num]
                changed = _relocate_pdf_page_annotations(page_anns, zh_page=pz, active_pairs=None, orig_page=po, model=model)
                if changed:
                    _write_annotations_unlocked(data_dir, book_id, all_anns)
            if changed:
                _apply_ps_annotations_to_pdf_page(pz, page_anns, is_translated_page=True)
                tmp_pdf = translated_pdf.with_name(f".tmp_{translated_pdf.name}")
                doc_z.save(str(tmp_pdf), garbage=4, deflate=True, use_objstms=1)
                tmp_pdf.replace(translated_pdf)
                return True
        finally:
            doc_o.close()
            doc_z.close()
    return False


def _migrate_translated_pdf_page_links_if_needed(
    book_id: str,
    orig_pdf: Path,
    translated_pdf: Path,
    page_num: int,
    force_realign: bool = False,
) -> None:
    """One-time migration: restore & relocate links on already-translated PDF pages with full citation rects."""
    if not orig_pdf.is_file() or not translated_pdf.is_file():
        return
    try:
        if orig_pdf.resolve() == translated_pdf.resolve():
            return
    except Exception:
        return

    import fitz

    with _get_render_lock(f"{book_id}:translated_copy"):
        try:
            doc_o = fitz.open(str(orig_pdf))
            doc_z = fitz.open(str(translated_pdf))
        except Exception:
            return
        try:
            pg_idx = page_num - 1
            if pg_idx < 0 or pg_idx >= len(doc_o) or pg_idx >= len(doc_z):
                return
            po = doc_o[pg_idx]
            pz = doc_z[pg_idx]
            existing_links = list(pz.get_links())
            if existing_links and not force_realign:
                return
            orig_links = list(po.get_links())
            if not orig_links:
                return
            if existing_links and force_realign:
                for old_l in existing_links:
                    try:
                        pz.delete_link(old_l)
                    except Exception:
                        pass
            orig_words = po.get_text("words", sort=True) or []
            added = _relocate_pdf_page_links(orig_links, orig_words, pz)
            if added > 0 or existing_links:
                tmp_pdf = translated_pdf.with_name(f".tmp_{translated_pdf.name}")
                doc_z.save(str(tmp_pdf), garbage=4, deflate=True, use_objstms=1)
                tmp_pdf.replace(translated_pdf)
        finally:
            doc_o.close()
            doc_z.close()


def delete_book_translations(book_id: str, units: list[str], data_dir: Path) -> dict:
    """Delete specified translated pages/chapters, restoring original PDF/EPUB pages while keeping highlights & notes."""
    book = get_book_detail(book_id, data_dir)

    clean_units: list[str] = []
    for raw in units or []:
        u = str(raw or "").strip()
        if re.match(r"^(p-\d+|ch-\d+)$", u) and u not in clean_units:
            clean_units.append(u)
    if not clean_units:
        raise ValueError("未指定要删除的翻译页码或章节")

    bdir = _book_dir(data_dir, book_id)
    man = _read_translated_manifest(data_dir, book_id)
    man_units = man.setdefault("units", {})
    deleted_units: list[str] = []
    for uk in clean_units:
        if uk in man_units:
            del man_units[uk]
            deleted_units.append(uk)
        # Remove ai_translation from per-unit AI cache while preserving ai_summary
        ac = _read_unit_ai_cache(data_dir, book_id, uk)
        if "ai_translation" in ac:
            del ac["ai_translation"]
            _write_unit_ai_cache(data_dir, book_id, uk, ac)
            if uk not in deleted_units:
                deleted_units.append(uk)

    man["updated_at"] = time.time()
    mp = _translated_manifest_path(data_dir, book_id)
    mp.parent.mkdir(parents=True, exist_ok=True)
    tmp_m = mp.with_suffix(".tmp")
    tmp_m.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_m.replace(mp)

    cs = get_book_content_source(book)
    copy_info = get_translated_copy_info(book, data_dir)
    orig_fp = _resolve_content_file(book, data_dir)
    copy_path: Path | None = copy_info.get("copy_path")
    has_remaining_mod = bool(man_units) or bool(copy_info.get("has_annotations"))

    if cs == "pdf":
        import fitz

        page_nums = sorted(int(u[2:]) for u in clean_units if u.startswith("p-") and u[2:].isdigit())
        if page_nums:
            pg_set = set(page_nums)
            with _ANNOT_LOCK:
                all_anns_clean = _read_annotations_unlocked(data_dir, book_id)
                anns_dirty = False
                for a in all_anns_clean:
                    if a.get("kind") == "page" and int(a.get("page") or 0) in pg_set:
                        if "zh_rects" in a or "zh_text" in a:
                            a.pop("zh_rects", None)
                            a.pop("zh_text", None)
                            anns_dirty = True
                if anns_dirty:
                    _write_annotations_unlocked(data_dir, book_id, all_anns_clean)
        if copy_path and copy_path.is_file() and orig_fp.is_file():
            with _get_render_lock(f"{book_id}:translated_copy"):
                is_same_file = orig_fp.resolve() == copy_path.resolve()
                if not is_same_file:
                    if not has_remaining_mod:
                        try:
                            copy_path.unlink()
                        except Exception:
                            pass
                    elif page_nums:
                        all_anns = _read_annotations_unlocked(data_dir, book_id)
                        anns_by_page: dict[int, list[dict]] = {}
                        for a in all_anns:
                            if a.get("kind") == "page":
                                pk = int(a.get("page") or 0)
                                if pk >= 1:
                                    anns_by_page.setdefault(pk, []).append(a)
                        doc = fitz.open(str(copy_path))
                        orig_doc = fitz.open(str(orig_fp))
                        try:
                            for pg in page_nums:
                                pg_idx = pg - 1
                                if 0 <= pg_idx < len(doc) and pg_idx < len(orig_doc):
                                    doc.delete_page(pg_idx)
                                    doc.insert_pdf(orig_doc, from_page=pg_idx, to_page=pg_idx, start_at=pg_idx)
                                    if anns_by_page.get(pg):
                                        _apply_ps_annotations_to_pdf_page(
                                            doc[pg_idx], anns_by_page[pg], is_translated_page=False
                                        )
                            tmp_pdf = copy_path.with_name(f".tmp_{copy_path.name}")
                            doc.save(str(tmp_pdf), garbage=4, deflate=True, use_objstms=1)
                            tmp_pdf.replace(copy_path)
                        finally:
                            orig_doc.close()
                            doc.close()

        pages_dir = bdir / "pages"
        if pages_dir.exists():
            for pg in page_nums:
                for stale in pages_dir.glob(f"p{pg}_zh_*"):
                    try:
                        stale.unlink()
                    except Exception:
                        pass
                zh_txt = pages_dir / f"p{pg}_zh.json"
                if zh_txt.exists():
                    try:
                        zh_txt.unlink()
                    except Exception:
                        pass

    elif cs == "epub" and copy_path and copy_path.is_file() and orig_fp.is_file():
        ch_indices = sorted(int(u[3:]) for u in clean_units if u.startswith("ch-") and u[3:].isdigit())
        with _get_render_lock(f"{book_id}:translated_copy"):
            is_same_file = orig_fp.resolve() == copy_path.resolve()
            if not is_same_file:
                if not has_remaining_mod:
                    try:
                        copy_path.unlink()
                    except Exception:
                        pass
                elif ch_indices:
                    chapters = book.get("chapters") or []
                    restore_paths: dict[str, bytes] = {}
                    with zipfile.ZipFile(str(orig_fp), "r") as ozf:
                        onames = set(ozf.namelist())
                        for ci in ch_indices:
                            if 0 <= ci < len(chapters):
                                zp = str(chapters[ci].get("zpath") or "")
                                if zp and zp in onames:
                                    restore_paths[zp] = ozf.read(zp)
                    if restore_paths:
                        tmp_ep = copy_path.with_name(f".tmp_{copy_path.name}")
                        with zipfile.ZipFile(str(copy_path), "r") as src_zf, zipfile.ZipFile(str(tmp_ep), "w") as dst_zf:
                            for item in src_zf.infolist():
                                raw_b = restore_paths.get(item.filename)
                                if raw_b is None:
                                    raw_b = src_zf.read(item.filename)
                                dst_zf.writestr(item, raw_b)
                        tmp_ep.replace(copy_path)
                        # Re-apply any chapter annotations on restored chapters
                        all_anns = _read_annotations_unlocked(data_dir, book_id)
                        ch_with_anns = {int(a.get("chapter_idx")) for a in all_anns if a.get("kind") == "chapter" and a.get("chapter_idx") is not None}
                        reapply = [ci for ci in ch_indices if ci in ch_with_anns]
                        if reapply:
                            _sync_epub_annotations_to_file(book, data_dir, reapply)

    final_info = get_translated_copy_info(book, data_dir)
    return {
        "book_id": book_id,
        "deleted_units": deleted_units,
        "deleted_count": len(deleted_units),
        "translated_units": final_info["translated_units"],
        "translated_export_ready": final_info["ready"],
        "translated_export_ext": final_info["ext"],
        "modified_rel_path": final_info.get("in_data_rel") or "",
    }


def _write_pdf_translated_page(
    orig_pdf: Path,
    translated_pdf: Path,
    page_num: int,
    blocks: list[dict],
    translated_map: dict[int, str],
    bdir: Path,
    book_id: str,
    was_previously_translated: bool,
) -> None:
    _write_pdf_translated_pages_batch(
        orig_pdf=orig_pdf,
        translated_pdf=translated_pdf,
        page_entries=[(page_num, blocks, translated_map, was_previously_translated)],
        bdir=bdir,
        book_id=book_id,
    )


def _write_epub_translated_chapters_batch(
    orig_epub: Path,
    translated_epub: Path,
    chapter_updates: list[tuple[str, list[tuple[str, str]]]],
    book_id: str,
) -> None:
    """Copy original EPUB if needed and replace leaf text blocks in-place for one or more chapters atomically."""
    if not chapter_updates:
        return
    with _get_render_lock(f"{book_id}:translated_copy"):
        translated_epub.parent.mkdir(parents=True, exist_ok=True)
        if orig_epub.resolve() != translated_epub.resolve() and not translated_epub.is_file():
            shutil.copy2(orig_epub, translated_epub)

        updated_map: dict[str, bytes] = {}
        with zipfile.ZipFile(str(orig_epub), "r") as ozf:
            for chapter_zpath, orig_to_zh_pairs in chapter_updates:
                raw_orig_xhtml = ozf.read(chapter_zpath)
                soup = BeautifulSoup(raw_orig_xhtml, "html.parser")
                body = soup.body or soup
                orig_nodes = []
                for tag in body.find_all(_EPUB_TRANSLATE_TAGS):
                    if tag.find_parent("pre") is not None:
                        continue
                    if tag.find(_EPUB_TRANSLATE_TAGS) is not None:
                        continue
                    txt = _extract_block_text_with_code(tag)
                    if txt:
                        orig_nodes.append((tag, txt))

                zh_by_norm: dict[str, list[str]] = {}
                for o_txt, z_txt in orig_to_zh_pairs:
                    k = re.sub(r"\s+", " ", o_txt).strip()
                    zh_by_norm.setdefault(k, []).append(z_txt)

                exact_len_match = len(orig_nodes) == len(orig_to_zh_pairs)
                for idx, (tag, o_txt) in enumerate(orig_nodes):
                    zh = ""
                    if exact_len_match:
                        zh = orig_to_zh_pairs[idx][1]
                    else:
                        k = re.sub(r"\s+", " ", o_txt).strip()
                        q = zh_by_norm.get(k)
                        if q:
                            zh = q.pop(0)
                    if not zh:
                        continue
                    kept_media = [m.extract() for m in tag.find_all(["img", "svg"], recursive=True)]
                    tag.clear()
                    for m in kept_media:
                        tag.append(m)
                    frag = BeautifulSoup(_render_translated_inline_html(zh), "html.parser")
                    for child in list(frag.contents):
                        tag.append(child)

                updated_map[chapter_zpath] = str(soup).encode("utf-8")

        tmp_epub = translated_epub.with_name(f".tmp_{translated_epub.name}")
        with zipfile.ZipFile(str(translated_epub), "r") as zin, zipfile.ZipFile(str(tmp_epub), "w") as zout:
            infos = zin.infolist()
            mime_infos = [i for i in infos if i.filename == "mimetype"]
            other_infos = [i for i in infos if i.filename != "mimetype"]
            for info in mime_infos:
                zout.writestr(zipfile.ZipInfo("mimetype"), zin.read(info.filename), compress_type=zipfile.ZIP_STORED)
            for info in other_infos:
                if info.filename in updated_map:
                    zi = zipfile.ZipInfo(info.filename)
                    zi.compress_type = zipfile.ZIP_DEFLATED
                    zout.writestr(zi, updated_map[info.filename])
                else:
                    zi = zipfile.ZipInfo(info.filename)
                    zi.compress_type = info.compress_type
                    zout.writestr(zi, zin.read(info.filename))
        tmp_epub.replace(translated_epub)


def _write_epub_translated_chapter(
    orig_epub: Path,
    translated_epub: Path,
    chapter_zpath: str,
    orig_to_zh_pairs: list[tuple[str, str]],
    book_id: str,
) -> None:
    _write_epub_translated_chapters_batch(
        orig_epub=orig_epub,
        translated_epub=translated_epub,
        chapter_updates=[(chapter_zpath, orig_to_zh_pairs)],
        book_id=book_id,
    )


def _write_fb2_translated_copy(
    orig_fb2_path: Path,
    translated_fb2: Path,
    detail: dict,
    data_dir: Path,
    book_id: str,
) -> None:
    """Rebuild translated.fb2 from pristine original FB2 XML by applying all translated chapters in-place."""
    with _get_render_lock(f"{book_id}:translated_copy"):
        if orig_fb2_path.name.lower().endswith(".zip"):
            with zipfile.ZipFile(str(orig_fb2_path), "r") as zf:
                fb2_name = next((n for n in zf.namelist() if n.lower().endswith(".fb2") and not n.endswith("/")), "")
                if not fb2_name:
                    raise ValueError("ZIP 中未找到 .fb2 文件")
                raw_bytes = zf.read(fb2_name)
        else:
            raw_bytes = orig_fb2_path.read_bytes()

        root = _fb2_parse_xml(raw_bytes)

        # Collect all translated (orig_norm -> zh) pairs from cached translated chapters
        zh_by_norm: dict[str, list[str]] = {}
        chapters = detail.get("chapters") or []
        for ch in chapters:
            cidx = ch["index"]
            cache = _read_unit_ai_cache(data_dir, book_id, f"ch-{cidx}")
            tr = cache.get("ai_translation")
            if not isinstance(tr, dict):
                continue
            pairs = tr.get("block_pairs")
            if isinstance(pairs, list):
                for pair in pairs:
                    if isinstance(pair, list) and len(pair) == 2 and pair[0] and pair[1]:
                        k = re.sub(r"\s+", " ", str(pair[0])).strip()
                        zh_by_norm.setdefault(k, []).append(str(pair[1]))

        if not zh_by_norm:
            return

        # Walk <body> elements in original FB2 XML and replace matching leaf text elements in-place
        leaf_tags = {"p", "v", "subtitle", "text-author", "td", "th"}
        for body_el in list(root):
            if _strip_ns(body_el.tag) != "body":
                continue
            for el in body_el.iter():
                if _strip_ns(el.tag) not in leaf_tags:
                    continue
                # Preserve <image> children inside paragraphs if any
                orig_txt = re.sub(r"\s+", " ", "".join(el.itertext())).strip()
                if not orig_txt:
                    continue
                q = zh_by_norm.get(orig_txt)
                if not q:
                    continue
                zh_txt = q.pop(0)
                kept_imgs = [c for c in list(el) if _strip_ns(c.tag) == "image"]
                for c in list(el):
                    if c not in kept_imgs:
                        el.remove(c)
                el.text = zh_txt
                for c in kept_imgs:
                    c.tail = None

        # Serialize back to clean UTF-8 FB2 XML (preserving <description> and all <binary> Base64 images!)
        try:
            from lxml import etree as lxml_etree  # type: ignore

            if isinstance(root, lxml_etree._Element):
                out_bytes = lxml_etree.tostring(root, encoding="utf-8", xml_declaration=True)
            else:
                out_bytes = ET.tostring(root, encoding="utf-8", xml_declaration=True)
        except Exception:
            out_bytes = ET.tostring(root, encoding="utf-8", xml_declaration=True)

        translated_fb2.parent.mkdir(parents=True, exist_ok=True)
        tmp_fb2 = translated_fb2.with_name(f".tmp_{translated_fb2.name}")
        tmp_fb2.write_bytes(out_bytes)
        tmp_fb2.replace(translated_fb2)


def _write_chapters_translated_epub(
    translated_epub: Path,
    detail: dict,
    data_dir: Path,
    book_id: str,
) -> None:
    """Package chapter-cached books (classic MOBI6/AZW/PRC) with translated chapters + assets into a portable EPUB."""
    with _get_render_lock(f"{book_id}:translated_copy"):
        bdir = _book_dir(data_dir, book_id)
        chapters = detail.get("chapters") or []
        toc = detail.get("toc") or []
        title = detail.get("title") or book_id
        author = detail.get("author") or ""
        asset_url_prefix = f"/api/books/{quote(book_id)}/asset/"

        def _rewrite_assets_to_rel(html_str: str) -> str:
            soup = BeautifulSoup(html_str or "", "html.parser")
            for img in soup.find_all("img"):
                src = (img.get("src") or "").strip()
                if src.startswith(asset_url_prefix):
                    rel = unquote(src[len(asset_url_prefix):]).lstrip("/")
                    img["src"] = f"assets/{rel}"
            return str(soup)

        manifest_items: list[str] = [
            '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
            '<item id="style" href="style.css" media-type="text/css"/>',
        ]
        spine_items: list[str] = []
        chapter_files: list[tuple[str, bytes]] = []

        for ch in chapters:
            idx = int(ch["index"])
            ch_file = (bdir / ch["path"]).resolve()
            if not ch_file.is_file():
                continue
            ch_json = json.loads(ch_file.read_text(encoding="utf-8"))
            cache = _read_unit_ai_cache(data_dir, book_id, f"ch-{idx}")
            tr = cache.get("ai_translation")
            if isinstance(tr, dict) and tr.get("body_html_zh"):
                ch_title = tr.get("title_zh") or ch_json.get("title") or f"Section {idx + 1}"
                body_inner = _rewrite_assets_to_rel(tr["body_html_zh"])
            else:
                ch_title = ch_json.get("title") or f"Section {idx + 1}"
                body_inner = _rewrite_assets_to_rel(ch_json.get("body_html") or "")

            xhtml = (
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<!DOCTYPE html>\n'
                '<html xmlns="http://www.w3.org/1999/xhtml" lang="zh-CN">\n'
                f'<head><meta charset="utf-8"/><title>{html_lib.escape(ch_title)}</title>'
                '<link rel="stylesheet" type="text/css" href="style.css"/></head>\n'
                f'<body>{body_inner}</body>\n</html>\n'
            ).encode("utf-8")
            fname = f"ch_{idx}.xhtml"
            manifest_items.append(f'<item id="ch_{idx}" href="{fname}" media-type="application/xhtml+xml"/>')
            spine_items.append(f'<itemref idref="ch_{idx}"/>')
            chapter_files.append((f"OEBPS/{fname}", xhtml))

        asset_entries: list[tuple[str, Path]] = []
        assets_root = bdir / "assets"
        if assets_root.is_dir():
            for a_idx, sub in enumerate(sorted(assets_root.rglob("*"))):
                if not sub.is_file():
                    continue
                rel = sub.relative_to(assets_root).as_posix()
                ctype, _ = mimetypes.guess_type(str(sub))
                manifest_items.append(
                    f'<item id="asset_{a_idx}" href="assets/{html_lib.escape(rel)}" '
                    f'media-type="{html_lib.escape(ctype or "application/octet-stream")}"/>'
                )
                asset_entries.append((f"OEBPS/assets/{rel}", sub))

        nav_points: list[str] = []
        for t_idx, entry in enumerate(toc or [{"title": c["title"], "chapter_idx": c["index"], "anchor": ""} for c in chapters], start=1):
            cidx = int(entry.get("chapter_idx") or 0)
            anc = (entry.get("anchor") or "").strip()
            src = f"ch_{cidx}.xhtml" + (f"#{anc}" if anc else "")
            nav_points.append(
                f'    <navPoint id="np_{t_idx}" playOrder="{t_idx}">'
                f'<navLabel><text>{html_lib.escape(str(entry.get("title") or f"Section {t_idx}"))}</text></navLabel>'
                f'<content src="{html_lib.escape(src)}"/></navPoint>'
            )

        opf_xml = (
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="BookId">\n'
            '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
            f'    <dc:title>{html_lib.escape(title)} (中文译本)</dc:title>\n'
            + (f'    <dc:creator>{html_lib.escape(author)}</dc:creator>\n' if author else "")
            + '    <dc:language>zh-CN</dc:language>\n'
            f'    <dc:identifier id="BookId">{html_lib.escape(book_id)}-zh</dc:identifier>\n'
            '  </metadata>\n'
            '  <manifest>\n    ' + "\n    ".join(manifest_items) + '\n  </manifest>\n'
            '  <spine toc="ncx">\n    ' + "\n    ".join(spine_items) + '\n  </spine>\n'
            '</package>\n'
        ).encode("utf-8")

        ncx_xml = (
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">\n'
            '  <head><meta name="dtb:uid" content="' + html_lib.escape(book_id) + '-zh"/></head>\n'
            f'  <docTitle><text>{html_lib.escape(title)} (中文译本)</text></docTitle>\n'
            '  <navMap>\n' + "\n".join(nav_points) + '\n  </navMap>\n'
            '</ncx>\n'
        ).encode("utf-8")

        container_xml = (
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n'
            '  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>\n'
            '</container>\n'
        ).encode("utf-8")

        style_css = b"body{font-family:serif;line-height:1.75;margin:1.2em;color:#222;}img{max-width:100%;height:auto;}blockquote{border-left:3px solid #999;padding-left:1em;margin:1em 0;color:#444;}\n"

        translated_epub.parent.mkdir(parents=True, exist_ok=True)
        tmp_epub = translated_epub.with_name(f".tmp_{translated_epub.name}")
        with zipfile.ZipFile(str(tmp_epub), "w") as zout:
            zout.writestr(zipfile.ZipInfo("mimetype"), b"application/epub+zip", compress_type=zipfile.ZIP_STORED)
            zout.writestr("META-INF/container.xml", container_xml, compress_type=zipfile.ZIP_DEFLATED)
            zout.writestr("OEBPS/content.opf", opf_xml, compress_type=zipfile.ZIP_DEFLATED)
            zout.writestr("OEBPS/toc.ncx", ncx_xml, compress_type=zipfile.ZIP_DEFLATED)
            zout.writestr("OEBPS/style.css", style_css, compress_type=zipfile.ZIP_DEFLATED)
            for zname, raw in chapter_files:
                zout.writestr(zname, raw, compress_type=zipfile.ZIP_DEFLATED)
            for zname, fpath in asset_entries:
                zout.write(str(fpath), arcname=zname, compress_type=zipfile.ZIP_DEFLATED)
        tmp_epub.replace(translated_epub)


# ---------------------------------------------------------------------------
# Cross-Page / Cross-Chapter Sentence-Boundary Expansion & Stitching (All Formats)
# ---------------------------------------------------------------------------

_SENTENCE_TERMINALS = frozenset(".!?。！？…‽؟")
_SENTENCE_TRAILING_CLOSERS = "\"'”’»›」』】）)]}*†‡§"
_NON_TERMINAL_ABBR_RE = re.compile(
    r"(?:^|[\s(\[])(?:e\.g|i\.e|vs|dr|mr|mrs|ms|prof|fig|figs|eq|eqs|sec|ch|vol|no|pp|et\s+al)\.$",
    re.IGNORECASE,
)
_CAPTION_PREFIX_RE = re.compile(
    r"^(?:figure|fig\.|table|algorithm|listing|box|plate|chart|diagram|图|表)\s*[\dA-Za-z][\d.\-]*[:.\s]",
    re.IGNORECASE,
)


def _ends_with_sentence_terminal(text: str) -> bool:
    """Return True if text cleanly finishes a sentence (ending with ., !, ?, 。, ！, ？, …, etc.)."""
    s = (text or "").strip()
    if not s:
        return True
    # Strip trailing superscript footnote numbers attached right after punctuation/quotes (e.g. 'plan."44')
    s = re.sub(r'(?<=[.!?。！？…"\'”’»›」』】）)\]])\d{1,3}$', "", s).strip()
    s = s.rstrip(_SENTENCE_TRAILING_CLOSERS).strip()
    s = re.sub(r'(?<=[.!?。！？…"\'”’»›」』】）)\]])\d{1,3}$', "", s).strip()
    s = s.rstrip(_SENTENCE_TRAILING_CLOSERS).strip()
    if not s:
        return True
    if _NON_TERMINAL_ABBR_RE.search(s):
        return False
    return s[-1] in _SENTENCE_TERMINALS


def _is_caption_or_heading(text: str, *, is_bold: bool = False, tag_name: str = "") -> bool:
    s = (text or "").strip().lstrip("*").strip()
    if not s:
        return True
    if tag_name.lower() in ("h1", "h2", "h3", "h4", "figcaption"):
        return True
    if _CAPTION_PREFIX_RE.match(s):
        return True
    if is_bold and len(s) < 110 and not s.endswith((",", ";", "—", "-", ":")):
        return True
    return False


def _pdf_classify_prose_flags(blocks: list[dict], page_h: float) -> list[bool]:
    """Identify which PDF blocks are running body prose (excluding captions, headings, footnotes, tiny diagram labels)."""
    if not blocks:
        return []
    # Estimate body font size from char-weighted sizes (prevents many tiny diagram labels from skewing median)
    weighted_sizes: list[tuple[float, int]] = [
        (float(b.get("font_size") or 10.0), max(1, len(b.get("text") or "")))
        for b in blocks
    ]
    weighted_sizes.sort(key=lambda x: x[0])
    total_w = sum(w for _, w in weighted_sizes)
    acc = 0
    med_fs = weighted_sizes[-1][0]
    for fs_v, w in weighted_sizes:
        acc += w
        if acc >= total_w * 0.5:
            med_fs = fs_v
            break

    flags: list[bool] = []
    for b in blocks:
        txt = b.get("text") or ""
        fs = float(b.get("font_size") or med_fs)
        y0 = float((b.get("bbox") or [0, 0, 0, 0])[1])
        is_bottom_footnote = (y0 > page_h * 0.72) and (fs <= med_fs - 1.15)
        is_tiny_diagram_label = (fs <= med_fs - 1.5) and (len(txt) < 80)
        is_cap_or_head = _is_caption_or_heading(txt, is_bold=bool(b.get("is_bold")))
        flags.append(not is_bottom_footnote and not is_tiny_diagram_label and not is_cap_or_head)
    if not any(flags):
        return [True] * len(blocks)
    return flags


def _pdf_page_starts_with_heading(blocks: list[dict]) -> bool:
    """Return True if the first non-figure/non-diagram block on a PDF page is a real chapter/section heading."""
    if not blocks:
        return False
    weighted_sizes = sorted(
        ((float(b.get("font_size") or 10.0), max(1, len(b.get("text") or ""))) for b in blocks),
        key=lambda x: x[0],
    )
    total_w = sum(w for _, w in weighted_sizes)
    acc = 0
    med_fs = weighted_sizes[-1][0]
    for fs_v, w in weighted_sizes:
        acc += w
        if acc >= total_w * 0.5:
            med_fs = fs_v
            break

    for b in blocks:
        txt = (b.get("plain_text") or b.get("text") or "").strip().lstrip("*").strip()
        fs = float(b.get("font_size") or med_fs)
        if not txt:
            continue
        # Skip floating figure/table captions and tiny diagram box labels
        if _CAPTION_PREFIX_RE.match(txt):
            continue
        if fs <= med_fs - 1.5 and len(txt) < 80:
            continue
        # First real body-or-heading block found: check if it's a true heading
        if fs >= med_fs + 0.8 and _is_heading_not_caption(txt, is_bold=bool(b.get("is_bold"))):
            return True
        if re.match(r"^(?:chapter|part|section|appendix|第[一二三四五六七八九十百\d]+[章节篇])\b", txt, re.IGNORECASE):
            return True
        return False
    return False


def _is_heading_not_caption(text: str, *, is_bold: bool = False, tag_name: str = "") -> bool:
    """Return True if a block is a section/chapter heading (not a floating figure/table caption)."""
    s = (text or "").strip().lstrip("*").strip()
    if not s:
        return False
    if _CAPTION_PREFIX_RE.match(s):
        return False
    if tag_name.lower() in ("h1", "h2", "h3", "h4"):
        return True
    if is_bold and len(s) < 110 and not s.endswith((",", ";", "—", "-", ":")):
        return True
    return False


def _find_sentence_unit_range(
    cur_idx: int,
    min_idx: int,
    max_idx: int,
    get_unit_tail: Callable[[int], str],
    *,
    max_back: int = 6,
    max_fwd: int = 6,
    get_unit_char_len: Optional[Callable[[int], int]] = None,
    max_total_chars: int = 0,
    unit_starts_with_heading: Optional[Callable[[int], bool]] = None,
) -> tuple[int, int]:
    """Expand [A, B] around cur_idx so unit (A-1) ends with a sentence terminal and unit B ends with one."""
    a_idx = cur_idx
    b_idx = cur_idx
    total_chars = get_unit_char_len(cur_idx) if get_unit_char_len else 0

    # Walk backward until unit (A - 1) ends with a sentence terminal (or A starts a new heading/chapter)
    steps = 0
    while a_idx > min_idx and steps < max_back:
        if unit_starts_with_heading and unit_starts_with_heading(a_idx):
            break
        prev_tail = (get_unit_tail(a_idx - 1) or "").strip()
        if not prev_tail or _ends_with_sentence_terminal(prev_tail):
            break
        if max_total_chars and get_unit_char_len:
            add_len = get_unit_char_len(a_idx - 1)
            if total_chars + add_len > max_total_chars:
                break
            total_chars += add_len
        a_idx -= 1
        steps += 1

    # Walk forward until unit B ends with a sentence terminal (or B+1 starts a new heading/chapter or is empty)
    steps = 0
    while b_idx < max_idx and steps < max_fwd:
        cur_tail = (get_unit_tail(b_idx) or "").strip()
        if not cur_tail or _ends_with_sentence_terminal(cur_tail):
            break
        if unit_starts_with_heading and unit_starts_with_heading(b_idx + 1):
            break
        next_tail = (get_unit_tail(b_idx + 1) or "").strip()
        if not next_tail:
            break
        if max_total_chars and get_unit_char_len:
            add_len = get_unit_char_len(b_idx + 1)
            if total_chars + add_len > max_total_chars:
                break
            total_chars += add_len
        b_idx += 1
        steps += 1

    return a_idx, b_idx


def _split_translated_text_by_weights(zh_text: str, weights: list[int]) -> list[str]:
    """Proportionally split a stitched Chinese translation back across its original cross-page segments."""
    k = len(weights)
    if k <= 1:
        return [zh_text]
    s = (zh_text or "").strip()
    if not s:
        return [""] * k
    total_w = sum(max(1, int(w)) for w in weights)
    n = len(s)
    if n < k:
        return [s] + [""] * (k - 1)

    strong_punc = set("。！？!?.；;")
    soft_punc = set("，、,:：")
    cuts: list[int] = [0]
    cum_w = 0
    for seg_i in range(k - 1):
        cum_w += max(1, int(weights[seg_i]))
        ideal = int(round(n * (cum_w / total_w)))
        min_pos = cuts[-1] + 1
        max_pos = n - (k - 1 - seg_i)
        ideal = max(min_pos, min(max_pos, ideal))

        # Prefer natural punctuation near the proportional cut point
        win = max(6, int(n * 0.16))
        lo = max(min_pos, ideal - win)
        hi = min(max_pos, ideal + win)
        best_pos = ideal
        best_score = 10**9
        for pos in range(lo, hi + 1):
            ch = s[pos - 1]
            if ch in strong_punc:
                score = abs(pos - ideal)
            elif ch in soft_punc:
                score = abs(pos - ideal) + 4
            elif ch == " ":
                score = abs(pos - ideal) + 8
            else:
                continue
            if score < best_score:
                best_score = score
                best_pos = pos
        cuts.append(best_pos)
    cuts.append(n)
    return [s[cuts[i]:cuts[i + 1]].strip() for i in range(k)]


def _build_stitched_translation_plan(
    unit_ids: list[int],
    unit_blocks: dict[int, list[dict]],
) -> tuple[list[dict], dict[int, list[tuple[int, int, int]]]]:
    """Build ordered Ollama source_items across units A..B, stitching unfinished cross-boundary prose blocks.

    Each block in unit_blocks[u] must have: {"id": int, "text": str, "is_prose": bool}.
    Returns:
      - source_items: [{"id": item_id, "text": str}, ...]
      - chain_map: {item_id: [(unit_id, block_id, orig_char_len), ...]}
    """
    # Identify links (u, last_prose_blk_id) -> (u_next, first_prose_blk_id) across consecutive units
    next_link: dict[tuple[int, int], tuple[int, int]] = {}
    is_continuation: set[tuple[int, int]] = set()

    for pos in range(len(unit_ids) - 1):
        u_cur = unit_ids[pos]
        u_nxt = unit_ids[pos + 1]
        cur_blks = unit_blocks.get(u_cur) or []
        nxt_blks = unit_blocks.get(u_nxt) or []
        last_prose = next((b for b in reversed(cur_blks) if b.get("is_prose")), None)
        first_prose = next((b for b in nxt_blks if b.get("is_prose")), None)
        if last_prose and first_prose and not _ends_with_sentence_terminal(last_prose["text"]):
            src_key = (u_cur, last_prose["id"])
            dst_key = (u_nxt, first_prose["id"])
            next_link[src_key] = dst_key
            is_continuation.add(dst_key)

    text_lookup: dict[tuple[int, int], str] = {}
    for u in unit_ids:
        for b in unit_blocks.get(u) or []:
            text_lookup[(u, b["id"])] = b["text"]

    source_items: list[dict] = []
    chain_map: dict[int, list[tuple[int, int, int]]] = {}
    next_item_id = 0

    for u in unit_ids:
        for b in unit_blocks.get(u) or []:
            key = (u, b["id"])
            if key in is_continuation:
                continue
            chain_keys = [key]
            cur = key
            while cur in next_link:
                cur = next_link[cur]
                if cur in chain_keys:
                    break
                chain_keys.append(cur)

            if len(chain_keys) == 1:
                txt = text_lookup[key]
                chain_map[next_item_id] = [(u, b["id"], max(1, len(txt)))]
                source_items.append({"id": next_item_id, "text": txt})
            else:
                parts = [text_lookup[k] for k in chain_keys]
                merged_txt = _join_hyphenated_lines(parts)
                chain_map[next_item_id] = [(ku, kb, max(1, len(text_lookup[(ku, kb)]))) for ku, kb in chain_keys]
                source_items.append({"id": next_item_id, "text": merged_txt})
            next_item_id += 1

    return source_items, chain_map


def _distribute_stitched_translations(
    translated_map: dict[int, str],
    chain_map: dict[int, list[tuple[int, int, int]]],
) -> dict[int, dict[int, str]]:
    """Distribute Ollama translated_map back into per-unit {unit_id: {block_id: zh_text}}."""
    per_unit: dict[int, dict[int, str]] = {}
    for item_id, chain in chain_map.items():
        zh = (translated_map.get(item_id) or "").strip()
        if not zh:
            continue
        if len(chain) == 1:
            u, bid, _ = chain[0]
            per_unit.setdefault(u, {})[bid] = zh
        else:
            pieces = _split_translated_text_by_weights(zh, [w for _, _, w in chain])
            for (u, bid, _), piece in zip(chain, pieces):
                per_unit.setdefault(u, {})[bid] = piece
    return per_unit


def generate_book_ai_translation(
    book_id: str,
    unit_key: str,
    data_dir: Path,
    model: str = "",
    force_refresh: bool = False,
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> dict:
    detail = get_book_detail(book_id, data_dir)
    rm = get_book_render_mode(detail)
    cs = get_book_content_source(detail)
    fmt = str(detail.get("format") or "").lower()
    copy_info = get_translated_copy_info(detail, data_dir)

    ai_cache = _read_unit_ai_cache(data_dir, book_id, unit_key)
    existing = ai_cache.get("ai_translation")
    if not force_refresh and isinstance(existing, dict) and existing.get("body_html_zh"):
        if not copy_info["supported"]:
            return existing
        if (
            int(existing.get("schema_ver") or 1) >= 3
            and copy_info["ready"]
            and unit_key in copy_info["translated_units"]
        ):
            return {
                **existing,
                "translated_export_ready": copy_info["ready"],
                "translated_export_ext": copy_info["ext"],
                "translated_units": copy_info["translated_units"],
            }

    chosen_model = (model or "").strip() or list_ollama_models()["default_model"]
    bdir = _book_dir(data_dir, book_id)

    # -------------------------------------------------------------------
    # 1. Chapter-based books (EPUB / FB2 / MOBI / AZW / AZW3 / KF8 / PRC)
    # -------------------------------------------------------------------
    if unit_key.startswith("ch-") and rm == "chapter":
        ch_idx = int(unit_key[3:])
        chapters_meta = detail.get("chapters") or []
        total_ch = len(chapters_meta)
        if ch_idx < 0 or ch_idx >= total_ch:
            raise ValueError(f"章节索引超出范围（0–{max(0, total_ch - 1)}）")

        ch_parsed_cache: dict[int, dict] = {}

        def _load_parsed_ch(c_i: int) -> dict:
            if c_i in ch_parsed_cache:
                return ch_parsed_cache[c_i]
            ch_data = get_book_epub_chapter(book_id, c_i, data_dir)
            ch_title = ch_data.get("title") or detail["title"]
            body_html = (ch_data.get("body_html") or "").strip()
            soup = BeautifulSoup(body_html, "html.parser")
            nodes = []
            blks = []
            # Block id 0 is chapter title; leaf DOM tags start at id 1
            blks.append({"id": 0, "text": ch_title, "is_prose": False})
            nxt_bid = 1
            for tag in soup.find_all(_EPUB_TRANSLATE_TAGS):
                if tag.find_parent("pre") is not None:
                    continue
                if tag.find(_EPUB_TRANSLATE_TAGS) is not None:
                    continue
                txt = _extract_block_text_with_code(tag)
                if not txt:
                    continue
                is_prose = not _is_caption_or_heading(txt, tag_name=tag.name or "")
                nodes.append((nxt_bid, tag, txt))
                blks.append({"id": nxt_bid, "text": txt, "is_prose": is_prose})
                nxt_bid += 1
            prose_blks = [b for b in blks if b["is_prose"]]
            tail_txt = prose_blks[-1]["text"] if prose_blks else (blks[-1]["text"] if len(blks) > 1 else "")
            first_non_cap = next(
                (
                    (tag, txt)
                    for _, tag, txt in nodes
                    if not _CAPTION_PREFIX_RE.match((txt or "").strip())
                ),
                None,
            )
            starts_heading = bool(
                first_non_cap
                and _is_heading_not_caption(first_non_cap[1], tag_name=(first_non_cap[0].name or ""))
            )
            info = {
                "title": ch_title,
                "body_html": body_html,
                "soup": soup,
                "nodes": nodes,
                "blocks": blks,
                "tail_text": tail_txt,
                "starts_heading": starts_heading,
                "char_len": sum(len(b["text"]) for b in blks),
            }
            ch_parsed_cache[c_i] = info
            return info

        cur_info = _load_parsed_ch(ch_idx)
        if not cur_info["body_html"] or len(cur_info["nodes"]) == 0:
            raise ValueError("当前章节未找到可翻译的文字段落")

        ch_a, ch_b = _find_sentence_unit_range(
            cur_idx=ch_idx,
            min_idx=0,
            max_idx=total_ch - 1,
            get_unit_tail=lambda c_i: _load_parsed_ch(c_i)["tail_text"],
            max_back=3,
            max_fwd=3,
            get_unit_char_len=lambda c_i: _load_parsed_ch(c_i)["char_len"],
            max_total_chars=60000,
            unit_starts_with_heading=lambda c_i: _load_parsed_ch(c_i)["starts_heading"],
        )

        ch_range = list(range(ch_a, ch_b + 1))
        unit_blocks_map = {c_i: _load_parsed_ch(c_i)["blocks"] for c_i in ch_range}
        source_items, chain_map = _build_stitched_translation_plan(ch_range, unit_blocks_map)
        if not source_items:
            raise ValueError("当前章节未找到可翻译的文字段落")

        range_label = f"第 {ch_a + 1} 章" if ch_a == ch_b else f"第 {ch_a + 1}–{ch_b + 1} 章"
        job_title = f"{detail['title']} · {range_label}"
        translated_map = _run_chunked_translation(
            job_title, source_items, chosen_model, progress_cb, label_prefix=range_label
        )
        per_ch_zh = _distribute_stitched_translations(translated_map, chain_map)

        unit_translations: dict[str, dict] = {}
        epub_batch_updates: list[tuple[str, list[tuple[str, str]]]] = []
        now_ts = time.time()

        for c_i in ch_range:
            cinfo = _load_parsed_ch(c_i)
            c_zh_map = per_ch_zh.get(c_i) or {}
            title_zh = c_zh_map.get(0) or cinfo["title"]
            soup = cinfo["soup"]
            orig_to_zh_pairs: list[tuple[str, str]] = []
            block_pairs: list[list[str]] = []
            for bid, tag, orig_txt in cinfo["nodes"]:
                zh = c_zh_map.get(bid) or ""
                orig_to_zh_pairs.append((orig_txt, zh))
                if not zh:
                    continue
                block_pairs.append([orig_txt, zh])
                kept_imgs = [img.extract() for img in tag.find_all("img")]
                tag.clear()
                for img in kept_imgs:
                    tag.append(img)
                frag = BeautifulSoup(_render_translated_inline_html(zh), "html.parser")
                for child in list(frag.contents):
                    tag.append(child)
            body_html_zh = str(soup)
            c_ukey = f"ch-{c_i}"
            c_res = {
                "title_zh": title_zh,
                "body_html_zh": body_html_zh,
                "block_pairs": block_pairs,
                "translated_range": [ch_a, ch_b],
                "model": chosen_model,
                "schema_ver": 3,
                "generated_at": now_ts,
            }
            c_cache = _read_unit_ai_cache(data_dir, book_id, c_ukey)
            c_cache["ai_translation"] = c_res
            _write_unit_ai_cache(data_dir, book_id, c_ukey, c_cache)
            unit_translations[c_ukey] = c_res
            if cs == "epub":
                epub_batch_updates.append((chapters_meta[c_i]["path"], orig_to_zh_pairs))

        if progress_cb:
            progress_cb("正在写入译文副本文件…", 0.96)
        if cs == "epub":
            _write_epub_translated_chapters_batch(
                _resolve_content_file(detail, data_dir),
                copy_info["copy_path"],
                epub_batch_updates,
                book_id,
            )
        elif fmt == "fb2":
            _write_fb2_translated_copy(
                _resolve_book_file(detail, data_dir),
                copy_info["copy_path"],
                detail,
                data_dir,
                book_id,
            )
        else:
            _write_chapters_translated_epub(
                copy_info["copy_path"],
                detail,
                data_dir,
                book_id,
            )

        units: list[str] = []
        for c_i in ch_range:
            units = _record_translated_unit(data_dir, book_id, f"ch-{c_i}", chosen_model)

        primary = dict(unit_translations[unit_key])
        primary["translated_export_ready"] = True
        primary["translated_export_ext"] = copy_info["ext"]
        primary["translated_units"] = units
        primary["translated_range"] = [ch_a, ch_b]
        primary["unit_translations"] = unit_translations
        return primary

    # -------------------------------------------------------------------
    # 2. Page-based books (PDF with in-place copy / DjVu text-only)
    # -------------------------------------------------------------------
    elif unit_key.startswith("p-") and rm == "page":
        pg = int(unit_key[2:])
        total_pages = max(1, int(detail.get("page_count") or 1))
        if pg < 1 or pg > total_pages:
            raise ValueError(f"页码超出范围（1–{total_pages}）")

        if cs == "pdf":
            import fitz  # type: ignore

            orig_pdf = _resolve_content_file(detail, data_dir)
            if not orig_pdf.is_file():
                raise FileNotFoundError(f"原 PDF 文件不存在：{orig_pdf}")

            pdf_blocks_cache: dict[int, tuple[list[dict], list[bool], str, bool]] = {}
            with fitz.open(str(orig_pdf)) as doc:
                total_pages = len(doc)
                if pg < 1 or pg > total_pages:
                    raise ValueError(f"页码超出范围（1–{total_pages}）")

                def _load_pdf_page(p_num: int) -> tuple[list[dict], list[bool], str, bool]:
                    if p_num in pdf_blocks_cache:
                        return pdf_blocks_cache[p_num]
                    page = doc[p_num - 1]
                    blks = _extract_pdf_translatable_blocks(page)
                    pflags = _pdf_classify_prose_flags(blks, float(page.rect.height))
                    prose_texts = [b["text"] for b, is_p in zip(blks, pflags) if is_p]
                    tail = prose_texts[-1] if prose_texts else (blks[-1]["text"] if blks else "")
                    starts_heading = _pdf_page_starts_with_heading(blks)
                    pdf_blocks_cache[p_num] = (blks, pflags, tail, starts_heading)
                    return pdf_blocks_cache[p_num]

                cur_blks, _, _, _ = _load_pdf_page(pg)
                if not cur_blks:
                    raise ValueError("当前 PDF 页面没有可提取的文字块（纯图片扫描页或纯公式页无法原位翻译）")

                pg_a, pg_b = _find_sentence_unit_range(
                    cur_idx=pg,
                    min_idx=1,
                    max_idx=total_pages,
                    get_unit_tail=lambda p_num: _load_pdf_page(p_num)[2],
                    max_back=6,
                    max_fwd=6,
                    unit_starts_with_heading=lambda p_num: _load_pdf_page(p_num)[3],
                )
                pg_range = list(range(pg_a, pg_b + 1))
                for p_num in pg_range:
                    _load_pdf_page(p_num)

            unit_blocks_map: dict[int, list[dict]] = {}
            for p_num in pg_range:
                blks, pflags, _, _ = pdf_blocks_cache[p_num]
                unit_blocks_map[p_num] = [
                    {"id": b["id"], "text": b["text"], "is_prose": bool(is_p)}
                    for b, is_p in zip(blks, pflags)
                ]

            source_items, chain_map = _build_stitched_translation_plan(pg_range, unit_blocks_map)
            if not source_items:
                raise ValueError("当前 PDF 页面范围没有可翻译的文字块")

            range_label = f"第 {pg_a} 页" if pg_a == pg_b else f"第 {pg_a}–{pg_b} 页"
            job_title = f"{detail['title']} · {range_label}"
            translated_map = _run_chunked_translation(
                job_title, source_items, chosen_model, progress_cb, label_prefix=range_label
            )
            per_pg_zh = _distribute_stitched_translations(translated_map, chain_map)

            if progress_cb:
                progress_cb(f"正在将{range_label}原位写入中文 PDF 副本…", 0.96)

            existing_units = set(copy_info["translated_units"])
            batch_entries: list[tuple[int, list[dict], dict[int, str], bool]] = []
            for p_num in pg_range:
                blks, _, _, _ = pdf_blocks_cache[p_num]
                p_zh = per_pg_zh.get(p_num) or {}
                if blks and p_zh:
                    batch_entries.append((p_num, blks, p_zh, f"p-{p_num}" in existing_units))

            _write_pdf_translated_pages_batch(
                orig_pdf=orig_pdf,
                translated_pdf=copy_info["copy_path"],
                page_entries=batch_entries,
                bdir=bdir,
                book_id=book_id,
                model=chosen_model,
            )

            units: list[str] = list(copy_info["translated_units"])
            unit_translations: dict[str, dict] = {}
            now_ts = time.time()
            for p_num in pg_range:
                blks, _, _, _ = pdf_blocks_cache[p_num]
                p_zh = per_pg_zh.get(p_num) or {}
                p_ukey = f"p-{p_num}"
                units = _record_translated_unit(data_dir, book_id, p_ukey, chosen_model)
                html_parts = [
                    f"<p>{_render_translated_inline_html(p_zh.get(b['id']) or b['text'])}</p>"
                    for b in blks
                ]
                p_res = {
                    "title_zh": f"{detail['title']} · 第 {p_num} 页",
                    "body_html_zh": "\n".join(html_parts),
                    "in_place_pdf": True,
                    "translated_range": [pg_a, pg_b],
                    "model": chosen_model,
                    "schema_ver": 3,
                    "generated_at": now_ts,
                }
                p_cache = _read_unit_ai_cache(data_dir, book_id, p_ukey)
                p_cache["ai_translation"] = p_res
                _write_unit_ai_cache(data_dir, book_id, p_ukey, p_cache)
                unit_translations[p_ukey] = p_res

            primary = dict(unit_translations[unit_key])
            primary["translated_export_ready"] = True
            primary["translated_export_ext"] = copy_info["ext"]
            primary["translated_units"] = units
            primary["translated_range"] = [pg_a, pg_b]
            primary["unit_translations"] = unit_translations
            return primary

        # DjVu: sentence-boundary range expansion + cross-page stitching, text-only view (no file copy)
        djvu_paras_cache: dict[int, tuple[list[str], str]] = {}

        def _load_djvu_page(p_num: int) -> tuple[list[str], str]:
            if p_num in djvu_paras_cache:
                return djvu_paras_cache[p_num]
            pg_data = get_book_page_text(book_id, p_num, data_dir)
            paras = _build_page_paragraphs_from_lines(pg_data.get("lines") or [])
            if not paras and pg_data.get("plain_text"):
                paras = [p.strip() for p in pg_data["plain_text"].split("\n\n") if p.strip()]
            prose_paras = [p for p in paras if not _is_caption_or_heading(p)]
            tail = prose_paras[-1] if prose_paras else (paras[-1] if paras else "")
            djvu_paras_cache[p_num] = (paras, tail)
            return djvu_paras_cache[p_num]

        cur_paras, _ = _load_djvu_page(pg)
        if not cur_paras:
            raise ValueError("当前页面没有可提取的文字层（纯图片扫描页无法直接翻译）")

        pg_a, pg_b = _find_sentence_unit_range(
            cur_idx=pg,
            min_idx=1,
            max_idx=total_pages,
            get_unit_tail=lambda p_num: _load_djvu_page(p_num)[1],
            max_back=6,
            max_fwd=6,
        )
        pg_range = list(range(pg_a, pg_b + 1))
        unit_blocks_map = {}
        for p_num in pg_range:
            paras, _ = _load_djvu_page(p_num)
            unit_blocks_map[p_num] = [
                {"id": i, "text": p, "is_prose": not _is_caption_or_heading(p)}
                for i, p in enumerate(paras)
            ]

        source_items, chain_map = _build_stitched_translation_plan(pg_range, unit_blocks_map)
        range_label = f"第 {pg_a} 页" if pg_a == pg_b else f"第 {pg_a}–{pg_b} 页"
        job_title = f"{detail['title']} · {range_label}"
        translated_map = _run_chunked_translation(
            job_title, source_items, chosen_model, progress_cb, label_prefix=range_label
        )
        per_pg_zh = _distribute_stitched_translations(translated_map, chain_map)

        unit_translations = {}
        now_ts = time.time()
        for p_num in pg_range:
            paras, _ = _load_djvu_page(p_num)
            p_zh = per_pg_zh.get(p_num) or {}
            html_parts = [
                f"<p>{_render_translated_inline_html(p_zh.get(i) or orig)}</p>"
                for i, orig in enumerate(paras)
            ]
            p_ukey = f"p-{p_num}"
            p_res = {
                "title_zh": f"{detail['title']} · 第 {p_num} 页",
                "body_html_zh": "\n".join(html_parts),
                "in_place_pdf": False,
                "translated_range": [pg_a, pg_b],
                "model": chosen_model,
                "schema_ver": 2,
                "generated_at": now_ts,
            }
            p_cache = _read_unit_ai_cache(data_dir, book_id, p_ukey)
            p_cache["ai_translation"] = p_res
            _write_unit_ai_cache(data_dir, book_id, p_ukey, p_cache)
            unit_translations[p_ukey] = p_res

        primary = dict(unit_translations[unit_key])
        primary["translated_range"] = [pg_a, pg_b]
        primary["unit_translations"] = unit_translations
        return primary

    else:
        raise ValueError("无效的书籍章节或页码标识")


def _run_chunked_translation(
    title: str,
    source_items: list[dict],
    model: str,
    progress_cb: Optional[Callable[[str, float], None]] = None,
    label_prefix: str = "",
) -> dict[int, str]:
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
    prefix = f"{label_prefix} · " if label_prefix else ""
    for idx, chunk in enumerate(chunks, start=1):
        if progress_cb:
            progress_cb(f"正在 AI 翻译 {prefix}第 {idx}/{total_chunks} 段…", 0.05 + 0.90 * ((idx - 1) / total_chunks))
        batch = _call_ollama_translate_chunk(title, chunk, model)
        translated_map.update(batch)
        missed = [it for it in chunk if it["id"] not in translated_map]
        if missed and len(missed) < len(chunk):
            try:
                translated_map.update(_call_ollama_translate_chunk(title, missed, model))
            except Exception:
                pass
        if progress_cb:
            progress_cb(f"已完成 {prefix}第 {idx}/{total_chunks} 段翻译", 0.05 + 0.90 * (idx / total_chunks))

    if not translated_map:
        raise RuntimeError("模型未返回有效的中文译文")
    return translated_map
