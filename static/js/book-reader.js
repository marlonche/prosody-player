/* ==========================================================================
   Prosody Stage — Local Book Reader (PDF / DjVu / EPUB, Notes, Search & Links)
   ========================================================================== */
"use strict";

// ------------------------------------------------------------------------
// Local Book Library & Reader (PDF / DjVu / EPUB)
// ------------------------------------------------------------------------
let bookPageObserver = null;
let bookScrollSyncRaf = 0;
let bookProgressTimer = null;
let bookLookupSeq = 0;
let lastBookLookupQuery = "";
let bookSelDebounceTimer = null;
let bookMeasureCtx = null;

function getBookMeasureCtx() {
  if (!bookMeasureCtx) {
    const c = document.createElement("canvas");
    bookMeasureCtx = c.getContext("2d");
  }
  return bookMeasureCtx;
}

// Contextual Local LLM Explanation (shared by Article Reader & Book Reader)
const aiExplainCache = new Map(); // cacheKey -> { text, model }
let readerAiExplainAbort = null;
let bookAiExplainAbort = null;
let lastReaderLookupView = null;
let lastBookLookupView = null;

function formatAiExplainInline(str) {
  let s = escapeHtml(str || "");
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
  return s;
}

function formatAiExplainHtml(mdText, isStreaming = false) {
  const clean = String(mdText || "").replace(/\r\n/g, "\n").trim();
  if (!clean) return "";
  const lines = clean.split("\n");
  const out = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };
  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      return;
    }
    const bm = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bm) {
      if (!inList) {
        out.push('<ul class="rl-ai-explain-list">');
        inList = true;
      }
      const itemBody = bm[1];
      const subM = itemBody.match(/^\*\*([^*]{1,24}?)\*\*\s*([：:])\s*(.*)$/);
      if (subM) {
        out.push(`<li><span class="rl-ai-sublabel">${escapeHtml(subM[1] + subM[2])}</span> ${formatAiExplainInline(subM[3])}</li>`);
      } else {
        out.push(`<li>${formatAiExplainInline(itemBody)}</li>`);
      }
    } else {
      closeList();
      const heading = line.replace(/^#{1,4}\s+/, "");
      const subH = heading.match(/^\*\*([^*]{1,24}?)\*\*\s*([：:])\s*(.*)$/);
      if (subH) {
        out.push(`<p><span class="rl-ai-sublabel">${escapeHtml(subH[1] + subH[2])}</span> ${formatAiExplainInline(subH[3])}</p>`);
      } else {
        out.push(`<p>${formatAiExplainInline(heading)}</p>`);
      }
    }
  });
  closeList();
  if (isStreaming) {
    out.push('<span class="rl-ai-streaming-dot" aria-hidden="true"></span>');
  }
  return out.join("");
}

function buildAiExplainSectionHtml(view) {
  if (!view || !view.aiExplainEnabled) return "";
  const models = Array.isArray(state.aiSummaryModels) && state.aiSummaryModels.length
    ? state.aiSummaryModels
    : [state.aiSummaryModel || "gemma4:12b-agent"];
  const activeModel = view.aiExplainModel || state.aiSummaryModel || models[0] || "";
  const list = activeModel && !models.includes(activeModel) ? [activeModel, ...models] : models;
  const optsHtml = list
    .map((m) => `<option value="${escapeHtml(m)}"${m === activeModel ? " selected" : ""}>${escapeHtml(m)}</option>`)
    .join("");
  let bodyHtml = "";
  if (view.aiExplainError) {
    bodyHtml = `<div class="rl-error">${escapeHtml(view.aiExplainError)}</div>`;
  } else if (view.aiExplainText) {
    bodyHtml = `<div class="rl-ai-explain-box">${formatAiExplainHtml(view.aiExplainText, Boolean(view.aiExplainLoading))}</div>`;
  } else if (view.aiExplainLoading) {
    bodyHtml = `<div class="rl-muted">正在结合段落语境解析<span class="rl-ai-streaming-dot" aria-hidden="true"></span></div>`;
  }
  return `
    <div class="rl-section rl-ai-explain-section">
      <div class="rl-section-label rl-label-row">
        <span>✦ AI 语境精讲</span>
        <span class="rl-ai-explain-head-right">
          <select class="rl-ai-model-select rl-ai-explain-model" title="切换本地 Ollama 模型" aria-label="切换本地 Ollama 模型">${optsHtml}</select>
        </span>
      </div>
      <div class="rl-ai-explain-body">${bodyHtml}</div>
    </div>
  `;
}

function patchAiExplainInPane(containerEl, view) {
  if (!containerEl || !view) return;
  const bodyEl = containerEl.querySelector(".rl-ai-explain-body");
  if (!bodyEl) return false;
  const modelEl = containerEl.querySelector(".rl-ai-explain-model");
  if (modelEl && view.aiExplainModel) {
    if (modelEl.tagName === "SELECT") {
      if (!Array.from(modelEl.options).some((o) => o.value === view.aiExplainModel)) {
        const opt = document.createElement("option");
        opt.value = view.aiExplainModel;
        opt.textContent = view.aiExplainModel;
        modelEl.insertBefore(opt, modelEl.firstChild);
      }
      modelEl.value = view.aiExplainModel;
    } else {
      modelEl.textContent = view.aiExplainModel;
    }
  }
  if (view.aiExplainError) {
    bodyEl.innerHTML = `<div class="rl-error">${escapeHtml(view.aiExplainError)}</div>`;
  } else if (view.aiExplainText) {
    bodyEl.innerHTML = `<div class="rl-ai-explain-box">${formatAiExplainHtml(view.aiExplainText, Boolean(view.aiExplainLoading))}</div>`;
  } else if (view.aiExplainLoading) {
    bodyEl.innerHTML = `<div class="rl-muted">正在结合段落语境解析<span class="rl-ai-streaming-dot" aria-hidden="true"></span></div>`;
  }
  return true;
}

function extractParagraphContextFromDom(rootEl, sel, queryText) {
  if (!rootEl || !sel || sel.rangeCount === 0) return "";
  const BLOCK_SEL = "p, li, blockquote, h1, h2, h3, h4, figcaption, td, th, dt, dd";
  const range = sel.getRangeAt(0);
  const findBlock = (node) => {
    let cur = node && node.nodeType === 1 ? node : (node && node.parentElement);
    while (cur && cur !== rootEl) {
      if (cur.matches && cur.matches(BLOCK_SEL)) return cur;
      cur = cur.parentElement;
    }
    return null;
  };
  const bStart = findBlock(range.startContainer);
  const bEnd = findBlock(range.endContainer);
  let para = "";
  if (bStart && (!bEnd || bStart === bEnd)) {
    para = String(bStart.textContent || "").replace(/\s+/g, " ").trim();
  } else if (bStart && bEnd) {
    const blocks = Array.from(rootEl.querySelectorAll(BLOCK_SEL));
    const i0 = blocks.indexOf(bStart);
    const i1 = blocks.indexOf(bEnd);
    if (i0 >= 0 && i1 >= 0) {
      const lo = Math.min(i0, i1);
      const hi = Math.min(Math.max(i0, i1), lo + 2);
      para = blocks.slice(lo, hi + 1)
        .map((b) => String(b.textContent || "").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join(" ");
    }
  }
  if (para.length > 1400) {
    const idx = para.toLowerCase().indexOf(String(queryText || "").toLowerCase());
    const start = idx > 350 ? idx - 350 : 0;
    para = para.slice(start, start + 1400).trim();
  }
  return para;
}

function extractBookSelectionParagraph(sel, queryText) {
  const bk = state.activeBook;
  if (!bk || !sel || sel.rangeCount === 0) return "";
  if (isChapterBook(bk)) {
    return extractParagraphContextFromDom(bookEpubBodyHtml, sel, queryText);
  }
  const range = sel.getRangeAt(0);
  const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const slot = startEl && startEl.closest ? startEl.closest(".book-page-slot") : null;
  if (!slot) return "";
  const pg = parseInt(slot.dataset.page || "0", 10);
  if (!pg) return "";
  const useZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
  const pageData = state.bookPageTextCache.get(useZh ? `${bk.id}:${pg}:zh` : `${bk.id}:${pg}`)
    || state.bookPageTextCache.get(`${bk.id}:${pg}`);
  if (!pageData) return "";

  const qNorm = String(queryText || "").replace(/\s+/g, " ").trim().toLowerCase();
  const plain = String(pageData.plain_text || "");
  if (plain && qNorm) {
    const paras = plain.split(/\n{2,}/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
    const hit = paras.find((p) => p.toLowerCase().includes(qNorm));
    if (hit) {
      if (hit.length > 1400) {
        const idx = hit.toLowerCase().indexOf(qNorm);
        const start = idx > 350 ? idx - 350 : 0;
        return hit.slice(start, start + 1400).trim();
      }
      return hit;
    }
  }

  // Fallback: gather nearby lines around the selection's vertical center
  const lines = Array.isArray(pageData.lines) ? pageData.lines : [];
  const sr = slot.getBoundingClientRect();
  const rr = range.getBoundingClientRect();
  if (lines.length && sr && sr.height > 10 && rr) {
    const ny = clamp(((rr.top + rr.bottom) * 0.5 - sr.top) / sr.height, 0, 1);
    const nearby = lines
      .filter((ln) => Math.abs(((ln.y0 + ln.y1) * 0.5) - ny) <= 0.085)
      .map((ln) => String(ln.text || "").trim())
      .filter(Boolean);
    if (nearby.length) return nearby.join(" ").slice(0, 1400);
  }
  return "";
}

async function streamAiContextExplain(view, opts) {
  const { containerEl, isStillValid, setAbort, forceRefresh = false } = opts;
  if (!state.aiAvailable || !view || !view.queryText) return;

  const model = state.aiSummaryModel || (state.aiSummaryModels && state.aiSummaryModels[0]) || "gemma4:12b-agent";
  const paraKey = String(view.paragraph || "").slice(0, 160).toLowerCase();
  const cacheKey = `${model}|${view.queryText.toLowerCase()}|${paraKey}`;

  if (!forceRefresh && aiExplainCache.has(cacheKey)) {
    const cached = aiExplainCache.get(cacheKey);
    view.aiExplainText = cached.text;
    view.aiExplainModel = cached.model || model;
    view.aiExplainLoading = false;
    view.aiExplainError = "";
    patchAiExplainInPane(containerEl, view);
    return;
  }

  const ctrl = new AbortController();
  setAbort(ctrl);
  view.aiExplainModel = model;
  view.aiExplainText = "";
  view.aiExplainLoading = true;
  view.aiExplainError = "";
  patchAiExplainInPane(containerEl, view);

  try {
    const resp = await fetch("/api/ai/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        text: view.queryText,
        paragraph: view.paragraph || "",
        title: view.docTitle || "",
        model,
      }),
    });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP ${resp.status}`);
    }
    if (!resp.body) throw new Error("浏览器不支持流式读取");

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buf = "";
    let lastPatchAt = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!isStillValid()) {
        try { ctrl.abort(); } catch (_) { }
        return;
      }
      buf += decoder.decode(value, { stream: true });
      let nlIdx;
      while ((nlIdx = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nlIdx).trim();
        buf = buf.slice(nlIdx + 1);
        if (!line) continue;
        let obj = null;
        try { obj = JSON.parse(line); } catch (_) { continue; }
        if (obj.model) view.aiExplainModel = obj.model;
        if (obj.error) {
          view.aiExplainError = obj.error;
          view.aiExplainLoading = false;
          patchAiExplainInPane(containerEl, view);
          return;
        }
        if (obj.delta) {
          view.aiExplainText += obj.delta;
          const now = performance.now();
          if (now - lastPatchAt >= 65) {
            lastPatchAt = now;
            patchAiExplainInPane(containerEl, view);
          }
        }
      }
    }

    if (!isStillValid()) return;
    view.aiExplainLoading = false;
    if (view.aiExplainText.trim()) {
      aiExplainCache.set(cacheKey, { text: view.aiExplainText.trim(), model: view.aiExplainModel || model });
      if (aiExplainCache.size > 120) {
        const firstKey = aiExplainCache.keys().next().value;
        if (firstKey) aiExplainCache.delete(firstKey);
      }
    } else if (!view.aiExplainError) {
      view.aiExplainError = "本地模型未返回解释内容";
    }
    patchAiExplainInPane(containerEl, view);
  } catch (err) {
    if (err && err.name === "AbortError") return;
    if (!isStillValid()) return;
    view.aiExplainLoading = false;
    view.aiExplainError = err && err.message ? err.message : "本地 AI 解析失败";
    patchAiExplainInPane(containerEl, view);
  }
}

function closeBookLookup() {
  bookLookupSeq++;
  lastBookLookupQuery = "";
  if (bookAiExplainAbort) {
    try { bookAiExplainAbort.abort(); } catch (_) { }
    bookAiExplainAbort = null;
  }
  stopReaderSpeak();
  if (bookLookupPane) bookLookupPane.classList.add("hidden");
  if (bookLookupContent) bookLookupContent.innerHTML = "";
}

function hideBookReader() {
  if (state.activeBook && bookReaderStage && !bookReaderStage.classList.contains("hidden")) {
    saveBookProgressNow(false);
  }
  closeBookLookup();
  closeBookSearch(true);
  closeBookLinkPopover();
  closeBookAnnotBar();
  closeBookAnnotEditor();
  closeBookNotesPanel();
  if (state.bookFullscreen) {
    setBookFullscreen(false);
  }
  if (bookPageObserver) {
    bookPageObserver.disconnect();
    bookPageObserver = null;
  }
  if (bookReaderStage) bookReaderStage.classList.add("hidden");
  if (transportBar && (!articleReaderStage || articleReaderStage.classList.contains("hidden"))) {
    transportBar.classList.remove("hidden");
  }
}

function setBookInfoCollapsed(collapsed) {
  state.bookInfoCollapsed = Boolean(collapsed);
  if (bookInfoPane) {
    bookInfoPane.classList.toggle("is-collapsed", state.bookInfoCollapsed);
  }
  if (bookInfoToggleBtn) {
    bookInfoToggleBtn.setAttribute("aria-expanded", state.bookInfoCollapsed ? "false" : "true");
    bookInfoToggleBtn.title = state.bookInfoCollapsed ? "展开书籍概览与 AI 助手" : "收起书籍概览为图标";
    const colIcon = bookInfoToggleBtn.querySelector(".bi-icon-collapse");
    const expIcon = bookInfoToggleBtn.querySelector(".bi-icon-expand");
    if (colIcon) colIcon.classList.toggle("hidden", state.bookInfoCollapsed);
    if (expIcon) expIcon.classList.toggle("hidden", !state.bookInfoCollapsed);
  }
}

function syncBookInfoPaneOverlap() {
  if (!bookReaderStage || bookReaderStage.classList.contains("hidden") || !bookInfoPane) return;
  const stageW = bookReaderStage.clientWidth || window.innerWidth;
  if (stageW <= 0) return;

  const expandedPaneW = clamp(Math.round((stageW - 760) / 2 - 16), 220, 310);
  const paneRight = 8 + expandedPaneW;

  const bk = state.activeBook;
  const isPdfLike = Boolean(bk && !isChapterBook(bk) && (isInPlacePdfBook(bk) || !state.bookShowTranslated));
  let contentW = Math.min(stageW - 36, 760);
  if (isPdfLike) {
    const scrollW = (bookReaderScroll && bookReaderScroll.clientWidth) || stageW;
    if (state.bookFitWidth) {
      contentW = Math.max(320, scrollW - 12);
    } else {
      contentW = Math.min(scrollW - 12, Math.round((780 * state.bookZoom) / 100));
    }
  }
  const contentLeft = Math.max(0, (stageW - contentW) / 2);
  const wouldOverlap = contentLeft < paneRight + 12;

  if (wouldOverlap) {
    if (state.bookInfoManualOverride !== "expanded") {
      setBookInfoCollapsed(true);
    }
  } else if (state.bookInfoManualOverride !== "collapsed") {
    setBookInfoCollapsed(false);
  }
}

let preFsBookZoomState = null;
let bookFsAnchor = null;
let bookFsAnchorUntil = 0;
let bookFsRefitTimers = [];
let bookZoomScrollGuarding = false;
let bookZoomScrollGuardRaf = 0;
let bookFsToolbarHideTimer = null;

function setBookFsToolbarVisible(visible) {
  clearTimeout(bookFsToolbarHideTimer);
  if (!bookReaderStage) return;
  const show = Boolean(visible && state.bookFullscreen);
  bookReaderStage.classList.toggle("fs-toolbar-visible", show);
}

function scheduleBookFsToolbarHide(delayMs = 240) {
  clearTimeout(bookFsToolbarHideTimer);
  if (!state.bookFullscreen) return;
  bookFsToolbarHideTimer = setTimeout(() => {
    if (!state.bookFullscreen) return;
    if (bookPageInput && document.activeElement === bookPageInput) return;
    if (bookReaderStage) bookReaderStage.classList.remove("fs-toolbar-visible");
  }, delayMs);
}

function clearBookFsTransitionState() {
  bookFsAnchor = null;
  bookFsAnchorUntil = 0;
  bookFsRefitTimers.forEach((tid) => clearTimeout(tid));
  bookFsRefitTimers = [];
}

function captureBookScrollAnchor() {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk) || !bookPagesStack || !bookReaderScroll) return null;
  const viewOffset = bookReaderScroll.clientHeight * 0.25;
  const probeY = bookReaderScroll.scrollTop + viewOffset;
  let bestSlot = null;
  const slots = bookPagesStack.querySelectorAll(".book-page-slot");
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.offsetTop + s.offsetHeight >= probeY) {
      bestSlot = s;
      break;
    }
  }
  if (!bestSlot) {
    bestSlot = bookPagesStack.querySelector(`.book-page-slot[data-page="${state.bookCurrentPage || 1}"]`);
  }
  if (!bestSlot || bestSlot.offsetHeight <= 10) {
    return { page: state.bookCurrentPage || 1, probeFrac: 0, viewOffset: 0 };
  }
  const pg = parseInt(bestSlot.dataset.page || String(state.bookCurrentPage || 1), 10) || 1;
  const probeFrac = clamp((probeY - bestSlot.offsetTop) / bestSlot.offsetHeight, 0, 1.0);
  return { page: pg, probeFrac, viewOffset };
}

function lockBookFullscreenAnchor(ms = 950) {
  const anc = captureBookScrollAnchor();
  if (anc) {
    bookFsAnchor = anc;
    bookFsAnchorUntil = performance.now() + ms;
  }
}

function getActiveBookFsAnchor() {
  if (bookFsAnchor && performance.now() <= bookFsAnchorUntil) {
    return bookFsAnchor;
  }
  bookFsAnchor = null;
  return null;
}

function restorePreFullscreenBookZoom() {
  if (!preFsBookZoomState) return;
  state.bookFitWidth = Boolean(preFsBookZoomState.fitWidth);
  state.bookZoom = clamp(Math.round(preFsBookZoomState.zoom || 100), 50, 400);
  state.bookInfoManualOverride = null;
  preFsBookZoomState = null;
}

function syncBookFullscreenUi() {
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  const active = Boolean(bookReaderStage && (fsEl === bookReaderStage || state.bookFullscreen));
  state.bookFullscreen = active;
  if (bookReaderStage) {
    bookReaderStage.classList.toggle("is-fullscreen", active);
    if (!active) {
      clearTimeout(bookFsToolbarHideTimer);
      bookReaderStage.classList.remove("fs-toolbar-visible");
    }
  }
  document.body.classList.toggle("book-fullscreen", active);
  if (bookFsExitBtn) {
    bookFsExitBtn.classList.toggle("hidden", !active);
  }
  if (bookFullscreenBtn) {
    const enterIcon = bookFullscreenBtn.querySelector(".icon-fs-enter");
    const exitIcon = bookFullscreenBtn.querySelector(".icon-fs-exit");
    if (enterIcon) enterIcon.classList.toggle("hidden", active);
    if (exitIcon) exitIcon.classList.toggle("hidden", !active);
    const tip = active ? "退出全屏 (Esc)" : "全屏阅读";
    bookFullscreenBtn.dataset.tip = tip;
    bookFullscreenBtn.setAttribute("aria-label", tip);
  }
  bookFsRefitTimers.forEach((tid) => clearTimeout(tid));
  bookFsRefitTimers = [];
  const refit = () => {
    const anc = getActiveBookFsAnchor();
    applyBookZoom({ anchor: anc, preserveVertical: true });
    syncBookInfoPaneOverlap();
  };
  refit();
  [260, 620, 1000, 1400].forEach((delay) => {
    bookFsRefitTimers.push(setTimeout(refit, delay));
  });
}

function setBookFullscreen(on) {
  if (!bookReaderStage) return;
  const want = Boolean(on);
  const hasNativeFs = Boolean(
    window.pywebview && window.pywebview.api && typeof window.pywebview.api.set_fullscreen === "function"
  );
  lockBookFullscreenAnchor(2400);
  if (want) {
    if (!state.bookFullscreen) {
      preFsBookZoomState = {
        fitWidth: Boolean(state.bookFitWidth),
        zoom: state.bookZoom || 100,
      };
    }
    state.bookFullscreen = true;
    state.bookFitWidth = true;
    state.bookInfoManualOverride = null;
    bookReaderStage.classList.add("is-fullscreen");
    document.body.classList.add("book-fullscreen");
    if (hasNativeFs) {
      try { window.pywebview.api.set_fullscreen(true); } catch (_) { }
    } else {
      const req = bookReaderStage.requestFullscreen || bookReaderStage.webkitRequestFullscreen;
      if (typeof req === "function") {
        try {
          const p = req.call(bookReaderStage);
          if (p && typeof p.catch === "function") p.catch(() => { });
        } catch (_) { }
      }
    }
  } else {
    state.bookFullscreen = false;
    bookReaderStage.classList.remove("is-fullscreen");
    document.body.classList.remove("book-fullscreen");
    restorePreFullscreenBookZoom();
    if (hasNativeFs) {
      try { window.pywebview.api.set_fullscreen(false); } catch (_) { }
    } else {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl === bookReaderStage) {
        const ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof ex === "function") {
          try {
            const p = ex.call(document);
            if (p && typeof p.catch === "function") p.catch(() => { });
          } catch (_) { }
        }
      }
    }
  }
  syncBookFullscreenUi();
}

// Sync back cleanly when macOS native fullscreen finishes exiting (via Esc, exit button, or OS menu bar)
window.__onNativeFullscreenExit = () => {
  if (state.bookFullscreen) {
    lockBookFullscreenAnchor(1600);
    state.bookFullscreen = false;
    if (bookReaderStage) bookReaderStage.classList.remove("is-fullscreen");
    document.body.classList.remove("book-fullscreen");
    restorePreFullscreenBookZoom();
    syncBookFullscreenUi();
  } else if (bookFsAnchor) {
    const anc = bookFsAnchor;
    bookFsAnchorUntil = Math.max(bookFsAnchorUntil, performance.now() + 600);
    const repin = () => {
      applyBookZoom({ anchor: anc, preserveVertical: true });
      syncBookInfoPaneOverlap();
    };
    repin();
    requestAnimationFrame(repin);
    setTimeout(repin, 180);
  }
};

function openBookModal() {
  closeAllOverlays();
  if (bookModal) bookModal.classList.remove("hidden");
  setBookModalMode("upload");
}

function setBookModalMode(mode) {
  const isLink = mode === "link";
  if (bookModal) {
    bookModal.querySelectorAll(".book-modal-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.bmode === (isLink ? "link" : "upload"));
    });
  }
  if (bookUploadForm) bookUploadForm.classList.toggle("hidden", isLink);
  if (bookLinkForm) bookLinkForm.classList.toggle("hidden", !isLink);
  if (isLink && bookPathInput) setTimeout(() => bookPathInput.focus(), 30);
}

function renderBookSelector() {
  if (!bookSelect) return;
  const books = state.books || [];
  bookSelect.innerHTML = "";
  if (!books.length) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "暂无书籍（点右上角 + 添加）";
    bookSelect.appendChild(opt);
    bookSelect.disabled = true;
    if (deleteBookBtn) deleteBookBtn.classList.add("hidden");
    return;
  }
  bookSelect.disabled = false;
  if (!state.selectedBookId || !books.some((b) => b.id === state.selectedBookId)) {
    state.selectedBookId = books[0].id;
  }
  books.forEach((b) => {
    const opt = document.createElement("option");
    opt.value = b.id;
    const fmt = String(b.format || "").toUpperCase();
    opt.textContent = `[${fmt}] ${b.title || b.id}`;
    bookSelect.appendChild(opt);
  });
  bookSelect.value = state.selectedBookId;
  if (deleteBookBtn) deleteBookBtn.classList.remove("hidden");
}

async function loadBooksList(showSpinner = false, autoOpenSelected = false) {
  state.booksFetching = true;
  if (showSpinner && state.sidebarSource === "book") {
    refreshCatalogBtn.classList.add("spinning");
    renderCatalogSidebar();
  }
  try {
    const resp = await fetch("/api/books");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.books = Array.isArray(data.books) ? data.books : [];
    state.booksFetching = false;
    renderBookSelector();
    renderCatalogSidebar();
    if (autoOpenSelected && state.selectedBookId && state.sidebarSource === "book") {
      await selectAndOpenBook(state.selectedBookId, true);
    }
    return state.books;
  } catch (err) {
    console.error("Failed to fetch books:", err);
    state.booksFetching = false;
    renderBookSelector();
    renderCatalogSidebar();
    if (showSpinner) showToast("加载书架失败: " + err.message, true);
    return state.books;
  } finally {
    state.booksFetching = false;
    if (state.sidebarSource === "book") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

const CHAPTER_BOOK_FORMATS = new Set(["epub", "fb2", "mobi", "prc", "azw", "azw3", "kf8", "awz"]);

function isChapterBook(bk) {
  if (!bk) return false;
  if (bk.render_mode === "chapter") return true;
  if (bk.render_mode === "page") return false;
  return CHAPTER_BOOK_FORMATS.has(String(bk.format || "").toLowerCase());
}

function isInPlacePdfBook(bk) {
  if (!bk || isChapterBook(bk)) return false;
  const cs = String(bk.content_source || "").toLowerCase();
  const fmt = String(bk.format || "").toLowerCase();
  return cs === "pdf" || (cs !== "djvu" && fmt === "pdf");
}

function isBookPageTranslated(bk, pg) {
  if (!bk || !pg) return false;
  if (Array.isArray(bk.translated_units) && bk.translated_units.includes(`p-${pg}`)) return true;
  const pData = state.bookPageTextCache.get(`${bk.id}:${pg}`);
  return Boolean(pData && pData.ai_translation && pData.ai_translation.in_place_pdf);
}

function groupTranslatedUnitsIntoRanges(units, isCh) {
  if (!Array.isArray(units) || !units.length) return [];
  const prefix = isCh ? "ch-" : "p-";
  const nums = [];
  units.forEach((u) => {
    const s = String(u || "").trim();
    if (!s.startsWith(prefix)) return;
    const n = parseInt(s.slice(prefix.length), 10);
    if (Number.isFinite(n)) nums.push(n);
  });
  if (!nums.length) return [];
  const uniq = Array.from(new Set(nums)).sort((a, b) => a - b);
  const ranges = [];
  let start = uniq[0];
  let prev = uniq[0];
  for (let i = 1; i <= uniq.length; i++) {
    const cur = uniq[i];
    if (cur !== undefined && cur === prev + 1) {
      prev = cur;
      continue;
    }
    const rangeUnits = [];
    for (let v = start; v <= prev; v++) rangeUnits.push(`${prefix}${v}`);
    const dispStart = isCh ? start + 1 : start;
    const dispEnd = isCh ? prev + 1 : prev;
    const unitWord = isCh ? "章" : "页";
    const label = dispStart === dispEnd
      ? `第 ${dispStart} ${unitWord}`
      : `第 ${dispStart}–${dispEnd} ${unitWord}`;
    ranges.push({
      start,
      end: prev,
      count: prev - start + 1,
      units: rangeUnits,
      label,
      unitWord,
    });
    if (cur !== undefined) {
      start = cur;
      prev = cur;
    }
  }
  return ranges;
}

async function deleteBookTranslatedRange(units, label, delBtn) {
  const bk = state.activeBook;
  if (!bk || !Array.isArray(units) || !units.length) return;
  if (!window.confirm(`确定删除「${label}」的翻译并恢复原文吗？（该段上的高亮与笔记会保留）`)) {
    return;
  }
  if (delBtn) delBtn.disabled = true;
  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/translations/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ units }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

    if (state.activeBook && state.activeBook.id === bk.id) {
      state.activeBook.translated_units = Array.isArray(data.translated_units) ? data.translated_units : [];
      state.activeBook.translated_export_ready = Boolean(data.translated_export_ready);
      if (data.translated_export_ext !== undefined) {
        state.activeBook.translated_export_ext = data.translated_export_ext;
      }
      if (data.modified_rel_path !== undefined) {
        state.activeBook.modified_rel_path = data.modified_rel_path;
      }
      state.activeBook._zhVer = (state.activeBook._zhVer || 0) + 1;
    }

    const isCh = isChapterBook(bk);
    if (isCh) {
      if (state.bookChapterData && units.includes(`ch-${state.bookChapterData.chapter_idx}`)) {
        state.bookChapterData.ai_translation = null;
        state.bookShowTranslated = false;
      }
      applyBookTranslatedView();
    } else {
      const delPages = new Set(
        units
          .filter((u) => String(u).startsWith("p-"))
          .map((u) => parseInt(String(u).slice(2), 10))
          .filter((n) => Number.isFinite(n))
      );
      delPages.forEach((pg) => {
        state.bookPageTextCache.delete(`${bk.id}:${pg}:zh`);
        const origCached = state.bookPageTextCache.get(`${bk.id}:${pg}`);
        if (origCached) origCached.ai_translation = null;
        const slot = bookPagesStack && bookPagesStack.querySelector(`.book-page-slot[data-page="${pg}"]`);
        if (slot) {
          slot.dataset.imgKey = "";
          slot.dataset.hydrated = "";
          if (origCached) renderBookPageTextLayer(slot, origCached);
        }
      });
      if (delPages.has(state.bookCurrentPage)) {
        state.bookShowTranslated = false;
      }
      if (bookPagesStack && bookReaderScroll) {
        const viewTop = bookReaderScroll.scrollTop - 900;
        const viewBot = bookReaderScroll.scrollTop + bookReaderScroll.clientHeight + 900;
        bookPagesStack.querySelectorAll(".book-page-slot").forEach((slot) => {
          const pg = parseInt(slot.dataset.page || "0", 10);
          if (!delPages.has(pg)) return;
          const top = slot.offsetTop;
          const bot = top + slot.offsetHeight;
          if (bot >= viewTop && top <= viewBot) {
            hydrateBookPageSlot(slot);
          }
        });
      }
      applyBookTranslatedView();
    }
    if (state.activeBook && state.activeBook.id === bk.id) {
      loadBookAnnotations(bk.id);
    }

    showToast(`已删除 ${label} 翻译，已恢复原文`);
  } catch (err) {
    showToast(`删除翻译失败：${err.message || err}`, true);
    if (delBtn) delBtn.disabled = false;
  }
}

function renderBookTranslatedRanges() {
  if (!bookTranslatedRanges) return;
  const bk = state.activeBook;
  if (!bk || !Array.isArray(bk.translated_units) || !bk.translated_units.length) {
    bookTranslatedRanges.innerHTML = "";
    bookTranslatedRanges.classList.add("hidden");
    return;
  }
  const isCh = isChapterBook(bk);
  const ranges = groupTranslatedUnitsIntoRanges(bk.translated_units, isCh);
  if (!ranges.length) {
    bookTranslatedRanges.innerHTML = "";
    bookTranslatedRanges.classList.add("hidden");
    return;
  }
  const curVal = isCh ? state.bookCurrentChapter : state.bookCurrentPage;
  bookTranslatedRanges.innerHTML = "";
  const head = document.createElement("div");
  head.className = "book-tr-ranges-head";
  head.textContent = `已译段落 (${ranges.length})`;
  bookTranslatedRanges.appendChild(head);

  const list = document.createElement("div");
  list.className = "book-tr-range-list";
  ranges.forEach((rg) => {
    const row = document.createElement("div");
    row.className = "book-tr-range-item";
    if (curVal >= rg.start && curVal <= rg.end) row.classList.add("is-current");

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "book-tr-range-jump";
    jumpBtn.title = `跳转到 ${rg.label}`;
    jumpBtn.innerHTML = `<span>${escapeHtml(rg.label)}</span><span class="book-tr-range-cnt">${rg.count}${rg.unitWord}</span>`;
    jumpBtn.addEventListener("click", () => {
      state.bookShowTranslated = true;
      if (isCh) {
        openBookEpubChapter(rg.start);
      } else {
        scrollToBookPage(rg.start, true);
        applyBookTranslatedView();
      }
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "book-tr-range-del";
    delBtn.textContent = "✕";
    delBtn.title = `删除 ${rg.label} 翻译`;
    delBtn.setAttribute("aria-label", `删除 ${rg.label} 翻译`);
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteBookTranslatedRange(rg.units, rg.label, delBtn);
    });

    row.appendChild(jumpBtn);
    row.appendChild(delBtn);
    list.appendChild(row);
  });
  bookTranslatedRanges.appendChild(list);
  bookTranslatedRanges.classList.remove("hidden");
}

function updateBookExportButton() {
  const bk = state.activeBook;
  const ready = Boolean(bk && bk.translated_export_ready && bk.translated_export_ext);
  if (bookNotesExportBookBtn) {
    bookNotesExportBookBtn.classList.toggle("hidden", !ready);
    if (ready && bk.modified_rel_path) {
      bookNotesExportBookBtn.dataset.tip = `导出修改后书籍（data/${bk.modified_rel_path}）`;
    }
  }
  if (bookExportZhBtn) {
    if (!ready) {
      bookExportZhBtn.classList.add("hidden");
    } else {
      const extLabel = String(bk.translated_export_ext || "").replace(/^\./, "").toUpperCase();
      const trCnt = Array.isArray(bk.translated_units) ? bk.translated_units.length : 0;
      const annCnt = (state.bookAnnotations || []).length;
      const unitWord = isChapterBook(bk) ? "章" : "页";
      const tags = [];
      if (trCnt > 0) tags.push(`已译 ${trCnt}${unitWord}`);
      if (annCnt > 0) tags.push(`${annCnt} 标注`);
      bookExportZhBtn.textContent = tags.length
        ? `⬇ 导出修改后书籍 (${extLabel} · ${tags.join(" / ")})`
        : `⬇ 导出修改后书籍 (${extLabel})`;
      if (bk.modified_rel_path) {
        bookExportZhBtn.title = `已即时保存至 data/${bk.modified_rel_path}，点击导出下载`;
      }
      bookExportZhBtn.classList.remove("hidden");
    }
  }
  renderBookTranslatedRanges();
}

function currentBookUnitKey() {
  const bk = state.activeBook;
  if (!bk) return "";
  return isChapterBook(bk) ? `ch-${state.bookCurrentChapter}` : `p-${state.bookCurrentPage}`;
}

function getCurrentBookUnitAiState() {
  const bk = state.activeBook;
  if (!bk) return { ai_summary: null, ai_translation: null };
  if (isChapterBook(bk)) {
    return {
      ai_summary: (state.bookChapterData && state.bookChapterData.ai_summary) || null,
      ai_translation: (state.bookChapterData && state.bookChapterData.ai_translation) || null,
    };
  }
  const pData = state.bookPageTextCache.get(`${bk.id}:${state.bookCurrentPage}`);
  return {
    ai_summary: (pData && pData.ai_summary) || null,
    ai_translation: (pData && pData.ai_translation) || null,
  };
}

function renderBookAiSummary(errMsg = "") {
  if (!bookAiBtn || !bookAiBody) return;
  const bk = state.activeBook;
  const uKey = currentBookUnitKey();
  const fullKey = bk ? `${bk.id}:${uKey}` : "";
  const isBusy = Boolean(fullKey && state.bookAiSummaryLoadingKeys.has(fullKey));
  const { ai_summary: summaryObj } = getCurrentBookUnitAiState();

  if (isBusy) {
    bookAiBtn.disabled = true;
    bookAiBtn.textContent = "⏳ 摘要中…";
    if (!summaryObj) {
      bookAiBody.classList.add("hidden");
      bookAiBody.innerHTML = "";
    }
    return;
  }

  bookAiBtn.disabled = false;
  if (errMsg) {
    bookAiBtn.textContent = "✨ AI 摘要";
    bookAiBody.innerHTML = `<div class="reader-ai-err">${escapeHtml(errMsg)}</div>`;
    bookAiBody.classList.remove("hidden");
    return;
  }

  const hasContent = Boolean(
    summaryObj &&
    (summaryObj.tldr_zh || summaryObj.tldr_en || (Array.isArray(summaryObj.points) && summaryObj.points.length))
  );
  if (!hasContent) {
    bookAiBtn.textContent = "✨ AI 摘要";
    bookAiBody.classList.add("hidden");
    bookAiBody.innerHTML = "";
    return;
  }

  bookAiBtn.textContent = "↻ 重新摘要";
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
  bookAiBody.innerHTML = parts.join("");
  bookAiBody.classList.remove("hidden");
}

function syncBookTranslateButton() {
  if (!bookAiTranslateBtn) return;
  const bk = state.activeBook;
  const uKey = currentBookUnitKey();
  const fullKey = bk ? `${bk.id}:${uKey}` : "";
  const activeJob = fullKey ? state.bookAiTranslateJobs.get(fullKey) : null;
  const isBusy = Boolean(activeJob);
  const { ai_translation: tr } = getCurrentBookUnitAiState();
  const hasTrans = Boolean(
    (tr && (tr.body_html_zh || tr.in_place_pdf))
    || (isInPlacePdfBook(bk) && isBookPageTranslated(bk, state.bookCurrentPage))
  );
  const isZh = Boolean(state.bookShowTranslated && hasTrans);
  const isEpub = isChapterBook(bk);

  if (isBusy) {
    const pct = Math.round(clamp((activeJob && activeJob.progress) || 0, 0, 1) * 100);
    bookAiTranslateBtn.disabled = true;
    if (bookAiTranslateGroup) bookAiTranslateGroup.classList.remove("is-translated");
    bookAiTranslateBtn.textContent = pct >= 5 ? `⏳ ${pct}%` : "⏳ 翻译中…";
    if (activeJob && activeJob.message) bookAiTranslateBtn.title = activeJob.message;
    if (bookAiTranslateRegenBtn) {
      bookAiTranslateRegenBtn.classList.add("hidden");
      bookAiTranslateRegenBtn.disabled = true;
    }
    return;
  }

  bookAiTranslateBtn.disabled = false;
  if (isZh) {
    if (bookAiTranslateGroup) bookAiTranslateGroup.classList.add("is-translated");
    bookAiTranslateBtn.textContent = isEpub ? "查看原文" : "查看原页";
    if (bookAiTranslateRegenBtn) {
      bookAiTranslateRegenBtn.classList.remove("hidden");
      bookAiTranslateRegenBtn.disabled = false;
    }
  } else if (hasTrans) {
    if (bookAiTranslateGroup) bookAiTranslateGroup.classList.remove("is-translated");
    bookAiTranslateBtn.textContent = "AI 译文";
    if (bookAiTranslateRegenBtn) {
      bookAiTranslateRegenBtn.classList.remove("hidden");
      bookAiTranslateRegenBtn.disabled = false;
    }
  } else {
    if (bookAiTranslateGroup) bookAiTranslateGroup.classList.remove("is-translated");
    bookAiTranslateBtn.textContent = "AI 翻译";
    if (bookAiTranslateRegenBtn) {
      bookAiTranslateRegenBtn.classList.add("hidden");
      bookAiTranslateRegenBtn.disabled = false;
    }
  }
}

function applyBookTranslatedView() {
  const bk = state.activeBook;
  if (!bk) return;
  const { ai_translation: tr } = getCurrentBookUnitAiState();
  const hasUnitTrans = Boolean(
    (tr && (tr.body_html_zh || tr.in_place_pdf))
    || (isInPlacePdfBook(bk) && isBookPageTranslated(bk, state.bookCurrentPage))
  );
  const showZh = Boolean(state.bookShowTranslated && hasUnitTrans);

  if (isChapterBook(bk)) {
    if (!state.bookChapterData) return;
    const ch = state.bookChapterData;
    const titleDisp = showZh ? (tr.title_zh || ch.title || "") : (ch.title || "");
    if (bookEpubHeadline) bookEpubHeadline.textContent = titleDisp;
    if (bookEpubPaper) bookEpubPaper.classList.toggle("is-zh-view", showZh);
    if (bookEpubBodyHtml) {
      bookEpubBodyHtml.innerHTML = showZh ? tr.body_html_zh : (ch.body_html || "");
      if (!showZh) renderBookChapterAnnotations();
    }
  } else if (isInPlacePdfBook(bk)) {
    // PDF in-place translation keeps original figures/charts/layout right inside bookPagesStack!
    if (bookPagesStack) bookPagesStack.classList.remove("hidden");
    if (bookPageZhPaper) bookPageZhPaper.classList.add("hidden");
    scheduleRefreshVisibleBookImages(0);
    refreshVisibleInPlacePdfTextLayers();
    refreshAllBookPageAnnotations();
  } else {
    // DjVu keeps existing text-view translation
    if (bookPagesStack) bookPagesStack.classList.toggle("hidden", showZh);
    if (bookPageZhPaper) bookPageZhPaper.classList.toggle("hidden", !showZh);
    if (showZh) {
      if (bookPageZhTitle) bookPageZhTitle.textContent = tr.title_zh || `${bk.title} · 第 ${state.bookCurrentPage} 页`;
      if (bookPageZhBody) bookPageZhBody.innerHTML = tr.body_html_zh || "";
      if (bookReaderScroll) bookReaderScroll.scrollTop = 0;
    } else {
      scrollToBookPage(state.bookCurrentPage, false);
    }
  }
  syncBookTranslateButton();
  updateBookExportButton();
}

async function requestBookAiSummary(force = false) {
  const bk = state.activeBook;
  if (!bk) return;
  const uKey = currentBookUnitKey();
  const fullKey = `${bk.id}:${uKey}`;
  if (state.bookAiSummaryLoadingKeys.has(fullKey)) return;

  const bkTitle = (bk.title || bk.id).slice(0, 28);
  const unitLabel = isChapterBook(bk)
    ? `第 ${parseInt(uKey.slice(3), 10) + 1} 章`
    : `第 ${parseInt(uKey.slice(2), 10)} 页`;
  const model = (bookAiModelSelect && bookAiModelSelect.value) || state.aiSummaryModel || "gemma4:12b-agent";
  state.bookAiSummaryLoadingKeys.add(fullKey);
  renderBookAiSummary("");

  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/ai/summary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unit_key: uKey, model, force: Boolean(force) }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

    if (isChapterBook(bk) && state.bookChapterData && `ch-${state.bookChapterData.chapter_idx}` === uKey) {
      state.bookChapterData.ai_summary = data.ai_summary || null;
    } else if (!isChapterBook(bk)) {
      const pg = parseInt(uKey.slice(2), 10);
      const key = `${bk.id}:${pg}`;
      const prev = state.bookPageTextCache.get(key) || { page: pg, lines: [], plain_text: "" };
      prev.ai_summary = data.ai_summary || null;
      state.bookPageTextCache.set(key, prev);
    }
    state.bookAiSummaryLoadingKeys.delete(fullKey);
    const isStillViewing = Boolean(
      state.activeBook &&
      state.activeBook.id === bk.id &&
      currentBookUnitKey() === uKey &&
      bookReaderStage &&
      !bookReaderStage.classList.contains("hidden")
    );
    if (isStillViewing) {
      renderBookAiSummary("");
    } else {
      showToast(`「${bkTitle}」${unitLabel} AI 摘要已完成，切回书籍即可查看`);
    }
  } catch (err) {
    state.bookAiSummaryLoadingKeys.delete(fullKey);
    if (state.activeBook && state.activeBook.id === bk.id && currentBookUnitKey() === uKey) {
      renderBookAiSummary(err && err.message ? err.message : "AI 摘要生成失败");
    } else {
      showToast(`「${bkTitle}」${unitLabel} AI 摘要失败：${err && err.message ? err.message : err}`, true);
    }
  }
}

async function requestBookAiTranslation(force = false) {
  const bk = state.activeBook;
  if (!bk) return;
  const uKey = currentBookUnitKey();
  const fullKey = `${bk.id}:${uKey}`;
  if (state.bookAiTranslateJobs.has(fullKey)) return;

  const bkTitle = (bk.title || bk.id).slice(0, 28);
  const unitLabel = isChapterBook(bk)
    ? `第 ${parseInt(uKey.slice(3), 10) + 1} 章`
    : `第 ${parseInt(uKey.slice(2), 10)} 页`;

  const { ai_translation: existing } = getCurrentBookUnitAiState();
  const hasExisting = Boolean(
    (existing && (existing.body_html_zh || existing.in_place_pdf))
    || (isInPlacePdfBook(bk) && isBookPageTranslated(bk, state.bookCurrentPage))
  );
  if (!force) {
    if (state.bookShowTranslated && hasExisting) {
      state.bookShowTranslated = false;
      applyBookTranslatedView();
      return;
    }
    if (hasExisting) {
      state.bookShowTranslated = true;
      applyBookTranslatedView();
      return;
    }
  }

  const model = (bookAiModelSelect && bookAiModelSelect.value) || state.aiSummaryModel || "gemma4:12b-agent";
  state.bookAiTranslateJobs.set(fullKey, { progress: 0.02, message: "正在准备 AI 翻译…" });
  syncBookTranslateButton();

  const saveResult = (tr) => {
    const liveBk = (state.activeBook && state.activeBook.id === bk.id) ? state.activeBook : bk;
    if (tr && typeof tr === "object") {
      if (tr.translated_export_ready) {
        bk.translated_export_ready = true;
        liveBk.translated_export_ready = true;
      }
      if (tr.translated_export_ext) {
        bk.translated_export_ext = tr.translated_export_ext;
        liveBk.translated_export_ext = tr.translated_export_ext;
      }
      if (Array.isArray(tr.translated_units)) {
        bk.translated_units = tr.translated_units;
        liveBk.translated_units = tr.translated_units;
      }
    }
    const unitMap = tr && tr.unit_translations && typeof tr.unit_translations === "object" ? tr.unit_translations : null;
    if (isChapterBook(bk)) {
      if (state.activeBook && state.activeBook.id === bk.id && state.bookChapterData) {
        const curChKey = `ch-${state.bookChapterData.chapter_idx}`;
        if (unitMap && unitMap[curChKey]) {
          state.bookChapterData.ai_translation = unitMap[curChKey];
        } else if (curChKey === uKey) {
          state.bookChapterData.ai_translation = tr;
        }
      }
    } else {
      if (unitMap) {
        Object.entries(unitMap).forEach(([uk, uTr]) => {
          if (!uk.startsWith("p-")) return;
          const pNum = parseInt(uk.slice(2), 10);
          if (!Number.isFinite(pNum)) return;
          const key = `${bk.id}:${pNum}`;
          const prev = state.bookPageTextCache.get(key) || { page: pNum, lines: [], plain_text: "" };
          prev.ai_translation = uTr;
          state.bookPageTextCache.set(key, prev);
          if (isInPlacePdfBook(bk)) state.bookPageTextCache.delete(`${bk.id}:${pNum}:zh`);
        });
      } else {
        const pg = parseInt(uKey.slice(2), 10);
        const key = `${bk.id}:${pg}`;
        const prev = state.bookPageTextCache.get(key) || { page: pg, lines: [], plain_text: "" };
        prev.ai_translation = tr;
        state.bookPageTextCache.set(key, prev);
        if (isInPlacePdfBook(bk)) state.bookPageTextCache.delete(`${bk.id}:${pg}:zh`);
      }
      if (isInPlacePdfBook(bk)) {
        bk._zhVer = (bk._zhVer || 0) + 1;
        liveBk._zhVer = (liveBk._zhVer || 0) + 1;
        if (state.activeBook && state.activeBook.id === bk.id) {
          loadBookAnnotations(bk.id);
        }
      }
    }
    updateBookExportButton();
  };

  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/ai/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unit_key: uKey, model, force: Boolean(force) }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

    if (data.cached && data.ai_translation) {
      saveResult(data.ai_translation);
      state.bookAiTranslateJobs.delete(fullKey);
      if (state.activeBook && state.activeBook.id === bk.id && currentBookUnitKey() === uKey) {
        state.bookShowTranslated = true;
        applyBookTranslatedView();
      }
      return;
    }

    const jobId = data.job_id;
    if (!jobId) throw new Error("未返回翻译任务 ID");

    const poll = async () => {
      try {
        const jr = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
        if (!jr.ok) throw new Error(`HTTP ${jr.status}`);
        const job = await jr.json();
        const curEntry = state.bookAiTranslateJobs.get(fullKey);
        if (curEntry) {
          curEntry.progress = Number(job.progress || 0);
          if (job.message) curEntry.message = job.message;
          if (state.activeBook && state.activeBook.id === bk.id && currentBookUnitKey() === uKey) {
            syncBookTranslateButton();
          }
        }
        if (job.status === "done") {
          state.bookAiTranslateJobs.delete(fullKey);
          if (job.ai_translation) saveResult(job.ai_translation);
          const trDone = job.ai_translation;
          const range = trDone && Array.isArray(trDone.translated_range) && trDone.translated_range.length === 2
            ? trDone.translated_range
            : null;
          const unitKeysInDone = trDone && trDone.unit_translations ? Object.keys(trDone.unit_translations) : [uKey];
          const isViewingBook = Boolean(
            state.activeBook &&
            state.activeBook.id === bk.id &&
            bookReaderStage &&
            !bookReaderStage.classList.contains("hidden")
          );
          const usedModel = (trDone && trDone.model) || model;
          if (isViewingBook && trDone) {
            if (unitKeysInDone.includes(currentBookUnitKey())) {
              state.bookShowTranslated = true;
              applyBookTranslatedView();
            } else {
              syncBookTranslateButton();
              if (isInPlacePdfBook(bk) && state.bookShowTranslated) {
                scheduleRefreshVisibleBookImages(0);
                refreshVisibleInPlacePdfTextLayers();
                refreshAllBookPageAnnotations();
              }
            }
            if (range && range[0] !== range[1]) {
              const spanTxt = isChapterBook(bk)
                ? `第 ${range[0] + 1}–${range[1] + 1} 章`
                : `第 ${range[0]}–${range[1]} 页`;
              showToast(`已自动补全跨页句，完成${spanTxt} AI 翻译（${usedModel}）`);
            } else {
              showToast(`AI 翻译完成（${usedModel}）`);
            }
          } else {
            syncBookTranslateButton();
            showToast(`「${bkTitle}」${unitLabel} AI 翻译已完成，切回书籍即可查看`);
          }
          return;
        }
        if (job.status === "error") {
          state.bookAiTranslateJobs.delete(fullKey);
          syncBookTranslateButton();
          showToast(job.error || `「${bkTitle}」${unitLabel} AI 翻译失败`, true);
          return;
        }
        setTimeout(poll, 450);
      } catch (err) {
        state.bookAiTranslateJobs.delete(fullKey);
        syncBookTranslateButton();
        showToast("查询翻译进度失败: " + (err.message || err), true);
      }
    };
    poll();
  } catch (err) {
    state.bookAiTranslateJobs.delete(fullKey);
    syncBookTranslateButton();
    showToast(err && err.message ? err.message : "AI 翻译失败", true);
  }
}

function captureCurrentBookPosition() {
  const bk = state.activeBook;
  if (!bk || !bookReaderScroll || (bookReaderStage && bookReaderStage.classList.contains("hidden"))) {
    return null;
  }
  if (isChapterBook(bk)) {
    const maxScroll = Math.max(1, bookReaderScroll.scrollHeight - bookReaderScroll.clientHeight);
    const scrollRatio = clamp(bookReaderScroll.scrollTop / maxScroll, 0, 1);
    const payload = {
      chapter_idx: state.bookCurrentChapter,
      scroll_ratio: Number(scrollRatio.toFixed(5)),
    };
    if (bookEpubBodyHtml) {
      const sr = bookReaderScroll.getBoundingClientRect();
      const anchorY = sr.top + 18;
      const blocks = getEpubLeafBlocks(bookEpubBodyHtml);
      for (let i = 0; i < blocks.length; i++) {
        const r = blocks[i].getBoundingClientRect();
        if (r.height > 0 && r.bottom >= anchorY) {
          payload.block_idx = i;
          payload.block_offset = Number(clamp((anchorY - r.top) / Math.max(1, r.height), 0, 0.999).toFixed(4));
          break;
        }
      }
    }
    return payload;
  }

  // Page-based book (PDF / DjVu): save exact page + exact vertical ratio inside that page
  const payload = { page: state.bookCurrentPage, page_offset_ratio: 0 };
  if (bookPagesStack && (!state.bookShowTranslated || isInPlacePdfBook(bk))) {
    const slots = bookPagesStack.querySelectorAll(".book-page-slot");
    const topY = bookReaderScroll.scrollTop + 20;
    let targetSlot = null;
    for (const s of slots) {
      if (s.offsetTop + s.offsetHeight > topY) {
        targetSlot = s;
        break;
      }
    }
    if (!targetSlot) {
      targetSlot = bookPagesStack.querySelector(`.book-page-slot[data-page="${state.bookCurrentPage}"]`);
    }
    if (targetSlot && targetSlot.offsetHeight > 0) {
      const pg = parseInt(targetSlot.dataset.page || String(state.bookCurrentPage), 10);
      const ratio = clamp((bookReaderScroll.scrollTop - targetSlot.offsetTop) / Math.max(1, targetSlot.offsetHeight), 0, 0.999);
      payload.page = pg;
      payload.page_offset_ratio = Number(ratio.toFixed(5));
    }
  }
  return payload;
}

function saveBookProgressNow(useBeacon = false) {
  const bk = state.activeBook;
  if (!bk || state.bookRestoringPos) return;
  clearTimeout(bookProgressTimer);
  const payload = captureCurrentBookPosition();
  if (!payload) return;
  const inList = state.books.find((x) => x.id === bk.id);
  if (inList) inList.last_pos = { ...(inList.last_pos || {}), ...payload };
  bk.last_pos = { ...(bk.last_pos || {}), ...payload };
  const url = `/api/books/${encodeURIComponent(bk.id)}/progress`;
  const bodyStr = JSON.stringify(payload);
  if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      navigator.sendBeacon(url, new Blob([bodyStr], { type: "application/json" }));
      return;
    } catch (_) { }
  }
  fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: bodyStr,
    keepalive: true,
  }).catch(() => { });
}

function scheduleSaveBookProgress() {
  const bk = state.activeBook;
  if (!bk || state.bookRestoringPos) return;
  clearTimeout(bookProgressTimer);
  bookProgressTimer = setTimeout(() => {
    saveBookProgressNow(false);
  }, 350);
}

function updateBookToolbarAndInfo() {
  const bk = state.activeBook;
  if (!bk) return;
  const isEpub = isChapterBook(bk);
  const total = isEpub ? Math.max(1, bk.chapter_count || (bk.chapters ? bk.chapters.length : 1)) : Math.max(1, bk.page_count || 1);
  const cur = isEpub ? (state.bookCurrentChapter + 1) : state.bookCurrentPage;

  if (bookFormatBadge) bookFormatBadge.textContent = String(bk.format || "").toUpperCase();
  if (bookToolbarTitle) {
    bookToolbarTitle.textContent = bk.title || bk.id;
    bookToolbarTitle.title = bk.title || bk.id;
  }
  if (bookPageInput) {
    bookPageInput.value = String(cur);
    bookPageInput.max = String(total);
  }
  if (bookTotalLabel) bookTotalLabel.textContent = `/ ${total}`;
  if (bookPrevBtn) {
    bookPrevBtn.disabled = cur <= 1;
    bookPrevBtn.dataset.tip = isEpub ? "上一章" : "上一页";
  }
  if (bookNextBtn) {
    bookNextBtn.disabled = cur >= total;
    bookNextBtn.dataset.tip = isEpub ? "下一章" : "下一页";
  }
  if (bookZoomGroup) bookZoomGroup.classList.toggle("hidden", isEpub);
  if (bookSearchToggleBtn) {
    const canSearchPdf = isInPlacePdfBook(bk);
    bookSearchToggleBtn.classList.toggle("hidden", !canSearchPdf);
    bookSearchToggleBtn.classList.toggle("is-active", Boolean(canSearchPdf && bookSearchPanel && !bookSearchPanel.classList.contains("hidden")));
  }
  syncBookJumpBackUi();
  if (bookZoomResetBtn && !state.bookFitWidth) bookZoomResetBtn.textContent = `${state.bookZoom}%`;
  if (bookFitWidthBtn) bookFitWidthBtn.classList.toggle("is-active", state.bookFitWidth);

  if (bookInfoFormat) bookInfoFormat.textContent = String(bk.format || "").toUpperCase();
  if (bookInfoMode) bookInfoMode.textContent = bk.mode === "link" ? "本机关联" : "本地上传";
  if (bookInfoTitle) bookInfoTitle.textContent = bk.title || bk.id;
  if (bookInfoMeta) {
    const parts = [];
    if (bk.author) parts.push(bk.author);
    parts.push(isEpub ? `第 ${cur} / ${total} 章` : `第 ${cur} / ${total} 页`);
    bookInfoMeta.textContent = parts.join(" · ");
  }
  renderBookAiSummary("");
  syncBookTranslateButton();
  updateBookExportButton();
}

function getBookFitWidthPx() {
  const scrollW = (bookReaderScroll && bookReaderScroll.clientWidth) || window.innerWidth;
  const pad = state.bookFullscreen ? 8 : 12;
  return Math.max(320, Math.round(scrollW - pad));
}

function getEffectiveBookZoomPercent() {
  if (state.bookFitWidth) {
    return clamp(Math.round((getBookFitWidthPx() / 780) * 100), 50, 400);
  }
  return clamp(Math.round(state.bookZoom || 100), 50, 400);
}

function stepBookZoom(delta) {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk)) return;
  clearBookFsTransitionState();
  const base = getEffectiveBookZoomPercent();
  state.bookFitWidth = false;
  state.bookInfoManualOverride = null;
  state.bookZoom = clamp(base + delta, 50, 400);
  applyBookZoom({ centerHorizontal: true, preserveVertical: true });
  if (!state.bookFullscreen) saveSettings();
}

function applyBookZoom(opts = {}) {
  if (!bookPagesStack) return;
  const preserveV = opts.preserveVertical !== false;
  const explicitAnchor = opts.anchor || getActiveBookFsAnchor();
  // Never sample scrollTop=0 during initial book position restore (would overwrite saved page with page 1!)
  const anchor = preserveV
    ? (explicitAnchor || (state.bookRestoringPos ? null : captureBookScrollAnchor()))
    : null;

  let px;
  if (state.bookFitWidth) {
    px = getBookFitWidthPx();
    if (bookZoomResetBtn) bookZoomResetBtn.textContent = `${Math.round((px / 780) * 100)}%`;
  } else {
    px = Math.round((780 * state.bookZoom) / 100);
    if (bookZoomResetBtn) bookZoomResetBtn.textContent = `${state.bookZoom}%`;
  }
  bookPagesStack.style.setProperty("--book-page-width", `${px}px`);
  if (bookFitWidthBtn) bookFitWidthBtn.classList.toggle("is-active", state.bookFitWidth);

  // Restore exact (page, reading-line offset) synchronously BEFORE paint so zooming/fullscreen never jumps!
  if (bookReaderScroll && anchor && anchor.page) {
    const targetSlot = bookPagesStack.querySelector(`.book-page-slot[data-page="${anchor.page}"]`);
    if (targetSlot && targetSlot.offsetHeight > 10) {
      bookZoomScrollGuarding = true;
      if (bookZoomScrollGuardRaf) cancelAnimationFrame(bookZoomScrollGuardRaf);
      const targetTop = typeof anchor.probeFrac === "number"
        ? targetSlot.offsetTop + anchor.probeFrac * targetSlot.offsetHeight - (anchor.viewOffset ?? (bookReaderScroll.clientHeight * 0.25))
        : targetSlot.offsetTop + Number(anchor.frac || 0) * targetSlot.offsetHeight;
      bookReaderScroll.scrollTop = Math.max(0, Math.round(targetTop));
      state.bookCurrentPage = anchor.page;
      bookZoomScrollGuardRaf = requestAnimationFrame(() => {
        bookZoomScrollGuarding = false;
        bookZoomScrollGuardRaf = 0;
      });
    }
  }
  if (bookReaderScroll) {
    if (opts && opts.centerHorizontal) {
      const overflowX = bookReaderScroll.scrollWidth - bookReaderScroll.clientWidth;
      bookReaderScroll.scrollLeft = overflowX > 2 ? Math.round(overflowX / 2) : 0;
    } else if (state.bookFitWidth) {
      bookReaderScroll.scrollLeft = 0;
    }
  }

  // Refit rendered text layers to new page pixel dimensions, refresh exact-DPR images & check overlap
  requestAnimationFrame(() => {
    bookPagesStack.querySelectorAll(".book-page-slot[data-text-loaded='1']").forEach((slot) => {
      const pg = parseInt(slot.dataset.page || "0", 10);
      const bk = state.activeBook;
      if (!bk || !pg) return;
      const useZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
      const pData = state.bookPageTextCache.get(useZh ? `${bk.id}:${pg}:zh` : `${bk.id}:${pg}`);
      if (pData) renderBookPageTextLayer(slot, pData);
      else if (useZh) ensureBookPageTextVariant(slot, true);
    });
    syncBookInfoPaneOverlap();
    scheduleRefreshVisibleBookImages(120);
  });
}

let bookImgRefreshTimer = null;

function getBookPagePhysicalWidth(slot) {
  const cssW = (slot && slot.clientWidth)
    || (bookPagesStack ? parseFloat(bookPagesStack.style.getPropertyValue("--book-page-width")) : 780)
    || 780;
  const dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
  return clamp(Math.round(cssW * dpr), 600, 4200);
}

function loadBookPageImage(slot, seamlessSwap = false) {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk) || !slot) return;
  const pg = parseInt(slot.dataset.page || "0", 10);
  if (!pg) return;
  const theme = state.readerTheme === "dark" ? "dark" : "light";
  const physW = getBookPagePhysicalWidth(slot);
  const useZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
  const zhVer = useZh ? (bk._zhVer || 0) : 0;
  const key = `${physW}:${theme}:${useZh ? "zh" : "orig"}:${zhVer}`;
  if (slot.dataset.imgKey === key) return;
  slot.dataset.imgKey = key;

  const variantQs = useZh ? `&variant=zh&v=${zhVer}` : "";
  const url = `/api/books/${encodeURIComponent(bk.id)}/page/${pg}/image?w=${physW}&theme=${theme}${variantQs}`;
  const img = slot.querySelector(".book-page-img");
  const ph = slot.querySelector(".book-page-placeholder");
  if (!img) return;

  const applyLoaded = (w, h) => {
    if (slot.dataset.imgKey !== key) return;
    if (ph) ph.classList.add("hidden");
    if (w > 0 && h > 0) {
      slot.style.aspectRatio = `${w} / ${h}`;
      const liveBk = state.activeBook;
      if (!liveBk || liveBk.id !== bk.id) return;
      const curUseZh = Boolean(isInPlacePdfBook(liveBk) && state.bookShowTranslated && isBookPageTranslated(liveBk, pg));
      const txtKey = curUseZh ? `${liveBk.id}:${pg}:zh` : `${liveBk.id}:${pg}`;
      const cachedTxt = state.bookPageTextCache.get(txtKey);
      if (cachedTxt) {
        renderBookPageTextLayer(slot, cachedTxt);
      } else {
        ensureBookPageTextVariant(slot, curUseZh);
      }
    }
  };

  if (seamlessSwap && img.getAttribute("src")) {
    const pre = new Image();
    pre.onload = () => {
      if (slot.dataset.imgKey !== key) return;
      // Clear any previous img.onload handler from earlier orig/zh loads so changing img.src
      // cannot re-trigger a stale closure and overwrite the text/link layer!
      img.onload = null;
      img.onerror = null;
      img.src = url;
      applyLoaded(pre.naturalWidth, pre.naturalHeight);
    };
    pre.src = url;
    return;
  }

  img.onload = () => applyLoaded(img.naturalWidth, img.naturalHeight);
  img.onerror = () => {
    if (ph) ph.textContent = `第 ${pg} 页渲染失败`;
  };
  img.src = url;
}

function scheduleRefreshVisibleBookImages(delayMs = 120) {
  clearTimeout(bookImgRefreshTimer);
  bookImgRefreshTimer = setTimeout(() => {
    const bk = state.activeBook;
    if (!bk || isChapterBook(bk) || !bookPagesStack || !bookReaderScroll) return;
    if (!bookReaderStage || bookReaderStage.classList.contains("hidden")) return;
    const viewTop = bookReaderScroll.scrollTop - 900;
    const viewBot = bookReaderScroll.scrollTop + bookReaderScroll.clientHeight + 900;
    bookPagesStack.querySelectorAll(".book-page-slot").forEach((slot) => {
      const top = slot.offsetTop;
      const bot = top + slot.offsetHeight;
      if (bot >= viewTop && top <= viewBot) {
        if (slot.dataset.hydrated === "1") {
          loadBookPageImage(slot, true);
        } else {
          hydrateBookPageSlot(slot);
        }
      } else if (slot.dataset.hydrated === "1") {
        // Mark off-screen pages stale so scrolling back re-renders them at exact new width/theme
        slot.dataset.imgKey = "";
        slot.dataset.hydrated = "";
      }
    });
  }, delayMs);
}

function renderBookPageTextLayer(slot, pageData) {
  const layer = slot.querySelector(".book-text-layer");
  if (!layer) return;
  const words = Array.isArray(pageData && pageData.words) ? pageData.words : [];
  const lines = Array.isArray(pageData && pageData.lines) ? pageData.lines : [];
  const slotW = slot.clientWidth || 780;
  const slotH = slot.clientHeight || 1000;
  layer.innerHTML = "";
  if ((!words.length && !lines.length) || slotW <= 0 || slotH <= 0) return;

  const ctx = getBookMeasureCtx();
  const frag = document.createDocumentFragment();

  if (words.length) {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!Array.isArray(w) || w.length < 5) continue;
      const [x0, y0, x1, y1, rawTxt] = w;
      const txt = String(rawTxt || "");
      if (!txt) continue;
      const wPx = Math.max(2, (x1 - x0) * slotW);
      const hPx = Math.max(6, (y1 - y0) * slotH);
      const fontSize = Math.max(6.5, Math.min(72, hPx * 0.88));

      const span = document.createElement("span");
      span.className = "book-text-line";
      span.textContent = txt;
      span.style.left = `${(x0 * 100).toFixed(4)}%`;
      span.style.top = `${(y0 * 100).toFixed(4)}%`;
      span.style.fontSize = `${fontSize.toFixed(2)}px`;
      span.style.height = `${hPx.toFixed(2)}px`;
      if (ctx) {
        ctx.font = `${fontSize.toFixed(2)}px Arial, Helvetica, sans-serif`;
        const measured = ctx.measureText(txt).width;
        if (measured > 0.5) {
          const sx = clamp(wPx / measured, 0.25, 3.0);
          span.style.transform = `scaleX(${sx.toFixed(4)})`;
        }
      }
      frag.appendChild(span);

      // Place an exact inter-word space span so dragging across words/lines preserves spaces
      // and range.getClientRects() stays tightly aligned with the printed line.
      const next = i + 1 < words.length ? words[i + 1] : null;
      if (next && Array.isArray(next) && next.length >= 5) {
        const [nx0, ny0, , ny1] = next;
        const sameLine = Math.abs((y0 + y1) * 0.5 - (ny0 + ny1) * 0.5) < Math.max(y1 - y0, ny1 - ny0) * 0.65 && nx0 >= x1 - 0.002;
        const gapW = sameLine ? Math.max(0.001, Math.min(0.05, nx0 - x1)) : 0.002;
        const sp = document.createElement("span");
        sp.className = "book-text-line book-text-space";
        sp.textContent = " ";
        sp.style.left = `${(x1 * 100).toFixed(4)}%`;
        sp.style.top = `${(y0 * 100).toFixed(4)}%`;
        sp.style.width = `${(gapW * 100).toFixed(4)}%`;
        sp.style.height = `${hPx.toFixed(2)}px`;
        sp.style.fontSize = `${fontSize.toFixed(2)}px`;
        frag.appendChild(sp);
      }
    }
  } else {
    lines.forEach((ln) => {
      const txt = String(ln.text || "");
      if (!txt) return;
      const wPx = Math.max(4, (ln.x1 - ln.x0) * slotW);
      const hPx = Math.max(8, (ln.y1 - ln.y0) * slotH);
      const fontSize = Math.max(7, Math.min(72, hPx * 0.88));
      const span = document.createElement("span");
      span.className = "book-text-line";
      span.textContent = txt + " ";
      span.style.left = `${(ln.x0 * 100).toFixed(3)}%`;
      span.style.top = `${(ln.y0 * 100).toFixed(3)}%`;
      span.style.fontSize = `${fontSize.toFixed(1)}px`;
      span.style.height = `${hPx.toFixed(1)}px`;
      if (ctx) {
        ctx.font = `${fontSize.toFixed(1)}px Arial, Helvetica, sans-serif`;
        const measured = ctx.measureText(txt).width;
        if (measured > 1) {
          const sx = clamp(wPx / measured, 0.35, 2.5);
          span.style.transform = `scaleX(${sx.toFixed(4)})`;
        }
      }
      frag.appendChild(span);
    });
  }

  layer.appendChild(frag);
  slot.dataset.textLoaded = "1";
  renderBookPageLinksLayer(slot, pageData);
  renderBookPageSearchLayer(slot);
  renderBookPageAnnotationsLayer(slot);
}

// ------------------------------------------------------------------------
// Book Highlights & Notes (PDF/DjVu Page Layer + EPUB/Chapter Marks)
// ------------------------------------------------------------------------
let pendingAnnotSelection = null;
let editingAnnotCtx = null; // { mode: "create"|"edit", ann, pending, color, anchorRect }
let bookAnnotPulseId = "";
let bookAnnotPulseTimer = null;

function closeBookAnnotBar() {
  pendingAnnotSelection = null;
  if (bookAnnotBar) bookAnnotBar.classList.add("hidden");
}

function closeBookAnnotEditor() {
  editingAnnotCtx = null;
  if (bookAnnotEditor) bookAnnotEditor.classList.add("hidden");
}

function closeBookNotesPanel() {
  if (bookNotesPanel) bookNotesPanel.classList.add("hidden");
  if (bookNotesToggleBtn) bookNotesToggleBtn.classList.remove("is-active");
}

function syncBookNotesBadge() {
  const count = (state.bookAnnotations || []).length;
  if (bookNotesToggleBtn) {
    bookNotesToggleBtn.dataset.tip = count ? `高亮与笔记 (${count})` : "高亮与笔记";
  }
  if (bookNotesTitle) {
    bookNotesTitle.textContent = count ? `高亮与笔记 (${count})` : "高亮与笔记";
  }
}

function positionBookFloatingBox(boxEl, anchorRect, estW, estH, preferAbove = true) {
  if (!boxEl || !bookReaderStage || !anchorRect) return;
  const sr = bookReaderStage.getBoundingClientRect();
  const w = Math.min(estW, Math.max(200, sr.width - 28));
  const centerX = (anchorRect.left + anchorRect.right) * 0.5 - sr.left;
  const left = clamp(centerX - w * 0.5, 14, Math.max(14, sr.width - w - 14));

  const relTop = anchorRect.top - sr.top;
  const relBot = anchorRect.bottom - sr.top;
  let top;
  if (preferAbove && relTop >= estH + 54) {
    top = relTop - estH - 8;
  } else if (sr.height - relBot >= estH + 14) {
    top = relBot + 8;
  } else {
    top = clamp(relTop - estH - 8, 50, Math.max(50, sr.height - estH - 12));
  }
  boxEl.style.left = `${Math.round(left)}px`;
  boxEl.style.top = `${Math.round(top)}px`;
}

function mergeNormalizedRects(rects) {
  if (!rects.length) return [];
  const sorted = rects
    .filter((r) => r[2] > r[0] + 0.001 && r[3] > r[1] + 0.002)
    .sort((a, b) => (Math.abs(a[1] - b[1]) < 0.008 ? a[0] - b[0] : a[1] - b[1]));
  const out = [];
  for (const r of sorted) {
    const prev = out[out.length - 1];
    if (
      prev &&
      Math.abs(prev[1] - r[1]) < 0.01 &&
      Math.abs(prev[3] - r[3]) < 0.01 &&
      r[0] <= prev[2] + 0.018
    ) {
      prev[0] = Math.min(prev[0], r[0]);
      prev[1] = Math.min(prev[1], r[1]);
      prev[2] = Math.max(prev[2], r[2]);
      prev[3] = Math.max(prev[3], r[3]);
    } else {
      out.push([...r]);
    }
  }
  return out.map((r) => r.map((v) => Number(v.toFixed(5))));
}

function getEpubBlockElements() {
  if (!bookEpubBodyHtml) return [];
  return Array.from(bookEpubBodyHtml.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, figcaption"));
}

function getCharOffsetInElement(containerEl, node, offset) {
  try {
    const r = document.createRange();
    r.selectNodeContents(containerEl);
    r.setEnd(node, offset);
    return r.toString().length;
  } catch (_) {
    return 0;
  }
}

function captureBookSelectionForAnnotation(sel) {
  const bk = state.activeBook;
  if (!bk || !sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (!text) return null;
  const range = sel.getRangeAt(0);
  const anchorRect = range.getBoundingClientRect();
  if (!anchorRect || (anchorRect.width < 2 && anchorRect.height < 2)) return null;

  // 1. Chapter-based book (EPUB / FB2 / MOBI / AZW)
  if (isChapterBook(bk)) {
    if (state.bookShowTranslated || !bookEpubBodyHtml) return null;
    if (!bookEpubBodyHtml.contains(range.startContainer) || !bookEpubBodyHtml.contains(range.endContainer)) {
      return null;
    }
    const blocks = getEpubBlockElements();
    const findBlockIdx = (n) => {
      let cur = n.nodeType === 1 ? n : n.parentElement;
      while (cur && cur !== bookEpubBodyHtml) {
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
      kind: "chapter",
      chapter_idx: state.bookCurrentChapter,
      chapter_title: (state.bookChapterData && state.bookChapterData.title) || `第 ${state.bookCurrentChapter + 1} 章`,
      block_idx: b0,
      end_block_idx: b1,
      start_offset: Math.max(0, startOff),
      end_offset: Math.max(0, endOff),
      text,
      anchorRect,
    };
  }

  // 2. Page-based book (PDF / DjVu)
  const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const slot = startEl && startEl.closest ? startEl.closest(".book-page-slot") : null;
  if (!slot) return null;
  const page = parseInt(slot.dataset.page || "0", 10);
  if (!page) return null;
  const sr = slot.getBoundingClientRect();
  if (!sr || sr.width < 10 || sr.height < 10) return null;

  const rawRects = Array.from(range.getClientRects())
    .filter((r) => r.width >= 2 && r.height >= 4)
    .map((r) => [
      clamp((r.left - sr.left) / sr.width, 0, 1),
      clamp((r.top - sr.top) / sr.height, 0, 1),
      clamp((r.right - sr.left) / sr.width, 0, 1),
      clamp((r.bottom - sr.top) / sr.height, 0, 1),
    ]);
  const merged = mergeNormalizedRects(rawRects);
  if (!merged.length) return null;

  return {
    kind: "page",
    page,
    rects: merged,
    text,
    anchorRect,
  };
}

function showBookAnnotBarForSelection(sel) {
  if (!bookAnnotBar) return;
  const captured = captureBookSelectionForAnnotation(sel);
  if (!captured) {
    closeBookAnnotBar();
    return;
  }
  pendingAnnotSelection = captured;
  bookAnnotBar.classList.remove("hidden");
  positionBookFloatingBox(bookAnnotBar, captured.anchorRect, 206, 36, true);
}

function getBookAnnotationDisplayRects(ann, useZh) {
  if (!ann) return [];
  const annVar = String(ann.variant || "orig").toLowerCase();
  if (useZh) {
    if (annVar === "zh") return Array.isArray(ann.rects) ? ann.rects : [];
    return Array.isArray(ann.zh_rects) ? ann.zh_rects : [];
  }
  if (annVar === "zh") return [];
  return Array.isArray(ann.rects) ? ann.rects : [];
}

function renderBookPageAnnotationsLayer(slot) {
  if (!slot) return;
  const layer = slot.querySelector(".book-annot-layer");
  const pinLayer = slot.querySelector(".book-annot-pin-layer");
  if (!layer) return;
  const bk = state.activeBook;
  const pg = parseInt(slot.dataset.page || "0", 10);
  const useZh = Boolean(bk && isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
  const items = (state.bookAnnotations || []).filter((a) => a.kind === "page" && a.page === pg);
  layer.innerHTML = "";
  if (pinLayer) pinLayer.innerHTML = "";
  if (!items.length) return;

  const frag = document.createDocumentFragment();
  items.forEach((ann) => {
    const color = ann.color || "yellow";
    const hasNote = Boolean(ann.note && ann.note.trim());
    const isPulse = ann.id === bookAnnotPulseId;
    const rects = getBookAnnotationDisplayRects(ann, useZh);
    rects.forEach((r) => {
      const [x0, y0, x1, y1] = r || [0, 0, 0, 0];
      if (x1 <= x0 || y1 <= y0) return;
      const box = document.createElement("div");
      box.className = `book-annot-box hl-${color}${hasNote ? " has-note" : ""}${isPulse ? " is-pulse" : ""}`;
      box.style.left = `${(x0 * 100).toFixed(3)}%`;
      box.style.top = `${(y0 * 100).toFixed(3)}%`;
      box.style.width = `${Math.max(0.4, (x1 - x0) * 100).toFixed(3)}%`;
      box.style.height = `${Math.max(0.6, (y1 - y0) * 100).toFixed(3)}%`;
      frag.appendChild(box);
    });
  });

  layer.appendChild(frag);
}

function refreshAllBookPageAnnotations() {
  if (!bookPagesStack) return;
  bookPagesStack.querySelectorAll(".book-page-slot").forEach((slot) => {
    renderBookPageAnnotationsLayer(slot);
  });
}

function wrapBlockCharRange(blockEl, startOff, endOff, ann, pulseId = bookAnnotPulseId) {
  if (!blockEl || endOff <= startOff) return false;
  const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
  const segments = [];
  let pos = 0;
  let node;
  while ((node = walker.nextNode())) {
    const len = node.nodeValue ? node.nodeValue.length : 0;
    const nStart = pos;
    const nEnd = pos + len;
    pos = nEnd;
    if (nEnd <= startOff || nStart >= endOff) continue;
    // Avoid double-wrapping inside an existing mark with same ann id
    if (node.parentElement && node.parentElement.closest && node.parentElement.closest(`mark.book-epub-hl[data-ann-id="${ann.id}"]`)) {
      continue;
    }
    segments.push({
      node,
      s: Math.max(0, startOff - nStart),
      e: Math.min(len, endOff - nStart),
    });
  }
  if (!segments.length) return false;
  // Wrap from end to start so DOM splits don't invalidate earlier nodes
  for (let i = segments.length - 1; i >= 0; i--) {
    const { node: tn, s, e } = segments[i];
    if (e <= s) continue;
    try {
      const r = document.createRange();
      r.setStart(tn, s);
      r.setEnd(tn, e);
      const mark = document.createElement("mark");
      mark.className = `book-epub-hl hl-${ann.color || "yellow"}${ann.note ? " has-note" : ""}${ann.id === pulseId ? " is-pulse" : ""}`;
      mark.dataset.annId = ann.id;
      if (ann.note) mark.title = ann.note;
      r.surroundContents(mark);
    } catch (_) { }
  }
  return true;
}

function renderBookChapterAnnotations() {
  const bk = state.activeBook;
  if (!bk || !isChapterBook(bk) || !bookEpubBodyHtml || state.bookShowTranslated) return;
  // Unwrap any previously injected highlight marks cleanly before re-applying
  bookEpubBodyHtml.querySelectorAll("mark.book-epub-hl").forEach((m) => {
    const parent = m.parentNode;
    if (!parent) return;
    while (m.firstChild) parent.insertBefore(m.firstChild, m);
    parent.removeChild(m);
    parent.normalize();
  });

  const items = (state.bookAnnotations || []).filter(
    (a) => a.kind === "chapter" && Number(a.chapter_idx) === state.bookCurrentChapter
  );
  if (!items.length) return;
  const blocks = getEpubBlockElements();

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
      wrapBlockCharRange(blk, s, e, ann);
    } else {
      for (let bi = b0; bi <= Math.min(b1, blocks.length - 1); bi++) {
        const blk = blocks[bi];
        const len = (blk.textContent || "").length;
        const s = bi === b0 ? Number(ann.start_offset || 0) : 0;
        const e = bi === b1 ? Number(ann.end_offset || len) : len;
        wrapBlockCharRange(blk, s, e, ann);
      }
    }
  });
}

function refreshAllBookAnnotationsUi() {
  syncBookNotesBadge();
  const bk = state.activeBook;
  if (bk && isChapterBook(bk)) {
    renderBookChapterAnnotations();
  } else {
    refreshAllBookPageAnnotations();
  }
  renderBookNotesPanel();
}

function syncAnnotEditorColors(color) {
  if (!bookAnnotEditor) return;
  bookAnnotEditor.querySelectorAll("[data-ed-color]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.edColor === color);
  });
  if (bookAnnotQuote) {
    bookAnnotQuote.className = `book-annot-quote hl-${color}`;
  }
}

function openBookAnnotEditorForCreate(pending) {
  if (!pending || !bookAnnotEditor) return;
  closeBookAnnotBar();
  const color = state.bookLastHighlightColor || "yellow";
  editingAnnotCtx = { mode: "create", ann: null, pending, color, anchorRect: pending.anchorRect };
  syncAnnotEditorColors(color);
  if (bookAnnotQuote) bookAnnotQuote.textContent = pending.text || "";
  if (bookAnnotTextarea) bookAnnotTextarea.value = "";
  if (bookAnnotDeleteBtn) bookAnnotDeleteBtn.classList.add("hidden");
  if (bookAnnotSaveBtn) bookAnnotSaveBtn.textContent = "保存高亮与笔记";
  bookAnnotEditor.classList.remove("hidden");
  positionBookFloatingBox(bookAnnotEditor, pending.anchorRect, 350, 235, false);
  if (bookAnnotTextarea) setTimeout(() => bookAnnotTextarea.focus(), 25);
}

function openBookAnnotEditorForExisting(ann, anchorRect) {
  if (!ann || !bookAnnotEditor) return;
  closeBookAnnotBar();
  const color = ann.color || "yellow";
  editingAnnotCtx = { mode: "edit", ann, pending: null, color, anchorRect };
  syncAnnotEditorColors(color);
  if (bookAnnotQuote) bookAnnotQuote.textContent = ann.text || "";
  if (bookAnnotTextarea) bookAnnotTextarea.value = ann.note || "";
  if (bookAnnotDeleteBtn) bookAnnotDeleteBtn.classList.remove("hidden");
  if (bookAnnotSaveBtn) bookAnnotSaveBtn.textContent = "保存笔记";
  bookAnnotEditor.classList.remove("hidden");
  positionBookFloatingBox(bookAnnotEditor, anchorRect, 350, 235, false);
  if (bookAnnotTextarea) setTimeout(() => bookAnnotTextarea.focus(), 25);
}

async function createBookAnnotationQuick(pending, color, noteText = "") {
  const bk = state.activeBook;
  if (!bk || !pending) return null;
  state.bookLastHighlightColor = color || "yellow";
  const body = {
    kind: pending.kind,
    text: pending.text,
    color: state.bookLastHighlightColor,
    note: (noteText || "").trim(),
  };
  if (pending.kind === "page") {
    body.page = pending.page;
    body.rects = pending.rects;
    body.variant = (isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pending.page)) ? "zh" : "orig";
  } else {
    body.chapter_idx = pending.chapter_idx;
    body.chapter_title = pending.chapter_title || "";
    body.block_idx = pending.block_idx;
    body.end_block_idx = pending.end_block_idx;
    body.start_offset = pending.start_offset;
    body.end_offset = pending.end_offset;
  }
  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/annotations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (data.item) {
      state.bookAnnotations = [...(state.bookAnnotations || []), data.item];
      if (typeof data.export_ready === "boolean") bk.translated_export_ready = data.export_ready;
      if (data.modified_rel_path) bk.modified_rel_path = data.modified_rel_path;
      updateBookExportButton();
      refreshAllBookAnnotationsUi();
      try {
        const s = window.getSelection();
        if (s) s.removeAllRanges();
      } catch (_) { }
      return data.item;
    }
  } catch (err) {
    showToast("保存高亮失败: " + (err.message || err), true);
  }
  return null;
}

async function updateExistingBookAnnotation(annId, patch) {
  const bk = state.activeBook;
  if (!bk || !annId) return null;
  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/annotations/${encodeURIComponent(annId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (data.item) {
      state.bookAnnotations = (state.bookAnnotations || []).map((a) => (a.id === annId ? data.item : a));
      if (typeof data.export_ready === "boolean") bk.translated_export_ready = data.export_ready;
      if (data.modified_rel_path) bk.modified_rel_path = data.modified_rel_path;
      updateBookExportButton();
      refreshAllBookAnnotationsUi();
      return data.item;
    }
  } catch (err) {
    showToast("更新标注失败: " + (err.message || err), true);
  }
  return null;
}

async function deleteExistingBookAnnotation(annId) {
  const bk = state.activeBook;
  if (!bk || !annId) return;
  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/annotations/${encodeURIComponent(annId)}`, {
      method: "DELETE",
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    state.bookAnnotations = (state.bookAnnotations || []).filter((a) => a.id !== annId);
    if (typeof data.export_ready === "boolean") bk.translated_export_ready = data.export_ready;
    if (data.modified_rel_path) bk.modified_rel_path = data.modified_rel_path;
    closeBookAnnotEditor();
    updateBookExportButton();
    refreshAllBookAnnotationsUi();
    showToast("已删除标注");
  } catch (err) {
    showToast("删除标注失败: " + (err.message || err), true);
  }
}

async function loadBookAnnotations(bookId) {
  state.bookAnnotations = [];
  syncBookNotesBadge();
  if (!bookId) return;
  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bookId)}/annotations`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (!state.activeBook || state.activeBook.id !== bookId) return;
    state.bookAnnotations = Array.isArray(data.items) ? data.items : [];
    refreshAllBookAnnotationsUi();
  } catch (_) { }
}

function pulseBookAnnotation(annId) {
  bookAnnotPulseId = annId;
  refreshAllBookAnnotationsUi();
  clearTimeout(bookAnnotPulseTimer);
  bookAnnotPulseTimer = setTimeout(() => {
    bookAnnotPulseId = "";
    refreshAllBookAnnotationsUi();
  }, 1800);
}

async function jumpToBookAnnotation(ann) {
  const bk = state.activeBook;
  if (!bk || !ann) return;
  if (ann.kind === "page") {
    pushBookJumpOrigin();
    const pg = Number(ann.page || 1);
    const isPgZh = Boolean(isInPlacePdfBook(bk) && isBookPageTranslated(bk, pg));
    const annVar = String(ann.variant || "orig").toLowerCase();
    if (isPgZh && annVar === "zh" && !state.bookShowTranslated) {
      state.bookShowTranslated = true;
      applyBookTranslatedView();
    } else if (isPgZh && state.bookShowTranslated && annVar !== "zh" && !(Array.isArray(ann.zh_rects) && ann.zh_rects.length)) {
      state.bookShowTranslated = false;
      applyBookTranslatedView();
    }
    const useZh = Boolean(isPgZh && state.bookShowTranslated);
    const dispRects = getBookAnnotationDisplayRects(ann, useZh);
    const firstR = dispRects.length ? dispRects[0] : (Array.isArray(ann.rects) && ann.rects.length ? ann.rects[0] : null);
    const targetOff = firstR ? clamp(Number(firstR[1] || 0) - 0.22, 0, 0.92) : 0;
    scrollToBookPage(pg, false, targetOff);
    pulseBookAnnotation(ann.id);
  } else if (ann.kind === "chapter") {
    const chIdx = Number(ann.chapter_idx || 0);
    if (state.bookCurrentChapter !== chIdx) {
      await openBookEpubChapter(chIdx, "", { block_idx: Number(ann.block_idx || 0), block_offset: 0 });
    } else {
      const blocks = getEpubBlockElements();
      const blk = blocks[Number(ann.block_idx || 0)];
      if (blk && bookReaderScroll) {
        const sr = bookReaderScroll.getBoundingClientRect();
        const tr = blk.getBoundingClientRect();
        bookReaderScroll.scrollTop = Math.max(0, tr.top - sr.top + bookReaderScroll.scrollTop - 80);
      }
    }
    pulseBookAnnotation(ann.id);
  }
}

function renderBookNotesPanel() {
  if (!bookNotesList) return;
  const f = state.bookNotesFilter || "all";
  if (bookNotesFilterRow) {
    bookNotesFilterRow.querySelectorAll("[data-nf]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.nf === f);
    });
  }
  const items = (state.bookAnnotations || []).filter((ann) => {
    if (f === "note") return Boolean(ann.note && ann.note.trim());
    if (f !== "all") return ann.color === f;
    return true;
  });
  if (!items.length) {
    bookNotesList.innerHTML = `<div class="book-search-empty">${(state.bookAnnotations || []).length ? "该筛选条件下暂无标注" : "选中书中任意文字即可添加彩色高亮与笔记"}</div>`;
    return;
  }
  const frag = document.createDocumentFragment();
  items.forEach((ann) => {
    const card = document.createElement("div");
    card.className = `book-note-card hl-${ann.color || "yellow"}`;
    const locText = ann.kind === "page"
      ? `P.${ann.page}`
      : (ann.chapter_title || `第 ${(ann.chapter_idx || 0) + 1} 章`);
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
      jumpToBookAnnotation(ann);
    });
    const editBtn = card.querySelector(".book-note-mini-btn.edit");
    if (editBtn) {
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openBookAnnotEditorForExisting(ann, card.getBoundingClientRect());
      });
    }
    const delBtn = card.querySelector(".book-note-mini-btn.del");
    if (delBtn) {
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteExistingBookAnnotation(ann.id);
      });
    }
    frag.appendChild(card);
  });
  bookNotesList.innerHTML = "";
  bookNotesList.appendChild(frag);
}

async function desktopSaveTextFile(filename, content) {
  if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.save_text_file === "function") {
    try {
      const res = await window.pywebview.api.save_text_file(filename, content);
      if (res && res.saved) showToast(`已导出：${filename}`);
      return true;
    } catch (err) {
      showToast("导出失败: " + (err && err.message ? err.message : err), true);
      return true;
    }
  }
  return false;
}

async function desktopSaveUrlFile(urlPath, suggestedName = "") {
  if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.save_url_file === "function") {
    try {
      const res = await window.pywebview.api.save_url_file(urlPath, suggestedName);
      if (res && res.saved) showToast("文件已保存");
      return true;
    } catch (err) {
      showToast("下载失败: " + (err && err.message ? err.message : err), true);
      return true;
    }
  }
  return false;
}

async function exportBookNotesMarkdown() {
  const bk = state.activeBook;
  const items = state.bookAnnotations || [];
  if (!bk || !items.length) {
    showToast("当前书籍还没有高亮或笔记可导出", true);
    return;
  }
  const colorName = { yellow: "暖黄", green: "翠绿", blue: "天蓝", pink: "珊瑚粉", purple: "淡紫" };
  const lines = [`# ${bk.title || bk.id} — 阅读高亮与笔记`, ""];
  items.forEach((ann, idx) => {
    const loc = ann.kind === "page" ? `第 ${ann.page} 页` : (ann.chapter_title || `第 ${(ann.chapter_idx || 0) + 1} 章`);
    const cLbl = colorName[ann.color] || ann.color || "暖黄";
    lines.push(`## ${idx + 1}. ${loc}（${cLbl}）`);
    lines.push(`> ${ann.text || ""}`);
    if (ann.note) {
      lines.push("");
      lines.push(ann.note);
    }
    lines.push("");
  });
  const safeTitle = (bk.title || bk.id).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 60);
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
// PDF Full-Text Search & Smart-Jump Internal Link / Citation Preview
// ------------------------------------------------------------------------
const bookRefResolveCache = new Map();
let bookSearchReqSeq = 0;
let bookLinkPreviewSeq = 0;

function syncBookJumpBackUi() {
  if (!bookJumpBackBtn) return;
  const hist = state.bookJumpHistory || [];
  if (!hist.length || !state.activeBook || isChapterBook(state.activeBook)) {
    bookJumpBackBtn.classList.add("hidden");
    return;
  }
  const prev = hist[hist.length - 1];
  const tip = `返回第 ${prev.page} 页`;
  bookJumpBackBtn.dataset.tip = tip;
  bookJumpBackBtn.setAttribute("aria-label", tip);
  bookJumpBackBtn.classList.remove("hidden");
}

function pushBookJumpOrigin() {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk)) return;
  const pos = captureCurrentBookPosition();
  if (!pos || !pos.page) return;
  const hist = state.bookJumpHistory || [];
  const last = hist[hist.length - 1];
  if (!last || last.page !== pos.page || Math.abs((last.page_offset_ratio || 0) - (pos.page_offset_ratio || 0)) > 0.05) {
    hist.push({ page: pos.page, page_offset_ratio: pos.page_offset_ratio || 0 });
    if (hist.length > 20) hist.shift();
    state.bookJumpHistory = hist;
  }
  syncBookJumpBackUi();
}

function renderBookPageSearchLayer(slot) {
  if (!slot) return;
  const layer = slot.querySelector(".book-search-layer");
  if (!layer) return;
  const pg = parseInt(slot.dataset.page || "0", 10);
  const hits = state.bookSearchHits || [];
  if (!pg || !hits.length) {
    if (layer.childElementCount) layer.innerHTML = "";
    return;
  }
  const pageHits = hits.filter((h) => h.page === pg);
  layer.innerHTML = "";
  if (!pageHits.length) return;
  const frag = document.createDocumentFragment();
  pageHits.forEach((h) => {
    const rectList = Array.isArray(h.rects) && h.rects.length ? h.rects : (h.rect ? [h.rect] : []);
    rectList.forEach((r) => {
      const [x0, y0, x1, y1] = r || [0, 0, 0, 0];
      if (x1 <= x0 || y1 <= y0) return;
      const box = document.createElement("div");
      box.className = `book-search-hit${h.index === state.bookSearchActiveIdx ? " is-active" : ""}`;
      box.style.left = `${(x0 * 100).toFixed(3)}%`;
      box.style.top = `${(y0 * 100).toFixed(3)}%`;
      box.style.width = `${Math.max(0.4, (x1 - x0) * 100).toFixed(3)}%`;
      box.style.height = `${Math.max(0.6, (y1 - y0) * 100).toFixed(3)}%`;
      frag.appendChild(box);
    });
  });
  layer.appendChild(frag);
}

function refreshAllBookSearchLayers() {
  if (!bookPagesStack) return;
  bookPagesStack.querySelectorAll(".book-page-slot").forEach((slot) => {
    renderBookPageSearchLayer(slot);
  });
}

function highlightSearchSnippetHtml(snippet, matchTerm) {
  const safeSnip = escapeHtml(snippet || "");
  const term = escapeHtml((matchTerm || "").trim());
  if (!term) return safeSnip;
  const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const flags = state.bookSearchCase ? "g" : "gi";
  try {
    return safeSnip.replace(new RegExp(`(${escapedTerm})`, flags), "<mark>$1</mark>");
  } catch (_) {
    return safeSnip;
  }
}

function syncBookSearchOptionButtons() {
  if (bookSearchCaseBtn) {
    bookSearchCaseBtn.classList.toggle("is-active", state.bookSearchCase);
    bookSearchCaseBtn.setAttribute("aria-pressed", String(state.bookSearchCase));
  }
  if (bookSearchWordBtn) {
    bookSearchWordBtn.classList.toggle("is-active", state.bookSearchWholeWord);
    bookSearchWordBtn.setAttribute("aria-pressed", String(state.bookSearchWholeWord));
  }
  if (bookSearchWildcardBtn) {
    bookSearchWildcardBtn.classList.toggle("is-active", state.bookSearchWildcard);
    bookSearchWildcardBtn.setAttribute("aria-pressed", String(state.bookSearchWildcard));
  }
  if (bookSearchInput) {
    bookSearchInput.placeholder = state.bookSearchWildcard
      ? "支持 *（任意字符）和 ?（单字符），如 agent*…"
      : "搜索 PDF 正文关键词…";
  }
}

function renderBookSearchUi() {
  const hits = state.bookSearchHits || [];
  const active = state.bookSearchActiveIdx;
  if (bookSearchCount) {
    if (state.bookSearchLoading) {
      bookSearchCount.textContent = "搜索中…";
    } else if (!state.bookSearchQuery) {
      bookSearchCount.textContent = "";
    } else if (!hits.length) {
      bookSearchCount.textContent = "0 处";
    } else {
      bookSearchCount.textContent = `${active >= 0 ? active + 1 : 0} / ${hits.length}`;
    }
  }
  if (bookSearchPrevBtn) bookSearchPrevBtn.disabled = !hits.length;
  if (bookSearchNextBtn) bookSearchNextBtn.disabled = !hits.length;

  if (!bookSearchResults) return;
  if (!state.bookSearchQuery) {
    bookSearchResults.classList.add("hidden");
    bookSearchResults.innerHTML = "";
    return;
  }
  bookSearchResults.classList.remove("hidden");
  if (state.bookSearchLoading) {
    bookSearchResults.innerHTML = `<div class="book-search-empty">正在检索全书正文…</div>`;
    return;
  }
  if (!hits.length) {
    bookSearchResults.innerHTML = `<div class="book-search-empty">未在正文中找到「${escapeHtml(state.bookSearchQuery)}」</div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  hits.forEach((h, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `book-search-item${i === active ? " is-active" : ""}`;
    btn.dataset.hitIdx = String(i);
    btn.innerHTML = `
      <span class="book-search-pg">P.${h.page}</span>
      <span class="book-search-snip">${highlightSearchSnippetHtml(h.snippet, h.match_text || state.bookSearchQuery)}</span>
    `;
    frag.appendChild(btn);
  });
  bookSearchResults.innerHTML = "";
  bookSearchResults.appendChild(frag);
  const activeEl = bookSearchResults.querySelector(".book-search-item.is-active");
  if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
}

function jumpToBookSearchHit(idx, recordOrigin = false) {
  const hits = state.bookSearchHits || [];
  if (!hits.length) return;
  const normIdx = ((idx % hits.length) + hits.length) % hits.length;
  const hit = hits[normIdx];
  if (recordOrigin) pushBookJumpOrigin();
  state.bookSearchActiveIdx = normIdx;
  const y0 = Array.isArray(hit.rect) ? Number(hit.rect[1] || 0) : 0;
  const targetOffset = clamp(y0 - 0.25, 0, 0.92);
  scrollToBookPage(hit.page, false, targetOffset);
  refreshAllBookSearchLayers();
  renderBookSearchUi();
}

async function runBookPdfSearch(rawQuery) {
  const bk = state.activeBook;
  if (!bk || !isInPlacePdfBook(bk)) return;
  const q = String(rawQuery || "").trim();
  if (!q) {
    state.bookSearchQuery = "";
    state.bookSearchHits = [];
    state.bookSearchActiveIdx = -1;
    state.bookSearchLoading = false;
    refreshAllBookSearchLayers();
    renderBookSearchUi();
    return;
  }
  const seq = ++bookSearchReqSeq;
  state.bookSearchQuery = q;
  state.bookSearchLoading = true;
  state.bookSearchHits = [];
  state.bookSearchActiveIdx = -1;
  renderBookSearchUi();

  try {
    const variant = state.bookShowTranslated && bk.translated_export_ready ? "zh" : "orig";
    const qs = new URLSearchParams({
      q,
      variant,
      case: state.bookSearchCase ? "1" : "0",
      whole: state.bookSearchWholeWord ? "1" : "0",
      wildcard: state.bookSearchWildcard ? "1" : "0",
    });
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/search?${qs.toString()}`);
    const data = await resp.json().catch(() => ({}));
    if (seq !== bookSearchReqSeq) return;
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    state.bookSearchLoading = false;
    state.bookSearchHits = Array.isArray(data.hits) ? data.hits : [];
    if (state.bookSearchHits.length) {
      // Start from first hit on or after current page
      const firstAhead = state.bookSearchHits.findIndex((h) => h.page >= state.bookCurrentPage);
      jumpToBookSearchHit(firstAhead >= 0 ? firstAhead : 0, true);
    } else {
      state.bookSearchActiveIdx = -1;
      refreshAllBookSearchLayers();
      renderBookSearchUi();
    }
  } catch (err) {
    if (seq !== bookSearchReqSeq) return;
    state.bookSearchLoading = false;
    renderBookSearchUi();
    showToast("全文搜索失败: " + (err.message || err), true);
  }
}

function openBookSearch() {
  const bk = state.activeBook;
  if (!bk || !isInPlacePdfBook(bk) || !bookSearchPanel) return;
  bookSearchPanel.classList.remove("hidden");
  if (bookSearchToggleBtn) bookSearchToggleBtn.classList.add("is-active");
  if (bookSearchInput) {
    bookSearchInput.focus();
    bookSearchInput.select();
  }
}

function closeBookSearch(clearHighlights = true) {
  bookSearchReqSeq++;
  if (bookSearchPanel) bookSearchPanel.classList.add("hidden");
  if (bookSearchToggleBtn) bookSearchToggleBtn.classList.remove("is-active");
  if (clearHighlights) {
    state.bookSearchQuery = "";
    state.bookSearchHits = [];
    state.bookSearchActiveIdx = -1;
    state.bookSearchLoading = false;
    if (bookSearchInput) bookSearchInput.value = "";
    refreshAllBookSearchLayers();
    renderBookSearchUi();
  }
}

function closeBookLinkPopover() {
  bookLinkPreviewSeq++;
  state.bookLinkPreview = null;
  if (bookLinkPopover) bookLinkPopover.classList.add("hidden");
  if (bookLinkPopImg) {
    bookLinkPopImg.classList.add("hidden");
    bookLinkPopImg.removeAttribute("src");
  }
  if (bookLinkPopStatus) {
    bookLinkPopStatus.classList.add("hidden");
    bookLinkPopStatus.textContent = "";
  }
}

function positionBookLinkPopover(anchorRect) {
  if (!bookLinkPopover || !bookReaderStage || !anchorRect) return;
  const stageRect = bookReaderStage.getBoundingClientRect();
  const popW = Math.min(560, Math.max(280, stageRect.width - 32));
  const popEstH = 340;
  const relLeft = anchorRect.left - stageRect.left;
  const relTop = anchorRect.top - stageRect.top;
  const relBottom = anchorRect.bottom - stageRect.top;

  let left = relLeft - popW * 0.25;
  left = clamp(left, 14, Math.max(14, stageRect.width - popW - 14));

  let top;
  if (stageRect.height - relBottom >= popEstH + 16) {
    top = relBottom + 10;
  } else if (relTop >= popEstH + 68) {
    top = Math.max(58, relTop - popEstH - 10);
  } else {
    top = clamp(relBottom + 10, 58, Math.max(58, stageRect.height - 260));
  }

  bookLinkPopover.style.left = `${Math.round(left)}px`;
  bookLinkPopover.style.top = `${Math.round(top)}px`;
}

function loadBookLinkPreviewImage(previewInfo) {
  if (!previewInfo || !bookLinkPopImg || !bookLinkPopStatus) return;
  const theme = state.readerTheme === "dark" ? "dark" : "light";
  const dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
  const reqW = clamp(Math.round(560 * dpr), 800, 1800);
  const url = `/api/books/${encodeURIComponent(previewInfo.bookId)}/preview?page=${previewInfo.page}&y=${previewInfo.y.toFixed(4)}&theme=${theme}&variant=${previewInfo.variant || "orig"}&w=${reqW}`;

  if (bookLinkPopTitle) bookLinkPopTitle.textContent = previewInfo.label || `第 ${previewInfo.page} 页`;
  if (bookLinkPopJumpBtn) {
    bookLinkPopJumpBtn.textContent = `跳至第 ${previewInfo.page} 页 ↗`;
    bookLinkPopJumpBtn.classList.remove("hidden");
  }
  bookLinkPopStatus.textContent = "正在渲染预览…";
  bookLinkPopStatus.classList.remove("hidden");
  bookLinkPopImg.classList.add("hidden");

  const seq = ++bookLinkPreviewSeq;
  const pre = new Image();
  pre.onload = () => {
    if (seq !== bookLinkPreviewSeq) return;
    bookLinkPopImg.src = url;
    bookLinkPopStatus.classList.add("hidden");
    bookLinkPopImg.classList.remove("hidden");
  };
  pre.onerror = () => {
    if (seq !== bookLinkPreviewSeq) return;
    bookLinkPopStatus.textContent = "渲染目标页预览失败";
    bookLinkPopStatus.classList.remove("hidden");
    bookLinkPopImg.classList.add("hidden");
  };
  pre.src = url;
}

async function openBookLinkPreview(linkObj, anchorRect, fromPage) {
  const bk = state.activeBook;
  if (!bk || !linkObj || !bookLinkPopover) return;

  if (linkObj.kind === "uri" && linkObj.uri) {
    window.open(linkObj.uri, "_blank", "noopener,noreferrer");
    return;
  }

  const useZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && bk.translated_export_ready);
  const variant = useZh ? "zh" : "orig";

  positionBookLinkPopover(anchorRect);
  bookLinkPopover.classList.remove("hidden");

  if (linkObj.kind === "goto" && linkObj.target_page) {
    const info = {
      bookId: bk.id,
      page: Number(linkObj.target_page),
      y: clamp(Number(linkObj.target_y || 0), 0, 0.96),
      label: linkObj.label || `第 ${linkObj.target_page} 页`,
      variant,
    };
    state.bookLinkPreview = info;
    loadBookLinkPreviewImage(info);
    return;
  }

  if (linkObj.kind === "ref" && linkObj.ref) {
    const seq = ++bookLinkPreviewSeq;
    if (bookLinkPopTitle) bookLinkPopTitle.textContent = `解析引用 ${linkObj.ref}…`;
    if (bookLinkPopJumpBtn) bookLinkPopJumpBtn.classList.add("hidden");
    if (bookLinkPopImg) bookLinkPopImg.classList.add("hidden");
    if (bookLinkPopStatus) {
      bookLinkPopStatus.textContent = `正在定位 ${linkObj.ref}…`;
      bookLinkPopStatus.classList.remove("hidden");
    }

    const cacheKey = `${bk.id}|${linkObj.ref}|${fromPage}`;
    try {
      let resolved = bookRefResolveCache.get(cacheKey);
      if (!resolved) {
        const resp = await fetch(
          `/api/books/${encodeURIComponent(bk.id)}/resolve-ref?ref=${encodeURIComponent(linkObj.ref)}&from_page=${fromPage}`
        );
        resolved = await resp.json().catch(() => ({ found: false }));
        if (resp.ok && resolved && resolved.found) {
          bookRefResolveCache.set(cacheKey, resolved);
        }
      }
      if (seq !== bookLinkPreviewSeq) return;
      if (resolved && resolved.found && resolved.target_page) {
        const info = {
          bookId: bk.id,
          page: Number(resolved.target_page),
          y: clamp(Number(resolved.target_y || 0), 0, 0.96),
          label: resolved.label || `${linkObj.ref} · 第 ${resolved.target_page} 页`,
          variant,
        };
        state.bookLinkPreview = info;
        loadBookLinkPreviewImage(info);
      } else {
        state.bookLinkPreview = null;
        if (bookLinkPopTitle) bookLinkPopTitle.textContent = `引用 ${linkObj.ref}`;
        if (bookLinkPopStatus) {
          bookLinkPopStatus.textContent = (resolved && resolved.label) || `未在文中定位到「${linkObj.ref}」`;
          bookLinkPopStatus.classList.remove("hidden");
        }
      }
    } catch (err) {
      if (seq !== bookLinkPreviewSeq) return;
      if (bookLinkPopStatus) {
        bookLinkPopStatus.textContent = "解析引用失败：" + (err.message || err);
        bookLinkPopStatus.classList.remove("hidden");
      }
    }
  }
}

function renderBookPageLinksLayer(slot, pageData) {
  if (!slot) return;
  const layer = slot.querySelector(".book-link-layer");
  if (!layer) return;
  layer.innerHTML = "";
  const links = Array.isArray(pageData && pageData.links) ? pageData.links : [];
  if (!links.length) return;
  const pg = parseInt(slot.dataset.page || "1", 10);
  const frag = document.createDocumentFragment();
  links.forEach((lnk) => {
    const x0 = Number(lnk.x0 || 0);
    const y0 = Number(lnk.y0 || 0);
    const x1 = Number(lnk.x1 || 0);
    const y1 = Number(lnk.y1 || 0);
    if (x1 <= x0 || y1 <= y0) return;
    const el = document.createElement("div");
    el.className = `book-pdf-link${lnk.kind === "uri" ? " is-uri" : ""}`;
    el.style.left = `${(x0 * 100).toFixed(3)}%`;
    el.style.top = `${(y0 * 100).toFixed(3)}%`;
    el.style.width = `${Math.max(0.8, (x1 - x0) * 100).toFixed(3)}%`;
    el.style.height = `${Math.max(1.0, (y1 - y0) * 100).toFixed(3)}%`;
    el.title = lnk.kind === "uri"
      ? `打开外部链接: ${lnk.uri || ""}`
      : `点击浮窗预览：${lnk.label || ""}`;
    el.addEventListener("click", (e) => {
      // If user dragged a text selection across the link, let dictionary lookup handle it instead
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
      e.stopPropagation();
      openBookLinkPreview(lnk, el.getBoundingClientRect(), pg);
    });
    frag.appendChild(el);
  });
  layer.appendChild(frag);
}

async function ensureBookPageTextVariant(slot, useZh) {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk) || !slot) return;
  const pg = parseInt(slot.dataset.page || "0", 10);
  if (!pg) return;
  const cacheKey = useZh ? `${bk.id}:${pg}:zh` : `${bk.id}:${pg}`;
  if (state.bookPageTextCache.has(cacheKey)) {
    renderBookPageTextLayer(slot, state.bookPageTextCache.get(cacheKey));
    return;
  }
  try {
    const zhVer = useZh ? (bk._zhVer || 0) : 0;
    const qs = useZh ? `?variant=zh&v=${zhVer}` : "";
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/page/${pg}/text${qs}`, { cache: "no-store" });
    if (!resp.ok) return;
    const pData = await resp.json();
    state.bookPageTextCache.set(cacheKey, pData);
    if (state.activeBook && state.activeBook.id === bk.id) {
      if (pData && pData.annotations_updated) {
        await loadBookAnnotations(bk.id);
      }
      const stillZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
      if (stillZh === useZh) renderBookPageTextLayer(slot, pData);
    }
  } catch (_) { }
}

function refreshVisibleInPlacePdfTextLayers() {
  const bk = state.activeBook;
  if (!bk || !isInPlacePdfBook(bk) || !bookPagesStack || !bookReaderScroll) return;
  const viewTop = bookReaderScroll.scrollTop - 900;
  const viewBot = bookReaderScroll.scrollTop + bookReaderScroll.clientHeight + 900;
  bookPagesStack.querySelectorAll(".book-page-slot[data-hydrated='1']").forEach((slot) => {
    const top = slot.offsetTop;
    const bot = top + slot.offsetHeight;
    if (bot >= viewTop && top <= viewBot) {
      const pg = parseInt(slot.dataset.page || "0", 10);
      const useZh = Boolean(state.bookShowTranslated && isBookPageTranslated(bk, pg));
      ensureBookPageTextVariant(slot, useZh);
    }
  });
}

async function hydrateBookPageSlot(slot) {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk)) return;
  const pg = parseInt(slot.dataset.page || "0", 10);
  if (!pg) return;
  const wasHydrated = slot.dataset.hydrated === "1";
  slot.dataset.hydrated = "1";

  loadBookPageImage(slot, wasHydrated);
  renderBookPageAnnotationsLayer(slot);
  renderBookPageSearchLayer(slot);
  const useZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
  if (wasHydrated) {
    ensureBookPageTextVariant(slot, useZh);
    return;
  }

  const cacheKey = `${bk.id}:${pg}`;
  if (state.bookPageTextCache.has(cacheKey)) {
    if (useZh) {
      ensureBookPageTextVariant(slot, true);
    } else {
      renderBookPageTextLayer(slot, state.bookPageTextCache.get(cacheKey));
    }
    if (pg === state.bookCurrentPage) {
      renderBookAiSummary("");
      syncBookTranslateButton();
    }
    return;
  }

  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/page/${pg}/text`, { cache: "no-store" });
    if (!resp.ok) return;
    const pData = await resp.json();
    state.bookPageTextCache.set(cacheKey, pData);
    if (state.activeBook && state.activeBook.id === bk.id) {
      const nowZh = Boolean(isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
      if (nowZh) {
        ensureBookPageTextVariant(slot, true);
      } else {
        renderBookPageTextLayer(slot, pData);
      }
      if (pg === state.bookCurrentPage) {
        renderBookAiSummary("");
        syncBookTranslateButton();
      }
    }
  } catch (_) { }
}

function buildBookPagesStack(book) {
  if (!bookPagesStack) return;
  if (bookPageObserver) {
    bookPageObserver.disconnect();
    bookPageObserver = null;
  }
  bookPagesStack.innerHTML = "";
  const count = Math.max(1, Number(book.page_count || 1));
  const sizes = Array.isArray(book.page_sizes) ? book.page_sizes : [];
  const frag = document.createDocumentFragment();

  for (let p = 1; p <= count; p++) {
    const sz = sizes[p - 1];
    const w = sz && sz[0] > 0 ? sz[0] : 1600;
    const h = sz && sz[1] > 0 ? sz[1] : 2200;
    const slot = document.createElement("div");
    slot.className = "book-page-slot";
    slot.dataset.page = String(p);
    slot.style.aspectRatio = `${w} / ${h}`;
    slot.innerHTML = `
      <div class="book-page-placeholder">正在加载第 ${p} 页…</div>
      <img class="book-page-img" alt="Page ${p}" />
      <div class="book-annot-layer"></div>
      <div class="book-search-layer"></div>
      <div class="book-text-layer"></div>
      <div class="book-link-layer"></div>
      <div class="book-annot-pin-layer"></div>
      <span class="book-page-num-pill">${p} / ${count}</span>
    `;
    frag.appendChild(slot);
  }
  bookPagesStack.appendChild(frag);
  applyBookZoom({ preserveVertical: false });

  bookPageObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          hydrateBookPageSlot(en.target);
        }
      });
    },
    { root: bookReaderScroll, rootMargin: "900px 0px" }
  );
  bookPagesStack.querySelectorAll(".book-page-slot").forEach((s) => bookPageObserver.observe(s));
}

function scrollToBookPage(pageNum, smooth = false, pageOffsetRatio = 0) {
  const bk = state.activeBook;
  if (!bk || isChapterBook(bk) || !bookPagesStack || !bookReaderScroll) return;
  const total = Math.max(1, bk.page_count || 1);
  const target = clamp(Math.round(pageNum), 1, total);
  if (state.bookShowTranslated && !isInPlacePdfBook(bk)) {
    state.bookShowTranslated = false;
    if (bookPagesStack) bookPagesStack.classList.remove("hidden");
    if (bookPageZhPaper) bookPageZhPaper.classList.add("hidden");
  }
  state.bookCurrentPage = target;
  const slot = bookPagesStack.querySelector(`.book-page-slot[data-page="${target}"]`);
  if (slot) {
    hydrateBookPageSlot(slot);
    const offsetFrac = clamp(Number(pageOffsetRatio || 0), 0, 0.999);
    const top = offsetFrac > 0.001
      ? Math.max(0, Math.round(slot.offsetTop + offsetFrac * slot.offsetHeight))
      : Math.max(0, slot.offsetTop - 12);
    if (smooth) {
      bookReaderScroll.scrollTo({ top, behavior: "smooth" });
    } else {
      bookReaderScroll.scrollTop = top;
    }
  }
  updateBookToolbarAndInfo();
  highlightActiveBookToc();
  if (!state.bookRestoringPos) scheduleSaveBookProgress();
}

async function openBookEpubChapter(chapterIdx, anchor = "", restorePos = null) {
  const bk = state.activeBook;
  if (!bk || !isChapterBook(bk)) return;
  const total = Math.max(1, bk.chapter_count || (bk.chapters ? bk.chapters.length : 1));
  const idx = clamp(Math.round(chapterIdx), 0, total - 1);
  state.bookCurrentChapter = idx;
  state.bookShowTranslated = false;
  state.bookRestoringPos = Boolean(restorePos || anchor);
  closeBookLookup();

  if (bookEpubHeadline) bookEpubHeadline.textContent = "正在加载章节…";
  if (bookEpubBodyHtml) bookEpubBodyHtml.innerHTML = `<div class="reader-loading">正在解析章节内容…</div>`;
  if (bookReaderScroll) bookReaderScroll.scrollTop = 0;
  updateBookToolbarAndInfo();
  highlightActiveBookToc();

  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/chapter/${idx}`);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    if (!state.activeBook || state.activeBook.id !== bk.id || state.bookCurrentChapter !== idx) {
      state.bookRestoringPos = false;
      return;
    }

    state.bookChapterData = data;
    if (bookEpubKicker) bookEpubKicker.textContent = [bk.title, bk.author].filter(Boolean).join(" · ");
    if (bookEpubChCounter) bookEpubChCounter.textContent = `第 ${idx + 1} / ${total} 章`;
    if (bookEpubPrevChBtn) bookEpubPrevChBtn.disabled = idx <= 0;
    if (bookEpubNextChBtn) bookEpubNextChBtn.disabled = idx >= total - 1;

    applyBookTranslatedView();
    updateBookToolbarAndInfo();

    const applyChapterRestoreScroll = () => {
      if (!bookReaderScroll || !state.activeBook || state.activeBook.id !== bk.id || state.bookCurrentChapter !== idx) return;
      if (anchor) {
        const targetEl = bookEpubBodyHtml && bookEpubBodyHtml.querySelector(`[id="${CSS.escape(anchor)}"]`);
        if (targetEl) {
          const sr = bookReaderScroll.getBoundingClientRect();
          const tr = targetEl.getBoundingClientRect();
          bookReaderScroll.scrollTop = Math.max(0, tr.top - sr.top + bookReaderScroll.scrollTop - 24);
        }
        return;
      }
      if (restorePos) {
        const bIdx = Number(restorePos.block_idx);
        const bOff = clamp(Number(restorePos.block_offset || 0), 0, 0.999);
        if (Number.isInteger(bIdx) && bIdx >= 0 && bookEpubBodyHtml) {
          const blocks = getEpubLeafBlocks(bookEpubBodyHtml);
          const targetBlk = blocks[bIdx];
          if (targetBlk) {
            const sr = bookReaderScroll.getBoundingClientRect();
            const tr = targetBlk.getBoundingClientRect();
            const targetTop = tr.top - sr.top + bookReaderScroll.scrollTop - 18 + bOff * tr.height;
            bookReaderScroll.scrollTop = Math.max(0, Math.round(targetTop));
            return;
          }
        }
        const sRatio = clamp(Number(restorePos.scroll_ratio || 0), 0, 1);
        if (sRatio > 0.001) {
          const maxS = Math.max(0, bookReaderScroll.scrollHeight - bookReaderScroll.clientHeight);
          bookReaderScroll.scrollTop = Math.round(sRatio * maxS);
        }
      }
    };

    if (anchor || restorePos) {
      requestAnimationFrame(() => {
        applyChapterRestoreScroll();
        // Re-stabilize once if embedded images load before user scrolls
        let userScrolled = false;
        const onUserWheel = () => { userScrolled = true; };
        if (bookReaderScroll) bookReaderScroll.addEventListener("wheel", onUserWheel, { once: true, passive: true });
        const imgs = bookEpubBodyHtml ? Array.from(bookEpubBodyHtml.querySelectorAll("img")) : [];
        imgs.forEach((im) => {
          if (!im.complete) {
            im.addEventListener("load", () => {
              if (!userScrolled) applyChapterRestoreScroll();
            }, { once: true });
          }
        });
        setTimeout(() => {
          state.bookRestoringPos = false;
          if (bookReaderScroll) bookReaderScroll.removeEventListener("wheel", onUserWheel);
          if (anchor) scheduleSaveBookProgress();
        }, 180);
      });
    } else {
      state.bookRestoringPos = false;
      scheduleSaveBookProgress();
    }
  } catch (err) {
    state.bookRestoringPos = false;
    if (bookEpubBodyHtml) {
      bookEpubBodyHtml.innerHTML = `<div class="reader-loading">读取章节失败：${escapeHtml(err.message || err)}</div>`;
    }
  }
}

function highlightActiveBookToc() {
  if (state.sidebarSource !== "book" || !catalogList || !state.activeBook) return;
  const bk = state.activeBook;
  const isEpub = isChapterBook(bk);
  const items = Array.from(catalogList.querySelectorAll(".book-toc-item"));
  let activeEl = null;
  if (isEpub) {
    for (const el of items) {
      if (parseInt(el.dataset.chIdx || "-1", 10) === state.bookCurrentChapter) {
        activeEl = el;
        break;
      }
    }
  } else {
    for (const el of items) {
      const pg = parseInt(el.dataset.page || "0", 10);
      if (pg > 0 && pg <= state.bookCurrentPage) {
        activeEl = el;
      }
    }
  }
  items.forEach((el) => el.classList.toggle("is-active", el === activeEl));
}

let bookOpenReqSeq = 0;
let episodeLoadReqSeq = 0;
async function selectAndOpenBook(bookId, persistSettingsFlag = true) {
  if (!bookId) return;
  const reqId = ++bookOpenReqSeq;
  episodeLoadReqSeq++;
  // Flush exact line position of the currently open book BEFORE switching to another book
  if (state.activeBook && state.activeBook.id !== bookId && bookReaderStage && !bookReaderStage.classList.contains("hidden")) {
    saveBookProgressNow(false);
  }
  state.selectedBookId = bookId;
  if (bookSelect && bookSelect.value !== bookId) bookSelect.value = bookId;

  // Pause any active audio/YouTube cleanly before entering Book Reader
  if (state.episode && state.episode.id) {
    const prevT = state.isReplayingPractice ? practice.replay.savedMediaTime : getMediaTime();
    const pm = state.currentLineModel;
    if (pm && pm.isDictationMode && pm.epId === state.episode.id && pm.scrollEl && pm.scrollEl.clientHeight > 0) {
      pm.savedHiddenScrollTop = pm.scrollEl.scrollTop;
    }
    if (stageCanvasWrap && stageCanvasWrap.clientWidth > 0 && stageCanvasWrap.clientHeight > 0) {
      lastStageWrapW = Math.round(stageCanvasWrap.clientWidth);
      lastStageWrapH = Math.round(stageCanvasWrap.clientHeight);
    }
    saveEpisodeProgress(state.episode.id, prevT, true);
    captureDictationAnchor(state.episode.id, prevT);
  }
  if (!isMediaPaused()) mediaPause();
  if (state.listenFullscreen) setListenFullscreen(false, true);

  try {
    const resp = await fetch(`/api/books/${encodeURIComponent(bookId)}`);
    const detail = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(detail.error || `HTTP ${resp.status}`);
    if (reqId !== bookOpenReqSeq || state.sidebarSource !== "book") return;

    state.activeBook = detail;
    state.bookShowTranslated = false;
    state.bookChapterData = null;
    state.bookJumpHistory = [];
    state.lastView = "book";
    recordCategoryContent("book", { kind: "book", id: detail.id });

    hideArticleReader();
    closeBookLookup();
    closeBookSearch(true);
    closeBookLinkPopover();
    closeBookAnnotBar();
    closeBookAnnotEditor();
    closeBookNotesPanel();
    applyReaderTheme(state.readerTheme);
    syncAiModelSelect();
    loadBookAnnotations(detail.id);

    emptyState.classList.add("hidden");
    prosodyStage.classList.add("hidden");
    episodeMetaBar.classList.add("hidden");
    if (transportBar) transportBar.classList.add("hidden");
    if (bookReaderStage) bookReaderStage.classList.remove("hidden");
    if (persistSettingsFlag) saveSettings();

    const isEpub = isChapterBook(detail);
    if (bookEpubPaper) bookEpubPaper.classList.toggle("hidden", !isEpub);
    if (bookPagesStack) bookPagesStack.classList.toggle("hidden", isEpub);
    if (bookPageZhPaper) bookPageZhPaper.classList.add("hidden");

    renderCatalogSidebar();

    if (isEpub) {
      const lastPos = detail.last_pos || {};
      const lastCh = Number(lastPos.chapter_idx || 0);
      await openBookEpubChapter(lastCh, "", lastPos);
      requestAnimationFrame(syncBookInfoPaneOverlap);
    } else {
      const lastPos = detail.last_pos || {};
      const lastPg = Number(lastPos.page || 1);
      const lastOffsetRatio = Number(lastPos.page_offset_ratio || 0);
      const targetPg = clamp(lastPg, 1, Math.max(1, detail.page_count || 1));
      state.bookCurrentPage = targetPg;
      state.bookRestoringPos = true;
      bookFsAnchor = { page: targetPg, frac: lastOffsetRatio };
      bookFsAnchorUntil = performance.now() + 650;
      buildBookPagesStack(detail);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToBookPage(targetPg, false, lastOffsetRatio);
          scheduleRefreshVisibleBookImages(0);
          syncBookInfoPaneOverlap();
          setTimeout(() => { state.bookRestoringPos = false; }, 220);
        });
      });
    }
  } catch (err) {
    showToast("打开书籍失败: " + (err.message || err), true);
  }
}

function renderBookLookupPane(view) {
  if (!bookLookupPane || !bookLookupContent) return;
  const { queryText, dictQuery, isSingleWord, wantDict, dictEntry, dictLoading, transText, transLoading, transError, aiTransText, aiTransModel } = view;
  const speakerSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  const parts = [];

  if (isSingleWord) {
    const speakWord = dictQuery || queryText;
    const phonetic = dictEntry && dictEntry.phonetic ? `/${escapeHtml(dictEntry.phonetic)}/` : "";
    const lemmaNote = dictEntry && dictEntry.lemma
      ? [dictEntry.form || "", `原形: ${dictEntry.lemma}`].filter(Boolean).join(" · ")
      : "";
    const safeSpeak = escapeHtml(speakWord);
    parts.push(`
      <div class="rl-query-block">
        <div class="rl-headword">${escapeHtml(speakWord)}</div>
        <div class="rl-phonetic-row">
          ${phonetic ? `<span class="rl-phonetic">${phonetic}</span>` : ""}
          <span class="rl-speak-group">
            <button type="button" class="rl-speak-btn" data-accent="us" data-speak="${safeSpeak}" title="美式发音">${speakerSvg}<span>美</span></button>
            <button type="button" class="rl-speak-btn" data-accent="uk" data-speak="${safeSpeak}" title="英式发音">${speakerSvg}<span>英</span></button>
          </span>
          ${lemmaNote ? `<span class="rl-lemma">${escapeHtml(lemmaNote)}</span>` : ""}
        </div>
      </div>
    `);
  } else {
    const safeSpeak = escapeHtml(queryText.slice(0, 400));
    parts.push(`
      <div class="rl-query-block">
        <div class="rl-sentence-src">${escapeHtml(queryText)}</div>
        <div class="rl-phonetic-row">
          <span class="rl-speak-group">
            <button type="button" class="rl-speak-btn" data-accent="us" data-speak="${safeSpeak}" title="美式朗读">${speakerSvg}<span>美</span></button>
            <button type="button" class="rl-speak-btn" data-accent="uk" data-speak="${safeSpeak}" title="英式朗读">${speakerSvg}<span>英</span></button>
          </span>
        </div>
      </div>
    `);
  }

  if (wantDict) {
    if (dictLoading) {
      parts.push(`<div class="rl-section"><div class="rl-section-label">词典释义</div><div class="rl-muted">正在查询离线词典…</div></div>`);
    } else if (dictEntry && dictEntry.found && ((dictEntry.zh && dictEntry.zh.length) || (dictEntry.en && dictEntry.en.length))) {
      const zhHtml = (dictEntry.zh || []).map((l) => `<div>${escapeHtml(l)}</div>`).join("");
      const enHtml = (dictEntry.en || []).map((l) => `<div>${escapeHtml(l)}</div>`).join("");
      parts.push(`<div class="rl-section"><div class="rl-section-label">词典释义</div>${zhHtml ? `<div class="rl-dict-zh">${zhHtml}</div>` : ""}${enHtml ? `<div class="rl-dict-en">${enHtml}</div>` : ""}</div>`);
    } else if (isSingleWord) {
      parts.push(`<div class="rl-section"><div class="rl-section-label">词典释义</div><div class="rl-muted">离线词典未收录该词</div></div>`);
    }
  }

  parts.push(`
    <div class="rl-section">
      <div class="rl-section-label">Google 翻译</div>
      ${transLoading
        ? `<div class="rl-muted">正在调用 Google 翻译…</div>`
        : (transError
            ? `<div class="rl-error">${escapeHtml(transError)}</div>`
            : (transText ? `<div class="rl-trans-box">${escapeHtml(transText)}</div>` : `<div class="rl-muted">未获取到翻译结果</div>`))}
    </div>
  `);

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

  if (view.aiExplainEnabled) {
    parts.push(buildAiExplainSectionHtml(view));
  }

  bookLookupContent.innerHTML = parts.join("");
  bookLookupPane.classList.remove("hidden");
}

const EPUB_BLOCK_SEL = "h1, h2, h3, h4, p, div, blockquote, li, figcaption, dt, dd, td, th";

function getEpubLeafBlocks(rootEl) {
  if (!rootEl) return [];
  const out = [];
  rootEl.querySelectorAll(EPUB_BLOCK_SEL).forEach((el) => {
    if (el.closest("pre")) return;
    if (el.querySelector(EPUB_BLOCK_SEL)) return;
    const txt = String(el.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) return;
    out.push(el);
  });
  return out;
}

function getCachedEpubZhBlocks(aiTranslation) {
  if (!aiTranslation || !aiTranslation.body_html_zh) return [];
  if (aiTranslation._epubZhBlocksSrc === aiTranslation.body_html_zh && Array.isArray(aiTranslation._epubZhBlocks)) {
    return aiTranslation._epubZhBlocks;
  }
  const doc = new DOMParser().parseFromString(`<div>${aiTranslation.body_html_zh}</div>`, "text/html");
  const blocks = getEpubLeafBlocks(doc.body.firstElementChild).map((el) =>
    String(el.textContent || "").replace(/\s+/g, " ").trim()
  );
  aiTranslation._epubZhBlocksSrc = aiTranslation.body_html_zh;
  aiTranslation._epubZhBlocks = blocks;
  return blocks;
}

function findBookEpubAiTranslationForSelection(queryText, sel) {
  const bk = state.activeBook;
  if (!bk || !isChapterBook(bk) || state.bookShowTranslated) return null;
  const tr = state.bookChapterData && state.bookChapterData.ai_translation;
  if (!tr || !tr.body_html_zh) return null;
  const liveEnBlocks = getEpubLeafBlocks(bookEpubBodyHtml);
  const zhBlocks = getCachedEpubZhBlocks(tr);
  if (!liveEnBlocks.length || !zhBlocks.length) return null;
  const model = tr.model || "";

  if (sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    const idxs = [];
    for (let i = 0; i < liveEnBlocks.length && i < zhBlocks.length; i++) {
      try {
        if (range.intersectsNode(liveEnBlocks[i])) idxs.push(i);
      } catch (_) { }
    }
    if (idxs.length === 1) {
      const i = idxs[0];
      const aligned = alignSelectedEnToZh(liveEnBlocks[i].textContent || "", zhBlocks[i], queryText);
      if (aligned) return { text: aligned, model };
    } else if (idxs.length > 1) {
      const joined = idxs.map((i) => zhBlocks[i]).filter(Boolean).join("\n");
      if (joined) return { text: joined, model };
    }
  }
  return null;
}

async function lookupBookSelection(rawSelected, sel = null) {
  if (!bookLookupPane || !bookLookupContent) return;
  let queryText = String(rawSelected || "").replace(/\s+/g, " ").trim();
  if (!queryText) return;
  if (queryText.length > 1500) queryText = queryText.slice(0, 1500).trim();

  const dictQuery = cleanDictLookupTerm(queryText);
  if (!/[A-Za-z0-9\u0400-\u04FF\u00C0-\u024F]/.test(dictQuery || queryText)) return;

  const tokens = dictQuery ? dictQuery.split(/\s+/).filter(Boolean) : [];
  const isLatin = /^[A-Za-z0-9'\-\s]+$/.test(dictQuery);
  const isSingleWord = tokens.length === 1 && !/[.!?;:\n]/.test(dictQuery);
  const wantDict = isLatin && tokens.length >= 1 && tokens.length <= 4 && dictQuery.length <= 48;

  const aiMatch = !isSingleWord ? findBookEpubAiTranslationForSelection(queryText, sel) : null;
  const paragraph = extractBookSelectionParagraph(sel, queryText);
  const docTitle = (state.activeBook && state.activeBook.title) || "";
  const cacheKey = `${dictQuery.toLowerCase()}|${queryText}|${aiMatch ? "1" : "0"}|${paragraph.slice(0, 80)}`;
  if (cacheKey === lastBookLookupQuery && !bookLookupPane.classList.contains("hidden")) return;
  lastBookLookupQuery = cacheKey;

  if (bookAiExplainAbort) {
    try { bookAiExplainAbort.abort(); } catch (_) { }
    bookAiExplainAbort = null;
  }

  const seq = ++bookLookupSeq;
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
  lastBookLookupView = view;
  renderBookLookupPane(view);

  const tasks = [];
  if (view.aiExplainEnabled) {
    tasks.push(
      streamAiContextExplain(view, {
        containerEl: bookLookupContent,
        isStillValid: () => seq === bookLookupSeq,
        setAbort: (c) => { bookAiExplainAbort = c; },
      })
    );
  }
  if (wantDict && !cachedDict) {
    tasks.push(
      fetch(`/api/dict?w=${encodeURIComponent(dictQuery)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((entry) => {
          if (entry) readerDictCache.set(dictKey, entry);
          if (seq !== bookLookupSeq) return;
          view.dictEntry = entry;
          view.dictLoading = false;
          renderBookLookupPane(view);
        })
        .catch(() => {
          if (seq !== bookLookupSeq) return;
          view.dictLoading = false;
          renderBookLookupPane(view);
        })
    );
  }
  if (!cachedTrans) {
    tasks.push(
      fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: queryText, source: "auto", target: "zh-CN" }),
      })
        .then(async (r) => {
          const data = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
          return data.translation || "";
        })
        .then((tr) => {
          if (tr) readerTransCache.set(queryText, tr);
          if (seq !== bookLookupSeq) return;
          view.transText = tr;
          view.transLoading = false;
          renderBookLookupPane(view);
        })
        .catch((err) => {
          if (seq !== bookLookupSeq) return;
          view.transLoading = false;
          view.transError = err && err.message ? err.message : "Google 翻译请求失败";
          renderBookLookupPane(view);
        })
    );
  }
  if (tasks.length) await Promise.allSettled(tasks);
}

function scheduleBookSelectionLookup() {
  clearTimeout(bookSelDebounceTimer);
  bookSelDebounceTimer = setTimeout(() => {
    if (!bookReaderStage || bookReaderStage.classList.contains("hidden") || !bookReaderScroll) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (!sel.anchorNode || !sel.focusNode) return;
    if (!bookReaderScroll.contains(sel.anchorNode) || !bookReaderScroll.contains(sel.focusNode)) return;
    const text = sel.toString();
    if (!text || !text.trim()) {
      closeBookAnnotBar();
      return;
    }
    showBookAnnotBarForSelection(sel);
    lookupBookSelection(text, sel);
  }, 35);
}

