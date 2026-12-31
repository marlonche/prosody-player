/* ==========================================================================
   Prosody Stage — Article Reader, Lookup/AI Explain & Sidebar Catalog
   ========================================================================== */
"use strict";

// ------------------------------------------------------------------------
// Article Reader Selection Lookup (Offline ECDICT + Google Translate)
// ------------------------------------------------------------------------
const readerDictCache = new Map();
const readerTransCache = new Map();
const readerAudioUrlCache = new Map();
const readerSpeakAudio = new Audio();
let activeSpeakBtn = null;
let readerLookupSeq = 0;
let lastReaderLookupQuery = "";
let readerSelDebounceTimer = null;

function stopReaderSpeak() {
  try {
    readerSpeakAudio.pause();
    readerSpeakAudio.currentTime = 0;
  } catch (_) { }
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (_) { }
  if (activeSpeakBtn) {
    activeSpeakBtn.classList.remove("is-loading", "is-playing");
    activeSpeakBtn = null;
  }
}

readerSpeakAudio.addEventListener("ended", () => {
  if (activeSpeakBtn) {
    activeSpeakBtn.classList.remove("is-loading", "is-playing");
    activeSpeakBtn = null;
  }
});
readerSpeakAudio.addEventListener("error", () => {
  if (activeSpeakBtn) {
    activeSpeakBtn.classList.remove("is-loading", "is-playing");
    activeSpeakBtn = null;
  }
});

function speakViaWebSpeechFallback(text, accent, btnEl) {
  if (!window.speechSynthesis) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = accent === "uk" ? "en-GB" : "en-US";
    u.rate = 0.95;
    u.onend = () => {
      if (btnEl) btnEl.classList.remove("is-loading", "is-playing");
      if (activeSpeakBtn === btnEl) activeSpeakBtn = null;
    };
    u.onerror = () => {
      if (btnEl) btnEl.classList.remove("is-loading", "is-playing");
      if (activeSpeakBtn === btnEl) activeSpeakBtn = null;
    };
    if (btnEl) {
      btnEl.classList.remove("is-loading");
      btnEl.classList.add("is-playing");
    }
    window.speechSynthesis.speak(u);
  } catch (_) {
    if (btnEl) btnEl.classList.remove("is-loading", "is-playing");
  }
}

async function speakReaderText(text, accent, btnEl) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return;
  stopReaderSpeak();
  activeSpeakBtn = btnEl || null;
  if (btnEl) btnEl.classList.add("is-loading");

  const key = `${accent}|${clean.toLowerCase()}`;
  try {
    let objUrl = readerAudioUrlCache.get(key);
    if (!objUrl) {
      const resp = await fetch(
        `/api/tts/speak?text=${encodeURIComponent(clean)}&accent=${encodeURIComponent(accent)}`
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      objUrl = URL.createObjectURL(blob);
      readerAudioUrlCache.set(key, objUrl);
    }
    if (activeSpeakBtn !== btnEl) return;
    readerSpeakAudio.src = objUrl;
    if (btnEl) {
      btnEl.classList.remove("is-loading");
      btnEl.classList.add("is-playing");
    }
    await readerSpeakAudio.play();
  } catch (_) {
    if (activeSpeakBtn !== btnEl) return;
    speakViaWebSpeechFallback(clean, accent, btnEl);
  }
}

function setReaderInfoCollapsed(collapsed, persist = false) {
  state.readerInfoCollapsed = Boolean(collapsed);
  if (readerInfoPane) {
    readerInfoPane.classList.toggle("is-collapsed", state.readerInfoCollapsed);
  }
  if (readerInfoToggleBtn) {
    readerInfoToggleBtn.setAttribute("aria-expanded", state.readerInfoCollapsed ? "false" : "true");
    readerInfoToggleBtn.title = state.readerInfoCollapsed ? "展开文章概览与 AI 助手" : "收起文章概览为图标";
    const colIcon = readerInfoToggleBtn.querySelector(".bi-icon-collapse");
    const expIcon = readerInfoToggleBtn.querySelector(".bi-icon-expand");
    if (colIcon) colIcon.classList.toggle("hidden", state.readerInfoCollapsed);
    if (expIcon) expIcon.classList.toggle("hidden", !state.readerInfoCollapsed);
  }
  if (persist) saveSettings();
}

function setReaderRightCollapsed(collapsed, persist = false, popOpen = false) {
  state.readerRightCollapsed = Boolean(collapsed);
  if (articleReaderStage) {
    articleReaderStage.classList.toggle("is-right-collapsed", state.readerRightCollapsed);
  }
  if (readerLookupPane) {
    readerLookupPane.classList.toggle("is-collapsed", state.readerRightCollapsed);
    if (state.readerRightCollapsed) {
      readerLookupPane.classList.remove("is-pop-open");
    } else if (popOpen) {
      readerLookupPane.classList.add("is-pop-open");
    }
  }
  if (readerRightToggleBtn) {
    readerRightToggleBtn.setAttribute("aria-expanded", state.readerRightCollapsed ? "false" : "true");
    readerRightToggleBtn.title = state.readerRightCollapsed ? "展开词典与笔记面板" : "收起词典与笔记面板为图标";
    const colIcon = readerRightToggleBtn.querySelector(".bi-icon-collapse");
    const expIcon = readerRightToggleBtn.querySelector(".bi-icon-expand");
    if (colIcon) colIcon.classList.toggle("hidden", state.readerRightCollapsed);
    if (expIcon) expIcon.classList.toggle("hidden", !state.readerRightCollapsed);
  }
  if (persist) saveSettings();
}

function setReaderRightTab(tab) {
  const next = tab === "notes" ? "notes" : "dict";
  state.readerRightTab = next;
  if (readerRightTabDict) readerRightTabDict.classList.toggle("is-active", next === "dict");
  if (readerRightTabNotes) readerRightTabNotes.classList.toggle("is-active", next === "notes");
  if (readerLookupContent) readerLookupContent.classList.toggle("hidden", next !== "dict");
  if (readerNotesBody) readerNotesBody.classList.toggle("hidden", next !== "notes");
  if (readerNotesExportBtn) readerNotesExportBtn.classList.toggle("hidden", next !== "notes");
  if (next === "notes") {
    renderReaderNotesList();
  }
}

function closeReaderLookup() {
  readerLookupSeq++;
  if (readerAiExplainAbort) {
    try { readerAiExplainAbort.abort(); } catch (_) { }
    readerAiExplainAbort = null;
  }
  stopReaderSpeak();
  // Preserve last dictionary/translation content in Dict tab; only collapse narrow-screen pop-open overlay
  if (readerLookupPane) readerLookupPane.classList.remove("is-pop-open");
}

function cleanDictLookupTerm(text) {
  return String(text || "")
    .replace(/^[\s"'“”‘’()\[\]{}<>,.!?;:—–-]+|[\s"'“”‘’()\[\]{}<>,.!?;:—–-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function renderReaderLookupPane(view) {
  if (!readerLookupPane || !readerLookupContent) return;
  const { queryText, dictQuery, isSingleWord, wantDict, dictEntry, dictLoading, transText, transLoading, transError, aiTransText, aiTransModel } = view;

  const parts = [];

  const speakerSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

  // 1. Selected word or sentence header
  if (isSingleWord) {
    const speakWord = dictQuery || queryText;
    const head = escapeHtml(speakWord);
    const phonetic = dictEntry && dictEntry.phonetic ? `/${escapeHtml(dictEntry.phonetic)}/` : "";
    const lemmaNote = dictEntry && dictEntry.lemma
      ? [dictEntry.form ? `${dictEntry.form}` : "", `原形: ${dictEntry.lemma}`].filter(Boolean).join(" · ")
      : "";
    const safeSpeakAttr = escapeHtml(speakWord);
    parts.push(`
      <div class="rl-query-block">
        <div class="rl-headword">${head}</div>
        <div class="rl-phonetic-row">
          ${phonetic ? `<span class="rl-phonetic">${phonetic}</span>` : ""}
          <span class="rl-speak-group">
            <button type="button" class="rl-speak-btn" data-accent="us" data-speak="${safeSpeakAttr}" title="美式发音">${speakerSvg}<span>美</span></button>
            <button type="button" class="rl-speak-btn" data-accent="uk" data-speak="${safeSpeakAttr}" title="英式发音">${speakerSvg}<span>英</span></button>
          </span>
          ${lemmaNote ? `<span class="rl-lemma">${escapeHtml(lemmaNote)}</span>` : ""}
        </div>
      </div>
    `);
  } else {
    const safeSpeakAttr = escapeHtml(queryText.slice(0, 400));
    parts.push(`
      <div class="rl-query-block">
        <div class="rl-sentence-src">${escapeHtml(queryText)}</div>
        <div class="rl-phonetic-row">
          <span class="rl-speak-group">
            <button type="button" class="rl-speak-btn" data-accent="us" data-speak="${safeSpeakAttr}" title="美式朗读">${speakerSvg}<span>美</span></button>
            <button type="button" class="rl-speak-btn" data-accent="uk" data-speak="${safeSpeakAttr}" title="英式朗读">${speakerSvg}<span>英</span></button>
          </span>
        </div>
      </div>
    `);
  }

  // 2. Offline ECDICT Dictionary section
  if (wantDict) {
    if (dictLoading) {
      parts.push(`
        <div class="rl-section">
          <div class="rl-section-label">词典释义</div>
          <div class="rl-muted">正在查询离线词典…</div>
        </div>
      `);
    } else if (dictEntry && dictEntry.found && ((dictEntry.zh && dictEntry.zh.length) || (dictEntry.en && dictEntry.en.length))) {
      const zhHtml = (dictEntry.zh || []).map((line) => `<div>${escapeHtml(line)}</div>`).join("");
      const enHtml = (dictEntry.en || []).map((line) => `<div>${escapeHtml(line)}</div>`).join("");
      parts.push(`
        <div class="rl-section">
          <div class="rl-section-label">词典释义</div>
          ${zhHtml ? `<div class="rl-dict-zh">${zhHtml}</div>` : ""}
          ${enHtml ? `<div class="rl-dict-en">${enHtml}</div>` : ""}
        </div>
      `);
    } else if (isSingleWord) {
      parts.push(`
        <div class="rl-section">
          <div class="rl-section-label">词典释义</div>
          <div class="rl-muted">离线词典未收录该词</div>
        </div>
      `);
    }
  }

  // 3. Google Translate section
  parts.push(`
    <div class="rl-section">
      <div class="rl-section-label">Google 翻译</div>
      ${transLoading
        ? `<div class="rl-muted">正在调用 Google 翻译…</div>`
        : (transError
            ? `<div class="rl-error">${escapeHtml(transError)}</div>`
            : (transText
                ? `<div class="rl-trans-box">${escapeHtml(transText)}</div>`
                : `<div class="rl-muted">未获取到翻译结果</div>`))}
    </div>
  `);

  // 4. Corresponding AI Translation section (only shown for sentences when full-text AI translation exists)
  if (aiTransText) {
    parts.push(`
      <div class="rl-section">
        <div class="rl-section-label rl-label-row">
          <span>✦ AI 翻译</span>
          ${aiTransModel ? `<span class="rl-ai-model">${escapeHtml(aiTransModel)}</span>` : ""}
        </div>
        <div class="rl-trans-box is-ai">${escapeHtml(aiTransText)}</div>
      </div>
    `);
  }

  // 5. Contextual Local LLM Explanation (shown automatically when local Ollama is available)
  if (view.aiExplainEnabled) {
    parts.push(buildAiExplainSectionHtml(view));
  }

  readerLookupContent.innerHTML = parts.join("");
  readerLookupPane.classList.remove("hidden");
  setReaderRightCollapsed(false, false, true);
  setReaderRightTab("dict");
}

const READER_BLOCK_SEL = "h2, h3, h4, p, blockquote, li, figcaption";

function getTranslatableLeafBlocks(rootEl) {
  if (!rootEl) return [];
  const out = [];
  rootEl.querySelectorAll(READER_BLOCK_SEL).forEach((el) => {
    if (el.closest("pre")) return;
    if (el.querySelector(READER_BLOCK_SEL)) return;
    const txt = String(el.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) return;
    out.push(el);
  });
  return out;
}

function getCachedZhBlocks(aiTranslation) {
  if (!aiTranslation || !aiTranslation.body_html_zh) return [];
  if (aiTranslation._zhBlocksSrc === aiTranslation.body_html_zh && Array.isArray(aiTranslation._zhBlocks)) {
    return aiTranslation._zhBlocks;
  }
  const doc = new DOMParser().parseFromString(`<div>${aiTranslation.body_html_zh}</div>`, "text/html");
  const blocks = getTranslatableLeafBlocks(doc.body.firstElementChild).map((el) =>
    String(el.textContent || "").replace(/\s+/g, " ").trim()
  );
  aiTranslation._zhBlocksSrc = aiTranslation.body_html_zh;
  aiTranslation._zhBlocks = blocks;
  return blocks;
}

function splitEnSentencesWithSpans(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Mask periods in common abbreviations (same character length so indices remain exact)
  const masked = clean.replace(
    /\b(?:Mr|Mrs|Ms|Dr|Prof|Jr|Sr|St|vs|etc|Fig|No|Inc|Ltd|Corp|Co|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec|e\.g|i\.e|U\.S|U\.K|U\.N)\./gi,
    (m) => m.replace(/\./g, "\u0001")
  );
  const spans = [];
  const re = /[.!?]+["”’')\]\u201d\u2019]*(?=\s+|$)/g;
  let start = 0;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const end = m.index + m[0].length;
    const slice = clean.slice(start, end).trim();
    if (slice) {
      const leadingWs = clean.slice(start, end).search(/\S/);
      const sStart = start + (leadingWs > 0 ? leadingWs : 0);
      spans.push({ text: slice, start: sStart, end: sStart + slice.length });
    }
    start = end;
    while (start < clean.length && /\s/.test(clean[start])) start++;
  }
  if (start < clean.length) {
    const tail = clean.slice(start).trim();
    if (tail) spans.push({ text: tail, start, end: start + tail.length });
  }
  return spans.length ? spans : [{ text: clean, start: 0, end: clean.length }];
}

function splitZhSentencesWithSpans(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const spans = [];
  const re = /[。！？!?]+[”’」』）)\]]*/g;
  let start = 0;
  let m;
  while ((m = re.exec(clean)) !== null) {
    const end = m.index + m[0].length;
    const slice = clean.slice(start, end).trim();
    if (slice) {
      spans.push({ text: slice, start, end });
    }
    start = end;
  }
  if (start < clean.length) {
    const tail = clean.slice(start).trim();
    if (tail) spans.push({ text: tail, start, end: clean.length });
  }
  return spans.length ? spans : [{ text: clean, start: 0, end: clean.length }];
}

function alignSelectedEnToZh(enBlock, zhBlock, selectedText) {
  const enClean = String(enBlock || "").replace(/\s+/g, " ").trim();
  const zhClean = String(zhBlock || "").replace(/\s+/g, " ").trim();
  const selClean = String(selectedText || "").replace(/\s+/g, " ").trim();
  if (!zhClean) return "";
  if (!enClean || !selClean || selClean.length >= enClean.length * 0.88) {
    return zhClean;
  }

  const enSents = splitEnSentencesWithSpans(enClean);
  const zhSents = splitZhSentencesWithSpans(zhClean);
  if (enSents.length <= 1 || zhSents.length <= 1) {
    return zhClean;
  }

  const idx = enClean.toLowerCase().indexOf(selClean.toLowerCase());
  if (idx === -1) {
    return zhClean;
  }
  const selStart = idx;
  const selEnd = idx + selClean.length;

  let s0 = -1;
  let s1 = -1;
  for (let i = 0; i < enSents.length; i++) {
    const s = enSents[i];
    if (s.end > selStart && s.start < selEnd) {
      if (s0 === -1) s0 = i;
      s1 = i;
    }
  }
  if (s0 === -1) return zhClean;

  // 1-to-1 sentence count match: direct exact slice
  if (enSents.length === zhSents.length) {
    return zhSents.slice(s0, s1 + 1).map((s) => s.text).join("").trim() || zhClean;
  }

  // Proportional character-span mapping using the enclosing English sentence range
  const r0 = enSents[s0].start / Math.max(1, enClean.length);
  const r1 = enSents[s1].end / Math.max(1, enClean.length);
  const zhTotal = Math.max(1, zhClean.length);
  const picked = [];
  for (let i = 0; i < zhSents.length; i++) {
    const z = zhSents[i];
    const zr0 = z.start / zhTotal;
    const zr1 = z.end / zhTotal;
    const mid = (zr0 + zr1) / 2;
    const overlap = Math.min(r1, zr1) - Math.max(r0, zr0);
    if ((mid >= r0 && mid <= r1) || overlap >= (zr1 - zr0) * 0.45) {
      picked.push(z.text);
    }
  }
  if (picked.length) return picked.join("").trim();

  // Guaranteed fallback: closest sentence by center ratio
  const targetMid = (r0 + r1) / 2;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < zhSents.length; i++) {
    const zMid = ((zhSents[i].start + zhSents[i].end) / 2) / zhTotal;
    const d = Math.abs(zMid - targetMid);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return zhSents[bestIdx].text || zhClean;
}

function findAiTranslationForSelection(queryText, sel) {
  const art = state.activeArticle;
  if (!art || !art.ai_translation || !art.ai_translation.body_html_zh) return null;
  if (state.readerShowTranslated) return null;

  const aiTrans = art.ai_translation;
  const model = aiTrans.model || "";

  // 1. Check if selection is in the headline
  if (readerHeadline && sel && sel.anchorNode && readerHeadline.contains(sel.anchorNode)) {
    const zhTitle = (aiTrans.title_zh || "").trim();
    if (zhTitle) return { text: zhTitle, model };
  }

  const liveEnBlocks = getTranslatableLeafBlocks(readerBodyHtml);
  const zhBlocks = getCachedZhBlocks(aiTrans);
  if (!liveEnBlocks.length || !zhBlocks.length) return null;

  // 2. Match exact intersected DOM block(s) via Selection Range
  if (sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    const matchedIndices = [];
    for (let i = 0; i < liveEnBlocks.length && i < zhBlocks.length; i++) {
      try {
        if (range.intersectsNode(liveEnBlocks[i])) {
          matchedIndices.push(i);
        }
      } catch (_) { }
    }
    if (matchedIndices.length === 1) {
      const i = matchedIndices[0];
      const enText = String(liveEnBlocks[i].textContent || "").replace(/\s+/g, " ").trim();
      const aligned = alignSelectedEnToZh(enText, zhBlocks[i], queryText);
      if (aligned) return { text: aligned, model };
    } else if (matchedIndices.length > 1) {
      const joined = matchedIndices.map((i) => zhBlocks[i]).filter(Boolean).join("\n");
      if (joined) return { text: joined, model };
    }
  }

  // 3. Fallback: substring search across English blocks
  const qLow = String(queryText || "").replace(/\s+/g, " ").trim().toLowerCase();
  if (qLow) {
    for (let i = 0; i < liveEnBlocks.length && i < zhBlocks.length; i++) {
      const enText = String(liveEnBlocks[i].textContent || "").replace(/\s+/g, " ").trim();
      if (enText.toLowerCase().includes(qLow)) {
        const aligned = alignSelectedEnToZh(enText, zhBlocks[i], queryText);
        if (aligned) return { text: aligned, model };
      }
    }
  }
  return null;
}

async function lookupReaderSelection(rawSelected, sel = null) {
  if (!readerLookupPane || !readerLookupContent) return;
  let queryText = String(rawSelected || "").replace(/\s+/g, " ").trim();
  if (!queryText) return;
  if (queryText.length > 1500) {
    queryText = queryText.slice(0, 1500).trim();
  }

  const dictQuery = cleanDictLookupTerm(queryText);
  // Require at least one letter/number so stray punctuation selections don't pop up the panel
  if (!/[A-Za-z0-9]/.test(dictQuery || queryText)) return;

  const tokens = dictQuery ? dictQuery.split(/\s+/).filter(Boolean) : [];
  const isSingleWord = tokens.length === 1 && !/[.!?;:\n]/.test(dictQuery);
  const wantDict = tokens.length >= 1 && tokens.length <= 4 && dictQuery.length <= 48;

  const aiMatch = !isSingleWord ? findAiTranslationForSelection(queryText, sel) : null;
  const aiTag = aiMatch ? `1:${aiMatch.model}` : "0";
  const paragraph = extractParagraphContextFromDom(articleReaderPaper, sel, queryText);
  const docTitle = (state.activeArticle && state.activeArticle.title) || "";

  const cacheKey = `${dictQuery.toLowerCase()}|${queryText}|${aiTag}|${paragraph.slice(0, 80)}`;
  if (cacheKey === lastReaderLookupQuery && readerLookupContent && readerLookupContent.querySelector(".rl-query-block")) {
    readerLookupPane.classList.remove("hidden");
    setReaderRightCollapsed(false, false, true);
    setReaderRightTab("dict");
    return;
  }
  lastReaderLookupQuery = cacheKey;

  if (readerAiExplainAbort) {
    try { readerAiExplainAbort.abort(); } catch (_) { }
    readerAiExplainAbort = null;
  }

  const seq = ++readerLookupSeq;
  const dictKey = dictQuery.toLowerCase();
  const cachedDict = wantDict && readerDictCache.has(dictKey) ? readerDictCache.get(dictKey) : null;
  const cachedTrans = readerTransCache.has(queryText) ? readerTransCache.get(queryText) : null;

  const view = {
    queryText,
    dictQuery,
    paragraph,
    docTitle,
    isSingleWord,
    wantDict,
    dictEntry: cachedDict,
    dictLoading: wantDict && !cachedDict,
    transText: cachedTrans || "",
    transLoading: !cachedTrans,
    transError: "",
    aiTransText: aiMatch ? aiMatch.text : "",
    aiTransModel: aiMatch ? aiMatch.model : "",
    aiExplainEnabled: Boolean(state.aiAvailable),
    aiExplainText: "",
    aiExplainModel: state.aiSummaryModel || "",
    aiExplainLoading: Boolean(state.aiAvailable),
    aiExplainError: "",
  };
  lastReaderLookupView = view;
  renderReaderLookupPane(view);

  const tasks = [];
  if (view.aiExplainEnabled) {
    tasks.push(
      streamAiContextExplain(view, {
        containerEl: readerLookupContent,
        isStillValid: () => seq === readerLookupSeq,
        setAbort: (c) => { readerAiExplainAbort = c; },
      })
    );
  }

  if (wantDict && !cachedDict) {
    tasks.push(
      fetch(`/api/dict?w=${encodeURIComponent(dictQuery)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((entry) => {
          if (entry) readerDictCache.set(dictKey, entry);
          if (seq !== readerLookupSeq) return;
          view.dictEntry = entry;
          view.dictLoading = false;
          renderReaderLookupPane(view);
        })
        .catch(() => {
          if (seq !== readerLookupSeq) return;
          view.dictLoading = false;
          renderReaderLookupPane(view);
        })
    );
  }

  if (!cachedTrans) {
    tasks.push(
      fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: queryText, source: "en", target: "zh-CN" }),
      })
        .then(async (r) => {
          const data = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
          return data.translation || "";
        })
        .then((tr) => {
          if (tr) readerTransCache.set(queryText, tr);
          if (seq !== readerLookupSeq) return;
          view.transText = tr;
          view.transLoading = false;
          renderReaderLookupPane(view);
        })
        .catch((err) => {
          if (seq !== readerLookupSeq) return;
          view.transLoading = false;
          view.transError = err && err.message ? err.message : "Google 翻译请求失败";
          renderReaderLookupPane(view);
        })
    );
  }

  if (tasks.length) {
    await Promise.allSettled(tasks);
  }
}

// ------------------------------------------------------------------------
// Article Reader Highlights & Notes (same UX as PDF/Book reader)
// ------------------------------------------------------------------------
let readerPendingAnnot = null;
let readerEditingAnnotCtx = null;
let readerAnnotPulseId = null;
let readerAnnotPulseTimer = null;

function closeReaderAnnotBar() {
  readerPendingAnnot = null;
  if (readerAnnotBar) readerAnnotBar.classList.add("hidden");
}

function closeReaderAnnotEditor() {
  readerEditingAnnotCtx = null;
  if (readerAnnotEditor) readerAnnotEditor.classList.add("hidden");
}

function positionReaderFloatingBox(boxEl, anchorRect, estW, estH, preferAbove = true) {
  if (!boxEl || !articleReaderStage || !anchorRect) return;
  const sr = articleReaderStage.getBoundingClientRect();
  const w = Math.min(estW, Math.max(200, sr.width - 28));
  const centerX = (anchorRect.left + anchorRect.right) * 0.5 - sr.left;
  const left = clamp(centerX - w * 0.5, 14, Math.max(14, sr.width - w - 14));

  const relTop = anchorRect.top - sr.top;
  const relBot = anchorRect.bottom - sr.top;
  let top;
  if (preferAbove && relTop >= estH + 46) {
    top = relTop - estH - 8;
  } else if (sr.height - relBot >= estH + 14) {
    top = relBot + 8;
  } else {
    top = clamp(relTop - estH - 8, 42, Math.max(42, sr.height - estH - 12));
  }
  boxEl.style.left = `${Math.round(left)}px`;
  boxEl.style.top = `${Math.round(top)}px`;
}

function getReaderBlockElements() {
  if (!readerBodyHtml) return [];
  return Array.from(readerBodyHtml.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, figcaption"));
}

function captureArticleSelectionForAnnotation(sel) {
  const art = state.activeArticle;
  if (!art || state.readerShowTranslated || !readerBodyHtml) return null;
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (!text) return null;
  const range = sel.getRangeAt(0);
  if (!readerBodyHtml.contains(range.startContainer) || !readerBodyHtml.contains(range.endContainer)) {
    return null;
  }
  const anchorRect = range.getBoundingClientRect();
  if (!anchorRect || (anchorRect.width < 2 && anchorRect.height < 2)) return null;

  const blocks = getReaderBlockElements();
  const findBlockIdx = (n) => {
    let cur = n.nodeType === 1 ? n : n.parentElement;
    while (cur && cur !== readerBodyHtml) {
      const idx = blocks.indexOf(cur);
      if (idx >= 0) return idx;
      cur = cur.parentElement;
    }
    return -1;
  };
  const startIdx = findBlockIdx(range.startContainer);
  const endIdx = findBlockIdx(range.endContainer);
  if (startIdx < 0 || endIdx < 0) return null;
  const b0 = Math.min(startIdx, endIdx);
  const b1 = Math.max(startIdx, endIdx);
  const startOff = getCharOffsetInElement(blocks[b0], range.startContainer, range.startOffset);
  const endOff = getCharOffsetInElement(blocks[b1], range.endContainer, range.endOffset);
  return {
    block_idx: b0,
    end_block_idx: b1,
    start_offset: Math.max(0, startOff),
    end_offset: Math.max(0, endOff),
    text,
    anchorRect,
  };
}

function showReaderAnnotBarForSelection(sel) {
  if (!readerAnnotBar) return;
  const captured = captureArticleSelectionForAnnotation(sel);
  if (!captured) {
    closeReaderAnnotBar();
    return;
  }
  readerPendingAnnot = captured;
  readerAnnotBar.classList.remove("hidden");
  positionReaderFloatingBox(readerAnnotBar, captured.anchorRect, 206, 36, true);
}

function renderArticleAnnotations() {
  if (!readerBodyHtml || state.readerShowTranslated) return;
  readerBodyHtml.querySelectorAll("mark.book-epub-hl").forEach((m) => {
    const parent = m.parentNode;
    if (!parent) return;
    while (m.firstChild) parent.insertBefore(m.firstChild, m);
    parent.removeChild(m);
    parent.normalize();
  });

  const items = state.readerAnnotations || [];
  if (!items.length) return;
  const blocks = getReaderBlockElements();

  items.forEach((ann) => {
    const b0 = Number(ann.block_idx || 0);
    const b1 = Number(ann.end_block_idx != null ? ann.end_block_idx : b0);
    if (b0 < 0 || b0 >= blocks.length) return;
    if (b0 === b1) {
      const blk = blocks[b0];
      let s = Number(ann.start_offset || 0);
      let e = Number(ann.end_offset || 0);
      const fullTxt = blk.textContent || "";
      if (e <= s || e > fullTxt.length) {
        const found = fullTxt.indexOf(ann.text || "");
        if (found >= 0) {
          s = found;
          e = found + (ann.text || "").length;
        }
      }
      wrapBlockCharRange(blk, s, e, ann, readerAnnotPulseId);
    } else {
      for (let bi = b0; bi <= Math.min(b1, blocks.length - 1); bi++) {
        const blk = blocks[bi];
        const len = (blk.textContent || "").length;
        const s = bi === b0 ? Number(ann.start_offset || 0) : 0;
        const e = bi === b1 ? Number(ann.end_offset || len) : len;
        wrapBlockCharRange(blk, s, e, ann, readerAnnotPulseId);
      }
    }
  });
}

function pulseArticleAnnotation(annId) {
  readerAnnotPulseId = annId;
  renderArticleAnnotations();
  clearTimeout(readerAnnotPulseTimer);
  readerAnnotPulseTimer = setTimeout(() => {
    readerAnnotPulseId = null;
    renderArticleAnnotations();
  }, 2200);
}

function syncReaderAnnotEditorColors(color) {
  if (!readerAnnotEditor) return;
  readerAnnotEditor.querySelectorAll("[data-red-color]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.redColor === color);
  });
  if (readerAnnotQuote) {
    readerAnnotQuote.className = `book-annot-quote hl-${color}`;
  }
}

function openReaderAnnotEditorForCreate(pending) {
  if (!pending || !readerAnnotEditor) return;
  closeReaderAnnotBar();
  const color = state.readerLastHighlightColor || "yellow";
  readerEditingAnnotCtx = { mode: "create", ann: null, pending, color, anchorRect: pending.anchorRect };
  syncReaderAnnotEditorColors(color);
  if (readerAnnotQuote) readerAnnotQuote.textContent = pending.text || "";
  if (readerAnnotTextarea) readerAnnotTextarea.value = "";
  if (readerAnnotDeleteBtn) readerAnnotDeleteBtn.classList.add("hidden");
  if (readerAnnotSaveBtn) readerAnnotSaveBtn.textContent = "保存高亮与笔记";
  readerAnnotEditor.classList.remove("hidden");
  positionReaderFloatingBox(readerAnnotEditor, pending.anchorRect, 350, 235, false);
  if (readerAnnotTextarea) setTimeout(() => readerAnnotTextarea.focus(), 25);
}

function openReaderAnnotEditorForExisting(ann, anchorRect) {
  if (!ann || !readerAnnotEditor) return;
  closeReaderAnnotBar();
  const color = ann.color || "yellow";
  readerEditingAnnotCtx = { mode: "edit", ann, pending: null, color, anchorRect };
  syncReaderAnnotEditorColors(color);
  if (readerAnnotQuote) readerAnnotQuote.textContent = ann.text || "";
  if (readerAnnotTextarea) readerAnnotTextarea.value = ann.note || "";
  if (readerAnnotDeleteBtn) readerAnnotDeleteBtn.classList.remove("hidden");
  if (readerAnnotSaveBtn) readerAnnotSaveBtn.textContent = "保存笔记";
  readerAnnotEditor.classList.remove("hidden");
  positionReaderFloatingBox(readerAnnotEditor, anchorRect, 350, 235, false);
  if (readerAnnotTextarea) setTimeout(() => readerAnnotTextarea.focus(), 25);
}

async function loadArticleAnnotations(artId) {
  if (!artId) return;
  try {
    const resp = await fetch(`/api/articles/${encodeURIComponent(artId)}/annotations`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (!state.activeArticle || state.activeArticle.id !== artId) return;
    state.readerAnnotations = Array.isArray(data.items) ? data.items : [];
    renderArticleAnnotations();
    renderReaderNotesList();
  } catch (_) { }
}

function buildActiveArticleMetaPayload(art) {
  if (!art) return null;
  return {
    title: art.title || "",
    program: art.program || "",
    program_tag: art.program_tag || art.program || art.group || "",
    group: art.group || "",
    feed_id: art.feed_id || "",
    date: art.date || "",
    article_url: art.article_url || art.story_url || "",
    story_url: art.story_url || art.article_url || "",
    summary: art.summary || "",
  };
}

function syncAutoFavoriteFromAnnotResponse(data) {
  if (!data || !data.favorite_item || !data.favorite_item.id) return false;
  const fav = data.favorite_item;
  const wasNew = Boolean(data.auto_favorited || !state.favoriteIds.has(fav.id));
  state.favoriteIds.add(fav.id);
  state.favorites = [fav, ...state.favorites.filter((x) => x && x.id !== fav.id)];
  renderCatalogSidebar();
  return wasNew;
}

async function createArticleAnnotationQuick(pending, color, noteText = "") {
  const art = state.activeArticle;
  if (!art || !pending) return null;
  state.readerLastHighlightColor = color || "yellow";
  try {
    const resp = await fetch(`/api/articles/${encodeURIComponent(art.id)}/annotations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: pending.text,
        color: state.readerLastHighlightColor,
        note: (noteText || "").trim(),
        block_idx: pending.block_idx,
        end_block_idx: pending.end_block_idx,
        start_offset: pending.start_offset,
        end_offset: pending.end_offset,
        article: buildActiveArticleMetaPayload(art),
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (data.item) {
      const autoFav = syncAutoFavoriteFromAnnotResponse(data);
      state.readerAnnotations = [...(state.readerAnnotations || []), data.item];
      renderArticleAnnotations();
      renderReaderNotesList();
      try {
        const s = window.getSelection();
        if (s) s.removeAllRanges();
      } catch (_) { }
      return { item: data.item, autoFavorited: autoFav };
    }
  } catch (err) {
    showToast(err && err.message ? err.message : "保存高亮失败", true);
  }
  return null;
}

async function updateExistingArticleAnnotation(annId, patch) {
  const art = state.activeArticle;
  if (!art || !annId) return null;
  try {
    const resp = await fetch(`/api/articles/${encodeURIComponent(art.id)}/annotations/${encodeURIComponent(annId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, article: buildActiveArticleMetaPayload(art) }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (data.item) {
      syncAutoFavoriteFromAnnotResponse(data);
      state.readerAnnotations = (state.readerAnnotations || []).map((a) => (a.id === annId ? data.item : a));
      renderArticleAnnotations();
      renderReaderNotesList();
      return data.item;
    }
  } catch (err) {
    showToast(err && err.message ? err.message : "更新笔记失败", true);
  }
  return null;
}

async function deleteExistingArticleAnnotation(annId) {
  const art = state.activeArticle;
  if (!art || !annId) return;
  try {
    const resp = await fetch(`/api/articles/${encodeURIComponent(art.id)}/annotations/${encodeURIComponent(annId)}`, {
      method: "DELETE",
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    state.readerAnnotations = (state.readerAnnotations || []).filter((a) => a.id !== annId);
    if (readerEditingAnnotCtx && readerEditingAnnotCtx.ann && readerEditingAnnotCtx.ann.id === annId) {
      closeReaderAnnotEditor();
    }
    renderArticleAnnotations();
    renderReaderNotesList();
    showToast("已删除标注");
  } catch (err) {
    showToast(err && err.message ? err.message : "删除失败", true);
  }
}

function jumpToArticleAnnotation(ann) {
  if (!ann || !state.activeArticle) return;
  if (state.readerShowTranslated) {
    state.readerShowTranslated = false;
    renderReaderArticleBody(false);
  }
  const mark = readerBodyHtml && readerBodyHtml.querySelector(`mark.book-epub-hl[data-ann-id="${ann.id}"]`);
  if (mark) {
    scrollReaderToMarkOrElement(mark);
  } else {
    const blocks = getReaderBlockElements();
    const blk = blocks[Number(ann.block_idx || 0)];
    if (blk) scrollReaderToMarkOrElement(blk);
  }
  pulseArticleAnnotation(ann.id);
}

function renderReaderNotesList() {
  if (!readerNotesList) return;
  const f = state.readerNotesFilter || "all";
  if (readerNotesFilterRow) {
    readerNotesFilterRow.querySelectorAll("[data-rnf]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.rnf === f);
    });
  }
  const allItems = state.readerAnnotations || [];
  if (readerRightTabNotes) {
    readerRightTabNotes.dataset.tip = allItems.length ? `高亮与笔记 (${allItems.length})` : "高亮与笔记";
  }
  const items = allItems.filter((ann) => {
    if (f === "note") return Boolean(ann.note && ann.note.trim());
    if (f !== "all") return ann.color === f;
    return true;
  });
  if (!items.length) {
    readerNotesList.innerHTML = `<div class="reader-right-empty">${allItems.length ? "该筛选条件下暂无标注" : "选中正文任意文字即可添加彩色高亮与笔记"}</div>`;
    return;
  }
  const frag = document.createDocumentFragment();
  items.forEach((ann) => {
    const card = document.createElement("div");
    card.className = `book-note-card hl-${ann.color || "yellow"}`;
    const locText = `第 ${(Number(ann.block_idx || 0)) + 1} 段`;
    const quotePreview = (ann.text || "").length > 180 ? ann.text.slice(0, 180) + "…" : (ann.text || "");
    card.innerHTML = `
      <div class="book-note-card-top">
        <span class="book-note-loc">${escapeHtml(locText)}</span>
        <div class="book-note-card-btns">
          <button type="button" class="book-note-mini-btn edit">编辑</button>
          <button type="button" class="book-note-mini-btn del">删除</button>
        </div>
      </div>
      <div class="book-note-quote">${escapeHtml(quotePreview)}</div>
      ${ann.note ? `<div class="book-note-body">${escapeHtml(ann.note)}</div>` : ""}
    `;
    card.addEventListener("click", (e) => {
      if (e.target.closest(".book-note-mini-btn")) return;
      jumpToArticleAnnotation(ann);
    });
    const editBtn = card.querySelector(".book-note-mini-btn.edit");
    if (editBtn) {
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openReaderAnnotEditorForExisting(ann, card.getBoundingClientRect());
      });
    }
    const delBtn = card.querySelector(".book-note-mini-btn.del");
    if (delBtn) {
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteExistingArticleAnnotation(ann.id);
      });
    }
    frag.appendChild(card);
  });
  readerNotesList.innerHTML = "";
  readerNotesList.appendChild(frag);
}

async function exportArticleNotesMarkdown() {
  const art = state.activeArticle;
  const items = state.readerAnnotations || [];
  if (!art || !items.length) {
    showToast("当前文章还没有高亮或笔记可导出", true);
    return;
  }
  const colorName = { yellow: "暖黄", green: "翠绿", blue: "天蓝", pink: "珊瑚粉", purple: "淡紫" };
  const lines = [`# ${art.title || art.id} — 阅读高亮与笔记`, ""];
  if (art.article_url) {
    lines.push(`原文链接：${art.article_url}`, "");
  }
  items.forEach((ann, idx) => {
    const loc = `第 ${Number(ann.block_idx || 0) + 1} 段`;
    const cLbl = colorName[ann.color] || ann.color || "暖黄";
    lines.push(`## ${idx + 1}. ${loc}（${cLbl}）`);
    lines.push(`> ${ann.text || ""}`);
    if (ann.note) {
      lines.push("");
      lines.push(ann.note);
    }
    lines.push("");
  });
  const safeTitle = (art.title || art.id).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 60);
  const filename = `${safeTitle}_notes.md`;
  const mdText = lines.join("\n");
  if (await desktopSaveTextFile(filename, mdText)) return;

  const blob = new Blob([mdText], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ------------------------------------------------------------------------
// Article Reader Built-in Find Bar (Cmd/Ctrl+F, works in native desktop app & browser)
// ------------------------------------------------------------------------
let readerFindMarks = [];
let readerFindActiveIdx = -1;
let readerFindTimer = null;

function syncReaderSearchOptBtns() {
  if (readerSearchCaseBtn) readerSearchCaseBtn.classList.toggle("is-active", Boolean(state.readerSearchCase));
  if (readerSearchWordBtn) readerSearchWordBtn.classList.toggle("is-active", Boolean(state.readerSearchWholeWord));
  if (readerSearchWildcardBtn) readerSearchWildcardBtn.classList.toggle("is-active", Boolean(state.readerSearchWildcard));
}

function clearReaderSearchMarks() {
  if (articleReaderPaper) {
    articleReaderPaper.querySelectorAll("mark.reader-find-hit").forEach((m) => {
      const parent = m.parentNode;
      if (!parent) return;
      while (m.firstChild) parent.insertBefore(m.firstChild, m);
      parent.removeChild(m);
      parent.normalize();
    });
  }
  readerFindMarks = [];
  readerFindActiveIdx = -1;
  if (readerSearchCount) readerSearchCount.textContent = "";
}

function buildReaderSearchRegex(rawQuery) {
  const q = String(rawQuery || "").trim();
  if (!q) return null;
  let pattern;
  if (state.readerSearchWildcard) {
    pattern = q.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^\\s]*").replace(/\?/g, ".");
  } else {
    pattern = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  if (state.readerSearchWholeWord) {
    const leadWord = /^[A-Za-z0-9_]/.test(q);
    const trailWord = /[A-Za-z0-9_]$/.test(q);
    if (leadWord) pattern = "\\b" + pattern;
    if (trailWord) pattern = pattern + "\\b";
  }
  try {
    return new RegExp(pattern, state.readerSearchCase ? "g" : "gi");
  } catch (_) {
    return null;
  }
}

function focusReaderSearchHit(idx) {
  if (!readerFindMarks.length) {
    readerFindActiveIdx = -1;
    if (readerSearchCount) readerSearchCount.textContent = (readerSearchInput && readerSearchInput.value.trim()) ? "0 / 0" : "";
    return;
  }
  const total = readerFindMarks.length;
  const nextIdx = ((idx % total) + total) % total;
  if (readerFindActiveIdx >= 0 && readerFindActiveIdx < total) {
    readerFindMarks[readerFindActiveIdx].classList.remove("is-active");
  }
  readerFindActiveIdx = nextIdx;
  const activeMark = readerFindMarks[nextIdx];
  activeMark.classList.add("is-active");
  if (readerSearchCount) readerSearchCount.textContent = `${nextIdx + 1} / ${total}`;
  scrollReaderToMarkOrElement(activeMark);
}

function executeReaderSearch(rawQuery) {
  clearReaderSearchMarks();
  const re = buildReaderSearchRegex(rawQuery);
  if (!re || !articleReaderPaper) return;

  const roots = [readerHeadline, readerBodyHtml].filter(Boolean);
  const matches = [];
  roots.forEach((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue) continue;
      textNodes.push(node);
    }
    textNodes.forEach((tn) => {
      const text = tn.nodeValue || "";
      re.lastIndex = 0;
      const spans = [];
      let m;
      while ((m = re.exec(text)) !== null) {
        if (!m[0]) {
          re.lastIndex++;
          continue;
        }
        spans.push([m.index, m.index + m[0].length]);
        if (matches.length + spans.length >= 600) break;
      }
      if (!spans.length) return;
      const frag = document.createDocumentFragment();
      let cursor = 0;
      spans.forEach(([s, e]) => {
        if (s > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, s)));
        const mk = document.createElement("mark");
        mk.className = "reader-find-hit";
        mk.textContent = text.slice(s, e);
        frag.appendChild(mk);
        matches.push(mk);
        cursor = e;
      });
      if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
      if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
    });
  });

  readerFindMarks = matches;
  if (matches.length) {
    focusReaderSearchHit(0);
  } else if (readerSearchCount) {
    readerSearchCount.textContent = "0 / 0";
  }
}

function openReaderSearch() {
  if (!readerSearchBar) return;
  syncReaderSearchOptBtns();
  readerSearchBar.classList.remove("hidden");
  if (readerSearchToggleBtn) readerSearchToggleBtn.classList.add("is-active");
  if (readerSearchInput) {
    const sel = window.getSelection();
    const selTxt = sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, " ").trim() : "";
    if (selTxt && selTxt.length <= 60 && !readerSearchInput.value) {
      readerSearchInput.value = selTxt;
    }
    readerSearchInput.focus();
    readerSearchInput.select();
    if (readerSearchInput.value.trim()) {
      executeReaderSearch(readerSearchInput.value);
    }
  }
}

function closeReaderSearch(clearMarks = true) {
  clearTimeout(readerFindTimer);
  if (readerSearchBar) readerSearchBar.classList.add("hidden");
  if (readerSearchToggleBtn) readerSearchToggleBtn.classList.remove("is-active");
  if (clearMarks) clearReaderSearchMarks();
}

function scheduleReaderSelectionLookup() {
  clearTimeout(readerSelDebounceTimer);
  readerSelDebounceTimer = setTimeout(() => {
    if (!articleReaderStage || articleReaderStage.classList.contains("hidden") || !articleReaderPaper) {
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      closeReaderAnnotBar();
      return;
    }
    const anchorNode = sel.anchorNode;
    const focusNode = sel.focusNode;
    if (!anchorNode || !focusNode) return;
    if (!articleReaderPaper.contains(anchorNode) || !articleReaderPaper.contains(focusNode)) {
      closeReaderAnnotBar();
      return;
    }
    const text = sel.toString();
    if (!text || !text.trim()) {
      closeReaderAnnotBar();
      return;
    }
    showReaderAnnotBarForSelection(sel);
    lookupReaderSelection(text, sel);
  }, 30);
}

function syncAiModelSelect() {
  const models = Array.isArray(state.aiSummaryModels) && state.aiSummaryModels.length
    ? state.aiSummaryModels
    : [state.aiSummaryModel || "gemma4:12b-agent"];
  const cur = state.aiSummaryModel || models[0];
  const finalList = models.includes(cur) ? models : [cur, ...models];
  const optsHtml = finalList
    .map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
    .join("");
  if (readerAiModelSelect) {
    readerAiModelSelect.innerHTML = optsHtml;
    readerAiModelSelect.value = cur;
  }
  if (bookAiModelSelect) {
    bookAiModelSelect.innerHTML = optsHtml;
    bookAiModelSelect.value = cur;
  }
  [readerLookupContent, bookLookupContent].forEach((pane) => {
    if (!pane) return;
    const sel = pane.querySelector(".rl-ai-model-select");
    if (sel) {
      sel.innerHTML = optsHtml;
      sel.value = cur;
    }
  });
}

async function fetchAiModels() {
  try {
    const resp = await fetch("/api/ai/models");
    if (!resp.ok) return;
    const data = await resp.json();
    state.aiAvailable = Boolean(data.available && Array.isArray(data.models) && data.models.length);
    if (Array.isArray(data.models) && data.models.length) {
      state.aiSummaryModels = data.models;
      if (!state.aiSummaryModel || !data.models.includes(state.aiSummaryModel)) {
        state.aiSummaryModel = data.default_model || data.models[0];
      }
    } else if (data.default_model && !state.aiSummaryModel) {
      state.aiSummaryModel = data.default_model;
    }
    syncAiModelSelect();
  } catch (_) {
    syncAiModelSelect();
  }
}

function renderReaderAiSummary(summaryObj, errMsg = "") {
  if (!readerAiBtn || !readerAiBody) return;
  const art = state.activeArticle;
  const isBusy = Boolean(art && state.aiSummaryLoadingIds.has(art.id));

  if (isBusy) {
    readerAiBtn.disabled = true;
    readerAiBtn.textContent = "⏳ 摘要中…";
    readerAiBtn.title = "正在使用本地 Ollama 生成双语要点…";
    if (!summaryObj) {
      readerAiBody.classList.add("hidden");
      readerAiBody.innerHTML = "";
    }
    return;
  }

  readerAiBtn.disabled = false;

  if (errMsg) {
    readerAiBtn.textContent = "✨ AI 摘要";
    readerAiBtn.title = "使用本地 Ollama 生成中英双语要点摘要";
    readerAiBody.innerHTML = `<div class="reader-ai-err">${escapeHtml(errMsg)}</div>`;
    readerAiBody.classList.remove("hidden");
    return;
  }

  const hasContent = Boolean(
    summaryObj &&
    (summaryObj.tldr_zh || summaryObj.tldr_en || (Array.isArray(summaryObj.points) && summaryObj.points.length))
  );
  if (!hasContent) {
    readerAiBtn.textContent = "✨ AI 摘要";
    readerAiBtn.title = "使用本地 Ollama 生成中英双语要点摘要";
    readerAiBody.classList.add("hidden");
    readerAiBody.innerHTML = "";
    return;
  }

  readerAiBtn.textContent = "↻ 重新摘要";
  readerAiBtn.title = "使用当前所选模型重新生成双语要点";

  const parts = [];
  if (summaryObj.tldr_zh || summaryObj.tldr_en) {
    parts.push(`
      <div class="reader-ai-tldr">
        ${summaryObj.tldr_zh ? `<div class="reader-ai-tldr-zh">${escapeHtml(summaryObj.tldr_zh)}</div>` : ""}
        ${summaryObj.tldr_en ? `<div class="reader-ai-tldr-en">${escapeHtml(summaryObj.tldr_en)}</div>` : ""}
      </div>
    `);
  }
  if (Array.isArray(summaryObj.points) && summaryObj.points.length) {
    const itemsHtml = summaryObj.points
      .map((pt) => `
        <li class="reader-ai-point">
          ${pt.zh ? `<div class="reader-ai-pt-zh">${escapeHtml(pt.zh)}</div>` : ""}
          ${pt.en ? `<div class="reader-ai-pt-en">${escapeHtml(pt.en)}</div>` : ""}
        </li>
      `)
      .join("");
    parts.push(`<ul class="reader-ai-points">${itemsHtml}</ul>`);
  }
  if (summaryObj.model) {
    parts.push(`<div class="reader-ai-foot">${escapeHtml(summaryObj.model)}</div>`);
  }

  readerAiBody.innerHTML = parts.join("");
  readerAiBody.classList.remove("hidden");
}

async function requestArticleAiSummary(force = false) {
  const art = state.activeArticle;
  if (!art || !art.id) return;
  if (state.aiSummaryLoadingIds.has(art.id)) return;

  const targetId = art.id;
  const artTitle = (art.title || targetId).slice(0, 28);
  const model = (readerAiModelSelect && readerAiModelSelect.value) || state.aiSummaryModel || "gemma4:12b-agent";
  state.aiSummaryLoadingIds.add(targetId);
  renderReaderAiSummary(art.ai_summary || null, "");

  try {
    const resp = await fetch("/api/articles/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episode_id: targetId,
        model,
        force: Boolean(force),
        title: art.title || "",
        program: art.program || "",
        group: art.group || "",
        date: art.date || "",
        article_url: art.article_url || art.story_url || "",
        story_url: art.story_url || art.article_url || "",
        summary: art.summary || "",
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

    state.aiSummaryLoadingIds.delete(targetId);
    const isViewingArt = Boolean(
      state.activeArticle &&
      state.activeArticle.id === targetId &&
      articleReaderStage &&
      !articleReaderStage.classList.contains("hidden")
    );
    if (isViewingArt) {
      state.activeArticle.ai_summary = data.ai_summary || null;
      renderReaderAiSummary(state.activeArticle.ai_summary, "");
    } else {
      showToast(`「${artTitle}」AI 摘要已完成，切回文章即可查看`);
    }
  } catch (err) {
    state.aiSummaryLoadingIds.delete(targetId);
    if (state.activeArticle && state.activeArticle.id === targetId) {
      renderReaderAiSummary(null, err && err.message ? err.message : "AI 摘要生成失败");
    } else {
      showToast(`「${artTitle}」AI 摘要失败：${err && err.message ? err.message : err}`, true);
    }
  }
}

function syncReaderTranslateButton() {
  if (!readerAiTranslateBtn) return;
  const art = state.activeArticle;
  const activeJob = art ? state.aiTranslateJobs.get(art.id) : null;
  const isBusy = Boolean(activeJob);
  const hasTrans = Boolean(art && art.ai_translation && art.ai_translation.body_html_zh);
  const isZh = Boolean(state.readerShowTranslated && hasTrans);

  if (isBusy) {
    const pct = Math.round(clamp((activeJob && activeJob.progress) || 0, 0, 1) * 100);
    readerAiTranslateBtn.disabled = true;
    if (readerAiTranslateGroup) readerAiTranslateGroup.classList.remove("is-translated");
    readerAiTranslateBtn.textContent = pct >= 5 ? `⏳ ${pct}%` : "⏳ 翻译中…";
    readerAiTranslateBtn.title = (activeJob && activeJob.message) || "正在使用本地 Ollama 翻译全文…";
    if (readerAiTranslateRegenBtn) {
      readerAiTranslateRegenBtn.classList.add("hidden");
      readerAiTranslateRegenBtn.disabled = true;
    }
    return;
  }

  readerAiTranslateBtn.disabled = false;
  if (isZh) {
    if (readerAiTranslateGroup) readerAiTranslateGroup.classList.add("is-translated");
    readerAiTranslateBtn.textContent = "查看原文";
    readerAiTranslateBtn.title = "当前显示中文 AI 译文，点击切换回英文原文";
    if (readerAiTranslateRegenBtn) {
      readerAiTranslateRegenBtn.classList.remove("hidden");
      readerAiTranslateRegenBtn.disabled = false;
    }
  } else if (hasTrans) {
    if (readerAiTranslateGroup) readerAiTranslateGroup.classList.remove("is-translated");
    readerAiTranslateBtn.textContent = "AI 译文";
    readerAiTranslateBtn.title = "切换到已缓存的中文 AI 译文";
    if (readerAiTranslateRegenBtn) {
      readerAiTranslateRegenBtn.classList.remove("hidden");
      readerAiTranslateRegenBtn.disabled = false;
    }
  } else {
    if (readerAiTranslateGroup) readerAiTranslateGroup.classList.remove("is-translated");
    readerAiTranslateBtn.textContent = "AI 翻译";
    readerAiTranslateBtn.title = "用本地 AI 将全文翻译为中文（保持原文排版），可随时切回原文";
    if (readerAiTranslateRegenBtn) {
      readerAiTranslateRegenBtn.classList.add("hidden");
      readerAiTranslateRegenBtn.disabled = false;
    }
  }
}

function renderReaderArticleBody(preserveScroll = false) {
  const art = state.activeArticle;
  if (!art) return;
  const hasTrans = Boolean(art.ai_translation && art.ai_translation.body_html_zh);
  const showZh = Boolean(state.readerShowTranslated && hasTrans);

  let scrollRatio = 0;
  if (preserveScroll && articleReaderScroll) {
    const maxScroll = Math.max(0, articleReaderScroll.scrollHeight - articleReaderScroll.clientHeight);
    if (maxScroll > 0) {
      scrollRatio = articleReaderScroll.scrollTop / maxScroll;
    }
  }

  const displayTitle = showZh ? (art.ai_translation.title_zh || art.title || "") : (art.title || "");
  if (readerToolbarTitle) {
    readerToolbarTitle.textContent = displayTitle;
    readerToolbarTitle.title = displayTitle;
  }
  if (readerHeadline) {
    readerHeadline.textContent = displayTitle;
  }
  if (articleReaderPaper) {
    articleReaderPaper.classList.toggle("is-zh-view", showZh);
  }
  if (readerBodyHtml) {
    readerBodyHtml.innerHTML = showZh ? art.ai_translation.body_html_zh : (art.body_html || "");
    if (!showZh) {
      renderArticleAnnotations();
    }
    if (readerSearchBar && !readerSearchBar.classList.contains("hidden") && readerSearchInput && readerSearchInput.value.trim()) {
      executeReaderSearch(readerSearchInput.value);
    }
  }

  if (preserveScroll && articleReaderScroll && scrollRatio > 0) {
    requestAnimationFrame(() => {
      const nextMax = Math.max(0, articleReaderScroll.scrollHeight - articleReaderScroll.clientHeight);
      if (nextMax > 0) {
        articleReaderScroll.scrollTop = Math.round(scrollRatio * nextMax);
      }
    });
  }

  syncReaderTranslateButton();
}

async function requestArticleAiTranslation(force = false) {
  const art = state.activeArticle;
  if (!art || !art.id) return;
  const targetId = art.id;
  const artTitle = (art.title || targetId).slice(0, 28);

  if (state.aiTranslateJobs.has(targetId)) return;

  // Fast toggle between Chinese AI translation and original English when not regenerating
  if (!force) {
    if (state.readerShowTranslated) {
      state.readerShowTranslated = false;
      renderReaderArticleBody(true);
      return;
    }
    if (art.ai_translation && art.ai_translation.body_html_zh) {
      state.readerShowTranslated = true;
      renderReaderArticleBody(true);
      return;
    }
  }

  const model = (readerAiModelSelect && readerAiModelSelect.value) || state.aiSummaryModel || "gemma4:12b-agent";
  state.aiTranslateJobs.set(targetId, { progress: 0.02, message: "正在使用本地 Ollama 翻译全文…" });
  syncReaderTranslateButton();

  try {
    const resp = await fetch("/api/articles/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episode_id: targetId,
        model,
        force: Boolean(force),
        title: art.title || "",
        program: art.program || "",
        group: art.group || "",
        date: art.date || "",
        article_url: art.article_url || art.story_url || "",
        story_url: art.story_url || art.article_url || "",
        summary: art.summary || "",
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

    if (data.cached && data.ai_translation) {
      state.aiTranslateJobs.delete(targetId);
      if (state.activeArticle && state.activeArticle.id === targetId) {
        state.activeArticle.ai_translation = data.ai_translation;
        state.readerShowTranslated = true;
        renderReaderArticleBody(true);
      }
      return;
    }

    const jobId = data.job_id;
    if (!jobId) throw new Error("未返回翻译任务 ID");

    const pollTrans = async () => {
      try {
        const jr = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
        if (!jr.ok) throw new Error(`HTTP ${jr.status}`);
        const job = await jr.json();

        const curEntry = state.aiTranslateJobs.get(targetId);
        if (curEntry) {
          curEntry.progress = Number(job.progress || 0);
          if (job.message) curEntry.message = job.message;
          if (state.activeArticle && state.activeArticle.id === targetId) {
            syncReaderTranslateButton();
          }
        }

        if (job.status === "done") {
          state.aiTranslateJobs.delete(targetId);
          const isViewingArt = Boolean(
            state.activeArticle &&
            state.activeArticle.id === targetId &&
            articleReaderStage &&
            !articleReaderStage.classList.contains("hidden")
          );
          if (isViewingArt && job.ai_translation) {
            state.activeArticle.ai_translation = job.ai_translation;
            state.readerShowTranslated = true;
            renderReaderArticleBody(true);
            showToast(`AI 全文翻译完成（${job.ai_translation.model || model}）`);
          } else {
            syncReaderTranslateButton();
            showToast(`「${artTitle}」AI 全文翻译已完成，切回文章即可查看`);
          }
          return;
        }

        if (job.status === "error") {
          state.aiTranslateJobs.delete(targetId);
          syncReaderTranslateButton();
          showToast(job.error || `「${artTitle}」AI 翻译失败`, true);
          return;
        }

        setTimeout(pollTrans, 450);
      } catch (err) {
        state.aiTranslateJobs.delete(targetId);
        syncReaderTranslateButton();
        showToast("查询翻译进度失败: " + (err.message || err), true);
      }
    };
    pollTrans();
  } catch (err) {
    state.aiTranslateJobs.delete(targetId);
    syncReaderTranslateButton();
    showToast(err && err.message ? err.message : "AI 翻译失败", true);
  }
}

function syncReaderSynthesizeButton() {
  if (!readerSynthesizeBtn || !state.activeArticle) return;
  const art = state.activeArticle;
  const isBusy = state.loadingEpisodeIds.has(art.id);
  const hasAudio = Boolean(art.cached || art.has_audio);
  readerSynthesizeBtn.disabled = isBusy;
  readerSynthesizeBtn.classList.toggle("is-ready", !isBusy && hasAudio);
  readerSynthesizeBtn.classList.toggle("is-busy", isBusy);
  const synthIcon = readerSynthesizeBtn.querySelector(".icon-tts-synth");
  const playIcon = readerSynthesizeBtn.querySelector(".icon-tts-play");
  if (synthIcon) synthIcon.classList.toggle("hidden", !isBusy && hasAudio);
  if (playIcon) playIcon.classList.toggle("hidden", isBusy || !hasAudio);
  const tip = isBusy
    ? "正在合成与对齐…"
    : (hasAudio ? "进入韵律播放（已合成）" : "语音合成并韵律播放");
  readerSynthesizeBtn.dataset.tip = tip;
  readerSynthesizeBtn.setAttribute("aria-label", tip);
}

function buildProsodySyncAnchor(ep, curT) {
  if (!ep || !Array.isArray(ep.lines) || !ep.lines.length) return null;
  const t = Math.max(0, Number.isFinite(curT) ? curT : 0);
  const lineIdx = clamp(findLineIndexAtTime(t), 0, ep.lines.length - 1);
  const line = ep.lines[lineIdx] || {};
  const prevLine = lineIdx > 0 ? ep.lines[lineIdx - 1] : null;
  const nextLine = lineIdx + 1 < ep.lines.length ? ep.lines[lineIdx + 1] : null;
  const dur = Number(ep.duration || 0);
  const timeRatio = dur > 0 ? clamp(t / dur, 0, 1) : (ep.lines.length > 1 ? lineIdx / (ep.lines.length - 1) : 0);
  return {
    epId: ep.id,
    time: t,
    lineIdx,
    lineText: String(line.text || "").trim(),
    prevText: prevLine ? String(prevLine.text || "").trim() : "",
    nextText: nextLine ? String(nextLine.text || "").trim() : "",
    timeRatio,
  };
}

function tokenizeTextWithOffsets(str) {
  const out = [];
  const s = String(str || "");
  const re = /[A-Za-z0-9'\u2019]+/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    const norm = m[0].toLowerCase().replace(/^['\u2019]+|['\u2019]+$/g, "").replace(/\u2019/g, "'");
    if (!norm) continue;
    out.push({ norm, start: m.index, end: m.index + m[0].length });
  }
  return out;
}

function clearReaderProsodyAnchorHighlight() {
  if (!articleReaderPaper) return;
  articleReaderPaper.querySelectorAll("mark.reader-prosody-anchor").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parent.normalize();
  });
}

function wrapElementCharRangeWithMark(el, charStart, charEnd) {
  if (!el || charEnd <= charStart) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  const segments = [];
  let offset = 0;
  let node;
  while ((node = walker.nextNode())) {
    const len = (node.nodeValue || "").length;
    const nStart = offset;
    const nEnd = offset + len;
    if (nEnd > charStart && nStart < charEnd) {
      segments.push({
        node,
        s: Math.max(0, charStart - nStart),
        e: Math.min(len, charEnd - nStart),
      });
    }
    offset = nEnd;
    if (offset >= charEnd) break;
  }
  if (!segments.length) return null;
  let firstMark = null;
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    try {
      const range = document.createRange();
      range.setStart(seg.node, seg.s);
      range.setEnd(seg.node, seg.e);
      const mark = document.createElement("mark");
      mark.className = "reader-prosody-anchor";
      range.surroundContents(mark);
      firstMark = mark;
    } catch (_) { }
  }
  return firstMark;
}

function scrollReaderToMarkOrElement(targetEl) {
  if (!articleReaderScroll || !targetEl) return;
  const scrollRect = articleReaderScroll.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  const relTop = targetRect.top - scrollRect.top + articleReaderScroll.scrollTop;
  const desiredTop = Math.max(0, relTop - Math.round(articleReaderScroll.clientHeight * 0.3));
  articleReaderScroll.scrollTop = desiredTop;
}

function alignReaderToProsodyAnchor(anchor) {
  if (!anchor || !articleReaderScroll || !articleReaderPaper) return;
  clearReaderProsodyAnchorHighlight();

  const blocks = [];
  if (readerHeadline && (readerHeadline.textContent || "").trim()) {
    blocks.push({ el: readerHeadline, text: readerHeadline.textContent || "" });
  }
  getTranslatableLeafBlocks(readerBodyHtml).forEach((el) => {
    blocks.push({ el, text: el.textContent || "" });
  });

  const lineTokens = tokenizeTextWithOffsets(anchor.lineText).map((t) => t.norm);
  const prevTokens = tokenizeTextWithOffsets(anchor.prevText).map((t) => t.norm).slice(-4);
  const nextTokens = tokenizeTextWithOffsets(anchor.nextText).map((t) => t.norm).slice(0, 4);

  if (blocks.length && lineTokens.length) {
    const docTokens = [];
    blocks.forEach((blk, blockIdx) => {
      const toks = tokenizeTextWithOffsets(blk.text);
      toks.forEach((tk) => {
        docTokens.push({ norm: tk.norm, blockIdx, start: tk.start, end: tk.end });
      });
    });

    const totalDocs = docTokens.length;
    const L = lineTokens.length;
    let bestScore = 0;
    let bestStartIdx = -1;
    let bestEndIdx = -1;
    let bestMatched = 0;

    for (let i = 0; i < totalDocs; i++) {
      // Quick seed check: allow starting on first or second token of the line
      if (docTokens[i].norm !== lineTokens[0] && (L < 2 || docTokens[i].norm !== lineTokens[1])) {
        continue;
      }
      let di = i;
      let li = docTokens[i].norm === lineTokens[0] ? 0 : 1;
      let matched = 0;
      let lastMatchedDi = i;
      while (li < L && di < totalDocs) {
        if (docTokens[di].norm === lineTokens[li]) {
          matched++;
          lastMatchedDi = di;
          di++;
          li++;
        } else if (li + 1 < L && docTokens[di].norm === lineTokens[li + 1]) {
          li++;
        } else if (di + 1 < totalDocs && docTokens[di + 1].norm === lineTokens[li]) {
          di++;
        } else {
          break;
        }
      }
      if (matched < Math.min(2, L)) continue;

      let ctxHits = 0;
      let ctxDenom = 0;
      if (prevTokens.length) {
        ctxDenom += prevTokens.length;
        for (let p = 0; p < prevTokens.length; p++) {
          const pIdx = i - 1 - p;
          if (pIdx >= 0 && docTokens[pIdx].norm === prevTokens[prevTokens.length - 1 - p]) {
            ctxHits++;
          }
        }
      }
      if (nextTokens.length) {
        ctxDenom += nextTokens.length;
        for (let n = 0; n < nextTokens.length; n++) {
          const nIdx = lastMatchedDi + 1 + n;
          if (nIdx < totalDocs && docTokens[nIdx].norm === nextTokens[n]) {
            ctxHits++;
          }
        }
      }

      const posRatio = totalDocs > 1 ? i / (totalDocs - 1) : 0;
      const proximity = 1 - Math.abs(posRatio - anchor.timeRatio);
      const coverage = matched / L;
      const ctxScore = ctxDenom > 0 ? ctxHits / ctxDenom : 0;
      const score = coverage + 0.22 * ctxScore + 0.14 * proximity;

      if (score > bestScore) {
        bestScore = score;
        bestStartIdx = i;
        bestEndIdx = lastMatchedDi;
        bestMatched = matched;
      }
    }

    if (bestStartIdx !== -1 && bestMatched / L >= 0.4) {
      const firstTok = docTokens[bestStartIdx];
      const targetBlock = blocks[firstTok.blockIdx];
      let charStart = firstTok.start;
      let charEnd = firstTok.end;
      for (let k = bestStartIdx; k <= bestEndIdx; k++) {
        if (docTokens[k].blockIdx === firstTok.blockIdx) {
          charEnd = docTokens[k].end;
        } else {
          break;
        }
      }
      const markEl = wrapElementCharRangeWithMark(targetBlock.el, charStart, charEnd);
      const scrollTarget = markEl || targetBlock.el;
      const doScroll = () => scrollReaderToMarkOrElement(scrollTarget);
      requestAnimationFrame(() => {
        doScroll();
        // Re-align once more after layout/image metrics settle
        setTimeout(doScroll, 180);
      });
      if (readerHeroImg && readerHeroWrap && !readerHeroWrap.classList.contains("hidden") && !readerHeroImg.complete) {
        readerHeroImg.addEventListener("load", doScroll, { once: true });
      }
      return;
    }
  }

  // Fallback: proportional scroll by playback progress ratio
  requestAnimationFrame(() => {
    const maxScroll = Math.max(0, articleReaderScroll.scrollHeight - articleReaderScroll.clientHeight);
    if (maxScroll > 0) {
      articleReaderScroll.scrollTop = Math.round(clamp(anchor.timeRatio || 0, 0, 1) * maxScroll);
    }
  });
}

function resumeCurrentEpisodeView(opts = {}) {
  if (!state.episode || !state.episode.id) return false;
  const ep = state.episode;
  const epId = ep.id;
  const isYt = Boolean(ep.media_type === "youtube" || ep.youtube_id);
  if (isYt) return false;
  if (!audioEl.src) return false;

  const savedT = getSavedEpisodeProgress(epId, ep.duration || 0);
  const targetT = savedT > 0 ? savedT : (Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0);

  state.lastView = "audio";
  const audioRec = { kind: "audio", id: epId };
  if (["npr", "podcast", "youtube", "local", "favorites", "history", "article"].includes(state.sidebarSource)) {
    recordCategoryContent(state.sidebarSource, audioRec);
  }
  const naturalSrc = inferAudioCategorySource(ep);
  if (naturalSrc !== "article") recordCategoryContent(naturalSrc, audioRec);
  hideArticleReader();
  hideBookReader();
  emptyState.classList.add("hidden");
  prosodyStage.classList.remove("hidden");
  episodeMetaBar.classList.remove("hidden");
  transportBar.classList.remove("disabled");

  if (audioEl.readyState >= 1 && Math.abs((audioEl.currentTime || 0) - targetT) > 0.2) {
    try { audioEl.currentTime = targetT; } catch (_) { }
  }

  state.activeLineIdx = findLineIndexAtTime(targetT);
  curTimeLabel.textContent = formatTime(targetT);

  if (state.displayMode === "dictation") {
    const savedOffset = getDictationAnchor(epId);
    const pm = state.currentLineModel;
    const reuseLiveDict = Boolean(pm && pm.isDictationMode && pm.epId === epId && pm.scrollEl);
    if (reuseLiveDict && Number.isFinite(pm.savedHiddenScrollTop)) {
      // Restore exact scrollTop wiped by display:none BEFORE first paint
      pm.scrollEl.scrollTop = pm.savedHiddenScrollTop;
      pm.pageScrollTarget = pm.savedHiddenScrollTop;
      pm.smoothScrollTop = pm.savedHiddenScrollTop;
    }
    renderDictationStage(targetT, !reuseLiveDict);
    if (state.currentLineModel && state.currentLineModel.isDictationMode) {
      if (reuseLiveDict && Number.isFinite(pm.savedHiddenScrollTop)) {
        state.currentLineModel.scrollEl.scrollTop = pm.savedHiddenScrollTop;
        state.currentLineModel.pageScrollTarget = pm.savedHiddenScrollTop;
        state.currentLineModel.smoothScrollTop = pm.savedHiddenScrollTop;
        state.currentLineModel.pendingPreserveOffset = null;
      } else if (Number.isFinite(savedOffset)) {
        state.currentLineModel.pendingPreserveOffset = savedOffset;
      }
    }
  } else {
    state.renderedLineKey = "";
    state.twoLine = null;
    renderStageLines(true);
  }
  syncWordHighlight(targetT, true, !(state.displayMode === "dictation" && state.currentLineModel && Number.isFinite(state.currentLineModel.savedHiddenScrollTop)));
  drawTimeline(targetT);
  updatePlayIcons();
  renderCatalogSidebar();
  saveSettings();

  if (state.displayMode !== "dictation") {
    requestAnimationFrame(() => {
      if (!state.episode || state.episode.id !== epId) return;
      renderStageLines(true);
      syncWordHighlight(targetT, true, true);
    });
  }

  if (opts && opts.autoPlay) {
    if (state.appMode === "speak") {
      startSpeakingPlay();
    } else {
      applyPracticeAudioConfig();
      mediaPlay().catch(() => { });
    }
  }
  return true;
}

let readerReqSeq = 0;
async function openArticleReader(item, opts = {}) {
  if (!item || !item.id || !articleReaderStage) return;
  const reqId = ++readerReqSeq;
  episodeLoadReqSeq++;

  // Capture current prosody playback line BEFORE pausing, when switching from Prosody Playback of the same article
  const comingFromProsody = Boolean(
    (opts && opts.fromProsody) ||
    (prosodyStage && !prosodyStage.classList.contains("hidden") && state.episode && state.episode.id === item.id)
  );
  let prosodyAnchor = null;

  // Pause any active audio/YouTube playback cleanly without losing its saved progress
  if (state.episode && state.episode.id) {
    const prevT = state.isReplayingPractice ? practice.replay.savedMediaTime : getMediaTime();
    if (comingFromProsody && state.episode.id === item.id) {
      prosodyAnchor = buildProsodySyncAnchor(state.episode, prevT);
    }
    saveEpisodeProgress(state.episode.id, prevT, true);
    const pm = state.currentLineModel;
    if (pm && pm.isDictationMode && pm.epId === state.episode.id && pm.scrollEl && pm.scrollEl.clientHeight > 0) {
      pm.savedHiddenScrollTop = pm.scrollEl.scrollTop;
    }
    if (stageCanvasWrap && stageCanvasWrap.clientWidth > 0 && stageCanvasWrap.clientHeight > 0) {
      lastStageWrapW = Math.round(stageCanvasWrap.clientWidth);
      lastStageWrapH = Math.round(stageCanvasWrap.clientHeight);
    }
    captureDictationAnchor(state.episode.id, prevT);
  }
  if (!isMediaPaused()) mediaPause();
  if (state.listenFullscreen) setListenFullscreen(false, true);

  state.activeArticle = { ...item };
  state.readerShowTranslated = false;
  state.lastView = "article";
  const artSnap = compactArticleSnapshot(item);
  state.lastArticle = artSnap;
  const artRec = { kind: "article", id: item.id, article: artSnap };
  recordCategoryContent("article", artRec);
  if (state.sidebarSource === "favorites" || state.sidebarSource === "history") {
    recordCategoryContent(state.sidebarSource, artRec);
  }
  if (!opts || !opts.skipHistory) {
    recordBrowseHistory({ ...item, source: "article", kind: "article", media_type: "article" });
  }
  closeReaderLookup();
  closeReaderSearch(true);
  closeReaderAnnotBar();
  closeReaderAnnotEditor();
  state.readerAnnotations = [];
  renderReaderNotesList();
  setReaderRightTab(state.readerRightTab || "dict");
  hideBookReader();
  applyReaderTheme(state.readerTheme);
  syncArticleVoiceSelect();

  emptyState.classList.add("hidden");
  prosodyStage.classList.add("hidden");
  episodeMetaBar.classList.add("hidden");
  if (transportBar) transportBar.classList.add("hidden");
  articleReaderStage.classList.remove("hidden");
  saveSettings();

  // Show immediate header & clean loading state
  const pubLabel = item.program || item.group || "RSS";
  if (readerToolbarTitle) {
    readerToolbarTitle.textContent = item.title || "";
    readerToolbarTitle.title = item.title || "";
  }
  if (readerKicker) readerKicker.textContent = [item.group, item.program].filter(Boolean).join(" · ");
  if (readerHeadline) readerHeadline.textContent = item.title || "";
  if (readerByline) readerByline.textContent = item.date || "";
  if (readerInfoSource) readerInfoSource.textContent = pubLabel;
  if (readerInfoDate) readerInfoDate.textContent = item.date || "";
  if (readerInfoTitle) readerInfoTitle.textContent = item.title || "";
  if (readerInfoMeta) readerInfoMeta.textContent = "";
  if (readerInfoSummaryWrap && readerInfoSummary) {
    const initSummary = (item.summary || "").trim();
    readerInfoSummary.textContent = initSummary;
    readerInfoSummaryWrap.classList.toggle("hidden", !initSummary);
  }
  syncAiModelSelect();
  renderReaderAiSummary(null, "");
  syncReaderTranslateButton();
  if (articleReaderPaper) articleReaderPaper.classList.remove("is-zh-view");
  if (readerHeroWrap) readerHeroWrap.classList.add("hidden");
  if (readerExcerptNotice) readerExcerptNotice.classList.add("hidden");
  if (readerBodyHtml) readerBodyHtml.innerHTML = `<div class="reader-loading">正在提取原文内容（不会自动合成语音）…</div>`;
  if (readerSourceLink) {
    const srcUrl = item.article_url || item.story_url || "";
    readerSourceLink.href = srcUrl || "#";
    readerSourceLink.classList.toggle("hidden", !srcUrl);
  }
  if (articleReaderScroll) articleReaderScroll.scrollTop = 0;
  syncReaderSynthesizeButton();
  renderCatalogSidebar();

  try {
    const resp = await fetch("/api/articles/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episode_id: item.id,
        title: item.title,
        program: item.program,
        group: item.group,
        date: item.date,
        article_url: item.article_url || item.story_url || "",
        story_url: item.story_url || item.article_url || "",
        summary: item.summary || "",
      }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (reqId !== readerReqSeq || !state.activeArticle || state.activeArticle.id !== item.id) return;

    const merged = {
      ...item,
      title: data.title || item.title,
      program: data.program || item.program,
      group: data.group || item.group,
      date: data.date || item.date,
      article_url: data.article_url || item.article_url || item.story_url || "",
      summary: data.summary || item.summary || "",
      body_html: data.body_html || "",
      ai_summary: data.ai_summary || null,
      ai_translation: data.ai_translation || null,
      has_audio: Boolean(data.has_audio || item.cached),
      cached: Boolean(data.has_audio || item.cached),
    };
    state.activeArticle = merged;
    state.readerShowTranslated = false;

    const st = data.style || {};
    articleReaderStage.style.setProperty("--pub-accent", st.accent || "#bb1919");
    if (articleReaderPaper) {
      articleReaderPaper.classList.toggle("font-serif", st.font !== "sans");
      articleReaderPaper.classList.toggle("font-sans", st.font === "sans");
    }
    if (readerToolbarTitle) {
      const finalTitle = data.title || item.title || "";
      readerToolbarTitle.textContent = finalTitle;
      readerToolbarTitle.title = finalTitle;
    }
    if (readerKicker) readerKicker.textContent = [merged.group, data.program].filter((v, i, a) => v && a.indexOf(v) === i).join(" · ");
    if (readerHeadline) readerHeadline.textContent = data.title || item.title || "";
    const byParts = [];
    if (data.author) byParts.push(`By ${data.author}`);
    if (data.date) byParts.push(data.date);
    if (readerByline) readerByline.textContent = byParts.join("  ·  ");

    const statsParts = [];
    if (data.word_count) statsParts.push(`${data.word_count} 词`);
    if (data.read_minutes) statsParts.push(`约 ${data.read_minutes} 分钟阅读`);
    if (data.is_excerpt_only) statsParts.push("仅 RSS 摘要");

    // Update left-margin article overview & summary pane
    if (readerInfoSource) readerInfoSource.textContent = data.program || st.label || merged.group || "RSS";
    if (readerInfoDate) readerInfoDate.textContent = data.date || item.date || "";
    if (readerInfoTitle) readerInfoTitle.textContent = data.title || item.title || "";
    if (readerInfoMeta) {
      const metaParts = [];
      if (data.author) metaParts.push(data.author);
      if (statsParts.length) metaParts.push(statsParts.join(" · "));
      readerInfoMeta.textContent = metaParts.join(" · ");
    }
    if (readerInfoSummaryWrap && readerInfoSummary) {
      const sumText = (data.summary || item.summary || (Array.isArray(data.paragraphs) && data.paragraphs[0]) || "").trim();
      readerInfoSummary.textContent = sumText;
      readerInfoSummaryWrap.classList.toggle("hidden", !sumText);
    }
    renderReaderAiSummary(data.ai_summary || null, "");

    if (data.hero_image && readerHeroWrap && readerHeroImg) {
      readerHeroImg.src = data.hero_image;
      readerHeroWrap.classList.remove("hidden");
    } else if (readerHeroWrap) {
      readerHeroWrap.classList.add("hidden");
    }

    if (readerBodyHtml) {
      renderReaderArticleBody(false);
      if (prosodyAnchor) {
        alignReaderToProsodyAnchor(prosodyAnchor);
      } else if (articleReaderScroll && articleScrollTopById.has(merged.id)) {
        const savedScroll = articleScrollTopById.get(merged.id) || 0;
        requestAnimationFrame(() => {
          if (state.activeArticle && state.activeArticle.id === merged.id && articleReaderScroll) {
            articleReaderScroll.scrollTop = savedScroll;
          }
        });
      }
    }
    loadArticleAnnotations(merged.id);
    const srcUrl = data.article_url || item.article_url || item.story_url || "";
    if (readerSourceLink) {
      readerSourceLink.href = srcUrl || "#";
      readerSourceLink.classList.toggle("hidden", !srcUrl);
    }
    if (readerExcerptNotice) {
      const showExcerpt = Boolean(data.is_excerpt_only);
      readerExcerptNotice.classList.toggle("hidden", !showExcerpt);
      if (readerExcerptLink) {
        readerExcerptLink.href = srcUrl || "#";
        readerExcerptLink.classList.toggle("hidden", !srcUrl);
      }
    }
    syncReaderSynthesizeButton();
  } catch (err) {
    if (reqId !== readerReqSeq || !state.activeArticle || state.activeArticle.id !== item.id) return;
    if (readerBodyHtml) {
      readerBodyHtml.innerHTML = `<div class="reader-loading">原文提取失败：${escapeHtml(err.message || "网络异常")}，可点击右上角「原网页 ↗」查看。</div>`;
    }
  }
}

function renderArticleFilterChips() {
  if (!articleFilterTabs) return;
  const feeds = Array.isArray(state.articleFeeds) ? state.articleFeeds : [];
  const validIds = new Set(["all", "cached"]);
  feeds.forEach((f) => {
    if (f.id) validIds.add(f.id);
    const g = (f.group || f.tag || f.title || "").trim();
    if (g) validIds.add(g);
  });
  if (!validIds.has(state.articleFilter)) {
    state.articleFilter = "all";
  }
  const isSourceSelected = state.articleFilter !== "all" && state.articleFilter !== "cached";
  articleFilterTabs.classList.add("rss-filter-bar");
  articleFilterTabs.innerHTML = "";

  [
    { id: "all", label: "全部" },
    { id: "cached", label: "已下载" },
  ].forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-chip${state.articleFilter === c.id ? " active" : ""}`;
    btn.dataset.afilter = c.id;
    btn.textContent = c.label;
    articleFilterTabs.appendChild(btn);
  });

  const sel = document.createElement("select");
  sel.id = "articleSourceSelect";
  sel.className = `rss-source-select${isSourceSelected ? " is-filtered" : ""}`;
  sel.setAttribute("aria-label", "按文章 RSS 源筛选");
  const optAll = document.createElement("option");
  optAll.value = "";
  optAll.textContent = feeds.length ? `全部源 (${feeds.length})` : "暂无订阅源";
  sel.appendChild(optAll);
  feeds.forEach((f) => {
    const opt = document.createElement("option");
    const val = f.id || (f.group || f.tag || f.title || "").trim();
    opt.value = val;
    const grp = (f.group || "").trim();
    const ttl = (f.title || f.url || val).trim();
    opt.textContent = grp && grp.toLowerCase() !== ttl.toLowerCase() ? `[${grp}] ${ttl}` : ttl;
    if (state.articleFilter === val || (grp && state.articleFilter === grp)) {
      opt.selected = true;
    }
    sel.appendChild(opt);
  });
  sel.addEventListener("change", () => {
    state.articleFilter = sel.value || "all";
    renderArticleFilterChips();
    saveSettings();
    renderCatalogSidebar();
  });
  articleFilterTabs.appendChild(sel);
}

async function subscribeArticleFeed(url, customTitle = "", customTag = "", customGroup = "") {
  url = (url || "").trim();
  if (!url) {
    showToast("请输入文章 RSS 链接", true);
    return false;
  }
  showToast("正在验证并拉取文章 RSS…");
  try {
    const resp = await fetch("/api/articles/feeds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, title: customTitle, tag: customTag, group: customGroup }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    showToast(`已订阅「${data.feed.title}」（拉取到 ${data.item_count} 篇）`);
    state.articleFilter = data.feed.id || data.feed.group || "all";
    await refreshArticleCatalog(false);
    if (state.sidebarSource !== "article") {
      setSidebarSource("article", true);
    }
    return true;
  } catch (err) {
    showToast(err.message || "订阅失败", true);
    return false;
  }
}

async function unsubscribeArticleFeed(feed) {
  if (!feed || !feed.id) return;
  if (!confirm(`确定取消订阅「${feed.title}」吗？（已合成到本地的文章音频会保留）`)) return;
  try {
    const resp = await fetch(`/api/articles/feeds/${encodeURIComponent(feed.id)}`, { method: "DELETE" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    showToast(`已取消订阅「${feed.title}」`);
    await refreshArticleCatalog(false);
  } catch (err) {
    showToast("取消订阅失败: " + err.message, true);
  }
}

function renderArticleModalLists() {
  syncArticleVoiceSelect();
  if (articlePresetList) {
    const subUrls = new Set(state.articleFeeds.map((f) => (f.url || "").trim()));
    articlePresetList.innerHTML = "";
    let lastGroup = "";
    (state.articlePresets || []).forEach((preset) => {
      const grp = preset.group || "其他";
      if (grp !== lastGroup) {
        lastGroup = grp;
        const gh = document.createElement("div");
        gh.className = "podcast-group-header";
        gh.textContent = grp;
        articlePresetList.appendChild(gh);
      }
      const isSub = subUrls.has(preset.url);
      const row = document.createElement("div");
      row.className = "podcast-row";
      row.innerHTML = `
        <div class="podcast-row-info">
          <span class="podcast-row-title">${escapeHtml(preset.title)}</span>
          <span class="podcast-row-sub">${escapeHtml(preset.desc || preset.url)}</span>
        </div>
        <button type="button" class="podcast-row-btn" ${isSub ? "disabled" : ""}>${isSub ? "✓ 已订阅" : "+ 订阅"}</button>
      `;
      const btn = row.querySelector("button");
      if (btn && !isSub) {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "订阅中…";
          const ok = await subscribeArticleFeed(preset.url, preset.title, preset.tag || "", preset.group || "");
          if (!ok) {
            btn.disabled = false;
            btn.textContent = "+ 订阅";
          }
        });
      }
      articlePresetList.appendChild(row);
    });
  }

  if (articleSubsSection && articleSubsList) {
    const feeds = state.articleFeeds || [];
    articleSubsSection.classList.toggle("hidden", feeds.length === 0);
    if (articleSubsCount) articleSubsCount.textContent = String(feeds.length);
    articleSubsList.innerHTML = "";
    feeds.forEach((f) => {
      const grp = f.group || f.tag || "";
      const row = document.createElement("div");
      row.className = "podcast-row";
      row.innerHTML = `
        <div class="podcast-row-info">
          <span class="podcast-row-title">${grp ? `<span class="podcast-group-pill">${escapeHtml(grp)}</span>` : ""}${escapeHtml(f.title || f.url)}</span>
          <span class="podcast-row-sub">${escapeHtml(f.url)}</span>
        </div>
        <button type="button" class="podcast-row-btn danger">取消订阅</button>
      `;
      row.querySelector("button").addEventListener("click", () => unsubscribeArticleFeed(f));
      articleSubsList.appendChild(row);
    });
  }
}

function openArticleModal() {
  closeAllOverlays();
  renderArticleModalLists();
  if (articleModal) articleModal.classList.remove("hidden");
  if (articleUrlInput) setTimeout(() => articleUrlInput.focus(), 40);
}

function renderPodcastFilterChips() {
  if (!podcastFilterTabs) return;
  const feeds = Array.isArray(state.podcastFeeds) ? state.podcastFeeds : [];
  const validIds = new Set(["all", "cached"]);
  feeds.forEach((f) => {
    if (f.id) validIds.add(f.id);
    const g = (f.group || f.tag || f.title || "").trim();
    if (g) validIds.add(g);
  });
  if (!validIds.has(state.podcastFilter)) {
    state.podcastFilter = "all";
  }
  const isSourceSelected = state.podcastFilter !== "all" && state.podcastFilter !== "cached";
  podcastFilterTabs.classList.add("rss-filter-bar");
  podcastFilterTabs.innerHTML = "";

  [
    { id: "all", label: "全部" },
    { id: "cached", label: "已下载" },
  ].forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-chip${state.podcastFilter === c.id ? " active" : ""}`;
    btn.dataset.pfilter = c.id;
    btn.textContent = c.label;
    podcastFilterTabs.appendChild(btn);
  });

  const sel = document.createElement("select");
  sel.id = "podcastSourceSelect";
  sel.className = `rss-source-select${isSourceSelected ? " is-filtered" : ""}`;
  sel.setAttribute("aria-label", "按播客 RSS 源筛选");
  const optAll = document.createElement("option");
  optAll.value = "";
  optAll.textContent = feeds.length ? `全部源 (${feeds.length})` : "暂无订阅源";
  sel.appendChild(optAll);
  feeds.forEach((f) => {
    const opt = document.createElement("option");
    const val = f.id || (f.group || f.tag || f.title || "").trim();
    opt.value = val;
    const grp = (f.group || "").trim();
    const ttl = (f.title || f.url || val).trim();
    opt.textContent = grp && grp.toLowerCase() !== ttl.toLowerCase() ? `[${grp}] ${ttl}` : ttl;
    if (state.podcastFilter === val || (grp && state.podcastFilter === grp)) {
      opt.selected = true;
    }
    sel.appendChild(opt);
  });
  sel.addEventListener("change", () => {
    state.podcastFilter = sel.value || "all";
    renderPodcastFilterChips();
    saveSettings();
    renderCatalogSidebar();
  });
  podcastFilterTabs.appendChild(sel);
}

async function subscribePodcastFeed(url, customTitle = "", customTag = "", customGroup = "") {
  url = (url || "").trim();
  if (!url) {
    showToast("请输入播客 RSS 链接", true);
    return false;
  }
  showToast("正在验证并拉取播客 RSS…");
  try {
    const resp = await fetch("/api/podcasts/feeds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, title: customTitle, tag: customTag, group: customGroup }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    showToast(`已订阅「${data.feed.title}」（拉取到 ${data.item_count} 期）`);
    state.podcastFilter = data.feed.id || data.feed.group || "all";
    await refreshPodcastCatalog(false);
    if (state.sidebarSource !== "podcast") {
      setSidebarSource("podcast", true);
    }
    return true;
  } catch (err) {
    showToast(err.message || "订阅失败", true);
    return false;
  }
}

async function unsubscribePodcastFeed(feed) {
  if (!feed || !feed.id) return;
  if (!confirm(`确定取消订阅「${feed.title}」吗？（已下载到本地的节目会保留）`)) return;
  try {
    const resp = await fetch(`/api/podcasts/feeds/${encodeURIComponent(feed.id)}`, { method: "DELETE" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    showToast(`已取消订阅「${feed.title}」`);
    await refreshPodcastCatalog(false);
  } catch (err) {
    showToast("取消订阅失败: " + err.message, true);
  }
}

function renderPodcastModalLists() {
  if (podcastPresetList) {
    const subUrls = new Set(state.podcastFeeds.map((f) => (f.url || "").trim()));
    podcastPresetList.innerHTML = "";
    let lastGroup = "";
    (state.podcastPresets || []).forEach((preset) => {
      const grp = preset.group || "其他";
      if (grp !== lastGroup) {
        lastGroup = grp;
        const gh = document.createElement("div");
        gh.className = "podcast-group-header";
        gh.textContent = grp;
        podcastPresetList.appendChild(gh);
      }
      const isSub = subUrls.has(preset.url);
      const row = document.createElement("div");
      row.className = "podcast-row";
      row.innerHTML = `
        <div class="podcast-row-info">
          <span class="podcast-row-title">${escapeHtml(preset.title)}</span>
          <span class="podcast-row-sub">${escapeHtml(preset.desc || preset.url)}</span>
        </div>
        <button type="button" class="podcast-row-btn" ${isSub ? "disabled" : ""}>${isSub ? "✓ 已订阅" : "+ 订阅"}</button>
      `;
      const btn = row.querySelector("button");
      if (btn && !isSub) {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "订阅中…";
          const ok = await subscribePodcastFeed(preset.url, preset.title, preset.tag || "", preset.group || "");
          if (!ok) {
            btn.disabled = false;
            btn.textContent = "+ 订阅";
          }
        });
      }
      podcastPresetList.appendChild(row);
    });
  }

  if (podcastSubsSection && podcastSubsList) {
    const feeds = state.podcastFeeds || [];
    podcastSubsSection.classList.toggle("hidden", feeds.length === 0);
    if (podcastSubsCount) podcastSubsCount.textContent = String(feeds.length);
    podcastSubsList.innerHTML = "";
    feeds.forEach((f) => {
      const grp = f.group || f.tag || "";
      const row = document.createElement("div");
      row.className = "podcast-row";
      row.innerHTML = `
        <div class="podcast-row-info">
          <span class="podcast-row-title">${grp ? `<span class="podcast-group-pill">${escapeHtml(grp)}</span>` : ""}${escapeHtml(f.title || f.url)}</span>
          <span class="podcast-row-sub">${escapeHtml(f.url)}</span>
        </div>
        <button type="button" class="podcast-row-btn danger">取消订阅</button>
      `;
      row.querySelector("button").addEventListener("click", () => unsubscribePodcastFeed(f));
      podcastSubsList.appendChild(row);
    });
  }
}

function openPodcastModal() {
  closeAllOverlays();
  renderPodcastModalLists();
  if (podcastModal) podcastModal.classList.remove("hidden");
  if (podcastUrlInput) setTimeout(() => podcastUrlInput.focus(), 40);
}

function openYouTubeModal() {
  closeAllOverlays();
  syncDemucsUi();
  if (youtubeModal) youtubeModal.classList.remove("hidden");
  if (youtubeUrlInput) setTimeout(() => youtubeUrlInput.focus(), 40);
}

function openUploadModal() {
  closeAllOverlays();
  syncDemucsUi();
  if (uploadModal) uploadModal.classList.remove("hidden");
}

function renderCatalogSidebar() {
  const query = (catalogSearch.value || "").trim().toLowerCase();
  const isPodTab = state.sidebarSource === "podcast";
  const isArtTab = state.sidebarSource === "article";
  const isYtTab = state.sidebarSource === "youtube";
  const isLocalTab = state.sidebarSource === "local";
  const isFavTab = state.sidebarSource === "favorites";
  const isHistoryTab = state.sidebarSource === "history";
  const isBookTab = state.sidebarSource === "book";

  if (isBookTab) {
    renderBookSelector();
    if (!state.books.length) {
      catalogCountBadge.textContent = "0";
      if (state.booksFetching) {
        catalogList.innerHTML = `<div class="catalog-loading">正在加载书架…</div>`;
        return;
      }
      const box = document.createElement("div");
      box.className = "podcast-empty-box";
      box.innerHTML = `
        <p>还没有添加书籍。支持 <strong>PDF、DjVu、EPUB、FB2、MOBI、AZW/AZW3</strong> 格式，可上传文件或直接关联本机路径（不占额外硬盘空间）。</p>
        <button type="button" class="primary-btn" id="inlineOpenBookBtn" style="height:34px;font-size:12.5px;">+ 添加书籍</button>
      `;
      box.querySelector("#inlineOpenBookBtn").addEventListener("click", openBookModal);
      catalogList.innerHTML = "";
      catalogList.appendChild(box);
      return;
    }

    const bk = state.activeBook && state.activeBook.id === state.selectedBookId ? state.activeBook : null;
    if (!bk) {
      catalogCountBadge.textContent = "0";
      catalogList.innerHTML = `<div class="catalog-loading">正在读取书籍目录…</div>`;
      return;
    }

    const isEpub = isChapterBook(bk);
    const allToc = Array.isArray(bk.toc) ? bk.toc : [];
    const filteredToc = query
      ? allToc.filter((t) => String(t.title || "").toLowerCase().includes(query))
      : allToc;

    catalogCountBadge.textContent = String(filteredToc.length);
    if (!filteredToc.length) {
      catalogList.innerHTML = `<div class="catalog-loading">${query ? "目录中没有匹配项" : "该书未包含目录"}</div>`;
      return;
    }

    catalogList.innerHTML = "";
    const frag = document.createDocumentFragment();
    filteredToc.forEach((entry) => {
      const lvl = clamp(Number(entry.level || 1), 1, 4);
      const row = document.createElement("button");
      row.type = "button";
      row.className = `book-toc-item lvl-${lvl}`;
      if (isEpub) {
        row.dataset.chIdx = String(entry.chapter_idx ?? 0);
        row.dataset.anchor = entry.anchor || "";
      } else {
        row.dataset.page = String(entry.page || 1);
      }
      const rightMeta = isEpub ? "" : `<span class="book-toc-page">p.${entry.page || 1}</span>`;
      row.innerHTML = `<span class="book-toc-title">${escapeHtml(entry.title || "")}</span>${rightMeta}`;
      row.addEventListener("click", () => {
        if (!state.sidebarPinned) clearTimeout(sidebarHideTimer);
        if (isEpub) {
          openBookEpubChapter(entry.chapter_idx ?? 0, entry.anchor || "");
        } else {
          scrollToBookPage(entry.page || 1, false);
        }
      });
      frag.appendChild(row);
    });
    catalogList.appendChild(frag);
    highlightActiveBookToc();
    return;
  }

  if (isFavTab) {
    const fFilter = state.favoritesFilter || "all";
    const filtered = (state.favorites || []).filter((it) => {
      const isArt = it.kind === "article" || it.source === "article" || String(it.id || "").startsWith("art-");
      if (fFilter === "article" && !isArt) return false;
      if (fFilter === "audio" && isArt) return false;
      if (query) {
        const hay = `${it.title || ""} ${it.program || ""} ${it.program_tag || ""} ${it.group || ""} ${it.date || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    catalogCountBadge.textContent = String(filtered.length);

    if (!filtered.length) {
      if (state.favoritesFetching) {
        catalogList.innerHTML = `<div class="catalog-loading">正在加载收藏列表…</div>`;
        return;
      }
      if (!query && fFilter === "all") {
        catalogList.innerHTML = `<div class="catalog-loading">还没有收藏任何音频或文章。<br/>点击原列表条目右上角的 ☆ 即可离线保存到本地。</div>`;
        return;
      }
      catalogList.innerHTML = `<div class="catalog-loading">${fFilter === "article" ? "暂无收藏的文章" : (fFilter === "audio" ? "暂无收藏的音频" : "没有匹配的收藏内容")}</div>`;
      return;
    }

    renderSidebarEpisodeCards(filtered, "favorites");
    return;
  }

  if (isHistoryTab) {
    const hFilter = state.historyFilter || "all";
    const cutoff = Date.now() / 1000 - 7 * 86400;
    const filtered = (state.history || [])
      .filter((it) => {
        if (!it || !it.id || String(it.id).startsWith("book-")) return false;
        if (it.viewed_at && Number(it.viewed_at) < cutoff) return false;
        const isArt = it.kind === "article" || it.source === "article" || String(it.id || "").startsWith("art-");
        if (hFilter === "article" && !isArt) return false;
        if (hFilter === "audio" && isArt) return false;
        if (query) {
          const hay = `${it.title || ""} ${it.program || ""} ${it.program_tag || ""} ${it.group || ""} ${it.date || ""}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.viewed_at || b.saved_at || 0) - Number(a.viewed_at || a.saved_at || 0));

    catalogCountBadge.textContent = String(filtered.length);

    if (!filtered.length) {
      if (state.historyFetching) {
        catalogList.innerHTML = `<div class="catalog-loading">正在加载最近一周历史…</div>`;
        return;
      }
      if (!query && hFilter === "all") {
        catalogList.innerHTML = `<div class="catalog-loading">最近 7 天还没有浏览过音频或文章。</div>`;
        return;
      }
      catalogList.innerHTML = `<div class="catalog-loading">${hFilter === "article" ? "最近 7 天暂无浏览的文章" : (hFilter === "audio" ? "最近 7 天暂无浏览的音频" : "没有匹配的历史记录")}</div>`;
      return;
    }

    renderSidebarEpisodeCards(filtered, "history");
    return;
  }

  if (isYtTab || isLocalTab) {
    const base = (state.localEpisodes || []).filter((it) => {
      const isYt = it.media_type === "youtube" || String(it.id || "").startsWith("yt-");
      if (isYtTab) return isYt;
      return Boolean(it.is_local_upload || String(it.id || "").startsWith("local-") || it.program === "Local Upload");
    });
    const filtered = base.filter((it) => {
      if (!query) return true;
      const hay = `${it.title || ""} ${it.program || ""} ${it.date || ""}`.toLowerCase();
      return hay.includes(query);
    });

    catalogCountBadge.textContent = String(filtered.length);

    if (!filtered.length) {
      if (state.localFetching) {
        catalogList.innerHTML = `<div class="catalog-loading">正在刷新列表…</div>`;
        return;
      }
      if (!query) {
        const box = document.createElement("div");
        box.className = "podcast-empty-box";
        if (isYtTab) {
          box.innerHTML = `
            <p>还没有导入 YouTube 视频。点击右上角 <strong>+</strong> 或下方按钮粘贴任意带英文字幕的 YouTube 链接即可内嵌播放并同步韵律字幕。</p>
            <button type="button" class="primary-btn" id="inlineOpenYtBtn" style="height:34px;font-size:12.5px;">+ 导入 YouTube 视频</button>
          `;
          box.querySelector("#inlineOpenYtBtn").addEventListener("click", openYouTubeModal);
        } else {
          box.innerHTML = `
            <p>还没有上传本地音频。点击右上角 <strong>+</strong> 或下方按钮选择 MP3 / WAV / M4A 音频（不填文本将自动调用本地 Whisper 提取英文字幕）。</p>
            <button type="button" class="primary-btn" id="inlineOpenLocalBtn" style="height:34px;font-size:12.5px;">+ 上传本地音频</button>
          `;
          box.querySelector("#inlineOpenLocalBtn").addEventListener("click", openUploadModal);
        }
        catalogList.innerHTML = "";
        catalogList.appendChild(box);
        return;
      }
      catalogList.innerHTML = `<div class="catalog-loading">${isYtTab ? "没有匹配的 YouTube 视频" : "没有匹配的本地音频"}</div>`;
      return;
    }

    renderSidebarEpisodeCards(filtered, isYtTab ? "youtube" : "local");
    return;
  }

  if (isArtTab) {
    const aFilter = state.articleFilter;
    const filtered = state.articleItems.filter((it) => {
      if (aFilter === "cached" && !it.cached) return false;
      if (aFilter !== "all" && aFilter !== "cached") {
        const itemGroup = (it.group || it.program_tag || it.program || "").trim();
        if (itemGroup !== aFilter && it.feed_id !== aFilter) return false;
      }
      if (query) {
        const hay = `${it.title || ""} ${it.program || ""} ${it.group || ""} ${it.date || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    catalogCountBadge.textContent = String(filtered.length);

    if (!filtered.length) {
      if (state.articleFetching && aFilter !== "cached") {
        catalogList.innerHTML = `<div class="catalog-loading">正在拉取订阅的文章 RSS…</div>`;
        return;
      }
      if (!state.articleFeeds.length && aFilter !== "cached") {
        const box = document.createElement("div");
        box.className = "podcast-empty-box";
        box.innerHTML = `
          <p>还没有订阅纯文本文章 RSS。粘贴任意英文新闻/博客/Substack RSS，或一键订阅下方推荐源（点击文章自动神经语音合成朗读并做韵律对齐）：</p>
          <button type="button" class="primary-btn" id="inlineOpenArtModalBtn" style="height:34px;font-size:12.5px;">+ 订阅自定义文章 RSS</button>
          <div class="podcast-quick-list"></div>
        `;
        box.querySelector("#inlineOpenArtModalBtn").addEventListener("click", openArticleModal);
        const qList = box.querySelector(".podcast-quick-list");
        let lastGrp = "";
        (state.articlePresets || []).forEach((preset) => {
          const grp = preset.group || "其他";
          if (grp !== lastGrp) {
            lastGrp = grp;
            const gh = document.createElement("div");
            gh.className = "podcast-group-header";
            gh.textContent = grp;
            qList.appendChild(gh);
          }
          const qBtn = document.createElement("button");
          qBtn.type = "button";
          qBtn.className = "podcast-quick-btn";
          qBtn.innerHTML = `
            <div><strong>${escapeHtml(preset.title)}</strong><small>${escapeHtml(preset.desc || "")}</small></div>
            <span class="podcast-quick-add">+ 订阅</span>
          `;
          qBtn.addEventListener("click", async () => {
            qBtn.disabled = true;
            qBtn.querySelector(".podcast-quick-add").textContent = "拉取中…";
            await subscribeArticleFeed(preset.url, preset.title, preset.tag || "", preset.group || "");
          });
          qList.appendChild(qBtn);
        });
        catalogList.innerHTML = "";
        catalogList.appendChild(box);
        return;
      }
      catalogList.innerHTML = `<div class="catalog-loading">${aFilter === "cached" ? "暂无已合成的文章" : "没有匹配的 RSS 文章"}</div>`;
      return;
    }

    renderSidebarEpisodeCards(filtered, "article");
    return;
  }

  if (isPodTab) {
    const pFilter = state.podcastFilter;
    const filtered = state.podcastItems.filter((it) => {
      if (pFilter === "cached" && !it.cached) return false;
      if (pFilter !== "all" && pFilter !== "cached") {
        const itemGroup = (it.group || it.program_tag || it.program || "").trim();
        if (itemGroup !== pFilter && it.feed_id !== pFilter) return false;
      }
      if (query) {
        const hay = `${it.title || ""} ${it.program || ""} ${it.group || ""} ${it.date || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    catalogCountBadge.textContent = String(filtered.length);

    if (!filtered.length) {
      if (state.podcastFetching && pFilter !== "cached") {
        catalogList.innerHTML = `<div class="catalog-loading">正在拉取订阅的播客 RSS…</div>`;
        return;
      }
      if (!state.podcastFeeds.length && pFilter !== "cached") {
        const box = document.createElement("div");
        box.className = "podcast-empty-box";
        box.innerHTML = `
          <p>还没有订阅播客 RSS。粘贴任意播客 RSS 链接，或按机构一键订阅下方推荐节目（无官方文稿时自动本地 Whisper 识别英文字幕）：</p>
          <button type="button" class="primary-btn" id="inlineOpenPodModalBtn" style="height:34px;font-size:12.5px;">+ 订阅自定义播客 RSS</button>
          <div class="podcast-quick-list"></div>
        `;
        box.querySelector("#inlineOpenPodModalBtn").addEventListener("click", openPodcastModal);
        const qList = box.querySelector(".podcast-quick-list");
        let lastGrp = "";
        (state.podcastPresets || []).forEach((preset) => {
          const grp = preset.group || "其他";
          if (grp !== lastGrp) {
            lastGrp = grp;
            const gh = document.createElement("div");
            gh.className = "podcast-group-header";
            gh.textContent = grp;
            qList.appendChild(gh);
          }
          const qBtn = document.createElement("button");
          qBtn.type = "button";
          qBtn.className = "podcast-quick-btn";
          qBtn.innerHTML = `
            <div><strong>${escapeHtml(preset.title)}</strong><small>${escapeHtml(preset.desc || "")}</small></div>
            <span class="podcast-quick-add">+ 订阅</span>
          `;
          qBtn.addEventListener("click", async () => {
            qBtn.disabled = true;
            qBtn.querySelector(".podcast-quick-add").textContent = "拉取中…";
            await subscribePodcastFeed(preset.url, preset.title, preset.tag || "", preset.group || "");
          });
          qList.appendChild(qBtn);
        });
        catalogList.innerHTML = "";
        catalogList.appendChild(box);
        return;
      }
      catalogList.innerHTML = `<div class="catalog-loading">${pFilter === "cached" ? "暂无已下载的播客节目" : "没有匹配的播客节目"}</div>`;
      return;
    }

    renderSidebarEpisodeCards(filtered, "podcast");
    return;
  }

  const filter = state.catalogFilter;

  const filtered = state.catalog.filter((it) => {
    const isCatalogEntry = it.program_slug !== "cached";
    const isLatest = it.is_latest !== false && isCatalogEntry;
    if (filter === "latest" && !isLatest) return false;
    if (filter === "cached" && !it.cached) return false;
    if (filter !== "latest" && filter !== "cached" && (!isCatalogEntry || it.program_tag !== filter)) {
      return false;
    }
    if (query) {
      const hay = `${it.title || ""} ${it.program || ""} ${it.date || ""}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  catalogCountBadge.textContent = String(filtered.length);

  if (!filtered.length) {
    if (state.catalogFetching && filter !== "cached") {
      catalogList.innerHTML = `<div class="catalog-loading">正在从 NPR 拉取最新一期有稿音频…</div>`;
    } else if (filter === "cached") {
      catalogList.innerHTML = `<div class="catalog-loading">暂无已下载的节目</div>`;
    } else {
      catalogList.innerHTML = `<div class="catalog-loading">没有匹配的 NPR 有稿音频</div>`;
    }
    return;
  }

  renderSidebarEpisodeCards(filtered, "npr");
}

function renderSidebarEpisodeCards(filtered, modeKind) {
  const isPodcastMode = modeKind === "podcast";
  const isArticleMode = modeKind === "article";
  const isFavMode = modeKind === "favorites";
  const isHistoryMode = modeKind === "history";
  catalogList.innerHTML = "";
  const frag = document.createDocumentFragment();

  const starOutlineSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  const starFilledSvg = `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  const savingSpinnerSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;

  filtered.forEach((it) => {
    const isItemArticle = isArticleMode || it.kind === "article" || it.source === "article" || it.media_type === "article" || String(it.id || "").startsWith("art-");
    const isPlaying = (state.episode && state.episode.id === it.id && (!articleReaderStage || articleReaderStage.classList.contains("hidden"))) ||
      (state.activeArticle && state.activeArticle.id === it.id && articleReaderStage && !articleReaderStage.classList.contains("hidden"));
    const isLoading = state.loadingEpisodeIds.has(it.id);
    const isFav = state.favoriteIds.has(it.id);
    const isSavingFav = state.favoritesSavingIds.has(it.id);

    const card = document.createElement("div");
    card.className = `catalog-item${isPlaying ? " is-active" : ""}${isLoading || isSavingFav ? " is-loading" : ""}`;
    card.dataset.epId = it.id;

    let badgeHtml = "";
    if (isSavingFav) {
      badgeHtml = `<span class="cat-badge loading">收藏中…</span>`;
    } else if (isLoading) {
      badgeHtml = `<span class="cat-badge loading">合成中…</span>`;
    } else if (isPlaying) {
      badgeHtml = `<span class="cat-badge playing">${isItemArticle && state.activeArticle && state.activeArticle.id === it.id ? "阅读中" : "当前"}</span>`;
    } else if (isFavMode) {
      if (isItemArticle) {
        badgeHtml = it.cached
          ? `<span class="cat-badge cached">✓ 已离线·含语音</span>`
          : `<span class="cat-badge cached">✓ 已离线</span>`;
      } else {
        badgeHtml = `<span class="cat-badge cached">✓ 已离线</span>`;
      }
    } else if (it.cached) {
      badgeHtml = `<span class="cat-badge cached">${isArticleMode ? "✓ 已合成" : "✓ 已下载"}</span>`;
    } else if (isPodcastMode) {
      badgeHtml = it.has_transcript
        ? `<span class="cat-tr-tag is-official" title="该播客提供官方文稿">官方稿</span>`
        : `<span class="cat-tr-tag" title="点击后将下载音频并用本地 Whisper 识别英文字幕">AI字幕</span>`;
    }

    let actionsHtml = "";
    if (isFavMode) {
      actionsHtml = `<div class="cat-actions"><button class="cat-del" title="从本地删除该收藏" aria-label="从本地删除">✕</button></div>`;
    } else {
      const favTitle = isSavingFav
        ? "正在保存到本地…"
        : (isFav ? "已收藏（点击取消收藏）" : "收藏并保存到本地（支持离线浏览）");
      const favIcon = isSavingFav ? savingSpinnerSvg : (isFav ? starFilledSvg : starOutlineSvg);
      const favBtnHtml = `<button class="cat-fav${isFav ? " is-favorited" : ""}${isSavingFav ? " is-saving" : ""}" title="${favTitle}" aria-label="${favTitle}" aria-pressed="${isFav ? "true" : "false"}">${favIcon}</button>`;
      const delBtnHtml = it.cached && !isLoading
        ? `<button class="cat-del" title="删除本地已下载文件" aria-label="删除">✕</button>`
        : "";
      actionsHtml = `<div class="cat-actions">${delBtnHtml}${favBtnHtml}</div>`;
    }

    const durText = it.duration ? formatTime(it.duration) : "";
    const isYtItem = it.media_type === "youtube" || it.program_tag === "YouTube";
    const kindPill = (isFavMode || isHistoryMode)
      ? `<span class="cat-kind-tag ${isItemArticle ? "is-article" : "is-audio"}">${isItemArticle ? "文章" : "音频"}</span>`
      : "";
    const dateStr = isHistoryMode && it.viewed_at
      ? formatHistoryViewedTime(it.viewed_at)
      : (it.date ? it.date.slice(5) : "");
    const metaLeft = [
      kindPill,
      `<span class="cat-prog${isYtItem ? " is-yt" : ""}">${escapeHtml(it.program_tag || it.program || (isItemArticle ? "文章" : (isPodcastMode ? "Podcast" : "NPR")))}</span>`,
      dateStr ? `<span>${escapeHtml(dateStr)}</span>` : "",
      durText ? `<span>${durText}</span>` : "",
    ].filter(Boolean).join("");

    card.innerHTML = `
      ${actionsHtml}
      <div class="cat-title">${escapeHtml(it.title)}</div>
      <div class="cat-meta">
        <div class="cat-meta-left">${metaLeft}</div>
        <div class="cat-meta-right">${badgeHtml}</div>
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.closest(".cat-del, .cat-fav")) return;
      handleSelectCatalogItem(it);
    });

    const favBtn = card.querySelector(".cat-fav");
    if (favBtn) {
      favBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavoriteItem(it, modeKind);
      });
    }

    const delBtn = card.querySelector(".cat-del");
    if (delBtn) {
      if (isFavMode) {
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteFavoriteItemFromLocal(it);
        });
      } else {
        delBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!confirm(`确定删除本地已下载的「${it.title}」吗？`)) return;
          try {
            const resp = await fetch(`/api/episodes/${encodeURIComponent(it.id)}`, { method: "DELETE" });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

            // Clean up saved green word marks & playback progress for this episode
            try { localStorage.removeItem(marksStorageKey(it.id)); } catch (_) { }
            deleteEpisodeProgress(it.id);

            // If deleting the currently open episode, cleanly stop playback & reset stage
            if (state.episode && state.episode.id === it.id) {
              resetPracticeSession(true);
              preloadWordClipAudio(null);
              audioEl.pause();
              audioEl.removeAttribute("src");
              audioEl.load();
              stopYouTubePlayer();
              state.episode = null;
              state.markedWords = new Set();
              state.renderedLineKey = "";
              state.twoLine = null;
              if (state.lastEpisodeId === it.id) state.lastEpisodeId = "";
              if (youtubeStageWrap) youtubeStageWrap.classList.add("hidden");
              prosodyStage.classList.add("hidden");
              episodeMetaBar.classList.add("hidden");
              emptyState.classList.remove("hidden");
              transportBar.classList.add("disabled");
              syncSpeedOptionsForMedia(false);
              updatePlayIcons();
              saveSettings();
            }

            // Sync deletion across NPR, Podcast, Article, Local & Favorites lists
            it.cached = false;
            const nprMatch = state.catalog.find((x) => x.id === it.id);
            if (nprMatch) {
              nprMatch.cached = false;
              if (nprMatch.program_slug === "cached" || nprMatch.is_latest === false) {
                state.catalog = state.catalog.filter((x) => x.id !== it.id);
              }
            }
            const podMatch = state.podcastItems.find((x) => x.id === it.id);
            if (podMatch) {
              podMatch.cached = false;
              if (podMatch.program_slug === "cached") {
                state.podcastItems = state.podcastItems.filter((x) => x.id !== it.id);
              }
            }
            const artMatch = state.articleItems.find((x) => x.id === it.id);
            if (artMatch) {
              artMatch.cached = false;
              if (artMatch.program_slug === "cached") {
                state.articleItems = state.articleItems.filter((x) => x.id !== it.id);
              }
            }
            if (!isItemArticle) {
              state.favoriteIds.delete(it.id);
              state.favorites = state.favorites.filter((x) => x.id !== it.id);
            }
            state.localEpisodes = (state.localEpisodes || []).filter((x) => x.id !== it.id);
            renderCatalogSidebar();
            showToast(`已删除「${it.title}」`);
          } catch (err) {
            showToast("删除失败: " + err.message, true);
          }
        });
      }
    }

    frag.appendChild(card);
  });

  catalogList.appendChild(frag);
}

async function handleSelectCatalogItem(item) {
  if (!item) return;

  // Keep floating sidebar visible while switching items; it hides on mouseleave
  if (!state.sidebarPinned) {
    clearTimeout(sidebarHideTimer);
  }

  // Pure-text RSS articles: ALWAYS open clean editorial Reader View first!
  // TTS synthesis is strictly opt-in via the button in the Reader toolbar.
  const isArticleItem = item.kind === "article" || item.source === "article" || item.media_type === "article" || String(item.id || "").startsWith("art-");
  recordBrowseHistory(item);
  if (isArticleItem && (state.sidebarSource === "article" || state.sidebarSource === "favorites" || state.sidebarSource === "history")) {
    await openArticleReader(item, { skipHistory: true });
    return;
  }

  // Already downloaded & analyzed locally: load immediately without re-downloading!
  if (item.cached) {
    await loadEpisode(item.id, { skipHistory: true });
    return;
  }

  // If this exact episode is already being imported in background, just show status
  if (state.loadingEpisodeIds.has(item.id)) {
    syncImportJobsBanner();
    showToast("该条目正在后台下载与解析中…");
    return;
  }

  if (isArticleItem) {
    await openArticleReader(item, { skipHistory: true });
    return;
  }

  if (item.source === "podcast" || String(item.id || "").startsWith("pod-")) {
    await startImportPodcast(item, { autoPlay: true });
    return;
  }

  await startImportUrl(item.transcript_url, item.id, { autoPlay: true, title: item.title || "" });
}

async function startImportArticle(item, opts = {}) {
  if (!item || !item.id) return;
  if (state.loadingEpisodeIds.has(item.id)) return;
  const originSource = state.sidebarSource;
  const title = item.title || item.id;
  state.loadingEpisodeIds.add(item.id);
  syncReaderSynthesizeButton();
  renderCatalogSidebar();
  if (state.activeImportJobs.size === 0) {
    showJobProgress("正在提取文章正文并调用神经语音合成...", 0.02);
  }

  try {
    const resp = await fetch("/api/import/article", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episode_id: item.id,
        title: item.title,
        program: item.program,
        program_tag: item.program_tag,
        feed_id: item.feed_id,
        group: item.group,
        date: item.date,
        article_url: item.article_url || item.story_url || "",
        story_url: item.story_url || item.article_url || "",
        summary: item.summary || "",
        voice: state.articleTtsVoice || "en-US-AndrewMultilingualNeural",
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    if (data.cached) {
      state.loadingEpisodeIds.delete(item.id);
      syncImportJobsBanner();
      item.cached = true;
      renderCatalogSidebar();
      await loadEpisode(data.episode_id, { autoPlay: Boolean(opts && opts.autoPlay), originSource });
      return;
    }
    state.loadingEpisodeIds.add(data.episode_id);
    syncReaderSynthesizeButton();
    renderCatalogSidebar();
    pollJob(data.job_id, { autoPlay: Boolean(opts && opts.autoPlay), originSource, epId: data.episode_id, title });
  } catch (err) {
    state.loadingEpisodeIds.delete(item.id);
    syncReaderSynthesizeButton();
    renderCatalogSidebar();
    syncImportJobsBanner();
    showToast(err.message || "文章合成失败", true);
  }
}

async function startImportPodcast(item, opts = {}) {
  if (!item || !item.audio_url) {
    showToast("该播客节目缺少可下载的音频链接", true);
    return;
  }
  if (state.loadingEpisodeIds.has(item.id)) return;
  const originSource = state.sidebarSource;
  const title = item.title || item.id;
  state.loadingEpisodeIds.add(item.id);
  renderCatalogSidebar();
  if (state.activeImportJobs.size === 0) {
    showJobProgress(
      item.has_transcript ? "准备下载播客音频与官方文稿..." : "准备下载播客音频（无字幕将自动本地 Whisper 识别）...",
      0.02
    );
  }

  try {
    const resp = await fetch("/api/import/podcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episode_id: item.id,
        audio_url: item.audio_url,
        title: item.title,
        program: item.program,
        program_tag: item.program_tag,
        feed_id: item.feed_id,
        date: item.date,
        duration: item.duration,
        story_url: item.story_url,
        transcript_url: item.transcript_url,
        transcript_type: item.transcript_type,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    if (data.cached) {
      state.loadingEpisodeIds.delete(item.id);
      syncImportJobsBanner();
      item.cached = true;
      renderCatalogSidebar();
      await loadEpisode(data.episode_id, { autoPlay: Boolean(opts && opts.autoPlay), originSource });
      return;
    }
    state.loadingEpisodeIds.add(data.episode_id);
    renderCatalogSidebar();
    pollJob(data.job_id, { autoPlay: Boolean(opts && opts.autoPlay), originSource, epId: data.episode_id, title });
  } catch (err) {
    state.loadingEpisodeIds.delete(item.id);
    renderCatalogSidebar();
    syncImportJobsBanner();
    showToast(err.message || "播客导入失败", true);
  }
}

async function loadEpisode(epId, opts = {}) {
  const reqId = ++episodeLoadReqSeq;
  const originSource = (opts && opts.originSource) || state.sidebarSource;
  const isStillValid = () => (
    reqId === episodeLoadReqSeq &&
    (!originSource || state.sidebarSource === originSource)
  );
  try {
    // Flush the outgoing episode's exact playback position before switching!
    if (state.episode && state.episode.id && state.episode.id !== epId) {
      const prevT = state.isReplayingPractice ? practice.replay.savedMediaTime : getMediaTime();
      saveEpisodeProgress(state.episode.id, prevT, true);
      captureDictationAnchor(state.episode.id, prevT);
    }

    const resp = await fetch(`/api/episodes/${encodeURIComponent(epId)}/prosody`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if (!isStillValid()) {
      if (originSource && originSource !== "article" && originSource !== "book") {
        recordCategoryContent(originSource, { kind: "audio", id: epId });
        saveSettings();
      }
      return;
    }

    // Restore per-episode voice preference without auto-triggering new conversions:
    // if this episode doesn't already have the saved voice synthesized, default to "original".
    const savedEpVoice = getEpisodeVoicePref(epId);
    const activeLocalConv = state.myVoiceConvertingEps.get(epId);
    const wantMyVoice = Boolean(
      activeLocalConv || (savedEpVoice && savedEpVoice.mode === "myvoice" && savedEpVoice.voiceId)
    );
    const targetVid = (activeLocalConv && activeLocalConv.voiceId) || (wantMyVoice ? savedEpVoice.voiceId : state.selectedVoiceId);
    const myVoiceSt = await refreshMyVoiceStatus(epId, targetVid);
    if (!isStillValid()) {
      if (originSource && originSource !== "article" && originSource !== "book") {
        recordCategoryContent(originSource, { kind: "audio", id: epId });
        saveSettings();
      }
      return;
    }

    if (state.textMode === "ipa") {
      await ensureIpaLoaded(epId, false);
      if (!isStillValid()) {
        if (originSource && originSource !== "article" && originSource !== "book") {
          recordCategoryContent(originSource, { kind: "audio", id: epId });
          saveSettings();
        }
        return;
      }
    }

    state.episode = data;
    state.ytFallbackToAudio = false;

    if (activeLocalConv || (myVoiceSt && myVoiceSt.active_job_id)) {
      state.voiceMode = "myvoice";
      state.selectedVoiceId = (myVoiceSt && myVoiceSt.active_voice_id) || targetVid;
    } else if (wantMyVoice && myVoiceSt && myVoiceSt.ep_has_myvoice) {
      state.voiceMode = "myvoice";
      state.selectedVoiceId = myVoiceSt.active_voice_id || savedEpVoice.voiceId;
    } else {
      state.voiceMode = "original";
    }
    setVoiceModeButtons(state.voiceMode);
    // Default both BGM buttons OFF on episode load:
    //  - has_vocals=true  -> "含背景音" OFF (playVocalsOnly = true)
    //  - has_vocals=false -> "单字去 BGM" OFF (cleanWordBgm = false)
    state.playVocalsOnly = true;
    state.cleanWordBgm = false;
    state.dictationReplayMode = false;
    state.dictationFinished = false;
    state.speakerColors.clear();
    (data.speakers || []).forEach((sp) => getSpeakerColor(sp));

    const resumeTime = getSavedEpisodeProgress(epId, data.duration || 0);
    state.activeLineIdx = findLineIndexAtTime(resumeTime);
    state.renderedLineKey = "";
    state.twoLine = null;

    // Reset any previous episode's speaking practice session & pause both players
    resetPracticeSession(true);
    preloadWordClipAudio(epId);
    audioEl.pause();
    stopYouTubePlayer(true);

    const isYt = Boolean(data.media_type === "youtube" || data.youtube_id);

    // Update UI visibility & meta first so stage geometry includes/excludes video panel
    state.lastView = "audio";
    const loadedRec = { kind: "audio", id: epId };
    if (["npr", "podcast", "youtube", "local", "favorites", "history", "article"].includes(state.sidebarSource)) {
      recordCategoryContent(state.sidebarSource, loadedRec);
    }
    const natSrc = inferAudioCategorySource({ ...data, id: epId });
    if (natSrc !== "article") recordCategoryContent(natSrc, loadedRec);
    if (!opts || !opts.skipHistory) {
      recordBrowseHistory({
        id: epId,
        title: data.title || epId,
        program: data.show || data.program || "",
        program_tag: data.program_tag || data.show || "",
        date: data.date || "",
        duration: data.duration || 0,
        media_type: data.media_type || (isYt ? "youtube" : "audio"),
        youtube_id: data.youtube_id || "",
        story_url: data.source_url || data.story_url || "",
        cached: true,
      });
    }
    hideArticleReader();
    hideBookReader();
    emptyState.classList.add("hidden");
    prosodyStage.classList.remove("hidden");
    episodeMetaBar.classList.remove("hidden");
    transportBar.classList.remove("disabled");

    if (isYt) {
      if (youtubeStageWrap) {
        youtubeStageWrap.classList.remove("hidden");
        setYouTubeSize(state.ytSize, false);
      }
      if (state.ytSize === "hide" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
        // Video hidden or offline: use downloaded local audio directly (0 YouTube network traffic & full speed range!)
        syncSpeedOptionsForMedia(false);
        ensureLocalAudioForEpisode(data, resumeTime, false);
      } else {
        if (data.has_vocals) {
          // Preload pre-separated pure vocals track so YouTube can play muted video + clean vocals seamlessly!
          audioEl.preload = "auto";
          audioEl.src = `/api/episodes/${encodeURIComponent(epId)}/audio?vocals=1`;
          audioEl.load();
          if (resumeTime > 0.05) {
            audioEl.addEventListener(
              "loadedmetadata",
              () => {
                if (state.episode && state.episode.id === epId) {
                  try { audioEl.currentTime = resumeTime; } catch (_) { }
                }
              },
              { once: true }
            );
          }
        } else {
          audioEl.removeAttribute("src");
          audioEl.load();
        }
        // Disable unsupported playback speeds for YouTube right away
        syncSpeedOptionsForMedia(true);
        applyPracticeAudioConfig();
        loadYouTubePlayer(data.youtube_id, resumeTime);
      }
    } else {
      if (youtubeStageWrap) {
        youtubeStageWrap.classList.add("hidden");
      }
      // Re-enable all speeds and restore user's preferred NPR/audio rate
      syncSpeedOptionsForMedia(false);
      const targetRate = parseFloat(speedSelect.value) || state.preferredAudioRate || 1.0;
      applyPracticeAudioConfig();
      applyPlaybackRate(targetRate);
      const vocalsQs = getEpisodeAudioQuery(data);
      audioEl.src = `/api/episodes/${encodeURIComponent(epId)}/audio${vocalsQs}`;
      audioEl.load();
      applyPlaybackRate(targetRate);
      const applyResumeSeekAndMaybePlay = () => {
        if (!state.episode || state.episode.id !== epId || isUsingYouTube()) return;
        if (resumeTime > 0.05) {
          try { audioEl.currentTime = resumeTime; } catch (_) { }
          if (state.displayMode === "dictation" && state.currentLineModel && state.currentLineModel.isDictationMode) {
            const savedOffset = getDictationAnchor(epId);
            if (Number.isFinite(savedOffset)) {
              state.currentLineModel.pendingPreserveOffset = savedOffset;
            }
          }
          syncWordHighlight(resumeTime, true, true);
          curTimeLabel.textContent = formatTime(resumeTime);
          drawTimeline(resumeTime);
        }
        if (opts && opts.autoPlay) {
          if (state.appMode === "speak") {
            startSpeakingPlay();
          } else {
            applyPracticeAudioConfig();
            mediaPlay().catch(() => { });
          }
        }
      };
      if (audioEl.readyState >= 1) {
        applyResumeSeekAndMaybePlay();
      } else {
        audioEl.addEventListener("loadedmetadata", applyResumeSeekAndMaybePlay, { once: true });
      }
    }

    epTitle.textContent = data.title || epId;
    const isPod = Boolean(data.media_type === "podcast" || String(epId).startsWith("pod-"));
    const isArt = Boolean(data.media_type === "article" || String(epId).startsWith("art-"));
    epDateBadge.textContent = isYt
      ? `YouTube${data.date ? " · " + data.date : ""}`
      : isPod
        ? `${data.show || "Podcast"}${data.date ? " · " + data.date : ""}`
        : isArt
          ? `${data.show || "文章"}${data.date ? " · " + data.date : ""}`
          : data.date || data.show || "LOCAL";
    downloadAudioLink.href = `/api/episodes/${encodeURIComponent(epId)}/audio`;
    downloadAudioLink.textContent = isYt ? "下载音轨" : "下载音频";
    downloadAudioLink.setAttribute("download", isYt ? `${epId}.m4a` : `${epId}.mp3`);
    downloadTextLink.href = `/api/episodes/${encodeURIComponent(epId)}/transcript`;
    if (openArticleReaderBtn) {
      openArticleReaderBtn.classList.toggle("hidden", !isArt);
    }
    if (data.source_url) {
      sourceNprLink.href = data.source_url;
      sourceNprLink.textContent = isYt
        ? "YouTube 原页 ↗"
        : (isPod ? "播客原页 ↗" : (isArt ? "原文网页 ↗" : "NPR 原页 ↗"));
      sourceNprLink.classList.remove("hidden");
    } else {
      sourceNprLink.classList.add("hidden");
    }

    durTimeLabel.textContent = formatTime(data.duration || 0);
    curTimeLabel.textContent = formatTime(resumeTime);

    state.transcriptOnlyMarked = false;
    loadEpisodeMarks(epId);
    saveSettings();
    syncDemucsUi();
    if (state.episode && state.episode.id === epId && myVoiceSt && myVoiceSt.active_job_id) {
      // Re-attach UI to an already running conversion job for this episode
      pollMyVoiceJob(data, myVoiceSt.active_voice_id || targetVid, myVoiceSt.active_job_id);
    }
    renderTranscriptDrawer();
    renderCatalogSidebar();
    if (state.displayMode === "dictation") {
      renderDictationStage(resumeTime, true);
    } else {
      renderStageLines(true);
    }
    if (state.displayMode === "dictation" && state.currentLineModel && state.currentLineModel.isDictationMode) {
      const savedOffset = getDictationAnchor(epId);
      if (Number.isFinite(savedOffset)) {
        state.currentLineModel.pendingPreserveOffset = savedOffset;
      }
    }
    syncWordHighlight(resumeTime, true, true);
    drawTimeline(resumeTime);
    updatePlayIcons();
    // Re-measure after YouTube panel visibility changes (avoid full Dictation DOM rebuild!)
    requestAnimationFrame(() => {
      if (!state.episode || state.episode.id !== epId) return;
      if (state.displayMode === "dictation" && state.currentLineModel && state.currentLineModel.isDictationMode) {
        const savedOffset = getDictationAnchor(epId);
        if (Number.isFinite(savedOffset)) {
          state.currentLineModel.pendingPreserveOffset = savedOffset;
        }
        syncWordHighlight(resumeTime, true, true);
      } else {
        renderStageLines(true);
        syncWordHighlight(resumeTime, true, true);
      }
    });

    if (isYt && opts && opts.autoPlay && state.episode && state.episode.id === epId) {
      if (state.appMode === "speak") {
        startSpeakingPlay();
      } else {
        applyPracticeAudioConfig();
        mediaPlay().catch(() => { });
      }
    }
  } catch (err) {
    showToast("加载节目失败: " + err.message, true);
  }
}

const SOURCE_LABELS = {
  npr: "NPR",
  podcast: "播客",
  article: "文章",
  youtube: "YouTube",
  local: "本地",
  favorites: "收藏",
  history: "历史",
  book: "书籍",
};

function syncImportJobsBanner() {
  const jobs = Array.from(state.activeImportJobs.values());
  if (!jobs.length) {
    hideJobProgress();
    return;
  }
  const matching = jobs.find((j) => j.originSource === state.sidebarSource);
  const chosen = matching || jobs[jobs.length - 1];
  const srcLabel = SOURCE_LABELS[chosen.originSource] || "";
  const prefix = jobs.length > 1
    ? `后台任务 (${jobs.length}) · ${srcLabel ? `[${srcLabel}] ` : ""}`
    : (chosen.originSource !== state.sidebarSource && srcLabel ? `[${srcLabel}后台] ` : "");
  showJobProgress(`${prefix}${chosen.message || "处理中..."}`, chosen.progress || 0);
}

async function startImportYouTube(url, removeBgm = false) {
  url = (url || "").trim();
  if (!url) return;
  const originSource = state.sidebarSource;

  if (state.activeImportJobs.size === 0) {
    showJobProgress(
      removeBgm
        ? "正在解析 YouTube 链接（将执行 Demucs 整轨去背景音乐）..."
        : "正在解析 YouTube 链接并检查本地缓存...",
      0.03
    );
  }

  try {
    const resp = await fetch("/api/import/youtube", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, remove_bgm: Boolean(removeBgm) }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    if (data.cached) {
      syncImportJobsBanner();
      showToast("该 YouTube 视频已在本地缓存，立即加载");
      await loadEpisode(data.episode_id, { originSource });
      return;
    }

    state.loadingEpisodeIds.add(data.episode_id);
    renderCatalogSidebar();
    pollJob(data.job_id, { originSource, epId: data.episode_id, title: data.title || "YouTube 视频" });
  } catch (err) {
    renderCatalogSidebar();
    syncImportJobsBanner();
    showToast(err.message, true);
  }
}

async function startImportUrl(url, episodeHintId = null, opts = {}) {
  url = (url || "").trim();
  if (!url) return;
  const originSource = state.sidebarSource;
  const title = (opts && opts.title) || "";

  if (episodeHintId) state.loadingEpisodeIds.add(episodeHintId);
  renderCatalogSidebar();
  if (state.activeImportJobs.size === 0) {
    showJobProgress("正在连接 NPR 并检查本地缓存...", 0.03);
  }

  try {
    const resp = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    if (data.cached) {
      if (episodeHintId) state.loadingEpisodeIds.delete(episodeHintId);
      syncImportJobsBanner();
      const found = state.catalog.find((x) => x.id === data.episode_id);
      if (found) found.cached = true;
      renderCatalogSidebar();
      await loadEpisode(data.episode_id, { autoPlay: Boolean(opts && opts.autoPlay), originSource });
      return;
    }

    if (episodeHintId && episodeHintId !== data.episode_id) {
      state.loadingEpisodeIds.delete(episodeHintId);
    }
    state.loadingEpisodeIds.add(data.episode_id);
    renderCatalogSidebar();
    pollJob(data.job_id, {
      autoPlay: Boolean(opts && opts.autoPlay),
      originSource,
      epId: data.episode_id,
      title: title || data.episode_id,
    });
  } catch (err) {
    if (episodeHintId) state.loadingEpisodeIds.delete(episodeHintId);
    renderCatalogSidebar();
    syncImportJobsBanner();
    showToast(err.message, true);
  }
}

function showJobProgress(msg, prog) {
  jobBanner.classList.remove("hidden");
  jobMessage.textContent = msg;
  const pct = Math.round(clamp(prog || 0, 0, 1) * 100);
  jobPercent.textContent = `${pct}%`;
  jobFill.style.width = `${pct}%`;
}

function hideJobProgress() {
  jobBanner.classList.add("hidden");
}

async function pollJob(jobId, opts = {}) {
  if (!jobId || state.activeImportJobs.has(jobId)) return;
  const jobOrigin = (opts && opts.originSource) || state.sidebarSource;
  const jobEntry = {
    jobId,
    epId: (opts && opts.epId) || "",
    originSource: jobOrigin,
    title: (opts && opts.title) || "",
    message: "处理中...",
    progress: 0.04,
    autoPlay: Boolean(opts && opts.autoPlay),
  };
  state.activeImportJobs.set(jobId, jobEntry);
  syncImportJobsBanner();

  const finishCleanup = (epId) => {
    state.activeImportJobs.delete(jobId);
    if (epId) state.loadingEpisodeIds.delete(epId);
    if (jobEntry.epId && jobEntry.epId !== epId) state.loadingEpisodeIds.delete(jobEntry.epId);
    if (state.activeImportJobs.size > 0) {
      syncImportJobsBanner();
    } else {
      setTimeout(() => {
        if (state.activeImportJobs.size === 0) hideJobProgress();
      }, 600);
    }
  };

  const poll = async () => {
    if (!state.activeImportJobs.has(jobId)) return;
    try {
      const resp = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const job = await resp.json();
      jobEntry.message = job.message || "处理中...";
      jobEntry.progress = Number(job.progress || 0);
      if (job.episode_id && !jobEntry.epId) {
        jobEntry.epId = job.episode_id;
        state.loadingEpisodeIds.add(job.episode_id);
      }
      syncImportJobsBanner();

      if (job.status === "done") {
        const epId = job.episode_id || jobEntry.epId;
        finishCleanup(epId);

        const found = state.catalog.find((x) => x.id === epId);
        const foundPod = state.podcastItems.find((x) => x.id === epId);
        const foundArt = state.articleItems.find((x) => x.id === epId);
        if (foundPod) foundPod.cached = true;
        if (foundArt) foundArt.cached = true;
        if (state.activeArticle && state.activeArticle.id === epId) {
          state.activeArticle.cached = true;
          state.activeArticle.has_audio = true;
          syncReaderSynthesizeButton();
        }
        if (found) found.cached = true;

        const localItems = await loadLocalCachedEpisodes(false);
        const newItem = localItems.find((x) => x.id === epId);
        if (!found && newItem && !state.catalog.some((x) => x.id === newItem.id)) {
          state.catalog.unshift(newItem);
        } else if (!found && !foundPod && !foundArt && !newItem) {
          await refreshCatalog(false);
        }
        renderCatalogSidebar();

        const displayTitle = ((newItem && newItem.title) || (found && found.title) || (foundPod && foundPod.title) || (foundArt && foundArt.title) || jobEntry.title || epId || "").slice(0, 26);
        const srcLabel = SOURCE_LABELS[jobOrigin] || "原大类";

        // If user switched to another category while loading, keep running silently and notify without hijacking.
        if (jobOrigin && state.sidebarSource !== jobOrigin) {
          if (jobOrigin !== "article" && jobOrigin !== "book") {
            recordCategoryContent(jobOrigin, { kind: "audio", id: epId });
            saveSettings();
          }
          showToast(`「${displayTitle}」已就绪，切回${srcLabel}即可查看`);
          return;
        }

        // If user initiated article TTS while on the article tab, and moved to a DIFFERENT article, notify instead of hijacking
        if (jobOrigin === "article" && state.activeArticle && state.activeArticle.id !== epId) {
          showToast(`「${displayTitle}」语音合成完成，切回该文章即可播放`);
          return;
        }

        showToast("下载与韵律解析完成！");
        await loadEpisode(epId, { autoPlay: jobEntry.autoPlay, originSource: jobOrigin });
        return;
      }
      if (job.status === "error") {
        finishCleanup(job.episode_id || jobEntry.epId);
        syncReaderSynthesizeButton();
        renderCatalogSidebar();
        showToast(job.error || "处理失败", true);
        return;
      }
      setTimeout(poll, 350);
    } catch (err) {
      finishCleanup(jobEntry.epId);
      syncReaderSynthesizeButton();
      renderCatalogSidebar();
      showToast("查询进度失败: " + err.message, true);
    }
  };
  poll();
}

