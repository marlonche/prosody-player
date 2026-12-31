/* ==========================================================================
   Prosody Stage — Drawers, Settings, Event Bindings, Fullscreen & Bootstrap
   ========================================================================== */
"use strict";

// ------------------------------------------------------------------------
// Drawers: Full Transcript & Modals
// ------------------------------------------------------------------------
function openDrawer(el) {
  closeAllOverlays();
  el.classList.remove("hidden");
  drawerBackdrop.classList.remove("hidden");
}

function closeAllOverlays() {
  transcriptDrawer.classList.add("hidden");
  if (bilingualDrawer) bilingualDrawer.classList.add("hidden");
  uploadModal.classList.add("hidden");
  if (youtubeModal) youtubeModal.classList.add("hidden");
  if (podcastModal) podcastModal.classList.add("hidden");
  if (articleModal) articleModal.classList.add("hidden");
  if (bookModal) bookModal.classList.add("hidden");
  drawerBackdrop.classList.add("hidden");
  if (!state.sidebarPinned && state.sidebarHoverOpen) {
    setFloatingSidebarOpen(false);
  }
}

function renderTranscriptDrawer() {
  const ep = state.episode;
  transcriptList.innerHTML = "";
  updateMarkedCountUi();
  if (!ep) return;

  const query = (transcriptSearch.value || "").trim().toLowerCase();
  const frag = document.createDocumentFragment();
  let shownCount = 0;

  ep.lines.forEach((ln, idx) => {
    if (query && !ln.text.toLowerCase().includes(query) && !(ln.speaker || "").toLowerCase().includes(query)) {
      return;
    }

    let hasMarked = false;
    const parts = [];
    for (let wid = ln.word_start; wid <= ln.word_end; wid++) {
      const w = ep.words[wid];
      if (!w) continue;
      if (state.markedWords.has(w.id)) {
        hasMarked = true;
        parts.push(`<span class="tr-marked-word">${escapeHtml(w.text)}</span>`);
      } else {
        parts.push(escapeHtml(w.text));
      }
    }

    if (state.transcriptOnlyMarked && !hasMarked) {
      return;
    }

    shownCount++;
    const item = document.createElement("div");
    item.className = `tr-line${idx === state.activeLineIdx ? " is-active" : ""}`;
    item.dataset.lineIdx = idx;
    const spColor = getSpeakerColor(ln.canon_speaker || ln.speaker);
    const lineHtml = parts.length ? parts.join(" ") : escapeHtml(ln.text);
    item.innerHTML = `
      <div class="tr-line-top">
        <span class="tr-speaker" style="color:${spColor}">${escapeHtml(ln.speaker || "SPEAKER")}</span>
        <span class="tr-time">${formatTime(ln.start)}</span>
      </div>
      <div class="tr-text">${lineHtml}</div>
    `;
    item.addEventListener("click", () => {
      seekToTime(ln.start, true);
      closeAllOverlays();
    });
    frag.appendChild(item);
  });

  if (shownCount === 0 && state.transcriptOnlyMarked) {
    const empty = document.createElement("div");
    empty.className = "catalog-loading";
    empty.textContent = "本篇暂无标绿单词（右键单词或闭眼听时按 M 即可标绿）";
    frag.appendChild(empty);
  }

  transcriptList.appendChild(frag);
  lastTranscriptActiveEl = null;
  if (!transcriptDrawer.classList.contains("hidden")) {
    updateTranscriptActiveLine(state.activeLineIdx, true);
  }
}

function scrollListToSecondSlot(container, activeEl) {
  if (!container || !activeEl) return;
  const containerRect = container.getBoundingClientRect();
  const activeRect = activeEl.getBoundingClientRect();
  const topPadding = parseFloat(getComputedStyle(container).paddingTop) || 12;
  const prevEl = activeEl.previousElementSibling;

  // Place the previous item at the top so the active item sits at slot #2.
  // If previous + active together exceed the viewport height, anchor active at the top instead.
  let anchorEl = prevEl || activeEl;
  if (prevEl) {
    const prevRect = prevEl.getBoundingClientRect();
    const combinedHeight = activeRect.bottom - prevRect.top;
    if (combinedHeight + topPadding > containerRect.height) {
      anchorEl = activeEl;
    }
  }

  const anchorRect = anchorEl.getBoundingClientRect();
  const targetTop = Math.max(
    0,
    container.scrollTop + (anchorRect.top - containerRect.top) - topPadding
  );
  container.scrollTo({ top: targetTop, behavior: "auto" });
}

function syncPagedActiveItem(container, activeEl, lastActiveEl, forceAnchor) {
  if (!container || !activeEl) return lastActiveEl;
  const changed = activeEl !== lastActiveEl;
  if (forceAnchor) {
    scrollListToSecondSlot(container, activeEl);
    return activeEl;
  }
  if (!changed) return activeEl;

  const containerRect = container.getBoundingClientRect();
  const activeRect = activeEl.getBoundingClientRect();
  const isAbove = activeRect.top < containerRect.top + 4;
  const isAtBottom = activeRect.bottom > containerRect.bottom - 20;

  if (isAbove || isAtBottom) {
    scrollListToSecondSlot(container, activeEl);
  }
  return activeEl;
}

function updateTranscriptActiveLine(idx, forceAnchor = false) {
  const items = transcriptList.querySelectorAll(".tr-line");
  let activeEl = null;
  items.forEach((el) => {
    const isAct = Number(el.dataset.lineIdx) === idx;
    el.classList.toggle("is-active", isAct);
    if (isAct) activeEl = el;
  });
  if (activeEl && !transcriptDrawer.classList.contains("hidden")) {
    lastTranscriptActiveEl = syncPagedActiveItem(
      transcriptList,
      activeEl,
      lastTranscriptActiveEl,
      forceAnchor
    );
  }
  updateBilingualActiveSentence();
}

function buildBilingualEnHtml(enText, sentStart, sentEnd, ep) {
  if (!ep || !ep.words || !ep.words.length || !state.markedWords || state.markedWords.size === 0) {
    return escapeHtml(enText);
  }
  const s0 = (Number(sentStart) || 0) - 0.04;
  const s1 = (Number(sentEnd) || s0) + 0.04;
  const sentWords = [];
  for (let i = 0; i < ep.words.length; i++) {
    const w = ep.words[i];
    const ws = Number(w.start) || 0;
    const we = Number(w.end) || ws;
    if (ws >= s0 && we <= s1) {
      sentWords.push(w);
    } else if (ws > s1) {
      break;
    }
  }
  if (!sentWords.some((w) => state.markedWords.has(w.id))) {
    return escapeHtml(enText);
  }
  const tokens = enText.split(/\s+/).filter(Boolean);
  let wi = 0;
  return tokens
    .map((tok) => {
      const cleanTok = tok.trim();
      let matched = null;
      for (let k = wi; k < Math.min(sentWords.length, wi + 4); k++) {
        if ((sentWords[k].text || "").trim() === cleanTok) {
          matched = sentWords[k];
          wi = k + 1;
          break;
        }
      }
      if (matched && state.markedWords.has(matched.id)) {
        return `<span class="tr-marked-word">${escapeHtml(tok)}</span>`;
      }
      return escapeHtml(tok);
    })
    .join(" ");
}

function renderBilingualDrawer() {
  if (!bilingualList) return;
  const ep = state.episode;
  bilingualList.innerHTML = "";
  if (!ep) {
    bilingualList.innerHTML = `<div class="catalog-loading">请先加载一集音频或视频</div>`;
    return;
  }

  if (bilingualLoadingForId === ep.id) {
    bilingualList.innerHTML = `<div class="catalog-loading">正在调用 Google 翻译生成英汉对照...</div>`;
    return;
  }

  const sentences = bilingualCache.get(ep.id);
  if (!sentences) {
    return;
  }

  const query = (bilingualSearch && bilingualSearch.value || "").trim().toLowerCase();
  const frag = document.createDocumentFragment();
  let shown = 0;

  sentences.forEach((sent) => {
    const en = sent.en || "";
    const zh = sent.zh || "";
    if (query && !en.toLowerCase().includes(query) && !zh.toLowerCase().includes(query)) {
      return;
    }
    shown++;
    const item = document.createElement("div");
    item.className = "bi-item";
    item.dataset.start = String(sent.start || 0);
    item.dataset.end = String(sent.end || sent.start || 0);
    item.title = `${formatTime(sent.start || 0)} · 点击跳转播放`;

    const enRow = document.createElement("div");
    enRow.className = "bi-en";
    enRow.innerHTML = buildBilingualEnHtml(en, sent.start, sent.end, ep);

    const zhRow = document.createElement("div");
    zhRow.className = "bi-zh";
    zhRow.textContent = zh || "（暂无译文）";

    item.appendChild(enRow);
    item.appendChild(zhRow);
    item.addEventListener("click", () => {
      seekToTime(Number(sent.start) || 0, true);
    });
    frag.appendChild(item);
  });

  if (shown === 0) {
    const empty = document.createElement("div");
    empty.className = "catalog-loading";
    empty.textContent = query ? "未找到匹配的英文或中文句子" : "本篇暂无可对照的文本";
    frag.appendChild(empty);
  }

  bilingualList.appendChild(frag);
  lastBilingualActiveEl = null;
  updateBilingualActiveSentence(true);
}

function updateBilingualActiveSentence(forceAnchor = false) {
  if (!bilingualList || !bilingualDrawer || bilingualDrawer.classList.contains("hidden")) return;
  const t = getMediaTime();
  const items = bilingualList.querySelectorAll(".bi-item");
  let activeEl = null;
  items.forEach((el) => {
    const s = Number(el.dataset.start) || 0;
    const e = Number(el.dataset.end) || s;
    const isAct = t >= s - 0.05 && t <= e + 0.15;
    el.classList.toggle("is-active", isAct);
    if (isAct) activeEl = el;
  });

  if (!activeEl) return;
  lastBilingualActiveEl = syncPagedActiveItem(
    bilingualList,
    activeEl,
    lastBilingualActiveEl,
    forceAnchor
  );
}

async function loadBilingual(forceRefresh = false) {
  const ep = state.episode;
  if (!ep || !bilingualList) {
    renderBilingualDrawer();
    return;
  }
  if (!forceRefresh && bilingualCache.has(ep.id)) {
    renderBilingualDrawer();
    return;
  }
  bilingualLoadingForId = ep.id;
  renderBilingualDrawer();
  if (bilingualRefreshBtn) bilingualRefreshBtn.disabled = true;

  try {
    const url = `/api/episodes/${encodeURIComponent(ep.id)}/bilingual${forceRefresh ? "?refresh=1" : ""}`;
    const resp = await fetch(url);
    if (!resp.ok) {
      const msg = await resp.text();
      throw new Error(msg || `HTTP ${resp.status}`);
    }
    const data = await resp.json();
    if (Array.isArray(data.sentences)) {
      bilingualCache.set(ep.id, data.sentences);
    }
  } catch (err) {
    if (bilingualLoadingForId === ep.id) {
      bilingualLoadingForId = null;
      bilingualList.innerHTML = `<div class="catalog-loading">翻译加载失败：${escapeHtml(err.message || String(err))}</div>`;
    }
    showToast("英汉对照翻译失败，请稍后重试", true);
    if (bilingualRefreshBtn) bilingualRefreshBtn.disabled = false;
    return;
  }

  if (bilingualLoadingForId === ep.id) {
    bilingualLoadingForId = null;
  }
  if (bilingualRefreshBtn) bilingualRefreshBtn.disabled = false;
  if (state.episode && state.episode.id === ep.id) {
    renderBilingualDrawer();
  }
}

// ------------------------------------------------------------------------
// Local Settings Persistence (localStorage + server data/_settings.json)
// ------------------------------------------------------------------------
const SETTINGS_KEY = "prosody_stage_settings_v1";
let settingsSyncTimer = null;

function collectSettings() {
  return {
    displayMode: state.displayMode,
    textMode: state.textMode,
    selectedVoiceId: state.selectedVoiceId,
    epVoicePrefs: state.epVoicePrefs,
    widthGainPct: Math.round(state.widthGain * 100),
    heightGainPct: Math.round(state.heightGain * 100),
    showRibbon: state.showRibbon,
    showSyllables: state.showSyllables,
    flatCompare: state.flatCompare,
    loopLine: state.loopLine,
    practiceAudioMode: state.practiceAudioMode,
    playbackRate: state.preferredAudioRate || parseFloat(speedSelect.value) || 1.0,
    ytSize: state.ytSize,
    sidebarPinned: state.sidebarPinned,
    sidebarSource: state.sidebarSource,
    catalogFilter: state.catalogFilter,
    podcastFilter: state.podcastFilter,
    articleFilter: state.articleFilter,
    favoritesFilter: state.favoritesFilter,
    selectedBookId: state.selectedBookId,
    bookZoom: state.bookZoom,
    bookFitWidth: state.bookFitWidth,
    articleTtsVoice: state.articleTtsVoice,
    aiSummaryModel: state.aiSummaryModel,
    readerTheme: state.readerTheme,
    readerInfoCollapsed: state.readerInfoCollapsed,
    readerRightCollapsed: state.readerRightCollapsed,
    lastView: ["book", "article", "audio"].includes(state.lastView) ? state.lastView : "audio",
    lastArticle: state.lastArticle || null,
    lastContentBySource: state.lastContentBySource || {},
    lastEpisodeId: (state.episode && state.episode.id) || state.lastEpisodeId || "",
    updatedAt: Date.now(),
  };
}

function saveSettings() {
  const cfg = collectSettings();
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg));
  } catch (_) { }

  clearTimeout(settingsSyncTimer);
  settingsSyncTimer = setTimeout(() => {
    fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    }).catch(() => { });
  }, 220);
}

function applySettings(cfg) {
  if (!cfg || typeof cfg !== "object") return;

  if (
    cfg.displayMode === "1" ||
    cfg.displayMode === "2" ||
    cfg.displayMode === "scroll" ||
    cfg.displayMode === "dictation"
  ) {
    state.displayMode = cfg.displayMode;
    setDisplayModeButtons(state.displayMode);
  } else if (cfg.displayLines === 1 || cfg.displayLines === 2) {
    state.displayMode = String(cfg.displayLines);
    setDisplayModeButtons(state.displayMode);
  }

  if (cfg.textMode === "original" || cfg.textMode === "ipa") {
    state.textMode = cfg.textMode;
    setTextModeButtons(state.textMode);
  }

  if (typeof cfg.selectedVoiceId === "string" && cfg.selectedVoiceId.trim()) {
    state.selectedVoiceId = cfg.selectedVoiceId.trim();
  }

  if (cfg.epVoicePrefs && typeof cfg.epVoicePrefs === "object") {
    state.epVoicePrefs = { ...cfg.epVoicePrefs };
  }
  state.voiceMode = "original";
  setVoiceModeButtons("original");

  if (Number.isFinite(cfg.widthGainPct)) {
    const pct = clamp(Math.round(cfg.widthGainPct), 0, 240);
    state.widthGain = pct / 100;
    widthGainSlider.value = String(pct);
    widthGainVal.textContent = `${pct}%`;
  }

  if (Number.isFinite(cfg.heightGainPct)) {
    const pct = clamp(Math.round(cfg.heightGainPct), 0, 240);
    state.heightGain = pct / 100;
    heightGainSlider.value = String(pct);
    heightGainVal.textContent = `${pct}%`;
  }

  if (typeof cfg.showRibbon === "boolean") {
    state.showRibbon = cfg.showRibbon;
    ribbonToggleBtn.classList.toggle("active", state.showRibbon);
  }

  if (typeof cfg.showSyllables === "boolean") {
    state.showSyllables = cfg.showSyllables;
    sylToggleBtn.classList.toggle("active", state.showSyllables);
  }

  if (typeof cfg.flatCompare === "boolean") {
    state.flatCompare = cfg.flatCompare;
    flatCompareBtn.classList.toggle("active", state.flatCompare);
  }

  if (typeof cfg.loopLine === "boolean") {
    state.loopLine = cfg.loopLine;
    loopLineBtn.classList.toggle("active", state.loopLine);
  }

  if (typeof cfg.practiceAudioMode === "string" && ["record", "mute", "original"].includes(cfg.practiceAudioMode)) {
    state.practiceAudioMode = cfg.practiceAudioMode;
    applyPracticeAudioConfig();
  } else if (typeof cfg.recordPractice === "boolean") {
    state.practiceAudioMode = cfg.recordPractice ? "record" : "mute";
    applyPracticeAudioConfig();
  }

  if (Number.isFinite(cfg.playbackRate) && cfg.playbackRate >= 0.25 && cfg.playbackRate <= 1.5) {
    // Migrate legacy 1.2x saved rate cleanly to 1.25x
    const normalizedRate = Math.abs(cfg.playbackRate - 1.2) < 0.01 ? 1.25 : cfg.playbackRate;
    state.preferredAudioRate = normalizedRate;
    if (isUsingYouTube()) {
      syncSpeedOptionsForMedia(false);
    } else {
      const applied = selectSpeedOptionValue(normalizedRate);
      applyPlaybackRate(applied);
    }
  }

  if (typeof cfg.ytSize === "string" && ["sm", "md", "lg", "hide"].includes(cfg.ytSize)) {
    setYouTubeSize(cfg.ytSize, false);
  }

  if (typeof cfg.sidebarPinned === "boolean") {
    setSidebarPinned(cfg.sidebarPinned, false);
  } else {
    setSidebarPinned(false, false);
  }

  if (typeof cfg.catalogFilter === "string" && cfg.catalogFilter) {
    const mappedFilter = cfg.catalogFilter === "all" ? "latest" : cfg.catalogFilter;
    const tab = catalogFilterTabs.querySelector(`[data-filter="${mappedFilter}"]`);
    if (tab) {
      state.catalogFilter = mappedFilter;
      catalogFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
        el.classList.toggle("active", el === tab);
      });
    }
  }

  if (typeof cfg.podcastFilter === "string" && cfg.podcastFilter) {
    state.podcastFilter = cfg.podcastFilter;
  }

  if (typeof cfg.articleFilter === "string" && cfg.articleFilter) {
    state.articleFilter = cfg.articleFilter;
  }

  if (typeof cfg.favoritesFilter === "string" && ["all", "audio", "article"].includes(cfg.favoritesFilter)) {
    state.favoritesFilter = cfg.favoritesFilter;
  }

  if (typeof cfg.selectedBookId === "string" && cfg.selectedBookId.trim()) {
    state.selectedBookId = cfg.selectedBookId.trim();
  }

  if (Number.isFinite(cfg.bookZoom) && cfg.bookZoom >= 50 && cfg.bookZoom <= 400) {
    state.bookZoom = Math.round(cfg.bookZoom);
  }

  if (typeof cfg.bookFitWidth === "boolean") {
    state.bookFitWidth = cfg.bookFitWidth;
  }

  if (typeof cfg.articleTtsVoice === "string" && cfg.articleTtsVoice.trim()) {
    state.articleTtsVoice = cfg.articleTtsVoice.trim();
    syncArticleVoiceSelect();
  }

  if (typeof cfg.aiSummaryModel === "string" && cfg.aiSummaryModel.trim()) {
    state.aiSummaryModel = cfg.aiSummaryModel.trim();
    syncAiModelSelect();
  }

  if (cfg.readerTheme === "light" || cfg.readerTheme === "dark") {
    applyReaderTheme(cfg.readerTheme);
  }
  if (typeof cfg.readerInfoCollapsed === "boolean") {
    setReaderInfoCollapsed(cfg.readerInfoCollapsed, false);
  }
  if (typeof cfg.readerRightCollapsed === "boolean") {
    setReaderRightCollapsed(cfg.readerRightCollapsed, false);
  }

  if (["npr", "podcast", "article", "youtube", "local", "favorites", "history", "book"].includes(cfg.sidebarSource)) {
    setSidebarSource(cfg.sidebarSource, false, false);
  }

  if (cfg.lastView === "article" || cfg.lastView === "audio" || cfg.lastView === "book") {
    state.lastView = cfg.lastView;
  }

  if (cfg.lastArticle && typeof cfg.lastArticle === "object" && cfg.lastArticle.id) {
    state.lastArticle = { ...cfg.lastArticle };
  }

  if (cfg.lastContentBySource && typeof cfg.lastContentBySource === "object") {
    state.lastContentBySource = { ...cfg.lastContentBySource };
  }

  if (typeof cfg.lastEpisodeId === "string" && cfg.lastEpisodeId) {
    state.lastEpisodeId = cfg.lastEpisodeId;
  }
}

// ------------------------------------------------------------------------
// Event Bindings
// ------------------------------------------------------------------------
listenModeBtn.addEventListener("click", () => setAppMode("listen"));
speakModeBtn.addEventListener("click", () => setAppMode("speak"));

practiceAudioSeg.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
});

if (extractVoiceBtn) {
  extractVoiceBtn.addEventListener("click", async () => {
    const blob = practice.take.blob || (practice.take.chunks.length ? new Blob(practice.take.chunks, { type: practice.take.mimeType || "audio/webm" }) : null);
    if (!blob || blob.size < 1024) {
      showToast("请先录制一段口语练习人声（建议 10~30 秒）", true);
      return;
    }
    const curProf = state.voiceProfiles.find((v) => v.id === state.selectedVoiceId);
    const defaultName = curProf ? curProf.name : "我的音色";
    const inputName = window.prompt("请为该音色命名（输入已有名称将覆盖更新）：", defaultName);
    if (inputName === null) return;
    const voiceName = inputName.trim() || defaultName;

    const ext = (blob.type || "").includes("mp4") ? "m4a" : ((blob.type || "").includes("ogg") ? "ogg" : "webm");
    const form = new FormData();
    form.append("audio", blob, `my_voice.${ext}`);
    form.append("name", voiceName);
    extractVoiceBtn.disabled = true;
    const oldText = extractVoiceBtn.textContent;
    extractVoiceBtn.textContent = "提取中...";
    try {
      const resp = await fetch("/api/voice/extract", { method: "POST", body: form });
      if (!resp.ok) {
        const msg = await resp.text();
        throw new Error(msg || `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      state.hasMyVoice = Boolean(data.has_voice);
      state.myVoiceDuration = Number(data.duration || 0);
      state.voiceProfiles = Array.isArray(data.voices) ? data.voices : state.voiceProfiles;
      const savedId = (data.voice && data.voice.id) || data.active_voice_id || "";
      if (savedId) {
        state.selectedVoiceId = savedId;
        // Invalidate cached episode conversions only for this updated voice_id
        Array.from(state.myVoiceReadyEps).forEach((k) => {
          if (k.endsWith(`:${savedId}`)) state.myVoiceReadyEps.delete(k);
        });
      }
      renderVoiceProfileSelect();
      saveSettings();
      const savedName = (data.voice && data.voice.name) || voiceName;
      showToast(`已保存音色「${savedName}」（${state.myVoiceDuration.toFixed(1)} 秒）`);
    } catch (err) {
      showToast(`提取音色失败：${err.message}`, true);
    } finally {
      extractVoiceBtn.textContent = oldText;
      extractVoiceBtn.disabled = !practice.take.blob && !practice.take.chunks.length;
    }
  });
}

replayAudioEl.addEventListener("ended", () => {
  stopPracticeReplay(true);
});

if (pinSidebarBtn) {
  pinSidebarBtn.addEventListener("click", () => {
    setSidebarPinned(!state.sidebarPinned, true);
  });
}

if (sidebarHoverZone) {
  sidebarHoverZone.addEventListener("mouseenter", () => {
    if (state.sidebarPinned || state.listenFullscreen) return;
    clearTimeout(sidebarHideTimer);
    setFloatingSidebarOpen(true);
  });
  sidebarHoverZone.addEventListener("click", () => {
    if (state.sidebarPinned || state.listenFullscreen) return;
    clearTimeout(sidebarHideTimer);
    setFloatingSidebarOpen(true);
  });
}

if (nprSidebar) {
  nprSidebar.addEventListener("mouseenter", () => {
    if (state.sidebarPinned) return;
    clearTimeout(sidebarHideTimer);
    setFloatingSidebarOpen(true);
  });
  nprSidebar.addEventListener("mouseleave", () => {
    if (state.sidebarPinned) return;
    scheduleFloatingSidebarHide(260);
  });
}

if (catalogSearch) {
  catalogSearch.addEventListener("focus", () => {
    if (!state.sidebarPinned) clearTimeout(sidebarHideTimer);
  });
  catalogSearch.addEventListener("blur", () => {
    if (state.sidebarPinned || !state.sidebarHoverOpen) return;
    if (!(nprSidebar && nprSidebar.matches(":hover"))) {
      scheduleFloatingSidebarHide(260);
    }
  });
}

const workspaceMainEl = document.querySelector(".workspace-main");
if (workspaceMainEl) {
  workspaceMainEl.addEventListener("pointerdown", () => {
    if (!state.sidebarPinned && state.sidebarHoverOpen) {
      setFloatingSidebarOpen(false);
    }
  });
}

refreshCatalogBtn.addEventListener("click", () => {
  if (state.sidebarSource === "podcast") {
    refreshPodcastCatalog(true);
  } else if (state.sidebarSource === "article") {
    refreshArticleCatalog(true);
  } else if (state.sidebarSource === "youtube" || state.sidebarSource === "local") {
    loadLocalCachedEpisodes(true);
  } else if (state.sidebarSource === "favorites") {
    loadFavorites(true);
  } else if (state.sidebarSource === "history") {
    loadHistory(true);
  } else if (state.sidebarSource === "book") {
    loadBooksList(true, true);
  } else {
    refreshCatalog(true);
  }
});

if (addPodcastBtn) {
  addPodcastBtn.addEventListener("click", () => {
    if (state.sidebarSource === "article") {
      openArticleModal();
    } else if (state.sidebarSource === "podcast") {
      openPodcastModal();
    } else if (state.sidebarSource === "youtube") {
      openYouTubeModal();
    } else if (state.sidebarSource === "local") {
      openUploadModal();
    } else if (state.sidebarSource === "book") {
      openBookModal();
    }
  });
}

// Book sidebar, modal & reader bindings
if (bookSelect) {
  bookSelect.addEventListener("change", () => {
    const id = bookSelect.value;
    if (id) selectAndOpenBook(id, true);
  });
}

if (deleteBookBtn) {
  deleteBookBtn.addEventListener("click", async () => {
    const id = state.selectedBookId || (bookSelect && bookSelect.value);
    if (!id) return;
    const bk = state.books.find((x) => x.id === id);
    const label = (bk && bk.title) || id;
    const hint = bk && bk.mode === "link" ? "（仅从书架移除，不会删除你的原文件）" : "（将删除已上传的本地副本）";
    if (!confirm(`确定移除书籍「${label}」吗？${hint}`)) return;
    try {
      const resp = await fetch(`/api/books/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.books = state.books.filter((x) => x.id !== id);
      if (state.activeBook && state.activeBook.id === id) {
        state.activeBook = null;
        state.bookChapterData = null;
        hideBookReader();
        if (!state.episode && !state.activeArticle) {
          emptyState.classList.remove("hidden");
        }
      }
      state.selectedBookId = state.books.length ? state.books[0].id : "";
      renderBookSelector();
      renderCatalogSidebar();
      saveSettings();
      showToast(`已移除「${label}」`);
      if (state.selectedBookId) {
        selectAndOpenBook(state.selectedBookId, true);
      }
    } catch (err) {
      showToast("移除书籍失败: " + err.message, true);
    }
  });
}

if (bookModal) {
  bookModal.querySelectorAll(".book-modal-tab").forEach((tab) => {
    tab.addEventListener("click", () => setBookModalMode(tab.dataset.bmode));
  });
}

if (bookUploadForm) {
  bookUploadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = bookFileInput && bookFileInput.files && bookFileInput.files[0];
    if (!file) {
      showToast("请选择 PDF、DjVu 或 EPUB 文件", true);
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    if (bookUploadTitleInput && bookUploadTitleInput.value.trim()) {
      fd.append("title", bookUploadTitleInput.value.trim());
    }
    if (bookUploadSubmitBtn) {
      bookUploadSubmitBtn.disabled = true;
      bookUploadSubmitBtn.textContent = "解析中…";
    }
    try {
      const resp = await fetch("/api/books/upload", { method: "POST", body: fd });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      bookUploadForm.reset();
      closeAllOverlays();
      await loadBooksList(false, false);
      if (data.book && data.book.id) {
        setSidebarSource("book", true, false);
        await selectAndOpenBook(data.book.id, true);
        showToast(`已添加书籍「${data.book.title}」`);
      }
    } catch (err) {
      showToast(err.message || "上传书籍失败", true);
    } finally {
      if (bookUploadSubmitBtn) {
        bookUploadSubmitBtn.disabled = false;
        bookUploadSubmitBtn.textContent = "上传并解析目录";
      }
    }
  });
}

if (bookLinkForm) {
  bookLinkForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pathVal = (bookPathInput && bookPathInput.value || "").trim();
    const titleVal = (bookLinkTitleInput && bookLinkTitleInput.value || "").trim();
    if (!pathVal) {
      showToast("请输入本机书籍文件路径", true);
      return;
    }
    if (bookLinkSubmitBtn) {
      bookLinkSubmitBtn.disabled = true;
      bookLinkSubmitBtn.textContent = "解析中…";
    }
    try {
      const resp = await fetch("/api/books/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathVal, title: titleVal }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      bookLinkForm.reset();
      closeAllOverlays();
      await loadBooksList(false, false);
      if (data.book && data.book.id) {
        setSidebarSource("book", true, false);
        await selectAndOpenBook(data.book.id, true);
        showToast(`已关联书籍「${data.book.title}」`);
      }
    } catch (err) {
      showToast(err.message || "关联书籍失败", true);
    } finally {
      if (bookLinkSubmitBtn) {
        bookLinkSubmitBtn.disabled = false;
        bookLinkSubmitBtn.textContent = "关联并解析目录";
      }
    }
  });
}

if (bookPrevBtn) {
  bookPrevBtn.addEventListener("click", () => {
    const bk = state.activeBook;
    if (!bk) return;
    if (isChapterBook(bk)) openBookEpubChapter(state.bookCurrentChapter - 1);
    else scrollToBookPage(state.bookCurrentPage - 1, false);
  });
}
if (bookNextBtn) {
  bookNextBtn.addEventListener("click", () => {
    const bk = state.activeBook;
    if (!bk) return;
    if (isChapterBook(bk)) openBookEpubChapter(state.bookCurrentChapter + 1);
    else scrollToBookPage(state.bookCurrentPage + 1, false);
  });
}
if (bookEpubPrevChBtn) {
  bookEpubPrevChBtn.addEventListener("click", () => openBookEpubChapter(state.bookCurrentChapter - 1));
}
if (bookEpubNextChBtn) {
  bookEpubNextChBtn.addEventListener("click", () => openBookEpubChapter(state.bookCurrentChapter + 1));
}
if (bookPageInput) {
  bookPageInput.addEventListener("blur", () => {
    if (state.bookFullscreen) scheduleBookFsToolbarHide(260);
  });
  bookPageInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const val = parseInt(bookPageInput.value || "1", 10);
    if (!Number.isFinite(val)) return;
    const bk = state.activeBook;
    if (!bk) return;
    if (isChapterBook(bk)) openBookEpubChapter(val - 1);
    else scrollToBookPage(val, false);
    bookPageInput.blur();
  });
}
if (bookZoomOutBtn) {
  bookZoomOutBtn.addEventListener("click", () => {
    stepBookZoom(-15);
  });
}
if (bookZoomInBtn) {
  bookZoomInBtn.addEventListener("click", () => {
    stepBookZoom(15);
  });
}
if (bookZoomResetBtn) {
  bookZoomResetBtn.addEventListener("click", () => {
    clearBookFsTransitionState();
    state.bookFitWidth = false;
    state.bookInfoManualOverride = null;
    state.bookZoom = 100;
    applyBookZoom({ centerHorizontal: true, preserveVertical: true });
    if (!state.bookFullscreen) saveSettings();
  });
}
if (bookFitWidthBtn) {
  bookFitWidthBtn.addEventListener("click", () => {
    clearBookFsTransitionState();
    state.bookFitWidth = !state.bookFitWidth;
    state.bookInfoManualOverride = null;
    applyBookZoom({ preserveVertical: true });
    if (!state.bookFullscreen) saveSettings();
  });
}
if (bookFullscreenBtn) {
  bookFullscreenBtn.addEventListener("click", () => {
    setBookFullscreen(!state.bookFullscreen);
  });
}
if (bookFsExitBtn) {
  bookFsExitBtn.addEventListener("click", () => {
    setBookFullscreen(false);
  });
}
if (bookReaderStage) {
  const bookToolbarEl = bookReaderStage.querySelector(".reader-toolbar");
  if (bookToolbarEl) {
    bookToolbarEl.addEventListener("mouseenter", () => {
      if (state.bookFullscreen) setBookFsToolbarVisible(true);
    });
    bookToolbarEl.addEventListener("mouseleave", () => {
      if (state.bookFullscreen) scheduleBookFsToolbarHide(240);
    });
  }
  document.addEventListener("mousemove", (e) => {
    if (!state.bookFullscreen || bookReaderStage.classList.contains("hidden")) return;
    if (e.clientY <= 36) {
      setBookFsToolbarVisible(true);
    } else if (e.clientY > 44 && !(bookToolbarEl && bookToolbarEl.contains(e.target))) {
      if (bookReaderStage.classList.contains("fs-toolbar-visible")) {
        scheduleBookFsToolbarHide(240);
      }
    }
  }, { passive: true });
  document.addEventListener("mouseleave", () => {
    if (state.bookFullscreen) scheduleBookFsToolbarHide(180);
  });
}
if (bookInfoToggleBtn) {
  bookInfoToggleBtn.addEventListener("click", () => {
    const nextCollapsed = !state.bookInfoCollapsed;
    state.bookInfoManualOverride = nextCollapsed ? "collapsed" : "expanded";
    setBookInfoCollapsed(nextCollapsed);
  });
}
document.addEventListener("fullscreenchange", () => {
  if (!bookReaderStage) return;
  if (document.fullscreenElement !== bookReaderStage && state.bookFullscreen) {
    state.bookFullscreen = false;
    restorePreFullscreenBookZoom();
    syncBookFullscreenUi();
  } else if (document.fullscreenElement === bookReaderStage) {
    state.bookFullscreen = true;
    syncBookFullscreenUi();
  }
});
if (typeof ResizeObserver !== "undefined" && bookReaderStage) {
  new ResizeObserver(() => {
    if (!bookReaderStage.classList.contains("hidden")) {
      const fsAnc = getActiveBookFsAnchor();
      if (state.bookFitWidth || fsAnc) {
        applyBookZoom({ anchor: fsAnc, preserveVertical: true });
      } else {
        syncBookInfoPaneOverlap();
      }
    }
  }).observe(bookReaderStage);
}
document.addEventListener("keydown", (e) => {
  const inBookPdf = Boolean(
    state.activeBook &&
    isInPlacePdfBook(state.activeBook) &&
    bookReaderStage &&
    !bookReaderStage.classList.contains("hidden")
  );
  const inArticleReader = Boolean(
    articleReaderStage &&
    !articleReaderStage.classList.contains("hidden")
  );
  if (inArticleReader && (e.metaKey || e.ctrlKey) && (e.key === "f" || e.key === "F")) {
    e.preventDefault();
    openReaderSearch();
    return;
  }
  if (inBookPdf && (e.metaKey || e.ctrlKey) && (e.key === "f" || e.key === "F")) {
    e.preventDefault();
    openBookSearch();
    return;
  }
  const inBookPageView = Boolean(
    state.activeBook &&
    !isChapterBook(state.activeBook) &&
    bookReaderStage &&
    !bookReaderStage.classList.contains("hidden")
  );
  if (inBookPageView && (e.metaKey || e.ctrlKey) && !e.altKey) {
    if (e.key === "+" || e.key === "=" || e.code === "Equal" || e.code === "NumpadAdd") {
      e.preventDefault();
      stepBookZoom(15);
      return;
    }
    if (e.key === "-" || e.key === "_" || e.code === "Minus" || e.code === "NumpadSubtract") {
      e.preventDefault();
      stepBookZoom(-15);
      return;
    }
    if (e.key === "0" || e.code === "Digit0" || e.code === "Numpad0") {
      e.preventDefault();
      clearBookFsTransitionState();
      if (state.bookFullscreen) {
        state.bookFitWidth = true;
        applyBookZoom({ preserveVertical: true });
      } else {
        state.bookFitWidth = false;
        state.bookZoom = 100;
        applyBookZoom({ centerHorizontal: true, preserveVertical: true });
        saveSettings();
      }
      return;
    }
  }
  if (e.key === "Escape") {
    if (readerSearchBar && !readerSearchBar.classList.contains("hidden")) {
      closeReaderSearch(true);
      return;
    }
    if (readerAnnotEditor && !readerAnnotEditor.classList.contains("hidden")) {
      closeReaderAnnotEditor();
      return;
    }
    if (readerAnnotBar && !readerAnnotBar.classList.contains("hidden")) {
      closeReaderAnnotBar();
      return;
    }
    if (bookAnnotEditor && !bookAnnotEditor.classList.contains("hidden")) {
      closeBookAnnotEditor();
      return;
    }
    if (bookAnnotBar && !bookAnnotBar.classList.contains("hidden")) {
      closeBookAnnotBar();
      return;
    }
    if (bookNotesPanel && !bookNotesPanel.classList.contains("hidden")) {
      closeBookNotesPanel();
      return;
    }
    if (bookLinkPopover && !bookLinkPopover.classList.contains("hidden")) {
      closeBookLinkPopover();
      return;
    }
    if (bookSearchPanel && !bookSearchPanel.classList.contains("hidden")) {
      closeBookSearch(true);
      return;
    }
    if (state.bookFullscreen) {
      e.preventDefault();
      setBookFullscreen(false);
    }
  }
});
if (bookSearchToggleBtn) {
  bookSearchToggleBtn.addEventListener("click", () => {
    if (bookSearchPanel && !bookSearchPanel.classList.contains("hidden")) {
      closeBookSearch(true);
    } else {
      openBookSearch();
    }
  });
}
if (bookSearchInput) {
  let bookSearchInputTimer = null;
  bookSearchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(bookSearchInputTimer);
      const q = bookSearchInput.value.trim();
      if (q && q === state.bookSearchQuery && state.bookSearchHits.length) {
        jumpToBookSearchHit(state.bookSearchActiveIdx + (e.shiftKey ? -1 : 1), false);
      } else {
        runBookPdfSearch(q);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeBookSearch(true);
    }
  });
  bookSearchInput.addEventListener("input", () => {
    clearTimeout(bookSearchInputTimer);
    const q = bookSearchInput.value.trim();
    if (!q) {
      runBookPdfSearch("");
      return;
    }
    bookSearchInputTimer = setTimeout(() => {
      runBookPdfSearch(q);
    }, 280);
  });
}
if (bookSearchPrevBtn) {
  bookSearchPrevBtn.addEventListener("click", () => jumpToBookSearchHit(state.bookSearchActiveIdx - 1, false));
}
if (bookSearchNextBtn) {
  bookSearchNextBtn.addEventListener("click", () => jumpToBookSearchHit(state.bookSearchActiveIdx + 1, false));
}
if (bookSearchCloseBtn) {
  bookSearchCloseBtn.addEventListener("click", () => closeBookSearch(true));
}
const toggleBookSearchOption = (prop) => {
  state[prop] = !state[prop];
  syncBookSearchOptionButtons();
  const curQ = (bookSearchInput && bookSearchInput.value.trim()) || state.bookSearchQuery;
  if (curQ) runBookPdfSearch(curQ);
};
if (bookSearchCaseBtn) {
  bookSearchCaseBtn.addEventListener("click", () => toggleBookSearchOption("bookSearchCase"));
}
if (bookSearchWordBtn) {
  bookSearchWordBtn.addEventListener("click", () => toggleBookSearchOption("bookSearchWholeWord"));
}
if (bookSearchWildcardBtn) {
  bookSearchWildcardBtn.addEventListener("click", () => toggleBookSearchOption("bookSearchWildcard"));
}
if (bookSearchResults) {
  bookSearchResults.addEventListener("click", (e) => {
    const btn = e.target.closest(".book-search-item");
    if (!btn) return;
    const idx = parseInt(btn.dataset.hitIdx || "-1", 10);
    if (idx >= 0) jumpToBookSearchHit(idx, true);
  });
}
if (bookJumpBackBtn) {
  bookJumpBackBtn.addEventListener("click", () => {
    const hist = state.bookJumpHistory || [];
    if (!hist.length) return;
    const prev = hist.pop();
    state.bookJumpHistory = hist;
    syncBookJumpBackUi();
    if (prev && prev.page) {
      scrollToBookPage(prev.page, false, prev.page_offset_ratio || 0);
    }
  });
}
if (bookLinkPopCloseBtn) {
  bookLinkPopCloseBtn.addEventListener("click", closeBookLinkPopover);
}
if (bookLinkPopUpBtn) {
  bookLinkPopUpBtn.addEventListener("click", () => {
    if (!state.bookLinkPreview) return;
    state.bookLinkPreview.y = clamp(state.bookLinkPreview.y - 0.18, 0, 0.96);
    loadBookLinkPreviewImage(state.bookLinkPreview);
  });
}
if (bookLinkPopDownBtn) {
  bookLinkPopDownBtn.addEventListener("click", () => {
    if (!state.bookLinkPreview) return;
    state.bookLinkPreview.y = clamp(state.bookLinkPreview.y + 0.18, 0, 0.96);
    loadBookLinkPreviewImage(state.bookLinkPreview);
  });
}
const executeBookLinkPreviewJump = () => {
  const pv = state.bookLinkPreview;
  if (!pv || !pv.page) return;
  pushBookJumpOrigin();
  const targetPg = pv.page;
  const targetY = clamp(pv.y - 0.04, 0, 0.95);
  closeBookLinkPopover();
  scrollToBookPage(targetPg, false, targetY);
};
if (bookLinkPopJumpBtn) {
  bookLinkPopJumpBtn.addEventListener("click", executeBookLinkPreviewJump);
}
if (bookLinkPopImg) {
  bookLinkPopImg.addEventListener("click", executeBookLinkPreviewJump);
}
document.addEventListener("pointerdown", (e) => {
  if (bookLinkPopover && !bookLinkPopover.classList.contains("hidden")) {
    if (!bookLinkPopover.contains(e.target) && !(e.target.closest && e.target.closest(".book-pdf-link"))) {
      closeBookLinkPopover();
    }
  }
  if (bookAnnotBar && !bookAnnotBar.classList.contains("hidden")) {
    if (!bookAnnotBar.contains(e.target)) {
      closeBookAnnotBar();
    }
  }
  if (bookAnnotEditor && !bookAnnotEditor.classList.contains("hidden")) {
    if (!bookAnnotEditor.contains(e.target) && !(e.target.closest && e.target.closest(".book-annot-note-pin, mark.book-epub-hl, .book-note-mini-btn"))) {
      closeBookAnnotEditor();
    }
  }
  if (readerAnnotBar && !readerAnnotBar.classList.contains("hidden")) {
    if (!readerAnnotBar.contains(e.target)) {
      closeReaderAnnotBar();
    }
  }
  if (readerAnnotEditor && !readerAnnotEditor.classList.contains("hidden")) {
    if (!readerAnnotEditor.contains(e.target) && !(e.target.closest && e.target.closest("mark.book-epub-hl, .book-note-mini-btn"))) {
      closeReaderAnnotEditor();
    }
  }
});

// Book Highlights & Notes Event Bindings
if (bookAnnotBar) {
  bookAnnotBar.addEventListener("mousedown", (e) => e.preventDefault());
  bookAnnotBar.addEventListener("click", async (e) => {
    const colorBtn = e.target.closest("[data-hl-color]");
    if (colorBtn && pendingAnnotSelection) {
      const snap = pendingAnnotSelection;
      closeBookAnnotBar();
      closeBookLookup();
      const saved = await createBookAnnotationQuick(snap, colorBtn.dataset.hlColor || "yellow", "");
      if (saved) showToast("已添加高亮标记");
      return;
    }
  });
}
if (bookAnnotAddNoteBtn) {
  bookAnnotAddNoteBtn.addEventListener("click", () => {
    if (pendingAnnotSelection) {
      closeBookLookup();
      openBookAnnotEditorForCreate(pendingAnnotSelection);
    }
  });
}
if (bookAnnotEditor) {
  bookAnnotEditor.addEventListener("click", async (e) => {
    const colorBtn = e.target.closest("[data-ed-color]");
    if (!colorBtn || !editingAnnotCtx) return;
    const newColor = colorBtn.dataset.edColor || "yellow";
    editingAnnotCtx.color = newColor;
    state.bookLastHighlightColor = newColor;
    syncAnnotEditorColors(newColor);
    if (editingAnnotCtx.mode === "edit" && editingAnnotCtx.ann) {
      const updated = await updateExistingBookAnnotation(editingAnnotCtx.ann.id, { color: newColor });
      if (updated) editingAnnotCtx.ann = updated;
    }
  });
}
const commitBookAnnotEditor = async () => {
  if (!editingAnnotCtx) return;
  const noteVal = (bookAnnotTextarea && bookAnnotTextarea.value || "").trim();
  const color = editingAnnotCtx.color || "yellow";
  if (editingAnnotCtx.mode === "create" && editingAnnotCtx.pending) {
    const snap = editingAnnotCtx.pending;
    closeBookAnnotEditor();
    const created = await createBookAnnotationQuick(snap, color, noteVal);
    if (created) showToast(noteVal ? "已保存高亮与笔记" : "已保存高亮标记");
  } else if (editingAnnotCtx.mode === "edit" && editingAnnotCtx.ann) {
    const id = editingAnnotCtx.ann.id;
    closeBookAnnotEditor();
    const updated = await updateExistingBookAnnotation(id, { color, note: noteVal });
    if (updated) showToast("笔记已更新");
  }
};
if (bookAnnotSaveBtn) {
  bookAnnotSaveBtn.addEventListener("click", commitBookAnnotEditor);
}
if (bookAnnotTextarea) {
  bookAnnotTextarea.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      commitBookAnnotEditor();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeBookAnnotEditor();
    }
  });
}
if (bookAnnotDeleteBtn) {
  bookAnnotDeleteBtn.addEventListener("click", () => {
    if (editingAnnotCtx && editingAnnotCtx.mode === "edit" && editingAnnotCtx.ann) {
      deleteExistingBookAnnotation(editingAnnotCtx.ann.id);
    }
  });
}
if (bookAnnotCloseBtn) {
  bookAnnotCloseBtn.addEventListener("click", closeBookAnnotEditor);
}
if (bookNotesToggleBtn) {
  bookNotesToggleBtn.addEventListener("click", () => {
    if (!bookNotesPanel) return;
    const open = bookNotesPanel.classList.contains("hidden");
    if (open) {
      closeBookSearch(false);
      renderBookNotesPanel();
      bookNotesPanel.classList.remove("hidden");
      bookNotesToggleBtn.classList.add("is-active");
    } else {
      closeBookNotesPanel();
    }
  });
}
if (bookNotesCloseBtn) {
  bookNotesCloseBtn.addEventListener("click", closeBookNotesPanel);
}
if (bookNotesExportBtn) {
  bookNotesExportBtn.addEventListener("click", exportBookNotesMarkdown);
}
if (bookNotesExportBookBtn) {
  bookNotesExportBookBtn.addEventListener("click", async () => {
    const bk = state.activeBook;
    if (!bk || !bk.translated_export_ready) return;
    const url = `/api/books/${encodeURIComponent(bk.id)}/export-translated`;
    if (await desktopSaveUrlFile(url)) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}
if (bookNotesFilterRow) {
  bookNotesFilterRow.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-nf]");
    if (!btn) return;
    state.bookNotesFilter = btn.dataset.nf || "all";
    renderBookNotesPanel();
  });
}
// Click existing highlight on PDF/DjVu page (coordinate hit-test so text layer remains selectable!)
if (bookPagesStack) {
  bookPagesStack.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".book-pdf-link, .book-annot-note-pin")) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const slot = e.target.closest && e.target.closest(".book-page-slot");
    if (!slot) return;
    const pg = parseInt(slot.dataset.page || "0", 10);
    if (!pg) return;
    const sr = slot.getBoundingClientRect();
    if (!sr || sr.width < 10 || sr.height < 10) return;
    const nx = (e.clientX - sr.left) / sr.width;
    const ny = (e.clientY - sr.top) / sr.height;
    const bk = state.activeBook;
    const useZh = Boolean(bk && isInPlacePdfBook(bk) && state.bookShowTranslated && isBookPageTranslated(bk, pg));
    const hit = (state.bookAnnotations || []).find((a) => {
      if (a.kind !== "page" || a.page !== pg) return false;
      const dispRects = getBookAnnotationDisplayRects(a, useZh);
      return dispRects.some(([x0, y0, x1, y1]) => nx >= x0 - 0.004 && nx <= x1 + 0.004 && ny >= y0 - 0.004 && ny <= y1 + 0.004);
    });
    if (hit) {
      const fakeRect = { left: e.clientX - 4, right: e.clientX + 4, top: e.clientY - 8, bottom: e.clientY + 8 };
      openBookAnnotEditorForExisting(hit, fakeRect);
    }
  });
}
// Click existing highlight mark in EPUB / chapter book
if (bookEpubBodyHtml) {
  bookEpubBodyHtml.addEventListener("click", (e) => {
    const mark = e.target.closest && e.target.closest("mark.book-epub-hl");
    if (!mark) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const annId = mark.dataset.annId;
    const hit = (state.bookAnnotations || []).find((a) => a.id === annId);
    if (hit) {
      e.stopPropagation();
      openBookAnnotEditorForExisting(hit, mark.getBoundingClientRect());
    }
  });
}
if (bookThemeBtn) {
  bookThemeBtn.addEventListener("click", () => {
    applyReaderTheme(state.readerTheme === "dark" ? "light" : "dark");
    saveSettings();
  });
}
if (bookBackToPageBtn) {
  bookBackToPageBtn.addEventListener("click", () => {
    state.bookShowTranslated = false;
    applyBookTranslatedView();
  });
}
if (bookAiModelSelect) {
  bookAiModelSelect.addEventListener("change", () => {
    state.aiSummaryModel = bookAiModelSelect.value || "gemma4:12b-agent";
    syncAiModelSelect();
    saveSettings();
  });
}
if (bookAiBtn) {
  bookAiBtn.addEventListener("click", () => {
    const { ai_summary: sum } = getCurrentBookUnitAiState();
    const hasExisting = Boolean(sum && (sum.tldr_zh || sum.tldr_en || (Array.isArray(sum.points) && sum.points.length)));
    requestBookAiSummary(hasExisting);
  });
}
if (bookAiTranslateBtn) {
  bookAiTranslateBtn.addEventListener("click", () => requestBookAiTranslation(false));
}
if (bookAiTranslateRegenBtn) {
  bookAiTranslateRegenBtn.addEventListener("click", () => requestBookAiTranslation(true));
}
if (bookExportZhBtn) {
  bookExportZhBtn.addEventListener("click", async () => {
    const bk = state.activeBook;
    if (!bk || !bk.translated_export_ready) return;
    const url = `/api/books/${encodeURIComponent(bk.id)}/export-translated`;
    if (await desktopSaveUrlFile(url)) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}
if (downloadAudioLink) {
  downloadAudioLink.addEventListener("click", async (e) => {
    if (!(window.pywebview && window.pywebview.api && window.pywebview.api.save_url_file)) return;
    const href = downloadAudioLink.getAttribute("href");
    if (!href || href === "#") return;
    e.preventDefault();
    await desktopSaveUrlFile(href, downloadAudioLink.getAttribute("download") || "");
  });
}
if (downloadTextLink) {
  downloadTextLink.addEventListener("click", async (e) => {
    if (!(window.pywebview && window.pywebview.api && window.pywebview.api.save_url_file)) return;
    const href = downloadTextLink.getAttribute("href");
    if (!href || href === "#") return;
    e.preventDefault();
    await desktopSaveUrlFile(href, downloadTextLink.getAttribute("download") || "");
  });
}
if (bookLookupCloseBtn) {
  bookLookupCloseBtn.addEventListener("click", closeBookLookup);
}
if (bookLookupContent) {
  bookLookupContent.addEventListener("change", (e) => {
    const sel = e.target.closest(".rl-ai-model-select");
    if (!sel || !sel.value) return;
    state.aiSummaryModel = sel.value;
    syncAiModelSelect();
    saveSettings();
    if (lastBookLookupView) {
      if (bookAiExplainAbort) {
        try { bookAiExplainAbort.abort(); } catch (_) { }
        bookAiExplainAbort = null;
      }
      const seqSnap = bookLookupSeq;
      streamAiContextExplain(lastBookLookupView, {
        containerEl: bookLookupContent,
        isStillValid: () => seqSnap === bookLookupSeq,
        setAbort: (c) => { bookAiExplainAbort = c; },
        forceRefresh: false,
      });
    }
  });
  bookLookupContent.addEventListener("click", (e) => {
    const regenBtn = e.target.closest(".rl-ai-regen-btn");
    if (regenBtn && lastBookLookupView) {
      if (bookAiExplainAbort) {
        try { bookAiExplainAbort.abort(); } catch (_) { }
        bookAiExplainAbort = null;
      }
      const seqSnap = bookLookupSeq;
      streamAiContextExplain(lastBookLookupView, {
        containerEl: bookLookupContent,
        isStillValid: () => seqSnap === bookLookupSeq,
        setAbort: (c) => { bookAiExplainAbort = c; },
        forceRefresh: true,
      });
      return;
    }
    const btn = e.target.closest(".rl-speak-btn");
    if (!btn) return;
    const text = btn.dataset.speak || "";
    const accent = btn.dataset.accent || "us";
    if (text) speakReaderText(text, accent, btn);
  });
}
if (bookReaderScroll) {
  bookReaderScroll.addEventListener("wheel", () => {
    clearBookFsTransitionState();
  }, { passive: true });
  bookReaderScroll.addEventListener("mouseup", scheduleBookSelectionLookup);
  bookReaderScroll.addEventListener("dblclick", scheduleBookSelectionLookup);
  bookReaderScroll.addEventListener("scroll", () => {
    const bk = state.activeBook;
    if (!bk || state.bookRestoringPos || bookZoomScrollGuarding || getActiveBookFsAnchor()) return;
    if (isChapterBook(bk)) {
      scheduleSaveBookProgress();
      return;
    }
    if ((state.bookShowTranslated && !isInPlacePdfBook(bk)) || !bookPagesStack) return;
    scheduleSaveBookProgress();
    if (bookScrollSyncRaf) return;
    bookScrollSyncRaf = requestAnimationFrame(() => {
      bookScrollSyncRaf = 0;
      const midY = bookReaderScroll.scrollTop + bookReaderScroll.clientHeight * 0.35;
      const slots = bookPagesStack.querySelectorAll(".book-page-slot");
      let bestPg = state.bookCurrentPage;
      for (const s of slots) {
        if (s.offsetTop <= midY) {
          bestPg = parseInt(s.dataset.page || "1", 10);
        } else {
          break;
        }
      }
      if (bestPg !== state.bookCurrentPage) {
        state.bookCurrentPage = bestPg;
        updateBookToolbarAndInfo();
        highlightActiveBookToc();
      }
    });
  }, { passive: true });
}

if (favoritesFilterTabs) {
  favoritesFilterTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn || !btn.dataset.ffilter) return;
    state.favoritesFilter = btn.dataset.ffilter;
    favoritesFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
      el.classList.toggle("active", el === btn);
    });
    saveSettings();
    renderCatalogSidebar();
  });
}

if (historyFilterTabs) {
  historyFilterTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn || !btn.dataset.hfilter) return;
    state.historyFilter = btn.dataset.hfilter;
    historyFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
      el.classList.toggle("active", el === btn);
    });
    renderCatalogSidebar();
  });
}

if (articleFilterTabs) {
  articleFilterTabs.addEventListener("click", (e) => {
    const addBtn = e.target.closest('[data-aaction="add"]');
    if (addBtn) {
      openArticleModal();
      return;
    }
    const btn = e.target.closest(".filter-chip");
    if (!btn || !btn.dataset.afilter) return;
    state.articleFilter = btn.dataset.afilter;
    renderArticleFilterChips();
    saveSettings();
    renderCatalogSidebar();
  });
}

if (articleVoiceSelect) {
  articleVoiceSelect.addEventListener("change", () => {
    state.articleTtsVoice = articleVoiceSelect.value || "en-US-AndrewMultilingualNeural";
    syncArticleVoiceSelect();
    saveSettings();
  });
}

if (readerVoiceSelect) {
  readerVoiceSelect.addEventListener("change", () => {
    state.articleTtsVoice = readerVoiceSelect.value || "en-US-AndrewMultilingualNeural";
    syncArticleVoiceSelect();
    saveSettings();
  });
}

if (readerThemeBtn) {
  readerThemeBtn.addEventListener("click", () => {
    applyReaderTheme(state.readerTheme === "dark" ? "light" : "dark");
    saveSettings();
  });
}

if (readerAiModelSelect) {
  readerAiModelSelect.addEventListener("change", () => {
    state.aiSummaryModel = readerAiModelSelect.value || "gemma4:12b-agent";
    saveSettings();
  });
}

if (readerAiBtn) {
  readerAiBtn.addEventListener("click", () => {
    const art = state.activeArticle;
    const sum = art && art.ai_summary;
    const hasExisting = Boolean(sum && (sum.tldr_zh || sum.tldr_en || (Array.isArray(sum.points) && sum.points.length)));
    requestArticleAiSummary(hasExisting);
  });
}

if (readerAiTranslateBtn) {
  readerAiTranslateBtn.addEventListener("click", () => {
    requestArticleAiTranslation(false);
  });
}

if (readerAiTranslateRegenBtn) {
  readerAiTranslateRegenBtn.addEventListener("click", () => {
    requestArticleAiTranslation(true);
  });
}

if (readerSearchToggleBtn) {
  readerSearchToggleBtn.addEventListener("click", () => {
    if (readerSearchBar && !readerSearchBar.classList.contains("hidden")) {
      closeReaderSearch(true);
    } else {
      openReaderSearch();
    }
  });
}
if (readerSearchInput) {
  readerSearchInput.addEventListener("input", () => {
    clearTimeout(readerFindTimer);
    readerFindTimer = setTimeout(() => executeReaderSearch(readerSearchInput.value), 120);
  });
  readerSearchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!readerFindMarks.length && readerSearchInput.value.trim()) {
        executeReaderSearch(readerSearchInput.value);
      } else {
        focusReaderSearchHit(e.shiftKey ? readerFindActiveIdx - 1 : readerFindActiveIdx + 1);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeReaderSearch(true);
    }
  });
}
if (readerSearchPrevBtn) {
  readerSearchPrevBtn.addEventListener("click", () => focusReaderSearchHit(readerFindActiveIdx - 1));
}
if (readerSearchNextBtn) {
  readerSearchNextBtn.addEventListener("click", () => focusReaderSearchHit(readerFindActiveIdx + 1));
}
if (readerSearchCloseBtn) {
  readerSearchCloseBtn.addEventListener("click", () => closeReaderSearch(true));
}
if (readerSearchCaseBtn) {
  readerSearchCaseBtn.addEventListener("click", () => {
    state.readerSearchCase = !state.readerSearchCase;
    syncReaderSearchOptBtns();
    if (readerSearchInput && readerSearchInput.value.trim()) executeReaderSearch(readerSearchInput.value);
  });
}
if (readerSearchWordBtn) {
  readerSearchWordBtn.addEventListener("click", () => {
    state.readerSearchWholeWord = !state.readerSearchWholeWord;
    syncReaderSearchOptBtns();
    if (readerSearchInput && readerSearchInput.value.trim()) executeReaderSearch(readerSearchInput.value);
  });
}
if (readerSearchWildcardBtn) {
  readerSearchWildcardBtn.addEventListener("click", () => {
    state.readerSearchWildcard = !state.readerSearchWildcard;
    syncReaderSearchOptBtns();
    if (readerSearchInput && readerSearchInput.value.trim()) executeReaderSearch(readerSearchInput.value);
  });
}

if (readerLookupCloseBtn) {
  readerLookupCloseBtn.addEventListener("click", () => {
    closeReaderLookup();
  });
}
if (readerInfoToggleBtn) {
  readerInfoToggleBtn.addEventListener("click", () => {
    setReaderInfoCollapsed(!state.readerInfoCollapsed, true);
  });
}
if (readerRightToggleBtn) {
  readerRightToggleBtn.addEventListener("click", () => {
    const nextCollapsed = !state.readerRightCollapsed;
    setReaderRightCollapsed(nextCollapsed, true, !nextCollapsed);
  });
}

if (readerRightTabDict) {
  readerRightTabDict.addEventListener("click", () => setReaderRightTab("dict"));
}
if (readerRightTabNotes) {
  readerRightTabNotes.addEventListener("click", () => setReaderRightTab("notes"));
}
if (readerNotesExportBtn) {
  readerNotesExportBtn.addEventListener("click", exportArticleNotesMarkdown);
}
if (readerNotesFilterRow) {
  readerNotesFilterRow.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rnf]");
    if (!btn) return;
    state.readerNotesFilter = btn.dataset.rnf || "all";
    renderReaderNotesList();
  });
}

// Article Highlights & Notes Event Bindings
if (readerAnnotBar) {
  readerAnnotBar.addEventListener("mousedown", (e) => e.preventDefault());
  readerAnnotBar.addEventListener("click", async (e) => {
    const colorBtn = e.target.closest("[data-rhl-color]");
    if (colorBtn && readerPendingAnnot) {
      const snap = readerPendingAnnot;
      closeReaderAnnotBar();
      if (readerLookupPane) readerLookupPane.classList.remove("is-pop-open");
      const saved = await createArticleAnnotationQuick(snap, colorBtn.dataset.rhlColor || "yellow", "");
      if (saved) {
        showToast(saved.autoFavorited ? "已添加高亮，并自动离线保存与收藏" : "已添加高亮标记");
      }
      return;
    }
  });
}
if (readerAnnotAddNoteBtn) {
  readerAnnotAddNoteBtn.addEventListener("click", () => {
    if (readerPendingAnnot) {
      if (readerLookupPane) readerLookupPane.classList.remove("is-pop-open");
      openReaderAnnotEditorForCreate(readerPendingAnnot);
    }
  });
}
if (readerAnnotEditor) {
  readerAnnotEditor.addEventListener("click", async (e) => {
    const colorBtn = e.target.closest("[data-red-color]");
    if (!colorBtn || !readerEditingAnnotCtx) return;
    const newColor = colorBtn.dataset.redColor || "yellow";
    readerEditingAnnotCtx.color = newColor;
    state.readerLastHighlightColor = newColor;
    syncReaderAnnotEditorColors(newColor);
    if (readerEditingAnnotCtx.mode === "edit" && readerEditingAnnotCtx.ann) {
      const updated = await updateExistingArticleAnnotation(readerEditingAnnotCtx.ann.id, { color: newColor });
      if (updated) readerEditingAnnotCtx.ann = updated;
    }
  });
}
const commitReaderAnnotEditor = async () => {
  if (!readerEditingAnnotCtx) return;
  const noteVal = (readerAnnotTextarea && readerAnnotTextarea.value || "").trim();
  const color = readerEditingAnnotCtx.color || "yellow";
  if (readerEditingAnnotCtx.mode === "create" && readerEditingAnnotCtx.pending) {
    const snap = readerEditingAnnotCtx.pending;
    closeReaderAnnotEditor();
    const created = await createArticleAnnotationQuick(snap, color, noteVal);
    if (created) {
      const baseMsg = noteVal ? "已保存高亮与笔记" : "已保存高亮标记";
      showToast(created.autoFavorited ? `${baseMsg}，并自动离线保存与收藏` : baseMsg);
    }
  } else if (readerEditingAnnotCtx.mode === "edit" && readerEditingAnnotCtx.ann) {
    const id = readerEditingAnnotCtx.ann.id;
    closeReaderAnnotEditor();
    const updated = await updateExistingArticleAnnotation(id, { color, note: noteVal });
    if (updated) showToast("笔记已更新");
  }
};
if (readerAnnotSaveBtn) {
  readerAnnotSaveBtn.addEventListener("click", commitReaderAnnotEditor);
}
if (readerAnnotTextarea) {
  readerAnnotTextarea.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      commitReaderAnnotEditor();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeReaderAnnotEditor();
    }
  });
}
if (readerAnnotDeleteBtn) {
  readerAnnotDeleteBtn.addEventListener("click", () => {
    if (readerEditingAnnotCtx && readerEditingAnnotCtx.mode === "edit" && readerEditingAnnotCtx.ann) {
      deleteExistingArticleAnnotation(readerEditingAnnotCtx.ann.id);
    }
  });
}
if (readerAnnotCloseBtn) {
  readerAnnotCloseBtn.addEventListener("click", closeReaderAnnotEditor);
}
if (readerBodyHtml) {
  readerBodyHtml.addEventListener("click", (e) => {
    const mark = e.target.closest && e.target.closest("mark.book-epub-hl");
    if (!mark) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const annId = mark.dataset.annId;
    const hit = (state.readerAnnotations || []).find((a) => a.id === annId);
    if (hit) {
      e.stopPropagation();
      openReaderAnnotEditorForExisting(hit, mark.getBoundingClientRect());
    }
  });
}

if (readerLookupContent) {
  readerLookupContent.addEventListener("change", (e) => {
    const sel = e.target.closest(".rl-ai-model-select");
    if (!sel || !sel.value) return;
    state.aiSummaryModel = sel.value;
    syncAiModelSelect();
    saveSettings();
    if (lastReaderLookupView) {
      if (readerAiExplainAbort) {
        try { readerAiExplainAbort.abort(); } catch (_) { }
        readerAiExplainAbort = null;
      }
      const seqSnap = readerLookupSeq;
      streamAiContextExplain(lastReaderLookupView, {
        containerEl: readerLookupContent,
        isStillValid: () => seqSnap === readerLookupSeq,
        setAbort: (c) => { readerAiExplainAbort = c; },
        forceRefresh: false,
      });
    }
  });
  readerLookupContent.addEventListener("click", (e) => {
    const regenBtn = e.target.closest(".rl-ai-regen-btn");
    if (regenBtn && lastReaderLookupView) {
      if (readerAiExplainAbort) {
        try { readerAiExplainAbort.abort(); } catch (_) { }
        readerAiExplainAbort = null;
      }
      const seqSnap = readerLookupSeq;
      streamAiContextExplain(lastReaderLookupView, {
        containerEl: readerLookupContent,
        isStillValid: () => seqSnap === readerLookupSeq,
        setAbort: (c) => { readerAiExplainAbort = c; },
        forceRefresh: true,
      });
      return;
    }
    const btn = e.target.closest(".rl-speak-btn");
    if (!btn) return;
    const text = btn.dataset.speak || "";
    const accent = btn.dataset.accent || "us";
    if (text) speakReaderText(text, accent, btn);
  });
}

if (articleReaderPaper) {
  articleReaderPaper.addEventListener("mouseup", scheduleReaderSelectionLookup);
  articleReaderPaper.addEventListener("dblclick", scheduleReaderSelectionLookup);
  articleReaderPaper.addEventListener("keyup", (e) => {
    if (e.shiftKey && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      scheduleReaderSelectionLookup();
    }
  });
}

if (readerSynthesizeBtn) {
  readerSynthesizeBtn.addEventListener("click", async () => {
    const art = state.activeArticle;
    if (!art) return;
    if (art.cached || art.has_audio) {
      // Fast path: if this exact episode is already loaded in memory, resume directly without reloading audio!
      if (state.episode && state.episode.id === art.id && resumeCurrentEpisodeView({ autoPlay: true })) {
        return;
      }
      await loadEpisode(art.id, { autoPlay: true });
      return;
    }
    if (state.loadingEpisodeIds.has(art.id)) {
      showToast("该文章正在后台语音合成中…");
      return;
    }
    await startImportArticle(art, { autoPlay: true });
  });
}

if (openArticleReaderBtn) {
  openArticleReaderBtn.addEventListener("click", async () => {
    const ep = state.episode;
    if (!ep) return;
    const fromList = state.articleItems.find((x) => x.id === ep.id);
    const item = fromList || {
      id: ep.id,
      source: "article",
      title: ep.title,
      program: ep.show,
      date: ep.date,
      article_url: ep.source_url,
      story_url: ep.source_url,
      cached: true,
      has_audio: true,
    };
    await openArticleReader(item, { fromProsody: true });
  });
}

if (articleForm) {
  articleForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = (articleUrlInput && articleUrlInput.value || "").trim();
    const title = (articleTitleInput && articleTitleInput.value || "").trim();
    if (!url) {
      showToast("请输入文章 RSS 链接", true);
      return;
    }
    if (articleSubmitBtn) {
      articleSubmitBtn.disabled = true;
      articleSubmitBtn.textContent = "订阅中…";
    }
    const ok = await subscribeArticleFeed(url, title, "", "");
    if (articleSubmitBtn) {
      articleSubmitBtn.disabled = false;
      articleSubmitBtn.textContent = "订阅并拉取";
    }
    if (ok) {
      articleForm.reset();
      syncArticleVoiceSelect();
      renderArticleModalLists();
    }
  });
}

if (sidebarSourceTabs) {
  sidebarSourceTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".source-tab");
    if (!btn) return;
    const src = btn.dataset.source;
    if (src) setSidebarSource(src, true, true);
  });
}

if (podcastFilterTabs) {
  podcastFilterTabs.addEventListener("click", (e) => {
    const addBtn = e.target.closest('[data-paction="add"]');
    if (addBtn) {
      openPodcastModal();
      return;
    }
    const btn = e.target.closest(".filter-chip");
    if (!btn || !btn.dataset.pfilter) return;
    state.podcastFilter = btn.dataset.pfilter;
    renderPodcastFilterChips();
    saveSettings();
    renderCatalogSidebar();
  });
}

if (podcastForm) {
  podcastForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = (podcastUrlInput && podcastUrlInput.value || "").trim();
    const title = (podcastTitleInput && podcastTitleInput.value || "").trim();
    if (!url) {
      showToast("请输入播客 RSS 链接", true);
      return;
    }
    if (podcastSubmitBtn) {
      podcastSubmitBtn.disabled = true;
      podcastSubmitBtn.textContent = "订阅中…";
    }
    const ok = await subscribePodcastFeed(url, title, "");
    if (podcastSubmitBtn) {
      podcastSubmitBtn.disabled = false;
      podcastSubmitBtn.textContent = "订阅并拉取";
    }
    if (ok) {
      podcastForm.reset();
      renderPodcastModalLists();
    }
  });
}

catalogSearch.addEventListener("input", renderCatalogSidebar);

catalogFilterTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-chip");
  if (!btn) return;
  state.catalogFilter = btn.dataset.filter || "latest";
  catalogFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
    el.classList.toggle("active", el === btn);
  });
  saveSettings();
  renderCatalogSidebar();
});

// 1-line / 2-line / continuous scroll / dictation switcher
[mode1Btn, mode2Btn, modeScrollBtn, modeDictationBtn].filter(Boolean).forEach((btn) => {
  btn.addEventListener("click", () => {
    const m = btn.dataset.mode;
    if (!["1", "2", "scroll", "dictation"].includes(m)) return;
    if (state.displayMode === "dictation" && m !== "dictation" && state.episode) {
      captureDictationAnchor(state.episode.id);
    }
    state.displayMode = m;
    if (m === "dictation") {
      state.dictationReplayMode = false;
      state.dictationFinished = false;
    }
    setDisplayModeButtons(m);
    saveSettings();
    renderStageLines(true);
  });
});

// Original text / IPA phonetic switcher
[textOriginalBtn, textIpaBtn].filter(Boolean).forEach((btn) => {
  btn.addEventListener("click", async () => {
    const m = btn.dataset.textmode;
    if (!["original", "ipa"].includes(m) || m === state.textMode) return;
    state.textMode = m;
    setTextModeButtons(m);
    saveSettings();
    if (m === "ipa" && state.episode) {
      await ensureIpaLoaded(state.episode.id, false);
    }
    renderStageLines(true);
  });
});

// Unified Original / Saved Voices dropdown switcher
if (voiceMyBtn) {
  voiceMyBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (voiceProfileMenu && !voiceProfileMenu.classList.contains("hidden")) {
      closeVoiceProfileMenu();
      return;
    }
    const epId = state.episode ? state.episode.id : "";
    await refreshMyVoiceStatus(epId, state.selectedVoiceId);
    openVoiceProfileMenu();
  });
}
document.addEventListener("click", (e) => {
  if (!voiceProfileMenu || voiceProfileMenu.classList.contains("hidden")) return;
  if (voiceProfileMenu.contains(e.target) || (voiceMyBtn && voiceMyBtn.contains(e.target))) return;
  closeVoiceProfileMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeVoiceProfileMenu();
});

// Width & Height intensity sliders (blur after mouse/change so Space & shortcuts work immediately)
const releaseSliderFocus = (el) => {
  if (el && document.activeElement === el) el.blur();
};
widthGainSlider.addEventListener("input", () => {
  const pct = Number(widthGainSlider.value);
  state.widthGain = pct / 100;
  widthGainVal.textContent = `${pct}%`;
  if (state.flatCompare) {
    state.flatCompare = false;
    flatCompareBtn.classList.remove("active");
  }
  saveSettings();
  renderStageLines(true);
});
widthGainSlider.addEventListener("change", () => releaseSliderFocus(widthGainSlider));
widthGainSlider.addEventListener("pointerup", () => releaseSliderFocus(widthGainSlider));

heightGainSlider.addEventListener("input", () => {
  const pct = Number(heightGainSlider.value);
  state.heightGain = pct / 100;
  heightGainVal.textContent = `${pct}%`;
  if (state.flatCompare) {
    state.flatCompare = false;
    flatCompareBtn.classList.remove("active");
  }
  saveSettings();
  renderStageLines(true);
});
heightGainSlider.addEventListener("change", () => releaseSliderFocus(heightGainSlider));
heightGainSlider.addEventListener("pointerup", () => releaseSliderFocus(heightGainSlider));

ribbonToggleBtn.addEventListener("click", () => {
  state.showRibbon = !state.showRibbon;
  ribbonToggleBtn.classList.toggle("active", state.showRibbon);
  saveSettings();
  renderStageLines(true);
});

sylToggleBtn.addEventListener("click", () => {
  state.showSyllables = !state.showSyllables;
  sylToggleBtn.classList.toggle("active", state.showSyllables);
  saveSettings();
  renderStageLines(true);
});

flatCompareBtn.addEventListener("click", () => {
  state.flatCompare = !state.flatCompare;
  flatCompareBtn.classList.toggle("active", state.flatCompare);
  saveSettings();
  renderStageLines(true);
});

if (vocalsModeBtn) {
  vocalsModeBtn.addEventListener("click", () => {
    if (!state.episode) return;
    if (state.episode.has_vocals) {
      toggleContinuousVocalsMode();
    } else {
      state.cleanWordBgm = !state.cleanWordBgm;
      syncDemucsUi();
      showToast(
        state.cleanWordBgm
          ? "已开启「单字去 BGM」（点击单个单词时按需去背景音）"
          : "已关闭「单字去 BGM」（点击单个单词直接播放原音轨）"
      );
    }
  });
}

// Transport controls
playPauseBtn.addEventListener("click", togglePlay);
prevLineBtn.addEventListener("click", () => jumpLine(-1));
nextLineBtn.addEventListener("click", () => jumpLine(1));
back5Btn.addEventListener("click", () => seekToTime(getMediaTime() - 5, false, { keepVisibleOrSecondLine: true }));
fwd5Btn.addEventListener("click", () => seekToTime(getMediaTime() + 5, false, { keepVisibleOrSecondLine: true }));

loopLineBtn.addEventListener("click", () => {
  state.loopLine = !state.loopLine;
  loopLineBtn.classList.toggle("active", state.loopLine);
  saveSettings();
  drawTimeline(getMediaTime());
});

function applyPlaybackRate(rate) {
  const r = Number.isFinite(rate) && rate >= 0.25 && rate <= 1.5 ? rate : 1.0;
  audioEl.defaultPlaybackRate = r;
  audioEl.playbackRate = r;
  if (isUsingYouTube()) {
    const ytRate = isRateSupportedByYouTube(r) ? r : findNearestYouTubeRate(r);
    yt.activeRate = ytRate;
    if (yt.player && yt.ready && typeof yt.player.setPlaybackRate === "function") {
      try {
        yt.player.setPlaybackRate(ytRate);
      } catch (_) { }
    }
  }
}

speedSelect.addEventListener("change", () => {
  const r = parseFloat(speedSelect.value) || 1.0;
  if (isUsingYouTube() && !isRateSupportedByYouTube(r)) {
    syncSpeedOptionsForMedia(true);
    return;
  }
  state.preferredAudioRate = r;
  applyPlaybackRate(r);
  saveSettings();
  speedSelect.blur();
});

// Audio events (active only for local/NPR audio episodes or YouTube audio fallback)
audioEl.addEventListener("play", () => {
  if (isUsingYouTube()) return;
  applyPlaybackRate(parseFloat(speedSelect.value) || 1.0);
  updatePlayIcons();
  startTicker();
});
audioEl.addEventListener("pause", () => {
  if (isUsingYouTube() || state.audioSwapping) return;
  if (state.appMode === "speak") {
    practice.lastTickPerfMs = 0;
    stopPracticeTakeRecorder(true);
    updateMicHudIdle();
  }
  if (state.episode) {
    saveEpisodeProgress(state.episode.id, getMediaTime(), true);
  }
  updatePlayIcons();
  tick();
});
audioEl.addEventListener("ended", () => {
  if (isUsingYouTube()) return;
  if (state.appMode === "speak") {
    practice.lastTickPerfMs = 0;
    stopPracticeTakeRecorder(true);
    updateMicHudIdle();
  }
  if (state.episode && !state.loopLine) {
    saveEpisodeProgress(state.episode.id, 0, true);
  }
  updatePlayIcons();
  if (state.loopLine && state.episode) {
    const curLine = state.episode.lines[state.activeLineIdx];
    if (curLine) seekToTime(curLine.start, true);
  } else {
    handleDictationPlaybackEnded();
  }
});
audioEl.addEventListener("loadedmetadata", () => {
  if (isUsingYouTube()) return;
  applyPlaybackRate(parseFloat(speedSelect.value) || 1.0);
  if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
    durTimeLabel.textContent = formatTime(audioEl.duration);
  }
});

// Timeline scrubbing
function timelineTimeFromEvent(evt) {
  const rect = timelineWrap.getBoundingClientRect();
  const frac = clamp((evt.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  const dur = getMediaDuration();
  return { frac, time: frac * dur, x: evt.clientX - rect.left };
}

timelineWrap.addEventListener("mousemove", (evt) => {
  if (!state.episode) return;
  const { time, x } = timelineTimeFromEvent(evt);
  timelineHoverTime.textContent = formatTime(time);
  timelineHoverTime.style.left = `${x}px`;
  timelineHoverTime.classList.remove("hidden");
});
timelineWrap.addEventListener("mouseleave", () => {
  if (!state.isScrubbing) {
    timelineHoverTime.classList.add("hidden");
  }
});
timelineWrap.addEventListener("mousedown", (evt) => {
  if (!state.episode) return;
  evt.preventDefault();
  state.isScrubbing = true;
  timelineWrap.classList.add("is-scrubbing");
  const { time } = timelineTimeFromEvent(evt);
  seekToTime(time, false, { keepVisibleOrSecondLine: true });
});
window.addEventListener("mousemove", (evt) => {
  if (!state.isScrubbing || !state.episode) return;
  const { time, x } = timelineTimeFromEvent(evt);
  const rect = timelineWrap.getBoundingClientRect();
  timelineHoverTime.textContent = formatTime(time);
  timelineHoverTime.style.left = `${clamp(x, 0, rect.width)}px`;
  timelineHoverTime.classList.remove("hidden");
  seekToTime(time, false, { keepVisibleOrSecondLine: true });
});
window.addEventListener("mouseup", () => {
  if (state.isScrubbing) {
    state.isScrubbing = false;
    timelineWrap.classList.remove("is-scrubbing");
    timelineHoverTime.classList.add("hidden");
  }
});

// Drawers & Modals
transcriptToggleBtn.addEventListener("click", () => {
  openDrawer(transcriptDrawer);
  lastTranscriptActiveEl = null;
  updateTranscriptActiveLine(state.activeLineIdx, true);
});
if (bilingualToggleBtn && bilingualDrawer) {
  bilingualToggleBtn.addEventListener("click", () => {
    openDrawer(bilingualDrawer);
    lastBilingualActiveEl = null;
    loadBilingual(false);
  });
}
if (bilingualSearch) {
  bilingualSearch.addEventListener("input", renderBilingualDrawer);
}
if (bilingualRefreshBtn) {
  bilingualRefreshBtn.addEventListener("click", () => {
    loadBilingual(true);
  });
}
if (youtubeForm) {
  youtubeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = (youtubeUrlInput && youtubeUrlInput.value || "").trim();
    const removeBgm = Boolean(youtubeRemoveBgm && !youtubeRemoveBgm.disabled && youtubeRemoveBgm.checked);
    if (!url) {
      showToast("请输入有效的 YouTube 视频链接", true);
      return;
    }
    closeAllOverlays();
    youtubeForm.reset();
    await startImportYouTube(url, removeBgm);
  });
}
if (youtubeStageWrap) {
  youtubeStageWrap.addEventListener("click", (e) => {
    const btn = e.target.closest(".yt-size-btn");
    if (!btn) return;
    const sz = btn.dataset.ytsize;
    if (sz) setYouTubeSize(sz, true);
  });
}
drawerBackdrop.addEventListener("click", closeAllOverlays);
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", closeAllOverlays);
});
transcriptSearch.addEventListener("input", renderTranscriptDrawer);
if (transcriptMarkedBtn) {
  transcriptMarkedBtn.addEventListener("click", () => {
    state.transcriptOnlyMarked = !state.transcriptOnlyMarked;
    renderTranscriptDrawer();
  });
}

// Local upload form
uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = uploadAudio.files && uploadAudio.files[0];
  const text = uploadTranscript.value.trim();
  if (!file) {
    showToast("请先选择音频文件", true);
    return;
  }

  const fd = new FormData();
  fd.append("title", uploadTitle.value.trim() || file.name.replace(/\.[^.]+$/, ""));
  fd.append("audio", file);
  if (text) fd.append("transcript", text);
  const removeBgm = Boolean(uploadRemoveBgm && !uploadRemoveBgm.disabled && uploadRemoveBgm.checked);
  fd.append("remove_bgm", removeBgm ? "1" : "0");

  closeAllOverlays();
  const initProgressMsg = !text
    ? (removeBgm
        ? "正在上传本地音频（将依次执行去背景音乐、Whisper 识别字幕与韵律对齐）..."
        : "正在上传本地音频（未提供文本，将自动调用本地 Whisper 识别字幕）...")
    : (removeBgm
        ? "正在上传本地音频（将执行 Demucs 整轨去背景音乐）..."
        : "正在上传本地音频与文本...");
  showJobProgress(initProgressMsg, 0.12);
  try {
    const resp = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    uploadForm.reset();
    pollJob(data.job_id, { originSource: state.sidebarSource });
  } catch (err) {
    hideJobProgress();
    showToast("上传失败: " + err.message, true);
  }
});

// Keyboard shortcuts
window.addEventListener("keydown", (e) => {
  const target = e.target;
  const tag = (target && target.tagName) || "";
  const inputType = tag === "INPUT" ? String(target.type || "text").toLowerCase() : "";
  const isTextInput =
    tag === "TEXTAREA" ||
    (tag === "INPUT" && !["range", "checkbox", "radio", "button", "submit"].includes(inputType)) ||
    (target && target.isContentEditable);
  if (isTextInput || tag === "SELECT") return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const inArticleReader = Boolean(articleReaderStage && !articleReaderStage.classList.contains("hidden"));
  if (inArticleReader && ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) {
    return;
  }

  if (e.code === "Space") {
    e.preventDefault();
    if (tag === "INPUT" && target.blur) target.blur();
    togglePlay();
  } else if (e.code === "ArrowLeft") {
    e.preventDefault();
    seekToTime(getMediaTime() - 5, false, { keepVisibleOrSecondLine: true });
  } else if (e.code === "ArrowRight") {
    e.preventDefault();
    seekToTime(getMediaTime() + 5, false, { keepVisibleOrSecondLine: true });
  } else if (e.code === "ArrowUp") {
    e.preventDefault();
    jumpLine(-1);
  } else if (e.code === "ArrowDown") {
    e.preventDefault();
    jumpLine(1);
  } else if (e.key === "b" || e.key === "B") {
    setSidebarPinned(!state.sidebarPinned, true);
  } else if (e.key === "m" || e.key === "M") {
    if (!state.episode || !state.episode.words || !state.episode.words.length) return;
    e.preventDefault();
    if (state.hoveredWord) {
      toggleWordMark(state.hoveredWord);
    } else {
      const idx = findGlobalWordIndexAtTime(getMediaTime());
      const w = state.episode.words[idx];
      if (w) toggleWordMark(w);
    }
  } else if (e.key === "l" || e.key === "L") {
    loopLineBtn.click();
  } else if (e.key === "n" || e.key === "N") {
    e.preventDefault();
    flatCompareBtn.click();
  } else if (e.key === "f" || e.key === "F") {
    if (state.appMode === "listen" && state.episode) {
      e.preventDefault();
      setListenFullscreen(!state.listenFullscreen, true);
    }
  } else if (e.key === "t" || e.key === "T") {
    if (inArticleReader || !state.episode) return;
    if (transcriptDrawer.classList.contains("hidden")) {
      openDrawer(transcriptDrawer);
      lastTranscriptActiveEl = null;
      updateTranscriptActiveLine(state.activeLineIdx, true);
    } else {
      closeAllOverlays();
    }
  } else if (e.key === "g" || e.key === "G") {
    if (inArticleReader || !state.episode) return;
    if (bilingualDrawer && bilingualDrawer.classList.contains("hidden")) {
      openDrawer(bilingualDrawer);
      lastBilingualActiveEl = null;
      loadBilingual(false);
    } else {
      closeAllOverlays();
    }
  } else if (e.key === "Escape") {
    const anyOverlayOpen =
      (transcriptDrawer && !transcriptDrawer.classList.contains("hidden")) ||
      (bilingualDrawer && !bilingualDrawer.classList.contains("hidden")) ||
      (uploadModal && !uploadModal.classList.contains("hidden")) ||
      (youtubeModal && !youtubeModal.classList.contains("hidden")) ||
      (podcastModal && !podcastModal.classList.contains("hidden")) ||
      (articleModal && !articleModal.classList.contains("hidden"));
    if (anyOverlayOpen) {
      closeAllOverlays();
    } else if (state.listenFullscreen) {
      setListenFullscreen(false, true);
    }
  }
});

// ------------------------------------------------------------------------
// Listen Mode Fullscreen (floating top-right icon + bottom-hover transport bar)
// ------------------------------------------------------------------------
let fsBtnHideTimer = null;
let isHoveringFsBtn = false;
let fsTransportHideTimer = null;
let isHoveringFsTransport = false;
let lastFsPtrX = -1;
let lastFsPtrY = -1;

function hideFsBtn() {
  if (stageFullscreenBtn) stageFullscreenBtn.classList.remove("is-visible");
}

function scheduleFsBtnHide(delayMs = 2000) {
  clearTimeout(fsBtnHideTimer);
  if (isHoveringFsBtn) return;
  fsBtnHideTimer = setTimeout(hideFsBtn, delayMs);
}

function revealFsBtnOnActivity() {
  if (!stageFullscreenBtn || state.appMode !== "listen" || !state.episode) {
    hideFsBtn();
    return;
  }
  stageFullscreenBtn.classList.remove("hidden");
  stageFullscreenBtn.classList.add("is-visible");
  scheduleFsBtnHide(2000);
}

function isPointerInFsBottomZone(clientY) {
  if (!transportBar || !Number.isFinite(clientY)) return false;
  const isOpen = transportBar.classList.contains("fs-peek");
  const zoneH = isOpen ? Math.max(88, (transportBar.offsetHeight || 72) + 14) : 72;
  return window.innerHeight - clientY <= zoneH;
}

function hideFsTransport() {
  clearTimeout(fsTransportHideTimer);
  if (transportBar) transportBar.classList.remove("fs-peek");
}

function showFsTransportWithIdleTimer() {
  if (!state.listenFullscreen || !transportBar || !state.episode) {
    hideFsTransport();
    return;
  }
  transportBar.classList.add("fs-peek");
  clearTimeout(fsTransportHideTimer);
  fsTransportHideTimer = setTimeout(() => {
    if (!state.listenFullscreen) return;
    if (state.isScrubbing || document.activeElement === speedSelect) {
      showFsTransportWithIdleTimer();
      return;
    }
    hideFsTransport();
  }, 5000);
}

function setListenFullscreen(enable, syncNative = true) {
  const want = Boolean(enable) && state.appMode === "listen";
  state.listenFullscreen = want;
  document.body.classList.toggle("listen-fullscreen", want);
  isHoveringFsTransport = false;
  hideFsTransport();

  if (stageFullscreenBtn) {
    const enterIcon = stageFullscreenBtn.querySelector(".fs-icon-enter");
    const exitIcon = stageFullscreenBtn.querySelector(".fs-icon-exit");
    if (enterIcon) enterIcon.classList.toggle("hidden", want);
    if (exitIcon) exitIcon.classList.toggle("hidden", !want);
    const tip = want ? "退出全屏 (F / Esc)" : "全屏模式 (F)";
    stageFullscreenBtn.title = tip;
    stageFullscreenBtn.setAttribute("aria-label", tip);
  }

  if (syncNative) {
    try {
      if (want && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!want && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}
  }

  // After toggling, fade the icon back out once cursor rests
  isHoveringFsBtn = false;
  scheduleFsBtnHide(1600);
  scheduleRefit();
}

if (stageFullscreenBtn) {
  stageFullscreenBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setListenFullscreen(!state.listenFullscreen, true);
  });
  stageFullscreenBtn.addEventListener("mouseenter", () => {
    isHoveringFsBtn = true;
    clearTimeout(fsBtnHideTimer);
    if (state.appMode === "listen" && state.episode) {
      stageFullscreenBtn.classList.add("is-visible");
    }
  });
  stageFullscreenBtn.addEventListener("mouseleave", () => {
    isHoveringFsBtn = false;
    scheduleFsBtnHide(1200);
  });
}

if (transportBar) {
  transportBar.addEventListener("mouseenter", () => {
    isHoveringFsTransport = true;
    if (state.listenFullscreen) showFsTransportWithIdleTimer();
  });
  transportBar.addEventListener("mouseleave", () => {
    isHoveringFsTransport = false;
    if (state.listenFullscreen && !state.isScrubbing && document.activeElement !== speedSelect) {
      hideFsTransport();
    }
  });
  transportBar.addEventListener("click", () => {
    if (state.listenFullscreen && transportBar.classList.contains("fs-peek")) {
      showFsTransportWithIdleTimer();
    }
  });
}

if (speedSelect) {
  speedSelect.addEventListener("blur", () => {
    if (state.listenFullscreen && transportBar && transportBar.classList.contains("fs-peek")) {
      if (!isHoveringFsTransport && !isPointerInFsBottomZone(lastFsPtrY)) {
        hideFsTransport();
      } else {
        showFsTransportWithIdleTimer();
      }
    }
  });
}

window.addEventListener("mouseup", () => {
  if (state.listenFullscreen && transportBar && transportBar.classList.contains("fs-peek")) {
    if (!isHoveringFsTransport && !isPointerInFsBottomZone(lastFsPtrY)) {
      hideFsTransport();
    } else {
      showFsTransportWithIdleTimer();
    }
  }
});

document.addEventListener("mousemove", (e) => {
  if (Math.abs(e.clientX - lastFsPtrX) <= 2 && Math.abs(e.clientY - lastFsPtrY) <= 2) {
    return;
  }
  lastFsPtrX = e.clientX;
  lastFsPtrY = e.clientY;
  revealFsBtnOnActivity();

  // Reveal floating sidebar when cursor reaches the left edge (unpinned & non-fullscreen)
  if (!state.sidebarPinned && !state.listenFullscreen) {
    const anyModalOpen =
      (uploadModal && !uploadModal.classList.contains("hidden")) ||
      (youtubeModal && !youtubeModal.classList.contains("hidden")) ||
      (podcastModal && !podcastModal.classList.contains("hidden")) ||
      (articleModal && !articleModal.classList.contains("hidden"));
    if (!anyModalOpen && e.clientX <= 14) {
      clearTimeout(sidebarHideTimer);
      if (!state.sidebarHoverOpen) setFloatingSidebarOpen(true);
    }
  }

  if (state.listenFullscreen && transportBar) {
    if (state.isScrubbing || isHoveringFsTransport || isPointerInFsBottomZone(e.clientY)) {
      showFsTransportWithIdleTimer();
    } else if (transportBar.classList.contains("fs-peek") && document.activeElement !== speedSelect) {
      hideFsTransport();
    }
  }
}, { passive: true });

document.addEventListener("touchstart", (e) => {
  revealFsBtnOnActivity();
  if (state.listenFullscreen && transportBar) {
    const touch = e.touches && e.touches[0];
    if (touch && window.innerHeight - touch.clientY <= 84) {
      showFsTransportWithIdleTimer();
    } else if (transportBar.classList.contains("fs-peek") && !transportBar.contains(e.target)) {
      hideFsTransport();
    }
  }
}, { passive: true });

document.addEventListener("mouseleave", () => {
  isHoveringFsBtn = false;
  isHoveringFsTransport = false;
  scheduleFsBtnHide(350);
  if (state.listenFullscreen && !state.isScrubbing && document.activeElement !== speedSelect) {
    hideFsTransport();
  }
});

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && state.listenFullscreen) {
    setListenFullscreen(false, false);
  }
});

// Re-fit lines cleanly on window or sidebar resize
let resizeTimer = null;
let lastStageWrapW = 0;
let lastStageWrapH = 0;
function scheduleRefit() {
  if (!prosodyStage || prosodyStage.classList.contains("hidden")) return;
  if (!stageCanvasWrap) return;
  const w = Math.round(stageCanvasWrap.clientWidth || 0);
  const h = Math.round(stageCanvasWrap.clientHeight || 0);
  if (w <= 0 || h <= 0) return;
  if (lastStageWrapW > 0 && lastStageWrapH > 0 && Math.abs(w - lastStageWrapW) < 2 && Math.abs(h - lastStageWrapH) < 2) {
    return;
  }
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!prosodyStage || prosodyStage.classList.contains("hidden") || !stageCanvasWrap) return;
    const cw = Math.round(stageCanvasWrap.clientWidth || 0);
    const ch = Math.round(stageCanvasWrap.clientHeight || 0);
    if (cw <= 0 || ch <= 0) return;
    if (lastStageWrapW > 0 && lastStageWrapH > 0 && Math.abs(cw - lastStageWrapW) < 2 && Math.abs(ch - lastStageWrapH) < 2) {
      return;
    }
    lastStageWrapW = cw;
    lastStageWrapH = ch;
    renderStageLines(true);
    drawTimeline(getMediaTime());
  }, 80);
}
window.addEventListener("resize", scheduleRefit);
if (typeof ResizeObserver !== "undefined" && stageCanvasWrap) {
  new ResizeObserver(scheduleRefit).observe(stageCanvasWrap);
}

// Native desktop WebView reload shortcut (Cmd/Ctrl+R)
window.addEventListener("keydown", (e) => {
  if (window.pywebview && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key === "r" || e.key === "R")) {
    e.preventDefault();
    window.location.reload();
  }
});

// Desktop App lifecycle bridge: keep WebSocket open while window is alive so closing the window stops server.py
let desktopAppWs = null;
let desktopAppUnloading = false;
(function initDesktopAppBridge() {
  let isDesktop = false;
  try {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("desktop_app") === "1") {
      isDesktop = true;
      sessionStorage.setItem("prosody_desktop_app", "1");
    } else if (sessionStorage.getItem("prosody_desktop_app") === "1") {
      isDesktop = true;
    }
  } catch (_) { }
  if (!isDesktop) return;

  const connectWs = () => {
    if (desktopAppUnloading) return;
    try {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/api/desktop/ws`);
      desktopAppWs = ws;
      ws.addEventListener("close", () => {
        if (desktopAppWs === ws) desktopAppWs = null;
        if (!desktopAppUnloading) {
          setTimeout(connectWs, 600);
        }
      });
    } catch (_) { }
  };
  connectWs();
})();

// Persist current episode & book line position on tab close / Cmd+R refresh
const flushCurrentProgressOnLeave = () => {
  desktopAppUnloading = true;
  if (state.episode && state.episode.id) {
    const t = state.isReplayingPractice ? practice.replay.savedMediaTime : getMediaTime();
    saveEpisodeProgress(state.episode.id, t, true, true);
    captureDictationAnchor(state.episode.id, t);
  }
  if (state.activeBook && bookReaderStage && !bookReaderStage.classList.contains("hidden")) {
    saveBookProgressNow(true);
  }
  if (desktopAppWs && desktopAppWs.readyState === WebSocket.OPEN) {
    try { desktopAppWs.close(1000, "window closed"); } catch (_) { }
  }
};
window.addEventListener("pagehide", flushCurrentProgressOnLeave);
window.addEventListener("beforeunload", flushCurrentProgressOnLeave);

// ------------------------------------------------------------------------
// Bootstrap
// ------------------------------------------------------------------------
(async function init() {
  // 1. Synchronous restore from localStorage (zero flicker)
  loadProgressFromLocalStorage();
  let localCfg = null;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      localCfg = JSON.parse(raw);
      applySettings(localCfg);
    } else {
      setSidebarPinned(false, false);
    }
  } catch (_) {
    setSidebarPinned(false, false);
  }

  // 2. Also load portable server-side data/_settings.json (survives browser/computer switches)
  try {
    const resp = await fetch("/api/settings");
    if (resp.ok) {
      const srvCfg = await resp.json();
      if (srvCfg && Object.keys(srvCfg).length > 0) {
        const srvTime = Number(srvCfg.updatedAt || 0);
        const locTime = Number((localCfg && localCfg.updatedAt) || 0);
        if (!localCfg || srvTime >= locTime) {
          applySettings(srvCfg);
        }
      }
    }
  } catch (_) { }

  // 3. Load local downloaded episodes, favorites, history, books & merge server-side playback progress
  const [localItems, , , booksList] = await Promise.all([
    loadLocalCachedEpisodes(),
    loadFavorites(false),
    loadHistory(false),
    loadBooksList(false, false),
    syncProgressFromServer(),
  ]);

  // 4. Fetch latest catalogs, local Ollama models & capabilities in background
  fetchCapabilities();
  fetchAiModels();
  refreshCatalog(false);
  refreshPodcastCatalog(false);
  const artPromise = refreshArticleCatalog(false);

  // 5. Restore the right-hand view consistently with the user's last view and keep sidebar tab aligned
  if (state.lastView === "book" && Array.isArray(booksList) && booksList.length) {
    if (state.sidebarSource !== "book") setSidebarSource("book", false, false);
    const targetBookId = (state.selectedBookId && booksList.some((b) => b.id === state.selectedBookId))
      ? state.selectedBookId
      : booksList[0].id;
    selectAndOpenBook(targetBookId, false);
  } else if (state.lastView === "article" && state.lastArticle && state.lastArticle.id) {
    if (!["article", "favorites", "history"].includes(state.sidebarSource)) {
      setSidebarSource("article", false, false);
    }
    openArticleReader(state.lastArticle, { skipHistory: true });
  } else if (state.sidebarSource === "book" && Array.isArray(booksList) && booksList.length) {
    const targetBookId = (state.selectedBookId && booksList.some((b) => b.id === state.selectedBookId))
      ? state.selectedBookId
      : booksList[0].id;
    selectAndOpenBook(targetBookId, false);
  } else if (state.sidebarSource === "article") {
    // User exited on the 文章 tab before lastArticle was saved: open first matching article instead of an unrelated audio episode
    const artItems = await artPromise;
    if (!state.activeArticle && !state.episode && Array.isArray(artItems) && artItems.length) {
      const aFilter = state.articleFilter;
      const firstMatch = artItems.find((it) => {
        if (aFilter === "cached") return Boolean(it.cached);
        if (aFilter && aFilter !== "all") {
          const g = (it.group || it.program_tag || it.program || "").trim();
          return g === aFilter || it.feed_id === aFilter;
        }
        return true;
      }) || artItems[0];
      if (firstMatch) openArticleReader(firstMatch, { skipHistory: true });
    }
  } else {
    const preferred = state.lastEpisodeId
      ? localItems.find((e) => e.id === state.lastEpisodeId)
      : null;
    const target = preferred || localItems[0];
    if (target) {
      if (state.sidebarSource === "book" || state.sidebarSource === "article") {
        const mt = target.media_type || "";
        const idStr = String(target.id || "");
        const fallbackSrc = (mt === "youtube" || target.youtube_id) ? "youtube"
          : (idStr.startsWith("local-") ? "local"
            : (idStr.startsWith("pod-") ? "podcast" : "npr"));
        setSidebarSource(fallbackSrc, false, false);
      }
      loadEpisode(target.id, { skipHistory: true });
    }
  }
})();
