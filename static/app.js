/* ==========================================================================
   Prosody Stage — Kinetic Typography & Audio Synchronization Engine
   ========================================================================== */

(() => {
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

  function syncBookFullscreenUi() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    const active = Boolean(bookReaderStage && (fsEl === bookReaderStage || state.bookFullscreen));
    state.bookFullscreen = active;
    if (bookReaderStage) {
      bookReaderStage.classList.toggle("is-fullscreen", active);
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
    requestAnimationFrame(() => {
      applyBookZoom();
      syncBookInfoPaneOverlap();
    });
  }

  function setBookFullscreen(on) {
    if (!bookReaderStage) return;
    const want = Boolean(on);
    if (want) {
      state.bookFullscreen = true;
      bookReaderStage.classList.add("is-fullscreen");
      const req = bookReaderStage.requestFullscreen || bookReaderStage.webkitRequestFullscreen;
      if (typeof req === "function") {
        try {
          const p = req.call(bookReaderStage);
          if (p && typeof p.catch === "function") p.catch(() => { });
        } catch (_) { }
      }
    } else {
      state.bookFullscreen = false;
      bookReaderStage.classList.remove("is-fullscreen");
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
    syncBookFullscreenUi();
  }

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

  function applyBookZoom() {
    if (!bookPagesStack) return;
    let px;
    if (state.bookFitWidth) {
      const scrollW = (bookReaderScroll && bookReaderScroll.clientWidth) || window.innerWidth;
      px = Math.max(320, Math.round(scrollW - 12));
      if (bookZoomResetBtn) bookZoomResetBtn.textContent = `${Math.round((px / 780) * 100)}%`;
    } else {
      px = Math.round((780 * state.bookZoom) / 100);
      if (bookZoomResetBtn) bookZoomResetBtn.textContent = `${state.bookZoom}%`;
    }
    bookPagesStack.style.setProperty("--book-page-width", `${px}px`);
    if (bookFitWidthBtn) bookFitWidthBtn.classList.toggle("is-active", state.bookFitWidth);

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
      if (ph) ph.classList.add("hidden");
      if (w > 0 && h > 0) {
        slot.style.aspectRatio = `${w} / ${h}`;
        const txtKey = useZh ? `${bk.id}:${pg}:zh` : `${bk.id}:${pg}`;
        const cachedTxt = state.bookPageTextCache.get(txtKey);
        if (cachedTxt) {
          renderBookPageTextLayer(slot, cachedTxt);
        } else if (useZh) {
          ensureBookPageTextVariant(slot, true);
        }
      }
    };

    if (seamlessSwap && img.getAttribute("src")) {
      const pre = new Image();
      pre.onload = () => {
        if (slot.dataset.imgKey !== key) return;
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
      bookPagesStack.querySelectorAll(".book-page-slot[data-hydrated='1']").forEach((slot) => {
        const top = slot.offsetTop;
        const bot = top + slot.offsetHeight;
        if (bot >= viewTop && top <= viewBot) {
          loadBookPageImage(slot, true);
        } else {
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
      const qs = useZh ? "?variant=zh" : "";
      const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/page/${pg}/text${qs}`);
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
      const resp = await fetch(`/api/books/${encodeURIComponent(bk.id)}/page/${pg}/text`);
      if (!resp.ok) return;
      const pData = await resp.json();
      state.bookPageTextCache.set(cacheKey, pData);
      if (state.activeBook && state.activeBook.id === bk.id) {
        if (useZh) {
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
    applyBookZoom();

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
        state.bookCurrentPage = clamp(lastPg, 1, Math.max(1, detail.page_count || 1));
        state.bookRestoringPos = true;
        buildBookPagesStack(detail);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollToBookPage(state.bookCurrentPage, false, lastOffsetRatio);
            syncBookInfoPaneOverlap();
            setTimeout(() => { state.bookRestoringPos = false; }, 160);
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

    if (Number.isFinite(cfg.bookZoom) && cfg.bookZoom >= 60 && cfg.bookZoom <= 220) {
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
      state.bookFitWidth = false;
      state.bookInfoManualOverride = null;
      state.bookZoom = clamp(state.bookZoom - 15, 60, 205);
      applyBookZoom();
      saveSettings();
    });
  }
  if (bookZoomInBtn) {
    bookZoomInBtn.addEventListener("click", () => {
      state.bookFitWidth = false;
      state.bookInfoManualOverride = null;
      state.bookZoom = clamp(state.bookZoom + 15, 60, 205);
      applyBookZoom();
      saveSettings();
    });
  }
  if (bookZoomResetBtn) {
    bookZoomResetBtn.addEventListener("click", () => {
      state.bookFitWidth = false;
      state.bookInfoManualOverride = null;
      state.bookZoom = 100;
      applyBookZoom();
      saveSettings();
    });
  }
  if (bookFitWidthBtn) {
    bookFitWidthBtn.addEventListener("click", () => {
      state.bookFitWidth = !state.bookFitWidth;
      state.bookInfoManualOverride = null;
      applyBookZoom();
      saveSettings();
    });
  }
  if (bookFullscreenBtn) {
    bookFullscreenBtn.addEventListener("click", () => {
      setBookFullscreen(!state.bookFullscreen);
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
      syncBookFullscreenUi();
    } else if (document.fullscreenElement === bookReaderStage) {
      state.bookFullscreen = true;
      syncBookFullscreenUi();
    }
  });
  if (typeof ResizeObserver !== "undefined" && bookReaderStage) {
    new ResizeObserver(() => {
      if (!bookReaderStage.classList.contains("hidden")) {
        if (state.bookFitWidth) applyBookZoom();
        else syncBookInfoPaneOverlap();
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
    bookReaderScroll.addEventListener("mouseup", scheduleBookSelectionLookup);
    bookReaderScroll.addEventListener("dblclick", scheduleBookSelectionLookup);
    bookReaderScroll.addEventListener("scroll", () => {
      const bk = state.activeBook;
      if (!bk || state.bookRestoringPos) return;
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
})();
