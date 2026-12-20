"""Compact offline English-Chinese bilingual dictionary backed by models/ecdict.sqlite."""

from __future__ import annotations

import re
import sqlite3
import threading
from pathlib import Path
from typing import Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "models" / "ecdict.sqlite"

_LOCAL = threading.local()
_CACHE_LOCK = threading.Lock()
_MEM_CACHE: Dict[str, dict] = {}
_MAX_CACHE = 4096

# Common English contractions -> concise English expansion & Chinese gloss
CONTRACTIONS: Dict[str, Tuple[str, str]] = {
    "i'm": ("short for 'I am'", "我是"),
    "i've": ("short for 'I have'", "我已经；我有"),
    "i'll": ("short for 'I will'", "我将要"),
    "i'd": ("short for 'I would' or 'I had'", "我会；我曾"),
    "you're": ("short for 'you are'", "你是；你们是"),
    "you've": ("short for 'you have'", "你已经；你有"),
    "you'll": ("short for 'you will'", "你将要"),
    "you'd": ("short for 'you would' or 'you had'", "你会；你曾"),
    "he's": ("short for 'he is' or 'he has'", "他是；他已经"),
    "she's": ("short for 'she is' or 'she has'", "她是；她已经"),
    "it's": ("short for 'it is' or 'it has'", "它是；它已经"),
    "we're": ("short for 'we are'", "我们是"),
    "we've": ("short for 'we have'", "我们已经"),
    "we'll": ("short for 'we will'", "我们将要"),
    "we'd": ("short for 'we would' or 'we had'", "我们会；我们曾"),
    "they're": ("short for 'they are'", "他们是"),
    "they've": ("short for 'they have'", "他们已经"),
    "they'll": ("short for 'they will'", "他们将要"),
    "they'd": ("short for 'they would' or 'they had'", "他们会；他们曾"),
    "that's": ("short for 'that is' or 'that has'", "那是；那就是"),
    "there's": ("short for 'there is' or 'there has'", "那里有；存在"),
    "here's": ("short for 'here is'", "这里是；给你"),
    "what's": ("short for 'what is' or 'what has'", "什么是；怎么了"),
    "who's": ("short for 'who is' or 'who has'", "谁是"),
    "where's": ("short for 'where is'", "在哪里"),
    "when's": ("short for 'when is'", "什么时候"),
    "how's": ("short for 'how is'", "怎么样"),
    "let's": ("short for 'let us'", "让我们"),
    "don't": ("short for 'do not'", "不；不要"),
    "doesn't": ("short for 'does not'", "不（第三人称单数）"),
    "didn't": ("short for 'did not'", "没有（过去式）"),
    "won't": ("short for 'will not'", "不会；将不"),
    "wouldn't": ("short for 'would not'", "不会；不愿"),
    "can't": ("short for 'cannot'", "不能；不可能"),
    "couldn't": ("short for 'could not'", "不能；无法"),
    "shouldn't": ("short for 'should not'", "不应该"),
    "isn't": ("short for 'is not'", "不是"),
    "aren't": ("short for 'are not'", "不是（复数）"),
    "wasn't": ("short for 'was not'", "不是（过去式）"),
    "weren't": ("short for 'were not'", "不是（复数过去式）"),
    "haven't": ("short for 'have not'", "还没有"),
    "hasn't": ("short for 'has not'", "还没有（第三人称单数）"),
    "hadn't": ("short for 'had not'", "此前没有"),
    "ain't": ("informal for 'am/is/are/have/has not'", "（口语）不是；没有"),
    "gonna": ("informal for 'going to'", "（口语）将要；打算"),
    "wanna": ("informal for 'want to'", "（口语）想要"),
    "gotta": ("informal for 'have got to'", "（口语）必须；得"),
    "kinda": ("informal for 'kind of'", "（口语）有点儿"),
    "sorta": ("informal for 'sort of'", "（口语）有几分"),
}

_EXCH_LABELS = {
    "p": "过去式",
    "d": "过去分词",
    "i": "现在分词",
    "3": "第三人称单数",
    "s": "复数",
    "r": "比较级",
    "t": "最高级",
}

_POS_MAP = {
    "a": "adj.",
    "s": "adj.",
    "r": "adv.",
    "n": "n.",
    "v": "v.",
    "vt": "v.",
    "vi": "v.",
    "adj": "adj.",
    "adv": "adv.",
    "prep": "prep.",
    "conj": "conj.",
    "pron": "pron.",
    "int": "int.",
    "art": "art.",
    "num": "num.",
    "aux": "aux.",
    "abbr": "abbr.",
}

_POS_RE = re.compile(r"^([a-z]{1,5})\.?\s+(.+)$")


def _get_conn(db_path: Path = DEFAULT_DB_PATH) -> Optional[sqlite3.Connection]:
    if not db_path.exists():
        return None
    conn = getattr(_LOCAL, "conn", None)
    if conn is None:
        uri = f"{db_path.resolve().as_uri()}?mode=ro"
        conn = sqlite3.connect(uri, uri=True, check_same_thread=False)
        _LOCAL.conn = conn
    return conn


def _clean_word(raw: str) -> str:
    w = (raw or "").strip()
    # Normalize curly apostrophes to straight apostrophe
    w = w.replace("\u2019", "'").replace("\u2018", "'").replace("`", "'")
    # Strip surrounding punctuation while preserving inner apostrophes/hyphens
    w = re.sub(r"^[^A-Za-z0-9]+|[^A-Za-z0-9]+$", "", w)
    return w


def _parse_exchange_lemma(exchange: str) -> Tuple[str, str]:
    """Parse ECDICT exchange field like '0:review/1:s3' -> ('review', '复数/第三人称单数')."""
    if not exchange:
        return "", ""
    lemma = ""
    forms: List[str] = []
    for part in exchange.split("/"):
        if ":" not in part:
            continue
        k, v = part.split(":", 1)
        if k == "0":
            lemma = v.strip()
        elif k == "1":
            for ch in v.strip():
                lbl = _EXCH_LABELS.get(ch)
                if lbl and lbl not in forms:
                    forms.append(lbl)
    return lemma, " / ".join(forms[:2])


def _format_zh_lines(raw_zh: str, max_lines: int = 3) -> List[str]:
    if not raw_zh:
        return []
    lines = [ln.strip() for ln in raw_zh.replace("\\n", "\n").splitlines() if ln.strip()]
    # Prefer core lexical lines over domain-only tags like [网络]/[经]/[法]/[计]/[人名]
    core = [
        ln for ln in lines
        if not ln.startswith("[")
        and "人名" not in ln
        and not ln.startswith("n. (")
    ]
    chosen = core if core else lines
    result: List[str] = []
    for ln in chosen[:max_lines]:
        # Keep each line concise for tooltip display
        if len(ln) > 56:
            # Cut cleanly at comma/semicolon near limit
            cut = ln[:56]
            for sep in ("；", ";", "，", ","):
                idx = cut.rfind(sep)
                if idx >= 22:
                    cut = cut[:idx]
                    break
            ln = cut.rstrip("；;，, ") + "…"
        result.append(ln)
    return result


def _format_en_lines(raw_en: str, max_lines: int = 2) -> List[str]:
    if not raw_en:
        return []
    raw_lines = [ln.strip() for ln in raw_en.replace("\\n", "\n").splitlines() if ln.strip()]
    # Prefer general senses over parenthetical specialist jargon like "(accounting) ..." or "(law) ..."
    general = [ln for ln in raw_lines if not re.match(r"^[a-z]{1,5}\.?\s+\(", ln)]
    ordered = general + [ln for ln in raw_lines if ln not in general]

    result: List[str] = []
    for ln in ordered[:max_lines]:
        m = _POS_RE.match(ln)
        if m:
            pos_raw, rest = m.group(1), m.group(2).strip()
            pos = _POS_MAP.get(pos_raw, pos_raw + ".")
            ln = f"{pos} {rest}"
        if len(ln) > 96:
            cut = ln[:96]
            idx = cut.rfind(";")
            if idx < 42:
                idx = cut.rfind(" ")
            if idx >= 40:
                cut = cut[:idx]
            ln = cut.rstrip(";,. ") + "…"
        result.append(ln)
    return result


def _query_row(conn: sqlite3.Connection, key: str):
    return conn.execute(
        "SELECT word, phonetic, en, zh, exchange FROM dict WHERE word = ?",
        (key,),
    ).fetchone()


def _guess_lemma_candidates(w: str) -> List[Tuple[str, str]]:
    cands: List[Tuple[str, str]] = []
    if w.endswith("'s") and len(w) > 3:
        cands.append((w[:-2], "所有格 / 缩写"))
    if w.endswith("s'") and len(w) > 3:
        cands.append((w[:-1], "所有格"))
    if w.endswith("ies") and len(w) > 4:
        cands.append((w[:-3] + "y", "复数 / 三单"))
    if w.endswith("es") and len(w) > 3:
        cands.append((w[:-2], "复数 / 三单"))
        cands.append((w[:-1], "复数 / 三单"))
    if w.endswith("s") and not w.endswith("ss") and len(w) > 3:
        cands.append((w[:-1], "复数 / 三单"))
    if w.endswith("ied") and len(w) > 4:
        cands.append((w[:-3] + "y", "过去式 / 分词"))
    if w.endswith("ed") and len(w) > 4:
        cands.append((w[:-2], "过去式 / 分词"))
        cands.append((w[:-1], "过去式 / 分词"))
        if len(w) > 5 and w[-3] == w[-4]:
            cands.append((w[:-3], "过去式 / 分词"))
    if w.endswith("ing") and len(w) > 5:
        cands.append((w[:-3], "现在分词"))
        cands.append((w[:-3] + "e", "现在分词"))
        if len(w) > 6 and w[-4] == w[-5]:
            cands.append((w[:-4], "现在分词"))
    if w.endswith("er") and len(w) > 4:
        cands.append((w[:-2], "比较级"))
        cands.append((w[:-1], "比较级"))
    if w.endswith("est") and len(w) > 5:
        cands.append((w[:-3], "最高级"))
        cands.append((w[:-2], "最高级"))
    return cands


def lookup_word(raw_word: str, db_path: Path = DEFAULT_DB_PATH) -> dict:
    """Look up concise English & Chinese definitions for a word."""
    cleaned = _clean_word(raw_word)
    key = cleaned.lower()
    if not key:
        return {"word": raw_word, "found": False, "phonetic": "", "zh": [], "en": [], "lemma": "", "form": ""}

    with _CACHE_LOCK:
        cached = _MEM_CACHE.get(key)
        if cached is not None:
            return cached

    result = _lookup_uncached(cleaned, key, db_path)

    with _CACHE_LOCK:
        if len(_MEM_CACHE) >= _MAX_CACHE:
            _MEM_CACHE.clear()
        _MEM_CACHE[key] = result
    return result


def _lookup_uncached(cleaned: str, key: str, db_path: Path) -> dict:
    conn = _get_conn(db_path)

    phonetic = ""
    en_lines: List[str] = []
    zh_lines: List[str] = []
    lemma = ""
    form_note = ""
    found = False

    if conn is not None:
        row = _query_row(conn, key)
        if row:
            found = True
            _, phonetic, raw_en, raw_zh, exch = row
            zh_lines = _format_zh_lines(raw_zh, max_lines=3)
            en_lines = _format_en_lines(raw_en, max_lines=2)
            lemma, form_note = _parse_exchange_lemma(exch)

            # Enrich inflected forms with lemma's missing phonetic or English definition
            if lemma and lemma.lower() != key and (not en_lines or not zh_lines):
                lrow = _query_row(conn, lemma.lower())
                if lrow:
                    if not en_lines:
                        en_lines = _format_en_lines(lrow[2], max_lines=2)
                    if not zh_lines:
                        zh_lines = _format_zh_lines(lrow[3], max_lines=3)
        else:
            # Try contraction / possessive / morphological fallback
            for cand, note in _guess_lemma_candidates(key):
                lrow = _query_row(conn, cand)
                if lrow:
                    found = True
                    lemma = cand
                    form_note = note
                    phonetic = lrow[1] or ""
                    en_lines = _format_en_lines(lrow[2], max_lines=2)
                    zh_lines = _format_zh_lines(lrow[3], max_lines=3)
                    break

            # Hyphenated compound fallback (e.g. "well-known" or "camera-ready")
            if not found and "-" in key:
                parts = [p for p in key.split("-") if p]
                if len(parts) == 2:
                    r1 = _query_row(conn, parts[0])
                    r2 = _query_row(conn, parts[1])
                    if r1 and r2:
                        found = True
                        zh1 = _format_zh_lines(r1[3], 1)
                        zh2 = _format_zh_lines(r2[3], 1)
                        en1 = _format_en_lines(r1[2], 1)
                        en2 = _format_en_lines(r2[2], 1)
                        if zh1 or zh2:
                            zh_lines = [f"{parts[0]}: {zh1[0]}" if zh1 else "", f"{parts[1]}: {zh2[0]}" if zh2 else ""]
                            zh_lines = [x for x in zh_lines if x]
                        if en1 or en2:
                            en_lines = [f"{parts[0]}: {en1[0]}" if en1 else "", f"{parts[1]}: {en2[0]}" if en2 else ""]
                            en_lines = [x for x in en_lines if x]

    # Enrich common contractions cleanly (e.g. "didn't", "there's", "we're")
    if key in CONTRACTIONS:
        c_en, c_zh = CONTRACTIONS[key]
        found = True
        if not en_lines:
            en_lines = [c_en]
        if not zh_lines:
            zh_lines = [c_zh]

    return {
        "word": cleaned,
        "found": found and bool(zh_lines or en_lines),
        "phonetic": (phonetic or "").strip(),
        "zh": zh_lines,
        "en": en_lines,
        "lemma": lemma if lemma.lower() != key else "",
        "form": form_note,
    }


_CONTRACTION_IPA: Dict[str, str] = {
    "i'm": "aɪm",
    "i've": "aɪv",
    "i'll": "aɪl",
    "i'd": "aɪd",
    "you're": "jʊər",
    "you've": "juːv",
    "you'll": "juːl",
    "you'd": "juːd",
    "he's": "hiːz",
    "she's": "ʃiːz",
    "it's": "ɪts",
    "we're": "wɪər",
    "we've": "wiːv",
    "we'll": "wiːl",
    "we'd": "wiːd",
    "they're": "ðeər",
    "they've": "ðeɪv",
    "they'll": "ðeɪl",
    "they'd": "ðeɪd",
    "that's": "ðæts",
    "there's": "ðeəz",
    "here's": "hɪəz",
    "what's": "wɒts",
    "who's": "huːz",
    "where's": "weəz",
    "when's": "wenz",
    "how's": "haʊz",
    "let's": "lets",
    "don't": "dəʊnt",
    "doesn't": "ˈdʌznt",
    "didn't": "ˈdɪdnt",
    "won't": "wəʊnt",
    "wouldn't": "ˈwʊdnt",
    "can't": "kɑːnt",
    "couldn't": "ˈkʊdnt",
    "shouldn't": "ˈʃʊdnt",
    "isn't": "ˈɪznt",
    "aren't": "ɑːnt",
    "wasn't": "ˈwɒznt",
    "weren't": "wɜːnt",
    "haven't": "ˈhævnt",
    "hasn't": "ˈhæznt",
    "hadn't": "ˈhædnt",
    "ain't": "eɪnt",
    "gonna": "ˈɡɒnə",
    "wanna": "ˈwɒnə",
    "gotta": "ˈɡɒtə",
    "kinda": "ˈkaɪndə",
    "sorta": "ˈsɔːtə",
}


def _normalize_ipa(raw: str) -> str:
    s = (raw or "").strip()
    if not s:
        return ""
    # Take the first pronunciation if multiple variants are listed
    s = s.split(",")[0].split(";")[0].strip()
    s = s.strip("/")
    # Remove optional parenthetical markers like ju(:)'krein -> juː'krein
    s = re.sub(r"\(([^)]*)\)", r"\1", s)
    # Normalize ecdict characters to standard IPA symbols
    s = (
        s.replace("\u04d9", "ə")  # Cyrillic schwa -> IPA schwa
        .replace("\u025c", "ɜ")
        .replace("'", "ˈ")
        .replace(".", "ˌ")
        .replace(":", "ː")
        .replace("g", "ɡ")
        .replace("ә", "ə")
    )
    return s.strip()


def _append_s_ipa(base_ipa: str) -> str:
    if not base_ipa:
        return ""
    if base_ipa.endswith(("s", "z", "ʃ", "ʒ", "tʃ", "dʒ")):
        return base_ipa + "ɪz"
    if base_ipa.endswith(("p", "t", "k", "f", "θ")):
        return base_ipa + "s"
    return base_ipa + "z"


def _append_ed_ipa(base_ipa: str) -> str:
    if not base_ipa:
        return ""
    if base_ipa.endswith(("t", "d")):
        return base_ipa + "ɪd"
    if base_ipa.endswith(("p", "k", "f", "s", "ʃ", "tʃ", "θ")):
        return base_ipa + "t"
    return base_ipa + "d"


def _inflect_ipa(word_key: str, lemma_key: str, lemma_ipa: str) -> str:
    if not lemma_ipa:
        return ""
    if word_key.endswith("'s"):
        return _append_s_ipa(lemma_ipa)
    if word_key.endswith("ing") and not lemma_key.endswith("ing"):
        return lemma_ipa + "ɪŋ"
    if word_key.endswith("ed") and not lemma_key.endswith("ed"):
        return _append_ed_ipa(lemma_ipa)
    if word_key.endswith("est") and not lemma_key.endswith("est"):
        return lemma_ipa + "ɪst"
    if word_key.endswith("er") and not lemma_key.endswith("er"):
        return lemma_ipa + "ə"
    if word_key.endswith("ly") and not lemma_key.endswith("ly"):
        return lemma_ipa + "li"
    if word_key.endswith("s") and not lemma_key.endswith("s"):
        return _append_s_ipa(lemma_ipa)
    return lemma_ipa


def _get_word_ipa_with_conn(conn: Optional[sqlite3.Connection], raw: str) -> str:
    cleaned = _clean_word(raw)
    if not cleaned:
        return ""
    key = cleaned.lower()

    if key in _CONTRACTION_IPA:
        return _CONTRACTION_IPA[key]

    if conn is None:
        return ""

    # 1. Exact lookup
    row = _query_row(conn, key)
    if row:
        ipa = _normalize_ipa(row[1] or "")
        if ipa:
            return ipa
        lemma, _ = _parse_exchange_lemma(row[4])
        if lemma and lemma.lower() != key:
            lrow = _query_row(conn, lemma.lower())
            if lrow and lrow[1]:
                return _inflect_ipa(key, lemma.lower(), _normalize_ipa(lrow[1]))

    # 2. Possessive fallback (e.g. "world's")
    if key.endswith("'s") and len(key) > 2:
        base = key[:-2]
        base_ipa = _get_word_ipa_with_conn(conn, base)
        if base_ipa:
            return _append_s_ipa(base_ipa)

    # 3. Morphological lemma fallback
    for cand, _ in _guess_lemma_candidates(key):
        if cand == key:
            continue
        lrow = _query_row(conn, cand)
        if lrow and lrow[1]:
            return _inflect_ipa(key, cand, _normalize_ipa(lrow[1]))

    # 4. Hyphenated compound fallback
    if "-" in key:
        parts = [p for p in key.split("-") if p]
        if 2 <= len(parts) <= 4:
            part_ipas = [_get_word_ipa_with_conn(conn, p) for p in parts]
            if all(part_ipas):
                return "-".join(part_ipas)

    return ""


def get_words_ipa_map(words: List[str], db_path: Path = DEFAULT_DB_PATH) -> Dict[str, str]:
    """Return a clean-key -> normalized IPA mapping for a list of word tokens."""
    conn = _get_conn(db_path)
    out: Dict[str, str] = {}
    for raw in words:
        key = _clean_word(raw).lower()
        if not key or key in out:
            continue
        ipa = _get_word_ipa_with_conn(conn, key)
        if ipa:
            out[key] = ipa
    return out
