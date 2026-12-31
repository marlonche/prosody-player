/* ==========================================================================
   Prosody Stage — Core DOM, State, Kinetic Prosody Engine & Audio Player
   ========================================================================== */
"use strict";


const SPEAKER_PALETTE = [
  "#5ce1e6", // cyan
  "#ff9868", // coral
  "#b69bff", // violet
  "#e599f7", // orchid (avoid green so speakers never clash with marked vocab green)
  "#ff7b9c", // rose
  "#7fb3ff", // sky
  "#ffd166", // amber
];

// ------------------------------------------------------------------------
// DOM References
// ------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const sidebarHoverZone = $("sidebarHoverZone");
const nprSidebar = $("nprSidebar");
const pinSidebarBtn = $("pinSidebarBtn");
const refreshCatalogBtn = $("refreshCatalogBtn");
const addPodcastBtn = $("addPodcastBtn");
const sidebarSourceTabs = $("sidebarSourceTabs");
const catalogCountBadge = $("catalogCountBadge");
const catalogSearch = $("catalogSearch");
const catalogFilterTabs = $("catalogFilterTabs");
const podcastFilterTabs = $("podcastFilterTabs");
const articleFilterTabs = $("articleFilterTabs");
const favoritesFilterTabs = $("favoritesFilterTabs");
const historyFilterTabs = $("historyFilterTabs");
const bookSelectorRow = $("bookSelectorRow");
const bookSelect = $("bookSelect");
const deleteBookBtn = $("deleteBookBtn");
const catalogList = $("catalogList");

const podcastModal = $("podcastModal");
const podcastForm = $("podcastForm");
const podcastUrlInput = $("podcastUrlInput");
const podcastTitleInput = $("podcastTitleInput");
const podcastSubmitBtn = $("podcastSubmitBtn");
const podcastPresetList = $("podcastPresetList");
const podcastSubsSection = $("podcastSubsSection");
const podcastSubsCount = $("podcastSubsCount");
const podcastSubsList = $("podcastSubsList");

const articleModal = $("articleModal");
const articleForm = $("articleForm");
const articleUrlInput = $("articleUrlInput");
const articleTitleInput = $("articleTitleInput");
const articleVoiceSelect = $("articleVoiceSelect");
const articleSubmitBtn = $("articleSubmitBtn");
const articlePresetList = $("articlePresetList");
const articleSubsSection = $("articleSubsSection");
const articleSubsCount = $("articleSubsCount");
const articleSubsList = $("articleSubsList");

const jobBanner = $("jobBanner");
const jobMessage = $("jobMessage");
const jobPercent = $("jobPercent");
const jobFill = $("jobFill");
const toastEl = $("toast");

const episodeMetaBar = $("episodeMetaBar");
const epDateBadge = $("epDateBadge");
const epTitle = $("epTitle");
const openArticleReaderBtn = $("openArticleReaderBtn");
const downloadAudioLink = $("downloadAudioLink");
const downloadTextLink = $("downloadTextLink");
const sourceNprLink = $("sourceNprLink");

const articleReaderStage = $("articleReaderStage");
const articleReaderScroll = $("articleReaderScroll");
const articleReaderPaper = $("articleReaderPaper");
const readerToolbarTitle = $("readerToolbarTitle");
const readerSearchToggleBtn = $("readerSearchToggleBtn");
const readerSearchBar = $("readerSearchBar");
const readerSearchInput = $("readerSearchInput");
const readerSearchCount = $("readerSearchCount");
const readerSearchPrevBtn = $("readerSearchPrevBtn");
const readerSearchNextBtn = $("readerSearchNextBtn");
const readerSearchCloseBtn = $("readerSearchCloseBtn");
const readerSearchCaseBtn = $("readerSearchCaseBtn");
const readerSearchWordBtn = $("readerSearchWordBtn");
const readerSearchWildcardBtn = $("readerSearchWildcardBtn");
const readerVoiceSelect = $("readerVoiceSelect");
const readerSynthesizeBtn = $("readerSynthesizeBtn");
const readerThemeBtn = $("readerThemeBtn");
const readerSourceLink = $("readerSourceLink");
const readerKicker = $("readerKicker");
const readerHeadline = $("readerHeadline");
const readerByline = $("readerByline");
const readerHeroWrap = $("readerHeroWrap");
const readerHeroImg = $("readerHeroImg");
const readerBodyHtml = $("readerBodyHtml");
const readerExcerptNotice = $("readerExcerptNotice");
const readerExcerptLink = $("readerExcerptLink");
const readerLookupPane = $("readerLookupPane");
const readerLookupContent = $("readerLookupContent");
const readerLookupCloseBtn = $("readerLookupCloseBtn");
const readerRightToggleBtn = $("readerRightToggleBtn");
const readerRightTabDict = $("readerRightTabDict");
const readerRightTabNotes = $("readerRightTabNotes");
const readerNotesExportBtn = $("readerNotesExportBtn");
const readerNotesBody = $("readerNotesBody");
const readerNotesFilterRow = $("readerNotesFilterRow");
const readerNotesList = $("readerNotesList");
const readerAnnotBar = $("readerAnnotBar");
const readerAnnotAddNoteBtn = $("readerAnnotAddNoteBtn");
const readerAnnotEditor = $("readerAnnotEditor");
const readerAnnotQuote = $("readerAnnotQuote");
const readerAnnotTextarea = $("readerAnnotTextarea");
const readerAnnotSaveBtn = $("readerAnnotSaveBtn");
const readerAnnotDeleteBtn = $("readerAnnotDeleteBtn");
const readerAnnotCloseBtn = $("readerAnnotCloseBtn");
const readerInfoPane = $("readerInfoPane");
const readerInfoToggleBtn = $("readerInfoToggleBtn");
const readerInfoSource = $("readerInfoSource");
const readerInfoDate = $("readerInfoDate");
const readerInfoTitle = $("readerInfoTitle");
const readerInfoMeta = $("readerInfoMeta");
const readerInfoSummaryWrap = $("readerInfoSummaryWrap");
const readerInfoSummary = $("readerInfoSummary");
const readerAiModelSelect = $("readerAiModelSelect");
const readerAiTranslateGroup = $("readerAiTranslateGroup");
const readerAiTranslateBtn = $("readerAiTranslateBtn");
const readerAiTranslateRegenBtn = $("readerAiTranslateRegenBtn");
const readerAiBtn = $("readerAiBtn");
const readerAiBody = $("readerAiBody");

const bookModal = $("bookModal");
const bookUploadForm = $("bookUploadForm");
const bookFileInput = $("bookFileInput");
const bookUploadTitleInput = $("bookUploadTitleInput");
const bookUploadSubmitBtn = $("bookUploadSubmitBtn");
const bookLinkForm = $("bookLinkForm");
const bookPathInput = $("bookPathInput");
const bookLinkTitleInput = $("bookLinkTitleInput");
const bookLinkSubmitBtn = $("bookLinkSubmitBtn");

const bookReaderStage = $("bookReaderStage");
const bookFormatBadge = $("bookFormatBadge");
const bookToolbarTitle = $("bookToolbarTitle");
const bookJumpBackBtn = $("bookJumpBackBtn");
const bookSearchToggleBtn = $("bookSearchToggleBtn");
const bookNotesToggleBtn = $("bookNotesToggleBtn");
const bookPrevBtn = $("bookPrevBtn");
const bookPageInput = $("bookPageInput");
const bookTotalLabel = $("bookTotalLabel");
const bookNextBtn = $("bookNextBtn");
const bookZoomGroup = $("bookZoomGroup");
const bookZoomOutBtn = $("bookZoomOutBtn");
const bookZoomResetBtn = $("bookZoomResetBtn");
const bookZoomInBtn = $("bookZoomInBtn");
const bookFitWidthBtn = $("bookFitWidthBtn");
const bookThemeBtn = $("bookThemeBtn");
const bookFullscreenBtn = $("bookFullscreenBtn");
const bookFsExitBtn = $("bookFsExitBtn");
const bookReaderScroll = $("bookReaderScroll");
const bookInfoPane = $("bookInfoPane");
const bookInfoToggleBtn = $("bookInfoToggleBtn");
const bookEpubPaper = $("bookEpubPaper");
const bookEpubKicker = $("bookEpubKicker");
const bookEpubHeadline = $("bookEpubHeadline");
const bookEpubBodyHtml = $("bookEpubBodyHtml");
const bookEpubPrevChBtn = $("bookEpubPrevChBtn");
const bookEpubChCounter = $("bookEpubChCounter");
const bookEpubNextChBtn = $("bookEpubNextChBtn");
const bookPagesStack = $("bookPagesStack");
const bookPageZhPaper = $("bookPageZhPaper");
const bookPageZhBadge = $("bookPageZhBadge");
const bookBackToPageBtn = $("bookBackToPageBtn");
const bookPageZhTitle = $("bookPageZhTitle");
const bookPageZhBody = $("bookPageZhBody");
const bookInfoFormat = $("bookInfoFormat");
const bookInfoMode = $("bookInfoMode");
const bookInfoTitle = $("bookInfoTitle");
const bookInfoMeta = $("bookInfoMeta");
const bookAiModelSelect = $("bookAiModelSelect");
const bookAiBtn = $("bookAiBtn");
const bookAiTranslateGroup = $("bookAiTranslateGroup");
const bookAiTranslateBtn = $("bookAiTranslateBtn");
const bookAiTranslateRegenBtn = $("bookAiTranslateRegenBtn");
const bookExportZhBtn = $("bookExportZhBtn");
const bookTranslatedRanges = $("bookTranslatedRanges");
const bookAiBody = $("bookAiBody");
const bookLookupPane = $("bookLookupPane");
const bookLookupCloseBtn = $("bookLookupCloseBtn");
const bookSearchPanel = $("bookSearchPanel");
const bookSearchInput = $("bookSearchInput");
const bookSearchCount = $("bookSearchCount");
const bookSearchPrevBtn = $("bookSearchPrevBtn");
const bookSearchNextBtn = $("bookSearchNextBtn");
const bookSearchCloseBtn = $("bookSearchCloseBtn");
const bookSearchCaseBtn = $("bookSearchCaseBtn");
const bookSearchWordBtn = $("bookSearchWordBtn");
const bookSearchWildcardBtn = $("bookSearchWildcardBtn");
const bookSearchResults = $("bookSearchResults");
const bookLinkPopover = $("bookLinkPopover");
const bookLinkPopTitle = $("bookLinkPopTitle");
const bookLinkPopUpBtn = $("bookLinkPopUpBtn");
const bookLinkPopDownBtn = $("bookLinkPopDownBtn");
const bookLinkPopJumpBtn = $("bookLinkPopJumpBtn");
const bookLinkPopCloseBtn = $("bookLinkPopCloseBtn");
const bookLinkPopStatus = $("bookLinkPopStatus");
const bookLinkPopImg = $("bookLinkPopImg");
const bookAnnotBar = $("bookAnnotBar");
const bookAnnotAddNoteBtn = $("bookAnnotAddNoteBtn");
const bookAnnotEditor = $("bookAnnotEditor");
const bookAnnotQuote = $("bookAnnotQuote");
const bookAnnotTextarea = $("bookAnnotTextarea");
const bookAnnotSaveBtn = $("bookAnnotSaveBtn");
const bookAnnotDeleteBtn = $("bookAnnotDeleteBtn");
const bookAnnotCloseBtn = $("bookAnnotCloseBtn");
const bookNotesPanel = $("bookNotesPanel");
const bookNotesTitle = $("bookNotesTitle");
const bookNotesExportBookBtn = $("bookNotesExportBookBtn");
const bookNotesExportBtn = $("bookNotesExportBtn");
const bookNotesCloseBtn = $("bookNotesCloseBtn");
const bookNotesFilterRow = $("bookNotesFilterRow");
const bookNotesList = $("bookNotesList");
const bookLookupContent = $("bookLookupContent");

const emptyState = $("emptyState");
const prosodyStage = $("prosodyStage");
const youtubeStageWrap = $("youtubeStageWrap");
const ytPlayerMount = $("ytPlayerMount");
const stageCanvasWrap = $("stageCanvasWrap");
const linesContainer = $("linesContainer");
const wordTooltip = $("wordTooltip");

const mode1Btn = $("mode1Btn");
const mode2Btn = $("mode2Btn");
const modeScrollBtn = $("modeScrollBtn");
const modeDictationBtn = $("modeDictationBtn");
const textOriginalBtn = $("textOriginalBtn");
const textIpaBtn = $("textIpaBtn");
const voiceMyBtn = $("voiceMyBtn");
const voiceProfileMenu = $("voiceProfileMenu");
const extractVoiceBtn = $("extractVoiceBtn");
const widthGainSlider = $("widthGainSlider");
const widthGainVal = $("widthGainVal");
const heightGainSlider = $("heightGainSlider");
const heightGainVal = $("heightGainVal");
const ribbonToggleBtn = $("ribbonToggleBtn");
const sylToggleBtn = $("sylToggleBtn");
const flatCompareBtn = $("flatCompareBtn");
const vocalsModeBtn = $("vocalsModeBtn");

const transportBar = $("transportBar");
const timelineWrap = $("timelineWrap");
const progressLoopRange = $("progressLoopRange");
const progressFill = $("progressFill");
const progressThumb = $("progressThumb");
const timelineHoverTime = $("timelineHoverTime");
const curTimeLabel = $("curTimeLabel");
const durTimeLabel = $("durTimeLabel");
const lineCounterLabel = $("lineCounterLabel");
const prevLineBtn = $("prevLineBtn");
const nextLineBtn = $("nextLineBtn");
const back5Btn = $("back5Btn");
const fwd5Btn = $("fwd5Btn");
const playPauseBtn = $("playPauseBtn");
const playIcon = $("playIcon");
const pauseIcon = $("pauseIcon");
const loopLineBtn = $("loopLineBtn");
const speedSelect = $("speedSelect");

const transcriptToggleBtn = $("transcriptToggleBtn");
const transcriptDrawer = $("transcriptDrawer");
const transcriptSearch = $("transcriptSearch");
const transcriptMarkedBtn = $("transcriptMarkedBtn");
const transcriptList = $("transcriptList");

const bilingualToggleBtn = $("bilingualToggleBtn");
const bilingualDrawer = $("bilingualDrawer");
const bilingualSearch = $("bilingualSearch");
const bilingualRefreshBtn = $("bilingualRefreshBtn");
const bilingualList = $("bilingualList");
const bilingualCache = new Map();
let bilingualLoadingForId = null;
let lastBilingualActiveEl = null;
let lastTranscriptActiveEl = null;

const youtubeModal = $("youtubeModal");
const youtubeForm = $("youtubeForm");
const youtubeUrlInput = $("youtubeUrlInput");
const youtubeRemoveBgm = $("youtubeRemoveBgm");
const ytRemoveBgmLabel = $("ytRemoveBgmLabel");
const ytRemoveBgmHint = $("ytRemoveBgmHint");
const youtubeSubmitBtn = $("youtubeSubmitBtn");

const uploadModal = $("uploadModal");
const uploadForm = $("uploadForm");
const uploadTitle = $("uploadTitle");
const uploadAudio = $("uploadAudio");
const uploadTranscript = $("uploadTranscript");
const uploadRemoveBgm = $("uploadRemoveBgm");
const uploadRemoveBgmLabel = $("uploadRemoveBgmLabel");
const uploadRemoveBgmHint = $("uploadRemoveBgmHint");

const listenModeBtn = $("listenModeBtn");
const speakModeBtn = $("speakModeBtn");
const practiceHud = $("practiceHud");
const scoreTotalVal = $("scoreTotalVal");
const scorePitchBar = $("scorePitchBar");
const scorePitchVal = $("scorePitchVal");
const scoreRhythmBar = $("scoreRhythmBar");
const scoreRhythmVal = $("scoreRhythmVal");
const scoreSyncBar = $("scoreSyncBar");
const scoreSyncVal = $("scoreSyncVal");
const micDot = $("micDot");
const micStatusText = $("micStatusText");
const micPitchReadout = $("micPitchReadout");
const micLevelFill = $("micLevelFill");
const practiceAudioSeg = $("practiceAudioSeg");
const replayPracticeBtn = $("replayPracticeBtn");
const resetPracticeBtn = $("resetPracticeBtn");

const drawerBackdrop = $("drawerBackdrop");
const audioEl = $("audioEl");
const replayAudioEl = $("replayAudioEl");
const stageFullscreenBtn = $("stageFullscreenBtn");

// ------------------------------------------------------------------------
// State
// ------------------------------------------------------------------------
const state = {
  appMode: "listen", // "listen" | "speak"
  listenFullscreen: false,
  practiceAudioMode: "record", // "record" | "mute" | "original"
  isReplayingPractice: false,
  catalog: [],
  catalogFetching: false,
  catalogFilter: "latest",
  sidebarSource: "npr", // "npr" | "podcast" | "article" | "youtube" | "local" | "favorites" | "history" | "book"
  favorites: [],
  favoriteIds: new Set(),
  favoritesSavingIds: new Set(),
  favoritesFetching: false,
  favoritesFilter: "all", // "all" | "audio" | "article"
  history: [],
  historyFetching: false,
  historyFilter: "all", // "all" | "audio" | "article"
  bookRestoringPos: false,
  books: [],
  booksFetching: false,
  selectedBookId: "",
  activeBook: null, // full detail with toc, page_sizes, chapters
  bookCurrentPage: 1,
  bookCurrentChapter: 0,
  bookChapterData: null,
  bookPageTextCache: new Map(), // `${bookId}:${page}` -> text/ai payload
  bookShowTranslated: false,
  bookZoom: 100,
  bookFitWidth: false,
  bookFullscreen: false,
  bookInfoCollapsed: false,
  bookInfoManualOverride: null, // null | "collapsed" | "expanded"
  bookAiSummaryLoadingKeys: new Set(),
  bookAiTranslateJobs: new Map(), // `${bookId}:${unitKey}` -> { progress, message }
  bookSearchQuery: "",
  bookSearchCase: false,
  bookSearchWholeWord: false,
  bookSearchWildcard: false,
  bookSearchHits: [], // [{ index, page, rect: [x0,y0,x1,y1], rects: [...], match_text, snippet }]
  bookSearchActiveIdx: -1,
  bookSearchLoading: false,
  bookJumpHistory: [], // [{ page, page_offset_ratio }]
  bookLinkPreview: null, // { bookId, page, y, label, variant }
  bookAnnotations: [],
  bookNotesFilter: "all", // "all" | "note" | "yellow" | "green" | "blue" | "pink" | "purple"
  bookLastHighlightColor: "yellow",
  podcastFeeds: [],
  podcastPresets: [],
  podcastItems: [],
  podcastFetching: false,
  podcastFilter: "all", // "all" | "cached" | <group>
  articleFeeds: [],
  articlePresets: [],
  articleVoices: [],
  articleItems: [],
  articleFetching: false,
  articleFilter: "all", // "all" | "cached" | <group>
  articleTtsVoice: "en-US-AndrewMultilingualNeural",
  aiSummaryModel: "gemma4:12b-agent",
  aiSummaryModels: [],
  aiAvailable: false,
  aiSummaryLoadingIds: new Set(),
  aiTranslateJobs: new Map(), // artId -> { progress, message }
  readerShowTranslated: false,
  activeArticle: null, // currently open article item in Reader View
  lastView: "audio", // "audio" | "article" | "book"
  lastArticle: null, // lightweight metadata of last opened article
  lastContentBySource: {}, // { [sidebarSource]: { kind: "audio"|"article"|"book", id: string, article?: object } }
  readerTheme: "dark", // "dark" (Twilight) | "light"
  readerRightTab: "dict", // "dict" | "notes"
  readerInfoCollapsed: false,
  readerRightCollapsed: false,
  readerSearchCase: false,
  readerSearchWholeWord: false,
  readerSearchWildcard: false,
  readerAnnotations: [],
  readerNotesFilter: "all",
  readerLastHighlightColor: "yellow",
  localEpisodes: [], // all ready episodes from /api/episodes (for YouTube & 本地 tabs)
  localFetching: false,
  sidebarPinned: false, // false = floating hover sidebar; true = pinned side-by-side
  sidebarHoverOpen: false,
  loadingEpisodeIds: new Set(),
  episode: null, // full prosody.json
  speakerColors: new Map(),
  displayMode: "2", // "1" | "2" | "scroll" | "dictation"
  textMode: "original", // "original" | "ipa"
  voiceMode: "original", // "original" | "myvoice" (per-episode active mode)
  selectedVoiceId: "",
  epVoicePrefs: {}, // { [epId]: { mode: "original" | "myvoice", voiceId: string } }
  voiceProfiles: [], // [{ id, name, duration, updated_at }]
  hasMyVoice: false,
  myVoiceDuration: 0,
  vcEngine: "openvoice",
  vcEngineLabel: "OpenVoice V2",
  vcEngineAvailable: false,
  myVoiceReadyEps: new Set(), // `${epId}:${voiceId}` keys with fresh m4a
  myVoiceConvertingEps: new Map(), // epId -> { voiceId, jobId, message }
  myVoiceCacheVer: Date.now(),
  ipaCache: new Map(), // epId -> { cleanKey: ipaStr }
  dictationReplayMode: false, // true when replaying full deformed dictation transcript from start
  dictationFinished: false,   // true when episode playback reached end in dictation mode
  dictationAnchorByEp: new Map(), // epId -> offsetTopInView preserved across switches/episodes
  widthGain: 1.0,
  heightGain: 1.0,
  showRibbon: true,
  showSyllables: false,
  flatCompare: false,
  loopLine: false,

  activeLineIdx: 0,
  renderedLineKey: "",
  activeWordId: -1,
  renderedWordEls: new Map(), // wordId -> { el, charEls: [{el, t0, t1}] }
  currentLineModel: null,     // live progressive-morph & practice-overlay model
  twoLine: null,              // { topIdx, bottomIdx, topSlot, bottomSlot, activeSlot, styleKey }
  rafId: null,
  isScrubbing: false,
  activeImportJobs: new Map(), // jobId -> { epId, originSource, title, message, progress, autoPlay }
  ytFallbackToAudio: false,
  ytSize: "md",               // "sm" | "md" | "lg" | "hide"
  cleanWordBgm: false,        // on-demand single-word BGM removal (defaults OFF)
  playVocalsOnly: true,       // when episode.has_vocals is true: true = no BGM ("含背景音" OFF by default)
  demucsCaps: { available: false, device: "cpu", has_gpu: false, recommended: false },
  preferredAudioRate: 1.0,
  markedWords: new Set(),     // word IDs marked green in current episode
  hoveredWord: null,
  transcriptOnlyMarked: false,
  episodeProgress: {},        // { [epId]: { time: number, updatedAt: number } }
  audioPendingTime: 0,        // holds target time while audioEl.src reloads metadata
  audioPendingUntil: 0,
  audioSwapSeq: 0,
  audioSwapping: false,
  audioSwapWasPlaying: false,
};

// Embedded YouTube IFrame Player API runtime controller
const YT_DEFAULT_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5];
const yt = {
  apiPromise: null,
  player: null,
  ready: false,
  videoId: null,
  pendingVideoId: null,
  pendingStartSeconds: 0,
  pendingAutoPlay: false,
  playerState: -1, // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
  rawTime: 0,
  rawPerfMs: 0,
  lastKnownTime: 0,
  pendingSeekTarget: 0,
  pendingSeekUntil: 0,
  supportedRates: [...YT_DEFAULT_RATES],
  activeRate: 1.0,
  captionsClearedForVideoId: null,
};

function disableYouTubeCaptions(player) {
  if (!player) return;
  try {
    if (typeof player.setOption === "function") {
      player.setOption("captions", "track", {});
      player.setOption("cc", "track", {});
    }
  } catch (_) { }
  try {
    if (typeof player.unloadModule === "function") {
      player.unloadModule("captions");
      player.unloadModule("cc");
    }
  } catch (_) { }
}

function ensureYouTubeCaptionsOffOnce(markDone = false) {
  if (!yt.player || !yt.ready || !yt.videoId) return;
  if (yt.captionsClearedForVideoId === yt.videoId) return;
  disableYouTubeCaptions(yt.player);
  if (markDone) {
    const vid = yt.videoId;
    yt.captionsClearedForVideoId = vid;
    // Follow-up sweep in case YouTube attaches auto-caption track right after first frame
    setTimeout(() => {
      if (isUsingYouTube() && yt.player && yt.ready && yt.videoId === vid) {
        disableYouTubeCaptions(yt.player);
      }
    }, 300);
  }
}

function isEpisodeYouTube() {
  return Boolean(state.episode && (state.episode.media_type === "youtube" || state.episode.youtube_id));
}

function isEpisodeLocal() {
  return Boolean(state.episode && String(state.episode.id || "").startsWith("local-"));
}

function isUsingYouTube() {
  return isEpisodeYouTube() && !state.ytFallbackToAudio && state.ytSize !== "hide";
}

function isYtVocalsSynced() {
  return Boolean(isUsingYouTube() && state.episode && state.episode.has_vocals && state.playVocalsOnly);
}

function syncYtVocalsPlayback(curT, forceSnap = false) {
  if (!isUsingYouTube()) return;
  if (!isYtVocalsSynced()) {
    if (!audioEl.paused) audioEl.pause();
    audioEl.muted = true;
    return;
  }

  const ep = state.episode;
  if (!ep) return;
  const baseRate = yt.activeRate || parseFloat(speedSelect.value) || 1.0;

  if (yt.playerState === 1) {
    if (audioEl.paused) {
      if (audioEl.readyState >= 1) {
        try { audioEl.currentTime = curT; } catch (_) { }
        audioEl.defaultPlaybackRate = baseRate;
        audioEl.playbackRate = baseRate;
        applyPracticeAudioConfig();
        audioEl.play().catch(() => { });
      }
    } else {
      const drift = audioEl.currentTime - curT;
      if (forceSnap || Math.abs(drift) > 0.16) {
        try { audioEl.currentTime = curT; } catch (_) { }
        audioEl.playbackRate = baseRate;
      } else if (Math.abs(drift) > 0.035) {
        // Gentle pitch-preserving micro-nudge to maintain tight lip-sync with YouTube video
        audioEl.playbackRate = clamp(baseRate * (drift > 0 ? 0.96 : 1.04), 0.25, 1.5);
      } else if (Math.abs(audioEl.playbackRate - baseRate) > 0.005) {
        audioEl.playbackRate = baseRate;
      }
    }
  } else {
    if (!audioEl.paused) audioEl.pause();
    if (forceSnap && audioEl.readyState >= 1) {
      try { audioEl.currentTime = curT; } catch (_) { }
    }
  }
}

function getCurrentPlaybackRate() {
  if (isUsingYouTube()) {
    return yt.activeRate || parseFloat(speedSelect.value) || 1.0;
  }
  return audioEl.playbackRate || parseFloat(speedSelect.value) || 1.0;
}

function getMediaTime() {
  if (!isUsingYouTube()) {
    const raw = audioEl.currentTime || 0;
    if (state.audioPendingUntil > 0) {
      const now = performance.now();
      if (now < state.audioPendingUntil && raw < 0.25 && state.audioPendingTime > 0.25) {
        return state.audioPendingTime;
      }
      if (Math.abs(raw - state.audioPendingTime) <= 0.5 || now >= state.audioPendingUntil) {
        state.audioPendingUntil = 0;
      }
    }
    return raw;
  }
  if (yt.player && yt.ready && typeof yt.player.getCurrentTime === "function") {
    let raw = yt.lastKnownTime;
    try {
      const cur = yt.player.getCurrentTime();
      if (Number.isFinite(cur) && cur >= 0) raw = cur;
    } catch (_) { }

    const now = performance.now();
    // YouTube IFrame API returns 0 from getCurrentTime() while a video is CUED/UNSTARTED
    // at a non-zero startSeconds; preserve the cued start position until playback begins!
    if (yt.pendingStartSeconds > 0.2 && yt.playerState !== 1 && yt.playerState !== 2 && raw < 0.5) {
      return yt.pendingStartSeconds;
    }
    if (yt.pendingSeekUntil > 0) {
      if (now < yt.pendingSeekUntil) {
        if (Math.abs(raw - yt.pendingSeekTarget) <= 1.5) {
          yt.pendingSeekUntil = 0;
        } else {
          return yt.pendingSeekTarget;
        }
      } else {
        yt.pendingSeekUntil = 0;
      }
    }
    if (yt.playerState === 1) {
      if (Math.abs(raw - yt.rawTime) > 0.002 || yt.rawPerfMs === 0) {
        yt.rawTime = raw;
        yt.rawPerfMs = now;
      }
      const dt = clamp((now - yt.rawPerfMs) / 1000, 0, 0.35);
      const rate = getCurrentPlaybackRate();
      let est = yt.rawTime + dt * rate;
      // Clamp extrapolation near YouTube's latest reported tick & avoid tiny backward jitters
      const maxAhead = raw + 0.28 * rate + 0.05;
      if (est > maxAhead) est = maxAhead;
      if (raw >= yt.lastKnownTime - 0.35 && est < yt.lastKnownTime) {
        est = yt.lastKnownTime;
      }
      yt.lastKnownTime = Math.max(0, est);
    } else {
      yt.rawTime = raw;
      yt.rawPerfMs = now;
      yt.lastKnownTime = Math.max(0, raw);
    }
  }
  return yt.lastKnownTime || 0;
}

function getMediaDuration() {
  if (state.episode && Number.isFinite(state.episode.duration) && state.episode.duration > 0) {
    return state.episode.duration;
  }
  if (isUsingYouTube() && yt.player && yt.ready && typeof yt.player.getDuration === "function") {
    try {
      const d = yt.player.getDuration();
      if (Number.isFinite(d) && d > 0) return d;
    } catch (_) { }
  }
  return Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0;
}

function isMediaPaused() {
  if (isUsingYouTube()) {
    return yt.playerState !== 1;
  }
  return audioEl.paused;
}

function onDictationResumePlay() {
  if (state.displayMode !== "dictation") return;
  const model = state.currentLineModel;
  if (!model || !model.isDictationMode || !model.checkVisibilityOnPlay) return;
  model.checkVisibilityOnPlay = false;
  model.userScrollLockUntil = 0;
  model.pendingResumeScrollCheck = true;
  if (!state.isReplayingPractice) {
    updateDictationFrame(model, getMediaTime(), false, true);
  }
}

function mediaPlay() {
  stopWordClip();
  onDictationResumePlay();
  if (isUsingYouTube()) {
    if (yt.player && yt.ready && typeof yt.player.playVideo === "function") {
      applyPlaybackRate(parseFloat(speedSelect.value) || 1.0);
      applyPracticeAudioConfig();
      try {
        yt.player.playVideo();
      } catch (_) { }
      return Promise.resolve();
    }
    showToast("YouTube 播放器正在加载，请稍候片刻");
    return Promise.resolve();
  }
  return audioEl.play();
}

function mediaPause() {
  if (isUsingYouTube()) {
    if (!audioEl.paused) audioEl.pause();
    if (yt.player && yt.ready && typeof yt.player.pauseVideo === "function") {
      try {
        yt.player.pauseVideo();
      } catch (_) { }
    }
    return;
  }
  audioEl.pause();
}

function mediaSeek(sec) {
  const target = Math.max(0, Number.isFinite(sec) ? sec : 0);
  if (isUsingYouTube()) {
    yt.pendingStartSeconds = 0;
    yt.rawTime = target;
    yt.rawPerfMs = performance.now();
    yt.lastKnownTime = target;
    yt.pendingSeekTarget = target;
    yt.pendingSeekUntil = performance.now() + 1200;
    if (yt.player && yt.ready && typeof yt.player.seekTo === "function") {
      try {
        yt.player.seekTo(target, true);
      } catch (_) { }
    }
    if (isYtVocalsSynced() && audioEl.readyState >= 1) {
      try { audioEl.currentTime = target; } catch (_) { }
    }
    return;
  }
  state.audioPendingUntil = 0;
  state.audioSwapping = false;
  audioEl.currentTime = target;
}

function isRateSupportedByYouTube(rate) {
  const list = yt.supportedRates && yt.supportedRates.length ? yt.supportedRates : YT_DEFAULT_RATES;
  return list.some((r) => Math.abs(r - rate) < 0.01);
}

function findNearestYouTubeRate(rate) {
  const list = yt.supportedRates && yt.supportedRates.length ? yt.supportedRates : YT_DEFAULT_RATES;
  let best = 1.0;
  let bestDiff = Infinity;
  for (const r of list) {
    if (r < 0.25 || r > 1.5) continue;
    const d = Math.abs(r - rate);
    if (d < bestDiff) {
      bestDiff = d;
      best = r;
    }
  }
  return best;
}

function selectSpeedOptionValue(rate) {
  const opts = [...speedSelect.options];
  const match = opts.find((o) => !o.disabled && Math.abs(parseFloat(o.value) - rate) < 0.01);
  if (match) {
    speedSelect.value = match.value;
    return parseFloat(match.value);
  }
  const fallback = opts.find((o) => !o.disabled && Math.abs(parseFloat(o.value) - 1.0) < 0.01) || opts[0];
  if (fallback) {
    speedSelect.value = fallback.value;
    return parseFloat(fallback.value);
  }
  return 1.0;
}

function syncSpeedOptionsForMedia(notifySnap = false) {
  const usingYt = isUsingYouTube();
  const opts = [...speedSelect.options];

  if (usingYt) {
    opts.forEach((opt) => {
      const val = parseFloat(opt.value);
      opt.disabled = !isRateSupportedByYouTube(val);
    });
    speedSelect.title = "播放倍速（YouTube 仅支持 0.25x / 0.5x / 0.75x / 1.0x / 1.25x / 1.5x，不支持的档位已禁用）";

    const curVal = parseFloat(speedSelect.value) || state.preferredAudioRate || 1.0;
    if (!isRateSupportedByYouTube(curVal)) {
      const snapped = findNearestYouTubeRate(curVal);
      const applied = selectSpeedOptionValue(snapped);
      applyPlaybackRate(applied);
      if (notifySnap) {
        showToast(`YouTube 不支持 ${curVal}x 倍速，已自动切换为 ${applied}x`);
      }
    } else {
      const applied = selectSpeedOptionValue(curVal);
      applyPlaybackRate(applied);
    }
  } else {
    opts.forEach((opt) => {
      opt.disabled = false;
    });
    speedSelect.title = "播放倍速";
    const restore = state.preferredAudioRate || parseFloat(speedSelect.value) || 1.0;
    const applied = selectSpeedOptionValue(restore);
    applyPlaybackRate(applied);
  }
}

function ensureLocalAudioForEpisode(ep, startTime = 0, autoPlay = false) {
  if (!ep) return;
  const epId = ep.id;
  const vocalsQs = getEpisodeAudioQuery(ep);
  const desiredPath = `/api/episodes/${encodeURIComponent(epId)}/audio${vocalsQs}`;
  const targetTime = Math.max(0, Number.isFinite(startTime) ? startTime : 0);
  const rate = parseFloat(speedSelect.value) || state.preferredAudioRate || 1.0;

  let currentPath = "";
  try {
    if (audioEl.src) {
      const u = new URL(audioEl.src, window.location.origin);
      currentPath = u.pathname + u.search;
    }
  } catch (_) { }

  const swapSeq = ++state.audioSwapSeq;
  const applyReady = () => {
    if (swapSeq !== state.audioSwapSeq) return;
    state.audioSwapping = false;
    if (!state.episode || state.episode.id !== epId || isUsingYouTube()) {
      state.audioPendingUntil = 0;
      return;
    }
    if (Math.abs((audioEl.currentTime || 0) - targetTime) > 0.05) {
      try { audioEl.currentTime = targetTime; } catch (_) { }
    }
    state.audioPendingUntil = 0;
    applyPlaybackRate(rate);
    applyPracticeAudioConfig();
    syncWordHighlight(targetTime, true, true);
    curTimeLabel.textContent = formatTime(targetTime);
    drawTimeline(targetTime);
    updatePlayIcons();
    if (autoPlay) {
      if (state.appMode === "speak") {
        startSpeakingPlay();
      } else {
        audioEl.play().catch(() => { });
      }
    }
  };

  if (currentPath === desiredPath && audioEl.readyState >= 1) {
    applyReady();
    return;
  }

  state.audioSwapping = true;
  state.audioPendingTime = targetTime;
  state.audioPendingUntil = targetTime > 0.25 ? performance.now() + 3000 : 0;
  audioEl.pause();
  audioEl.preload = "auto";
  audioEl.src = desiredPath;
  audioEl.load();
  applyPlaybackRate(rate);
  applyPracticeAudioConfig();
  audioEl.addEventListener("loadedmetadata", applyReady, { once: true });
}

function setYouTubeSize(size, persist = true) {
  if (!["sm", "md", "lg", "hide"].includes(size)) size = "md";
  const ep = state.episode;
  const shouldSwitchMedia = persist && isEpisodeYouTube() && !state.ytFallbackToAudio;
  const wasUsingYt = isUsingYouTube();
  const wasPlaying = shouldSwitchMedia ? !isMediaPaused() : false;
  const preservedTime = shouldSwitchMedia ? getMediaTime() : 0;

  state.ytSize = size;
  if (youtubeStageWrap) {
    youtubeStageWrap.classList.remove("size-sm", "size-md", "size-lg", "size-hide");
    youtubeStageWrap.classList.add(`size-${size}`);
    youtubeStageWrap.querySelectorAll(".yt-size-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ytsize === size);
    });
  }

  const nowUsingYt = isUsingYouTube();
  if (shouldSwitchMedia && ep && wasUsingYt !== nowUsingYt) {
    if (!nowUsingYt) {
      // Switched to "隐藏画面": stop YouTube video stream (0 traffic!) & play local audio track
      stopYouTubePlayer(true);
      syncSpeedOptionsForMedia(false);
      ensureLocalAudioForEpisode(ep, preservedTime, wasPlaying);
      showToast("已隐藏画面，切换为本地音轨播放（0 流量）");
    } else {
      // Switched back to video window: pause local audio & sync YouTube player to exact position
      audioEl.pause();
      if (ep.has_vocals) {
        const vocalsPath = `/api/episodes/${encodeURIComponent(ep.id)}/audio?vocals=1`;
        let curPath = "";
        try {
          if (audioEl.src) {
            const u = new URL(audioEl.src, window.location.origin);
            curPath = u.pathname + u.search;
          }
        } catch (_) { }
        if (curPath !== vocalsPath) {
          audioEl.preload = "auto";
          audioEl.src = vocalsPath;
          audioEl.load();
        }
      }
      syncSpeedOptionsForMedia(true);
      applyPracticeAudioConfig();
      loadYouTubePlayer(ep.youtube_id, preservedTime, wasPlaying);
      updatePlayIcons();
    }
  }

  if (persist) saveSettings();
  scheduleRefit();
}

function loadYouTubeIframeApi() {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (yt.apiPromise) return yt.apiPromise;

  yt.apiPromise = new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        yt.apiPromise = null;
        reject(new Error("YouTube IFrame API 加载超时"));
      }
    }, 12000);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === "function") {
        try { prevReady(); } catch (_) { }
      }
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(window.YT);
      }
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        yt.apiPromise = null;
        reject(new Error("无法连接 YouTube 播放器脚本"));
      }
    };
    document.head.appendChild(script);
  });

  return yt.apiPromise;
}

function stopYouTubePlayer(hardStop = false) {
  yt.playerState = 2;
  yt.pendingAutoPlay = false;
  if (isYtVocalsSynced() && !audioEl.paused) {
    audioEl.pause();
  }
  if (yt.player && yt.ready) {
    try {
      if (hardStop && typeof yt.player.stopVideo === "function") {
        yt.player.stopVideo();
      } else if (typeof yt.player.pauseVideo === "function") {
        yt.player.pauseVideo();
      }
    } catch (_) { }
  }
}

function fallbackYouTubeToLocalAudio(reasonMsg) {
  if (!state.episode || state.ytFallbackToAudio) return;
  const epId = state.episode.id;
  const preservedTime = yt.lastKnownTime || 0;
  stopYouTubePlayer();
  state.ytFallbackToAudio = true;
  if (youtubeStageWrap) youtubeStageWrap.classList.add("hidden");

  syncSpeedOptionsForMedia(false);
  const rate = parseFloat(speedSelect.value) || state.preferredAudioRate || 1.0;
  const vocalsQs = state.episode.has_vocals && state.playVocalsOnly ? "?vocals=1" : "";
  audioEl.src = `/api/episodes/${encodeURIComponent(epId)}/audio${vocalsQs}`;
  audioEl.load();
  applyPlaybackRate(rate);
  applyPracticeAudioConfig();
  if (preservedTime > 0.1) {
    audioEl.addEventListener(
      "loadedmetadata",
      () => {
        audioEl.currentTime = preservedTime;
      },
      { once: true }
    );
  }
  updatePlayIcons();
  scheduleRefit();
  showToast(reasonMsg || "YouTube 画面无法嵌入，已自动切换为本地音轨播放");
}

async function loadYouTubePlayer(videoId, startSeconds = 0, autoPlay = false) {
  if (!videoId || !isUsingYouTube()) return;
  const initSec = Math.max(0, Number.isFinite(startSeconds) ? startSeconds : 0);
  yt.videoId = videoId;
  yt.pendingVideoId = videoId;
  yt.pendingStartSeconds = initSec;
  yt.pendingAutoPlay = Boolean(autoPlay);
  yt.rawTime = initSec;
  yt.rawPerfMs = 0;
  yt.lastKnownTime = initSec;
  yt.pendingSeekTarget = initSec;
  yt.pendingSeekUntil = initSec > 0.2 ? performance.now() + 4500 : 0;
  yt.playerState = -1;
  yt.supportedRates = [...YT_DEFAULT_RATES];
  yt.captionsClearedForVideoId = null;

  try {
    const YT = await loadYouTubeIframeApi();
    // Abort if user switched to another episode or hid video while API script was loading
    if (!isUsingYouTube() || !state.episode || state.episode.youtube_id !== videoId) {
      return;
    }

    if (yt.player && yt.ready) {
      if (yt.pendingAutoPlay && typeof yt.player.loadVideoById === "function") {
        yt.pendingAutoPlay = false;
        yt.player.loadVideoById({ videoId, startSeconds: initSec });
      } else if (typeof yt.player.cueVideoById === "function") {
        yt.player.cueVideoById({ videoId, startSeconds: initSec });
      }
      syncSpeedOptionsForMedia(false);
      applyPracticeAudioConfig();
      return;
    }

    if (yt.player) {
      // Player exists and is still initializing; onReady will cue/load yt.pendingVideoId
      return;
    }

    yt.player = new YT.Player(ytPlayerMount, {
      videoId,
      width: "100%",
      height: "100%",
      playerVars: {
        autoplay: 0,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        iv_load_policy: 3,
        cc_load_policy: 0,
        start: Math.floor(initSec),
        enablejsapi: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          yt.ready = true;
          if (!isUsingYouTube()) {
            stopYouTubePlayer(true);
            return;
          }
          const targetVid = yt.pendingVideoId || videoId;
          const targetSec = yt.pendingStartSeconds || 0;
          const shouldAutoPlay = yt.pendingAutoPlay;
          yt.pendingAutoPlay = false;
          if (shouldAutoPlay && typeof yt.player.loadVideoById === "function") {
            yt.player.loadVideoById({ videoId: targetVid, startSeconds: targetSec });
          } else if (
            typeof yt.player.cueVideoById === "function" &&
            (targetVid !== videoId || targetSec > 0.2)
          ) {
            yt.player.cueVideoById({ videoId: targetVid, startSeconds: targetSec });
          }
          try {
            const avail = yt.player.getAvailablePlaybackRates();
            if (Array.isArray(avail) && avail.length) {
              yt.supportedRates = avail;
            }
          } catch (_) { }
          syncSpeedOptionsForMedia(false);
          applyPracticeAudioConfig();
          ensureYouTubeCaptionsOffOnce(false);
        },
        onApiChange: () => {
          if (!isUsingYouTube()) return;
          ensureYouTubeCaptionsOffOnce(false);
        },
        onStateChange: (evt) => {
          if (!isUsingYouTube()) return;
          const st = evt.data;
          yt.playerState = st;

          if (st === 1) {
            // PLAYING
            ensureYouTubeCaptionsOffOnce(true);
            try {
              const avail = yt.player.getAvailablePlaybackRates();
              if (Array.isArray(avail) && avail.length) {
                yt.supportedRates = avail;
              }
            } catch (_) { }
            syncSpeedOptionsForMedia(false);
            applyPracticeAudioConfig();
            try {
              const cur = yt.player.getCurrentTime();
              if (Number.isFinite(cur)) {
                if (yt.pendingStartSeconds > 0.2 && cur < 0.5) {
                  // Wait for YouTube's initial seek to startSeconds to settle before overwriting lastKnownTime
                  yt.rawTime = yt.pendingStartSeconds;
                  yt.rawPerfMs = performance.now();
                  yt.lastKnownTime = yt.pendingStartSeconds;
                } else {
                  yt.pendingStartSeconds = 0;
                  yt.rawTime = cur;
                  yt.rawPerfMs = performance.now();
                  yt.lastKnownTime = cur;
                }
              }
            } catch (_) { }

            // If user clicked Play directly inside YouTube iframe while in Speaking Practice mode
            if (state.appMode === "speak") {
              if (!practice.micStream) {
                ensureMicReady().then((ok) => {
                  if (ok && !isMediaPaused() && state.appMode === "speak") {
                    practice.lastTickPerfMs = performance.now();
                    if (state.practiceAudioMode === "record" && !practice.isRecordingActive) {
                      startPracticeTakeRecorder();
                    }
                  }
                });
              } else {
                practice.lastTickPerfMs = performance.now();
                if (state.practiceAudioMode === "record" && !practice.isRecordingActive) {
                  startPracticeTakeRecorder();
                }
              }
            }
            updatePlayIcons();
            syncYtVocalsPlayback(yt.lastKnownTime, true);
            startTicker();
          } else if (st === 2) {
            // PAUSED
            if (!audioEl.paused) audioEl.pause();
            try {
              const cur = yt.player.getCurrentTime();
              if (Number.isFinite(cur)) {
                if (yt.pendingStartSeconds > 0.2 && cur < 0.5) {
                  // Wait for YouTube's initial seek to startSeconds to settle before overwriting lastKnownTime
                  yt.rawTime = yt.pendingStartSeconds;
                  yt.rawPerfMs = performance.now();
                  yt.lastKnownTime = yt.pendingStartSeconds;
                } else {
                  yt.pendingStartSeconds = 0;
                  yt.rawTime = cur;
                  yt.rawPerfMs = performance.now();
                  yt.lastKnownTime = cur;
                }
              }
            } catch (_) { }
            if (state.appMode === "speak") {
              practice.lastTickPerfMs = 0;
              stopPracticeTakeRecorder(true);
              updateMicHudIdle();
            }
            if (state.episode) {
              saveEpisodeProgress(state.episode.id, yt.lastKnownTime, true);
            }
            updatePlayIcons();
            tick();
          } else if (st === 0) {
            // ENDED
            if (!audioEl.paused) audioEl.pause();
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
          } else if (st === 3) {
            // BUFFERING: pause synced local vocals until YouTube resumes
            if (isYtVocalsSynced() && !audioEl.paused) {
              audioEl.pause();
            }
          } else if (st === 5) {
            // CUED
            try {
              const avail = yt.player.getAvailablePlaybackRates();
              if (Array.isArray(avail) && avail.length) {
                yt.supportedRates = avail;
              }
            } catch (_) { }
            syncSpeedOptionsForMedia(false);
            applyPracticeAudioConfig();
            ensureYouTubeCaptionsOffOnce(false);
            updatePlayIcons();
          }
        },
        onPlaybackRateChange: (evt) => {
          if (!isUsingYouTube()) return;
          const r = Number(evt.data);
          if (Number.isFinite(r) && r > 0) {
            yt.activeRate = r;
            selectSpeedOptionValue(r);
          }
        },
        onError: (evt) => {
          if (!isUsingYouTube()) return;
          const code = evt.data;
          const msg =
            code === 101 || code === 150
              ? "该 YouTube 视频禁止外部嵌入播放，已自动切换为本地音轨"
              : `YouTube 嵌入式播放器出错 (代码 ${code})，已自动切换为本地音轨`;
          fallbackYouTubeToLocalAudio(msg);
        },
      },
    });
  } catch (err) {
    if (isUsingYouTube()) {
      fallbackYouTubeToLocalAudio("无法加载 YouTube 播放器（请检查网络），已自动切换为本地音轨播放");
    }
  }
}

// Real-time Speaking Practice runtime state
const PP = window.ProsodyPractice || {};
const practice = {
  tracker: PP.PitchTracker ? new PP.PitchTracker() : null,
  scorer: PP.ProsodyScorer ? new PP.ProsodyScorer() : null,
  overlays: new Map(), // `${wordId}:${charIdx}` -> { voiced, hasSpeech, userSx, userSy, userSt, activeRatio }
  micStream: null,
  audioCtx: null,
  analyser: null,
  timeBuf: null,
  lastTickPerfMs: 0,
  recorder: null,
  isRecordingActive: false,
  take: {
    chunks: [],
    blob: null,
    mimeType: "audio/webm",
    blobUrl: null,
    frames: [], // { recTime, mediaTime, lineIdx, key, overlay, score, level, f0, st, voiced }
    recElapsed: 0,
    segStartPerfMs: 0,
  },
  replay: {
    rafId: null,
    overlays: new Map(),
    frameCursor: 0,
    savedLineIdx: 0,
    savedMediaTime: 0,
  },
};

function getActivePracticeOverlays() {
  return state.isReplayingPractice ? practice.replay.overlays : practice.overlays;
}

// Offscreen canvas for exact glyph advance width measurements
const measureCanvas = document.createElement("canvas");
const measureCtx = measureCanvas.getContext("2d");
const widthCache = new Map();
const STAGE_FONT_FAMILY =
  '"SF Pro Display", "Helvetica Neue", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function measureCharWidth(ch, fontSize) {
  const key = `${fontSize}|${ch}`;
  const hit = widthCache.get(key);
  if (hit !== undefined) return hit;
  measureCtx.font = `600 ${fontSize}px ${STAGE_FONT_FAMILY}`;
  const w = measureCtx.measureText(ch).width;
  widthCache.set(key, w);
  return w;
}

// ------------------------------------------------------------------------
// Utilities
// ------------------------------------------------------------------------
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

let toastTimer = null;
function showToast(msg, isError = false) {
  toastEl.textContent = msg;
  toastEl.classList.toggle("error", isError);
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), isError ? 4600 : 2800);
}

function getSpeakerColor(canonSpeaker) {
  if (!canonSpeaker) return SPEAKER_PALETTE[0];
  if (!state.speakerColors.has(canonSpeaker)) {
    const idx = state.speakerColors.size % SPEAKER_PALETTE.length;
    state.speakerColors.set(canonSpeaker, SPEAKER_PALETTE[idx]);
  }
  return state.speakerColors.get(canonSpeaker);
}

// ------------------------------------------------------------------------
// Single-Word Audio Clip Preview (Play ONLY the clicked word, keep main progress!)
// Supports optional Demucs clean vocals (pre-separated or on-demand 2.5s local clip)
// ------------------------------------------------------------------------
const wordClipAudio = new Audio();
wordClipAudio.preload = "none";
const cleanWordClipAudio = new Audio();
const cleanWordClipCache = new Map(); // `${epId}:${wordId}` -> objectURL
const wordClip = {
  epId: null,
  seq: 0,
  intervalId: null,
  timerId: null,
  wordId: null,
  abortCtrl: null,
};

function isCleanWordBgmEnabled() {
  if (!state.demucsCaps || !state.demucsCaps.available) return false;
  return Boolean(state.cleanWordBgm);
}

function toggleContinuousVocalsMode() {
  const ep = state.episode;
  if (!ep || !ep.has_vocals) return;

  state.playVocalsOnly = !state.playVocalsOnly;
  const vocalsOn = state.playVocalsOnly;

  if (isUsingYouTube()) {
    applyPracticeAudioConfig();
    syncYtVocalsPlayback(getMediaTime(), true);
  } else {
    // Seamlessly swap local audioEl between pure vocals and original BGM without jumping to 0:00!
    const wasPlaying = state.audioSwapping ? state.audioSwapWasPlaying : !audioEl.paused;
    state.audioSwapWasPlaying = wasPlaying;
    const curT = getMediaTime();
    const rate = getCurrentPlaybackRate();
    const vocalsQs = vocalsOn ? "?vocals=1" : "";
    const swapSeq = ++state.audioSwapSeq;
    state.audioSwapping = true;
    state.audioPendingTime = curT;
    state.audioPendingUntil = curT > 0.25 ? performance.now() + 3000 : 0;
    audioEl.pause();
    audioEl.src = `/api/episodes/${encodeURIComponent(ep.id)}/audio${vocalsQs}`;
    audioEl.load();
    applyPlaybackRate(rate);
    applyPracticeAudioConfig();
    audioEl.addEventListener(
      "loadedmetadata",
      () => {
        if (swapSeq !== state.audioSwapSeq) return;
        state.audioSwapping = false;
        if (!state.episode || state.episode.id !== ep.id || isUsingYouTube()) {
          state.audioPendingUntil = 0;
          return;
        }
        try { audioEl.currentTime = curT; } catch (_) { }
        state.audioPendingUntil = 0;
        applyPlaybackRate(rate);
        applyPracticeAudioConfig();
        if (wasPlaying) {
          audioEl.play().catch(() => { });
        }
        updatePlayIcons();
      },
      { once: true }
    );
  }

  syncDemucsUi();
  showToast(
    vocalsOn
      ? "已关闭背景音（当前播放纯人声）"
      : "已开启背景音（当前播放原声）"
  );
}

function syncDemucsUi() {
  const caps = state.demucsCaps || { available: false, device: "cpu", has_gpu: false, recommended: false };
  const hasBakedVocals = Boolean(state.episode && state.episode.has_vocals);
  const isYtOrLocal = isEpisodeYouTube() || isEpisodeLocal();

  // 1. YouTube & Local Upload modal checkboxes (both default OFF)
  const bindModalOpt = (chk, lbl, hint, gpuText, cpuText) => {
    if (!chk || !lbl || !hint) return;
    if (!caps.available) {
      chk.checked = false;
      chk.disabled = true;
      lbl.classList.add("is-disabled");
      hint.textContent = "本机未安装 demucs，通过 .\\start.bat --with-demucs 安装（macOS/Linux: ./start.sh --with-demucs）";
    } else {
      chk.disabled = false;
      lbl.classList.remove("is-disabled");
      hint.textContent = caps.has_gpu ? gpuText : cpuText;
    }
  };

  bindModalOpt(
    youtubeRemoveBgm,
    ytRemoveBgmLabel,
    ytRemoveBgmHint,
    `已检测到 ${caps.device.toUpperCase()} 加速；开启后可用「含背景音」随时切换，关闭时导入零耗时`,
    "本机为纯 CPU，建议保持关闭以节省性能（如机器性能不足可不使用）"
  );
  bindModalOpt(
    uploadRemoveBgm,
    uploadRemoveBgmLabel,
    uploadRemoveBgmHint,
    `已检测到 ${caps.device.toUpperCase()} 加速；开启后可用「含背景音」随时切换，关闭时上传零耗时`,
    "本机为纯 CPU，建议保持关闭以节省性能（如机器性能不足可不使用）"
  );

  // 2. Unified BGM button right next to "原样" in tuning bar (works for BOTH YouTube & Local Upload!)
  //    - If pre-separated vocals exist: fixed label "含背景音", default OFF (active = !playVocalsOnly)
  //    - If NOT pre-separated & demucs available: fixed label "单字去 BGM", default OFF (active = cleanWordBgm)
  if (vocalsModeBtn) {
    const showBtn = isYtOrLocal && (hasBakedVocals || caps.available);
    vocalsModeBtn.classList.toggle("hidden", !showBtn);
    if (showBtn) {
      if (hasBakedVocals) {
        const withBgm = !state.playVocalsOnly;
        vocalsModeBtn.textContent = "含背景音";
        vocalsModeBtn.classList.toggle("active", withBgm);
        vocalsModeBtn.title = withBgm
          ? "当前：连续播放含背景音原声（点击关闭背景音，切回纯人声）"
          : "当前：连续播放纯人声无背景音（点击开启背景音）";
      } else {
        const on = isCleanWordBgmEnabled();
        vocalsModeBtn.textContent = "单字去 BGM";
        vocalsModeBtn.classList.toggle("active", on);
        vocalsModeBtn.title = on
          ? `已开启：点击单个单词时按需局部去背景音乐 (${caps.device.toUpperCase()})，点击可关闭`
          : `已关闭：点击单个单词直接播放原音轨，点击可开启按需去背景音乐`;
      }
    }
  }
}

async function fetchCapabilities() {
  try {
    const resp = await fetch("/api/capabilities");
    if (!resp.ok) return;
    const data = await resp.json();
    if (data && data.demucs) {
      state.demucsCaps = data.demucs;
      syncDemucsUi();
    }
  } catch (_) { }
}

function clearCleanWordClipCache() {
  cleanWordClipCache.forEach((url) => {
    try { URL.revokeObjectURL(url); } catch (_) { }
  });
  cleanWordClipCache.clear();
}

function preloadWordClipAudio(epId) {
  stopWordClip();
  clearCleanWordClipCache();
  if (!epId) {
    wordClip.epId = null;
    wordClipAudio.removeAttribute("src");
    wordClipAudio.load();
    return;
  }
  if (wordClip.epId !== epId) {
    // Reset lazily so we never contend with audioEl's HTTP cache entry during page boot;
    // actual audio stream loads on first word click via ?clip=1.
    wordClip.epId = null;
    wordClipAudio.removeAttribute("src");
  }
}

function clearAuditioningWordClass() {
  if (wordClip.wordId !== null) {
    document.querySelectorAll(`.p-word[data-word-id="${wordClip.wordId}"]`).forEach((el) => {
      el.classList.remove("is-auditioning", "is-auditioning-loading");
    });
    wordClip.wordId = null;
  }
}

function stopWordClip() {
  wordClip.seq++;
  if (wordClip.abortCtrl) {
    try { wordClip.abortCtrl.abort(); } catch (_) { }
    wordClip.abortCtrl = null;
  }
  if (wordClip.intervalId) {
    clearInterval(wordClip.intervalId);
    wordClip.intervalId = null;
  }
  if (wordClip.timerId) {
    clearTimeout(wordClip.timerId);
    wordClip.timerId = null;
  }
  try {
    wordClipAudio.muted = true;
    wordClipAudio.pause();
  } catch (_) { }
  try {
    cleanWordClipAudio.pause();
  } catch (_) { }
  clearAuditioningWordClass();
}

function playRawWordSnippet(w, ep, mySeq, rate) {
  if (wordClip.seq !== mySeq) return;
  const useMyVoice = Boolean(
    state.voiceMode === "myvoice" &&
    state.selectedVoiceId &&
    state.myVoiceReadyEps.has(getMyVoiceKey(ep.id, state.selectedVoiceId))
  );
  const clipVoiceKey = useMyVoice
    ? `myvoice:${state.selectedVoiceId}:${state.myVoiceCacheVer || 0}`
    : (ep.has_vocals && state.playVocalsOnly ? "vocals" : "orig");
  if (wordClip.epId !== ep.id || wordClip.voiceKey !== clipVoiceKey) {
    wordClip.epId = ep.id;
    wordClip.voiceKey = clipVoiceKey;
    const extraQs = useMyVoice
      ? `&myvoice=1&voice_id=${encodeURIComponent(state.selectedVoiceId)}&v=${state.myVoiceCacheVer || 0}`
      : (ep.has_vocals && state.playVocalsOnly ? "&vocals=1" : "");
    wordClipAudio.src = `/api/episodes/${encodeURIComponent(ep.id)}/audio?clip=1${extraQs}`;
    wordClipAudio.load();
  }

  const prevW = w.id > 0 ? ep.words[w.id - 1] : null;
  const nextW = ep.words[w.id + 1] || null;

  // Keep a gentle lead-in without grabbing the previous word's ending
  const rawStart = Math.max(0, w.start - 0.015);
  const clipStart = prevW && prevW.end <= w.start
    ? Math.max(rawStart, prevW.end)
    : rawStart;

  // Stop cleanly at the aligned word boundary, compensating gently (~18ms) for HTMLAudio pause latency
  const wordDur = Math.max(0.06, w.end - w.start);
  const pauseLead = Math.min(wordDur * 0.16, 0.018 * rate);
  let clipEnd = w.end - pauseLead;
  if (nextW && nextW.start >= w.end) {
    const gap = nextW.start - w.end;
    if (gap < 0.04) {
      clipEnd = Math.min(clipEnd, nextW.start - 0.015 * rate);
    } else {
      clipEnd = Math.min(w.end + 0.012, nextW.start - 0.025) - pauseLead;
    }
  }
  clipEnd = Math.max(clipStart + Math.min(wordDur * 0.78, 0.065), clipEnd);

  wordClipAudio.defaultPlaybackRate = rate;
  wordClipAudio.playbackRate = rate;
  wordClipAudio.volume = 1.0;
  wordClipAudio.muted = false;

  document.querySelectorAll(`.p-word[data-word-id="${w.id}"]`).forEach((el) => {
    el.classList.remove("is-auditioning-loading");
    el.classList.add("is-auditioning");
  });

  const beginPlay = () => {
    if (wordClip.seq !== mySeq) return;
    try {
      wordClipAudio.currentTime = clipStart;
    } catch (_) { }

    const startWatcher = () => {
      if (wordClip.seq !== mySeq) return;
      const expectedWallMs = Math.max(70, Math.round(((clipEnd - clipStart) / rate) * 1000));
      wordClip.timerId = setTimeout(() => {
        if (wordClip.seq === mySeq) stopWordClip();
      }, expectedWallMs + 35);

      wordClip.intervalId = setInterval(() => {
        if (wordClip.seq !== mySeq) return;
        if (wordClipAudio.paused || wordClipAudio.ended || wordClipAudio.currentTime >= clipEnd) {
          stopWordClip();
        }
      }, 8);
    };

    const p = wordClipAudio.play();
    if (p && typeof p.then === "function") {
      p.then(startWatcher).catch(() => {
        if (wordClip.seq === mySeq) stopWordClip();
      });
    } else {
      startWatcher();
    }
  };

  if (wordClipAudio.readyState >= 1) {
    beginPlay();
  } else {
    wordClipAudio.addEventListener("loadedmetadata", beginPlay, { once: true });
  }
}

function playCleanWordBlob(blobUrl, w, mySeq, rate) {
  if (wordClip.seq !== mySeq) return;
  document.querySelectorAll(`.p-word[data-word-id="${w.id}"]`).forEach((el) => {
    el.classList.remove("is-auditioning-loading");
    el.classList.add("is-auditioning");
  });
  cleanWordClipAudio.src = blobUrl;
  cleanWordClipAudio.defaultPlaybackRate = rate;
  cleanWordClipAudio.playbackRate = rate;
  cleanWordClipAudio.volume = 1.0;
  cleanWordClipAudio.muted = false;
  cleanWordClipAudio.onended = () => {
    if (wordClip.seq === mySeq) stopWordClip();
  };
  const p = cleanWordClipAudio.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => {
      if (wordClip.seq === mySeq) stopWordClip();
    });
  }
}

let lastPointerMoveAt = 0;
let lastPointerX = -1;
let lastPointerY = -1;
window.addEventListener(
  "mousemove",
  (e) => {
    if (e.clientX !== lastPointerX || e.clientY !== lastPointerY) {
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      lastPointerMoveAt = performance.now();
    }
  },
  { passive: true }
);

function isPointerRecentlyMoved(evt) {
  if (!evt) return false;
  if (evt.clientX !== lastPointerX || evt.clientY !== lastPointerY) {
    lastPointerX = evt.clientX;
    lastPointerY = evt.clientY;
    lastPointerMoveAt = performance.now();
    return true;
  }
  return performance.now() - lastPointerMoveAt <= 180;
}

function attachWordHoverTooltip(wordEl, w) {
  wordEl.addEventListener("mouseenter", (e) => {
    state.hoveredWord = w;
    if (isPointerRecentlyMoved(e)) {
      showWordTooltip(w, e);
    }
  });
  wordEl.addEventListener("mousemove", (e) => {
    state.hoveredWord = w;
    if (wordTooltip.classList.contains("hidden")) {
      if (isPointerRecentlyMoved(e)) {
        showWordTooltip(w, e);
      }
    } else {
      moveWordTooltip(e);
    }
  });
  wordEl.addEventListener("mouseleave", () => {
    if (state.hoveredWord && state.hoveredWord.id === w.id) state.hoveredWord = null;
    hideWordTooltip();
  });
}

function attachWordClickAudition(wordEl, w) {
  let playedAt = 0;
  wordEl.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!isMediaPaused() || state.isReplayingPractice) {
      e.preventDefault();
      e.stopPropagation();
      playedAt = Date.now();
      playWordSnippet(w);
    }
  });
  wordEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (Date.now() - playedAt < 450) {
      playedAt = 0;
      return;
    }
    if (e.altKey) {
      toggleWordMark(w);
      return;
    }
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && sel.toString().trim().length > 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      if (state.isReplayingPractice) stopPracticeReplay();
      seekToTime(w.start, state.appMode === "listen");
      return;
    }
    playWordSnippet(w);
  });
}

function playWordSnippet(w) {
  const ep = state.episode;
  if (!ep || !w || !Number.isFinite(w.start) || !Number.isFinite(w.end)) return;

  // Pause main playback at its exact current position if running so the snippet is crystal clear
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  if (!isMediaPaused()) {
    mediaPause();
  }

  stopWordClip();
  const mySeq = ++wordClip.seq;
  const rate = clamp(getCurrentPlaybackRate() || 1.0, 0.25, 1.5);
  wordClip.wordId = w.id;

  // Use clean vocal WAV when:
  //  - Episode has pre-separated vocals AND "含背景音" is OFF (playVocalsOnly === true), OR
  //  - YouTube / local episode without pre-separated vocals AND "单字去 BGM" is ON
  const wantClean = ep.has_vocals
    ? Boolean(state.playVocalsOnly)
    : (isEpisodeYouTube() || isEpisodeLocal()) && isCleanWordBgmEnabled();
  if (!wantClean) {
    playRawWordSnippet(w, ep, mySeq, rate);
    return;
  }

  const cacheKey = `${ep.id}:${w.id}`;
  if (cleanWordClipCache.has(cacheKey)) {
    playCleanWordBlob(cleanWordClipCache.get(cacheKey), w, mySeq, rate);
    return;
  }

  // Exact clean word boundaries (natural WAV EOF -> zero pause-latency bleed!)
  const prevW = w.id > 0 ? ep.words[w.id - 1] : null;
  const nextW = ep.words[w.id + 1] || null;
  const rawStart = Math.max(0, w.start - 0.015);
  const clipStart = prevW && prevW.end <= w.start ? Math.max(rawStart, prevW.end) : rawStart;
  const rawEnd = Math.max(w.end + 0.015, w.start + 0.08);
  const clipEnd = nextW && nextW.start >= w.end
    ? Math.max(w.end, Math.min(rawEnd, nextW.start - 0.008))
    : rawEnd;

  document.querySelectorAll(`.p-word[data-word-id="${w.id}"]`).forEach((el) => {
    el.classList.add("is-auditioning-loading");
  });

  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  wordClip.abortCtrl = ctrl;
  const abortTimer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;

  fetch(
    `/api/episodes/${encodeURIComponent(ep.id)}/word-clip?start=${clipStart.toFixed(3)}&end=${clipEnd.toFixed(3)}`,
    ctrl ? { signal: ctrl.signal } : undefined
  )
    .then((resp) => {
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return resp.blob();
    })
    .then((blob) => {
      if (abortTimer) clearTimeout(abortTimer);
      if (wordClip.seq !== mySeq) return;
      const blobUrl = URL.createObjectURL(blob);
      cleanWordClipCache.set(cacheKey, blobUrl);
      playCleanWordBlob(blobUrl, w, mySeq, rate);
    })
    .catch(() => {
      if (abortTimer) clearTimeout(abortTimer);
      if (wordClip.seq !== mySeq) return;
      // Seamless fallback to raw local audio if Demucs is unavailable or timed out
      playRawWordSnippet(w, ep, mySeq, rate);
    });
}

// ------------------------------------------------------------------------
// Per-Episode Playback Progress Persistence (localStorage + data/_progress.json)
// ------------------------------------------------------------------------
const PROGRESS_KEY = "prosody_progress_v1";
let lastProgressSaveMs = 0;

function loadProgressFromLocalStorage() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        state.episodeProgress = parsed;
      }
    }
  } catch (_) { }
}

async function syncProgressFromServer() {
  try {
    const resp = await fetch("/api/progress");
    if (!resp.ok) return;
    const srv = await resp.json();
    if (!srv || typeof srv !== "object") return;
    let changed = false;
    Object.entries(srv).forEach(([epId, rec]) => {
      if (!rec || typeof rec !== "object") return;
      const srvTime = Number(rec.updatedAt || 0);
      const loc = state.episodeProgress[epId];
      const locTime = Number((loc && loc.updatedAt) || 0);
      if (!loc || srvTime >= locTime) {
        state.episodeProgress[epId] = {
          time: Math.max(0, Number(rec.time || 0)),
          updatedAt: srvTime,
        };
        changed = true;
      }
    });
    if (changed) {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.episodeProgress));
      } catch (_) { }
    }
  } catch (_) { }
}

function getSavedEpisodeProgress(epId, duration = 0) {
  const rec = state.episodeProgress && state.episodeProgress[epId];
  const t = rec ? Number(rec.time || 0) : 0;
  if (!Number.isFinite(t) || t < 0.2) return 0;
  if (duration > 5 && t >= duration - 1.5) return 0;
  return duration > 0 ? clamp(t, 0, Math.max(0, duration - 0.5)) : t;
}

function saveEpisodeProgress(epId, timeSec, immediate = false, keepalive = false) {
  if (!epId) return;
  const now = Date.now();
  if (!immediate && now - lastProgressSaveMs < 1800) return;
  lastProgressSaveMs = now;

  const dur = state.episode && state.episode.id === epId ? (state.episode.duration || 0) : 0;
  let cleanT = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  if (dur > 5 && cleanT >= dur - 1.5) {
    cleanT = 0;
  }
  cleanT = Math.round(cleanT * 100) / 100;

  state.episodeProgress[epId] = { time: cleanT, updatedAt: now };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.episodeProgress));
  } catch (_) { }

  fetch("/api/progress", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ episode_id: epId, time: cleanT, updatedAt: now }),
    keepalive: Boolean(keepalive),
  }).catch(() => { });
}

function deleteEpisodeProgress(epId) {
  if (!epId) return;
  delete state.episodeProgress[epId];
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.episodeProgress));
  } catch (_) { }
  fetch("/api/progress", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ episode_id: epId, delete: true }),
  }).catch(() => { });
}

// ------------------------------------------------------------------------
// Green Word Marking (Local + Server Persistent Vocabulary Bookmarks)
// ------------------------------------------------------------------------
let marksSyncTimer = null;

function marksStorageKey(epId) {
  return `prosody_marks_v1_${epId}`;
}

function updateMarkedCountUi() {
  if (transcriptMarkedBtn) {
    transcriptMarkedBtn.textContent = `已标绿 ${state.markedWords.size}`;
    transcriptMarkedBtn.classList.toggle("active", state.transcriptOnlyMarked);
  }
}

function applyMarkedClassesInDom() {
  document.querySelectorAll(".p-word[data-word-id]").forEach((el) => {
    const wid = Number(el.dataset.wordId);
    el.classList.toggle("is-marked", state.markedWords.has(wid));
  });
}

function loadEpisodeMarks(epId) {
  state.markedWords = new Set();
  let localUpdatedAt = 0;
  try {
    const raw = localStorage.getItem(marksStorageKey(epId));
    if (raw) {
      const parsed = JSON.parse(raw);
      const ids = Array.isArray(parsed) ? parsed : (parsed && parsed.word_ids) || [];
      ids.forEach((id) => state.markedWords.add(Number(id)));
      localUpdatedAt = Number((parsed && parsed.updatedAt) || 0);
    }
  } catch (_) { }
  updateMarkedCountUi();

  // Sync from portable episode marks.json on disk (if newer)
  fetch(`/api/episodes/${encodeURIComponent(epId)}/marks`)
    .then((resp) => (resp.ok ? resp.json() : null))
    .then((srv) => {
      if (!srv || !state.episode || state.episode.id !== epId) return;
      const srvTime = Number(srv.updatedAt || 0);
      const srvIds = Array.isArray(srv.word_ids) ? srv.word_ids : [];
      if (srvTime > localUpdatedAt || (localUpdatedAt === 0 && srvIds.length > 0)) {
        state.markedWords = new Set(srvIds.map((x) => Number(x)));
        try {
          localStorage.setItem(marksStorageKey(epId), JSON.stringify({ word_ids: srvIds, updatedAt: srvTime }));
        } catch (_) { }
        updateMarkedCountUi();
        applyMarkedClassesInDom();
        renderTranscriptDrawer();
      }
    })
    .catch(() => { });
}

function saveEpisodeMarks() {
  const ep = state.episode;
  if (!ep) return;
  const epId = ep.id;
  const payload = {
    word_ids: [...state.markedWords].sort((a, b) => a - b),
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(marksStorageKey(epId), JSON.stringify(payload));
  } catch (_) { }

  clearTimeout(marksSyncTimer);
  marksSyncTimer = setTimeout(() => {
    fetch(`/api/episodes/${encodeURIComponent(epId)}/marks`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => { });
  }, 220);
}

function toggleWordMark(w) {
  if (!w || typeof w.id !== "number") return;
  const wasMarked = state.markedWords.has(w.id);
  if (wasMarked) {
    state.markedWords.delete(w.id);
  } else {
    state.markedWords.add(w.id);
  }
  const isNowMarked = !wasMarked;

  // Update all matching word elements currently on stage (1-line / 2-line / scroll)
  document.querySelectorAll(`.p-word[data-word-id="${w.id}"]`).forEach((el) => {
    el.classList.toggle("is-marked", isNowMarked);
  });

  updateMarkedCountUi();
  saveEpisodeMarks();
  renderTranscriptDrawer();
  if (state.episode && bilingualCache.has(state.episode.id)) {
    renderBilingualDrawer();
  }

  // Refresh hover tooltip badge if currently open on this word
  if (state.hoveredWord && state.hoveredWord.id === w.id && !wordTooltip.classList.contains("hidden")) {
    const key = cleanDictKey(w.text);
    const entry = key ? dictCache.get(key) : null;
    wordTooltip.innerHTML = renderWordTooltipHtml(w, entry || null, false);
  }

  const cleanLabel = String(w.text || "").replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, "") || w.text;
  showToast(isNowMarked ? `已标绿「${cleanLabel}」` : `已取消标绿「${cleanLabel}」`);
}

// ------------------------------------------------------------------------
// Prosody Visual Mapping Math (Width = Duration, Height = Pitch)
// ------------------------------------------------------------------------
// .ch-glyph and .ch-user-glyph render at 2x font-size (200%) for crisp vector supersampling
const GLYPH_SUPERSAMPLE = 2;
function glyphScaleTransform(sx, sy) {
  return `scale(${(sx / GLYPH_SUPERSAMPLE).toFixed(4)}, ${(sy / GLYPH_SUPERSAMPLE).toFixed(4)})`;
}

function computeCharScales(chObj, baseSy = 1.0, dramaticSingle = false) {
  if (state.flatCompare) {
    return { sx: 1.0, sy: 1.0 };
  }
  const isAlnum = /[A-Za-z0-9]/.test(chObj.c);

  // Single-line mode gets a much bolder, more memorable dynamic range
  const wPower = dramaticSingle ? 1.08 : 0.84;
  const sxMin = dramaticSingle ? 0.42 : 0.54;
  const sxMax = dramaticSingle ? 4.35 : 3.35;

  // 1. Horizontal scale (sx): syllable/character relative duration
  let sx = 1.0;
  if (isAlnum && state.widthGain > 0) {
    const dr = Math.max(0.32, chObj.dr || 1.0);
    sx = Math.pow(dr, wPower * state.widthGain);
    sx = clamp(sx, sxMin, sxMax);
  }

  // 2. Vertical scale (sy): centered around speaker's median pitch (st = 0 -> baseSy).
  //    - Words near average pitch stay calm at baseSy (no unnecessary bounce).
  //    - Higher-than-average pitch scales proportionally taller above baseSy.
  //    - Lower-than-average pitch scales proportionally shorter below baseSy,
  //      while elevated baseSy keeps compressed low-pitch letters crisp and legible!
  let relSy = 1.0;
  if (state.heightGain > 0) {
    const st = Number.isFinite(chObj.st) ? chObj.st : 0;
    const deadZone = 0.75; // semitones around speaker median that stay visually calm
    let effSt = 0;
    if (Math.abs(st) <= deadZone) {
      effSt = st * 0.2;
    } else if (st > 0) {
      effSt = deadZone * 0.2 + (st - deadZone);
    } else {
      effSt = -deadZone * 0.2 + (st + deadZone);
    }

    const norm = Math.tanh(effSt / 5.5);
    const posGain = dramaticSingle ? 1.15 : 0.90;
    const negGain = dramaticSingle ? 0.52 : 0.46;
    const relMin = dramaticSingle ? 0.48 : 0.54;
    const relMax = dramaticSingle ? 2.45 : 2.15;

    if (norm >= 0) {
      relSy = 1.0 + norm * posGain * state.heightGain;
    } else {
      relSy = 1.0 + norm * negGain * state.heightGain;
    }
    relSy = clamp(relSy, relMin, relMax);

    if (!isAlnum) {
      relSy = 1.0 + (relSy - 1.0) * 0.85;
    }
  }

  const sy = baseSy * relSy;
  return { sx, sy };
}

// ------------------------------------------------------------------------
// Stage Rendering (1-Line or 2-Line Kinetic Typography + Pitch Ribbon)
// ------------------------------------------------------------------------
function findLineIndexAtTime(t) {
  const ep = state.episode;
  if (!ep || !ep.lines.length) return 0;
  const lines = ep.lines;

  // Binary search for the last line whose start <= t + 0.04
  let lo = 0;
  let hi = lines.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].start <= t + 0.04) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function findActiveWordIdInLine(line, t) {
  const words = state.episode.words;
  let bestId = -1;
  for (let id = line.word_start; id <= line.word_end; id++) {
    const w = words[id];
    if (!w) continue;
    if (t >= w.start - 0.03 && t <= w.end + 0.04) {
      return id;
    }
    if (t >= w.start) {
      bestId = id;
    }
  }
  // Keep highlighting the most recently spoken word briefly during tiny micro-pauses inside the line
  if (bestId !== -1 && t <= words[bestId].end + 0.16) {
    return bestId;
  }
  return -1;
}

function findGlobalWordIndexAtTime(t) {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return 0;
  const words = ep.words;
  let lo = 0;
  let hi = words.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= t + 0.03) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function findActiveWordIdGlobal(t) {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return -1;
  const idx = findGlobalWordIndexAtTime(t);
  const w = ep.words[idx];
  if (!w) return -1;
  if (t >= w.start - 0.03 && t <= w.end + 0.14) return w.id;
  return -1;
}

function setDisplayModeButtons(mode) {
  mode1Btn.classList.toggle("active", mode === "1");
  mode2Btn.classList.toggle("active", mode === "2");
  modeScrollBtn.classList.toggle("active", mode === "scroll");
  if (modeDictationBtn) {
    modeDictationBtn.classList.toggle("active", mode === "dictation");
  }
}

function setTextModeButtons(mode) {
  if (textOriginalBtn) textOriginalBtn.classList.toggle("active", mode === "original");
  if (textIpaBtn) textIpaBtn.classList.toggle("active", mode === "ipa");
}

function updateVoiceMyBtnLabel() {
  if (!voiceMyBtn) return;
  const curEpId = state.episode ? state.episode.id : "";
  const activeConv = curEpId ? state.myVoiceConvertingEps.get(curEpId) : null;
  if (activeConv) {
    voiceMyBtn.disabled = true;
    voiceMyBtn.classList.add("active");
    voiceMyBtn.textContent = "转换中...";
    voiceMyBtn.title = activeConv.message || `正在后台用 ${state.vcEngineLabel} 转换我的音色...`;
    return;
  }
  voiceMyBtn.disabled = false;
  voiceMyBtn.classList.add("active");
  voiceMyBtn.title = "切换原声或已保存的音色（按音频分别记住）";
  if (state.voiceMode === "myvoice" && state.selectedVoiceId) {
    const prof = state.voiceProfiles.find((v) => v.id === state.selectedVoiceId);
    if (prof && prof.name) {
      const shortName = prof.name.length > 8 ? `${prof.name.slice(0, 8)}…` : prof.name;
      voiceMyBtn.textContent = `${shortName} ▾`;
      return;
    }
  }
  voiceMyBtn.textContent = "原声 ▾";
}

function setVoiceModeButtons(mode) {
  updateVoiceMyBtnLabel();
}

function closeVoiceProfileMenu() {
  if (voiceProfileMenu) voiceProfileMenu.classList.add("hidden");
}

function getEpisodeVoicePref(epId) {
  if (!epId || !state.epVoicePrefs || typeof state.epVoicePrefs !== "object") return null;
  const p = state.epVoicePrefs[epId];
  if (!p || typeof p !== "object") return null;
  return {
    mode: p.mode === "myvoice" ? "myvoice" : "original",
    voiceId: typeof p.voiceId === "string" ? p.voiceId : "",
  };
}

function setEpisodeVoicePref(epId, mode, voiceId = "") {
  if (!epId) return;
  if (!state.epVoicePrefs || typeof state.epVoicePrefs !== "object") {
    state.epVoicePrefs = {};
  }
  state.epVoicePrefs[epId] = {
    mode: mode === "myvoice" ? "myvoice" : "original",
    voiceId: mode === "myvoice" ? (voiceId || "") : "",
  };
}

function openVoiceProfileMenu() {
  if (!voiceProfileMenu || !voiceMyBtn) return;
  const list = Array.isArray(state.voiceProfiles) ? state.voiceProfiles : [];
  voiceProfileMenu.innerHTML = "";

  // First option: 原声
  const origItem = document.createElement("button");
  origItem.type = "button";
  origItem.className = `voice-menu-item${state.voiceMode === "original" ? " is-selected" : ""}`;
  origItem.setAttribute("role", "menuitem");
  origItem.innerHTML = `<span>原声</span>`;
  origItem.addEventListener("click", () => {
    closeVoiceProfileMenu();
    if (state.episode) {
      setEpisodeVoicePref(state.episode.id, "original", "");
    }
    state.voiceMode = "original";
    setVoiceModeButtons("original");
    saveSettings();
    if (state.episode) swapActiveAudioSource(state.episode);
  });
  voiceProfileMenu.appendChild(origItem);

  const sep = document.createElement("div");
  sep.className = "voice-menu-sep";
  voiceProfileMenu.appendChild(sep);

  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "voice-menu-empty";
    empty.textContent = "暂无已保存音色，请在口语练习中提取";
    voiceProfileMenu.appendChild(empty);
  } else {
    list.forEach((v) => {
      const item = document.createElement("button");
      item.type = "button";
      const isSelected = state.voiceMode === "myvoice" && state.selectedVoiceId === v.id;
      item.className = `voice-menu-item${isSelected ? " is-selected" : ""}`;
      item.setAttribute("role", "menuitem");
      item.innerHTML = `<span>${escapeHtml(v.name)}</span><span class="voice-menu-dur">${Number(v.duration || 0).toFixed(0)}s</span>`;
      item.addEventListener("click", async () => {
        closeVoiceProfileMenu();
        state.selectedVoiceId = v.id;
        state.voiceMode = "myvoice";
        if (state.episode) {
          setEpisodeVoicePref(state.episode.id, "myvoice", v.id);
        }
        setVoiceModeButtons("myvoice");
        saveSettings();
        if (state.episode) {
          await ensureEpisodeMyVoiceConverted(state.episode);
        }
      });
      voiceProfileMenu.appendChild(item);
    });
  }

  voiceProfileMenu.classList.remove("hidden");
  const btnRect = voiceMyBtn.getBoundingClientRect();
  const menuRect = voiceProfileMenu.getBoundingClientRect();
  let left = btnRect.left;
  if (left + menuRect.width > window.innerWidth - 10) {
    left = Math.max(10, window.innerWidth - menuRect.width - 10);
  }
  // Prefer opening directly below the button; flip above only if clipped off-screen
  let top = btnRect.bottom + 6;
  if (top + menuRect.height > window.innerHeight - 8) {
    const aboveTop = btnRect.top - menuRect.height - 6;
    if (aboveTop >= 8) top = aboveTop;
  }
  voiceProfileMenu.style.left = `${Math.round(left)}px`;
  voiceProfileMenu.style.top = `${Math.round(top)}px`;
}

function renderVoiceProfileSelect() {
  updateVoiceMyBtnLabel();
}

function getMyVoiceKey(epId, voiceId) {
  return `${epId}:${voiceId || state.selectedVoiceId || ""}`;
}

function getEpisodeAudioQuery(ep) {
  if (!ep) return "";
  const vid = state.selectedVoiceId || "";
  if (state.voiceMode === "myvoice" && vid && state.myVoiceReadyEps.has(getMyVoiceKey(ep.id, vid))) {
    return `?myvoice=1&voice_id=${encodeURIComponent(vid)}&v=${state.myVoiceCacheVer || 0}`;
  }
  return ep.has_vocals && state.playVocalsOnly ? "?vocals=1" : "";
}

async function refreshMyVoiceStatus(epId = "", voiceIdOverride = "") {
  try {
    const params = new URLSearchParams();
    if (epId) params.set("ep_id", epId);
    const vid = voiceIdOverride || state.selectedVoiceId || "";
    if (vid) params.set("voice_id", vid);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const resp = await fetch(`/api/voice/status${qs}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    state.hasMyVoice = Boolean(data.has_voice);
    state.myVoiceDuration = Number(data.duration || 0);
    state.voiceProfiles = Array.isArray(data.voices) ? data.voices : [];
    if (data.active_voice_id) {
      state.selectedVoiceId = data.active_voice_id;
    } else if (state.voiceProfiles.length > 0) {
      state.selectedVoiceId = state.voiceProfiles[0].id;
    } else {
      state.selectedVoiceId = "";
    }
    state.vcEngine = data.engine || "openvoice";
    state.vcEngineLabel = data.engine_label || (state.vcEngine === "seedvc" ? "Seed-VC" : "OpenVoice V2");
    state.vcEngineAvailable = Boolean(data.engine_available != null ? data.engine_available : data.seed_vc_available);
    if (epId && state.selectedVoiceId) {
      const key = getMyVoiceKey(epId, state.selectedVoiceId);
      if (data.ep_has_myvoice) state.myVoiceReadyEps.add(key);
      else state.myVoiceReadyEps.delete(key);
    }
    renderVoiceProfileSelect();
    return data;
  } catch (_) {
    return null;
  }
}

function swapActiveAudioSource(ep, targetTimeOverride = null) {
  if (!ep || isUsingYouTube()) return;
  const qs = getEpisodeAudioQuery(ep);
  const desiredPath = `/api/episodes/${encodeURIComponent(ep.id)}/audio${qs}`;
  let currentPath = "";
  try {
    if (audioEl.src) {
      const u = new URL(audioEl.src, window.location.origin);
      currentPath = u.pathname + u.search;
    }
  } catch (_) { }
  if (currentPath === desiredPath) return;

  const wasPlaying = !audioEl.paused && !audioEl.ended;
  const curT = Number.isFinite(targetTimeOverride)
    ? Math.max(0, targetTimeOverride)
    : (audioEl.currentTime || 0);
  const rate = parseFloat(speedSelect.value) || state.preferredAudioRate || 1.0;
  audioEl.src = desiredPath;
  audioEl.load();
  applyPlaybackRate(rate);
  audioEl.addEventListener(
    "loadedmetadata",
    () => {
      if (!state.episode || state.episode.id !== ep.id || isUsingYouTube()) return;
      try { audioEl.currentTime = curT; } catch (_) { }
      applyPlaybackRate(rate);
      curTimeLabel.textContent = formatTime(curT);
      drawTimeline(curT);
      syncWordHighlight(curT, true);
      if (wasPlaying) {
        audioEl.play().catch(() => { });
      }
    },
    { once: true }
  );
}

function resetVoiceMyBtn() {
  updateVoiceMyBtnLabel();
}

function pollMyVoiceJob(ep, voiceId, jobId) {
  const epId = ep.id;
  const key = getMyVoiceKey(epId, voiceId);
  const existing = state.myVoiceConvertingEps.get(epId);
  if (existing && existing.jobId === jobId && existing.polling) {
    updateVoiceMyBtnLabel();
    return;
  }
  const entry = {
    voiceId,
    jobId,
    message: `正在后台用 ${state.vcEngineLabel} 转换我的音色...`,
    polling: true,
  };
  state.myVoiceConvertingEps.set(epId, entry);
  updateVoiceMyBtnLabel();

  const poll = async () => {
    try {
      const jr = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
      if (!jr.ok) throw new Error(`HTTP ${jr.status}`);
      const job = await jr.json();
      if (job.status === "done") {
        state.myVoiceReadyEps.add(key);
        state.myVoiceCacheVer = Date.now();
        state.myVoiceConvertingEps.delete(epId);
        updateVoiceMyBtnLabel();
        const isCurrent = Boolean(state.episode && state.episode.id === epId);
        showToast(isCurrent ? "「我的音色」转换完成，已切换！" : `「${ep.title || epId}」我的音色转换完成！`);
        if (isCurrent && state.voiceMode === "myvoice" && state.selectedVoiceId === voiceId) {
          swapActiveAudioSource(ep);
        }
        return;
      }
      if (job.status === "error") {
        state.myVoiceConvertingEps.delete(epId);
        setEpisodeVoicePref(epId, "original", "");
        if (state.episode && state.episode.id === epId && state.voiceMode === "myvoice") {
          state.voiceMode = "original";
          setVoiceModeButtons("original");
          saveSettings();
        } else {
          updateVoiceMyBtnLabel();
        }
        showToast(`音色转换失败：${job.error || job.message}`, true);
        return;
      }
      if (job.message) {
        entry.message = job.message;
        if (state.episode && state.episode.id === epId && voiceMyBtn) {
          voiceMyBtn.title = job.message;
        }
      }
      setTimeout(poll, 1800);
    } catch (err) {
      state.myVoiceConvertingEps.delete(epId);
      updateVoiceMyBtnLabel();
      showToast(`音色转换状态查询失败：${err.message}`, true);
    }
  };
  setTimeout(poll, 1500);
}

async function ensureEpisodeMyVoiceConverted(ep) {
  if (!ep) return false;
  const epId = ep.id;
  const st = await refreshMyVoiceStatus(epId, state.selectedVoiceId);
  const voiceId = (st && st.active_voice_id) || state.selectedVoiceId || "";
  if (!st || !st.has_voice || !voiceId) {
    showToast("请先在「口语练习」中录制 10~30 秒人声并点击「提取我的音色」", true);
    state.voiceMode = "original";
    setEpisodeVoicePref(epId, "original", "");
    setVoiceModeButtons("original");
    saveSettings();
    return false;
  }
  if (!st.engine_available && !st.seed_vc_available) {
    showToast(`未检测到 ${state.vcEngineLabel} 模型权重，请重新运行 ./start.sh 下载`, true);
    state.voiceMode = "original";
    setEpisodeVoicePref(epId, "original", "");
    setVoiceModeButtons("original");
    saveSettings();
    return false;
  }
  const key = getMyVoiceKey(epId, voiceId);
  if (state.myVoiceReadyEps.has(key)) {
    if (state.episode && state.episode.id === epId) {
      swapActiveAudioSource(ep);
    }
    return true;
  }
  if (st.active_job_id) {
    showToast("当前节目正在后台转换「我的音色」，请稍候...");
    pollMyVoiceJob(ep, voiceId, st.active_job_id);
    return false;
  }
  if (state.myVoiceConvertingEps.has(epId)) {
    updateVoiceMyBtnLabel();
    showToast("当前节目正在后台转换「我的音色」，请稍候...");
    return false;
  }

  state.myVoiceConvertingEps.set(epId, {
    voiceId,
    jobId: "",
    message: `正在后台用 ${state.vcEngineLabel} 转换我的音色...`,
    polling: false,
  });
  updateVoiceMyBtnLabel();
  const prof = state.voiceProfiles.find((v) => v.id === voiceId);
  const profLabel = prof ? `「${prof.name}」` : "「我的音色」";
  showToast(`正在后台用 ${state.vcEngineLabel} 转换为${profLabel}，请稍候...`);

  try {
    const resp = await fetch(
      `/api/episodes/${encodeURIComponent(epId)}/myvoice/convert?voice_id=${encodeURIComponent(voiceId)}`,
      { method: "POST" }
    );
    if (!resp.ok) {
      const msg = await resp.text();
      throw new Error(msg || `HTTP ${resp.status}`);
    }
    const data = await resp.json();
    if (data.already_ready) {
      state.myVoiceReadyEps.add(key);
      state.myVoiceCacheVer = Date.now();
      state.myVoiceConvertingEps.delete(epId);
      updateVoiceMyBtnLabel();
      if (state.episode && state.episode.id === epId && state.voiceMode === "myvoice") {
        swapActiveAudioSource(ep);
      }
      return true;
    }

    pollMyVoiceJob(ep, voiceId, data.job_id);
  } catch (err) {
    state.myVoiceConvertingEps.delete(epId);
    setEpisodeVoicePref(epId, "original", "");
    if (state.episode && state.episode.id === epId) {
      state.voiceMode = "original";
      setVoiceModeButtons("original");
    } else {
      updateVoiceMyBtnLabel();
    }
    saveSettings();
    showToast(`音色转换启动失败：${err.message}`, true);
    return false;
  }
  return false;
}

function splitWordPunct(raw) {
  const s = String(raw || "");
  const m = s.match(/^([^A-Za-z0-9']*)(.*?)([^A-Za-z0-9']*)$/);
  if (!m) return { lead: "", core: s, trail: "" };
  return { lead: m[1] || "", core: m[2] || "", trail: m[3] || "" };
}

function splitIpaGlyphs(ipaStr) {
  const raw = Array.from(String(ipaStr || ""));
  const units = [];
  let pendingPrefix = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "ˈ" || ch === "ˌ") {
      pendingPrefix += ch;
      continue;
    }
    if (ch === "ː" && units.length > 0) {
      units[units.length - 1] += ch;
      continue;
    }
    units.push(pendingPrefix + ch);
    pendingPrefix = "";
  }
  if (pendingPrefix) {
    if (units.length > 0) units[units.length - 1] += pendingPrefix;
    else units.push(pendingPrefix);
  }
  return units;
}

function getWordIpaMap() {
  const ep = state.episode;
  if (!ep) return null;
  return state.ipaCache.get(ep.id) || null;
}

function getDisplayWordText(w) {
  if (state.textMode !== "ipa") return w.text;
  const map = getWordIpaMap();
  if (!map) return w.text;
  const key = cleanDictKey(w.text);
  const ipa = key ? map[key] : "";
  if (!ipa) return w.text;
  const { lead, trail } = splitWordPunct(w.text);
  return `${lead}${ipa}${trail}`;
}

function getDisplayChars(w) {
  if (state.textMode !== "ipa") return w.chars;
  const map = getWordIpaMap();
  if (!map) return w.chars;
  const key = cleanDictKey(w.text);
  const ipa = key ? map[key] : "";
  if (!ipa) return w.chars;

  if (w._ipaCacheKey === ipa && Array.isArray(w._ipaChars)) {
    return w._ipaChars;
  }

  const { lead, trail } = splitWordPunct(w.text);
  const units = [
    ...Array.from(lead),
    ...splitIpaGlyphs(ipa),
    ...Array.from(trail),
  ];
  const srcChars = Array.isArray(w.chars) && w.chars.length ? w.chars : [];
  if (!units.length || !srcChars.length) return w.chars;

  const wStart = Number(w.start != null ? w.start : srcChars[0].t0) || 0;
  const wEnd = Math.max(wStart + 0.02, Number(w.end != null ? w.end : srcChars[srcChars.length - 1].t1) || wStart + 0.02);
  const dur = wEnd - wStart;
  const n = units.length;
  const mapped = units.map((u, i) => {
    const pos = n > 1 ? (i / (n - 1)) * (srcChars.length - 1) : 0;
    const src = srcChars[Math.round(pos)];
    return {
      c: u,
      t0: wStart + (i / n) * dur,
      t1: wStart + ((i + 1) / n) * dur,
      syl: src.syl || 0,
      st: src.st || 0,
      hz: src.hz || 0,
      dr: src.dr != null ? src.dr : 1.0,
      db: src.db != null ? src.db : 0.5,
    };
  });
  w._ipaCacheKey = ipa;
  w._ipaChars = mapped;
  return mapped;
}

function isDisplayGlyphAlnum(chStr) {
  if (state.textMode === "ipa") {
    return /[^\s.,!?;:"'”’()\[\]—–-]/.test(chStr);
  }
  return /[A-Za-z0-9]/.test(chStr);
}

async function ensureIpaLoaded(epId, rerender = true) {
  if (!epId) return false;
  if (state.ipaCache.has(epId)) return true;
  try {
    const resp = await fetch(`/api/episodes/${encodeURIComponent(epId)}/ipa`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if (data && data.map && typeof data.map === "object") {
      state.ipaCache.set(epId, data.map);
      if (rerender && state.episode && state.episode.id === epId && state.textMode === "ipa") {
        renderStageLines(true);
      }
      return true;
    }
  } catch (err) {
    showToast("音标数据加载失败，已回退原文", true);
  }
  return false;
}

function getLinePromoteTime(line) {
  const ep = state.episode;
  if (!ep || !line) return Infinity;
  const count = line.word_end - line.word_start + 1;
  if (count <= 4) {
    return line.start + (line.end - line.start) * 0.25;
  }
  // Start rolling on the 4th-to-last word so the 3D drum transition has plenty of time
  const triggerWord = ep.words[Math.max(line.word_start, line.word_end - 3)];
  const cand = triggerWord ? triggerWord.start : line.end - 1.5;
  return Math.max(line.start + 0.15, Math.min(cand, line.end - 0.8));
}

function computeTwoLinePair(t) {
  const ep = state.episode;
  const idx = clamp(state.activeLineIdx, 0, ep.lines.length - 1);
  const isPlaying = state.isReplayingPractice
    ? !replayAudioEl.paused && !replayAudioEl.ended
    : !isMediaPaused();
  const alreadyPromoted = Boolean(
    state.twoLine &&
    state.twoLine.topIdx === idx &&
    state.twoLine.activeSlot === "top"
  );
  const canPromote =
    (isPlaying || alreadyPromoted) &&
    !state.loopLine &&
    idx + 1 < ep.lines.length &&
    t >= getLinePromoteTime(ep.lines[idx]);

  if (canPromote) {
    return { topIdx: idx, bottomIdx: idx + 1, activeSlot: "top" };
  }
  return {
    topIdx: idx > 0 ? idx - 1 : null,
    bottomIdx: idx,
    activeSlot: "bottom",
  };
}

function syncTwoLineWordRegistry(tl) {
  state.renderedWordEls.clear();
  if (tl.topSlot) {
    tl.topSlot.wordEls.forEach((v, k) => state.renderedWordEls.set(k, v));
  }
  if (tl.bottomSlot) {
    tl.bottomSlot.wordEls.forEach((v, k) => state.renderedWordEls.set(k, v));
  }
}

function applySlotRoleClasses(slot, role, position = null) {
  if (!slot || !slot.block) return;
  slot.block.classList.toggle("is-current", role === "current");
  slot.block.classList.toggle("is-prev", role === "prev");
  slot.block.classList.toggle("is-upcoming", role === "upcoming");
  if (position) {
    slot.block.classList.toggle("slot-top", position === "top");
    slot.block.classList.toggle("slot-bottom", position === "bottom");
  }
}

function cancelSlotAnimation(slot) {
  if (slot && slot.anim) {
    try {
      slot.anim.cancel();
    } catch (_) { }
    slot.anim = null;
  }
}

function renderTwoLineStage(t, force = false) {
  const ep = state.episode;
  if (!ep || !ep.lines.length) return;

  const styleKey = [
    ep.id,
    state.appMode,
    state.isReplayingPractice ? "rep" : "live",
    state.widthGain.toFixed(2),
    state.heightGain.toFixed(2),
    state.showRibbon ? 1 : 0,
    state.showSyllables ? 1 : 0,
    state.flatCompare ? 1 : 0,
    Math.round(linesContainer.clientWidth / 20),
    Math.round((stageCanvasWrap ? stageCanvasWrap.clientHeight : 0) / 20),
  ].join("|");

  const { topIdx, bottomIdx, activeSlot } = computeTwoLinePair(t);
  const prev = state.twoLine;

  // Case 1: Exact same pair already mounted -> zero DOM rebuild, just flip active classes!
  if (
    !force &&
    prev &&
    prev.styleKey === styleKey &&
    prev.topIdx === topIdx &&
    prev.bottomIdx === bottomIdx
  ) {
    if (prev.activeSlot !== activeSlot) {
      prev.activeSlot = activeSlot;
      applySlotRoleClasses(prev.topSlot, activeSlot === "top" ? "current" : "prev");
      applySlotRoleClasses(prev.bottomSlot, activeSlot === "bottom" ? "current" : "upcoming");
      state.currentLineModel = activeSlot === "top" ? prev.topSlot.model : prev.bottomSlot.model;
      // Finish any trailing morph frames on the top line when bottom becomes active
      if (activeSlot === "bottom" && prev.topSlot && prev.topSlot.model) {
        updateSingleLineModel(prev.topSlot.model, t, false);
      }
    }
    lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
    updateTranscriptActiveLine(state.activeLineIdx);
    return;
  }

  const maxStageWidth = Math.max(320, Math.round(linesContainer.clientWidth * 0.92) - 48);

  // Case 2: 3D Cylindrical Drum Roll forward promotion!
  //  - Old top line rolls upward & inward away over the upper curve of the drum.
  //  - Old bottom line rolls UP from bottom -> swells LARGER & pops OUT toward the screen
  //    at the center apex -> gently shrinks & tilts INWARD into the upper slot (while STILL morphing!).
  //  - New next line emerges from below, growing larger & forward into the bottom slot!
  if (
    !force &&
    prev &&
    prev.styleKey === styleKey &&
    prev.bottomSlot &&
    topIdx === prev.bottomIdx &&
    bottomIdx === prev.bottomIdx + 1
  ) {
    const promotedSlot = prev.bottomSlot;
    cancelSlotAnimation(promotedSlot);
    const containerRect = linesContainer.getBoundingClientRect();
    const oldBottomRect = promotedSlot.block.getBoundingClientRect();

    // Scale 3D roll duration gracefully to the remaining lead time (typically ~1.6s–2.6s)
    const rate = getCurrentPlaybackRate() || 1.0;
    const curTopLine = ep.lines[topIdx];
    const nextBotLine = ep.lines[bottomIdx];
    const targetHandoverT = nextBotLine ? nextBotLine.start : (curTopLine ? curTopLine.end : t + 1.6);
    const remWallSec = Math.max(0.9, (targetHandoverT - t) / rate);
    const rollMs = Math.round(clamp(remWallSec * 1000 * 1.08, 1500, 2600));
    const leaveMs = Math.round(rollMs * 0.72);

    // Animate old top line rolling backward over the upper edge of the cylinder
    if (prev.topSlot && prev.topSlot.block && prev.topSlot.block.parentNode) {
      const leavingEl = prev.topSlot.block;
      cancelSlotAnimation(prev.topSlot);
      const leaveRect = leavingEl.getBoundingClientRect();
      leavingEl.classList.add("is-leaving");
      leavingEl.style.top = `${(leaveRect.top - containerRect.top).toFixed(1)}px`;
      leavingEl.style.left = `${(leaveRect.left - containerRect.left).toFixed(1)}px`;
      leavingEl.style.width = `${leaveRect.width.toFixed(1)}px`;
      if (leavingEl.animate) {
        const outAnim = leavingEl.animate(
          [
            {
              transform: "translate3d(0, 0, 36px) rotateX(-18deg) scale(0.88)",
              opacity: 0.5,
            },
            {
              transform: "translate3d(0, -78px, -160px) rotateX(-40deg) scale(0.68)",
              opacity: 0,
            },
          ],
          {
            duration: leaveMs,
            easing: "cubic-bezier(0.32, 0.08, 0.24, 1)",
            fill: "forwards",
          }
        );
        outAnim.onfinish = () => {
          if (leavingEl.parentNode) leavingEl.parentNode.removeChild(leavingEl);
        };
      } else {
        leavingEl.parentNode.removeChild(leavingEl);
      }
    }

    const newBottomSlot = buildLineBlock(ep.lines[bottomIdx], "upcoming", maxStageWidth);
    applySlotRoleClasses(promotedSlot, activeSlot === "top" ? "current" : "prev", "top");
    applySlotRoleClasses(newBottomSlot, activeSlot === "bottom" ? "current" : "upcoming", "bottom");
    linesContainer.appendChild(newBottomSlot.block);

    const newTopRect = promotedSlot.block.getBoundingClientRect();
    const dy =
      (oldBottomRect.top + oldBottomRect.height * 0.5) -
      (newTopRect.top + newTopRect.height * 0.5);

    // 3D drum arc for promoted line:
    // Bottom (normal) -> Middle Apex (pops OUT toward screen + scales UP!) -> Top (shrinks & rolls INWARD!)
    if (promotedSlot.block.animate && Math.abs(dy) > 1) {
      const midY = dy * 0.48;
      const lateY = dy * 0.14;
      const drumAnim = promotedSlot.block.animate(
        [
          {
            offset: 0.0,
            transform: `translate3d(0, ${dy.toFixed(1)}px, 64px) rotateX(4deg) scale(1.00)`,
            boxShadow: "0 20px 54px rgba(0, 0, 0, 0.36)",
          },
          {
            offset: 0.44,
            transform: `translate3d(0, ${midY.toFixed(1)}px, 76px) rotateX(0deg) scale(1.09)`,
            boxShadow: "0 34px 76px rgba(0, 0, 0, 0.52)",
          },
          {
            offset: 0.76,
            transform: `translate3d(0, ${lateY.toFixed(1)}px, 6px) rotateX(-11deg) scale(0.96)`,
            boxShadow: "0 22px 50px rgba(0, 0, 0, 0.34)",
          },
          {
            offset: 1.0,
            transform: "translate3d(0, 0px, 36px) rotateX(-18deg) scale(0.88)",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.24)",
          },
        ],
        {
          duration: rollMs,
          easing: "cubic-bezier(0.32, 0.08, 0.24, 1)",
          fill: "none",
        }
      );
      promotedSlot.anim = drumAnim;
      drumAnim.onfinish = () => {
        if (promotedSlot.anim === drumAnim) promotedSlot.anim = null;
      };
    }

    // 3D drum arc for incoming bottom line:
    // Emerges from lower recessed curve -> grows larger & forward into the bottom reading slot!
    if (newBottomSlot.block.animate) {
      const inAnim = newBottomSlot.block.animate(
        [
          {
            offset: 0.0,
            transform: "translate3d(0, 96px, -135px) rotateX(36deg) scale(0.74)",
            opacity: 0,
          },
          {
            offset: 0.56,
            transform: "translate3d(0, 26px, -18px) rotateX(15deg) scale(0.93)",
            opacity: 0.62,
          },
          {
            offset: 1.0,
            transform: "translate3d(0, 0px, 64px) rotateX(4deg) scale(1.00)",
            opacity: 0.76,
          },
        ],
        {
          duration: rollMs,
          easing: "cubic-bezier(0.25, 0.85, 0.35, 1)",
          fill: "none",
        }
      );
      newBottomSlot.anim = inAnim;
      inAnim.onfinish = () => {
        if (newBottomSlot.anim === inAnim) newBottomSlot.anim = null;
      };
    }

    const nextTl = {
      topIdx,
      bottomIdx,
      topSlot: promotedSlot,
      bottomSlot: newBottomSlot,
      activeSlot,
      styleKey,
    };
    state.twoLine = nextTl;
    syncTwoLineWordRegistry(nextTl);
    state.currentLineModel = activeSlot === "top" ? nextTl.topSlot.model : nextTl.bottomSlot.model;

    // Initialize the newly added bottom slot's visual state (normal in Listen, pre-deformed in Speak)
    updateSingleLineModel(newBottomSlot.model, t, true);

    lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
    updateTranscriptActiveLine(state.activeLineIdx);
    return;
  }

  // Case 3: Full clean mount (initial render, seek, mode switch, slider change, resize)
  if (prev) {
    cancelSlotAnimation(prev.topSlot);
    cancelSlotAnimation(prev.bottomSlot);
  }
  state.renderedLineKey = `${styleKey}|${topIdx}|${bottomIdx}|${activeSlot}`;
  linesContainer.className = `lines-container mode-2${state.appMode === "speak" ? " mode-speak" : ""
    }${state.showSyllables ? " show-syllables" : ""}`;
  linesContainer.innerHTML = "";
  state.renderedWordEls.clear();
  state.currentLineModel = null;

  let topSlot = null;
  if (topIdx !== null) {
    topSlot = buildLineBlock(
      ep.lines[topIdx],
      activeSlot === "top" ? "current" : "prev",
      maxStageWidth
    );
    applySlotRoleClasses(topSlot, activeSlot === "top" ? "current" : "prev", "top");
    linesContainer.appendChild(topSlot.block);
  }

  const bottomSlot = buildLineBlock(
    ep.lines[bottomIdx],
    activeSlot === "bottom" ? "current" : "upcoming",
    maxStageWidth
  );
  applySlotRoleClasses(bottomSlot, activeSlot === "bottom" ? "current" : "upcoming", "bottom");
  linesContainer.appendChild(bottomSlot.block);

  const tl = { topIdx, bottomIdx, topSlot, bottomSlot, activeSlot, styleKey };
  state.twoLine = tl;
  syncTwoLineWordRegistry(tl);
  state.currentLineModel = activeSlot === "top" && topSlot ? topSlot.model : bottomSlot.model;

  if (topSlot && topSlot.model) {
    updateSingleLineModel(topSlot.model, t, true);
  }
  updateSingleLineModel(bottomSlot.model, t, true);

  lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
  updateTranscriptActiveLine(state.activeLineIdx);
  syncWordHighlight(t, true);
}

function renderStageLines(force = false) {
  const ep = state.episode;
  if (!ep || !ep.lines.length) return;

  if (state.displayMode === "dictation") {
    state.twoLine = null;
    renderDictationStage(getMediaTime(), force);
    return;
  }

  if (state.displayMode === "scroll") {
    state.twoLine = null;
    renderScrollStage(getMediaTime(), force);
    return;
  }

  if (state.displayMode === "2") {
    renderTwoLineStage(getMediaTime(), force);
    return;
  }

  // 1-Line Mode
  state.twoLine = null;
  const idx = clamp(state.activeLineIdx, 0, ep.lines.length - 1);
  const key = [
    ep.id,
    idx,
    state.appMode,
    state.isReplayingPractice ? "rep" : "live",
    state.displayMode,
    state.widthGain.toFixed(2),
    state.heightGain.toFixed(2),
    state.showRibbon ? 1 : 0,
    state.showSyllables ? 1 : 0,
    state.flatCompare ? 1 : 0,
    Math.round(linesContainer.clientWidth / 20),
  ].join("|");

  if (!force && key === state.renderedLineKey) return;
  state.renderedLineKey = key;

  linesContainer.className = `lines-container mode-1${state.appMode === "speak" ? " mode-speak" : ""
    }${state.showSyllables ? " show-syllables" : ""}`;
  linesContainer.innerHTML = "";
  state.renderedWordEls.clear();
  state.currentLineModel = null;

  const maxStageWidth = Math.max(320, linesContainer.clientWidth - 44);
  const curLine = ep.lines[idx];
  const curSlot = buildLineBlock(curLine, "current", maxStageWidth);
  linesContainer.appendChild(curSlot.block);
  curSlot.wordEls.forEach((v, k) => state.renderedWordEls.set(k, v));
  state.currentLineModel = curSlot.model;

  lineCounterLabel.textContent = `Line ${idx + 1} / ${ep.lines.length}`;
  updateTranscriptActiveLine(idx);
  syncWordHighlight(getMediaTime(), true);
}

// ------------------------------------------------------------------------
// Dictation Mode (Blank Start -> Live Prosody Writing + Smooth Scroll + Replay)
// ------------------------------------------------------------------------
function startDictationReplayKeepShape() {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return;
  state.dictationReplayMode = true;
  state.dictationFinished = false;
  const model = state.currentLineModel;
  if (model && model.isDictationMode) {
    // Ensure every word is mounted & shown in its final deformed shape
    ensureDictationWordsMounted(model, ep.words.length, true);
    model.words.forEach((wm) => snapDictationWordRevealed(wm, model));
    model.pageScrollTarget = 0;
    model.smoothScrollTop = 0;
    model.userScrollLockUntil = 0;
    if (model.scrollEl) model.scrollEl.scrollTop = 0;
    if (model.caretEl) model.caretEl.style.display = "none";
    if (model.actionsBarEl) model.actionsBarEl.classList.add("hidden");
  }
  seekToTime(0, true);
}

function resetDictationBlankAndStart(autoPlay = true) {
  const ep = state.episode;
  if (!ep) return;
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  mediaPause();
  state.dictationReplayMode = false;
  state.dictationFinished = false;
  state.renderedLineKey = "";
  state.currentLineModel = null;
  state.renderedWordEls.clear();
  state.activeLineIdx = 0;
  mediaSeek(0);
  renderDictationStage(0, true, true);
  curTimeLabel.textContent = formatTime(0);
  drawTimeline(0);
  saveEpisodeProgress(ep.id, 0, true);
  if (autoPlay) {
    if (state.appMode === "speak") {
      startSpeakingPlay();
    } else {
      mediaPlay().catch(() => { });
    }
  }
}

function syncDictationActionsBar(model = state.currentLineModel) {
  if (!model || !model.isDictationMode || !model.actionsBarEl) return;
  if (model.isSpeakMode) {
    if (model.resetActionBtn) model.resetActionBtn.classList.add("hidden");
    model.actionsBarEl.classList.add("hidden");
    return;
  }
  const isPlaying = state.isReplayingPractice
    ? !replayAudioEl.paused && !replayAudioEl.ended
    : !isMediaPaused();
  const showReset = !isPlaying;
  if (model.resetActionBtn) {
    model.resetActionBtn.classList.toggle("hidden", !showReset);
  }
  model.actionsBarEl.classList.toggle("hidden", !showReset);
}

function handleDictationPlaybackEnded() {
  if (state.displayMode !== "dictation" || state.loopLine) return;
  state.dictationFinished = true;
  const ep = state.episode;
  const model = state.currentLineModel;
  if (ep && model && model.isDictationMode) {
    ensureDictationWordsMounted(model, ep.words.length, true);
    model.words.forEach((wm) => snapDictationWordRevealed(wm, model));
    if (model.caretEl) model.caretEl.style.display = "none";
    syncDictationActionsBar(model);
  }
}

function appendDictationWord(model, wordIdx, revealFull, batchFrag = null) {
  const ep = state.episode;
  const w = ep.words[wordIdx];
  if (!w) return null;

  // Subtle paragraph break on speaker turn changes
  if (wordIdx > 0) {
    const prevW = ep.words[wordIdx - 1];
    if (prevW && w.turn_idx !== prevW.turn_idx && w.speaker && w.speaker !== prevW.speaker) {
      const br = document.createElement("div");
      br.className = "dict-para-break";
      if (batchFrag) {
        batchFrag.appendChild(br);
      } else {
        model.flowEl.insertBefore(br, model.caretEl);
      }
    }
  }

  const wordEl = document.createElement("span");
  wordEl.className = `p-word${state.markedWords.has(w.id) ? " is-marked" : ""}`;
  wordEl.dataset.wordId = w.id;
  attachWordClickAudition(wordEl, w);
  wordEl.addEventListener("contextmenu", (e) => {
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && sel.toString().trim().length > 0) return;
    e.preventDefault();
    e.stopPropagation();
    toggleWordMark(w);
  });
  attachWordHoverTooltip(wordEl, w);

  const charEls = [];
  const liveChars = [];
  const activeOverlays = model.isSpeakMode ? getActivePracticeOverlays() : null;
  let wordNatW = 0;
  let wordMorphedW = 0;
  let wordMaxSy = model.baseSy;

  const displayChars = getDisplayChars(w);
  displayChars.forEach((ch, ci) => {
    const isSylBoundary = ci > 0 && ch.syl !== displayChars[ci - 1].syl;
    const isAlnum = isDisplayGlyphAlnum(ch.c);
    const { sx: targetSx, sy: targetSy } = computeCharScales(ch, model.baseSy, false);
    const natW = measureCharWidth(ch.c, model.fontSize);
    const scaledAdv = natW * targetSx;
    wordNatW += natW;
    wordMorphedW += scaledAdv;
    if (targetSy > wordMaxSy) wordMaxSy = targetSy;

    // Allocate final morphed width upfront so already-written words NEVER shift or reflow!
    const box = document.createElement("span");
    box.className = "ch-box";
    box.setAttribute("aria-hidden", "true");
    if (isSylBoundary) box.classList.add("syl-boundary");
    box.style.width = `${scaledAdv.toFixed(2)}px`;

    const glyph = document.createElement("span");
    glyph.className = `ch-glyph ${ch.syl % 2 === 1 ? "syl-odd" : "syl-even"}`;
    glyph.textContent = ch.c;
    if (revealFull) {
      glyph.style.opacity = "1";
      glyph.style.transform = glyphScaleTransform(targetSx, targetSy);
    } else {
      glyph.style.opacity = "0";
      glyph.style.transform = glyphScaleTransform(targetSx, 0.35);
    }
    box.appendChild(glyph);

    let userGlyph = null;
    if (model.isSpeakMode) {
      userGlyph = document.createElement("span");
      userGlyph.className = "ch-user-glyph";
      userGlyph.textContent = ch.c;
      const ov = activeOverlays && activeOverlays.get(`${w.id}:${ci}`);
      if (ov) {
        if (ov.hasSpeech) {
          userGlyph.classList.add("is-visible");
          userGlyph.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
        } else {
          userGlyph.classList.add("is-unvoiced");
          userGlyph.style.transform = glyphScaleTransform(1, model.baseSy * 0.72);
        }
      }
      box.appendChild(userGlyph);
    }

    wordEl.appendChild(box);
    charEls.push({ el: glyph, t0: ch.t0, t1: ch.t1 });

    liveChars.push({
      boxEl: box,
      glyphEl: glyph,
      userGlyphEl: userGlyph,
      chObj: ch,
      charIdx: ci,
      isAlnum,
      isSylBoundary,
      natW,
      scaledAdv,
      targetSx,
      targetSy,
      t0: ch.t0,
      t1: ch.t1,
      revealDur: Math.max(0.11, (ch.t1 - ch.t0) * 1.1),
      lastP: revealFull ? 1 : -1,
    });
  });

  // Optional inline pitch arc above this word (never breaks across flex-wrap line breaks!)
  let wordSvg = null;
  if (state.showRibbon && !state.flatCompare) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svgH = Math.ceil(model.fontSize * 0.84 * Math.max(0.5, wordMaxSy - 0.9) + model.fontSize + 18);
    const svgW = Math.max(8, wordMorphedW + 6);
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dict-word-svg");
    svg.setAttribute("viewBox", `0 0 ${svgW.toFixed(1)} ${svgH.toFixed(1)}`);
    svg.style.width = `${svgW.toFixed(1)}px`;
    svg.style.height = `${svgH.toFixed(1)}px`;

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "rgba(255, 206, 108, 0.72)");
    path.setAttribute("stroke-width", "1.9");
    path.setAttribute("stroke-linecap", "round");
    svg.appendChild(path);

    const dot = document.createElementNS(svgNS, "circle");
    dot.setAttribute("r", "2.1");
    dot.setAttribute("fill", "rgba(255, 206, 108, 0.72)");
    dot.setAttribute("opacity", "0");
    svg.appendChild(dot);

    wordEl.appendChild(svg);
    wordSvg = { path, dot, baselineY: svgH - model.fontSize * 0.18 };
  }

  // Transparent continuous text overlay for macOS three-finger Look Up & copy
  const ovSx = wordNatW > 0 ? clamp(wordMorphedW / wordNatW, 0.5, 4.5) : 1.0;
  const ovSy = clamp(wordMaxSy, 1.0, 2.6);
  const textOverlayEl = document.createElement("span");
  textOverlayEl.className = "p-word-text";
  textOverlayEl.textContent = getDisplayWordText(w);
  textOverlayEl.style.transform = `scale(${ovSx.toFixed(3)}, ${ovSy.toFixed(3)})`;
  wordEl.appendChild(textOverlayEl);

  if (batchFrag) {
    batchFrag.appendChild(wordEl);
  } else {
    model.flowEl.insertBefore(wordEl, model.caretEl);
  }
  state.renderedWordEls.set(w.id, { el: wordEl, charEls, word: w });

  const wModel = {
    id: w.id,
    el: wordEl,
    word: w,
    chars: liveChars,
    wordSvg,
    fullyRevealed: revealFull,
    isPast: false,
  };
  if (revealFull && wordSvg) {
    drawDictationWordArc(wModel, model, 1e9, true);
  }
  model.words.push(wModel);
  return wModel;
}

function drawDictationWordArc(wModel, model, t, forceFull = false) {
  if (!wModel.wordSvg) return;
  const pts = [];
  let cxAcc = 2;
  for (let ci = 0; ci < wModel.chars.length; ci++) {
    const c = wModel.chars[ci];
    if (state.showSyllables && c.isSylBoundary) cxAcc += 2;
    const p = forceFull ? 1 : (c.lastP > 0 ? c.lastP : 0);
    if (c.isAlnum && p > 0.05) {
      const curSy = forceFull ? c.targetSy : (0.35 + (c.targetSy - 0.35) * p);
      const capH = model.fontSize * 0.68 * curSy;
      pts.push({ x: cxAcc + c.scaledAdv * 0.5, y: wModel.wordSvg.baselineY - capH - 6 });
    }
    cxAcc += c.scaledAdv;
  }
  const { path, dot } = wModel.wordSvg;
  if (pts.length === 0) {
    path.setAttribute("d", "");
    dot.setAttribute("opacity", "0");
  } else if (pts.length === 1) {
    path.setAttribute("d", "");
    dot.setAttribute("cx", pts[0].x.toFixed(1));
    dot.setAttribute("cy", pts[0].y.toFixed(1));
    dot.setAttribute("opacity", "0.75");
  } else {
    dot.setAttribute("opacity", "0");
    path.setAttribute("d", catmullRomPath(pts));
  }
}

function snapDictationWordRevealed(wModel, model) {
  if (wModel.fullyRevealed) return;
  for (let ci = 0; ci < wModel.chars.length; ci++) {
    const c = wModel.chars[ci];
    c.glyphEl.style.opacity = "1";
    c.glyphEl.style.transform = glyphScaleTransform(c.targetSx, c.targetSy);
    c.lastP = 1;
  }
  drawDictationWordArc(wModel, model, 1e9, true);
  wModel.fullyRevealed = true;
}

function ensureDictationWordsMounted(model, targetCount, revealAllFull = false) {
  const ep = state.episode;
  if (!ep || !ep.words) return;
  const capped = clamp(targetCount, 0, ep.words.length);
  const toAdd = capped - model.mountedCount;
  if (toAdd <= 0) return;
  const batchFrag = toAdd > 3 ? document.createDocumentFragment() : null;
  while (model.mountedCount < capped) {
    const idx = model.mountedCount;
    // Words strictly earlier than the final newly revealed word can mount already revealed
    const full = revealAllFull || idx < capped - 2;
    appendDictationWord(model, idx, full, batchFrag);
    model.mountedCount++;
  }
  if (batchFrag) {
    model.flowEl.insertBefore(batchFrag, model.caretEl);
  }
}

const DICT_ANCHOR_KEY = "prosody_stage_dict_anchors_v1";
try {
  const rawAnchors = localStorage.getItem(DICT_ANCHOR_KEY);
  if (rawAnchors) {
    const parsed = JSON.parse(rawAnchors);
    if (parsed && typeof parsed === "object") {
      Object.entries(parsed).forEach(([k, v]) => {
        if (Number.isFinite(v)) state.dictationAnchorByEp.set(k, v);
      });
    }
  }
} catch (_) { }

function persistDictationAnchors() {
  try {
    const obj = {};
    state.dictationAnchorByEp.forEach((v, k) => {
      if (Number.isFinite(v)) obj[k] = Math.round(v * 10) / 10;
    });
    localStorage.setItem(DICT_ANCHOR_KEY, JSON.stringify(obj));
  } catch (_) { }
}

function getDictationAnchor(epId) {
  if (!epId || !state.dictationAnchorByEp.has(epId)) return null;
  const v = state.dictationAnchorByEp.get(epId);
  return Number.isFinite(v) ? v : null;
}

function setDictationAnchor(epId, offset) {
  if (!epId) return;
  if (Number.isFinite(offset)) {
    state.dictationAnchorByEp.set(epId, offset);
  } else {
    state.dictationAnchorByEp.delete(epId);
  }
  persistDictationAnchors();
}

function captureDictationAnchor(epId, tOverride) {
  const pm = state.currentLineModel;
  if (!epId || !pm || !pm.isDictationMode || pm.epId !== epId || !pm.scrollEl || !pm.flowEl) return null;
  // Never overwrite the saved anchor when prosodyStage is display:none (scrollTop/layout reset to 0)
  if (pm.scrollEl.clientHeight <= 0) {
    return getDictationAnchor(epId);
  }
  const curT = Number.isFinite(tOverride) ? tOverride : getMediaTime();
  const aid = findActiveWordIdGlobal(curT);
  let prevEl = null;
  if (aid !== -1 && state.renderedWordEls.has(aid)) {
    prevEl = state.renderedWordEls.get(aid).el;
  } else if (pm.words && pm.words.length > 0) {
    const idxAtT = clamp(findGlobalWordIndexAtTime(curT), 0, pm.words.length - 1);
    prevEl = pm.words[idxAtT] ? pm.words[idxAtT].el : null;
  }
  if (!prevEl) return null;
  const offset = (pm.flowEl.offsetTop || 0) + prevEl.offsetTop - pm.scrollEl.scrollTop;
  setDictationAnchor(epId, offset);
  return offset;
}

function renderDictationStage(t, force = false, clearAll = false) {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return;

  const styleKey = [
    "dictation",
    ep.id,
    state.appMode,
    state.textMode,
    state.isReplayingPractice ? "rep" : "live",
    state.widthGain.toFixed(2),
    state.heightGain.toFixed(2),
    state.showRibbon ? 1 : 0,
    state.showSyllables ? 1 : 0,
    state.flatCompare ? 1 : 0,
  ].join("|");

  const prev = state.currentLineModel;
  if (!force && !clearAll && prev && prev.isDictationMode && prev.styleKey === styleKey) {
    lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
    updateTranscriptActiveLine(state.activeLineIdx);
    return;
  }

  const canPreservePrev = !clearAll && prev && prev.isDictationMode && prev.epId === ep.id;
  const prevMountedCount = canPreservePrev ? prev.mountedCount : 0;
  const prevScrollTop = canPreservePrev && prev.scrollEl ? prev.scrollEl.scrollTop : 0;
  const prevPageTarget = canPreservePrev && Number.isFinite(prev.pageScrollTarget) ? prev.pageScrollTarget : prevScrollTop;
  const prevExpandedPad = canPreservePrev ? !!prev.hasExpandedBottomPad : false;

  // Remember the current line's exact vertical offset in the viewport per episode
  // so switching 原文/音标, display modes, sliders, OR episodes keeps it right where it was!
  let preservedAnchorOffset = null;
  if (clearAll) {
    setDictationAnchor(ep.id, null);
  } else if (canPreservePrev) {
    preservedAnchorOffset = captureDictationAnchor(ep.id, t);
  } else {
    preservedAnchorOffset = getDictationAnchor(ep.id);
  }

  state.renderedLineKey = styleKey;
  linesContainer.className = `lines-container mode-dictation${state.appMode === "speak" ? " mode-speak" : ""
    }${state.showSyllables ? " show-syllables" : ""}`;
  linesContainer.innerHTML = "";
  state.renderedWordEls.clear();
  state.currentLineModel = null;

  const stageH = stageCanvasWrap ? stageCanvasWrap.clientHeight : window.innerHeight * 0.56;
  const fontSize = clamp(Math.round(stageH * 0.068), 24, 34);
  const spacePx = Math.max(10, Math.round(fontSize * 0.42));
  const baseSy = state.flatCompare ? 1.0 : 1.24;

  const block = document.createElement("div");
  block.className = "prosody-line-block is-current dictation-block";

  const scrollEl = document.createElement("div");
  scrollEl.className = "dictation-scroll";

  const flowEl = document.createElement("div");
  flowEl.className = "dictation-flow";
  flowEl.style.fontSize = `${fontSize}px`;
  flowEl.style.setProperty("--dict-space", `${spacePx}px`);

  const caretEl = document.createElement("span");
  caretEl.className = "dictation-caret";
  flowEl.appendChild(caretEl);
  scrollEl.appendChild(flowEl);
  block.appendChild(scrollEl);

  // Floating Reset action bar (shows "清空重听" whenever paused in Listen+Dictation mode)
  const actionsBarEl = document.createElement("div");
  actionsBarEl.className = "dictation-actions-bar hidden";
  actionsBarEl.innerHTML = `
    <button type="button" class="dict-action-btn ghost hidden" data-dict-action="reset" title="清空画布，从空白重新听写">清空重听</button>
  `;
  const resetActionBtn = actionsBarEl.querySelector('[data-dict-action="reset"]');
  actionsBarEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dict-action]");
    if (!btn) return;
    if (btn.dataset.dictAction === "reset") {
      resetDictationBlankAndStart(true);
    }
  });
  block.appendChild(actionsBarEl);

  linesContainer.appendChild(block);

  const model = {
    isDictationMode: true,
    epId: ep.id,
    styleKey,
    fontSize,
    spacePx,
    baseSy,
    isSpeakMode: state.appMode === "speak",
    scrollEl,
    flowEl,
    caretEl,
    actionsBarEl,
    resetActionBtn,
    words: [],
    mountedCount: 0,
    firstUnrevealedIdx: 0,
    lastHighlightedId: -1,
    lastPastIdx: -2,
    pageScrollTarget: prevPageTarget,
    smoothScrollTop: prevScrollTop,
    hasExpandedBottomPad: false,
    lastScrollPerfMs: 0,
    userScrollLockUntil: 0,
    pendingPreserveOffset: preservedAnchorOffset,
    checkVisibilityOnPlay: false,
    pendingResumeScrollCheck: false,
  };

  // Pause auto-scroll briefly whenever user manually wheels/drags the scrollbar
  const onManualScroll = () => {
    model.userScrollLockUntil = performance.now() + 2400;
    model.smoothScrollTop = scrollEl.scrollTop;
    model.pageScrollTarget = scrollEl.scrollTop;
    model.checkVisibilityOnPlay = true;
  };
  scrollEl.addEventListener("wheel", (e) => {
    onManualScroll();
    if (state.displayMode !== "dictation") return;
    if (Math.abs(e.deltaY) < 0.01 && Math.abs(e.deltaX) < 0.01) return;
    if (state.isReplayingPractice) {
      if (!replayAudioEl.paused) {
        replayAudioEl.pause();
        updatePlayIcons();
      }
    } else if (!isMediaPaused()) {
      mediaPause();
    }
  }, { passive: true });
  scrollEl.addEventListener("touchstart", onManualScroll, { passive: true });
  scrollEl.addEventListener("mousedown", (e) => {
    // Detect clicking directly on scrollbar track
    if (e.offsetX > scrollEl.clientWidth - 14) onManualScroll();
  });

  state.currentLineModel = model;

  // Preserve already-dictated words if user simply tweaked a slider or resized window!
  if (model.isSpeakMode) {
    ensureDictationWordsMounted(model, ep.words.length, true);
    if (prevExpandedPad && scrollEl.clientHeight > 20) {
      const neededPad = Math.max(120, Math.round(scrollEl.clientHeight - fontSize - 24));
      scrollEl.style.paddingBottom = `${neededPad}px`;
      model.hasExpandedBottomPad = true;
    }
    if (prevScrollTop > 0) {
      scrollEl.scrollTop = prevScrollTop;
    }
  } else if (!clearAll) {
    if (state.dictationReplayMode || state.dictationFinished) {
      ensureDictationWordsMounted(model, ep.words.length, true);
    } else if (prevMountedCount > 0) {
      ensureDictationWordsMounted(model, prevMountedCount, true);
    }
    if (prevExpandedPad && scrollEl.clientHeight > 20) {
      const neededPad = Math.max(120, Math.round(scrollEl.clientHeight - fontSize - 24));
      scrollEl.style.paddingBottom = `${neededPad}px`;
      model.hasExpandedBottomPad = true;
    }
    if (prevScrollTop > 0) {
      scrollEl.scrollTop = prevScrollTop;
    }
  }

  lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
  updateTranscriptActiveLine(state.activeLineIdx);
  syncWordHighlight(t, true, true);
}

function updateDictationFrame(model, t, force = false, snapScroll = false) {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return;

  let targetWordIdx = -1;

  // 1. Mount newly reached words (starts completely blank at t = 0 in Listen mode;
  //    shows all words fully deformed right away in Speak mode / replay / finished!)
  if (model.isSpeakMode || state.dictationReplayMode || state.dictationFinished) {
    ensureDictationWordsMounted(model, ep.words.length, true);
    targetWordIdx = findGlobalWordIndexAtTime(t);
  } else {
    let targetCount = model.mountedCount;
    // Only mount words whose spoken start time has arrived
    if (t > 0.01 || !isMediaPaused()) {
      const curIdx = findGlobalWordIndexAtTime(t);
      const wAtIdx = ep.words[curIdx];
      if (wAtIdx && t >= wAtIdx.start - 0.02) {
        targetCount = Math.max(targetCount, curIdx + 1);
        targetWordIdx = curIdx;
      }
    }
    if (targetCount > model.mountedCount) {
      // When seeking/scrubbing forward, backfill skipped words already revealed & deformed
      ensureDictationWordsMounted(model, targetCount, snapScroll);
    }
  }

  // 2. Smooth syllable / character reveal ONLY on words still in flight (O(1) per frame!)
  let startIdx = Math.max(0, model.firstUnrevealedIdx || 0);
  while (startIdx < model.words.length && model.words[startIdx].fullyRevealed) {
    startIdx++;
  }
  model.firstUnrevealedIdx = startIdx;

  for (let i = startIdx; i < model.words.length; i++) {
    const wm = model.words[i];
    if (wm.fullyRevealed) continue;

    if (
      state.dictationReplayMode ||
      state.dictationFinished ||
      model.isSpeakMode ||
      (snapScroll && targetWordIdx >= 0 && i <= targetWordIdx) ||
      t >= wm.word.end + 0.14
    ) {
      snapDictationWordRevealed(wm, model);
      if (i === model.firstUnrevealedIdx) model.firstUnrevealedIdx = i + 1;
      continue;
    }

    let allDone = true;
    let anyChanged = force;
    for (let ci = 0; ci < wm.chars.length; ci++) {
      const c = wm.chars[ci];
      let p = 0;
      if (t >= c.t0 - 0.01) {
        const u = clamp((t - (c.t0 - 0.01)) / c.revealDur, 0, 1);
        p = u >= 1 ? 1 : 1 - Math.pow(1 - u, 3);
      }
      if (p < 0.999) allDone = false;

      if (force || Math.abs(p - c.lastP) > 0.002) {
        const curSy = 0.35 + (c.targetSy - 0.35) * p;
        c.glyphEl.style.opacity = p.toFixed(3);
        c.glyphEl.style.transform = glyphScaleTransform(c.targetSx, curSy);
        c.lastP = p;
        anyChanged = true;
      }
    }

    if (anyChanged && wm.wordSvg) {
      drawDictationWordArc(wm, model, t, allDone);
    }
    if (allDone) {
      wm.fullyRevealed = true;
      if (i === model.firstUnrevealedIdx) model.firstUnrevealedIdx = i + 1;
    }
  }

  // Also update live Speaking Practice learner cyan overlay if in Speak mode
  if (model.isSpeakMode) {
    const activeOverlays = getActivePracticeOverlays();
    const centerIdx = targetWordIdx >= 0 ? targetWordIdx : findGlobalWordIndexAtTime(t);
    const ovStart = force ? 0 : Math.max(0, centerIdx - 35);
    const ovEnd = force ? model.words.length : Math.min(model.words.length, centerIdx + 12);
    for (let i = ovStart; i < ovEnd; i++) {
      const wm = model.words[i];
      for (let ci = 0; ci < wm.chars.length; ci++) {
        const c = wm.chars[ci];
        if (!c.userGlyphEl) continue;
        const ov = activeOverlays.get(`${wm.id}:${ci}`);
        if (ov) {
          if (ov.hasSpeech) {
            c.userGlyphEl.classList.add("is-visible");
            c.userGlyphEl.classList.remove("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
          } else {
            c.userGlyphEl.classList.remove("is-visible");
            c.userGlyphEl.classList.add("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(1, model.baseSy * 0.72);
          }
        } else {
          c.userGlyphEl.classList.remove("is-visible", "is-unvoiced");
        }
      }
    }
  }

  // Caret & floating action bar visibility
  if (model.caretEl) {
    model.caretEl.style.display = (model.isSpeakMode || state.dictationReplayMode || state.dictationFinished) ? "none" : "";
  }
  syncDictationActionsBar(model);

  // 3. Calm page-turn auto-scroll (flips a full page only when current screen fills up!)
  const scrollEl = model.scrollEl;
  if (!scrollEl) return;
  const nowPerf = performance.now();
  const dtSec = model.lastScrollPerfMs > 0
    ? clamp((nowPerf - model.lastScrollPerfMs) / 1000, 0.004, 0.08)
    : 1 / 60;
  model.lastScrollPerfMs = nowPerf;

  if (snapScroll) {
    // Seeking / dragging timeline always overrides manual scroll lock to jump to target
    model.userScrollLockUntil = 0;
  } else if (nowPerf < model.userScrollLockUntil) {
    return;
  }

  // Anchor strictly to the word at/just before time t — NEVER jump to the last word during pauses!
  const activeId = findActiveWordIdGlobal(t);
  let anchorEl = null;
  let anchorIdx = -1;
  if (activeId !== -1 && state.renderedWordEls.has(activeId)) {
    anchorEl = state.renderedWordEls.get(activeId).el;
    anchorIdx = activeId;
  } else if (model.words.length > 0) {
    const idxAtT = clamp(findGlobalWordIndexAtTime(t), 0, model.words.length - 1);
    anchorEl = model.words[idxAtT].el;
    anchorIdx = idxAtT;
  }
  if (!anchorEl) {
    if (snapScroll) {
      model.pageScrollTarget = 0;
      model.smoothScrollTop = 0;
      scrollEl.scrollTop = 0;
    }
    return;
  }

  const viewH = scrollEl.clientHeight;
  if (viewH <= 20) return;

  // .dictation-flow has position: relative, so include flowEl.offsetTop (scrollEl top padding)
  const flowTop = model.flowEl ? model.flowEl.offsetTop : 0;
  const lineTop = flowTop + anchorEl.offsetTop;
  const lineH = Math.max(16, anchorEl.offsetHeight || model.fontSize);
  const lineBottom = lineTop + lineH;

  // topClearance = 40px keeps tall deformed letters & pitch curves unclipped above the
  // top line while scrolling previous lines completely out of view (row-gap is 44px)
  const topClearance = clamp(Math.min(40, Math.floor((viewH - lineH) * 0.45)), 8, 40);
  const bottomMargin = clamp(Math.min(34, Math.floor((viewH - lineH - topClearance) * 0.35)), 6, 34);

  // Expand bottom padding once content exceeds one screen so the last line can glide
  // all the way up to the top of the box, leaving a fresh blank page below it
  if (!model.hasExpandedBottomPad && (lineBottom > viewH - bottomMargin || scrollEl.scrollHeight > viewH + 4)) {
    const neededPad = Math.max(120, Math.round(viewH - lineH - topClearance + 16));
    scrollEl.style.paddingBottom = `${neededPad}px`;
    model.hasExpandedBottomPad = true;
  }

  const maxScroll = Math.max(0, scrollEl.scrollHeight - viewH);
  if (maxScroll <= 1) {
    model.pendingResumeScrollCheck = false;
    model.pageScrollTarget = 0;
    model.smoothScrollTop = 0;
    return;
  }

  if (model.pendingResumeScrollCheck) {
    model.pendingResumeScrollCheck = false;
    model.pendingPreserveOffset = null;
    const curScrollTop = scrollEl.scrollTop;
    const isVisible =
      lineTop - curScrollTop >= Math.min(14, topClearance - 4) &&
      lineBottom - curScrollTop <= viewH - bottomMargin;
    let targetTop = curScrollTop;
    if (!isVisible) {
      const rowGap = model.flowEl ? (parseFloat(getComputedStyle(model.flowEl).rowGap) || 44) : 44;
      const secondLineOffset = clamp(
        topClearance + lineH + rowGap,
        topClearance,
        Math.max(topClearance, viewH - lineH - bottomMargin)
      );
      targetTop = clamp(lineTop - secondLineOffset, 0, maxScroll);
    }
    model.pageScrollTarget = targetTop;
    model.smoothScrollTop = targetTop;
    if (Math.abs(scrollEl.scrollTop - targetTop) > 0.5) {
      scrollEl.scrollTop = targetTop;
    }
    return;
  }

  if (snapScroll) {
    model.checkVisibilityOnPlay = false;
    let targetTop;
    if (Number.isFinite(model.pendingPreserveOffset)) {
      const keepOffset = clamp(model.pendingPreserveOffset, topClearance, Math.max(topClearance, viewH - lineH - bottomMargin));
      targetTop = clamp(lineTop - keepOffset, 0, maxScroll);
      model.pendingPreserveOffset = null;
    } else if (lineBottom <= viewH - bottomMargin) {
      targetTop = 0;
    } else if (!state.dictationReplayMode && anchorIdx >= model.words.length - 4) {
      // Scrubbed forward to the frontier: place destination line at top with blank space below
      targetTop = clamp(lineTop - topClearance, 0, maxScroll);
    } else {
      // Scrubbed into earlier words or replay mode: place comfortably in upper viewport
      targetTop = clamp(lineTop - Math.max(topClearance, Math.round(viewH * 0.26)), 0, maxScroll);
    }
    model.pageScrollTarget = targetTop;
    model.smoothScrollTop = targetTop;
    scrollEl.scrollTop = targetTop;
    return;
  }

  model.pendingPreserveOffset = null;

  model.pageScrollTarget = clamp(model.pageScrollTarget, 0, maxScroll);

  // Page-turn trigger: stay completely steady until the screen fills up, then smoothly
  // lift content upward so ONLY the latest line stays visible at the top!
  if (lineBottom - model.pageScrollTarget > viewH - bottomMargin) {
    model.pageScrollTarget = clamp(lineTop - topClearance, 0, maxScroll);
  } else if (lineTop - model.pageScrollTarget < Math.min(14, topClearance - 4)) {
    model.pageScrollTarget = clamp(lineTop - topClearance, 0, maxScroll);
  }

  const desiredTop = model.pageScrollTarget;
  // Direct instant page jump (no scroll animation)
  if (Math.abs(desiredTop - model.smoothScrollTop) > 0.5 || Math.abs(scrollEl.scrollTop - desiredTop) > 0.5) {
    model.smoothScrollTop = desiredTop;
    scrollEl.scrollTop = desiredTop;
  }
}

// ------------------------------------------------------------------------
// Continuous Horizontal Scroll Mode (Virtualized Sliding Tape)
// ------------------------------------------------------------------------
function renderScrollStage(t, force = false) {
  const ep = state.episode;
  if (!ep || !ep.words || !ep.words.length) return;

  const totalWords = ep.words.length;
  const centerIdx = findGlobalWordIndexAtTime(t);
  const curModel = state.currentLineModel;

  // Reuse existing virtualized window if centerIdx is comfortably inside it
  const isContinuousShift =
    !force &&
    curModel &&
    curModel.isScrollMode &&
    curModel.epId === ep.id &&
    curModel.appMode === state.appMode &&
    curModel.isReplaying === state.isReplayingPractice;

  if (
    isContinuousShift &&
    (centerIdx >= curModel.winStart + 10 || curModel.winStart === 0) &&
    (centerIdx <= curModel.winEnd - 12 || curModel.winEnd === totalWords - 1)
  ) {
    lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
    updateTranscriptActiveLine(state.activeLineIdx);
    return;
  }

  // Preserve exact camera lag offset across seamless virtualized window shifts (0.00px jump!)
  const preservedLag =
    isContinuousShift &&
      curModel.displayScrollX !== null &&
      curModel.lastTargetX !== null
      ? curModel.displayScrollX - curModel.lastTargetX
      : null;
  const preservedPerfMs = isContinuousShift ? curModel.lastScrollPerfMs : 0;

  const winStart = Math.max(0, centerIdx - 22);
  const winEnd = Math.min(totalWords - 1, centerIdx + 34);

  state.renderedLineKey = [
    "scroll",
    ep.id,
    winStart,
    winEnd,
    state.appMode,
    state.isReplayingPractice ? "rep" : "live",
    state.widthGain.toFixed(2),
    state.heightGain.toFixed(2),
    state.showRibbon ? 1 : 0,
    state.showSyllables ? 1 : 0,
    state.flatCompare ? 1 : 0,
  ].join("|");

  linesContainer.className = `lines-container mode-scroll${state.appMode === "speak" ? " mode-speak" : ""
    }${state.showSyllables ? " show-syllables" : ""}`;
  linesContainer.innerHTML = "";
  state.renderedWordEls.clear();
  state.currentLineModel = null;

  const isSpeakMode = state.appMode === "speak";
  const activeOverlays = isSpeakMode ? getActivePracticeOverlays() : null;
  const showHeader = !isEpisodeYouTube();

  // Pick a crisp, steady font size fitted to live stage height so sliding windows NEVER resize
  const stageH = stageCanvasWrap ? stageCanvasWrap.clientHeight : window.innerHeight * 0.52;
  const fontSize = clamp(Math.round((Math.max(180, stageH) - (showHeader ? 108 : 68)) / 3.45), 36, 66);
  const spacePx = Math.max(12, Math.round(fontSize * 0.42));
  const baseSy = state.flatCompare ? 1.0 : 1.45;
  const padTop = Math.max(showHeader ? 72 : 58, Math.ceil(fontSize * 0.84 * 2.1 + 22));
  const padBottom = showHeader ? 22 : 16;
  const baselineY = padTop + fontSize * 0.82;
  const totalH = padTop + fontSize + padBottom;

  const block = document.createElement("div");
  block.className = "prosody-line-block is-current";

  // Header: shown for NPR/local audio; omitted for YouTube to give subtitles maximum room
  let headerSpeakerPill = null;
  let headerTimeTag = null;
  if (showHeader) {
    const header = document.createElement("div");
    header.className = "line-header";
    headerSpeakerPill = document.createElement("span");
    headerSpeakerPill.className = "speaker-pill";
    headerTimeTag = document.createElement("span");
    headerTimeTag.className = "line-time-tag";
    header.appendChild(headerSpeakerPill);
    header.appendChild(headerTimeTag);
    block.appendChild(header);
  }

  const viewport = document.createElement("div");
  viewport.className = "scroll-viewport";

  const playhead = document.createElement("div");
  playhead.className = "scroll-playhead";
  viewport.appendChild(playhead);

  const track = document.createElement("div");
  track.className = "scroll-track";

  const rowWrap = document.createElement("div");
  rowWrap.className = "prosody-row-wrap";
  rowWrap.style.paddingTop = `${padTop}px`;
  rowWrap.style.paddingBottom = `${padBottom}px`;

  const baselineRule = document.createElement("div");
  baselineRule.className = "baseline-rule";
  baselineRule.style.bottom = `${Math.round(padBottom + fontSize * 0.18)}px`;
  rowWrap.appendChild(baselineRule);

  const wordsRow = document.createElement("div");
  wordsRow.className = "prosody-words";
  wordsRow.style.fontSize = `${fontSize}px`;

  const liveWords = [];
  let prevSpeaker = winStart > 0 ? ep.words[winStart - 1].speaker : "";

  for (let wid = winStart; wid <= winEnd; wid++) {
    const w = ep.words[wid];
    if (!w) continue;

    let leadTagEl = null;
    if (wid > winStart && w.speaker && w.speaker !== prevSpeaker) {
      // Use a slim 3px colored divider bar instead of a wide text pill so tight 0.00s
      // speaker transitions never create a horizontal velocity jump!
      const sep = document.createElement("span");
      sep.className = "scroll-speaker-sep";
      const spColor = getSpeakerColor(w.canon_speaker || w.speaker);
      sep.style.setProperty("--sp-color", spColor);
      sep.title = w.speaker;
      wordsRow.appendChild(sep);
      leadTagEl = sep;

      const spAfterTag = document.createElement("span");
      spAfterTag.className = "p-space";
      spAfterTag.style.width = `${Math.round(spacePx * 0.5)}px`;
      wordsRow.appendChild(spAfterTag);
    }
    prevSpeaker = w.speaker;

    const wordEl = document.createElement("span");
    wordEl.className = `p-word${state.markedWords.has(w.id) ? " is-marked" : ""}`;
    wordEl.dataset.wordId = w.id;
    attachWordClickAudition(wordEl, w);
    wordEl.addEventListener("contextmenu", (e) => {
      const sel = window.getSelection ? window.getSelection() : null;
      if (sel && sel.toString().trim().length > 0) return;
      e.preventDefault();
      e.stopPropagation();
      toggleWordMark(w);
    });
    attachWordHoverTooltip(wordEl, w);

    const charEls = [];
    const liveChars = [];
    let wordNatW = 0;
    let initWordW = 0;
    let initMaxSy = baseSy;

    const displayChars = getDisplayChars(w);
    displayChars.forEach((ch, ci) => {
      const isSylBoundary = ci > 0 && ch.syl !== displayChars[ci - 1].syl;
      const isAlnum = isDisplayGlyphAlnum(ch.c);
      const { sx: targetSx, sy: targetSy } = computeCharScales(ch, baseSy, true);
      const natW = measureCharWidth(ch.c, fontSize);
      const initSx = isSpeakMode ? targetSx : 1.0;
      const initSy = isSpeakMode ? targetSy : baseSy;
      const scaledAdv = natW * initSx;
      wordNatW += natW;
      initWordW += scaledAdv;
      if (initSy > initMaxSy) initMaxSy = initSy;

      const box = document.createElement("span");
      box.className = "ch-box";
      box.setAttribute("aria-hidden", "true");
      if (isSylBoundary) box.classList.add("syl-boundary");
      box.style.width = `${scaledAdv.toFixed(2)}px`;

      const glyph = document.createElement("span");
      glyph.className = `ch-glyph ${ch.syl % 2 === 1 ? "syl-odd" : "syl-even"}`;
      glyph.textContent = ch.c;
      glyph.style.transform = glyphScaleTransform(initSx, initSy);
      box.appendChild(glyph);

      let userGlyph = null;
      if (isSpeakMode) {
        userGlyph = document.createElement("span");
        userGlyph.className = "ch-user-glyph";
        userGlyph.textContent = ch.c;
        const ov = activeOverlays && activeOverlays.get(`${w.id}:${ci}`);
        if (ov) {
          if (ov.hasSpeech) {
            userGlyph.classList.add("is-visible");
            userGlyph.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
          } else {
            userGlyph.classList.add("is-unvoiced");
            userGlyph.style.transform = glyphScaleTransform(1, baseSy * 0.72);
          }
        }
        box.appendChild(userGlyph);
      }

      wordEl.appendChild(box);
      charEls.push({ el: glyph, t0: ch.t0, t1: ch.t1 });

      const rawDur = Math.max(0.02, ch.t1 - ch.t0);
      liveChars.push({
        boxEl: box,
        glyphEl: glyph,
        userGlyphEl: userGlyph,
        chObj: ch,
        charIdx: ci,
        isAlnum,
        isSylBoundary,
        natW,
        targetSx,
        targetSy,
        t0: ch.t0,
        t1: ch.t1,
        morphDur: Math.max(0.15, rawDur * 1.15),
        lastP: -1,
      });
    });

    const initOvSx = wordNatW > 0 ? clamp(initWordW / wordNatW, 0.5, 4.5) : 1.0;
    const initOvSy = clamp(initMaxSy, 1.0, 2.6);
    const textOverlayEl = document.createElement("span");
    textOverlayEl.className = "p-word-text";
    textOverlayEl.textContent = getDisplayWordText(w);
    textOverlayEl.style.transform = `scale(${initOvSx.toFixed(3)}, ${initOvSy.toFixed(3)})`;
    wordEl.appendChild(textOverlayEl);

    wordsRow.appendChild(wordEl);
    state.renderedWordEls.set(w.id, { el: wordEl, charEls, word: w });
    liveWords.push({
      id: w.id,
      el: wordEl,
      word: w,
      chars: liveChars,
      textOverlayEl,
      wordNatW,
      lastOvSx: initOvSx,
      lastOvSy: initOvSy,
      leadTagEl,
      leadGapPx: leadTagEl ? Math.round(spacePx * 0.5) : 0,
    });

    if (wid < winEnd) {
      const sp = document.createElement("span");
      sp.className = "p-space";
      sp.textContent = " ";
      sp.style.width = `${spacePx}px`;
      wordsRow.appendChild(sp);
    }
  }

  let ribbon = null;
  let userRibbon = null;
  let svgEl = null;

  if (state.showRibbon && !state.flatCompare) {
    const svgNS = "http://www.w3.org/2000/svg";
    svgEl = document.createElementNS(svgNS, "svg");
    svgEl.setAttribute("class", "pitch-svg");
    svgEl.setAttribute("preserveAspectRatio", "none");
    svgEl.style.height = `${totalH.toFixed(1)}px`;

    const defs = document.createElementNS(svgNS, "defs");
    const grad = document.createElementNS(svgNS, "linearGradient");
    const gradId = `pgrad-scroll-${winStart}`;
    grad.setAttribute("id", gradId);
    grad.setAttribute("x1", "0%");
    grad.setAttribute("y1", "100%");
    grad.setAttribute("x2", "0%");
    grad.setAttribute("y2", "0%");
    grad.innerHTML = `
      <stop offset="0%" stop-color="#5ce1e6" stop-opacity="0.38"/>
      <stop offset="55%" stop-color="#ffbe4d" stop-opacity="0.68"/>
      <stop offset="100%" stop-color="#ffe08a" stop-opacity="0.92"/>
    `;
    defs.appendChild(grad);
    svgEl.appendChild(defs);

    const bgPath = document.createElementNS(svgNS, "path");
    bgPath.setAttribute("fill", "none");
    bgPath.setAttribute("stroke", "rgba(255, 200, 100, 0.16)");
    bgPath.setAttribute("stroke-width", "1.4");
    bgPath.setAttribute("stroke-dasharray", "3 4");
    svgEl.appendChild(bgPath);

    const wordSvgEls = liveWords.map(() => {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", `url(#${gradId})`);
      path.setAttribute("stroke-width", "2.3");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("opacity", isSpeakMode ? "0.52" : "0.8");
      svgEl.appendChild(path);

      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("r", "2.6");
      dot.setAttribute("fill", `url(#${gradId})`);
      dot.setAttribute("opacity", "0");
      svgEl.appendChild(dot);
      return { path, dot };
    });
    ribbon = { bgPath, wordSvgEls };

    if (isSpeakMode) {
      const userBgPath = document.createElementNS(svgNS, "path");
      userBgPath.setAttribute("fill", "none");
      userBgPath.setAttribute("stroke", "rgba(69, 232, 255, 0.25)");
      userBgPath.setAttribute("stroke-width", "1.4");
      userBgPath.setAttribute("stroke-dasharray", "3 3");
      svgEl.appendChild(userBgPath);

      const userWordSvgEls = liveWords.map(() => {
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#45e8ff");
        path.setAttribute("stroke-width", "2.6");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("opacity", "0.88");
        svgEl.appendChild(path);

        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("r", "2.8");
        dot.setAttribute("fill", "#45e8ff");
        dot.setAttribute("opacity", "0");
        svgEl.appendChild(dot);
        return { path, dot };
      });
      userRibbon = { bgPath: userBgPath, wordSvgEls: userWordSvgEls };
    }

    rowWrap.appendChild(svgEl);
  }

  rowWrap.appendChild(wordsRow);
  track.appendChild(rowWrap);
  viewport.appendChild(track);
  block.appendChild(viewport);
  linesContainer.appendChild(block);

  // Measure inline speaker dividers once after DOM insertion
  liveWords.forEach((wm) => {
    wm.leadTagWidth = wm.leadTagEl ? 3 : 0;
  });

  state.currentLineModel = {
    isScrollMode: true,
    epId: ep.id,
    appMode: state.appMode,
    isReplaying: state.isReplayingPractice,
    winStart,
    winEnd,
    fontSize,
    spacePx,
    baselineY,
    totalH,
    baseSy,
    isSingleHero: true,
    isSpeakMode,
    words: liveWords,
    ribbon,
    userRibbon,
    svgEl,
    viewportEl: viewport,
    trackEl: track,
    headerSpeakerPill,
    headerTimeTag,
    lastHeaderSpeaker: "",
    displayScrollX: null,
    lastTargetX: null,
    preservedLag,
    lastScrollPerfMs: preservedPerfMs,
  };

  lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${ep.lines.length}`;
  updateTranscriptActiveLine(state.activeLineIdx);
  // On a continuous window shift, pass forceDom=true & snapCamera=false so preservedLag prevents any jump!
  syncWordHighlight(t, true, !isContinuousShift);
}

function buildLineBlock(line, role, maxStageWidth) {
  // role: "current" | "prev" | "upcoming"
  const ep = state.episode;
  const words = [];
  for (let id = line.word_start; id <= line.word_end; id++) {
    if (ep.words[id]) words.push(ep.words[id]);
  }

  const isPrev = role === "prev";
  const isSingleHero = state.displayMode === "1";
  // In 2-line mode, give BOTH top and bottom slots a harmonious equal base size so when the
  // bottom line glides smoothly up into the top slot via FLIP, there is zero font-size jump!
  const baseFontSize = isSingleHero ? 84 : 42;
  const baseSy = state.flatCompare
    ? 1.0
    : isSingleHero
      ? 1.45
      : 1.20;

  // Precompute target scale ratios and peak intermediate width during progressive morphing.
  let maxSyInLine = baseSy;
  const wordLayoutData = words.map((w) => {
    const charData = getDisplayChars(w).map((c) => {
      const { sx, sy } = computeCharScales(c, baseSy, isSingleHero);
      if (sy > maxSyInLine) maxSyInLine = sy;
      const natW = measureCharWidth(c.c, baseFontSize);
      return { c, sx, sy, natW };
    });
    return { w, charData };
  });

  const baseSpacePx = Math.round(baseFontSize * 0.38);
  let peakBasePx = 0;
  wordLayoutData.forEach((wl, wi) => {
    wl.charData.forEach((cd, ci) => {
      const extraSyl = state.showSyllables && ci > 0 && cd.c.syl !== wl.charData[ci - 1].c.syl ? 2 : 0;
      const peakMult = Math.max(1.0, cd.sx);
      peakBasePx += cd.natW * peakMult + extraSyl;
    });
    peakBasePx += 4;
    if (wi < wordLayoutData.length - 1) {
      peakBasePx += baseSpacePx;
    }
  });

  const safePeakBasePx = peakBasePx * 1.035;
  let fitScale = 1.0;
  if (safePeakBasePx > maxStageWidth && safePeakBasePx > 0) {
    fitScale = clamp(maxStageWidth / safePeakBasePx, 0.36, 1.0);
  }

  // Balanced vertical auto-fit so neither top nor bottom card ever clips against HUD or edges!
  const showHeader = isSingleHero && !isEpisodeYouTube();
  const stageH = stageCanvasWrap ? stageCanvasWrap.clientHeight : window.innerHeight * 0.5;
  if (stageH > 88) {
    const availCardH = isSingleHero
      ? Math.max(76, stageH - (showHeader ? 76 : 40))
      : Math.max(56, (stageH - 12) * 0.48 - 18);
    const estRise = Math.max(0.4, maxSyInLine - 0.92);
    const estVerticalH = baseFontSize * fitScale * (1.0 + 0.84 * estRise) + (isSingleHero ? (showHeader ? 44 : 28) : 24);
    if (estVerticalH > availCardH && estVerticalH > 0) {
      fitScale *= clamp(availCardH / estVerticalH, 0.34, 1.0);
    }
  }

  const fontSize = Math.round(baseFontSize * fitScale * 10) / 10;
  const spacePx = Math.max(8, Math.round(fontSize * 0.38));

  let peakFittedPx = 0;
  wordLayoutData.forEach((wl, wi) => {
    wl.charData.forEach((cd, ci) => {
      const natW = measureCharWidth(cd.c.c, fontSize);
      cd.fittedNatW = natW;
      const extraSyl = state.showSyllables && ci > 0 && cd.c.syl !== wl.charData[ci - 1].c.syl ? 2 : 0;
      const peakMult = Math.max(1.0, cd.sx);
      peakFittedPx += natW * peakMult + extraSyl;
    });
    peakFittedPx += 4;
    if (wi < wordLayoutData.length - 1) {
      peakFittedPx += spacePx;
    }
  });

  const rowBoxWidth = Math.min(maxStageWidth, peakFittedPx);

  const extraRise = Math.max(0.4, maxSyInLine - 0.92);
  const padTop = Math.max(
    isSingleHero ? Math.min(48, Math.round(fontSize * 0.65)) : Math.min(24, Math.round(fontSize * 0.52)),
    Math.ceil(fontSize * 0.84 * extraRise + (isSingleHero ? 22 : 14))
  );
  const padBottom = isSingleHero
    ? Math.min(18, Math.max(10, Math.round(fontSize * 0.28)))
    : Math.min(10, Math.max(6, Math.round(fontSize * 0.22)));
  const baselineY = padTop + fontSize * 0.82;
  const totalH = padTop + fontSize + padBottom;

  const block = document.createElement("div");
  block.className = `prosody-line-block is-${role}`;
  block.addEventListener("click", (e) => {
    if (e.target.closest(".p-word")) return;
    if (!block.classList.contains("is-current")) {
      if (state.isReplayingPractice) stopPracticeReplay();
      seekToTime(line.start, state.appMode === "listen");
    }
  });

  // Show speaker/time header in 1-line NPR/local mode only; omit for YouTube and 2-line mode
  if (showHeader) {
    const header = document.createElement("div");
    header.className = "line-header";
    if (line.speaker) {
      const spColor = getSpeakerColor(line.canon_speaker || line.speaker);
      const pill = document.createElement("span");
      pill.className = "speaker-pill";
      pill.style.setProperty("--sp-color", spColor);
      pill.innerHTML = `<span class="speaker-dot"></span>${escapeHtml(line.speaker)}`;
      header.appendChild(pill);
    }
    const timeTag = document.createElement("span");
    timeTag.className = "line-time-tag";
    timeTag.textContent = `${formatTime(line.start)} – ${formatTime(line.end)}`;
    header.appendChild(timeTag);
    block.appendChild(header);
  }

  const rowWrap = document.createElement("div");
  rowWrap.className = "prosody-row-wrap";
  rowWrap.style.width = `${rowBoxWidth.toFixed(1)}px`;
  rowWrap.style.paddingTop = `${padTop}px`;
  rowWrap.style.paddingBottom = `${padBottom}px`;

  const baselineRule = document.createElement("div");
  baselineRule.className = "baseline-rule";
  baselineRule.style.bottom = `${Math.round(padBottom + fontSize * 0.18)}px`;
  rowWrap.appendChild(baselineRule);

  const wordsRow = document.createElement("div");
  wordsRow.className = "prosody-words";
  wordsRow.style.fontSize = `${fontSize}px`;

  const isSpeakMode = state.appMode === "speak";
  const revealAll = isPrev || isSpeakMode;
  const activeOverlays = isSpeakMode ? getActivePracticeOverlays() : null;
  const liveWords = [];
  const wordElsMap = new Map();

  wordLayoutData.forEach((wl, wi) => {
    const w = wl.w;
    const wordEl = document.createElement("span");
    wordEl.className = `${isPrev ? "p-word is-past" : "p-word"}${state.markedWords.has(w.id) ? " is-marked" : ""}`;
    wordEl.dataset.wordId = w.id;

    attachWordClickAudition(wordEl, w);
    wordEl.addEventListener("contextmenu", (e) => {
      const sel = window.getSelection ? window.getSelection() : null;
      if (sel && sel.toString().trim().length > 0) return;
      e.preventDefault();
      e.stopPropagation();
      toggleWordMark(w);
    });
    attachWordHoverTooltip(wordEl, w);

    const charEls = [];
    const liveChars = [];
    let wordNatW = 0;
    let initWordW = 0;
    let initMaxSy = baseSy;

    wl.charData.forEach((cd, ci) => {
      const ch = cd.c;
      const isSylBoundary = ci > 0 && ch.syl !== wl.charData[ci - 1].c.syl;
      const isAlnum = isDisplayGlyphAlnum(ch.c);
      const natW = cd.fittedNatW;
      const initSx = revealAll ? cd.sx : 1.0;
      const initSy = revealAll ? cd.sy : baseSy;
      const scaledAdv = natW * initSx;
      wordNatW += natW;
      initWordW += scaledAdv;
      if (initSy > initMaxSy) initMaxSy = initSy;

      const box = document.createElement("span");
      box.className = "ch-box";
      box.setAttribute("aria-hidden", "true");
      if (isSylBoundary) box.classList.add("syl-boundary");
      box.style.width = `${scaledAdv.toFixed(2)}px`;

      const glyph = document.createElement("span");
      glyph.className = `ch-glyph ${ch.syl % 2 === 1 ? "syl-odd" : "syl-even"}`;
      glyph.textContent = ch.c;
      glyph.style.transform = glyphScaleTransform(initSx, initSy);
      box.appendChild(glyph);

      let userGlyph = null;
      if (isSpeakMode) {
        userGlyph = document.createElement("span");
        userGlyph.className = "ch-user-glyph";
        userGlyph.textContent = ch.c;
        const ov = activeOverlays && activeOverlays.get(`${w.id}:${ci}`);
        if (ov) {
          if (ov.hasSpeech) {
            userGlyph.classList.add("is-visible");
            userGlyph.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
          } else {
            userGlyph.classList.add("is-unvoiced");
            userGlyph.style.transform = glyphScaleTransform(1, baseSy * 0.72);
          }
        }
        box.appendChild(userGlyph);
      }

      wordEl.appendChild(box);
      charEls.push({ el: glyph, t0: ch.t0, t1: ch.t1 });

      const rawDur = Math.max(0.02, ch.t1 - ch.t0);
      liveChars.push({
        boxEl: box,
        glyphEl: glyph,
        userGlyphEl: userGlyph,
        chObj: ch,
        charIdx: ci,
        isAlnum,
        isSylBoundary,
        natW,
        targetSx: cd.sx,
        targetSy: cd.sy,
        t0: ch.t0,
        t1: ch.t1,
        morphDur: Math.max(0.15, rawDur * 1.15),
        lastP: -1,
      });
    });

    const initOvSx = wordNatW > 0 ? clamp(initWordW / wordNatW, 0.5, 4.5) : 1.0;
    const initOvSy = clamp(initMaxSy, 1.0, 2.6);
    const textOverlayEl = document.createElement("span");
    textOverlayEl.className = "p-word-text";
    textOverlayEl.textContent = getDisplayWordText(w);
    textOverlayEl.style.transform = `scale(${initOvSx.toFixed(3)}, ${initOvSy.toFixed(3)})`;
    wordEl.appendChild(textOverlayEl);

    wordsRow.appendChild(wordEl);
    wordElsMap.set(w.id, { el: wordEl, charEls, word: w });
    liveWords.push({
      id: w.id,
      el: wordEl,
      word: w,
      chars: liveChars,
      textOverlayEl,
      wordNatW,
      lastOvSx: initOvSx,
      lastOvSy: initOvSy,
    });

    if (wi < wordLayoutData.length - 1) {
      const sp = document.createElement("span");
      sp.className = "p-space";
      sp.textContent = " ";
      sp.style.width = `${spacePx}px`;
      wordsRow.appendChild(sp);
    }
  });

  // Always build reusable dynamic SVG ribbon nodes on every slot so a bottom slot promoted
  // into the top slot seamlessly preserves its live pitch curve & cyan learner overlay!
  let ribbon = null;
  let userRibbon = null;

  if (state.showRibbon && !state.flatCompare) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "pitch-svg");
    const svgW = Math.max(10, rowBoxWidth);
    svg.setAttribute("viewBox", `0 0 ${svgW.toFixed(1)} ${totalH.toFixed(1)}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.width = `${svgW.toFixed(1)}px`;
    svg.style.height = `${totalH.toFixed(1)}px`;

    const defs = document.createElementNS(svgNS, "defs");
    const grad = document.createElementNS(svgNS, "linearGradient");
    const gradId = `pgrad-ln-${line.id}-${Math.random().toString(36).slice(2, 6)}`;
    grad.setAttribute("id", gradId);
    grad.setAttribute("x1", "0%");
    grad.setAttribute("y1", "100%");
    grad.setAttribute("x2", "0%");
    grad.setAttribute("y2", "0%");
    grad.innerHTML = `
      <stop offset="0%" stop-color="#5ce1e6" stop-opacity="0.38"/>
      <stop offset="55%" stop-color="#ffbe4d" stop-opacity="0.68"/>
      <stop offset="100%" stop-color="#ffe08a" stop-opacity="0.92"/>
    `;
    defs.appendChild(grad);
    svg.appendChild(defs);

    const bgPath = document.createElementNS(svgNS, "path");
    bgPath.setAttribute("fill", "none");
    bgPath.setAttribute("stroke", "rgba(255, 200, 100, 0.16)");
    bgPath.setAttribute("stroke-width", "1.4");
    bgPath.setAttribute("stroke-dasharray", "3 4");
    svg.appendChild(bgPath);

    const wordSvgEls = liveWords.map(() => {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", `url(#${gradId})`);
      path.setAttribute("stroke-width", "2.1");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("opacity", isSpeakMode ? "0.52" : "0.78");
      svg.appendChild(path);

      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("r", "2.5");
      dot.setAttribute("fill", `url(#${gradId})`);
      dot.setAttribute("opacity", "0");
      svg.appendChild(dot);
      return { path, dot };
    });
    ribbon = { bgPath, wordSvgEls };

    if (isSpeakMode) {
      const userBgPath = document.createElementNS(svgNS, "path");
      userBgPath.setAttribute("fill", "none");
      userBgPath.setAttribute("stroke", "rgba(69, 232, 255, 0.25)");
      userBgPath.setAttribute("stroke-width", "1.4");
      userBgPath.setAttribute("stroke-dasharray", "3 3");
      svg.appendChild(userBgPath);

      const userWordSvgEls = liveWords.map(() => {
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#45e8ff");
        path.setAttribute("stroke-width", "2.5");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("opacity", "0.86");
        svg.appendChild(path);

        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("r", "2.7");
        dot.setAttribute("fill", "#45e8ff");
        dot.setAttribute("opacity", "0");
        svg.appendChild(dot);
        return { path, dot };
      });
      userRibbon = { bgPath: userBgPath, wordSvgEls: userWordSvgEls };
    }

    rowWrap.appendChild(svg);
  }

  const model = {
    lineId: line.id,
    fontSize,
    spacePx,
    baselineY,
    baseSy,
    isSingleHero,
    isSpeakMode,
    words: liveWords,
    ribbon,
    userRibbon,
  };

  rowWrap.appendChild(wordsRow);
  block.appendChild(rowWrap);
  return { lineIdx: line.id, block, model, wordEls: wordElsMap };
}

function catmullRomPath(pts) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ------------------------------------------------------------------------
// 60fps Progressive Morphing (Listen) & Live Learner Overlay (Speak)
// ------------------------------------------------------------------------
function updateSingleLineModel(model, t, force = false) {
  if (!model) return;
  if (model.isSpeakMode) {
    updateSpeakModeVisuals(model, force);
    return;
  }

  let anyChanged = force;
  let cursorX = 0;
  const allPts = [];
  const wordPtsList = [];

  for (let wi = 0; wi < model.words.length; wi++) {
    const wModel = model.words[wi];
    const wPts = [];
    cursorX += 2; // left padding of .p-word
    let wordCurW = 0;
    let wordMaxSy = model.baseSy;

    for (let ci = 0; ci < wModel.chars.length; ci++) {
      const c = wModel.chars[ci];
      let p = 0;
      if (t >= c.t0) {
        const u = clamp((t - c.t0) / c.morphDur, 0, 1);
        p = u >= 1 ? 1 : 1 - Math.pow(1 - u, 3);
      }

      const curSx = 1.0 + (c.targetSx - 1.0) * p;
      const curSy = model.baseSy + (c.targetSy - model.baseSy) * p;
      const scaledAdv = c.natW * curSx;
      wordCurW += scaledAdv;
      if (curSy > wordMaxSy) wordMaxSy = curSy;

      if (force || Math.abs(p - c.lastP) > 0.0005) {
        c.boxEl.style.width = `${scaledAdv.toFixed(2)}px`;
        c.glyphEl.style.transform = glyphScaleTransform(curSx, curSy);
        c.lastP = p;
        anyChanged = true;
      }

      if (state.showSyllables && c.isSylBoundary) {
        cursorX += 2;
      }

      if (c.isAlnum && p > 0.02) {
        const cx = cursorX + scaledAdv * 0.5;
        const capHeight = model.fontSize * 0.68 * curSy;
        const cy = model.baselineY - capHeight - 7;
        wPts.push({ x: cx, y: cy });
      }
      cursorX += scaledAdv;
    }

    if (wModel.textOverlayEl && wModel.wordNatW > 0) {
      const ovSx = clamp(wordCurW / wModel.wordNatW, 0.5, 4.5);
      const ovSy = clamp(wordMaxSy, 1.0, 2.6);
      if (force || Math.abs(ovSx - wModel.lastOvSx) > 0.01 || Math.abs(ovSy - wModel.lastOvSy) > 0.01) {
        wModel.textOverlayEl.style.transform = `scale(${ovSx.toFixed(3)}, ${ovSy.toFixed(3)})`;
        wModel.lastOvSx = ovSx;
        wModel.lastOvSy = ovSy;
      }
    }

    cursorX += 2; // right padding of .p-word
    wordPtsList.push(wPts);
    for (let k = 0; k < wPts.length; k++) allPts.push(wPts[k]);

    if (wi < model.words.length - 1) {
      cursorX += model.spacePx;
    }
  }

  if (model.ribbon && anyChanged) {
    updateRibbonSvg(model.ribbon, wordPtsList, allPts, 0.75);
  }
}

function updateCurrentLineMorph(t, force = false, snapCamera = force) {
  const model = state.currentLineModel;
  if (!model) return;

  if (model.isDictationMode) {
    updateDictationFrame(model, t, force, snapCamera);
    return;
  }

  if (model.isScrollMode) {
    updateScrollFrame(model, t, force, snapCamera);
    return;
  }

  // In 2-line mode, update BOTH top and bottom slots if needed (so a line promoted early
  // into the top slot smoothly finishes morphing while bottom stands ready!)
  if (state.displayMode === "2" && state.twoLine) {
    if (state.twoLine.topSlot && state.twoLine.topSlot.model) {
      updateSingleLineModel(state.twoLine.topSlot.model, t, force);
    }
    if (state.twoLine.bottomSlot && state.twoLine.bottomSlot.model) {
      updateSingleLineModel(state.twoLine.bottomSlot.model, t, force);
    }
    return;
  }

  updateSingleLineModel(model, t, force);
}

function updateRibbonSvg(ribbon, wordPtsList, allPts, dotOpacity = 0.75) {
  const { bgPath, wordSvgEls } = ribbon;
  for (let wi = 0; wi < wordSvgEls.length; wi++) {
    const pts = wordPtsList[wi];
    const { path, dot } = wordSvgEls[wi];
    if (!pts || pts.length === 0) {
      path.setAttribute("d", "");
      dot.setAttribute("opacity", "0");
    } else if (pts.length === 1) {
      path.setAttribute("d", "");
      dot.setAttribute("cx", pts[0].x.toFixed(1));
      dot.setAttribute("cy", pts[0].y.toFixed(1));
      dot.setAttribute("opacity", String(dotOpacity));
    } else {
      dot.setAttribute("opacity", "0");
      path.setAttribute("d", catmullRomPath(pts));
    }
  }
  bgPath.setAttribute("d", allPts.length >= 2 ? catmullRomPath(allPts) : "");
}

function updateSpeakModeVisuals(model, drawNativeRibbon = false) {
  const activeOverlays = getActivePracticeOverlays();
  let cursorX = 0;
  const allNativePts = [];
  const nativeWordPts = [];
  const allUserPts = [];
  const userWordPts = [];

  for (let wi = 0; wi < model.words.length; wi++) {
    const wModel = model.words[wi];
    const nPts = [];
    const uPts = [];
    cursorX += 2;

    for (let ci = 0; ci < wModel.chars.length; ci++) {
      const c = wModel.chars[ci];
      const scaledAdv = c.natW * c.targetSx;

      if (state.showSyllables && c.isSylBoundary) {
        cursorX += 2;
      }

      const cx = cursorX + scaledAdv * 0.5;
      if (c.isAlnum && drawNativeRibbon) {
        const capHeight = model.fontSize * 0.68 * c.targetSy;
        nPts.push({ x: cx, y: model.baselineY - capHeight - 7 });
      }

      const ov = activeOverlays.get(`${wModel.id}:${ci}`);
      if (c.userGlyphEl) {
        if (ov) {
          if (ov.hasSpeech) {
            c.userGlyphEl.classList.add("is-visible");
            c.userGlyphEl.classList.remove("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
            if (c.isAlnum) {
              const uCap = model.fontSize * 0.68 * ov.userSy;
              uPts.push({ x: cx, y: model.baselineY - uCap - 7 });
            }
          } else {
            c.userGlyphEl.classList.remove("is-visible");
            c.userGlyphEl.classList.add("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(1, model.baseSy * 0.72);
          }
        } else {
          c.userGlyphEl.classList.remove("is-visible", "is-unvoiced");
        }
      }

      cursorX += scaledAdv;
    }

    cursorX += 2;
    nativeWordPts.push(nPts);
    userWordPts.push(uPts);
    for (let k = 0; k < nPts.length; k++) allNativePts.push(nPts[k]);
    for (let k = 0; k < uPts.length; k++) allUserPts.push(uPts[k]);

    if (wi < model.words.length - 1) {
      cursorX += model.spacePx;
    }
  }

  if (model.ribbon && drawNativeRibbon) {
    updateRibbonSvg(model.ribbon, nativeWordPts, allNativePts, 0.55);
  }
  if (model.userRibbon) {
    updateRibbonSvg(model.userRibbon, userWordPts, allUserPts, 0.85);
  }
}

function updateScrollFrame(model, t, force = false, snapCamera = force) {
  const isSpeakMode = model.isSpeakMode;
  const activeOverlays = isSpeakMode ? getActivePracticeOverlays() : null;

  let anyChanged = force;
  let cursorX = 0;
  const allNativePts = [];
  const nativeWordPts = [];
  const allUserPts = [];
  const userWordPts = [];

  const wordMetrics = [];
  let currentSpeaker = "";
  let currentSpeakerCanon = "";

  for (let wi = 0; wi < model.words.length; wi++) {
    const wModel = model.words[wi];
    if (wModel.leadTagWidth) {
      cursorX += wModel.leadTagWidth + wModel.leadGapPx;
    }

    const wordStartX = cursorX;
    cursorX += 2; // left padding of .p-word
    let wordCurW = 0;
    let wordMaxSy = model.baseSy;

    const nPts = [];
    const uPts = [];
    const charMetrics = [];

    for (let ci = 0; ci < wModel.chars.length; ci++) {
      const c = wModel.chars[ci];
      let curSx;
      let curSy;
      let p = 1.0;

      if (isSpeakMode) {
        curSx = c.targetSx;
        curSy = c.targetSy;
      } else {
        p = 0;
        if (t >= c.t0) {
          const u = clamp((t - c.t0) / c.morphDur, 0, 1);
          p = u >= 1 ? 1 : 1 - Math.pow(1 - u, 3);
        }
        curSx = 1.0 + (c.targetSx - 1.0) * p;
        curSy = model.baseSy + (c.targetSy - model.baseSy) * p;

        if (force || Math.abs(p - c.lastP) > 0.0005) {
          c.boxEl.style.width = `${(c.natW * curSx).toFixed(2)}px`;
          c.glyphEl.style.transform = glyphScaleTransform(curSx, curSy);
          c.lastP = p;
          anyChanged = true;
        }
      }

      const scaledAdv = c.natW * curSx;
      wordCurW += scaledAdv;
      if (curSy > wordMaxSy) wordMaxSy = curSy;
      if (state.showSyllables && c.isSylBoundary) {
        cursorX += 2;
      }

      const charStartX = cursorX;
      const cx = cursorX + scaledAdv * 0.5;
      const charEndX = cursorX + scaledAdv;
      charMetrics.push({ t0: c.t0, t1: c.t1, startX: charStartX, endX: charEndX });

      if (c.isAlnum && (isSpeakMode || p > 0.02)) {
        const capHeight = model.fontSize * 0.68 * curSy;
        nPts.push({ x: cx, y: model.baselineY - capHeight - 7 });
      }

      if (isSpeakMode && c.userGlyphEl) {
        const ov = activeOverlays.get(`${wModel.id}:${ci}`);
        if (ov) {
          if (ov.hasSpeech) {
            c.userGlyphEl.classList.add("is-visible");
            c.userGlyphEl.classList.remove("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(ov.userSx, ov.userSy);
            if (c.isAlnum) {
              const uCap = model.fontSize * 0.68 * ov.userSy;
              uPts.push({ x: cx, y: model.baselineY - uCap - 7 });
            }
          } else {
            c.userGlyphEl.classList.remove("is-visible");
            c.userGlyphEl.classList.add("is-unvoiced");
            c.userGlyphEl.style.transform = glyphScaleTransform(1, model.baseSy * 0.72);
          }
        } else {
          c.userGlyphEl.classList.remove("is-visible", "is-unvoiced");
        }
      }

      cursorX = charEndX;
    }

    if (wModel.textOverlayEl && wModel.wordNatW > 0) {
      const ovSx = clamp(wordCurW / wModel.wordNatW, 0.5, 4.5);
      const ovSy = clamp(wordMaxSy, 1.0, 2.6);
      if (force || Math.abs(ovSx - wModel.lastOvSx) > 0.01 || Math.abs(ovSy - wModel.lastOvSy) > 0.01) {
        wModel.textOverlayEl.style.transform = `scale(${ovSx.toFixed(3)}, ${ovSy.toFixed(3)})`;
        wModel.lastOvSx = ovSx;
        wModel.lastOvSy = ovSy;
      }
    }

    cursorX += 2; // right padding of .p-word
    const wordEndX = cursorX;
    const prevMidT = wordMetrics.length ? wordMetrics[wordMetrics.length - 1].midT : -1;
    const rawMidT = 0.5 * (wModel.word.start + wModel.word.end);
    wordMetrics.push({
      word: wModel.word,
      startX: wordStartX,
      endX: wordEndX,
      midX: 0.5 * (wordStartX + wordEndX),
      midT: Math.max(rawMidT, prevMidT + 0.04),
      chars: charMetrics,
    });

    if (t >= wModel.word.start - 0.05) {
      currentSpeaker = wModel.word.speaker || currentSpeaker;
      currentSpeakerCanon = wModel.word.canon_speaker || currentSpeaker;
    }

    nativeWordPts.push(nPts);
    userWordPts.push(uPts);
    for (let k = 0; k < nPts.length; k++) allNativePts.push(nPts[k]);
    for (let k = 0; k < uPts.length; k++) allUserPts.push(uPts[k]);

    if (wi < model.words.length - 1) {
      cursorX += model.spacePx;
    }
  }

  // Update SVG width & pitch curves cleanly
  if (model.svgEl && (anyChanged || isSpeakMode)) {
    const svgW = Math.max(10, cursorX);
    model.svgEl.setAttribute("viewBox", `0 0 ${svgW.toFixed(1)} ${model.totalH.toFixed(1)}`);
    model.svgEl.style.width = `${svgW.toFixed(1)}px`;
    if (model.ribbon) {
      updateRibbonSvg(model.ribbon, nativeWordPts, allNativePts, isSpeakMode ? 0.55 : 0.75);
    }
    if (model.userRibbon) {
      updateRibbonSvg(model.userRibbon, userWordPts, allUserPts, 0.85);
    }
  }

  // Smooth midpoint-anchored trajectory + symmetric 5-point Gaussian temporal smoothing:
  // Merges inter-word gaps with adjacent half-words so scroll velocity stays calm, steady,
  // and eye-friendly instead of surging inside words and braking/whooshing across gaps!
  function sampleMidpointTrackX(sampleT) {
    const n = wordMetrics.length;
    if (n === 0) return 0;
    if (n === 1) return wordMetrics[0].midX;
    const first = wordMetrics[0];
    if (sampleT <= first.midT) {
      const span = Math.max(0.05, first.midT - first.word.start);
      const f = clamp((sampleT - first.word.start) / span, 0, 1);
      return first.startX + (first.midX - first.startX) * f;
    }
    const last = wordMetrics[n - 1];
    if (sampleT >= last.midT) {
      const span = Math.max(0.05, last.word.end - last.midT);
      const f = clamp((sampleT - last.midT) / span, 0, 1);
      return last.midX + (last.endX - last.midX) * f;
    }
    for (let i = 0; i < n - 1; i++) {
      const a = wordMetrics[i];
      const b = wordMetrics[i + 1];
      if (sampleT >= a.midT && sampleT <= b.midT) {
        const f = (sampleT - a.midT) / Math.max(0.02, b.midT - a.midT);
        return a.midX + (b.midX - a.midX) * f;
      }
    }
    return last.midX;
  }

  let targetX = 0;
  if (wordMetrics.length > 0) {
    const rate = getCurrentPlaybackRate();
    const halfWin = 0.36 * rate; // ~0.36s wall-clock symmetric smoothing window (zero phase lag)
    targetX =
      0.12 * sampleMidpointTrackX(t - halfWin) +
      0.22 * sampleMidpointTrackX(t - halfWin * 0.5) +
      0.32 * sampleMidpointTrackX(t) +
      0.22 * sampleMidpointTrackX(t + halfWin * 0.5) +
      0.12 * sampleMidpointTrackX(t + halfWin);
  }

  const viewportW = model.viewportEl ? model.viewportEl.clientWidth : window.innerWidth;
  const isPlaying = state.isReplayingPractice
    ? !replayAudioEl.paused
    : !isMediaPaused();
  const nowPerf = performance.now();
  const dtSec = model.lastScrollPerfMs > 0
    ? clamp((nowPerf - model.lastScrollPerfMs) / 1000, 0.004, 0.08)
    : 1 / 60;
  model.lastScrollPerfMs = nowPerf;
  model.lastTargetX = targetX;

  if (model.preservedLag !== null && model.preservedLag !== undefined) {
    // Seamless virtual window shift: keep exact sub-pixel visual continuity!
    model.displayScrollX = targetX + model.preservedLag;
    model.preservedLag = null;
  } else if (snapCamera || model.displayScrollX === null || !isPlaying) {
    model.displayScrollX = targetX;
  } else {
    // Frame-rate-independent gentle exponential follow for silky, low-fatigue motion
    const alpha = 1 - Math.exp(-dtSec * 5.8);
    model.displayScrollX += (targetX - model.displayScrollX) * alpha;
  }

  const tx = viewportW * 0.5 - model.displayScrollX;
  model.trackEl.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0)`;

  // Update top header speaker badge & current line timestamp
  if (!currentSpeaker && wordMetrics.length) {
    currentSpeaker = wordMetrics[0].word.speaker || "";
    currentSpeakerCanon = wordMetrics[0].word.canon_speaker || currentSpeaker;
  }
  if (model.headerSpeakerPill && currentSpeaker !== model.lastHeaderSpeaker) {
    model.lastHeaderSpeaker = currentSpeaker;
    if (currentSpeaker) {
      const spColor = getSpeakerColor(currentSpeakerCanon);
      model.headerSpeakerPill.style.setProperty("--sp-color", spColor);
      model.headerSpeakerPill.innerHTML = `<span class="speaker-dot"></span>${escapeHtml(currentSpeaker)}`;
      model.headerSpeakerPill.classList.remove("hidden");
    } else {
      model.headerSpeakerPill.classList.add("hidden");
    }
  }
  if (model.headerTimeTag && state.episode && state.episode.lines[state.activeLineIdx]) {
    const ln = state.episode.lines[state.activeLineIdx];
    model.headerTimeTag.textContent = `${formatTime(ln.start)} – ${formatTime(ln.end)}`;
  }
}

function syncWordHighlight(t, forceMorph = false, snapCamera = forceMorph) {
  const ep = state.episode;
  if (!ep) return;
  const line = ep.lines[state.activeLineIdx];
  if (!line) return;

  // 1. Dynamically morph characters (and slide tape in Scroll Mode)
  updateCurrentLineMorph(t, forceMorph, snapCamera);

  // 2. Highlight currently spoken word + per-character reading sweep
  const activeId = (state.displayMode === "scroll" || state.displayMode === "dictation")
    ? findActiveWordIdGlobal(t)
    : findActiveWordIdInLine(line, t);
  state.activeWordId = activeId;

  const model = state.currentLineModel;
  if (model && model.isDictationMode) {
    // O(1) incremental highlight in Dictation Mode (avoids mutating thousands of DOM nodes at 60fps)
    const prevAct = model.lastHighlightedId;
    if (prevAct !== activeId && prevAct !== -1) {
      const prevEntry = state.renderedWordEls.get(prevAct);
      if (prevEntry) {
        prevEntry.el.classList.remove("is-active");
        for (let i = 0; i < prevEntry.charEls.length; i++) {
          prevEntry.charEls[i].el.classList.remove("is-lit", "is-unlit");
        }
      }
    }
    if (activeId !== -1) {
      const actEntry = state.renderedWordEls.get(activeId);
      if (actEntry) {
        if (prevAct !== activeId) {
          actEntry.el.classList.add("is-active");
          actEntry.el.classList.remove("is-past");
        }
        const charEls = actEntry.charEls;
        for (let i = 0; i < charEls.length; i++) {
          const ce = charEls[i];
          const lit = t >= ce.t0 - 0.015;
          ce.el.classList.toggle("is-lit", lit);
          ce.el.classList.toggle("is-unlit", !lit);
        }
      }
    }
    model.lastHighlightedId = activeId;

    let newPastIdx = activeId !== -1
      ? activeId - 1
      : Math.min(findGlobalWordIndexAtTime(t), model.words.length - 1);
    if (activeId === -1 && newPastIdx >= 0 && model.words[newPastIdx] && t <= model.words[newPastIdx].word.end) {
      newPastIdx -= 1;
    }
    const prevPastIdx = model.lastPastIdx;
    if (forceMorph || prevPastIdx === -2) {
      for (let i = 0; i < model.words.length; i++) {
        const wm = model.words[i];
        const shouldPast = i <= newPastIdx && wm.id !== activeId;
        if (wm.isPast !== shouldPast) {
          wm.el.classList.toggle("is-past", shouldPast);
          wm.isPast = shouldPast;
        }
      }
    } else if (newPastIdx !== prevPastIdx) {
      const lo = Math.max(0, Math.min(prevPastIdx, newPastIdx));
      const hi = Math.min(model.words.length - 1, Math.max(prevPastIdx, newPastIdx) + 1);
      for (let i = lo; i <= hi; i++) {
        const wm = model.words[i];
        const shouldPast = i <= newPastIdx && wm.id !== activeId;
        if (wm.isPast !== shouldPast) {
          wm.el.classList.toggle("is-past", shouldPast);
          wm.isPast = shouldPast;
        }
      }
    }
    model.lastPastIdx = newPastIdx;
    return;
  }

  state.renderedWordEls.forEach(({ el, charEls, word }, wordId) => {
    const isAct = wordId === activeId;
    const isPast = activeId !== -1 ? wordId < activeId : t > word.end;

    el.classList.toggle("is-active", isAct);
    el.classList.toggle("is-past", isPast);

    if (isAct) {
      for (let i = 0; i < charEls.length; i++) {
        const ce = charEls[i];
        const lit = t >= ce.t0 - 0.015;
        ce.el.classList.toggle("is-lit", lit);
        ce.el.classList.toggle("is-unlit", !lit);
      }
    } else {
      for (let i = 0; i < charEls.length; i++) {
        charEls[i].el.classList.remove("is-lit", "is-unlit");
      }
    }
  });
}

function tick() {
  if (state.episode && !state.isReplayingPractice) {
    let t = getMediaTime();
    curTimeLabel.textContent = formatTime(t);

    // Single-line loop for shadowing practice
    if (state.loopLine && !isMediaPaused()) {
      const curLine = state.episode.lines[state.activeLineIdx];
      if (curLine && t >= curLine.end + 0.08) {
        const loopStart = Math.max(0, curLine.start - 0.02);
        mediaSeek(loopStart);
        t = loopStart;
        if (state.appMode === "speak") {
          // Clear current line's cyan overlays on loop restart for a clean second attempt
          for (let wid = curLine.word_start; wid <= curLine.word_end; wid++) {
            const w = state.episode.words[wid];
            if (!w) continue;
            for (let ci = 0; ci < w.chars.length; ci++) {
              practice.overlays.delete(`${wid}:${ci}`);
            }
          }
        }
      }
    }

    if (!state.loopLine) {
      const newIdx = findLineIndexAtTime(t);
      if (newIdx !== state.activeLineIdx) {
        state.activeLineIdx = newIdx;
        if (state.displayMode !== "scroll" && state.displayMode !== "dictation") {
          renderStageLines();
        } else {
          lineCounterLabel.textContent = `Line ${newIdx + 1} / ${state.episode.lines.length}`;
          updateTranscriptActiveLine(newIdx);
        }
      }
    }

    const curT = t;
    if (isYtVocalsSynced()) {
      syncYtVocalsPlayback(curT, false);
    }
    if (state.displayMode === "dictation") {
      renderDictationStage(curT, false);
    } else if (state.displayMode === "scroll") {
      renderScrollStage(curT, false);
    } else if (state.displayMode === "2") {
      renderTwoLineStage(curT, false);
    }
    if (state.appMode === "speak" && !isMediaPaused()) {
      processPracticeMicFrame(curT, performance.now());
    }

    syncWordHighlight(curT);
    drawTimeline(curT);
    if (!isMediaPaused()) {
      saveEpisodeProgress(state.episode.id, curT, false);
    }
  }

  if (!isMediaPaused() && !state.isReplayingPractice) {
    state.rafId = requestAnimationFrame(tick);
  } else {
    state.rafId = null;
  }
}

function startTicker() {
  if (!state.rafId) {
    state.rafId = requestAnimationFrame(tick);
  }
}

// ------------------------------------------------------------------------
// Sleek Progress Bar Timeline
// ------------------------------------------------------------------------
function drawTimeline(curTime) {
  const ep = state.episode;
  if (!ep) return;

  const dur = getMediaDuration() || 1;
  const pct = clamp(curTime / dur, 0, 1) * 100;

  if (progressFill) {
    progressFill.style.width = `${pct.toFixed(3)}%`;
  }
  if (progressThumb) {
    progressThumb.style.left = `${pct.toFixed(3)}%`;
  }

  // Highlight active line region (stronger when loop is enabled)
  if (progressLoopRange) {
    const curLine = ep.lines[state.activeLineIdx];
    if (curLine) {
      const p0 = clamp(curLine.start / dur, 0, 1) * 100;
      const p1 = clamp(curLine.end / dur, 0, 1) * 100;
      progressLoopRange.style.left = `${p0.toFixed(3)}%`;
      progressLoopRange.style.width = `${Math.max(0.35, p1 - p0).toFixed(3)}%`;
      progressLoopRange.classList.toggle("is-looping", state.loopLine);
    } else {
      progressLoopRange.style.width = "0%";
    }
  }
}

// ------------------------------------------------------------------------
// Word Acoustic Hover Tooltip
// ------------------------------------------------------------------------
const CONTOUR_LABEL = {
  rising: "升调 ↗",
  falling: "降调 ↘",
  "rise-fall": "升降调 ⌒",
  level: "平调 →",
};

const dictCache = new Map();
let tooltipReqSeq = 0;
let lastTooltipPos = { clientX: 0, clientY: 0 };
let wordTooltipIdleTimer = null;

function scheduleWordTooltipIdleHide() {
  clearTimeout(wordTooltipIdleTimer);
  wordTooltipIdleTimer = setTimeout(() => {
    hideWordTooltip();
  }, 30000);
}

function cleanDictKey(rawText) {
  return String(rawText || "")
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")
    .toLowerCase();
}

function formatDictLineHtml(line) {
  const m = String(line || "").match(/^([a-z]{1,5}\.)\s+(.+)$/i);
  if (m) {
    return `<span class="wt-pos">${escapeHtml(m[1])}</span>${escapeHtml(m[2])}`;
  }
  return escapeHtml(line);
}

function renderWordTooltipHtml(w, entry, loading = false) {
  const contourText = CONTOUR_LABEL[w.contour] || "平调 →";
  const displayWord = (entry && entry.word) || String(w.text || "").replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, "") || w.text;
  const ipaHtml = entry && entry.phonetic
    ? `<span class="wt-phonetic">/${escapeHtml(entry.phonetic)}/</span>`
    : "";

  let bodyHtml = "";
  if (loading) {
    bodyHtml = `<div class="wt-empty">查词中…</div>`;
  } else if (entry && entry.found) {
    const lemmaHtml = entry.lemma
      ? `<div class="wt-lemma">原型 <b>${escapeHtml(entry.lemma)}</b>${entry.form ? ` · ${escapeHtml(entry.form)}` : ""}</div>`
      : "";
    const zhHtml = entry.zh && entry.zh.length
      ? `<div class="wt-dict-zh">${entry.zh.map((ln) => `<div class="wt-sense">${formatDictLineHtml(ln)}</div>`).join("")}</div>`
      : "";
    const enHtml = entry.en && entry.en.length
      ? `<div class="wt-dict-en">${entry.en.map((ln) => `<div class="wt-sense">${formatDictLineHtml(ln)}</div>`).join("")}</div>`
      : "";
    const dividerHtml = zhHtml && enHtml ? `<div class="wt-divider"></div>` : "";
    bodyHtml = `${lemmaHtml}${zhHtml}${dividerHtml}${enHtml}`;
  } else {
    bodyHtml = `<div class="wt-empty">暂无该词释义</div>`;
  }

  const isMarked = state.markedWords.has(w.id);
  const markHintHtml = isMarked
    ? `<div class="wt-mark-hint"><span class="wt-mark-badge">● 已标绿</span><span>左键试听 · 右键/M 取消</span></div>`
    : `<div class="wt-mark-hint"><span>左键试听该词 · 右键/M 标绿</span></div>`;

  return `
    <div class="wt-head">
      <div class="wt-head-left">
        <span class="wt-word">${escapeHtml(displayWord)}</span>
        ${ipaHtml}
      </div>
      <span class="wt-contour ${w.contour}">${contourText}</span>
    </div>
    ${bodyHtml}
    ${markHintHtml}
  `;
}

function showWordTooltip(w, evt) {
  const reqId = ++tooltipReqSeq;
  lastTooltipPos = { clientX: evt.clientX, clientY: evt.clientY };
  const key = cleanDictKey(w.text);

  if (!key) {
    wordTooltip.innerHTML = renderWordTooltipHtml(w, null, false);
    wordTooltip.classList.remove("hidden");
    moveWordTooltip(evt, false);
    scheduleWordTooltipIdleHide();
    return;
  }

  if (dictCache.has(key)) {
    wordTooltip.innerHTML = renderWordTooltipHtml(w, dictCache.get(key), false);
    wordTooltip.classList.remove("hidden");
    moveWordTooltip(evt, false);
    scheduleWordTooltipIdleHide();
    return;
  }

  wordTooltip.innerHTML = renderWordTooltipHtml(w, null, true);
  wordTooltip.classList.remove("hidden");
  moveWordTooltip(evt, false);
  scheduleWordTooltipIdleHide();

  fetch(`/api/dict?w=${encodeURIComponent(key)}`)
    .then((resp) => (resp.ok ? resp.json() : null))
    .then((entry) => {
      if (entry) {
        dictCache.set(key, entry);
      }
      if (reqId !== tooltipReqSeq || wordTooltip.classList.contains("hidden")) return;
      wordTooltip.innerHTML = renderWordTooltipHtml(w, entry, false);
      moveWordTooltip(lastTooltipPos, false);
    })
    .catch(() => {
      if (reqId !== tooltipReqSeq || wordTooltip.classList.contains("hidden")) return;
      wordTooltip.innerHTML = renderWordTooltipHtml(w, null, false);
    });
}

function moveWordTooltip(evt, fromPointerMove = true) {
  const moved =
    Math.abs(evt.clientX - lastTooltipPos.clientX) > 1 ||
    Math.abs(evt.clientY - lastTooltipPos.clientY) > 1;
  lastTooltipPos = { clientX: evt.clientX, clientY: evt.clientY };

  if (fromPointerMove && moved) {
    if (wordTooltip.classList.contains("hidden") && state.hoveredWord) {
      showWordTooltip(state.hoveredWord, evt);
      return;
    }
    if (!wordTooltip.classList.contains("hidden")) {
      scheduleWordTooltipIdleHide();
    }
  }

  const pad = 14;
  const tw = wordTooltip.offsetWidth || 260;
  const th = wordTooltip.offsetHeight || 110;
  let x = evt.clientX + 14;
  let y = evt.clientY - th - 14;
  if (x + tw + pad > window.innerWidth) x = evt.clientX - tw - 14;
  if (x < pad) x = pad;
  if (y < pad) y = evt.clientY + 18;
  if (y + th + pad > window.innerHeight) y = Math.max(pad, window.innerHeight - th - pad);
  wordTooltip.style.left = `${x}px`;
  wordTooltip.style.top = `${y}px`;
}

function hideWordTooltip() {
  clearTimeout(wordTooltipIdleTimer);
  wordTooltipIdleTimer = null;
  tooltipReqSeq++;
  wordTooltip.classList.add("hidden");
}

// ------------------------------------------------------------------------
// Speaking Practice Controller (Mic Capture, Live Comparison, Recording & Replay)
// ------------------------------------------------------------------------
const SOFT_ORIGINAL_VOLUME = 0.22;

function applyPracticeAudioConfig() {
  const mode = state.practiceAudioMode;
  if (practiceAudioSeg) {
    practiceAudioSeg.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pmode === mode);
    });
  }

  const wantMuted = state.appMode === "speak" && mode !== "original";
  const wantVol = state.appMode === "speak" && mode === "original" ? SOFT_ORIGINAL_VOLUME : 1.0;

  if (isUsingYouTube()) {
    if (isYtVocalsSynced()) {
      // Muted YouTube video + local pre-separated vocals track!
      if (yt.player && yt.ready && typeof yt.player.mute === "function") {
        try { yt.player.mute(); } catch (_) { }
      }
      audioEl.muted = wantMuted;
      audioEl.volume = wantVol;
    } else {
      audioEl.muted = true;
      if (!audioEl.paused) audioEl.pause();
      if (yt.player && yt.ready) {
        try {
          if (wantMuted) {
            if (typeof yt.player.mute === "function") yt.player.mute();
          } else {
            if (typeof yt.player.unMute === "function") yt.player.unMute();
            if (typeof yt.player.setVolume === "function") {
              yt.player.setVolume(Math.round(wantVol * 100));
            }
          }
        } catch (_) { }
      }
    }
  } else {
    audioEl.muted = wantMuted;
    audioEl.volume = wantVol;
  }
}

function setAppMode(mode) {
  if (mode !== "listen" && mode !== "speak") return;
  if (state.appMode === mode) return;

  // Preserve exact playback position across mode switches!
  const preservedTime = state.isReplayingPractice
    ? practice.replay.savedMediaTime
    : getMediaTime();

  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }

  if (!isMediaPaused()) {
    mediaPause();
  }

  state.appMode = mode;
  listenModeBtn.classList.toggle("active", mode === "listen");
  speakModeBtn.classList.toggle("active", mode === "speak");
  practiceHud.classList.toggle("hidden", mode !== "speak");
  if (mode === "speak") {
    if (state.listenFullscreen) setListenFullscreen(false, true);
    if (stageFullscreenBtn) {
      stageFullscreenBtn.classList.add("hidden");
      stageFullscreenBtn.classList.remove("is-visible");
    }
  } else if (stageFullscreenBtn) {
    stageFullscreenBtn.classList.remove("hidden");
  }

  if (mode === "speak") {
    applyPracticeAudioConfig();
    mediaSeek(preservedTime);
    state.activeLineIdx = findLineIndexAtTime(preservedTime);
    renderPracticeScoreHud(practice.scorer ? practice.scorer.lastScore : null);
    updateMicHudIdle();
    const modeHint = state.practiceAudioMode === "original"
      ? "已切换到口语练习模式（原声轻声伴读），按空格开始跟读"
      : "已切换到口语练习模式（原声已静音），按空格开始朗读";
    showToast(modeHint);
  } else {
    // Release hardware microphone and restore full speaker output in Listen mode
    teardownMic();
    applyPracticeAudioConfig();
    mediaSeek(preservedTime);
    state.activeLineIdx = findLineIndexAtTime(preservedTime);
  }

  renderStageLines(true);
  syncWordHighlight(preservedTime, true);
  curTimeLabel.textContent = formatTime(preservedTime);
  drawTimeline(preservedTime);
  updatePlayIcons();
  // Re-measure after #practiceHud layout settles so vertical auto-fit uses exact height
  requestAnimationFrame(() => renderStageLines(true));
}

function updateMicHudIdle() {
  micDot.className = "mic-dot";
  micLevelFill.style.width = "0%";
  micPitchReadout.textContent = "";
  micStatusText.textContent = practice.take.blobUrl
    ? "已暂停（可点击回放练习或继续跟读）"
    : "按空格开始跟读";
}

function renderPracticeScoreHud(score) {
  if (!score) {
    scoreTotalVal.textContent = "--";
    scoreTotalVal.className = "score-total";
    scorePitchVal.textContent = "--";
    scoreRhythmVal.textContent = "--";
    scoreSyncVal.textContent = "--";
    scorePitchBar.style.width = "0%";
    scoreRhythmBar.style.width = "0%";
    scoreSyncBar.style.width = "0%";
    return;
  }

  scoreTotalVal.textContent = `${score.total}%`;
  scoreTotalVal.className = `score-total ${score.total >= 78 ? "grade-high" : score.total >= 52 ? "grade-mid" : "grade-low"
    }`;
  scorePitchVal.textContent = `${score.pitch}%`;
  scoreRhythmVal.textContent = `${score.rhythm}%`;
  scoreSyncVal.textContent = `${score.sync}%`;
  scorePitchBar.style.width = `${score.pitch}%`;
  scoreRhythmBar.style.width = `${score.rhythm}%`;
  scoreSyncBar.style.width = `${score.sync}%`;
}

async function ensureMicReady() {
  if (practice.micStream && practice.analyser && practice.audioCtx) {
    if (practice.audioCtx.state === "suspended") {
      await practice.audioCtx.resume();
    }
    return true;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("当前浏览器不支持麦克风采集，请使用 Chrome / Safari / Edge", true);
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    });
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    src.connect(analyser);

    practice.micStream = stream;
    practice.audioCtx = ctx;
    practice.analyser = analyser;
    practice.timeBuf = new Float32Array(analyser.fftSize);
    return true;
  } catch (err) {
    showToast("无法开启麦克风，请在浏览器允许麦克风权限 (" + err.message + ")", true);
    return false;
  }
}

function teardownMic() {
  stopPracticeTakeRecorder(false);
  if (practice.micStream) {
    practice.micStream.getTracks().forEach((tr) => tr.stop());
    practice.micStream = null;
  }
  if (practice.audioCtx) {
    practice.audioCtx.close().catch(() => { });
    practice.audioCtx = null;
  }
  practice.analyser = null;
  practice.timeBuf = null;
}

function startPracticeTakeRecorder() {
  if (state.practiceAudioMode !== "record" || !practice.micStream) return;
  if (typeof MediaRecorder === "undefined") return;

  // Start a fresh playable recording take for this run
  if (practice.take.blobUrl) {
    URL.revokeObjectURL(practice.take.blobUrl);
    practice.take.blobUrl = null;
  }
  practice.take.chunks = [];
  practice.take.blob = null;
  practice.take.frames = [];
  practice.take.recElapsed = 0;
  practice.take.segStartPerfMs = performance.now();
  replayPracticeBtn.disabled = true;
  if (extractVoiceBtn) extractVoiceBtn.disabled = true;

  const mimeCandidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  let mimeType = "";
  for (const cand of mimeCandidates) {
    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(cand)) {
      mimeType = cand;
      break;
    }
  }

  try {
    const rec = mimeType
      ? new MediaRecorder(practice.micStream, { mimeType })
      : new MediaRecorder(practice.micStream);
    rec.ondataavailable = (evt) => {
      if (evt.data && evt.data.size > 0) {
        practice.take.chunks.push(evt.data);
      }
    };
    rec.onstop = () => {
      practice.isRecordingActive = false;
      if (practice.take.chunks.length > 0 && practice.take.frames.length > 0) {
        const blob = new Blob(practice.take.chunks, {
          type: rec.mimeType || mimeType || "audio/webm",
        });
        practice.take.blob = blob;
        practice.take.mimeType = blob.type || "audio/webm";
        if (practice.take.blobUrl) URL.revokeObjectURL(practice.take.blobUrl);
        practice.take.blobUrl = URL.createObjectURL(blob);
        replayPracticeBtn.disabled = false;
        if (extractVoiceBtn) extractVoiceBtn.disabled = false;
        if (state.appMode === "speak" && isMediaPaused() && !state.isReplayingPractice) {
          updateMicHudIdle();
        }
      }
    };
    rec.start(100);
    practice.recorder = rec;
    practice.isRecordingActive = true;
  } catch (err) {
    console.warn("MediaRecorder init failed:", err);
    practice.isRecordingActive = false;
  }
}

function stopPracticeTakeRecorder(keepPlayable = true) {
  if (practice.recorder && practice.recorder.state !== "inactive") {
    try {
      if (!keepPlayable) {
        practice.recorder.onstop = null;
      }
      practice.recorder.stop();
    } catch (_) { }
  }
  practice.recorder = null;
  practice.isRecordingActive = false;
}

function resetPracticeSession(silent = false) {
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  if (state.appMode === "speak" && !isMediaPaused()) {
    mediaPause();
  }
  stopPracticeTakeRecorder(false);
  if (practice.take.blobUrl) {
    URL.revokeObjectURL(practice.take.blobUrl);
    practice.take.blobUrl = null;
  }
  practice.take.chunks = [];
  practice.take.frames = [];
  practice.take.recElapsed = 0;

  if (practice.tracker) practice.tracker.reset();
  if (practice.scorer) practice.scorer.reset();
  practice.overlays.clear();
  practice.replay.overlays.clear();
  practice.lastTickPerfMs = 0;

  replayPracticeBtn.disabled = true;
  if (extractVoiceBtn) extractVoiceBtn.disabled = true;
  renderPracticeScoreHud(null);
  updateMicHudIdle();

  if (state.episode && state.appMode === "speak") {
    renderStageLines(true);
  }
  if (!silent) {
    showToast("已重置本轮口语练习与匹配度");
  }
}

function processPracticeMicFrame(t, nowPerfMs) {
  if (!practice.analyser || !practice.timeBuf || !practice.tracker || !practice.scorer) return;
  const model = state.currentLineModel;
  if (!model || !model.isSpeakMode) return;

  const dtMs = practice.lastTickPerfMs > 0
    ? clamp(nowPerfMs - practice.lastTickPerfMs, 4, 80)
    : 16;
  practice.lastTickPerfMs = nowPerfMs;

  practice.analyser.getFloatTimeDomainData(practice.timeBuf);
  const res = practice.tracker.process(
    practice.timeBuf,
    practice.audioCtx.sampleRate,
    nowPerfMs
  );

  // Update live mic HUD meter & pitch readout
  micLevelFill.style.width = `${Math.round(res.level * 100)}%`;
  micDot.className = `mic-dot ${res.voiced ? "voiced" : "live"}`;
  micStatusText.textContent = practice.isRecordingActive ? "收音录制中…" : "麦克风收音中…";
  if (res.voiced && res.f0 > 0) {
    const sign = res.st >= 0 ? "+" : "";
    micPitchReadout.textContent = `${Math.round(res.f0)} Hz · ${sign}${res.st.toFixed(1)} st`;
  } else {
    micPitchReadout.textContent = res.isSpeech ? "辅音/气声" : "";
  }

  // Find current word & character under playback cursor
  const line = state.episode.lines[state.activeLineIdx];
  if (!line) return;
  const activeId = (state.displayMode === "scroll" || state.displayMode === "dictation")
    ? findActiveWordIdGlobal(t)
    : findActiveWordIdInLine(line, t);
  let recordedKey = null;
  let recordedOverlay = null;

  if (activeId !== -1) {
    const wModel = model.words.find((w) => w.id === activeId);
    if (wModel) {
      let charIdx = -1;
      let activeChar = null;
      for (let ci = 0; ci < wModel.chars.length; ci++) {
        const c = wModel.chars[ci];
        if (t >= c.t0 - 0.025 && t <= c.t1 + 0.025) {
          charIdx = ci;
          activeChar = c;
          break;
        }
        if (t >= c.t0) {
          charIdx = ci;
          activeChar = c;
        }
      }
      if (charIdx === -1 && wModel.chars.length) {
        charIdx = 0;
        activeChar = wModel.chars[0];
      }

      if (activeChar) {
        practice.scorer.recordSample({
          word: wModel.word,
          charIdx,
          chObj: activeChar.chObj,
          dtMs,
          isSpeech: res.isSpeech,
          voiced: res.voiced,
          userSt: res.st,
        });

        const wordRatio = practice.scorer.getWordSpeechRatio(wModel.id);
        const est = practice.scorer.getCharEstimate(wModel.id, charIdx, wordRatio);
        if (est) {
          // Compute learner's deformation using the EXACT SAME height & width formulas as native!
          const userDr = Math.max(
            0.32,
            (activeChar.chObj.dr || 1.0) * clamp(est.activeRatio / 0.82, 0.42, 1.32)
          );
          const userScales = computeCharScales(
            { c: activeChar.chObj.c, dr: userDr, st: est.st },
            model.baseSy,
            model.isSingleHero
          );

          recordedKey = `${wModel.id}:${charIdx}`;
          recordedOverlay = {
            voiced: est.voiced,
            hasSpeech: est.hasSpeech,
            userSx: userScales.sx,
            userSy: userScales.sy,
            userSt: est.st,
            activeRatio: est.activeRatio,
          };
          practice.overlays.set(recordedKey, recordedOverlay);
        }
      }
    }
  }

  const score = practice.scorer.computeScore();
  renderPracticeScoreHud(score);

  // Record frame snapshot synchronized to MediaRecorder timeline for Replay!
  if (practice.isRecordingActive) {
    const recTime = (nowPerfMs - practice.take.segStartPerfMs) / 1000;
    practice.take.frames.push({
      recTime,
      mediaTime: t,
      lineIdx: state.activeLineIdx,
      key: recordedKey,
      overlay: recordedOverlay ? { ...recordedOverlay } : null,
      score: score ? { ...score } : null,
      level: res.level,
      f0: res.voiced ? Math.round(res.f0) : 0,
      st: res.voiced ? Math.round(res.st * 10) / 10 : 0,
      voiced: res.voiced,
    });
  }
}

function startPracticeReplay() {
  if (!practice.take.blobUrl || !practice.take.frames.length) {
    showToast("暂无可回放的练习录音，请先开启「录制声音」并朗读一段");
    return;
  }

  if (!isMediaPaused()) {
    mediaPause();
  }

  practice.replay.savedLineIdx = state.activeLineIdx;
  practice.replay.savedMediaTime = getMediaTime();
  practice.replay.overlays.clear();
  practice.replay.frameCursor = 0;

  state.isReplayingPractice = true;
  replayPracticeBtn.textContent = "■ 停止回放";
  replayPracticeBtn.classList.add("is-replaying");
  micDot.className = "mic-dot replaying";
  micStatusText.textContent = "正在回放你的练习对比…";

  const firstFrame = practice.take.frames[0];
  state.activeLineIdx = firstFrame.lineIdx;
  renderStageLines(true);

  replayAudioEl.src = practice.take.blobUrl;
  replayAudioEl.currentTime = 0;
  replayAudioEl.play()
    .then(() => {
      updatePlayIcons();
      replayTick();
    })
    .catch((err) => {
      stopPracticeReplay(true);
      showToast("无法回放练习录音: " + err.message, true);
    });
}

function stopPracticeReplay(restorePosition = true) {
  if (!state.isReplayingPractice) return;
  if (practice.replay.rafId) {
    cancelAnimationFrame(practice.replay.rafId);
    practice.replay.rafId = null;
  }
  replayAudioEl.pause();
  state.isReplayingPractice = false;

  replayPracticeBtn.textContent = "▶ 回放练习";
  replayPracticeBtn.classList.remove("is-replaying");
  updateMicHudIdle();
  renderPracticeScoreHud(practice.scorer ? practice.scorer.lastScore : null);

  if (restorePosition && state.episode) {
    state.activeLineIdx = practice.replay.savedLineIdx;
    mediaSeek(practice.replay.savedMediaTime);
    renderStageLines(true);
    syncWordHighlight(practice.replay.savedMediaTime, true);
    curTimeLabel.textContent = formatTime(practice.replay.savedMediaTime);
    drawTimeline(practice.replay.savedMediaTime);
  }
  updatePlayIcons();
}

function replayTick() {
  if (!state.isReplayingPractice) return;
  const frames = practice.take.frames;
  const rt = replayAudioEl.currentTime || 0;

  let latestFrame = null;
  while (
    practice.replay.frameCursor < frames.length &&
    frames[practice.replay.frameCursor].recTime <= rt + 0.02
  ) {
    const f = frames[practice.replay.frameCursor];
    if (f.key && f.overlay) {
      practice.replay.overlays.set(f.key, f.overlay);
    }
    latestFrame = f;
    practice.replay.frameCursor++;
  }

  if (latestFrame) {
    if (latestFrame.lineIdx !== state.activeLineIdx) {
      state.activeLineIdx = latestFrame.lineIdx;
      if (state.displayMode !== "scroll" && state.displayMode !== "dictation") {
        renderStageLines(true);
      } else {
        lineCounterLabel.textContent = `Line ${state.activeLineIdx + 1} / ${state.episode.lines.length}`;
        updateTranscriptActiveLine(state.activeLineIdx);
      }
    }
    if (state.displayMode === "dictation") {
      renderDictationStage(latestFrame.mediaTime, false);
    } else if (state.displayMode === "scroll") {
      renderScrollStage(latestFrame.mediaTime, false);
    } else if (state.displayMode === "2") {
      renderTwoLineStage(latestFrame.mediaTime, false);
    }
    syncWordHighlight(latestFrame.mediaTime, false);
    curTimeLabel.textContent = formatTime(latestFrame.mediaTime);
    drawTimeline(latestFrame.mediaTime);
    renderPracticeScoreHud(latestFrame.score);
    micLevelFill.style.width = `${Math.round((latestFrame.level || 0) * 100)}%`;
    if (latestFrame.voiced && latestFrame.f0 > 0) {
      const sign = latestFrame.st >= 0 ? "+" : "";
      micPitchReadout.textContent = `${latestFrame.f0} Hz · ${sign}${latestFrame.st.toFixed(1)} st`;
    } else {
      micPitchReadout.textContent = "";
    }
  }

  if (!replayAudioEl.paused && !replayAudioEl.ended) {
    practice.replay.rafId = requestAnimationFrame(replayTick);
  } else {
    practice.replay.rafId = null;
  }
}

// ------------------------------------------------------------------------
// Playback Helpers
// ------------------------------------------------------------------------
function seekToTime(sec, autoPlay = false, opts = null) {
  if (!state.episode) return;
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  const clamped = clamp(sec, 0, Math.max(0, getMediaDuration() - 0.05));
  if (state.displayMode === "dictation" && state.dictationFinished && clamped < getMediaDuration() - 1.5) {
    state.dictationFinished = false;
    state.dictationReplayMode = true;
  }
  mediaSeek(clamped);
  state.activeLineIdx = findLineIndexAtTime(clamped);
  renderStageLines();
  if (
    opts &&
    opts.keepVisibleOrSecondLine &&
    state.displayMode === "dictation" &&
    state.currentLineModel &&
    state.currentLineModel.isDictationMode
  ) {
    state.currentLineModel.checkVisibilityOnPlay = false;
    state.currentLineModel.pendingResumeScrollCheck = true;
  }
  syncWordHighlight(clamped, true, true);
  curTimeLabel.textContent = formatTime(clamped);
  drawTimeline(clamped);
  saveEpisodeProgress(state.episode.id, clamped, true);
  if (autoPlay) {
    if (state.appMode === "speak") {
      startSpeakingPlay();
    } else {
      mediaPlay().catch(() => { });
    }
  }
}

async function startSpeakingPlay() {
  if (!state.episode) return;
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  const micOk = await ensureMicReady();
  if (!micOk) return;
  applyPracticeAudioConfig();
  practice.lastTickPerfMs = performance.now();
  startPracticeTakeRecorder();
  mediaPlay().catch((err) => {
    stopPracticeTakeRecorder(false);
    showToast("无法启动练习时钟: " + err.message, true);
  });
}

function togglePlay() {
  if (!state.episode) return;
  if (state.isReplayingPractice) {
    if (replayAudioEl.paused) {
      onDictationResumePlay();
      replayAudioEl.play().then(() => {
        updatePlayIcons();
        replayTick();
      }).catch(() => { });
    } else {
      replayAudioEl.pause();
      updatePlayIcons();
    }
    return;
  }

  if (isMediaPaused()) {
    if (state.displayMode === "dictation" && state.dictationFinished) {
      startDictationReplayKeepShape();
      return;
    }
    if (state.appMode === "speak") {
      startSpeakingPlay();
    } else {
      applyPracticeAudioConfig();
      mediaPlay().catch((err) => showToast("无法播放音频: " + err.message, true));
    }
  } else {
    mediaPause();
  }
}

function jumpLine(delta) {
  if (!state.episode || !state.episode.lines.length) return;
  if (state.isReplayingPractice) {
    stopPracticeReplay(false);
  }
  const targetIdx = clamp(state.activeLineIdx + delta, 0, state.episode.lines.length - 1);
  const line = state.episode.lines[targetIdx];
  state.activeLineIdx = targetIdx;
  const targetTime = Math.max(0, line.start);
  if (state.displayMode === "dictation" && state.dictationFinished && targetTime < getMediaDuration() - 1.5) {
    state.dictationFinished = false;
    state.dictationReplayMode = true;
  }
  mediaSeek(targetTime);
  renderStageLines();
  if (
    state.displayMode === "dictation" &&
    state.currentLineModel &&
    state.currentLineModel.isDictationMode
  ) {
    state.currentLineModel.checkVisibilityOnPlay = false;
    state.currentLineModel.pendingResumeScrollCheck = true;
  }
  syncWordHighlight(targetTime, true, true);
  curTimeLabel.textContent = formatTime(targetTime);
  drawTimeline(targetTime);
  saveEpisodeProgress(state.episode.id, targetTime, true);
}

function updatePlayIcons() {
  const playing = state.isReplayingPractice
    ? !replayAudioEl.paused && !replayAudioEl.ended
    : !isMediaPaused();
  playIcon.classList.toggle("hidden", playing);
  pauseIcon.classList.toggle("hidden", !playing);
  syncDictationActionsBar();
}

// ------------------------------------------------------------------------
// Floating / Pinnable Left Sidebar, 5 Category Tabs & Background Job Polling
// ------------------------------------------------------------------------
let sidebarHideTimer = null;

function setFloatingSidebarOpen(open) {
  if (state.sidebarPinned || state.listenFullscreen) {
    clearTimeout(sidebarHideTimer);
    state.sidebarHoverOpen = false;
    nprSidebar.classList.remove("is-open");
    return;
  }
  state.sidebarHoverOpen = Boolean(open);
  nprSidebar.classList.toggle("is-open", state.sidebarHoverOpen);
  clearTimeout(sidebarHideTimer);
}

function scheduleFloatingSidebarHide(delayMs = 240) {
  clearTimeout(sidebarHideTimer);
  if (state.sidebarPinned || !state.sidebarHoverOpen) return;
  sidebarHideTimer = setTimeout(() => {
    if (state.sidebarPinned) return;
    if (document.activeElement === catalogSearch) return;
    setFloatingSidebarOpen(false);
  }, delayMs);
}

function setSidebarPinned(pinned, persist = true) {
  clearTimeout(sidebarHideTimer);
  state.sidebarPinned = Boolean(pinned);
  nprSidebar.classList.toggle("is-pinned", state.sidebarPinned);
  nprSidebar.classList.toggle("is-floating", !state.sidebarPinned);
  document.body.classList.toggle("sidebar-pinned", state.sidebarPinned);
  if (state.sidebarPinned) {
    state.sidebarHoverOpen = false;
    nprSidebar.classList.remove("is-open");
  }
  if (sidebarHoverZone) {
    sidebarHoverZone.classList.toggle("hidden-zone", state.sidebarPinned);
  }
  if (pinSidebarBtn) {
    pinSidebarBtn.classList.toggle("is-pinned", state.sidebarPinned);
    pinSidebarBtn.setAttribute("aria-pressed", String(state.sidebarPinned));
    pinSidebarBtn.title = state.sidebarPinned
      ? "取消固定侧边栏（改为悬停浮动） (B)"
      : "固定侧边栏 (B)";
  }
  if (persist) saveSettings();
  // Refit stage after sidebar layout settles
  setTimeout(() => {
    renderStageLines(true);
    drawTimeline(getMediaTime());
  }, 220);
}

async function loadLocalCachedEpisodes(showSpinner = false) {
  state.localFetching = true;
  if (showSpinner && (state.sidebarSource === "youtube" || state.sidebarSource === "local")) {
    refreshCatalogBtn.classList.add("spinning");
  }
  try {
    const resp = await fetch("/api/episodes");
    if (!resp.ok) {
      state.localFetching = false;
      renderCatalogSidebar();
      return state.localEpisodes || [];
    }
    const data = await resp.json();
    const localEps = (data.episodes || []).filter((e) => e.ready);
    const mapped = localEps.map((ep) => {
      const isYt = ep.media_type === "youtube" || String(ep.id || "").startsWith("yt-");
      const isLocalUpload = String(ep.id || "").startsWith("local-") || ep.show === "Local Upload";
      const isPod = ep.media_type === "podcast" || String(ep.id || "").startsWith("pod-");
      const isArt = ep.media_type === "article" || String(ep.id || "").startsWith("art-");
      return {
        id: ep.id,
        media_type: isYt ? "youtube" : (isPod ? "podcast" : (isArt ? "article" : "audio")),
        is_local_upload: isLocalUpload,
        youtube_id: ep.youtube_id || "",
        title: ep.title || ep.id,
        program: ep.show || (isYt ? "YouTube" : (isLocalUpload ? "本地音频" : "已下载")),
        program_tag: isYt ? "YouTube" : (isLocalUpload ? "本地" : (ep.show || "已缓存")),
        program_slug: "cached",
        date: ep.date || "",
        duration: Math.round(ep.duration || 0),
        transcript_url: ep.source_url || `https://www.npr.org/transcripts/${ep.id}`,
        story_url: ep.source_url || "",
        cached: true,
        is_latest: false,
      };
    });

    state.localEpisodes = mapped;
    // Seed state.catalog immediately if NPR catalog hasn't arrived yet
    if (!state.catalog.length && mapped.length) {
      state.catalog = mapped;
    }
    state.localFetching = false;
    renderCatalogSidebar();
    return mapped;
  } catch (err) {
    console.error("Failed to list local episodes:", err);
    state.localFetching = false;
    renderCatalogSidebar();
    return state.localEpisodes || [];
  } finally {
    state.localFetching = false;
    if (state.sidebarSource === "youtube" || state.sidebarSource === "local") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

async function refreshCatalog(forceRefresh = false) {
  state.catalogFetching = true;
  refreshCatalogBtn.classList.add("spinning");
  renderCatalogSidebar();
  try {
    const qs = forceRefresh ? "?refresh=1" : "";
    const resp = await fetch(`/api/npr/catalog${qs}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.catalog = data.items || [];
    state.catalogFetching = false;
    renderCatalogSidebar();
    if (forceRefresh) {
      const latestCount = state.catalog.filter(
        (x) => x.is_latest !== false && x.program_slug !== "cached"
      ).length;
      showToast(`已刷新 ${latestCount} 篇 NPR 最新一期有稿音频`);
    }
    return state.catalog;
  } catch (err) {
    console.error("Failed to fetch NPR catalog:", err);
    state.catalogFetching = false;
    renderCatalogSidebar();
    showToast("拉取 NPR 列表失败: " + err.message, true);
    return state.catalog;
  } finally {
    state.catalogFetching = false;
    refreshCatalogBtn.classList.remove("spinning");
  }
}

async function refreshPodcastCatalog(forceRefresh = false) {
  state.podcastFetching = true;
  if (state.sidebarSource === "podcast") {
    refreshCatalogBtn.classList.add("spinning");
    renderCatalogSidebar();
  }
  try {
    const qs = forceRefresh ? "?refresh=1" : "";
    const resp = await fetch(`/api/podcasts/catalog${qs}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.podcastFeeds = data.feeds || [];
    if (Array.isArray(data.presets) && data.presets.length) {
      state.podcastPresets = data.presets;
    }
    state.podcastItems = data.items || [];
    state.podcastFetching = false;
    renderPodcastFilterChips();
    renderPodcastModalLists();
    renderCatalogSidebar();
    if (forceRefresh) {
      const errHint = data.errors && data.errors.length ? `（${data.errors.length} 个源暂不可达）` : "";
      showToast(`已刷新 ${state.podcastItems.length} 期播客节目${errHint}`);
    }
    return state.podcastItems;
  } catch (err) {
    console.error("Failed to fetch podcast catalog:", err);
    state.podcastFetching = false;
    renderCatalogSidebar();
    if (forceRefresh) {
      showToast("刷新播客列表失败: " + err.message, true);
    }
    return state.podcastItems;
  } finally {
    state.podcastFetching = false;
    if (state.sidebarSource === "podcast") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

function syncFavoritesFromItems(items) {
  state.favorites = Array.isArray(items) ? items : [];
  state.favoriteIds = new Set(state.favorites.map((x) => x && x.id).filter(Boolean));
}

async function loadFavorites(showSpinner = false) {
  state.favoritesFetching = true;
  if (showSpinner && state.sidebarSource === "favorites") {
    refreshCatalogBtn.classList.add("spinning");
    renderCatalogSidebar();
  }
  try {
    const resp = await fetch("/api/favorites");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    syncFavoritesFromItems(data.items || []);
    state.favoritesFetching = false;
    renderCatalogSidebar();
    return state.favorites;
  } catch (err) {
    console.error("Failed to fetch favorites:", err);
    state.favoritesFetching = false;
    renderCatalogSidebar();
    if (showSpinner) {
      showToast("加载收藏列表失败: " + err.message, true);
    }
    return state.favorites;
  } finally {
    state.favoritesFetching = false;
    if (state.sidebarSource === "favorites") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

function inferFavoriteSource(item, modeKind) {
  const id = String((item && item.id) || "");
  if (modeKind === "article" || item.kind === "article" || item.source === "article" || item.media_type === "article" || id.startsWith("art-")) {
    return { kind: "article", source: "article", media_type: "article" };
  }
  if (modeKind === "podcast" || item.source === "podcast" || item.media_type === "podcast" || id.startsWith("pod-")) {
    return { kind: "audio", source: "podcast", media_type: "podcast" };
  }
  if (modeKind === "youtube" || item.source === "youtube" || item.media_type === "youtube" || id.startsWith("yt-")) {
    return { kind: "audio", source: "youtube", media_type: "youtube" };
  }
  if (modeKind === "local" || item.source === "local" || item.is_local_upload || id.startsWith("local-")) {
    return { kind: "audio", source: "local", media_type: "audio" };
  }
  return { kind: "audio", source: "npr", media_type: "audio" };
}

function pollFavoriteJob(jobId, epId, title) {
  const ownsBanner = state.activeImportJobs.size === 0;
  if (ownsBanner) {
    showJobProgress(`正在后台下载并收藏「${title}」…`, 0.04);
  }
  const tick = async () => {
    try {
      const resp = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const job = await resp.json();
      if (state.activeImportJobs.size === 0) {
        showJobProgress(job.message || `正在收藏「${title}」…`, job.progress || 0);
      }
      if (job.status === "done") {
        state.favoritesSavingIds.delete(epId);
        if (state.activeImportJobs.size === 0) setTimeout(hideJobProgress, 600);
        const foundNpr = state.catalog.find((x) => x.id === epId);
        const foundPod = state.podcastItems.find((x) => x.id === epId);
        const foundArt = state.articleItems.find((x) => x.id === epId);
        if (foundNpr) foundNpr.cached = true;
        if (foundPod) foundPod.cached = true;
        if (foundArt) foundArt.cached = true;
        await Promise.all([loadFavorites(false), loadLocalCachedEpisodes(false)]);
        renderCatalogSidebar();
        showToast(`已收藏并保存到本地「${title}」`);
        return;
      }
      if (job.status === "error") {
        state.favoritesSavingIds.delete(epId);
        if (state.activeImportJobs.size === 0) hideJobProgress();
        renderCatalogSidebar();
        showToast(job.error || `收藏「${title}」失败`, true);
        return;
      }
      setTimeout(tick, 500);
    } catch (err) {
      state.favoritesSavingIds.delete(epId);
      if (state.activeImportJobs.size === 0) hideJobProgress();
      renderCatalogSidebar();
      showToast("收藏进度查询失败: " + err.message, true);
    }
  };
  tick();
}

async function toggleFavoriteItem(item, modeKind) {
  if (!item || !item.id) return;
  const epId = item.id;
  if (state.favoritesSavingIds.has(epId)) return;

  // Already favorited: clicking star in original list un-favorites without wiping downloaded files
  if (state.favoriteIds.has(epId)) {
    try {
      const resp = await fetch(`/api/favorites/${encodeURIComponent(epId)}?delete_local=0`, {
        method: "DELETE",
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.favoriteIds.delete(epId);
      state.favorites = state.favorites.filter((x) => x.id !== epId);
      renderCatalogSidebar();
      showToast(`已取消收藏「${item.title || epId}」`);
    } catch (err) {
      showToast("取消收藏失败: " + err.message, true);
    }
    return;
  }

  const inferred = inferFavoriteSource(item, modeKind);
  state.favoritesSavingIds.add(epId);
  renderCatalogSidebar();

  try {
    const resp = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: epId,
        kind: inferred.kind,
        source: inferred.source,
        media_type: inferred.media_type,
        youtube_id: item.youtube_id || "",
        title: item.title || epId,
        program: item.program || item.show || "",
        program_tag: item.program_tag || item.program || item.show || "",
        group: item.group || "",
        feed_id: item.feed_id || "",
        date: item.date || "",
        duration: item.duration || 0,
        story_url: item.story_url || item.article_url || "",
        article_url: item.article_url || item.story_url || "",
        transcript_url: item.transcript_url || "",
        transcript_type: item.transcript_type || "",
        audio_url: item.audio_url || "",
        summary: item.summary || "",
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    if (data.status === "saved" && data.item) {
      state.favoritesSavingIds.delete(epId);
      state.favorites = [data.item, ...state.favorites.filter((x) => x.id !== data.item.id)];
      state.favoriteIds.add(data.item.id);
      renderCatalogSidebar();
      showToast(`已收藏并保存到本地「${data.item.title || item.title}」`);
      return;
    }

    if (data.status === "downloading" && data.job_id) {
      showToast(`正在下载并离线收藏「${item.title || epId}」…`);
      pollFavoriteJob(data.job_id, data.episode_id || epId, item.title || epId);
      return;
    }

    state.favoritesSavingIds.delete(epId);
    await loadFavorites(false);
  } catch (err) {
    state.favoritesSavingIds.delete(epId);
    renderCatalogSidebar();
    showToast(err.message || "收藏失败", true);
  }
}

async function deleteFavoriteItemFromLocal(it) {
  if (!it || !it.id) return;
  if (!confirm(`确定将「${it.title}」从本地删除吗？`)) return;
  try {
    const resp = await fetch(`/api/favorites/${encodeURIComponent(it.id)}?delete_local=1`, {
      method: "DELETE",
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    // Clean up saved green word marks & playback progress for this item
    try { localStorage.removeItem(marksStorageKey(it.id)); } catch (_) { }
    deleteEpisodeProgress(it.id);

    // If deleting the currently open audio episode, cleanly stop playback & reset stage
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
      if (!state.activeArticle) {
        emptyState.classList.remove("hidden");
      }
      transportBar.classList.add("disabled");
      syncSpeedOptionsForMedia(false);
      updatePlayIcons();
      saveSettings();
    }

    // If deleting the currently open article in Reader View, cleanly close it
    if (state.activeArticle && state.activeArticle.id === it.id) {
      hideArticleReader();
      if (state.lastArticle && state.lastArticle.id === it.id) {
        state.lastArticle = null;
        state.lastView = "audio";
      }
      if (!state.episode) {
        prosodyStage.classList.add("hidden");
        episodeMetaBar.classList.add("hidden");
        emptyState.classList.remove("hidden");
        transportBar.classList.add("disabled");
      }
      saveSettings();
    }

    // Sync deletion across Favorites, NPR, Podcast, Article & Local lists
    state.favoriteIds.delete(it.id);
    state.favorites = state.favorites.filter((x) => x.id !== it.id);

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
    state.localEpisodes = (state.localEpisodes || []).filter((x) => x.id !== it.id);
    renderCatalogSidebar();
    showToast(`已从本地删除「${it.title}」`);
  } catch (err) {
    showToast("删除失败: " + err.message, true);
  }
}

const articleScrollTopById = new Map();

function compactArticleSnapshot(item) {
  if (!item || !item.id) return null;
  return {
    id: item.id,
    source: "article",
    title: item.title || "",
    program: item.program || "",
    program_tag: item.program_tag || "",
    group: item.group || "",
    feed_id: item.feed_id || "",
    date: item.date || "",
    article_url: item.article_url || item.story_url || "",
    story_url: item.story_url || item.article_url || "",
    summary: item.summary || "",
  };
}

function inferAudioCategorySource(ep) {
  if (!ep) return "npr";
  const idStr = String(ep.id || "");
  if (ep.media_type === "youtube" || ep.youtube_id || idStr.startsWith("yt-")) return "youtube";
  if (idStr.startsWith("local-")) return "local";
  if (ep.media_type === "article" || idStr.startsWith("art-")) return "article";
  if (idStr.startsWith("pod-") || ep.source === "podcast") return "podcast";
  return "npr";
}

function captureActiveStageContentRecord() {
  if (state.activeBook && bookReaderStage && !bookReaderStage.classList.contains("hidden")) {
    return { kind: "book", id: state.activeBook.id };
  }
  if (state.activeArticle && articleReaderStage && !articleReaderStage.classList.contains("hidden")) {
    return {
      kind: "article",
      id: state.activeArticle.id,
      article: compactArticleSnapshot(state.activeArticle),
    };
  }
  if (state.episode && prosodyStage && !prosodyStage.classList.contains("hidden")) {
    return { kind: "audio", id: state.episode.id };
  }
  return null;
}

function recordCategoryContent(source, record) {
  if (!source || !record || !record.kind || !record.id) return;
  if (!state.lastContentBySource || typeof state.lastContentBySource !== "object") {
    state.lastContentBySource = {};
  }
  state.lastContentBySource[source] = record;
}

function restoreCategoryContent(source) {
  const rec = state.lastContentBySource && state.lastContentBySource[source];

  if (source === "book") {
    const targetId = (rec && rec.kind === "book" && rec.id) || state.selectedBookId;
    if (state.books.length) {
      const resolvedId = (targetId && state.books.some((b) => b.id === targetId))
        ? targetId
        : state.books[0].id;
      if (resolvedId && (!state.activeBook || state.activeBook.id !== resolvedId || (bookReaderStage && bookReaderStage.classList.contains("hidden")))) {
        selectAndOpenBook(resolvedId, true);
      }
    }
    return;
  }

  if (rec && rec.kind === "book" && rec.id && state.books.some((b) => b.id === rec.id)) {
    if (!state.activeBook || state.activeBook.id !== rec.id || (bookReaderStage && bookReaderStage.classList.contains("hidden"))) {
      selectAndOpenBook(rec.id, true);
    }
    return;
  }

  if (rec && rec.kind === "article" && rec.id) {
    const alreadyVisible = Boolean(
      state.activeArticle &&
      state.activeArticle.id === rec.id &&
      articleReaderStage &&
      !articleReaderStage.classList.contains("hidden")
    );
    if (alreadyVisible) return;
    const fromList =
      (state.articleItems || []).find((x) => x.id === rec.id) ||
      (state.favorites || []).find((x) => x.id === rec.id) ||
      (state.history || []).find((x) => x.id === rec.id);
    const artItem = fromList || rec.article;
    if (artItem && artItem.id) {
      openArticleReader(artItem, { skipHistory: true });
    }
    return;
  }

  if (source === "article" && state.lastArticle && state.lastArticle.id) {
    const alreadyVisible = Boolean(
      state.activeArticle &&
      state.activeArticle.id === state.lastArticle.id &&
      articleReaderStage &&
      !articleReaderStage.classList.contains("hidden")
    );
    if (!alreadyVisible) {
      openArticleReader(state.lastArticle, { skipHistory: true });
    }
    return;
  }

  if (rec && rec.kind === "audio" && rec.id) {
    if (state.episode && state.episode.id === rec.id) {
      const alreadyVisible = Boolean(prosodyStage && !prosodyStage.classList.contains("hidden"));
      if (alreadyVisible) return;
      if (resumeCurrentEpisodeView({ autoPlay: false })) {
        return;
      }
    }
    const hasLocal = (state.localEpisodes || []).some((e) => e.id === rec.id && e.ready !== false);
    if (hasLocal) {
      loadEpisode(rec.id, { skipHistory: true, autoPlay: false });
    }
  }
}

function setSidebarSource(source, persist = true, refreshOnSelect = false) {
  if (!["npr", "podcast", "article", "youtube", "local", "favorites", "history", "book"].includes(source)) source = "npr";
  const prevSource = state.sidebarSource;
  if (refreshOnSelect && prevSource && prevSource !== source) {
    const activeRec = captureActiveStageContentRecord();
    if (activeRec) {
      recordCategoryContent(prevSource, activeRec);
    }
  }
  state.sidebarSource = source;
  if (sidebarSourceTabs) {
    sidebarSourceTabs.querySelectorAll(".source-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.source === source);
    });
  }
  if (catalogFilterTabs) catalogFilterTabs.classList.toggle("hidden", source !== "npr");
  if (podcastFilterTabs) podcastFilterTabs.classList.toggle("hidden", source !== "podcast");
  if (articleFilterTabs) articleFilterTabs.classList.toggle("hidden", source !== "article");
  if (favoritesFilterTabs) {
    favoritesFilterTabs.classList.toggle("hidden", source !== "favorites");
    if (source === "favorites") {
      favoritesFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
        el.classList.toggle("active", el.dataset.ffilter === state.favoritesFilter);
      });
    }
  }
  if (historyFilterTabs) {
    historyFilterTabs.classList.toggle("hidden", source !== "history");
    if (source === "history") {
      historyFilterTabs.querySelectorAll(".filter-chip").forEach((el) => {
        el.classList.toggle("active", el.dataset.hfilter === state.historyFilter);
      });
    }
  }
  if (bookSelectorRow) {
    bookSelectorRow.classList.toggle("hidden", source !== "book");
  }
  if (catalogSearch) {
    catalogSearch.placeholder = source === "book" ? "搜索目录..." : "搜索标题...";
  }
  if (addPodcastBtn) {
    // NPR, Favorites, and History hide the '+' button; podcast / article / youtube / local / book show '+'
    addPodcastBtn.classList.toggle("hidden", source === "npr" || source === "favorites" || source === "history");
    const titles = {
      podcast: "订阅 / 管理播客 RSS",
      article: "订阅 / 管理文章 RSS",
      youtube: "导入 YouTube 视频链接",
      local: "上传本地音频文件",
      book: "添加书籍（PDF / DjVu / EPUB / FB2 / MOBI / AZW）",
    };
    addPodcastBtn.title = titles[source] || "添加";
  }
  if (source === "podcast") {
    renderPodcastFilterChips();
    if (refreshOnSelect || (!state.podcastFeeds.length && !state.podcastPresets.length && !state.podcastFetching)) {
      refreshPodcastCatalog(false);
    }
  } else if (source === "article") {
    renderArticleFilterChips();
    if (refreshOnSelect || (!state.articleFeeds.length && !state.articlePresets.length && !state.articleFetching)) {
      refreshArticleCatalog(false);
    }
  } else if (source === "npr") {
    if (refreshOnSelect && !state.catalogFetching) {
      refreshCatalog(false);
    }
  } else if (source === "youtube" || source === "local") {
    if (refreshOnSelect || !state.localEpisodes.length) {
      loadLocalCachedEpisodes(true);
    }
  } else if (source === "favorites") {
    if (refreshOnSelect || !state.favorites.length) {
      loadFavorites(refreshOnSelect);
    }
  } else if (source === "history") {
    loadHistory(refreshOnSelect);
  } else if (source === "book") {
    if (refreshOnSelect || !state.books.length) {
      loadBooksList(refreshOnSelect, refreshOnSelect);
    } else {
      renderBookSelector();
    }
  }
  if (refreshOnSelect) {
    restoreCategoryContent(source);
  }
  if (typeof syncImportJobsBanner === "function") syncImportJobsBanner();
  renderCatalogSidebar();
  if (persist) saveSettings();
}

function formatHistoryViewedTime(tsSec) {
  const n = Number(tsSec || 0);
  if (!n) return "";
  const d = new Date(n * 1000);
  const now = new Date();
  const pad2 = (x) => String(x).padStart(2, "0");
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startThat = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startToday - startThat) / 86400000);
  if (diffDays === 0) return `今天 ${hm}`;
  if (diffDays === 1) return `昨天 ${hm}`;
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`;
}

async function loadHistory(showSpinner = false) {
  state.historyFetching = true;
  if (showSpinner && state.sidebarSource === "history") {
    refreshCatalogBtn.classList.add("spinning");
    renderCatalogSidebar();
  }
  try {
    const resp = await fetch("/api/history");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.history = Array.isArray(data.items) ? data.items : [];
    state.historyFetching = false;
    renderCatalogSidebar();
    return state.history;
  } catch (err) {
    console.error("Failed to fetch history:", err);
    state.historyFetching = false;
    renderCatalogSidebar();
    return state.history;
  } finally {
    state.historyFetching = false;
    if (state.sidebarSource === "history") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

function recordBrowseHistory(item) {
  if (!item || !item.id || String(item.id).startsWith("book-")) return;
  const epId = String(item.id).trim();
  const isArt = item.kind === "article" || item.source === "article" || item.media_type === "article" || epId.startsWith("art-");
  const nowSec = Date.now() / 1000;
  const payload = {
    id: epId,
    kind: isArt ? "article" : "audio",
    source: isArt ? "article" : (item.source || (epId.startsWith("pod-") ? "podcast" : (epId.startsWith("yt-") ? "youtube" : (epId.startsWith("local-") ? "local" : "npr")))),
    media_type: isArt ? "article" : (item.media_type || (epId.startsWith("yt-") ? "youtube" : (epId.startsWith("pod-") ? "podcast" : "audio"))),
    youtube_id: item.youtube_id || "",
    title: item.title || epId,
    program: item.program || item.show || "",
    program_tag: item.program_tag || item.program || item.show || "",
    feed_id: item.feed_id || "",
    group: item.group || "",
    date: item.date || "",
    duration: Math.round(Number(item.duration || 0)),
    story_url: item.story_url || item.article_url || item.source_url || "",
    article_url: item.article_url || item.story_url || "",
    transcript_url: item.transcript_url || "",
    audio_url: item.audio_url || "",
    summary: item.summary || "",
    cached: Boolean(item.cached),
    viewed_at: nowSec,
  };
  const cutoff = nowSec - 7 * 86400;
  state.history = [
    payload,
    ...(state.history || []).filter((x) => x && x.id !== epId && Number(x.viewed_at || 0) >= cutoff),
  ];
  if (state.sidebarSource === "history") {
    renderCatalogSidebar();
  }
  fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.item && data.item.id) {
        state.history = [
          data.item,
          ...(state.history || []).filter((x) => x && x.id !== data.item.id),
        ];
        if (state.sidebarSource === "history") renderCatalogSidebar();
      }
    })
    .catch(() => { });
}

async function refreshArticleCatalog(forceRefresh = false) {
  state.articleFetching = true;
  if (state.sidebarSource === "article") {
    refreshCatalogBtn.classList.add("spinning");
    renderCatalogSidebar();
  }
  try {
    const qs = forceRefresh ? "?refresh=1" : "";
    const resp = await fetch(`/api/articles/catalog${qs}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    state.articleFeeds = data.feeds || [];
    if (Array.isArray(data.presets) && data.presets.length) {
      state.articlePresets = data.presets;
    }
    if (Array.isArray(data.voices) && data.voices.length) {
      state.articleVoices = data.voices;
      syncArticleVoiceSelect();
    }
    state.articleItems = data.items || [];
    state.articleFetching = false;
    renderArticleFilterChips();
    renderArticleModalLists();
    renderCatalogSidebar();
    if (forceRefresh) {
      const errHint = data.errors && data.errors.length ? `（${data.errors.length} 个源暂不可达）` : "";
      showToast(`已刷新 ${state.articleItems.length} 篇 RSS 文章${errHint}`);
    }
    return state.articleItems;
  } catch (err) {
    console.error("Failed to fetch article catalog:", err);
    state.articleFetching = false;
    renderCatalogSidebar();
    if (forceRefresh) {
      showToast("刷新文章列表失败: " + err.message, true);
    }
    return state.articleItems;
  } finally {
    state.articleFetching = false;
    if (state.sidebarSource === "article") {
      refreshCatalogBtn.classList.remove("spinning");
    }
  }
}

function syncArticleVoiceSelect() {
  const optsHtml = (state.articleVoices && state.articleVoices.length)
    ? state.articleVoices
        .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.label)}</option>`)
        .join("")
    : "";
  if (articleVoiceSelect) {
    if (optsHtml) articleVoiceSelect.innerHTML = optsHtml;
    if (state.articleTtsVoice) articleVoiceSelect.value = state.articleTtsVoice;
  }
  if (readerVoiceSelect) {
    const shortOptsHtml = (state.articleTtsVoices || [])
      .map((v) => {
        const shortLbl = String(v.label || v.id || "")
          .replace(/（[^）]*）/g, "")
          .replace(/男声|女声/g, "")
          .replace(/\s*·\s*/g, " · ")
          .trim();
        return `<option value="${escapeHtml(v.id)}">${escapeHtml(shortLbl || v.label || v.id)}</option>`;
      })
      .join("");
    if (shortOptsHtml) readerVoiceSelect.innerHTML = shortOptsHtml;
    if (state.articleTtsVoice) readerVoiceSelect.value = state.articleTtsVoice;
  }
}

function applyReaderTheme(theme) {
  state.readerTheme = theme === "dark" ? "dark" : "light";
  const isDark = state.readerTheme === "dark";
  if (articleReaderStage) {
    articleReaderStage.classList.toggle("theme-dark", isDark);
    articleReaderStage.classList.toggle("theme-light", !isDark);
  }
  if (readerThemeBtn) {
    const sunIcon = readerThemeBtn.querySelector(".icon-sun");
    const moonIcon = readerThemeBtn.querySelector(".icon-moon");
    if (sunIcon) sunIcon.classList.toggle("hidden", !isDark);
    if (moonIcon) moonIcon.classList.toggle("hidden", isDark);
    const tip = isDark ? "切换浅色模式" : "切换 Twilight 暗色模式";
    readerThemeBtn.dataset.tip = tip;
    readerThemeBtn.setAttribute("aria-label", tip);
  }
  if (bookReaderStage) {
    bookReaderStage.classList.toggle("theme-dark", isDark);
    bookReaderStage.classList.toggle("theme-light", !isDark);
  }
  if (bookThemeBtn) {
    const sunIcon = bookThemeBtn.querySelector(".icon-sun");
    const moonIcon = bookThemeBtn.querySelector(".icon-moon");
    if (sunIcon) sunIcon.classList.toggle("hidden", !isDark);
    if (moonIcon) moonIcon.classList.toggle("hidden", isDark);
    const tip = isDark ? "切换浅色模式" : "切换 Twilight 暗色模式";
    bookThemeBtn.dataset.tip = tip;
    bookThemeBtn.setAttribute("aria-label", tip);
  }
  if (typeof scheduleRefreshVisibleBookImages === "function") {
    scheduleRefreshVisibleBookImages(10);
  }
}

function hideArticleReader() {
  if (state.activeArticle && state.activeArticle.id && articleReaderScroll && articleReaderStage && !articleReaderStage.classList.contains("hidden")) {
    articleScrollTopById.set(state.activeArticle.id, articleReaderScroll.scrollTop || 0);
  }
  state.activeArticle = null;
  closeReaderLookup();
  if (typeof closeReaderSearch === "function") closeReaderSearch(true);
  if (typeof closeReaderAnnotBar === "function") closeReaderAnnotBar();
  if (typeof closeReaderAnnotEditor === "function") closeReaderAnnotEditor();
  if (articleReaderStage) articleReaderStage.classList.add("hidden");
  if (transportBar && (!bookReaderStage || bookReaderStage.classList.contains("hidden"))) {
    transportBar.classList.remove("hidden");
  }
}

