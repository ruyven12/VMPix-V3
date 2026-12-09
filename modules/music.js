/* =========================================================
   VMPix V3 Music module.
   Music Nexus, Bands Index, Band Detail, Sets Archive, Gallery, and Lightbox behavior.
   Extracted mechanically from router.js and shell.js; shell/router still own layout and route mounting.
   ========================================================= */

// Temporary visitor-facing placeholder until the Contributor system is implemented.
// Display only: never use this value to normalize records, relationships or statistics.
const MUSIC_CONTRIBUTOR_DISPLAY_COUNT = 1;
queryRetainedMusicElements('[data-music-contributor-display-count]').forEach(node => {
  node.textContent = String(MUSIC_CONTRIBUTOR_DISPLAY_COUNT);
});

// Search text and selections stay inside the module; only category/count summaries leave it.
const musicArchiveComposing = new Set();
let musicArchiveCompositionContext;
function musicArchiveControlSnapshot(dataset) {
  const normalize = value => String(value || "").trim().toLowerCase();
  if (dataset === "bands") return { query: normalize(bandsSearchTerm), source: musicBandsIndexCollection, filters: {letter: activeBandsFilterLetter, region: activeBandsRegionFilter, status: activeBandsStatusFilter}, view: activeBandsView };
  if (dataset === "shows") return { query: getMusicShowsSearchNeedle(activeMusicShowsSearch)?.phrase || "", source: musicShowsSetsCollection, filters: {year: activeMusicShowsYearFilter, state: activeMusicShowsStateFilter, venue: activeMusicShowsVenueFilter} };
  if (dataset === "people") return { query: normalize(activeMusicPeopleSearch), source: musicPeopleIndexCollection, filters: {letter: activeMusicPeopleLetterFilter, category: activeMusicPeopleCategoryFilter, instrument: activeMusicPeopleInstrumentFilter} };
  if (dataset === "venues") return { query: normalize(activeMusicVenueSearch), source: musicVenuesCollection, filters: {state: activeMusicVenueStateFilter, sort: activeMusicVenueSort} };
  return null;
}
function beginMusicArchiveControl(event, dataset) {
  try { return event instanceof Event && event.isTrusted ? musicArchiveControlSnapshot(dataset) : null; }
  catch { return null; }
}
function musicArchiveSearchCount(dataset) {
  if (getRouteFromUrl().name !== "music-" + dataset || v3RouteContext.pending) return null;
  const forced = getForcedMockState({bands:"musicBands",shows:"musicShows",people:"musicPeople",venues:"musicVenues"}[dataset]);
  if (forced && forced !== "partial") return null;
  if (dataset === "bands") {
    if (activeBandsView !== "search" || musicBandsIndex?.getAttribute("aria-hidden") === "true" || musicBandsIndex?.dataset.bandsDataState !== "live") return null;
    return musicBandsIndex.hasAttribute("data-rhythm-source-index") ? bandsSearchResults.querySelectorAll(".rhythm-search-result").length : getVisibleBands().length;
  }
  if (dataset === "shows" && musicShowsSetsLoaded && ["live", "empty"].includes(musicShowsSetsDataState)) return getFilteredMusicShows().length;
  if (dataset === "people" && musicPeopleIndexLoaded && ["live", "empty"].includes(musicPeopleIndexDataState)) return getFilteredMusicPeopleRows().length;
  if (dataset === "venues" && musicVenuesLoaded && ["live", "empty"].includes(musicVenuesDataState)) return getFilteredMusicVenues().length;
  return null;
}
function reportMusicArchiveControl(event, dataset, before, kind) {
  try {
    const api = window.V3Analytics;
    if (!before) { musicArchiveComposing.delete(dataset); api?.cancelArchiveSearch?.(); return; }
    if (musicArchiveCompositionContext !== v3RouteContext) {
      musicArchiveComposing.clear(); musicArchiveCompositionContext = v3RouteContext;
    }
    const after = musicArchiveControlSnapshot(dataset);
    if (!after) return;
    if (kind === "search") {
      if (event.isComposing) { musicArchiveComposing.add(dataset); api?.cancelArchiveSearch?.(); return; }
      const completedComposition = musicArchiveComposing.delete(dataset);
      if (!after.query) { api?.cancelArchiveSearch?.(); return; }
      if (before.query === after.query && !completedComposition) return;
      const context = v3RouteContext, filters = JSON.stringify(after.filters);
      api?.archiveSearch?.(event, {archive: "music", dataset}, () => {
        const current = musicArchiveControlSnapshot(dataset);
        if (context !== v3RouteContext || current.source !== after.source || current.query !== after.query || current.view !== after.view || JSON.stringify(current.filters) !== filters) return null;
        return musicArchiveSearchCount(dataset);
      });
      return;
    }
    musicArchiveComposing.delete(dataset);
    api?.cancelArchiveSearch?.();
    Object.keys(after.filters).forEach(key => {
      if (before.filters[key] === after.filters[key]) return;
      const selected = Boolean(after.filters[key]) && !(key === "sort" && after.filters[key] === "az");
      api?.archiveFilter?.(event, {archive: "music", dataset, filter_key: key, selection_count: selected ? 1 : 0});
    });
  } catch { /* Optional measurements cannot interrupt the archive. */ }
}

// Relationship intent is private and short-lived; route strings match destinations, never IDs.
const archiveRelationshipIntents = new WeakMap();
let archiveRelationshipPending = null, archiveRelationshipDispatch = null;
let archiveGalleryRangePending = null;
function archiveRelationshipType(route) {
  return ({"band-detail":"band", "show-detail":"show", "person-detail":"person", "music-venue-detail":"venue", "music-venue-events":"venue", "set-detail":"set",
    "wrestling-show-detail":"show", "wrestling-match-detail":"match", "wrestling-person-detail":"person", "wrestling-venue-detail":"venue", "wrestling-venue-detail-prototype":"venue"})[route?.name] || "";
}
function beginArchiveRelationshipAnalytics(event, archive, sourceType, targetType, readIdentity = null) {
  try {
    const intent = beginArchiveAnalytics(event);
    if (!intent || !window.V3Analytics?.routeCurrent?.(archive) || archiveRelationshipType(getRouteFromUrl()) !== sourceType || v3RouteContext.pending) return null;
    // Only audited closures read original public API ID fields. Missing/fallback IDs stay absent.
    let identity = {};
    try { const ids = readIdentity?.(); identity = {source_content_id: ids?.source_content_id, target_content_id: ids?.target_content_id}; } catch { /* IDs are optional. */ }
    const token = Object.freeze({});
    archiveRelationshipIntents.set(token, {intent, archive, sourceType, targetType, identity,
      context: v3RouteContext, entry: history.state?.v3EntryId, sourcePath: archiveAnalyticsPath()});
    return token;
  } catch { return null; }
}
function stageArchiveRelationshipAnalytics(token, targetPath) {
  try {
    archiveRelationshipPending = null;
    const source = archiveRelationshipIntents.get(token);
    archiveRelationshipIntents.delete(token); // One accepted navigation may consume an intent.
    if (!source || source.context !== v3RouteContext || source.entry !== history.state?.v3EntryId || source.sourcePath !== archiveAnalyticsPath() || !currentArchiveAnalyticsIntent(source.intent)) return false;
    const route = getRouteFromUrlWithPrototypePrecedence(targetPath);
    const path = archiveAnalyticsPath(route.canonicalUrl || targetPath);
    if (route.isUnknown || archiveRelationshipType(route) !== source.targetType || path === source.sourcePath || !path.startsWith("/" + source.archive + "/")) return false;
    const pending = {...source, path, name: route.name};
    archiveRelationshipPending = pending;
    // Existing forward record links commit in this task. Failed/canceled mounts cannot replay later.
    queueMicrotask(() => { if (archiveRelationshipPending === pending) archiveRelationshipPending = null; });
    return true;
  } catch { return false; }
}
function getArchiveRelationshipAnalyticsIdentity(archive) {
  const pending = archiveRelationshipDispatch;
  return pending?.archive === archive ? {archive, source_content_type: pending.sourceType, target_content_type: pending.targetType, ...pending.identity} : null;
}
function flushArchiveRelationshipAnalytics(committed) {
  if (!committed) return;
  const pending = archiveRelationshipPending;
  archiveRelationshipPending = null;
  try {
    if (!pending || pending.context === v3RouteContext || pending.entry === history.state?.v3EntryId || pending.path !== archiveAnalyticsPath() || getRouteFromUrl().name !== pending.name || !currentArchiveAnalyticsIntent(pending.intent) || !window.V3Analytics?.routeCurrent?.(pending.archive) || document.visibilityState !== "visible") return;
    archiveRelationshipDispatch = pending;
    window.V3Analytics.track("relationship_follow", {archive: pending.archive, content_type: pending.targetType,
      source_content_type: pending.sourceType, target_content_type: pending.targetType}, pending.intent.ticket);
  } catch { /* Optional measurement never changes a route's activation. */ }
  finally { archiveRelationshipDispatch = null; }
}
function flushArchiveGalleryRangeAnalytics(stateName) {
  const pending = archiveGalleryRangePending;
  if (!pending) return;
  try {
    if (pending.context !== v3RouteContext || pending.album !== setGallery?.dataset.albumId || activeSetGalleryPhotoMode !== "all" || ["empty", "error"].includes(stateName) || !currentArchiveAnalyticsIntent(pending.intent)) { archiveGalleryRangePending = null; return; }
    if (stateName !== "ready" || !setGallery?.isConnected || setGallery.getAttribute("aria-hidden") !== "false" || galleryGrid?.classList.contains("is-gallery-hidden") || !getCurrentGalleryPhotoTiles().length || !window.V3Analytics?.routeCurrent?.("music")) return;
    archiveGalleryRangePending = null;
    window.V3Analytics.track("content_expand", {archive: "music", content_type: "gallery", panel_type: "gallery_range"}, pending.intent.ticket);
  } catch { archiveGalleryRangePending = null; }
}
function reportArchiveContentExpansion(event, owner, archive, contentType, panelType, wasOpen, isOpen) {
  try {
    if (wasOpen !== false || isOpen !== true || !owner?.isConnected || owner.hidden || owner.closest('[hidden], [inert], [aria-hidden="true"]') || v3RouteContext.pending) return false;
    const intent = beginArchiveAnalytics(event);
    if (!intent || !window.V3Analytics?.routeCurrent?.(archive)) return false;
    return window.V3Analytics.track("content_expand", {archive, content_type: contentType, panel_type: panelType}, intent.ticket);
  } catch { return false; }
}

// Optional measurements only: explicit user intent is separate from rendering/restoration.
// Raw backend image keys are retained privately, never recovered from DOM IDs or image URLs.
const archiveAnalyticsTileIds = new WeakMap();
const archiveAnalyticsIntents = new WeakSet();
const archiveAnalyticsInlineImages = new WeakMap();
const archiveAnalyticsRouteIntents = new WeakMap();
let archiveAnalyticsRouteBinding = null;
let archiveAnalyticsDispatchTile = null, archiveAnalyticsPendingGallery = null;
let archiveAnalyticsPendingRoutePhoto = null, archiveAnalyticsPendingPhoto = null;
let archiveAnalyticsActiveTile = null;
function beginArchiveAnalytics(event, navigationMethod = "open") {
  try {
    if (!(event instanceof Event) || !event.isTrusted) return null;
    const ticket = window.V3Analytics?.captureInteraction?.();
    if (!ticket) return null;
    const intent = Object.freeze({ ticket, method: navigationMethod });
    archiveAnalyticsIntents.add(intent); return intent;
  } catch { return null; }
}
function archiveAnalyticsIntent(value) {
  return value && archiveAnalyticsIntents.has(value) ? value : beginArchiveAnalytics(value);
}
function getArchiveAnalyticsIdentity(archive) {
  if (archive === "wrestling" && typeof getWrestlingInlineAnalyticsContext === "function") {
    const context = getWrestlingInlineAnalyticsContext(archiveAnalyticsDispatchTile);
    if (context) return context.ids;
  }
  const ids = archiveAnalyticsTileIds.get(archiveAnalyticsDispatchTile);
  return ids?.archive === archive ? { ...ids, photoPath: archive === "wrestling" ? archiveAnalyticsDispatchTile?.dataset?.wrestlingLightboxRoute : undefined } : null;
}
function dispatchArchiveAnalytics(name, parameters, ticket, tile = null) {
  try {
    archiveAnalyticsDispatchTile = tile;
    return window.V3Analytics?.track(name, parameters, ticket) === true;
  } catch { return false; }
  finally { archiveAnalyticsDispatchTile = null; }
}
function archiveAnalyticsPath(value = location.pathname) {
  try { return new URL(value, location.origin).pathname.replace(/\/+$/, "") || "/"; } catch { return ""; }
}
function bindArchiveAnalyticsRoute(intent, path) {
  if (archiveAnalyticsRouteBinding) archiveAnalyticsRouteBinding.valid = false;
  const binding = { path, committed: false, valid: true, entry: null };
  archiveAnalyticsRouteBinding = binding; archiveAnalyticsRouteIntents.set(intent, binding);
  // Current forward navigation commits in this user task. A canceled/failed mount must
  // never donate its intent to a future restoration. This cleanup cannot grant readiness.
  queueMicrotask(() => { if (!binding.committed) binding.valid = false; });
}
function currentArchiveAnalyticsIntent(intent) {
  if (!intent || !window.V3Analytics?.interactionCurrent?.(intent.ticket)) return false;
  const binding = archiveAnalyticsRouteIntents.get(intent);
  return !binding || binding.valid && binding.committed && binding.entry === history.state?.v3EntryId;
}
function stageArchiveGalleryAnalytics(event, archive, targetPath, entry = "button") {
  const intent = archiveAnalyticsIntent(event);
  archiveAnalyticsPendingGallery = intent ? { intent, archive, path: archiveAnalyticsPath(targetPath), entry } : null;
  if (intent) bindArchiveAnalyticsRoute(intent, archiveAnalyticsPendingGallery.path);
}
function stageArchivePhotoRouteAnalytics(event, targetPath) {
  const intent = archiveAnalyticsIntent(event);
  archiveAnalyticsPendingRoutePhoto = intent ? { intent, path: archiveAnalyticsPath(targetPath) } : null;
  if (intent) bindArchiveAnalyticsRoute(intent, archiveAnalyticsPendingRoutePhoto.path);
}
function takeArchivePhotoRouteAnalytics() {
  const pending = archiveAnalyticsPendingRoutePhoto;
  if (!pending || pending.path !== archiveAnalyticsPath()) return null;
  archiveAnalyticsPendingRoutePhoto = null; return pending.intent;
}
function confirmArchiveLocalGalleryAnalytics(event, owner, archive) {
  const intent = archiveAnalyticsIntent(event);
  if (!intent || !owner?.isConnected || owner.hidden || owner.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  return dispatchArchiveAnalytics("gallery_open", { archive, content_type: "gallery", entry_method: "button" }, intent.ticket);
}
function armArchivePhotoAnalytics(tile, intent, options = {}) {
  const previous = archiveAnalyticsActiveTile;
  archiveAnalyticsActiveTile = tile;
  // A same-photo user no-op keeps its original pending view; restoration cancels it.
  if (tile && previous === tile && !options.opening && archiveAnalyticsIntents.has(intent)) return;
  archiveAnalyticsPendingPhoto = null;
  if (!tile || !archiveAnalyticsIntents.has(intent)) return;
  const archive = archiveAnalyticsTileIds.get(tile)?.archive || (location.pathname.startsWith("/wrestling/") ? "wrestling" : "music");
  archiveAnalyticsPendingPhoto = { intent, tile, archive, position: options.index + 1, source: options.source, galleryOpen: options.galleryOpen };
}
function flushArchiveAnalytics(committed = false) {
  try {
    const api = window.V3Analytics;
    flushArchiveRelationshipAnalytics(committed);
    if (committed && archiveGalleryRangePending?.context !== v3RouteContext) archiveGalleryRangePending = null;
    if (committed) {
      const binding = archiveAnalyticsRouteBinding;
      if (binding?.valid) {
        if (!binding.committed && binding.path === archiveAnalyticsPath()) { binding.committed = true; binding.entry = history.state?.v3EntryId; }
        else if (binding.path !== archiveAnalyticsPath() || binding.entry !== history.state?.v3EntryId) binding.valid = false;
      }
      if (archiveAnalyticsPendingGallery?.path !== archiveAnalyticsPath()) archiveAnalyticsPendingGallery = null;
      if (archiveAnalyticsPendingRoutePhoto?.path !== archiveAnalyticsPath()) archiveAnalyticsPendingRoutePhoto = null;
    }
    const gallery = archiveAnalyticsPendingGallery;
    if (gallery && (!api?.interactionCurrent?.(gallery.intent.ticket) || archiveAnalyticsRouteIntents.get(gallery.intent)?.valid === false)) archiveAnalyticsPendingGallery = null;
    else if (gallery && currentArchiveAnalyticsIntent(gallery.intent) && gallery.path === archiveAnalyticsPath() && api?.routeCurrent?.(gallery.archive)) {
      const visible = gallery.archive === "music"
        ? setGallery?.getAttribute("aria-hidden") === "false" && galleryGrid && !galleryGrid.classList.contains("is-gallery-hidden") && galleryGrid.querySelector('[data-gallery-photo]')
        : typeof confirmWrestlingGalleryAnalytics === "function" && confirmWrestlingGalleryAnalytics();
      if (visible) {
        archiveAnalyticsPendingGallery = null;
        dispatchArchiveAnalytics("gallery_open", {archive: gallery.archive, content_type: "gallery", entry_method: gallery.entry}, gallery.intent.ticket);
      }
    }
    const pending = archiveAnalyticsPendingPhoto;
    if (!pending) return;
    if (!api?.interactionCurrent?.(pending.intent.ticket) || archiveAnalyticsRouteIntents.get(pending.intent)?.valid === false) { archiveAnalyticsPendingPhoto = null; return; }
    if (!currentArchiveAnalyticsIntent(pending.intent)) return;
    if (!api.routeCurrent(pending.archive) || !isLightboxOpen() || document.visibilityState !== "visible" || pending.tile !== archiveAnalyticsActiveTile || !lightboxImage?.complete || !lightboxImage.naturalWidth) return;
    if (new URL(pending.source, location.href).href !== lightboxImage.src || lightboxImage.src === new URL(galleryImageFallbackSrc, location.href).href) return;
    archiveAnalyticsPendingPhoto = null;
    if (pending.galleryOpen) dispatchArchiveAnalytics("gallery_open", {archive: pending.archive, content_type: "gallery", entry_method: "tile"}, pending.intent.ticket, pending.tile);
    dispatchArchiveAnalytics("photo_view", { archive: pending.archive, content_type: "photo", photo_position: pending.position, navigation_method: pending.intent.method }, pending.intent.ticket, pending.tile);
  } catch { /* Analytics cannot change a gallery's behavior. */ }
}
function stageArchiveInlinePhotoAnalytics(event, options) {
  try {
    const intent = archiveAnalyticsIntent(event), image = options.image;
    if (!image) return;
    let state = archiveAnalyticsInlineImages.get(image);
    if (!state) {
      state = { pending: null, photo: null };
      archiveAnalyticsInlineImages.set(image, state);
      image.addEventListener("load", () => flushArchiveInlinePhotoAnalytics(image));
      image.addEventListener("error", () => { state.pending = null; });
    }
    const context = typeof getWrestlingInlineAnalyticsContext === "function" ? getWrestlingInlineAnalyticsContext(image) : null;
    const previous = state.photo; state.photo = context?.photo || null;
    if (intent && context?.photo === previous && !options.opening) return;
    state.pending = null;
    if (!intent || !context) return;
    // No caller-provided IDs, owner or position enters the trusted provider.
    state.pending = { context, intent };
    flushArchiveInlinePhotoAnalytics(image);
  } catch { /* Optional measurement only. */ }
}
function flushArchiveInlinePhotoAnalytics(image) {
  try {
    const state = archiveAnalyticsInlineImages.get(image), p = state?.pending;
    if (!p) return;
    if (!currentArchiveAnalyticsIntent(p.intent)) { state.pending = null; return; }
    const context = getWrestlingInlineAnalyticsContext(image), old = p.context;
    if (!context || context.photo !== old.photo || context.owner !== old.owner || context.requestKey !== old.requestKey) { state.pending = null; return; }
    if (document.visibilityState !== "visible" || !image.complete || !image.naturalWidth || image.currentSrc && image.currentSrc !== image.src || /placeholder|no-photo|no-image/i.test(image.src)) return;
    state.pending = null;
    dispatchArchiveAnalytics("photo_view", {archive: "wrestling", content_type: "photo", photo_position: context.position, navigation_method: p.intent.method}, p.intent.ticket, image);
  } catch { /* Optional measurement only. */ }
}


const MUSIC_BANDS_INDEX_API_BASE_URL = "https://vmpix-data.onrender.com";
const MUSIC_BANDS_INDEX_API_ROUTE = "/api/music/bands";
const MUSIC_BANDS_INDEX_TIMEOUT_MS = 8000;
const MUSIC_PEOPLE_INDEX_API_ROUTE = "/api/music/people/db";
const MUSIC_PEOPLE_INDEX_API_LIMIT = 100;
const MUSIC_PEOPLE_INDEX_MAX_PAGES = 20;
const MUSIC_PEOPLE_INDEX_TIMEOUT_MS = 45000;
// Progress extends recovery, never the individual HTTP request. These caps bound
// work even when a backend continually changes generations or reports progress.
const MUSIC_PEOPLE_PREPARATION_MAX_MS = 600000;
const MUSIC_PEOPLE_PREPARATION_MAX_POLLS = 300;
const MUSIC_PEOPLE_PREPARATION_MAX_GENERATIONS = 8;
const MUSIC_PERSON_DETAIL_SEARCH_LIMIT = 25;
const MUSIC_PERSON_DETAIL_TIMEOUT_MS = 20000;
const MUSIC_PERSON_TAGGED_SHOW_PREVIEW_LIMIT = 4;
const MUSIC_PERSON_TAGGED_SHOW_HYDRATION_CONCURRENCY = 2;
const MUSIC_PERSON_TAGGED_SHOW_HYDRATION_ROOT_MARGIN = "420px 0px";
const MUSIC_SHOWS_SETS_API_ROUTE = "/api/music/shows/db";
const MUSIC_SHOWS_SETS_API_LIMIT = 100;
const MUSIC_SHOWS_SETS_TIMEOUT_MS = 15000;
const MUSIC_SMUGMUG_ALBUM_PHOTOS_API_ROUTE = "/api/music/smugmug/albums";
const MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT = 12;
const MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT = 25;
const MUSIC_SMUGMUG_ALBUM_PHOTOS_MAX_PAGES = 40;
const MUSIC_SMUGMUG_ALBUM_PHOTOS_TIMEOUT_MS = 15000;
const MUSIC_VENUES_API_ROUTE = "/api/music/venues";
const MUSIC_VENUES_TIMEOUT_MS = 15000;
const MUSIC_VENUE_PHOTO_HIGHLIGHTS_LIMIT = 20;
const MUSIC_VENUE_PHOTO_HIGHLIGHTS_TIMEOUT_MS = 15000;
const SET_GALLERY_NO_POSTER_IMAGE_SRC = "/assets/media/placeholders/no-poster-available.svg";
const bandsRegionFilterLabels = {
  local: "Local",
  regional: "Regional",
  national: "National",
  international: "International",
};
const bandsStatusFilterLabels = {
  complete: "Complete",
  partial: "Partial",
  needs: "Needs Work",
};
let musicBandsIndexCollection = getMockCollection("musicBands", { clone: false });
let musicBandsIndexRequest = null;
let musicBandsIndexLoaded = false;
let musicPeopleIndexCollection = [];
let musicPeopleIndexRequest = null;
let musicPeopleIndexLoaded = false;
let musicPeopleIndexDataState = "idle";
let musicPeopleIndexLastGoodRows = null;
let musicPeopleIndexRequestGeneration = 0;
let musicPeopleIndexRetryAllowed;
let musicPeopleIndexRecoveryState = null;
const musicPersonDetailArchiveRequests = new Map();
const musicPersonDetailArchiveStates = new Map();
let musicPersonIdentityMotion = null;
let musicPersonSelection = null;
const musicPersonNoteOrigins = new Map();
let musicPersonNoteReturn = null;
let musicPersonNoteReturnSequence = 0;
const musicPersonFocusOwners = new WeakSet();
const musicPersonIdentityRevealVisits = new Set();
const musicPersonResonanceRevealVisits = new Set();
const musicPersonLegacyRevealVisits = new Map();
const musicPersonDetailArchiveRows = new Map();
const musicPersonTaggedShowHydrationCache = new Map();
const musicPersonTaggedShowHydrationRequests = new Map();
let musicPersonTaggedShowHydrationQueue = [];
let musicPersonTaggedShowHydrationActiveCount = 0;
let musicPersonTaggedShowHydrationObserver = null;
let musicPersonTaggedShowHydrationToken = 0;
let musicShowsSetsCollection = [];
let musicShowsSetsRequest = null;
let musicShowsSetsLoaded = false;
let musicShowsSetsDataState = "fallback";
let musicShowsIndexDataRequested = false;
let musicShowsIndexRowsCache = null;
let musicShowsIndexRowsCacheState = "";
let musicShowsIndexRowsCacheSource = null;
let musicShowsIndexRowsCacheLength = 0;
const musicSmugmugAlbumPhotosCache = new Map();
const musicSmugmugAlbumPhotosRequests = new Map();
const musicSetGalleryAllModeCache = new Map();
const musicSetGalleryAllModePageRequests = new Map();
const musicShowAlbumPreviewUrlsCache = new Map();
const musicShowAlbumPreviewRequests = new Map();
const musicBandArchiveCoverageCache = new Map();
const musicBandArchiveCoverageRequests = new Map();
const musicBandArchiveCoverageFields = [
  "years_covered",
  "first_capture_year",
  "last_capture_year",
  "most_active_year",
  "most_active_year_photo_count",
  "latest_seen",
  "last_updated",
];
let activeMusicBandArchiveCoverageRequestKey = "";
let activeSetGalleryAlbumRequestKey = "";
let activeSetGalleryAllModeLoading = false;
let setGalleryLoadMoreButton = null;
let musicVenuesCollection = getMockCollection("musicVenues", { clone: false });
let musicVenuesRequest = null;
let musicVenuesLoaded = false;
let musicVenuesDataState = "fallback";
const harmonyArrival = queryRetainedMusicElement("[data-harmony-arrival]");
const harmonyEnvironment = document.querySelector("[data-harmony-environment]");
const harmonyArt = harmonyEnvironment?.querySelector("[data-harmony-art]");
const harmonySigil = harmonyEnvironment?.querySelector("[data-harmony-sigil]");
const musicVenueBeacons = musicVenuesList?.querySelector("[data-music-venues-beacons]");
let musicVenueEventsView = null;
let musicVenueDossierEventsView = null;
const musicVenuesStatus = musicVenuesList?.querySelector("[data-music-venues-status]");
const musicVenueConnections = musicVenuesIndex?.querySelector("[data-music-venues-connections]");
const musicVenuesTools = musicVenuesIndex?.querySelector("[data-music-venues-tools]");
const harmonyFilterSigil = musicVenuesIndex?.querySelector("[data-harmony-filter-sigil]");
let harmonyFilterMotion = null;
const musicVenuesSectors = musicVenuesList?.querySelector("[data-music-venues-sectors]");
const musicVenuesRange = musicVenuesSectors?.querySelector("[data-music-venues-range]");
const harmonyVenueProjection = musicVenuesIndex?.querySelector("[data-harmony-venue-projection]");
const harmonyVenueLogo = harmonyVenueProjection?.querySelector("[data-harmony-venue-logo]");
const harmonyVenueName = harmonyVenueProjection?.querySelector("[data-harmony-venue-name]");
const harmonyVenueLocation = harmonyVenueProjection?.querySelector("[data-harmony-venue-location]");
const harmonyEnterVenue = harmonyVenueProjection?.querySelector("[data-harmony-enter-venue]");
const musicVenuesSectorSteps = musicVenuesSectors?.querySelectorAll("[data-music-venues-sector-step]");
const MUSIC_VENUE_SECTOR_SIZE = 8;
const HARMONY_SIGIL_MS = 160;
const HARMONY_PULSE_MS = 420;
const HARMONY_SETTLE_MS = 900 - HARMONY_SIGIL_MS;
const HARMONY_PULSE_END_Y = 477;
const HARMONY_NAMEPLATE_LAG_MS = 28;
const HARMONY_STUD_LIGHT_MS = 38;
// Stone positions on the approved 1672 × 941 Harbor artwork, in route order.
const musicVenueBeaconPoints = [[846, 478], [864, 481], [844, 485], [866, 515], [824, 548], [874, 583], [794, 618], [878, 650]];
let activeMusicVenueSector = 0;
let musicVenueConnectorFrame = 0;
let harmonyRegistryActivation = null;
let musicVenueSectorTransition = null;
let harmonyVenuePassage = null;
let harmonyVenueReturn = null;
let harmonyVenueSoloArrival = null;
const harmonyVenueSoloContexts = new WeakSet();
let musicVenueProjection = null;
let inspectedMusicVenueSlug = "";
let activeMusicVenueSearch = "";
let activeMusicVenueStateFilter = "";
let activeMusicVenueSort = "az";
let activeMusicVenueDetailSlug = "";
let activeMusicVenuePhotoHighlightsKey = "";
let musicVenueTabScrolls = new Map();
let pendingMusicVenueTabScroll = "";
let renderedMusicVenueDossierContext = null;
const musicVenueStateCodes = ["ME", "NH", "MA", "CT", "RI", "VT"];
const musicVenueStateAliases = {
  MAINE: "ME",
  "NEW HAMPSHIRE": "NH",
  MASSACHUSETTS: "MA",
  CONNECTICUT: "CT",
  "RHODE ISLAND": "RI",
  VERMONT: "VT",
};
const musicVenueSortOptions = [
  { value: "az", label: "A–Z" },
  { value: "events", label: "Most Events" },
  { value: "photos", label: "Most Photos" },
  { value: "newest", label: "Newest Added" },
];
const musicPeopleAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const musicPeopleCategoryFilters = [
  { value: "", label: "All" },
  { value: "performers", label: "Performers" },
  { value: "the fallen", label: "The Fallen" },
];
let activeMusicPeopleSearch = "";
let activeMusicPeopleLetterFilter = "";
let activeMusicPeopleCategoryFilter = "";
let activeMusicPeopleInstrumentFilter = "";
let activeLightboxCustomTiles = null;
let activeLightboxReturnContext = null;
const musicVenuePhotoHighlightsStates = new Map();

function retryMusicBandsIndexState() {
  musicBandsIndexLoaded = false;
  if (musicBandsIndexRequest) {
    return;
  }

  setMusicBandsIndexCollection(musicBandIndexRows, "loading");
  syncBandsIndex();
  requestMusicBandsIndexData();
}

function retryMusicPeopleIndexState() {
  const statusCheck = ["stalled", "bounded"].includes(musicPeopleIndexRecoveryState);
  if (musicPeopleIndexRequest || (musicPeopleIndexRetryAllowed === false && !statusCheck)) {
    return;
  }
  // Checking a stalled preparation is read-only; only the backend's explicit
  // error permission can authorize a new relationship preparation.
  const retryRelationships = !statusCheck && musicPeopleIndexRetryAllowed === true;
  musicPeopleIndexLoaded = false;

  setMusicPeopleIndexCollection(musicPeopleIndexLastGoodRows || [], "loading", false);
  renderMusicPeopleIndex({ shouldResetScroll: false });
  requestMusicPeopleIndexData({ retryRelationships });
}

function retryMusicShowsArchiveState() {
  musicShowsSetsLoaded = false;
  musicShowsIndexDataRequested = false;
  if (musicShowsSetsRequest) {
    return;
  }

  musicShowsSetsDataState = "loading";
  resetMusicShowsIndexRowsCache();
  renderMusicShowsArchive();
}

function retryMusicVenuesState() {
  if (musicVenuesRequest) {
    return;
  }

  const context = v3RouteContext;
  const source = getRouteFromUrl();
  const venueSlug = source.name === "music-venue-detail" ? normalizeMusicVenueSlugValue(source.venueSlug) : "";
  musicVenuesLoaded = false;
  musicVenuesDataState = "loading";
  renderMusicVenuesResults();
  requestMusicVenuesData().then((loaded) => {
    if (v3RouteContext !== context) return;
    const route = getRouteFromUrl();
    if (route.name === "music-venues") {
      renderMusicVenuesArchive();
    } else if (loaded && venueSlug) {
      hydrateMusicVenueDossier(context, venueSlug);
    }
  });
}

function getMusicV3StateOptions(scope, stateName, options = {}) {
  const stateOptions = { ...options, scope };
  const retryByScope = {
    musicBands: { label: "Retry Bands", onClick: retryMusicBandsIndexState },
    musicPeople: { label: "Retry People", onClick: retryMusicPeopleIndexState },
    musicShows: { label: "Retry Shows", onClick: retryMusicShowsArchiveState },
    musicVenues: { label: "Retry Venues", onClick: retryMusicVenuesState },
  };
  if (stateOptions.retry === true && stateName === "error" && retryByScope[scope]) {
    stateOptions.retry = retryByScope[scope];
  }
  return stateOptions;
}

function createMusicV3StateCard(stateName = "empty", scope = "music", options = {}) {
  const stateOptions = getMusicV3StateOptions(scope, stateName, options);
  if (stateName === "loading" && typeof createV3LoadingState === "function") {
    return createV3LoadingState(stateOptions);
  }
  if (stateName === "error" && typeof createV3ErrorState === "function") {
    return createV3ErrorState(stateOptions);
  }
  if (stateName === "empty" && typeof createV3EmptyState === "function") {
    return createV3EmptyState(stateOptions);
  }
  return createV3StateCard(stateName, stateOptions);
}

function renderMusicV3State(container, stateName = "empty", scope = "music", options = {}) {
  const stateOptions = getMusicV3StateOptions(scope, stateName, options);
  if (stateName === "loading" && typeof renderV3LoadingState === "function") {
    return renderV3LoadingState(container, stateOptions);
  }
  if (stateName === "error" && typeof renderV3ErrorState === "function") {
    return renderV3ErrorState(container, stateOptions);
  }
  if (stateName === "empty" && typeof renderV3EmptyState === "function") {
    return renderV3EmptyState(container, stateOptions);
  }
  return renderV3State(container, stateName, stateOptions);
}

function createMusicV3StateItem(stateName = "empty", scope = "music", options = {}) {
  const item = document.createElement(options.itemTag || "li");
  item.className = options.itemClass || "music-state-item";
  item.append(createMusicV3StateCard(stateName, scope, options));
  return item;
}

function getMusicRequestTimeoutMs(timeoutMs) {
  const baseTimeoutMs = Number.parseInt(timeoutMs, 10);
  const overrideMs = Number.parseInt(window.__V3_FRONTEND_REQUEST_TIMEOUT_MS__, 10);
  if (Number.isFinite(overrideMs) && overrideMs > 0) {
    return Math.max(50, Math.min(Number.isFinite(baseTimeoutMs) && baseTimeoutMs > 0 ? baseTimeoutMs : overrideMs, overrideMs));
  }
  return Number.isFinite(baseTimeoutMs) && baseTimeoutMs > 0 ? baseTimeoutMs : 0;
}

function createMusicRequestTimeoutError(label, timeoutMs) {
  const error = new Error(`${label || "Music request"} timed out after ${timeoutMs}ms`);
  error.name = "AbortError";
  return error;
}

function withMusicRequestTimeout(request, controller = null, timeoutMs = 0, label = "Music request") {
  const safeTimeoutMs = getMusicRequestTimeoutMs(timeoutMs);
  if (!request || !safeTimeoutMs || typeof window.setTimeout !== "function") {
    return request;
  }

  let timeoutId = 0;
  const timeoutRequest = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      if (controller && typeof controller.abort === "function" && !controller.signal?.aborted) {
        controller.abort();
      }
      reject(createMusicRequestTimeoutError(label, safeTimeoutMs));
    }, safeTimeoutMs);
  });

  return Promise.race([request, timeoutRequest]).finally(() => {
    if (timeoutId) {
      window.clearTimeout(timeoutId);
    }
  });
}

const musicPayloadRowKeys = ["data", "rows", "items", "results", "records", "bands", "shows", "people", "venues"];
const musicPayloadCountKeys = ["total", "count", "totalCount", "total_count", "returnedCount", "returned_count"];

function isMusicPayloadObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isMusicExplicitZeroCount(value) {
  if (value === null || typeof value === "undefined" || value === "") {
    return false;
  }
  const numericValue = Number.parseInt(value, 10);
  return Number.isFinite(numericValue) && numericValue === 0;
}

function getMusicPayloadCountValues(payload) {
  const countSources = [
    payload,
    payload?.source,
    payload?.meta,
    payload?.meta?.pagination,
    payload?.source?.meta,
    payload?.source?.meta?.pagination,
  ].filter(isMusicPayloadObject);
  return countSources.flatMap((source) => musicPayloadCountKeys.map((key) => source[key]));
}

function getMusicPayloadArrayFields(payload, rowKeys = musicPayloadRowKeys) {
  if (Array.isArray(payload)) {
    return [payload];
  }
  if (!isMusicPayloadObject(payload)) {
    return [];
  }

  const fields = [];
  const containers = [payload, payload.source].filter(isMusicPayloadObject);
  containers.forEach((container) => {
    rowKeys.forEach((key) => {
      const candidate = container[key];
      if (Array.isArray(candidate)) {
        fields.push(candidate);
      } else if (isMusicPayloadObject(candidate)) {
        rowKeys.forEach((nestedKey) => {
          if (Array.isArray(candidate[nestedKey])) {
            fields.push(candidate[nestedKey]);
          }
        });
      }
    });
  });
  return fields;
}

function hasMusicExplicitEmptyPayload(payload, rowKeys = musicPayloadRowKeys) {
  const payloads = Array.isArray(payload) ? payload : [payload];
  if (Array.isArray(payload) && payload.length === 0) {
    return true;
  }

  return payloads.some((payloadItem) => {
    if (getMusicPayloadCountValues(payloadItem).some(isMusicExplicitZeroCount)) {
      return true;
    }
    const arrayFields = getMusicPayloadArrayFields(payloadItem, rowKeys);
    return arrayFields.length > 0 && arrayFields.every((field) => field.length === 0);
  });
}

function appendMusicV3StateAction(stateCard, label, onClick) {
  if (!stateCard || typeof onClick !== "function") {
    return null;
  }
  const body = stateCard.querySelector(".v3-state-copy") || stateCard;
  let actions = body.querySelector(".v3-state-actions");
  if (!actions) {
    actions = document.createElement("span");
    actions.className = "v3-state-actions";
    body.append(actions);
  }

  const action = document.createElement("button");
  action.className = "v3-state-action";
  action.type = "button";
  action.textContent = label;
  action.addEventListener("click", onClick);
  actions.append(action);
  return action;
}

function isUnknownMusicBandRecord(band) {
  return Boolean(band?.isUnknownArchiveRecord);
}

function normalizeBandsView(viewName) {
  return viewName === "search" ? "search" : "list";
}

function getBandsRouteUrl(viewName = activeBandsView) {
  return routePaths.musicBands + (normalizeBandsView(viewName) === "search" ? "?view=search" : "");
}

function getBandId(band) {
  return band && typeof band.bandId === "string" ? band.bandId.trim() : "";
}

function getBandRouteUrl(bandId) {
  return `${routePaths.musicBands}/${encodeURIComponent(String(bandId || "").trim())}`;
}

function getBandSetsRouteUrl(bandId) {
  return `${getBandRouteUrl(bandId)}/sets`;
}

function normalizeMusicPersonId(personId) {
  return String(personId || "").trim().toLowerCase();
}

function getMusicPersonRouteUrl(personId) {
  const normalizedPersonId = normalizeMusicPersonId(personId) || musicPersonDetailPlaceholder.personId;
  return `${routePaths.musicPeople}/${encodeURIComponent(normalizedPersonId)}`;
}

function isMusicPersonRouteAmbiguous(personId) {
  const id = normalizeMusicPersonId(personId);
  const exact = getMusicPeopleIndexCollection().filter(row => normalizeMusicPersonId(row.backend_record?.person_id ?? row.person_id) === id);
  if (exact.length) return exact.length !== 1;
  return new Set(getMusicPeopleIndexCollection().filter(row => getMusicPersonArchiveCacheKeys(row).includes(id))
    .map(row => normalizeMusicPersonId(row.backend_record?.person_id ?? row.person_id)).filter(Boolean)).size > 1;
}

function findMusicPersonById(personId) {
  const id = normalizeMusicPersonId(personId);
  const rows = getMusicPeopleIndexCollection();
  const stable = rows.filter(row => normalizeMusicPersonId(row.backend_record?.person_id ?? row.person_id) === id);
  if (stable.length === 1) return stable[0];
  const matches = rows.filter(row => getMusicPersonArchiveCacheKeys(row).includes(id));
  return matches.length === 1 ? matches[0] : null;
}

function createMusicPersonDetailStateData(stateName, personId) {
  const normalizedPersonId = normalizeMusicPersonId(personId) || "unknown-person";
  const person = findMusicPersonById(normalizedPersonId);
  const stateCopy = musicPersonDetailStateCopy[stateName] || musicPersonDetailStateCopy.error;
  return {
    state: stateName,
    personId: normalizedPersonId,
    name: person ? person.name.toUpperCase() : "PERSON ARCHIVE",
    title: stateCopy.title,
    copy: stateCopy.copy,
  };
}

function getMusicPersonDetailData(personId) {
  const id = normalizeMusicPersonId(personId);
  const indexed = findMusicPersonById(id);
  const cached = getCachedMusicPersonDetailArchiveRow(id);
  const source = indexed ? { ...cached, ...indexed,
    backend_record: { ...(cached?.backend_record || cached), ...(indexed.backend_record || indexed) } } : cached;
  if (source) return isPublicMusicPeopleIndexRow(normalizeMusicPeopleIndexRow(source))
    ? getMusicPersonDetailViewData(source, id) : createMusicPersonDetailStateData("empty", id);
  const state = musicPersonDetailArchiveStates.get(id);
  if (state === "error" || (!musicPeopleIndexRequest && musicPeopleIndexDataState === "error" && state !== "loading"))
    return createMusicPersonDetailStateData("error", id);
  if (state === "loading" || (state === "preparing" && musicPeopleIndexDataState !== "error" && !musicPeopleIndexLoaded) || musicPeopleIndexRequest || ["idle", "loading"].includes(musicPeopleIndexDataState))
    return createMusicPersonDetailStateData("loading", id);
  return createMusicPersonDetailStateData("empty", id);
}

function findBandById(bandId) {
  const currentV3 = ['music','music-bands','band-detail'].includes(getRouteFromUrl().name);
  if (currentV3 && (!musicBandsIndexLoaded || musicBandsIndex?.dataset.bandsDataState !== 'live')) return null;
  const normalizedBandId = String(bandId || "").trim().toLowerCase();
  if (!normalizedBandId) {
    return null;
  }

  const liveBand = getMusicBandsIndexCollection().find((band) => {
    const bandKeys = [
      getBandId(band),
      band?.band_id,
      band?.id,
      band?.slug,
    ];
    return bandKeys.some((key) => String(key || "").trim().toLowerCase() === normalizedBandId);
  });

  return liveBand || (currentV3 ? null : getMockRecordById("musicBands", bandId, ["bandId", "id", "slug", "band_id"])) || null;
}

function createUnknownBand(bandId) {
  const safeBandId = String(bandId || "unknown-band").trim() || "unknown-band";
  return {
    isUnknownArchiveRecord: true,
    bandId: safeBandId,
    name: safeBandId,
    region: "Pending Index",
    status: "Placeholder Detail",
    statusKey: "needs",
    albums: 0,
    thumb: "ID",
    general: {
      name: safeBandId,
      logo_url: "",
      tags: [],
    },
    personnel: {
      members: [],
      past_members: [],
    },
    stats: {
      region: "Pending Index",
      location: "",
      state: "",
      totalPhotos: 0,
      archived_sets: 0,
      total_sets: 0,
    },
  };
}

function getMusicBandDetailStateName() {
  const dataState = musicBandsIndex?.dataset.bandsDataState || "";
  if (!musicBandsIndexLoaded && (musicBandsIndexRequest || (typeof fetch === "function" && dataState !== "error"))) {
    return "loading";
  }
  return dataState === "error" ? "error" : "empty";
}

function getMusicSetArchiveStateName() {
  if (!musicShowsSetsLoaded && (musicShowsSetsRequest || (typeof fetch === "function" && musicShowsSetsDataState !== "error"))) {
    return "loading";
  }
  return musicShowsSetsDataState === "error" && !musicShowsSetsLoaded ? "error" : "empty";
}

function createMusicSetRouteStateCard(stateName = "empty", options = {}) {
  const normalizedStateName = stateName === "loading" || stateName === "error" ? stateName : "empty";
  const isLoading = normalizedStateName === "loading";
  const isError = normalizedStateName === "error";
  const detail = [
    options.bandId ? `Band: ${options.bandId}` : "",
    options.setCode ? `Set: ${options.setCode}` : "",
  ].filter(Boolean);
  const stateCard = createMusicV3StateCard(normalizedStateName, options.scope || "musicShows", {
    title: isLoading
      ? "Loading Set Archive"
      : isError
        ? "Unable To Load Archive Data"
        : "Archive Route Not Found",
    text: isLoading
      ? "Checking band and set archive records."
      : isError
        ? "Unable to load archive data."
        : "No matching band or set archive could be found.",
    detail,
    retry: isError,
  });
  appendMusicV3StateAction(stateCard, "Back to Bands", () => navigateToRoute(routePaths.musicBands));
  appendMusicV3StateAction(stateCard, "Back to Music", () => navigateToRoute(routePaths.music));
  return stateCard;
}

function renderMusicSetRouteState(stateName = "empty", options = {}) {
  if (!setsArchive) {
    return;
  }

  activeMusicBand = options.band && !isUnknownMusicBandRecord(options.band) ? options.band : null;
  const normalizedStateName = stateName === "loading" || stateName === "error" ? stateName : "empty";
  if (setsArchiveBand) {
    setsArchiveBand.textContent = options.bandLabel || options.bandId || "Music Archive";
  }
  if (setsArchiveSummary) {
    setsArchiveSummary.textContent = normalizedStateName === "loading" ? "LOADING" : "ROUTE UNAVAILABLE";
  }
  if (setsList) {
    const item = document.createElement("li");
    item.className = "sets-list-empty";
    item.append(createMusicSetRouteStateCard(normalizedStateName, options));
    setsList.replaceChildren(item);
  }

  setBandsIndexVisible(false);
  setPeopleIndexVisible(false);
  setMusicVenueIndexVisible(false);
  setMusicActivityPanelVisible(false);
  setMusicPersonDetailVisible(false);
  setMusicShowDetailVisible(false);
  setVenueDetailVisible(false);
  setBandDetailVisible(false);
  setSetGalleryVisible(false);
  setSetDetailVisible(false);
  setSetsArchiveVisible(true);
  setCurrentView(options.currentView || "Sets Archive");
  if (musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function createBandDetailStateListItem(stateName, bandId, options = {}) {
  const item = document.createElement("li");
  item.className = "band-member band-member--state";
  item.append(createMusicV3StateCard(stateName, "musicBands", {
    small: true,
    title: options.title,
    text: options.text,
    detail: bandId ? `Band: ${bandId}` : "",
    retry: options.retry,
  }));
  return item;
}

function renderBandDetailState(stateName = "empty", bandId = "") {
  cancelBandPersonnelLookup();
  bandPersonnelSession = null;
  const personnelNotice = bandDetail?.querySelector("[data-band-personnel-link-state]");
  if (personnelNotice) personnelNotice.textContent = "";
  clearBandIdentityReveal();
  if (!bandDetail) {
    return;
  }

  bandDetailViewSets?.remove();
  renderBandCapturedSetsState(stateName === "loading" ? "loading" : "unavailable");
  cancelBandCapturedSetInteraction();
  bandCapturedSetsSession?.events.abort();
  bandCapturedSetsSession = null;
  clearBandDetailPhotograph();
  const normalizedBandId = String(bandId || "").trim();
  const isLoading = stateName === "loading";
  const isError = stateName === "error";
  const title = isLoading
    ? "Loading Band Archive"
    : isError
      ? "Unable To Load Archive Data"
      : "Archive Record Unavailable";
  const text = isLoading
    ? "Archive band records are being prepared."
    : isError
      ? "Unable to load archive data."
      : "No matching archive record was found.";

  activeMusicBand = null;
  syncBandContentBand(normalizedBandId);
  const lastSeen = bandDetail.querySelector("[data-band-identity-last-seen] dd");
  if (lastSeen) lastSeen.textContent = isLoading ? "Loading" : "Not available";
  setBandDetailLogo("", title);
  if (bandDetailLogoName) {
    bandDetailLogoName.textContent = title;
  }
  if (bandDetailName) {
    bandDetailName.textContent = title;
  }
  if (bandDetailRegion) {
    bandDetailRegion.textContent = isLoading ? "Loading" : "Unavailable";
  }
  if (bandDetailTags) {
    bandDetailTags.textContent = normalizedBandId;
    bandDetailTags.hidden = !normalizedBandId;
  }
  if (bandDetailStatus) {
    bandDetailStatus.className = "band-detail-tag band-detail-tag--needs";
    bandDetailStatus.textContent = isLoading ? "Loading" : "Unavailable";
  }
  if (bandDetailLocation) {
    bandDetailLocation.textContent = text;
  }
  if (bandDetailCompletionValue) {
    bandDetailCompletionValue.textContent = isLoading ? "Loading" : "Not available";
  }
  if (bandDetailProgressFill) {
    bandDetailProgressFill.style.width = "0%";
    const progress = bandDetailProgressFill.closest(".band-detail-progress");
    progress.hidden = true;
    progress.removeAttribute("aria-valuenow");
  }
  [
    bandDetailYearsCovered,
    bandDetailMostActiveYear,
    bandDetailTotalPhotos,
    bandDetailContributors,
    bandDetailSetsCaptured,
    bandDetailDataStatus,
    bandDetailLatestSeen,
    bandDetailLifecycleStatus,
    bandDetailLastUpdated,
  ].forEach((element) => {
    if (element) {
      element.textContent = element === bandDetailContributors ? String(MUSIC_CONTRIBUTOR_DISPLAY_COUNT) : isLoading ? "Loading" : "Unavailable";
    }
  });
  if (bandDetailViewSets) {
    bandDetailViewSets.disabled = true;
    bandDetailViewSets.setAttribute("aria-disabled", "true");
  }
  if (bandDetailCoreMembers) {
    bandDetailCoreMembers.replaceChildren(createBandDetailStateListItem(stateName, normalizedBandId, {
      title,
      text,
      retry: isError,
    }));
  }
  if (bandDetailPastMembers) {
    bandDetailPastMembers.replaceChildren(createBandDetailStateListItem("empty", normalizedBandId, {
      text: "No member records are available for this route.",
    }));
  }

  setBandsIndexVisible(false);
  bandDetail.removeAttribute("data-band-detail-placeholder");
  setBandDetailVisible(true);
  setCurrentView("Band Detail");
  if (bandDetailContent && !v3RouteContext.pending) {
    bandDetailContent.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function showBandDetailRoute(bandId, options = {}) {
  const normalizedBandId = String(bandId || "").trim();
  const band = findBandById(normalizedBandId);
  if (band) {
    // The Shell has already prepared this exact record for the measured handoff.
    if (bandRecordOpening?.prepared && bandRecordOpening.bandId === normalizedBandId) {
      // Adopt the destination entry after Shell promotes the already-prepared handoff.
      if (bandIdentityReveal?.entry === bandRecordOpening) bandIdentityReveal.entry = v3RouteContext.entry;
      setBandsIndexVisible(false);
      setBandDetailVisible(true);
      setCurrentView("Band Detail");
    } else {
      showBandDetail(band);
    }
    return;
  }

  const stateName = getMusicBandDetailStateName();
  renderBandDetailState(stateName, normalizedBandId);
  if (!options.skipDataRequest && stateName === "loading") {
    const request = musicBandsIndexRequest || requestMusicBandsIndexData();
    request.then(() => {
      const route = getRouteFromUrl();
      if (route.name !== "band-detail" || String(route.bandId || "").toLowerCase() !== normalizedBandId.toLowerCase()) {
        return;
      }
      showBandDetailRoute(route.bandId, { skipDataRequest: true });
    });
  }
}

function normalizeSetCode(setCode) {
  return String(setCode || "").trim().toLowerCase();
}

function getSetCodeFromDateValue(dateValue) {
  const parsedDate = parseMusicShowDate(dateValue);
  if (!parsedDate) {
    return "";
  }

  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const year = String(parsedDate.getFullYear()).slice(-2);
  return `${month}${day}${year}`;
}

function getSetCode(row, fallbackIndex = 0) {
  if (!row || !row.dataset) {
    return "";
  }

  return normalizeSetCode(
    row.dataset.setCode ||
    getSetCodeFromDateValue(row.dataset.setRawDate || row.dataset.setDate) ||
    String(fallbackIndex + 1).padStart(6, "0")
  );
}

function hydrateSetRouteMetadata() {
  getSetsRows().forEach((row, index) => {
    const setCode = normalizeSetCode(
      getSetCodeFromDateValue(row.dataset.setRawDate || row.dataset.setDate) ||
      row.dataset.setCode ||
      mockSetCodes[index]
    );
    if (setCode) {
      row.dataset.setCode = setCode;
    }
  });
}

function getSetRouteUrl(bandId, setCode) {
  return `${getBandRouteUrl(bandId)}/${encodeURIComponent(normalizeSetCode(setCode))}`;
}

function findSetRowByCode(setCode) {
  const normalizedSetCode = normalizeSetCode(setCode);
  return getSetsRows().find((row, index) => getSetCode(row, index) === normalizedSetCode) || null;
}

function findSetDataByCode(setCode, band = activeMusicBand) {
  const normalizedSetCode = normalizeSetCode(setCode);
  if (!normalizedSetCode) {
    return null;
  }

  return getSetsArchiveRowsForBand(band)
    .find((show) => normalizeSetCode(show?.setCode) === normalizedSetCode) || null;
}

function createUnknownSetRow(setCode) {
  const safeSetCode = normalizeSetCode(setCode) || "unknown-set";
  return {
    dataset: {
      setCode: safeSetCode,
      setYear: "Pending",
      setDate: safeSetCode.toUpperCase(),
      setTitle: `Set ${safeSetCode}`,
      setLocation: "Pending Index",
      setPhotos: "0",
      setContributors: "0",
      setComplete: "0%",
      setThumb: activeMusicBand ? activeMusicBand.thumb : "SET",
    },
  };
}

function normalizeBandsReturnUrl(url) {
  const route = getRouteFromUrl(url || getBandsRouteUrl("radar"));
  return route.name === "music-bands" ? route.canonicalUrl : getBandsRouteUrl("radar");
}

function getActiveBandsReturnUrl() {
  const route = getRouteFromUrl();
  if (route.name === "music-bands") {
    return route.canonicalUrl;
  }
  return normalizeBandsReturnUrl(bandsIndexReturnUrl || getBandsRouteUrl(activeBandsView));
}

function navigateToBandDetail(band, source = null) {
  const bandId = getBandId(band);
  if (!bandId || bandRecordOpening) {
    return;
  }

  const returnUrl = getActiveBandsReturnUrl();
  bandsIndexReturnUrl = returnUrl;
  const options = { historyState: { returnUrl, fromBandsIndex: true } };
  if (beginBandRecordOpening(band, source, options)) return;
  navigateToRoute(getBandRouteUrl(bandId), options);
}

function returnToBandsIndexRoute() {
  const historyState = window.history.state || {};
  const returnUrl = normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl);
  bandsIndexReturnUrl = returnUrl;
  if (getRouteFromUrl().name === "band-detail" && historyState.returnUrl && historyState.fromBandsIndex) {
    window.history.back();
    return;
  }
  navigateToRoute(returnUrl, { navigationDirection: "back", shouldFocusBandsView: true });
}

function getBandCapturedSetConduitSource(row, target, requestedAlbumId = "") {
  const session = bandCapturedSetsSession, route = getRouteFromUrl();
  if (!session || route.name !== "band-detail" || musicShowsSetsDataState !== "live"
    || musicBandsIndex?.dataset.bandsDataState !== "live" || session.source !== musicShowsSetsCollection
    || session.entry !== v3RouteContext.entry || session.bandId !== route.bandId || getBandId(activeMusicBand) !== route.bandId
    || bandContentState.active !== "sets" || bandContentState.transition || !row?.isConnected || row.disabled
    || !row.classList.contains("band-captured-set-row") || session.list.children[session.selected]?.firstElementChild !== row
    || row.closest('[hidden],[inert],[aria-hidden="true"]')) return null;
  const show = session.rows[session.selected], code = normalizeSetCode(show?.setCode);
  if (target?.name !== "set-detail" || target.bandId !== session.bandId || target.setCode !== code
    || row.dataset.setCode !== code || target.canonicalUrl !== getSetRouteUrl(session.bandId, code)) return null;
  const album = getMusicShowAlbumForBand(show, activeMusicBand, code), albumId = getMusicShowAlbumPreviewAlbumId(album);
  if (!albumId || String(album?.status || "").toLowerCase() !== "resolved"
    || getMusicShowAlbumSetRoute(show, album) !== target.canonicalUrl) return null;
  const matches = new Set(getMusicShowSmugAlbums(show).filter(item => String(item.status || "").toLowerCase() === "resolved"
    && getMusicShowAlbumSetRoute(show, item) === target.canonicalUrl).map(getMusicShowAlbumPreviewAlbumId).filter(Boolean));
  if (matches.size !== 1 || !matches.has(albumId) || (requestedAlbumId && requestedAlbumId !== albumId)) return null;
  const viewport = row.closest("[data-band-detail-viewport]"), art = row.querySelector(".band-captured-set-art");
  if (!viewport || viewport.hidden || viewport.inert || !art || !bandDetailContent.contains(row)) return null;
  return { viewport, content: bandDetailContent, art, albumId };
}

function navigateToSetDetail(row, event) {
  const setCode = getSetCode(row, getSetsRows().indexOf(row));
  const bandId = getBandId(activeMusicBand) || getRouteFromUrl().bandId;
  if (!bandId || !setCode) {
    return;
  }

  const historyState = window.history.state || {};
  const returnUrl = normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl);
  const setsArchiveUrl = getBandSetsRouteUrl(bandId);
  const fromBandCapturedSets = getRouteFromUrl().name === 'band-detail' && row.classList?.contains('band-captured-set-row') === true;
  if (fromBandCapturedSets) {
    window.history.replaceState({ ...historyState, bandCapturedSets: {
      bandId, index: bandCapturedSetsSession?.selected || 0, setCode, scrollTop: bandDetailContent.scrollTop,
    } }, '', window.location.href);
  }
  bandsIndexReturnUrl = returnUrl;
  const relationship = fromBandCapturedSets ? beginArchiveRelationshipAnalytics(event, "music", "band", "set", () => ({
    source_content_id: musicBandsIndex?.dataset.bandsDataState === "live" ? activeMusicBand?.backend_record?.band_id : undefined,
  })) : null;
  stageArchiveRelationshipAnalytics(relationship, getSetRouteUrl(bandId, setCode));
  stageArchiveGalleryAnalytics(event, "music", getSetRouteUrl(bandId, setCode));
  const destination = getSetRouteUrl(bandId, setCode);
  const conduitSource = fromBandCapturedSets ? getBandCapturedSetConduitSource(row, getRouteFromUrl(destination)) : null;
  navigateToRoute(destination, {
    dataConduitIntent: conduitSource ? createShellDataConduitIntent(event, row, destination, conduitSource.albumId) : null,
    historyState: {
      bandUrl: getBandRouteUrl(bandId),
      setsArchiveUrl,
      returnUrl,
      fromSetsArchive: !fromBandCapturedSets,
      fromBandCapturedSets,
      fromBandsIndex: Boolean(historyState.fromBandsIndex),
    },
  });
}

function navigateToBandSetsArchive() {
  const bandId = getBandId(activeMusicBand) || getRouteFromUrl().bandId;
  if (!bandId) {
    showSetsArchive();
    return;
  }

  const historyState = window.history.state || {};
  const returnUrl = normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl);
  bandsIndexReturnUrl = returnUrl;
  navigateToRoute(getBandSetsRouteUrl(bandId), {
    historyState: {
      bandUrl: getBandRouteUrl(bandId),
      returnUrl,
      fromBandDetail: true,
      fromBandsIndex: Boolean(historyState.fromBandsIndex),
    },
  });
}

function returnToBandDetailRoute() {
  const historyState = window.history.state || {};
  const route = getRouteFromUrl();
  const bandId = route.bandId || getBandId(activeMusicBand);
  if (!bandId) {
    returnToBandsIndexRoute();
    return;
  }

  const bandUrl = historyState.bandUrl || getBandRouteUrl(bandId);
  if (returnToCapturedBandDetail(route, historyState)) return;
  const setsArchiveUrl = historyState.setsArchiveUrl || getBandSetsRouteUrl(bandId);
  if (route.name === "set-detail" && historyState.setsArchiveUrl && historyState.fromSetsArchive) {
    window.history.back();
    return;
  }
  if (route.name === "set-detail") {
    navigateToRoute(setsArchiveUrl, { navigationDirection: "back",
      historyState: {
        bandUrl,
        returnUrl: normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl),
        fromBandDetail: true,
        fromBandsIndex: Boolean(historyState.fromBandsIndex),
      },
    });
    return;
  }

  navigateToRoute(bandUrl, { navigationDirection: "back",
    historyState: {
      returnUrl: normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl),
      fromBandsIndex: Boolean(historyState.fromBandsIndex),
    },
  });
}

function showSetGalleryRoute(row, options = {}) {
  if (!row || !setGallery) {
    return;
  }

  if (setDossierVisit?.context === v3RouteContext && setDossierVisit.album === getSetAlbumId(row)) {
    updateSetGalleryFromRow(row); return;
  }
  setGalleryBack?.setAttribute('aria-label', window.history.state?.fromBandCapturedSets ? 'Back to Band Detail' : 'Back to Sets Archive');
  updateSetsFeaturedFromRow(row);
  updateSetGalleryFromRow(row);
  setGalleryViewMode("grid");
  setBandsIndexVisible(false);
  setBandDetailVisible(false);
  setSetDetailVisible(false);
  setSetsArchiveVisible(false);
  setSetGalleryVisible(true);
  flushArchiveAnalytics();
  setGalleryModeVisible(false);
  const tiles = getCurrentGalleryPhotoTiles();
  if (!activeGalleryPhoto && tiles[0]) selectGalleryPhoto(tiles[0]);
  setCurrentView(row.dataset.setTitle || "Set Detail");
  if (options.shouldScroll !== false && musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function showSetDetailRoute(band, setCode, options = {}) {
  if (!band) {
    return;
  }

  const selectedSetCode = normalizeSetCode(setCode);
  if (isUnknownMusicBandRecord(band)) {
    const stateName = getMusicBandDetailStateName();
    const requestedBandId = getBandId(band);
    renderMusicSetRouteState(stateName, {
      band,
      bandId: requestedBandId,
      setCode: selectedSetCode,
      scope: "musicBands",
      currentView: "Set Detail",
    });
    if (!options.skipDataRequest && stateName === "loading") {
      const request = musicBandsIndexRequest || requestMusicBandsIndexData();
      request.then(() => {
        const route = getRouteFromUrl();
        if (
          route.name !== "set-detail" ||
          String(route.bandId || "").toLowerCase() !== requestedBandId.toLowerCase()
        ) {
          return;
        }
        showSetDetailRoute(findBandById(route.bandId) || createUnknownBand(route.bandId), route.setCode, { skipDataRequest: true });
      });
    }
    return;
  }

  activeMusicBand = band;
  if (!musicShowsSetsLoaded && musicShowsSetsDataState !== "empty" && musicShowsSetsDataState !== "error") {
    renderMusicSetRouteState("loading", {
      band,
      bandId: getBandId(band),
      bandLabel: band.name,
      setCode: selectedSetCode,
      scope: "musicShows",
      currentView: "Set Detail",
    });
    if (!options.skipDataRequest) {
      requestMusicShowsSetsData().then(() => {
        const route = getRouteFromUrl();
        if (
          route.name !== "set-detail" ||
          String(route.bandId || "").toLowerCase() !== String(getBandId(band) || "").toLowerCase()
        ) {
          return;
        }
        showSetDetailRoute(band, route.setCode, { skipDataRequest: true });
      });
    }
    return;
  }

  const archiveRows = getSetsArchiveRowsForBand(band);
  const matchingSet = archiveRows.find((show) => normalizeSetCode(show?.setCode) === selectedSetCode) || null;
  if (!matchingSet) {
    renderMusicSetRouteState(getMusicSetArchiveStateName(), {
      band,
      bandId: getBandId(band),
      bandLabel: band.name,
      setCode: selectedSetCode,
      scope: "musicShows",
      currentView: "Set Detail",
    });
    return;
  }

  renderSetsArchiveRows(archiveRows, { selectedSetCode });
  showSetGalleryRoute(findSetRowByCode(selectedSetCode), { shouldScroll: false });
  if (!options.skipDataRequest && musicShowsSetsDataState !== "live") {
    requestMusicShowsSetsData().then(() => {
      const route = getRouteFromUrl();
      if (
        route.name !== "set-detail" ||
      String(route.bandId || "").toLowerCase() !== String(getBandId(band) || "").toLowerCase()
    ) {
      return;
    }

      const currentSetCode = normalizeSetCode(route.setCode || selectedSetCode);
      showSetDetailRoute(band, currentSetCode, { skipDataRequest: true });
    });
  }
}

function showSetsArchiveRoute(band, options = {}) {
  if (!band) {
    return;
  }
  if (isUnknownMusicBandRecord(band)) {
    const stateName = getMusicBandDetailStateName();
    const requestedBandId = getBandId(band);
    renderMusicSetRouteState(stateName, {
      band,
      bandId: requestedBandId,
      scope: "musicBands",
      currentView: "Sets Archive",
    });
    if (!options.skipDataRequest && stateName === "loading") {
      const request = musicBandsIndexRequest || requestMusicBandsIndexData();
      request.then(() => {
        const route = getRouteFromUrl();
        if (
          route.name !== "sets-archive" ||
          String(route.bandId || "").toLowerCase() !== requestedBandId.toLowerCase()
        ) {
          return;
        }
        showSetsArchiveRoute(findBandById(route.bandId) || createUnknownBand(route.bandId), { skipDataRequest: true });
      });
    }
    return;
  }

  showBandDetail(band);
  showSetsArchive({ shouldScroll: false });
}

function getMusicBandsIndexCollection() {
  return Array.isArray(musicBandsIndexCollection) ? musicBandsIndexCollection : [];
}

function setMusicBandsIndexCollection(rows, stateName = "fallback") {
  musicBandsIndexCollection = Array.isArray(rows) ? rows : getMockCollection("musicBands", { clone: false });
  if (stateName !== "loading" && typeof mockCollections !== "undefined") {
    mockCollections.musicBands = musicBandsIndexCollection;
  }
  if (musicBandsIndex) {
    musicBandsIndex.dataset.bandsDataState = stateName;
    musicBandsIndex.setAttribute("aria-busy", String(stateName === "loading"));
  }
}

function formatBandIndexNumber(value, fallback = "0") {
  const numericValue = Number(value);
  if (Number.isFinite(numericValue)) {
    return numericValue.toLocaleString();
  }

  return String(fallback);
}

function getBandIndexNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

function createBandSlug(value) {
  const slug = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "unknown-band";
}

function getBandInitials(name) {
  const initials = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return initials || "ID";
}

function getBandArchiveStatus(archivedSets, totalSets) {
  const archivedCount = getBandIndexNumber(archivedSets);
  const totalCount = getBandIndexNumber(totalSets);

  if (archivedCount === null || totalCount === null) {
    return { label: "Archive Pending", key: "neutral" };
  }
  if (archivedCount === 0) {
    return { label: "Needs Work", key: "needs" };
  }
  if (archivedCount > 0 && archivedCount < totalCount) {
    return { label: "Partial", key: "partial" };
  }
  if (archivedCount === totalCount && archivedCount > 0) {
    return { label: "Complete", key: "complete" };
  }

  return { label: "Archive Pending", key: "neutral" };
}

function formatBandDetailNumber(value, fallback = "0") {
  return formatBandIndexNumber(value, fallback);
}

function getBandDetailObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function getBandDetailGeneral(band) {
  return getBandDetailObject(band?.general);
}

function getBandDetailStats(band) {
  return getBandDetailObject(band?.stats);
}

function getBandDetailPersonnel(band) {
  return getBandDetailObject(band?.personnel);
}

function getBandDetailName(band) {
  const general = getBandDetailGeneral(band);
  return String(general.name || band?.name || band?.band || band?.title || "Band Detail").trim() || "Band Detail";
}

function getBandDetailLogoUrl(band, general = getBandDetailGeneral(band)) {
  return String(general.logo_url || band?.logoUrl || band?.logo_url || band?.logo || band?.image_url || "").trim();
}

function getBandDetailTags(general) {
  const sourceTags = general?.tags;
  const tags = Array.isArray(sourceTags)
    ? sourceTags
    : String(sourceTags || "")
        .split(/[,|]/)
        .map((tag) => tag.trim());

  return tags
    .map((tag) => String(tag || "").trim())
    .filter(Boolean);
}

function getBandDetailLocation(stats, band) {
  const locationParts = [
    stats.location || band?.location,
    stats.state || band?.state,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean);

  return locationParts.length > 0 ? locationParts.join(", ") : "Location Pending";
}

function getBandDetailCount(...values) {
  for (const value of values) {
    const numericValue = getBandIndexNumber(value);
    if (numericValue !== null) {
      return numericValue;
    }
  }

  return 0;
}

function getBandDetailTextCandidate(...values) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text && !["null", "undefined", "n/a"].includes(text.toLowerCase())) {
      return text;
    }
  }

  return "";
}

function formatBandDetailLabelText(value, fallback = "Pending") {
  const text = getBandDetailTextCandidate(value);
  if (!text) {
    return fallback;
  }

  return text
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getBandDetailYearCandidate(...values) {
  for (const value of values) {
    const text = getBandDetailTextCandidate(value);
    const match = text.match(/\b(19|20)\d{2}\b/);
    if (match) {
      return match[0];
    }
  }

  return "";
}

// SmugMug timestamps are instants; archive readouts use Eastern time, including DST.
// Date-only and unzoned camera values retain their supplied calendar day.
const musicArchiveTimestampDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
});
function getMusicArchiveTimestampDateParts(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) return null;
  const time = Date.parse(text);
  if (!Number.isFinite(time)) return null;
  const parts = Object.fromEntries(musicArchiveTimestampDateFormatter.formatToParts(new Date(time))
    .filter(part => ['year', 'month', 'day'].includes(part.type))
    .map(part => [part.type, Number(part.value)]));
  return { ...parts, time };
}

function formatBandDetailCompactDate(value, fallback = "Pending") {
  const text = getBandDetailTextCandidate(value);
  if (!text) {
    return fallback;
  }

  const timestampDate = getMusicArchiveTimestampDateParts(text);
  const calendarDate = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (timestampDate) return formatMusicPersonArchiveDateParts(timestampDate) || fallback;
  if (calendarDate) return formatMusicPersonArchiveDateParts({ year: Number(calendarDate[1]), month: Number(calendarDate[2]), day: Number(calendarDate[3]) }) || fallback;

  const numericMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (numericMatch) {
    const month = numericMatch[1].padStart(2, "0");
    const day = numericMatch[2].padStart(2, "0");
    const year = numericMatch[3].length === 2 ? `20${numericMatch[3]}` : numericMatch[3];
    return `${month}/${day}/${year}`;
  }

  const parsedDate = new Date(text);
  if (Number.isNaN(parsedDate.getTime())) {
    return fallback;
  }

  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const year = String(parsedDate.getFullYear());
  return `${month}/${day}/${year}`;
}

function getBandDetailYearsCovered(stats, band) {
  const directYearsCovered = getBandDetailTextCandidate(
    stats.years_covered,
    stats.yearsCovered,
    band.years_covered,
    band.yearsCovered
  );
  if (directYearsCovered) {
    return directYearsCovered;
  }

  const firstYear = getBandDetailYearCandidate(
    stats.first_year,
    stats.firstYear,
    stats.first_seen,
    stats.firstSeen,
    band.first_year,
    band.firstYear,
    band.first_seen,
    band.firstSeen
  );
  const latestYear = getBandDetailYearCandidate(
    stats.latest_year,
    stats.latestYear,
    stats.latest_seen,
    stats.latestSeen,
    band.latest_year,
    band.latestYear,
    band.latest_seen,
    band.latestSeen
  );

  if (firstYear && latestYear) {
    return firstYear === latestYear ? firstYear : `${firstYear}\u2013${latestYear}`;
  }

  // TODO: Replace this placeholder when the bands payload exposes first/latest captured years.
  return "Pending";
}

function getBandDetailMostActiveYear(stats, band) {
  const mostActiveYear = getBandDetailYearCandidate(
    stats.most_active_year,
    stats.mostActiveYear,
    band.most_active_year,
    band.mostActiveYear
  );

  // TODO: Replace this placeholder when the bands payload exposes most_active_year.
  return mostActiveYear || "Pending";
}

function getBandDetailLatestSeen(stats, band) {
  const latestSeen = getBandDetailTextCandidate(
    stats.latest_seen,
    stats.latestSeen,
    stats.latest_seen_at,
    stats.latestSeenAt,
    stats.latest_show_date,
    stats.latestShowDate,
    band.latest_seen,
    band.latestSeen,
    band.latest_seen_at,
    band.latestSeenAt,
    band.latest_show_date,
    band.latestShowDate
  );

  // TODO: Replace this placeholder when the bands payload exposes latest_seen/latest_show_date.
  return latestSeen ? formatBandDetailCompactDate(latestSeen) : "Pending";
}

function getBandDetailLastUpdated(stats, band) {
  const lastUpdated = getBandDetailTextCandidate(
    stats.last_updated,
    stats.lastUpdated,
    stats.updated_at,
    stats.updatedAt,
    band.last_updated,
    band.lastUpdated,
    band.updated_at,
    band.updatedAt
  );

  // TODO: Replace this placeholder when the bands payload exposes last_updated/updated_at.
  return lastUpdated ? formatBandDetailCompactDate(lastUpdated) : "Pending";
}

function getBandDetailLifecycleStatus(general, band) {
  return formatBandDetailLabelText(
    getBandDetailTextCandidate(
      general.status,
      general.lifecycle_status,
      general.lifecycleStatus,
      band.lifecycle_status,
      band.lifecycleStatus
    ),
    "Unknown"
  );
}

function getBandDetailCompletion(archivedSets, totalSets) {
  if (totalSets <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round((archivedSets / totalSets) * 100)));
}

function getBandDetailMemberName(member) {
  if (typeof member === "string") {
    return member;
  }

  return String(member?.name || member?.member || member?.person || member?.title || "").trim();
}

function getBandDetailMemberRole(member) {
  if (!member || typeof member !== "object") {
    return "Role Pending";
  }

  const roleParts = Array.isArray(member.instruments) ? member.instruments : [];
  return String(member.role || member.instrument || member.position || member.category || roleParts.join(" / ") || "Role Pending").trim();
}

function getBandDetailMemberKey(member) {
  return getBandDetailMemberName(member).toLowerCase().replace(/\s+/g, " ").trim();
}

function getUniqueBandDetailMembers(members, excludedKeys = new Set()) {
  const seenKeys = new Set();
  return (Array.isArray(members) ? members : []).filter((member) => {
    const key = getBandDetailMemberKey(member);
    if (!key || excludedKeys.has(key) || seenKeys.has(key)) {
      return false;
    }

    seenKeys.add(key);
    return true;
  });
}

function normalizeBandDetailMembers(members) {
  return (Array.isArray(members) ? members : [])
    .map((member) => {
      const name = getBandDetailMemberName(member);
      if (!name) {
        return null;
      }

      return {
        name,
        role: getBandDetailMemberRole(member),
        thumb: getBandInitials(name),
      };
    })
    .filter(Boolean);
}

const BAND_PERSONNEL_ROLE_ICONS = {
  vocals: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M6 10v2a6 6 0 0 0 12 0v-2M12 18v4M8 22h8"/>',
  guitar: '<path d="m14 9 5-6 2 2-6 6c2 4 0 5-2 5-1 0-1 2-2 3-2 2-5 2-7 0s-2-5 0-7c1-1 3-1 3-2 0-2 3-3 7-1Z"/><circle cx="9" cy="14" r="2"/><path d="m9 14 11-10M5 17l2 2"/>',
  bass: '<path d="m12 12 7-10 2 2-7 10c2 3 0 5-2 5-1 0-1 2-3 2-3 0-6-2-6-5 0-2 2-4 4-3l2-2 3 1Z"/><path d="m8 17 12-14M6 17l3 2M17 3l2 1M18 7l2 1"/>',
  drums: '<ellipse cx="12" cy="12" rx="9" ry="3"/><path d="M3 12v7c0 4 18 4 18 0v-7M7 15v5M12 16v6M17 15v5M4 2l12 6M20 2 8 8"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="1"/><path d="M6 12v7M10 12v7M14 12v7M18 12v7M5 5v7h2V5M9 5v7h2V5M15 5v7h2V5M19 5v7h2V5"/>',
  electronics: '<path d="M2 12h3l2-7 3 14 3-17 3 20 2-10h4"/>',
  neutral: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3M8 22v-4M16 22v-4"/>',
};

function getBandPersonnelRoleIcons(role) {
  // Bass guitar is one instrument, not a second guitar role.
  const text = String(role || '').toLowerCase().replace(/\bbass\s+guitar(?:ist)?\b/g, 'bass');
  const mappings = [
    ['vocals', /\b(?:vocals?|vocalist|singer)\b/],
    ['guitar', /\b(?:guitars?|guitarist)\b/],
    ['bass', /\b(?:bass|bassist)\b/],
    ['drums', /\b(?:drums?|drummer|percussion|percussionist)\b/],
    ['keys', /\b(?:keyboards?|keyboardist|keys|piano|pianist)\b/],
    ['electronics', /\b(?:dj|electronics?|turntables?)\b/],
  ];
  const matches = mappings.map(([key, pattern]) => ({ key, index: text.search(pattern) }))
    .filter(match => match.index >= 0).sort((a, b) => a.index - b.index);
  return matches.length ? matches.slice(0, 2).map(match => match.key) : ['neutral'];
}

// Membership stays authoritative in the band record. People supplies destinations only.
let bandPersonnelSession = null;
const bandPersonnelPeopleCache = new Map();
const bandPersonnelKey = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
function cancelBandPersonnelLookup() {
  bandPersonnelSession?.controller?.abort();
}
function getBandPersonnelPerson(member, session) {
  if (!session.people) return null;
  const matches = session.people.filter(person =>
    Number.isSafeInteger(person?.person_id) && person.person_id > 0
    && bandPersonnelKey(person.name) === bandPersonnelKey(member.name)
    && Array.isArray(person.bands) && person.bands.some(link => bandPersonnelKey(link?.band) === session.nameKey));
  // An exact name plus an explicit band relationship must identify one public People record.
  return matches.length === 1 ? matches[0] : null;
}
function createBandPersonnelIcon(markup) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.innerHTML = markup; // Static, local icon paths only; all record values use textContent.
  return icon;
}
function createBandPersonnelCard(member, status, session) {
  const person = getBandPersonnelPerson(member, session);
  const item = document.createElement('li');
  item.className = 'band-personnel-record';
  item.dataset.memberStatus = status;
  const card = document.createElement(person ? 'a' : 'div');
  card.className = 'band-personnel-card';
  if (person) {
    card.href = getMusicPersonRouteUrl(String(person.person_id));
    card.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigateToRoute(getMusicPersonRouteUrl(String(person.person_id)));
    });
  } else card.classList.add('is-unlinked');
  // Music People exposes tagged archive cover images, not verified solo portraits.
  // Do not use cover_image_url, band artwork or crops to imply an individual identity.
  const avatar = document.createElement('span');
  avatar.className = 'band-personnel-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = member.thumb;
  const copy = document.createElement('div');
  copy.className = 'band-personnel-copy';
  const name = document.createElement('p');
  name.className = 'band-personnel-name';
  name.textContent = member.name;
  if (status === 'current' || status === 'past') {
    const badge = document.createElement('span');
    badge.className = 'band-personnel-membership';
    badge.textContent = status.toUpperCase();
    badge.setAttribute('aria-hidden', 'true'); // The existing accessible membership text already supplies this status.
    name.append(document.createTextNode(' '), badge);
  }
  const role = document.createElement('p');
  role.className = 'band-personnel-role';
  const icons = document.createElement('span');
  icons.className = 'band-personnel-role-icons';
  getBandPersonnelRoleIcons(member.role).forEach(key => icons.append(createBandPersonnelIcon(BAND_PERSONNEL_ROLE_ICONS[key])));
  const roleText = document.createElement('span');
  roleText.textContent = !member.role || member.role === 'Role Pending' ? 'Role not recorded' : member.role;
  role.append(roleText, icons);
  const state = document.createElement('p');
  state.className = 'band-personnel-status';
  state.textContent = `${status === 'current' ? 'Current' : 'Past'} member.${person ? '' : ' Person archive not linked.'}`;
  copy.append(name, state);
  if (person) card.setAttribute('aria-label', `${member.name}, ${roleText.textContent}, ${status} member. Open person archive.`);
  card.append(avatar, copy, role);
  item.append(card);
  return item;
}
function renderBandPersonnelCards(session) {
  if (bandPersonnelSession !== session || !bandDetailCoreMembers) return;
  const fragment = document.createDocumentFragment();
  for (const status of ['current', 'past']) {
    if (status === 'past' && session.rosters.past.length) {
      const divider = document.createElement('li');
      divider.className = 'band-personnel-divider';
      const heading = document.createElement('h3');
      heading.textContent = 'Past Members';
      divider.append(heading);
      fragment.append(divider);
    }
    session.rosters[status].forEach(member => fragment.append(createBandPersonnelCard(member, status, session)));
  }
  if (!fragment.childNodes.length) {
    const empty = document.createElement('li');
    empty.className = 'band-personnel-empty';
    empty.textContent = session.documented ? 'No documented members.' : 'Membership information is not available.';
    fragment.append(empty);
  }
  bandDetailCoreMembers.replaceChildren(fragment);
}
async function requestBandPersonnelLinks() {
  const session = bandPersonnelSession;
  if (!session || session.people || session.controller || !session.hasMembers) return;
  const notice = bandDetail.querySelector('[data-band-personnel-link-state]');
  const controller = new AbortController();
  session.controller = controller;
  const timeout = setTimeout(() => controller.abort(), 15000);
  if (notice) notice.textContent = 'Checking linked person archives...';
  try {
    const url = getMusicPeopleIndexApiUrl();
    // Personnel needs stored People relationships only, without photographic archive enrichment.
    url.searchParams.delete('archive');
    url.searchParams.set('band', session.name);
    // One existing filtered collection request, at most 100 rows; never scan the full People archive.
    url.searchParams.set('limit', '100');
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('People unavailable');
    const text = await response.text();
    if (text.length > 512 * 1024) throw new Error('People response too large');
    const payload = JSON.parse(text);
    if (payload.ok !== true || !Array.isArray(payload.data) || payload.data.length > 100
      || !Number.isSafeInteger(payload.total) || payload.total !== payload.data.length) throw new Error('Incomplete People response');
    if (controller.signal.aborted || bandPersonnelSession !== session) return;
    session.people = payload.data;
    bandPersonnelPeopleCache.set(session.id, session.people);
    if (bandPersonnelPeopleCache.size > 8) bandPersonnelPeopleCache.delete(bandPersonnelPeopleCache.keys().next().value);
    renderBandPersonnelCards(session);
    if (notice) notice.textContent = 'Linked members open their existing person archives.';
  } catch {
    if (bandPersonnelSession === session && getRouteFromUrl().name === 'band-detail') {
      if (notice) notice.textContent = 'Person archives unavailable. Reopen Personnel to retry.';
    }
  } finally {
    clearTimeout(timeout);
    if (session.controller === controller) session.controller = null;
  }
}
function renderBandPersonnel(band) {
  if (!bandDetailCoreMembers) return;
  cancelBandPersonnelLookup();
  const raw = band.backend_record || band;
  const personnel = getBandDetailPersonnel(raw);
  const id = getBandId(band);
  // Preserve each recorded entry and its source order, including repeated names or roles.
  const rosters = {
    current: normalizeBandDetailMembers(personnel.members),
    past: normalizeBandDetailMembers(personnel.past_members),
  };
  const session = { id, name: getBandDetailName(raw), nameKey: bandPersonnelKey(getBandDetailName(raw)), rosters,
    documented: Array.isArray(personnel.members) || Array.isArray(personnel.past_members),
    hasMembers: Boolean(rosters.current.length || rosters.past.length), people: bandPersonnelPeopleCache.get(id) || null, controller: null };
  bandPersonnelSession = session;
  renderBandPersonnelCards(session);
  const notice = bandDetail.querySelector('[data-band-personnel-link-state]');
  if (notice) notice.textContent = !session.hasMembers ? '' : session.people
    ? 'Linked members open their existing person archives.' : 'Person archives are checked when Personnel opens.';
  if (bandContentState.active === 'personnel') requestBandPersonnelLinks();
}

// Use resolved, band-linked albums only; logos and show posters are not photographs.
let bandDetailPhotograph = null;
let bandDetailPhotographObserver = null;
function clearBandDetailPhotograph() {
  const session = bandDetailPhotograph;
  bandDetailPhotograph = null;
  if (!session) return;
  clearTimeout(session.timer);
  clearTimeout(session.fadeTimer);
  session.frames.forEach(cancelAnimationFrame);
  session.cancelImage?.();
  document.removeEventListener("visibilitychange", session.sync);
  reducedMotion.removeEventListener("change", session.sync);
  [session.current, session.next, session.outgoing].forEach(item => item?.image.removeAttribute("src"));
  session.layer.classList.remove("is-ready");
  session.layer.replaceChildren();
}

function prepareBandDetailPhotograph(band) {
  const bandId = getBandId(band);
  const layer = bandDetailViewport?.querySelector("[data-band-detail-atmosphere]");
  if (!layer || !bandId || bandDetailPhotograph?.bandId === bandId) return;
  clearBandDetailPhotograph();
  const session = { bandId, layer, current: null, next: null, outgoing: null, timer: 0, fadeTimer: 0,
    frames: [], albums: [], cursor: 0, seen: new Set(), usable: new Set(), failed: new Set(), busy: false, exhausted: false };
  bandDetailPhotograph = session;
  const current = () => bandDetailPhotograph === session && getBandId(activeMusicBand) === bandId &&
    (!bandDetailViewport.hidden || bandRecordOpening?.bandId === bandId);
  const active = () => current() && !document.hidden && !bandDetailViewport.hidden && !bandDetailViewport.hasAttribute("data-band-record-stage");
  const finishFade = () => {
    clearTimeout(session.fadeTimer);
    session.frames.forEach(cancelAnimationFrame);
    session.frames = [];
    session.current?.image.classList.add("is-current");
    session.outgoing?.image.remove();
    session.outgoing?.image.removeAttribute("src");
    session.outgoing = null;
  };
  const schedule = () => {
    if (active() && !bandDetailViewport.hasAttribute("data-band-identity-arrival") && !reducedMotion.matches && !session.exhausted && !session.timer) {
      session.timer = setTimeout(() => {
        session.timer = 0;
        if (!active() || bandDetailViewport.hasAttribute("data-band-identity-arrival") || reducedMotion.matches) return;
        if (session.next) present();
        schedule();
        preload();
      }, 5000);
    }
  };
  const present = () => {
    if (!active() || !session.next || (session.current && bandDetailViewport.hasAttribute("data-band-identity-arrival"))) return;
    finishFade();
    const previous = session.current;
    session.current = session.next;
    session.next = null;
    if (!previous) {
      clearTimeout(session.timer); session.timer = 0; // Give the first decoded photograph a full five seconds.
      session.current.image.classList.add("is-current");
      layer.replaceChildren(session.current.image);
      layer.classList.add("is-ready");
    } else {
      // Keep the old image opaque beneath the decoded incoming image: no blank midpoint.
      session.outgoing = previous;
      layer.append(session.current.image);
      session.frames.push(requestAnimationFrame(() => {
        session.frames.push(requestAnimationFrame(() => {
          if (current()) session.current.image.classList.add("is-current");
        }));
      }));
      session.fadeTimer = setTimeout(() => { finishFade(); if (active()) preload(); }, 650);
    }
  };
  const decode = src => new Promise(resolve => {
    const image = new Image();
    image.alt = ""; image.decoding = "async"; image.fetchPriority = "low";
    let finished = false;
    const complete = ok => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      image.onload = image.onerror = null;
      session.cancelImage = null;
      if (!ok) image.removeAttribute("src");
      resolve(ok ? image : null);
    };
    const timeout = setTimeout(() => complete(false), 15000);
    session.cancelImage = () => complete(false);
    image.onerror = () => complete(false);
    image.onload = async () => {
      try { if (typeof image.decode === "function") await image.decode(); }
      catch { complete(false); return; }
      complete(current() && image.naturalWidth > 0 && image.naturalHeight > 0);
    };
    image.src = src;
  });
  const candidate = () => {
    if (!session.albums.length) return null;
    if (session.albums.every(album => album.done)) {
      if (session.usable.size <= 1) { session.exhausted = true; return null; }
      session.seen.clear();
      session.albums.forEach(album => { album.visited = 0; album.next = 1; album.done = album.unavailable; });
    }
    for (let n = 0; n < session.albums.length; n++) {
      const album = session.albums[session.cursor++ % session.albums.length];
      if (!album.done) return album;
    }
    session.exhausted = true;
    return null;
  };
  const preload = async () => {
    if (!active() || session.busy || session.next || session.outgoing || session.exhausted || (session.current && reducedMotion.matches)) return;
    session.busy = true;
    try {
      // Bounded work: one small page at a time, at most four unsuitable candidates per tick.
      for (let attempt = 0; attempt < 4 && active(); attempt++) {
        const album = candidate();
        if (!album) break;
        let result;
        try { result = await requestMusicSmugmugAlbumPhotosPage(album.id, 1, album.next); }
        catch { if (current()) album.done = album.unavailable = true; continue; }
        if (!current()) return;
        if (!active()) break; // Keep this index for resume; the shared loader caches the response.
        if (!album.total && result.total && (!result.hasMore || result.total > 1)) album.total = result.total;
        album.visited++;
        if (album.total) {
          // A coprime stride visits every index once, spreading adjacent captures apart.
          const gcd = (a, b) => b ? gcd(b, a % b) : a;
          let stride = Math.max(1, Math.floor(album.total / 3));
          while (gcd(stride, album.total) !== 1) stride++;
          album.next = (album.visited * stride) % album.total + 1;
          album.done = album.visited >= album.total;
        } else {
          const next = result.nextStart;
          album.done = !result.hasMore || !next || next <= album.next;
          if (!album.done) album.next = next;
        }
        const photo = result.photos[0], src = getMusicAlbumPhotoImageSrc(photo);
        const key = photo?.dedupeKey || src;
        if (!src || !isMusicShowPosterImageSrc(src) || src === SET_GALLERY_NO_POSTER_IMAGE_SRC || /\/(?:placeholders|Band-Logos)\//i.test(src) ||
          session.seen.has(key) || session.failed.has(src) || session.current?.key === key || session.current?.src === src) continue;
        session.seen.add(key);
        const image = await decode(src);
        if (!current()) return;
        if (!image) { session.failed.add(src); continue; }
        session.usable.add(key);
        session.next = { image, key, src };
        break;
      }
    } finally {
      session.busy = false;
      if (active()) {
        if (!session.current && session.next) { present(); schedule(); preload(); }
        else schedule();
      }
    }
  };
  session.sync = () => {
    if (!current()) return;
    clearTimeout(session.timer); session.timer = 0;
    if (!active() || reducedMotion.matches) finishFade();
    if (!active()) return;
    if (!session.current && session.next) present();
    schedule(); preload();
  };
  document.addEventListener("visibilitychange", session.sync);
  reducedMotion.addEventListener("change", session.sync);
  if (!bandDetailPhotographObserver) {
    bandDetailPhotographObserver = new MutationObserver(() => {
      if (bandDetailViewport.hidden) clearBandDetailPhotograph();
      else if (getRouteFromUrl().name === "band-detail" && getBandId(activeMusicBand) === getRouteFromUrl().bandId) {
        prepareBandDetailPhotograph(activeMusicBand);
        bandDetailPhotograph?.sync();
      }
    });
    bandDetailPhotographObserver.observe(bandDetailViewport, { attributes: true, attributeFilter: ["hidden", "data-band-record-stage", "data-band-identity-arrival"] });
  }
  (async () => {
    await requestMusicShowsSetsData();
    if (!current() || musicShowsSetsDataState !== "live") return;
    const keys = new Set([bandId, getBandDetailName(band)].map(createBandSlug));
    const ids = new Set();
    // Newest sets first, round-robin across distinct resolved galleries; no inferred subjects.
    for (const item of getSortedSetsArchiveRows(getSetsArchiveRowsForBand(band)).flatMap(getMusicShowSmugAlbums)) {
      const id = String(item.album_id || item.albumId || item.gallery_id || item.galleryId || "").trim();
      const total = getMusicShowAlbumPhotoCount(item);
      if (!id || ids.has(id) || total === 0 || String(item.status).toLowerCase() !== "resolved" ||
        ![getMusicShowAlbumBandId(item), getMusicShowAlbumBandName(item)].some(key => key && keys.has(createBandSlug(key)))) continue;
      ids.add(id);
      session.albums.push({ id, total, visited: 0, next: 1, done: false, unavailable: false });
    }
    session.exhausted = session.albums.length === 0;
    session.sync();
  })().catch(() => { if (current() && !session.current) clearBandDetailPhotograph(); });
}


function setBandDetailLogo(logoUrl, name) {
  const logoShell = bandDetailLogoImage?.closest(".band-detail-logo");
  if (logoShell) {
    logoShell.classList.remove("has-live-logo");
  }
  if (bandDetailThumb) {
    bandDetailThumb.hidden = false;
    bandDetailThumb.textContent = getBandInitials(name);
  }
  if (!bandDetailLogoImage) {
    return;
  }

  bandDetailLogoImage.onload = null;
  bandDetailLogoImage.onerror = null;
  bandDetailLogoImage.hidden = true;
  bandDetailLogoImage.removeAttribute("src");

  if (!logoUrl) {
    return;
  }

  bandDetailLogoImage.onload = () => {
    bandDetailLogoImage.hidden = false;
    if (bandDetailThumb) {
      bandDetailThumb.hidden = true;
    }
    if (logoShell) {
      logoShell.classList.add("has-live-logo");
    }
  };
  bandDetailLogoImage.onerror = () => {
    bandDetailLogoImage.hidden = true;
    bandDetailLogoImage.removeAttribute("src");
    if (bandDetailThumb) {
      bandDetailThumb.hidden = false;
    }
    if (logoShell) {
      logoShell.classList.remove("has-live-logo");
    }
  };
  bandDetailLogoImage.src = logoUrl;
}

function getMusicBandsPayloadRows(payload) {
  const candidates = [
    payload?.data,
    payload?.rows,
    payload?.bands,
    payload?.source?.data,
    payload?.source?.rows,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
    if (candidate && typeof candidate === "object") {
      const nestedRows = Object.values(candidate).flatMap((value) => (Array.isArray(value) ? value : []));
      if (nestedRows.length > 0) {
        return nestedRows;
      }
    }
  }

  return [];
}

function normalizeLiveMusicBandRow(record, index = 0) {
  const source = record && typeof record === "object" ? record : {};
  const general = source.general && typeof source.general === "object" ? source.general : {};
  const stats = source.stats && typeof source.stats === "object" ? source.stats : {};
  const name = String(general.name || source.name || source.band || source.title || `Band ${index + 1}`).trim();
  const bandId = String(source.band_id || source.bandId || source.id || source.slug || createBandSlug(name)).trim();
  const archivedSets = getBandIndexNumber(stats.archived_sets);
  const totalSets = getBandIndexNumber(stats.total_sets);
  const totalPhotos = getBandIndexNumber(stats.totalPhotos ?? stats.total_photos ?? source.photo_count);
  const status = getBandArchiveStatus(archivedSets, totalSets);
  const region = String(stats.region || source.region || general.region || "Unmapped").trim() || "Unmapped";
  const logoUrl = String(general.logo_url || source.logo_url || source.logo || source.image_url || "").trim();
  const safeArchivedSets = archivedSets ?? 0;
  const safeTotalSets = totalSets ?? safeArchivedSets;
  const safeTotalPhotos = totalPhotos ?? 0;

  return {
    ...source,
    bandId,
    band_id: bandId,
    id: source.id || bandId,
    slug: source.slug || bandId,
    name,
    title: source.title || name,
    region,
    status: status.label,
    statusKey: status.key,
    albums: safeTotalSets,
    thumb: getBandInitials(name),
    logoUrl,
    image_url: logoUrl,
    photo_count: safeTotalPhotos,
    photos: safeTotalPhotos,
    archived_sets: safeArchivedSets,
    total_sets: safeTotalSets,
    general: {
      ...general,
      name,
      logo_url: logoUrl,
    },
    stats: {
      ...stats,
      region,
      totalPhotos: safeTotalPhotos,
      archived_sets: safeArchivedSets,
      total_sets: safeTotalSets,
    },
    backend_record: source,
  };
}

function normalizeLiveMusicBands(payload) {
  return getMusicBandsPayloadRows(payload)
    .map(normalizeLiveMusicBandRow)
    .filter((band) => band.name && getBandId(band))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function restoreMusicBandsFallback() {
  const currentV3 = ["music", "music-bands", "band-detail"].includes(getRouteFromUrl().name);
  setMusicBandsIndexCollection(currentV3 ? [] : musicBandIndexRows, currentV3 ? "error" : "fallback");
}

function requestMusicBandsIndexData() {
  if (musicBandsIndexLoaded) {
    return Promise.resolve(true);
  }
  if (musicBandsIndexRequest) {
    return musicBandsIndexRequest;
  }
  if (typeof fetch !== "function") {
    restoreMusicBandsFallback();
    return Promise.resolve(false);
  }

  setMusicBandsIndexCollection([], "loading");
  syncBandsIndex();
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), MUSIC_BANDS_INDEX_TIMEOUT_MS)
    : 0;

  const apiUrl = new URL(MUSIC_BANDS_INDEX_API_ROUTE, MUSIC_BANDS_INDEX_API_BASE_URL);
  musicBandsIndexRequest = withMusicRequestTimeout(fetch(apiUrl, {
    cache: "no-store",
    signal: controller?.signal,
  }), controller, MUSIC_BANDS_INDEX_TIMEOUT_MS, "Music bands")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Music bands request failed (${response.status})`);
      }
      return response.json();
    })
    .then((payload) => {
      const liveRows = normalizeLiveMusicBands(payload);
      if (liveRows.length === 0 && ![payload?.data, payload?.rows, payload?.bands, payload?.source?.data, payload?.source?.rows].some(Array.isArray)) {
        throw new Error("Music bands response contained no valid rows");
      }

      setMusicBandsIndexCollection(liveRows, "live");
      musicBandsIndexLoaded = true;
      syncBandsIndex();
      return true;
    })
    .catch(() => {
      setMusicBandsIndexCollection(['music','music-bands','band-detail'].includes(getRouteFromUrl().name) ? [] : musicBandIndexRows, "error");
      syncBandsIndex();
      return false;
    })
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      if (musicBandsIndex) {
        musicBandsIndex.setAttribute("aria-busy", "false");
      }
      musicBandsIndexRequest = null;
    });

  return musicBandsIndexRequest;
}

function getMusicBandArchiveCoverageApiUrl(bandId) {
  const apiUrl = new URL(MUSIC_BANDS_INDEX_API_ROUTE, MUSIC_BANDS_INDEX_API_BASE_URL);
  apiUrl.searchParams.set("coverage", "archive");
  apiUrl.searchParams.set("band_id", String(bandId || "").trim());
  return apiUrl;
}

function getMusicBandArchiveCoverageValue(sources, field) {
  for (const source of sources) {
    if (!source || typeof source !== "object" || !Object.prototype.hasOwnProperty.call(source, field)) {
      continue;
    }

    const value = source[field];
    if (value == null || String(value).trim() === "") {
      continue;
    }

    return value;
  }

  return null;
}

function normalizeMusicBandArchiveCoveragePayload(payload) {
  const archiveCoverage = payload?.archive_coverage && typeof payload.archive_coverage === "object"
    ? payload.archive_coverage
    : {};
  const stats = payload?.stats && typeof payload.stats === "object" ? payload.stats : {};
  const sources = [archiveCoverage, stats, payload].filter(Boolean);
  const coverage = {};

  musicBandArchiveCoverageFields.forEach((field) => {
    const value = getMusicBandArchiveCoverageValue(sources, field);
    if (value != null) {
      coverage[field] = value;
    }
  });

  return coverage;
}

function hasMusicBandArchiveCoverageFields(band) {
  const stats = getBandDetailStats(band);
  return ["years_covered", "most_active_year", "latest_seen", "last_updated"].every((field) => {
    return getMusicBandArchiveCoverageValue([stats, band], field) != null;
  });
}

function mergeMusicBandArchiveCoverage(band, coverage) {
  if (!band || !coverage || typeof coverage !== "object" || Object.keys(coverage).length === 0) {
    return band;
  }

  const stats = getBandDetailStats(band);
  const backendRecord = band.backend_record && typeof band.backend_record === "object" ? band.backend_record : null;
  const backendStats = backendRecord?.stats && typeof backendRecord.stats === "object" ? backendRecord.stats : {};
  const merged = {
    ...band,
    ...coverage,
    stats: {
      ...stats,
      ...coverage,
    },
  };

  if (backendRecord) {
    merged.backend_record = {
      ...backendRecord,
      ...coverage,
      stats: {
        ...backendStats,
        ...coverage,
      },
    };
  }

  return merged;
}

function updateMusicBandArchiveCoverageInCollection(bandId, coverage) {
  const normalizedBandId = String(bandId || "").trim();
  if (!normalizedBandId || !coverage || typeof coverage !== "object" || Object.keys(coverage).length === 0) {
    return;
  }

  musicBandsIndexCollection = getMusicBandsIndexCollection().map((band) => {
    return getBandId(band) === normalizedBandId
      ? mergeMusicBandArchiveCoverage(band, coverage)
      : band;
  });
  if (typeof mockCollections !== "undefined") {
    mockCollections.musicBands = musicBandsIndexCollection;
  }
}

function renderBandDetailArchiveCoverage(band) {
  if (!band) {
    return;
  }

  renderBandIdentityLastSeen(band);
  const stats = getBandDetailStats(band);
  if (bandDetailYearsCovered) {
    bandDetailYearsCovered.textContent = getBandDetailYearsCovered(stats, band);
  }
  if (bandDetailMostActiveYear) {
    bandDetailMostActiveYear.textContent = getBandDetailMostActiveYear(stats, band);
  }
  if (bandDetailLatestSeen) {
    bandDetailLatestSeen.textContent = getBandDetailLatestSeen(stats, band);
  }
  if (bandDetailLastUpdated) {
    bandDetailLastUpdated.textContent = getBandDetailLastUpdated(stats, band);
  }
  renderBandArchiveTelemetry(band);
}

function requestMusicBandArchiveCoverage(band) {
  const bandId = getBandId(band);
  if (!bandId || hasMusicBandArchiveCoverageFields(band) || typeof fetch !== "function") {
    return Promise.resolve(null);
  }

  if (musicBandArchiveCoverageCache.has(bandId)) {
    return Promise.resolve(musicBandArchiveCoverageCache.get(bandId));
  }
  if (musicBandArchiveCoverageRequests.has(bandId)) {
    return musicBandArchiveCoverageRequests.get(bandId);
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), MUSIC_BANDS_INDEX_TIMEOUT_MS)
    : 0;
  const request = withMusicRequestTimeout(fetch(getMusicBandArchiveCoverageApiUrl(bandId), {
    cache: "no-store",
    signal: controller?.signal,
  }), controller, MUSIC_BANDS_INDEX_TIMEOUT_MS, "Music band coverage")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Music band archive coverage request failed (${response.status})`);
      }
      return response.json();
    })
    .then((payload) => {
      const coverage = normalizeMusicBandArchiveCoveragePayload(payload);
      musicBandArchiveCoverageCache.set(bandId, coverage);
      return coverage;
    })
    .catch(() => null)
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      musicBandArchiveCoverageRequests.delete(bandId);
    });

  musicBandArchiveCoverageRequests.set(bandId, request);
  return request;
}

function refreshBandDetailArchiveCoverage(band) {
  const bandId = getBandId(band);
  if (!bandId || hasMusicBandArchiveCoverageFields(band)) {
    return;
  }

  activeMusicBandArchiveCoverageRequestKey = bandId;
  requestMusicBandArchiveCoverage(band).then((coverage) => {
    if (!coverage || Object.keys(coverage).length === 0 || activeMusicBandArchiveCoverageRequestKey !== bandId) {
      return;
    }

    updateMusicBandArchiveCoverageInCollection(bandId, coverage);
    if (activeMusicBand && getBandId(activeMusicBand) === bandId) {
      activeMusicBand = mergeMusicBandArchiveCoverage(activeMusicBand, coverage);
      renderBandDetailArchiveCoverage(activeMusicBand);
    }
  });
}

function getMusicPeopleIndexCollection() {
  return Array.isArray(musicPeopleIndexCollection) ? musicPeopleIndexCollection : [];
}

function setMusicPeopleIndexCollection(rows, stateName = "fallback", includeDetailCache = true) {
  const sourceRows = Array.isArray(rows) ? rows : [];
  musicPeopleIndexCollection = sourceRows.map((row) => {
    const rowKey = getMusicPersonCollectionKey(row);
    const archiveRow = includeDetailCache && rowKey ? musicPersonDetailArchiveRows.get(rowKey) : null;
    if (!archiveRow) {
      return row;
    }
    return {
      ...archiveRow,
      ...row,
      backend_record: {
        ...(archiveRow.backend_record || archiveRow),
        ...(row.backend_record || row),
      },
    };
  });
  musicPeopleIndexDataState = stateName;
  if (typeof mockCollections !== "undefined") {
    mockCollections.musicPeople = musicPeopleIndexCollection;
  }
  if (musicPeopleIndex) {
    musicPeopleIndex.dataset.peopleDataState = stateName;
    musicPeopleIndex.setAttribute("aria-busy", String(stateName === "loading"));
  }
}

function getMusicPeoplePayloadRows(payload) {
  const candidates = [
    payload?.data,
    payload?.items,
    payload?.rows,
    payload?.people,
    payload?.results,
    payload?.records,
    payload?.source?.data,
    payload?.source?.items,
    payload?.source?.rows,
    payload?.source?.people,
    payload?.source?.results,
    payload?.source?.records,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((row) => row && typeof row === "object");
    }
    if (candidate && typeof candidate === "object") {
      const nestedRows = Object.values(candidate).flatMap((value) => {
        if (Array.isArray(value)) {
          return value;
        }
        return value && typeof value === "object" ? [value] : [];
      });
      if (nestedRows.length > 0) {
        return nestedRows.filter((row) => row && typeof row === "object");
      }
    }
  }

  return [];
}

function getMusicPeopleIndexApiUrl(page = 1, retryRelationships = false) {
  const apiUrl = new URL(MUSIC_PEOPLE_INDEX_API_ROUTE, MUSIC_BANDS_INDEX_API_BASE_URL);
  apiUrl.searchParams.set("limit", String(MUSIC_PEOPLE_INDEX_API_LIMIT));
  apiUrl.searchParams.set("page", String(Math.max(1, Number.parseInt(page, 10) || 1)));
  apiUrl.searchParams.set("archive", "cache");
  if (page === 1 && retryRelationships === true) apiUrl.searchParams.set("retry_relationships", "1");
  return apiUrl;
}

function formatMusicPersonSlugSearchName(personId) {
  return normalizeMusicPersonId(personId)
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function getMusicPersonDetailSearchName(personId) {
  const sourcePerson = findMusicPersonById(personId);
  return getMusicPeopleText(sourcePerson?.name || sourcePerson?.backend_record?.name)
    || formatMusicPersonSlugSearchName(personId);
}

function getMusicPersonDetailApiUrl(personId) {
  const person = findMusicPersonById(personId);
  const id = getMusicPeopleText(person?.backend_record?.person_id ?? person?.person_id ?? (/^[1-9][0-9]*$/.test(personId) ? personId : ""));
  const url = new URL(MUSIC_PEOPLE_INDEX_API_ROUTE + (id ? "/" + encodeURIComponent(id) : ""), MUSIC_BANDS_INDEX_API_BASE_URL);
  if (!id) { url.searchParams.set("search", getMusicPersonDetailSearchName(personId).toLowerCase()); url.searchParams.set("limit", String(MUSIC_PERSON_DETAIL_SEARCH_LIMIT)); url.searchParams.set("page", "1"); }
  url.searchParams.set("archive", "cache");
  return url;
}

function getMusicPeopleRetryPermission(readiness) {
  if (!Object.prototype.hasOwnProperty.call(readiness || {}, "retry_allowed")) return undefined;
  return readiness.retry_allowed === true && readiness.status === "error" && readiness.active === false;
}

function createMusicPeopleReadinessError(state, readiness = null, failClosedRetry = false) {
  const error = new Error("Music people relationship counts are unavailable");
  error.musicPeopleReadiness = state;
  error.musicPeopleRetryAllowed = failClosedRetry || (state === "malformed" && !readiness)
    ? false : getMusicPeopleRetryPermission(readiness);
  error.musicPeopleReadinessActive = readiness?.active === true;
  error.musicPeopleReadinessDetails = readiness;
  return error;
}

function getMusicPeopleRelationshipReadiness(payload) {
  const fields = ["relationship_status", "photo_count_status", "photo_count_source", "verified_photo_count"];
  const explicit = Object.prototype.hasOwnProperty.call(payload || {}, "relationship_readiness");
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  if (!explicit) {
    if (rows.some(row => fields.some(key => Object.prototype.hasOwnProperty.call(row || {}, key)))) {
      throw createMusicPeopleReadinessError("malformed");
    }
    return null;
  }
  const value = payload.relationship_readiness;
  const stamp = date => date === null || (typeof date === "string" && Number.isFinite(Date.parse(date)));
  if (!value || typeof value !== "object" || Array.isArray(value)
    || !["preparing", "ready", "error"].includes(value.status) || typeof value.authoritative !== "boolean"
    || !Number.isSafeInteger(value.generation) || value.generation < 0 || value.scope !== "linked_music_show_albums"
    || !(value.reason === null || typeof value.reason === "string")
    || (Object.prototype.hasOwnProperty.call(value, "retry_allowed") && typeof value.retry_allowed !== "boolean")
    || (Object.prototype.hasOwnProperty.call(value, "active") && typeof value.active !== "boolean")
    || (value.retry_allowed === true && (value.status !== "error" || value.active !== false))
    || !stamp(value.started_at) || !stamp(value.completed_at) || !stamp(value.expires_at)
    || (value.authoritative && value.status !== "ready")
    || (value.status === "ready" && value.authoritative && value.completed_at === null)) {
    throw createMusicPeopleReadinessError("malformed", value, true);
  }
  const ready = value.status === "ready" && value.authoritative;
  if (rows.some(row => !row || typeof row !== "object" || Array.isArray(row) || row.relationship_status !== value.status || (ready
    ? row.photo_count_status !== "verified" || row.photo_count_source !== "relationship_cache"
      || !Number.isSafeInteger(row.verified_photo_count) || row.verified_photo_count < 0
    : row.photo_count_status !== "unavailable" || row.verified_photo_count !== null
      || !["stored_fallback", "none"].includes(row.photo_count_source)))) {
    throw createMusicPeopleReadinessError("malformed", value);
  }
  return value;
}

function validateMusicPeopleIndexPage(payload, expectedPage, reference = null) {
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  const readiness = getMusicPeopleRelationshipReadiness(payload);
  if (!payload || payload.ok !== true || payload.error || !Array.isArray(payload.data)
    || !integer(payload.total) || !integer(payload.totalPages) || !integer(payload.page)
    || !integer(payload.limit) || !integer(payload.count) || payload.limit !== MUSIC_PEOPLE_INDEX_API_LIMIT
    || payload.page !== expectedPage || payload.totalPages > MUSIC_PEOPLE_INDEX_MAX_PAGES
    || payload.totalPages !== Math.ceil(payload.total / payload.limit)
    || (payload.total > 0 && expectedPage > payload.totalPages)
    || (payload.total === 0 && expectedPage !== 1)
    || payload.count !== payload.data.length
    || payload.count !== Math.min(payload.limit, Math.max(0, payload.total - (expectedPage - 1) * payload.limit))
    || payload.hasNextPage !== (expectedPage < payload.totalPages)
    || (payload.hasPrevPage !== undefined && payload.hasPrevPage !== (expectedPage > 1))
    || payload.data.some(row => !row || typeof row !== "object" || Array.isArray(row))
    || (reference && ["total", "totalPages", "limit"].some(key => payload[key] !== reference[key]))) {
    if (readiness) throw createMusicPeopleReadinessError("malformed", readiness);
    throw new Error("Music people inventory is incomplete or inconsistent");
  }
  if (reference) {
    const previous = getMusicPeopleRelationshipReadiness(reference);
    if (Boolean(readiness) !== Boolean(previous) || (readiness && (readiness.status !== "ready" || !readiness.authoritative
      || ["generation", "scope", "completed_at"].some(key => readiness[key] !== previous[key])))) {
      throw createMusicPeopleReadinessError(readiness?.status === "error" ? "error" : "preparing", readiness);
    }
  }
  return payload;
}

function getMusicPeoplePayloadTotalPages(payload) {
  return validateMusicPeopleIndexPage(payload, 1).totalPages;
}

function fetchMusicPeopleIndexPage(page, signal, retryRelationships = false) {
  const request = fetch(getMusicPeopleIndexApiUrl(page, retryRelationships), {
    cache: "no-store",
    signal,
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`Music people request failed (${response.status})`);
    }
    return response.json();
  }).then(payload => validateMusicPeopleIndexPage(payload, page));
  return withMusicRequestTimeout(request, null, MUSIC_PEOPLE_INDEX_TIMEOUT_MS, "Music people");
}

function fetchMusicPeopleIndexPayloads(signal, retryRelationships = false, onReadiness = null) {
  return fetchMusicPeopleIndexPage(1, signal, retryRelationships).then((firstPayload) => {
    const readiness = getMusicPeopleRelationshipReadiness(firstPayload);
    onReadiness?.(readiness);
    if (readiness && (readiness.status !== "ready" || !readiness.authoritative)) {
      throw createMusicPeopleReadinessError(readiness.status === "error" ? "error" : "preparing", readiness);
    }
    const totalPages = getMusicPeoplePayloadTotalPages(firstPayload);
    const pageRequests = [];
    for (let page = 2; page <= totalPages; page += 1) {
      pageRequests.push(fetchMusicPeopleIndexPage(page, signal));
    }
    return Promise.all(pageRequests).then((restPayloads) => {
      const payloads = [firstPayload, ...restPayloads];
      payloads.forEach((payload, index) => validateMusicPeopleIndexPage(payload, index + 1, firstPayload));
      return payloads;
    }).catch(error => {
      if (readiness && !error.musicPeopleReadiness) {
        error.musicPeopleReadiness = "retry";
        error.musicPeopleRetryAllowed = getMusicPeopleRetryPermission(readiness);
        error.musicPeopleReadinessActive = readiness.active === true;
        error.musicPeopleReadinessDetails = readiness;
      }
      throw error;
    });
  });
}

function getMusicPersonDetailPayloadRows(payload) {
  const direct = [payload?.person, payload?.item, payload?.data, payload]
    .find(row => row && typeof row === "object" && !Array.isArray(row) && row.person_id != null && typeof row.name === "string");
  return direct ? [direct] : getMusicPeoplePayloadRows(payload);
}

function isExactMusicPersonDetailPayloadRow(row, personId, searchName) {
  const target = normalizeMusicPersonId(personId), known = findMusicPersonById(target);
  if (isMusicPersonRouteAmbiguous(target)) return false;
  const expected = normalizeMusicPersonId(known?.backend_record?.person_id ?? known?.person_id ?? (/^[1-9][0-9]*$/.test(target) ? target : ""));
  const actual = normalizeMusicPersonId(row?.person_id ?? row?.backend_record?.person_id);
  if (expected) return actual === expected;
  return [row?.slug, row?.personId, createMusicPeopleSlug(row?.name)]
    .map(normalizeMusicPersonId).includes(target);
}

function getMusicPersonDetailPayloadRow(payload, personId, searchName) {
  if (payload?.ok === false || payload?.error) throw new Error("Person archive unavailable");
  const rows = getMusicPersonDetailPayloadRows(payload).filter(row => isExactMusicPersonDetailPayloadRow(row, personId, searchName));
  return rows.length === 1 ? rows[0] : null;
}

function normalizeLiveMusicPeople(payload) {
  const payloads = Array.isArray(payload) ? payload : [payload];
  const seenRows = new Set();
  return payloads
    .flatMap(getMusicPeoplePayloadRows)
    .map((person) => ({
      ...person,
      backend_record: person.backend_record || person,
    }))
    .filter((person) => {
      const rowKey = getMusicPeopleText(person.person_id ?? person.personId ?? person.id ?? person.slug ?? person.name ?? person.title).toLowerCase();
      if (!rowKey || seenRows.has(rowKey)) {
        return false;
      }
      seenRows.add(rowKey);
      return getMusicPeopleText(person.name ?? person.title);
    })
    .sort((left, right) => getMusicPeopleText(left.name ?? left.title).localeCompare(getMusicPeopleText(right.name ?? right.title)));
}

function restoreMusicPeopleFallback() {
  setMusicPeopleIndexCollection(musicPeopleIndexLastGoodRows || [], "error", false);
}

function getMusicPersonCollectionKey(person) {
  return normalizeMusicPersonId(
    person?.personId
    || person?.person_id
    || person?.id
    || person?.slug
    || getMusicPeopleRouteId(person)
    || createMusicPeopleSlug(person?.name)
  );
}

function getMusicPersonArchiveCacheKeys(person) {
  const source = person?.backend_record && typeof person.backend_record === "object"
    ? { ...person.backend_record, ...person }
    : person;
  return uniqueMusicPeopleValues([
    source?.personId,
    source?.person_id,
    source?.id,
    source?.slug,
    getMusicPeopleRouteId(source),
    createMusicPeopleSlug(source?.name ?? source?.title),
  ]).map(normalizeMusicPersonId).filter(Boolean);
}

function getCachedMusicPersonDetailArchiveRow(personId) {
  const id = normalizeMusicPersonId(personId), indexed = findMusicPersonById(id);
  if (isMusicPersonRouteAmbiguous(id)) return null;
  const stable = normalizeMusicPersonId(indexed?.backend_record?.person_id ?? indexed?.person_id ?? (/^[1-9][0-9]*$/.test(id) ? id : ""));
  if (stable) return musicPersonDetailArchiveRows.get(stable) || null;
  const matches = [...musicPersonDetailArchiveRows.values()].filter(row => getMusicPersonArchiveCacheKeys(row).includes(id));
  return matches.length === 1 ? matches[0] : null;
}

function mergeMusicPersonDetailArchiveRow(row) {
  const normalizedRow = normalizeLiveMusicPeople({ data: [row] })[0];
  if (!normalizedRow || !isPublicMusicPeopleIndexRow(normalizeMusicPeopleIndexRow(normalizedRow))) return null;
  const id = normalizeMusicPersonId(normalizedRow.backend_record?.person_id ?? normalizedRow.person_id);
  if (!id) return null;
  musicPersonDetailArchiveRows.set(id, normalizedRow);
  return normalizedRow;
}

function requestMusicPersonDetailArchive(personId, options = {}) {
  const id = normalizeMusicPersonId(personId), cached = getCachedMusicPersonDetailArchiveRow(id);
  if (musicPersonDetailArchiveRequests.has(id)) return musicPersonDetailArchiveRequests.get(id);
  if (cached && !options.force) return Promise.resolve(cached);
  if (!id || typeof fetch !== "function") return Promise.resolve(null);
  musicPersonDetailArchiveStates.set(id, "loading");
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const request = withMusicRequestTimeout(fetch(getMusicPersonDetailApiUrl(id), { cache: "no-store", signal: controller?.signal })
    .then(response => { if (!response.ok) throw new Error("Person archive unavailable"); return response.json(); }),
    controller, MUSIC_PERSON_DETAIL_TIMEOUT_MS, "Music person detail")
    .then(payload => {
      const rows = getMusicPersonDetailPayloadRows(payload);
      const readiness = getMusicPeopleRelationshipReadiness({ ...payload, data: rows });
      if (readiness && (readiness.status !== "ready" || !readiness.authoritative)) {
        musicPersonDetailArchiveStates.set(id, readiness.status === "error" ? "error" : "preparing"); return null;
      }
      const row = getMusicPersonDetailPayloadRow(payload, id, getMusicPersonDetailSearchName(id));
      const result = row ? mergeMusicPersonDetailArchiveRow(row) : null;
      musicPersonDetailArchiveStates.set(id, result ? "ready" : "empty");
      return result;
    }).catch(() => { musicPersonDetailArchiveStates.set(id, "error"); return null; })
    .finally(() => musicPersonDetailArchiveRequests.delete(id));
  musicPersonDetailArchiveRequests.set(id, request); return request;
}

// One bounded recovery session per index request. Backend timestamps/heartbeats
// alone cannot keep a stalled scan alive: completed work must actually increase.
function createMusicPeopleRecovery({ now = Date.now, stallMs = MUSIC_PEOPLE_INDEX_TIMEOUT_MS,
  maxMs = MUSIC_PEOPLE_PREPARATION_MAX_MS, maxPolls = MUSIC_PEOPLE_PREPARATION_MAX_POLLS,
  maxGenerations = MUSIC_PEOPLE_PREPARATION_MAX_GENERATIONS } = {}) {
  const started = now();
  let progressed = started, polls = 0, generations = 0, cohort = null, albums = 0, pages = 0;
  const fail = state => {
    const error = new Error(state === "stalled" ? "Relationship preparation stopped making progress" : "Relationship recovery limit reached");
    error.musicPeopleRecovery = state;
    return error;
  };
  return {
    observe(readiness) {
      if (!readiness) return;
      const key = JSON.stringify([readiness.scope, readiness.generation, readiness.started_at || readiness.completed_at]);
      const nextAlbums = Number.isSafeInteger(readiness.albums_processed) && readiness.albums_processed >= 0 ? readiness.albums_processed : 0;
      const nextPages = Number.isSafeInteger(readiness.pages_processed) && readiness.pages_processed >= 0 ? readiness.pages_processed : 0;
      if (cohort !== key) {
        cohort = key; generations++; albums = nextAlbums; pages = nextPages;
      } else if (nextAlbums >= albums && nextPages >= pages && (nextAlbums > albums || nextPages > pages)) {
        albums = nextAlbums; pages = nextPages; progressed = now();
      }
    },
    check(hasReadiness, settled = false) {
      if (now() - started >= maxMs || polls > maxPolls || generations > maxGenerations) throw fail("bounded");
      if (!(hasReadiness && settled) && now() - (hasReadiness ? progressed : started) >= stallMs) {
        if (hasReadiness) throw fail("stalled");
        throw createMusicRequestTimeoutError("Music people", stallMs);
      }
    },
    poll() { polls++; },
    remaining(hasReadiness) {
      return Math.max(0, Math.min(maxMs - (now() - started), stallMs - (now() - (hasReadiness ? progressed : started))));
    },
  };
}

function requestMusicPeopleIndexData(options = {}) {
  if (musicPeopleIndexRequest) return musicPeopleIndexRequest;
  if (musicPeopleIndexLoaded) return Promise.resolve(true);
  if (typeof fetch !== "function") {
    restoreMusicPeopleFallback();
    renderMusicPeopleIndex({ shouldResetScroll: false });
    return Promise.resolve(false);
  }

  let retryRelationships = options.retryRelationships === true && musicPeopleIndexRetryAllowed === true;
  const generation = ++musicPeopleIndexRequestGeneration;
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const budget = getMusicRequestTimeoutMs(MUSIC_PEOPLE_INDEX_TIMEOUT_MS);
  // Scale only with the existing test timeout override; production uses 10min.
  const hardBudget = Math.ceil(budget * MUSIC_PEOPLE_PREPARATION_MAX_MS / MUSIC_PEOPLE_INDEX_TIMEOUT_MS);
  const recovery = createMusicPeopleRecovery({ stallMs: budget, maxMs: hardBudget });
  let request = null, hardTimer = 0, legacyTimer = 0, relationshipContractSeen = false, recoveryLimitError = null;
  const current = () => generation === musicPeopleIndexRequestGeneration && musicPeopleIndexRequest === request;
  const requireCurrent = (settled = false) => {
    if (recoveryLimitError) throw recoveryLimitError;
    if (!current() || controller?.signal.aborted) throw createMusicRequestTimeoutError("Music people", budget);
    recovery.check(relationshipContractSeen, settled);
  };
  musicPeopleIndexRecoveryState = null;
  setMusicPeopleIndexCollection(musicPeopleIndexLastGoodRows || [], "loading", false);

  const work = Promise.resolve().then(async () => {
    let accepted = null;
    for (let attempt = 1; ; attempt += 1) {
      recovery.poll();
      requireCurrent();
      try {
        const retryThisAttempt = retryRelationships;
        retryRelationships = false;
        if (retryThisAttempt) musicPeopleIndexRetryAllowed = false;
        const payloads = await fetchMusicPeopleIndexPayloads(controller?.signal, retryThisAttempt, readiness => {
          if (relationshipContractSeen && !readiness) throw createMusicPeopleReadinessError("malformed");
          if (readiness) {
            relationshipContractSeen = true;
            window.clearTimeout(legacyTimer);
            recovery.observe(readiness);
          }
        });
        const readiness = getMusicPeopleRelationshipReadiness(payloads[0]);
        if (relationshipContractSeen && !readiness) throw createMusicPeopleReadinessError("malformed");
        relationshipContractSeen = relationshipContractSeen || Boolean(readiness);
        recovery.observe(readiness);
        requireCurrent(true);
        musicPeopleIndexRetryAllowed = getMusicPeopleRetryPermission(readiness);
        const rows = normalizeLiveMusicPeople(payloads);
        if (rows.length !== payloads[0].total) throw new Error("Music people inventory contains missing or duplicate identities");
        const publicRows = rows.map(normalizeMusicPeopleIndexRow).filter(isPublicMusicPeopleIndexRow);
        if (!readiness && publicRows.length && !publicRows.some(hasVisibleMusicPeoplePhotoCount)) {
          throw new Error("Music people archive counts are not ready");
        }
        accepted = { rows, state: publicRows.some(hasVisibleMusicPeoplePhotoCount) ? "live" : "empty" };
        break;
      } catch (error) {
        relationshipContractSeen = relationshipContractSeen || Boolean(error.musicPeopleReadiness);
        recovery.observe(error.musicPeopleReadinessDetails);
        requireCurrent(["error", "malformed"].includes(error.musicPeopleReadiness) && !error.musicPeopleReadinessActive);
        if (Object.prototype.hasOwnProperty.call(error, "musicPeopleRetryAllowed")) musicPeopleIndexRetryAllowed = error.musicPeopleRetryAllowed;
        const draining = error.musicPeopleReadiness === "error" && error.musicPeopleReadinessActive && musicPeopleIndexRetryAllowed === false;
        if (draining && musicPeopleIndexDataState !== "error") {
          musicPeopleIndexLoaded = false;
          restoreMusicPeopleFallback();
          renderMusicPeopleIndex({ shouldResetScroll: false });
        }
        if (error.musicPeopleReadiness === "preparing" && musicPeopleIndexDataState === "error") {
          setMusicPeopleIndexCollection(musicPeopleIndexLastGoodRows || [], "loading", false);
          renderMusicPeopleIndex({ shouldResetScroll: false });
        }
        if ((!draining && ["error", "malformed"].includes(error.musicPeopleReadiness)) || (!relationshipContractSeen && attempt >= 3)) throw error;
        await new Promise((resolve, reject) => {
          const signal = controller?.signal;
          const finish = () => { signal?.removeEventListener("abort", cancel); resolve(); };
          const timer = window.setTimeout(finish, Math.min(relationshipContractSeen ? 2000 : attempt * 2000, recovery.remaining(relationshipContractSeen)));
          const cancel = () => {
            window.clearTimeout(timer);
            signal?.removeEventListener("abort", cancel);
            reject(createMusicRequestTimeoutError("Music people", budget));
          };
          signal?.addEventListener("abort", cancel, { once: true });
          if (signal?.aborted) cancel();
        });
      }
    }
    requireCurrent(true);
    setMusicPeopleIndexCollection(accepted.rows, accepted.state, false);
    musicPeopleIndexLastGoodRows = accepted.rows.slice();
    musicPeopleIndexLoaded = true;
    renderMusicPeopleIndex({ shouldResetScroll: false });
    return true;
  });

  const hardStop = new Promise((_, reject) => {
    const stop = bounded => {
      const error = bounded ? new Error("Relationship recovery limit reached") : createMusicRequestTimeoutError("Music people", budget);
      error.musicPeopleRecovery = bounded ? "bounded" : null;
      recoveryLimitError = error;
      controller?.abort();
      reject(error);
    };
    hardTimer = window.setTimeout(() => stop(relationshipContractSeen), hardBudget);
    // An older backend keeps its original overall 45s bound, including page fan-out.
    legacyTimer = window.setTimeout(() => stop(false), budget);
  });
  request = Promise.race([work, hardStop])
    .catch(error => {
      if (current()) {
        musicPeopleIndexRecoveryState = error.musicPeopleRecovery || null;
        musicPeopleIndexLoaded = false;
        restoreMusicPeopleFallback();
        renderMusicPeopleIndex({ shouldResetScroll: false });
      }
      return false;
    })
    .finally(() => {
      window.clearTimeout(hardTimer);
      window.clearTimeout(legacyTimer);
      controller?.abort();
      if (current()) {
        musicPeopleIndex?.setAttribute("aria-busy", "false");
        musicPeopleIndexRequest = null;
        if (musicPeopleIndexDataState === "error") renderMusicPeopleIndex({ shouldResetScroll: false });
      }
    });
  musicPeopleIndexRequest = request;
  return request;
}

function getMusicShowsPayloadRows(payload) {
  const candidates = [
    payload?.data,
    payload?.rows,
    payload?.items,
    payload?.results,
    payload?.records,
    payload?.shows,
    payload?.source?.data,
    payload?.source?.rows,
    payload?.source?.items,
    payload?.source?.results,
    payload?.source?.records,
    payload?.source?.shows,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((row) => row && typeof row === "object");
    }
    if (candidate && typeof candidate === "object") {
      const nestedRows = Object.values(candidate).flatMap((value) => {
        if (Array.isArray(value)) {
          return value;
        }
        return value && typeof value === "object" ? [value] : [];
      });
      if (nestedRows.length > 0) {
        return nestedRows;
      }
    }
  }

  return [];
}

function getMusicVenuesPayloadRows(payload) {
  const candidates = [
    payload?.data,
    payload?.rows,
    payload?.items,
    payload?.results,
    payload?.records,
    payload?.venues,
    payload?.source?.data,
    payload?.source?.rows,
    payload?.source?.items,
    payload?.source?.results,
    payload?.source?.records,
    payload?.source?.venues,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((row) => row && typeof row === "object");
    }
    if (candidate && typeof candidate === "object") {
      const nestedRows = Object.values(candidate).flatMap((value) => {
        if (Array.isArray(value)) {
          return value;
        }
        return value && typeof value === "object" ? [value] : [];
      });
      if (nestedRows.length > 0) {
        return nestedRows;
      }
    }
  }

  return [];
}

function normalizeMusicVenueSlugValue(value) {
  return String(value || "")
    .trim()
    .replace(/^mv[_-]/i, "")
    .replace(/_/g, "-")
    .replace(/\s+/g, "-")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function getMusicVenueId(venue) {
  return String(venue?.venue_id || venue?.venueId || venue?.id || "").trim();
}

function venueIdToSlug(venueId, venueRecord = null) {
  const explicitSlug = normalizeMusicVenueSlugValue(
    venueRecord?.slug
    || venueRecord?.venue_slug
    || venueRecord?.venueSlug
  );
  if (explicitSlug) {
    return explicitSlug;
  }

  const idSlug = normalizeMusicVenueSlugValue(venueId);
  if (idSlug) {
    return idSlug;
  }

  return normalizeMusicVenueSlugValue(getMusicVenueName(venueRecord));
}

function getMusicVenueSlug(venue) {
  return venueIdToSlug(getMusicVenueId(venue), venue);
}

function venueSlugToVenue(slug) {
  const normalizedSlug = normalizeMusicVenueSlugValue(slug);
  if (!normalizedSlug || musicVenuesDataState !== "live") {
    return null;
  }

  return musicVenuesCollection.find((venue) => {
    const slugCandidates = [
      getMusicVenueSlug(venue),
      venue?.slug,
      venue?.venue_slug,
      venue?.venueSlug,
      venue?.venue_id,
      venue?.venueId,
      venue?.id,
    ];
    return slugCandidates
      .map(normalizeMusicVenueSlugValue)
      .some((candidate) => candidate === normalizedSlug);
  }) || null;
}

function getMusicVenueRouteUrl(venue) {
  const slug = typeof venue === "object"
    ? getMusicVenueSlug(venue)
    : normalizeMusicVenueSlugValue(venue);
  return `${routePaths.musicVenues}/${encodeURIComponent(slug || "venue-pending")}`;
}

function getMusicVenueEventsRouteUrl(venue) {
  return getMusicVenueRouteUrl(venue) + "/events";
}

function normalizeMusicVenueRow(record) {
  const source = record && typeof record === "object" ? record : {};
  const venueId = String(source.venue_id || source.venueId || source.id || source.slug || "").trim();
  const venueName = String(source.venue_name || source.venueName || source.venue || source.name || source.title || "").trim();

  return {
    ...source,
    venueId,
    venueName,
  };
}

function normalizeMusicVenues(payload) {
  return getMusicVenuesPayloadRows(payload)
    .map(normalizeMusicVenueRow)
    .filter((venue) => venue.venueId && isReadableMusicVenueName(venue.venueName));
}

function setMusicVenuesCollection(rows, stateName = "live") {
  musicVenuesCollection = Array.isArray(rows) ? rows : [];
  musicVenuesDataState = stateName;
}

function findMusicVenueById(venueId) {
  const normalizedVenueId = String(venueId || "").trim().toLowerCase();
  const normalizedSlug = normalizeMusicVenueSlugValue(venueId);
  if (!normalizedVenueId) {
    return null;
  }

  const fallbackVenues = getMockCollection("musicVenues", { clone: false });
  const searchRows = [
    ...(Array.isArray(musicVenuesCollection) ? musicVenuesCollection : []),
    ...(Array.isArray(fallbackVenues) ? fallbackVenues : []),
  ];

  return searchRows.find((venue) => {
    const venueKeys = [
      venue.venueId,
      venue.venue_id,
      venue.id,
      venue.slug,
    ];
    return venueKeys.some((key) => String(key || "").trim().toLowerCase() === normalizedVenueId)
      || getMusicVenueSlug(venue) === normalizedSlug;
  }) || null;
}

function requestMusicVenuesData() {
  if (musicVenuesLoaded) {
    return Promise.resolve(true);
  }
  if (musicVenuesRequest) {
    return musicVenuesRequest;
  }
  if (typeof fetch !== "function") {
    return Promise.resolve(false);
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), MUSIC_VENUES_TIMEOUT_MS)
    : 0;
  const apiUrl = new URL(MUSIC_VENUES_API_ROUTE, MUSIC_BANDS_INDEX_API_BASE_URL);

  musicVenuesDataState = "loading";
  if (getRouteFromUrl().name === "music-venues") {
    renderMusicVenuesResults();
  }
  musicVenuesRequest = withMusicRequestTimeout(fetch(apiUrl, {
    cache: "no-store",
    signal: controller?.signal,
  }), controller, MUSIC_VENUES_TIMEOUT_MS, "Music venues")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Music venues request failed (${response.status})`);
      }
      return response.json();
    })
    .then((payload) => {
      const liveRows = normalizeMusicVenues(payload);
      if (liveRows.length === 0) {
        if (hasMusicExplicitEmptyPayload(payload, ["data", "rows", "items", "results", "records", "venues"])) {
          setMusicVenuesCollection([], "empty");
          musicVenuesLoaded = true;
          if (getRouteFromUrl().name === "music-venues") {
            renderMusicVenuesResults();
          }
          return true;
        }
        throw new Error("Music venues response contained no usable rows");
      }

      setMusicVenuesCollection(liveRows, "live");
      musicVenuesLoaded = true;
      return true;
    })
    .catch(() => {
      musicVenuesDataState = "error";
      if (getRouteFromUrl().name === "music-venues") {
        renderMusicVenuesResults();
      }
      return false;
    })
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      musicVenuesRequest = null;
    });

  return musicVenuesRequest;
}

function normalizeMusicVenueState(value) {
  const rawState = String(value || "").trim();
  if (!rawState) {
    return "";
  }
  const uppercaseState = rawState.toUpperCase();
  if (musicVenueStateCodes.includes(uppercaseState)) {
    return uppercaseState;
  }
  return musicVenueStateAliases[uppercaseState] || "";
}

function getMusicVenueState(venue) {
  return normalizeMusicVenueState(
    venue?.state
    || venue?.state_abbr
    || venue?.stateAbbr
    || venue?.location_state
    || venue?.locationState
    || venue?.venue_details?.state
    || venue?.venueDetails?.state
  );
}

function getMusicVenueName(venue) {
  return String(venue?.venueName || venue?.venue_name || venue?.venue || venue?.name || venue?.title || "Venue Pending").trim();
}

function getMusicVenueLocationText(venue) {
  const city = String(venue?.city || venue?.location_city || venue?.locationCity || venue?.venue_details?.city || venue?.venueDetails?.city || "").trim();
  const state = getMusicVenueState(venue) || String(venue?.state || venue?.venue_details?.state || venue?.venueDetails?.state || "").trim();
  return [city, state].filter(Boolean).join(", ") || String(venue?.location || "Location Pending").trim();
}

function getMusicVenueShowCount(venue) {
  const count = Number.parseInt(
    venue?.showCount
    || venue?.show_count
    || venue?.eventCount
    || venue?.event_count
    || venue?.stats?.showCount
    || venue?.stats?.shows
    || venue?.stats?.eventCount,
    10
  );
  return Number.isFinite(count) && count >= 0 ? count : null;
}

function getMusicVenueDossierPhotoTotal(venue) {
  if (!venue || musicVenuesDataState !== "live") return null;
  const census = venue.photo_census;
  // Keep HARMONY-03F integer validation; Sheet and Highlights totals are not a census.
  if (census?.definition !== "music_venue_unique_photographs_v1" || census.status !== "complete" ||
      census.complete !== true || String(census.venue_id) !== String(getMusicVenueId(venue)) ||
      typeof census.verifiedAt !== "string" || !Number.isFinite(Date.parse(census.verifiedAt))) return null;
  return readSetAlbumPhotoTotal(census.total);
}

let musicVenueCensusRequest = null;
function syncMusicVenuePhotoCensus(venue, slug) {
  const context = v3RouteContext;
  const id = venue && getMusicVenueId(venue);
  if (!id || musicVenuesDataState !== "live") {
    musicVenueCensusRequest?.controller?.abort();
    musicVenueCensusRequest = null;
    setMusicVenueDetailRelationshipCount("photos", null);
    return;
  }
  if (musicVenueCensusRequest?.context === context && musicVenueCensusRequest?.id === id) return;
  musicVenueCensusRequest?.controller?.abort();
  const controller = new AbortController();
  const request = { context, id, controller };
  musicVenueCensusRequest = request;
  setMusicVenueDetailRelationshipCount("photos", null);
  const url = new URL(`/api/music/venues/${encodeURIComponent(id)}/photo-census`, MUSIC_BANDS_INDEX_API_BASE_URL);
  const ownsView = () => musicVenueCensusRequest === request && v3RouteContext === context &&
    venueDetail.dataset.venueSlug === slug && venueDetail.dataset.venueId === String(id) &&
    context.route?.name === "music-venue-detail";
  const timeout = window.setTimeout(() => controller.abort(), MUSIC_VENUES_TIMEOUT_MS);
  fetch(url, { cache: "no-store", signal: controller.signal })
    .then(response => response.ok ? response.json() : null)
    .then(payload => {
      if (ownsView()) setMusicVenueDetailRelationshipCount("photos", payload?.ok === true
        ? getMusicVenueDossierPhotoTotal({ ...venue, photo_census: payload.photo_census }) : null);
    })
    .catch(() => { if (ownsView()) setMusicVenueDetailRelationshipCount("photos", null); })
    .finally(() => window.clearTimeout(timeout));
}

function getMusicVenueArchiveMetrics(venue) {
  const linkedShows = musicShowsSetsDataState === "live" ? getMusicVenueShows(venue) : [];
  const photoCounts = linkedShows.map(show =>
    getMusicShowDetailPhotoCount(show) ?? readSetAlbumPhotoTotal(show?.stats?.photos)
  );
  const venuePhotoTotal = readSetAlbumPhotoTotal(
    venue?.photoCount, venue?.photo_count, venue?.photos,
    venue?.stats?.photoCount, venue?.stats?.photos, venue?.stats?.totalPhotos
  );
  // Only sum linked shows when each has a verified photo count.
  const photos = photoCounts.length && photoCounts.every(count => count !== null)
    ? photoCounts.reduce((total, count) => total + count, 0)
    : venuePhotoTotal;

  return {
    events: linkedShows.length || getMusicVenueShowCount(venue) || 0,
    photos,
  };
}

function getMusicVenueAddedTimestamp(venue) {
  const dateCandidates = [
    venue?.created_at,
    venue?.createdAt,
    venue?.date_added,
    venue?.dateAdded,
    venue?.added_at,
    venue?.addedAt,
    venue?.updated_at,
    venue?.updatedAt,
    venue?.imported_at,
    venue?.importedAt,
  ];

  for (const candidate of dateCandidates) {
    const timestamp = Date.parse(String(candidate || ""));
    if (Number.isFinite(timestamp)) {
      return timestamp;
    }
  }

  return null;
}

function getMusicVenueSearchText(venue) {
  return [
    getMusicVenueName(venue),
    venue?.city,
    venue?.state,
    getMusicVenueState(venue),
    venue?.region,
    venue?.location_label,
    getMusicVenueLocationText(venue),
  ].map((value) => String(value || "").toLowerCase()).join(" ");
}

function renderMusicVenueSectorSummary(venues, sectorCount) {
  musicVenuesSectors.hidden = !musicVenuesLoaded;
  musicVenuesSectorSteps.forEach(button => { button.disabled = sectorCount < 2; });

  if (!venues.length) {
    musicVenuesRange.textContent = "";
    return;
  }

  const states = venues.map(venue => getMusicVenueState(venue)
    || String(venue?.state || venue?.state_abbr || venue?.stateAbbr || venue?.location_state
      || venue?.locationState || venue?.venue_details?.state || venue?.venueDetails?.state || "").trim());
  const knownStates = [...new Set(states.filter(Boolean))].sort((left, right) => left.localeCompare(right));
  const stateNames = knownStates.length === 1
    ? Object.keys(musicVenueStateAliases).find(name => musicVenueStateAliases[name] === knownStates[0])
      ?.toLowerCase().replace(/\b\w/g, initial => initial.toUpperCase()) || knownStates[0]
    : knownStates.join(" / ");
  const stateLabel = (stateNames ? stateNames + " Venues" : "Venues") + (states.includes("") ? " (state pending)" : "");
  const initials = venues.map(venue => getMusicVenueName(venue).match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() || "")
    .filter(Boolean).sort((left, right) => left.localeCompare(right));
  const first = initials[0];
  const last = initials[initials.length - 1];
  const range = first === last ? first : first + "–" + last;
  musicVenuesRange.textContent = [stateLabel, range].filter(Boolean).join(" — ");
}

function getMusicVenuesArchiveRows() {
  return (musicVenuesLoaded ? musicVenuesCollection : [])
    .filter((venue) => getMusicVenueSlug(venue))
    .sort((left, right) => getMusicVenueName(left).localeCompare(getMusicVenueName(right)));
}

function normalizeActiveMusicVenueFilters(rows) {
  const stateOptions = new Set(rows.map(getMusicVenueState).filter(Boolean));
  if (activeMusicVenueStateFilter && !stateOptions.has(activeMusicVenueStateFilter)) {
    activeMusicVenueStateFilter = "";
  }
}

function getFilteredMusicVenues() {
  const rows = getMusicVenuesArchiveRows();
  normalizeActiveMusicVenueFilters(rows);
  const searchTerm = activeMusicVenueSearch.trim().toLowerCase();

  const filteredRows = rows.filter((venue) => {
    if (activeMusicVenueStateFilter && getMusicVenueState(venue) !== activeMusicVenueStateFilter) {
      return false;
    }
    if (!searchTerm) {
      return true;
    }
    return getMusicVenueSearchText(venue).includes(searchTerm);
  });

  return sortMusicVenueRows(filteredRows);
}

function sortMusicVenueRows(rows) {
  const sortValue = musicVenueSortOptions.some((option) => option.value === activeMusicVenueSort)
    ? activeMusicVenueSort
    : "az";
  const sortedRows = [...rows];
  const sortByName = (left, right) => getMusicVenueName(left).localeCompare(getMusicVenueName(right));

  if (sortValue === "events") {
    return sortedRows.sort((left, right) =>
      getMusicVenueArchiveMetrics(right).events - getMusicVenueArchiveMetrics(left).events || sortByName(left, right)
    );
  }
  if (sortValue === "photos") {
    return sortedRows.sort((left, right) =>
      (getMusicVenueArchiveMetrics(right).photos ?? -1) - (getMusicVenueArchiveMetrics(left).photos ?? -1) || sortByName(left, right)
    );
  }
  if (sortValue === "newest") {
    return sortedRows.sort((left, right) => {
      const leftTimestamp = getMusicVenueAddedTimestamp(left);
      const rightTimestamp = getMusicVenueAddedTimestamp(right);
      if (Number.isFinite(leftTimestamp) && Number.isFinite(rightTimestamp)) {
        return rightTimestamp - leftTimestamp || sortByName(left, right);
      }
      if (Number.isFinite(leftTimestamp)) {
        return -1;
      }
      if (Number.isFinite(rightTimestamp)) {
        return 1;
      }
      return sortByName(left, right);
    });
  }

  return sortedRows.sort(sortByName);
}

function updateMusicVenuesFilter(filterName, value, event = null) {
  settleHarmonyRegistryActivation();
  settleMusicVenueSectorTransition();
  inspectedMusicVenueSlug = "";
  const analyticsBefore = beginMusicArchiveControl(event, "venues");
  activeMusicVenueSector = 0;
  if (filterName === "search") {
    activeMusicVenueSearch = String(value || "");
    renderMusicVenuesResults();
    reportMusicArchiveControl(event, "venues", analyticsBefore, "search");
    return;
  } else if (filterName === "state") {
    activeMusicVenueStateFilter = normalizeMusicVenueState(value);
  } else if (filterName === "sort") {
    activeMusicVenueSort = musicVenueSortOptions.some((option) => option.value === value) ? value : "az";
  }
  renderMusicVenuesResults();
  reportMusicArchiveControl(event, "venues", analyticsBefore, "filter");
}

function resetMusicVenuesFilters(event = null) {
  settleHarmonyRegistryActivation();
  settleMusicVenueSectorTransition();
  inspectedMusicVenueSlug = "";
  const analyticsBefore = beginMusicArchiveControl(event, "venues");
  activeMusicVenueSearch = "";
  activeMusicVenueStateFilter = "";
  activeMusicVenueSort = "az";
  activeMusicVenueSector = 0;
  renderMusicVenuesArchive();
  musicVenuesFilters.scrollTop = 0;
  musicVenuesFilters.querySelector("[data-music-venues-filter='search']")?.focus({ preventScroll: true });
  reportMusicArchiveControl(event, "venues", analyticsBefore, "filter");
}

function createMusicVenuesFilterField(labelText, fieldName, options, activeValue, allLabel = "") {
  const label = document.createElement("label");
  label.className = "music-venues-filter-field";

  const labelSpan = document.createElement("span");
  labelSpan.className = "music-venues-filter-label";
  labelSpan.textContent = labelText;

  const select = document.createElement("select");
  select.className = "music-venues-filter-select";
  select.dataset.musicVenuesFilter = fieldName;
  select.setAttribute("aria-label", `Filter venues by ${labelText.toLowerCase()}`);

  if (allLabel) {
    const allOption = document.createElement("option");
    allOption.value = "";
    allOption.textContent = allLabel;
    select.append(allOption);
  }
  options.forEach((option) => {
    const optionElement = document.createElement("option");
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    select.append(optionElement);
  });
  select.value = activeValue;
  select.addEventListener("change", (event) => {
    updateMusicVenuesFilter(fieldName, select.value, event);
  });

  label.append(labelSpan, select);
  return label;
}

function createMusicVenuesFilters(rows) {
  const filters = document.createElement("section");
  filters.className = "music-venues-filter-bar";
  filters.setAttribute("aria-label", "Venue archive filters");

  const searchLabel = document.createElement("label");
  searchLabel.className = "music-venues-filter-field";
  const searchText = document.createElement("span");
  searchText.className = "music-venues-filter-label";
  searchText.textContent = "Search Venue";
  const searchInput = document.createElement("input");
  searchInput.className = "music-venues-search-input";
  searchInput.type = "search";
  searchInput.autocomplete = "off";
  searchInput.placeholder = "Name / city";
  searchInput.value = activeMusicVenueSearch;
  searchInput.dataset.musicVenuesFilter = "search";
  searchInput.addEventListener("input", (event) => {
    updateMusicVenuesFilter("search", searchInput.value, event);
  });
  searchLabel.append(searchText, searchInput);

  const states = getMusicShowsUniqueOptions(rows, getMusicVenueState)
    .map((state) => ({ value: state, label: state }));

  const resetButton = document.createElement("button");
  resetButton.className = "music-venues-filter-reset";
  resetButton.type = "button";
  resetButton.textContent = "Reset Filters";
  resetButton.addEventListener("click", resetMusicVenuesFilters);

  filters.append(
    searchLabel,
    createMusicVenuesFilterField("State", "state", states, activeMusicVenueStateFilter, "All States"),
    createMusicVenuesFilterField("Sort", "sort", musicVenueSortOptions, activeMusicVenueSort),
    resetButton
  );

  return filters;
}

function renderMusicVenuesFilters(rows = getMusicVenuesArchiveRows()) {
  if (!musicVenuesFilters) {
    return;
  }

  const activeElement = document.activeElement;
  const filterName = musicVenuesFilters.contains(activeElement) && activeElement.dataset.musicVenuesFilter;
  const selectionStart = filterName === "search" ? activeElement.selectionStart : null;
  const selectionEnd = filterName === "search" ? activeElement.selectionEnd : null;

  musicVenuesFilters.replaceChildren(createMusicVenuesFilters(rows));

  if (filterName) {
    const control = musicVenuesFilters.querySelector('[data-music-venues-filter="' + filterName + '"]');
    control?.focus({ preventScroll: true });
    if (Number.isInteger(selectionStart) && Number.isInteger(selectionEnd)) {
      control?.setSelectionRange(selectionStart, selectionEnd);
    }
  }
}

function createMusicVenueBeacon(venue) {
  const beacon = document.createElement("li");
  beacon.className = "music-venue-beacon";
  beacon.dataset.venueSlug = getMusicVenueSlug(venue);

  const label = document.createElement("span");
  label.className = "music-venue-beacon-label";
  const name = document.createElement("strong");
  name.textContent = getMusicVenueName(venue);
  const location = document.createElement("span");
  location.textContent = getMusicVenueLocationText(venue);
  label.append(name, location);

  const link = document.createElement("a");
  link.className = "music-venue-beacon-link";
  link.href = getMusicVenueRouteUrl(venue);
  link.setAttribute("aria-label", "Inspect " + name.textContent);
  const icon = document.createElement("span");
  icon.className = "music-venue-beacon-inspect";
  icon.setAttribute("aria-hidden", "true");
  link.append(icon);
  link.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (harmonyVenuePassage || musicVenueProjection || harmonyRegistryActivation || musicVenueSectorTransition
        || getRouteFromUrl().name !== "music-venues" || !musicVenuesIndex.classList.contains("is-active")) return;

    startHarmonyVenuePassage(venue, beacon);
  });

  beacon.append(label, link);
  return beacon;
}

function focusMusicVenueDossierTitle() {
  if (venueDetailTitle && venueDetail?.getAttribute("aria-hidden") === "false") {
    venueDetailTitle.tabIndex = -1;
    venueDetailTitle.focus({ preventScroll: true });
  }
}

function startHarmonyVenuePassage(venue, selectedBeacon) {
  const slug = selectedBeacon.dataset.venueSlug;
  const navigate = () => {
    inspectedMusicVenueSlug = slug;
    navigateToMusicVenueDetail(venue);
  };
  const navigateImmediately = () => {
    navigate();
    focusMusicVenueDossierTitle();
  };
  if (reducedMotion.matches || typeof shell?.animate !== "function" || typeof AbortController !== "function") {
    navigateImmediately();
    return;
  }

  const shellBox = shell.getBoundingClientRect();
  const stage = musicVenueConnections.getBoundingClientRect();
  const listBox = musicVenuesList.getBoundingClientRect();
  const listTop = listBox.top + musicVenuesList.clientTop;
  const viewport = { top: listTop, bottom: listTop + musicVenuesList.clientHeight };
  const visible = [...musicVenueBeacons.children].map((beacon, index) => ({ beacon, index, box: beacon.getBoundingClientRect() }))
    .filter(({ box }) => box.width && box.height && box.bottom > viewport.top && box.top < viewport.bottom);
  if (!stage.width || !stage.height || !visible.some(({ beacon }) => beacon === selectedBeacon)) {
    navigateImmediately();
    return;
  }

  const sourceContext = v3RouteContext;
  const sourceUrl = location.href;
  const destinationUrl = new URL(getMusicVenueRouteUrl(venue), location.href).href;
  const layer = document.createElement("div");
  layer.className = "harmony-venue-passage";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  const centerX = stage.left + stage.width / 2;
  const shortLandscape = window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
  let centerY = stage.top + stage.height * (shortLandscape ? 0.64 : 0.45);
  const stackOffset = (beacon, order) => beacon === selectedBeacon ? -19 : (order - (visible.length - 1) / 2) * 5;
  const stackScale = beacon => beacon === selectedBeacon ? 1.04 : 0.95;
  if (visible.some(({ box }) => box.top < viewport.top || box.bottom > viewport.bottom)) {
    // Keep partially visible source cards clipped until the centered stack fits inside the old scrollport.
    const minY = Math.max(...visible.map(({ beacon, box }, order) =>
      viewport.top + box.height * stackScale(beacon) / 2 - stackOffset(beacon, order)));
    const maxY = Math.min(...visible.map(({ beacon, box }, order) =>
      viewport.bottom - box.height * stackScale(beacon) / 2 - stackOffset(beacon, order)));
    if (minY > maxY) {
      navigateImmediately();
      return;
    }
    centerY = Math.max(minY, Math.min(maxY, centerY));
    layer.style.clipPath = "inset(" + (viewport.top - shellBox.top) + "px 0 "
      + (shellBox.bottom - viewport.bottom) + "px)";
  }
  const plates = visible.map(({ beacon, index, box }, order) => {
    const plate = beacon.cloneNode(true);
    const selected = beacon === selectedBeacon;
    const depth = order - (visible.length - 1) / 2;
    const originalStyle = getComputedStyle(beacon);
    plate.classList.add("harmony-venue-passage__plate");
    plate.toggleAttribute("data-harmony-passage-selected", selected);
    const link = plate.querySelector("a");
    link.removeAttribute("href");
    link.style.gridColumn = index % 2 ? "1" : "2";
    link.style.gridRow = "1";
    const label = plate.querySelector(".music-venue-beacon-label");
    label.style.gridColumn = index % 2 ? "2" : "1";
    label.style.gridRow = "1";
    Object.assign(plate.style, {
      left: (box.left - shellBox.left) + "px",
      top: (box.top - shellBox.top) + "px",
      width: box.width + "px",
      height: box.height + "px",
      gridTemplateColumns: originalStyle.gridTemplateColumns,
      paddingInline: originalStyle.paddingInline,
      transform: "none",
    });
    layer.append(plate);
    return {
      plate, selected, scale: stackScale(beacon),
      x: centerX - (box.left + box.width / 2) + (selected ? 0 : depth * 2),
      y: centerY - (box.top + box.height / 2) + stackOffset(beacon, order),
    };
  });

  const abort = new AbortController();
  const passage = { animations: [], frame: 0, destinationContext: null, committing: false };
  const ownsSource = () => v3RouteContext === sourceContext && location.href === sourceUrl;
  const ownsDestination = () => passage.destinationContext && v3RouteContext === passage.destinationContext
    && location.href === destinationUrl;
  const cancel = (restoreFocus = false) => {
    if (harmonyVenuePassage !== passage) return;
    harmonyVenuePassage = null;
    abort.abort();
    clearTimeout(passage.backTimer);
    cancelAnimationFrame(passage.frame);
    passage.animations.forEach(animation => animation.cancel());
    layer.remove();
    delete shell.dataset.harmonyVenuePassage;
    if (musicVenuesIndex.classList.contains("is-active")) musicVenuesIndex.inert = false;
    if (ownsSource()) {
      if (passage.refreshAfterCancel) renderMusicVenuesResults();
      if (restoreFocus) focusMusicVenueBeacon(slug);
    }
  };
  const finishImmediately = () => {
    if (harmonyVenuePassage !== passage) return;
    const canNavigate = ownsSource();
    const canFocus = ownsDestination();
    cancel();
    if (canNavigate) navigateImmediately();
    else if (canFocus) focusMusicVenueDossierTitle();
  };
  passage.cancel = cancel;
  passage.finishImmediately = finishImmediately;
  harmonyVenuePassage = passage;

  const watchOwner = () => {
    if (!ownsSource() && !ownsDestination()) {
      cancel();
      return;
    }
    passage.frame = requestAnimationFrame(watchOwner);
  };
  passage.frame = requestAnimationFrame(watchOwner);
  window.addEventListener("popstate", () => cancel(), { capture: true, signal: abort.signal });
  window.addEventListener("resize", finishImmediately, { signal: abort.signal });
  shell.addEventListener("click", event => {
    const target = event.target;
    if (!target?.closest?.("[data-portfolio-engine]")) return;
    if (ownsDestination() && target.closest("[data-prototype-engine-return], [data-shell-back]")
        && shouldShellBackUseHistory(v3RouteContext.route)) {
      if (!passage.backTimer) {
        // Native Back can arrive on a later frame. Keep the unfinished title covered until then.
        passage.animations.filter(animation => animation.playState === "running").forEach(animation => animation.pause());
        passage.backTimer = setTimeout(() => {
          if (ownsDestination() && shellBackPendingEntry === v3RouteContext.entry) shellBackPendingEntry = null;
          finishImmediately();
        }, 500);
      }
      return;
    }
    cancel();
  }, { capture: true, signal: abort.signal });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && ownsSource()) cancel(true);
  }, { capture: true, signal: abort.signal });

  shell.append(layer);
  shell.dataset.harmonyVenuePassage = "converging";
  musicVenuesIndex.inert = true;

  const play = (node, frames, duration, easing) => {
    const animation = node.animate(frames, { duration, easing, fill: "both" });
    passage.animations.push(animation);
    return animation.finished;
  };
  const transform = (x, y, scale) => `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  const selected = plates.find(entry => entry.selected);
  const settleSource = () => harmonyVenuePassage === passage && ownsSource();
  async function run() {
    await Promise.all([
      ...plates.map(entry => {
        entry.stack = transform(entry.x, entry.y, entry.scale);
        return play(entry.plate, [
          { transform: "none", opacity: 1 },
          { opacity: 1, offset: 0.45 },
          { transform: entry.stack, opacity: entry.selected ? 1 : 0 },
        ], 340, "cubic-bezier(.25,.7,.25,1)");
      }),
      play(musicVenueConnections, [{ opacity: 1 }, { opacity: 0 }], 180, "ease-out"),
      play(harmonySigil, [{ opacity: 1 }, { opacity: 0 }], 280, "ease-out"),
    ]);
    if (!settleSource()) return cancel();
    shell.dataset.harmonyVenuePassage = "hold";
    await play(selected.plate, [{ opacity: 1 }, { opacity: 1 }], 125, "linear");
    if (!settleSource()) return cancel();

    const name = selected.plate.querySelector("strong");
    const nameBox = name.getBoundingClientRect();
    shell.dataset.harmonyVenuePassage = "handoff";
    passage.committing = true;
    try {
      navigate();
      passage.destinationContext = v3RouteContext;
    } finally {
      passage.committing = false;
    }

    // The existing forward scroller reset runs before this frame.
    await new Promise(resolve => requestAnimationFrame(resolve));
    if (harmonyVenuePassage !== passage || !ownsDestination()) return cancel();
    const titleBox = venueDetailTitle?.getBoundingClientRect();
    if (!titleBox?.width || !titleBox.height || !nameBox.width || !nameBox.height) return finishImmediately();

    const ghost = document.createElement("div");
    ghost.className = "venue-detail-title harmony-venue-passage__title";
    ghost.textContent = venueDetailTitle.textContent;
    Object.assign(ghost.style, {
      left: (titleBox.left - shellBox.left) + "px",
      top: (titleBox.top - shellBox.top) + "px",
      width: titleBox.width + "px",
    });
    layer.append(ghost);
    layer.style.removeProperty("clip-path");
    name.style.visibility = "hidden";
    const fromX = nameBox.left + nameBox.width / 2 - titleBox.left - titleBox.width / 2;
    const fromY = nameBox.top + nameBox.height / 2 - titleBox.top - titleBox.height / 2;
    const fromScale = Math.min(1, nameBox.width / titleBox.width, nameBox.height / titleBox.height);
    await Promise.all([
      play(ghost, [{ transform: transform(fromX, fromY, fromScale) }, { transform: "none" }], 360, "cubic-bezier(.25,.68,.25,1)"),
      ...plates.map(entry => play(entry.plate, [
        { transform: entry.stack, opacity: entry.selected ? 1 : 0 },
        { transform: transform(entry.x, entry.y + 10, 0.78), opacity: 0 },
      ], 260, "ease-out")),
    ]);
    if (!passage.backTimer) finishImmediately();
  }
  run().catch(finishImmediately);
}

function startHarmonyVenueReturn(sourceRoute, targetRoute, historyState, restore) {
  const snapshot = historyState?.v3Resume;
  const entry = historyState?.v3EntryId;
  const slug = normalizeMusicVenueSlugValue(sourceRoute?.venueSlug);
  if (sourceRoute?.name !== "music-venue-detail" || targetRoute.name !== "music-venues"
      || !entry || !v3EntriesRenderedInDocument.has(entry) || snapshot?.version !== V3_RESUME_VERSION
      || snapshot.entry !== entry || snapshot.url !== targetRoute.canonicalUrl || snapshot.ui?.browsing !== true
      || !slug || normalizeMusicVenueSlugValue(snapshot.ui.inspectedVenue) !== slug
      || !musicVenuesLoaded || !venueDetail.dataset.venueId || venueDetail.dataset.venueSlug !== slug
      || venueDetail.getAttribute("aria-hidden") !== "false" || shell?.classList.contains("is-lightbox-view")
      || reducedMotion.matches || typeof shell?.animate !== "function" || typeof AbortController !== "function") return false;

  const shellBox = shell.getBoundingClientRect();
  const titleBox = venueDetailTitle.getBoundingClientRect();
  const scrollerBox = musicNexusShell.getBoundingClientRect();
  const engineTop = shell.querySelector("[data-portfolio-engine]")?.getBoundingClientRect().top || shellBox.bottom;
  const visibleTop = scrollerBox.top + musicNexusShell.clientTop;
  const visibleBottom = Math.min(visibleTop + musicNexusShell.clientHeight, engineTop);
  if (!titleBox.width || !titleBox.height || titleBox.height + 20 > visibleBottom - visibleTop) return false;
  const carriesVisibleTitle = titleBox.bottom > visibleTop && titleBox.top < visibleBottom;
  const sourceTitleClipped = carriesVisibleTitle && (titleBox.top < visibleTop || titleBox.bottom > visibleBottom);
  const ghost = document.createElement("div");
  ghost.className = "venue-detail-title harmony-venue-passage__title";
  ghost.textContent = venueDetailTitle.textContent;
  // A scrolled-out title emerges from a visible origin after the actual content has receded.
  const titleLeft = carriesVisibleTitle ? titleBox.left : shellBox.left + (shellBox.width - titleBox.width) / 2;
  const titleTop = carriesVisibleTitle ? titleBox.top : Math.max(visibleTop + 12,
    Math.min(visibleBottom - titleBox.height - 8, titleBox.top + musicNexusShell.scrollTop));
  Object.assign(ghost.style, {
    left: (titleLeft - shellBox.left) + "px", top: (titleTop - shellBox.top) + "px", width: titleBox.width + "px",
    opacity: carriesVisibleTitle ? "1" : "0",
  });
  const layer = document.createElement("div");
  layer.className = "harmony-venue-passage";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  if (sourceTitleClipped) {
    // Preserve the visible slice of the real scrolled title through the descent.
    layer.style.clipPath = "inset(" + (visibleTop - shellBox.top) + "px 0 " + (shellBox.bottom - visibleBottom) + "px)";
  }
  layer.append(ghost);

  const sourceContext = v3RouteContext;
  const controller = new AbortController();
  const passage = { animations: [], frame: 0, destination: null, restored: false, lockedRegistry: false };
  const ownsEntry = () => history.state?.v3EntryId === entry && getRouteFromUrl().name === "music-venues";
  const ownsView = () => harmonyVenueReturn === passage && ownsEntry()
    && v3RouteContext === (passage.destination || sourceContext);
  const commit = () => {
    if (passage.restored || !ownsView()) return;
    passage.restored = true;
    restore();
    passage.destination = v3RouteContext;
  };
  const clean = () => {
    if (harmonyVenueReturn !== passage) return;
    harmonyVenueReturn = null;
    controller.abort();
    cancelAnimationFrame(passage.frame);
    passage.animations.forEach(animation => animation.cancel());
    layer.remove();
    delete shell.dataset.harmonyVenueReturn;
    delete venueDetail.dataset.harmonyReturnTitleCarried;
    if (v3RouteContext === sourceContext) venueDetail.inert = false;
    if (passage.lockedRegistry && v3RouteContext === passage.destination) {
      musicVenuesIndex.inert = false;
      if (ownsEntry()) focusMusicVenueBeacon(slug);
    }
  };
  const finish = () => {
    try { commit(); }
    finally { clean(); }
  };
  const watchOwner = () => {
    if (!ownsView()) { clean(); return; }
    passage.frame = requestAnimationFrame(watchOwner);
  };
  harmonyVenueReturn = passage;
  passage.frame = requestAnimationFrame(watchOwner);
  const signal = controller.signal;
  window.addEventListener("popstate", clean, { capture: true, signal });
  window.addEventListener("pagehide", finish, { signal });
  window.addEventListener("resize", finish, { signal });
  window.visualViewport?.addEventListener("resize", finish, { signal });
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) finish(); }, { signal });
  shell.addEventListener("click", event => {
    if (event.target?.closest?.("[data-portfolio-engine]")
        && !event.target.closest("[data-prototype-engine-return], [data-shell-back]")) finish();
  }, { capture: true, signal });

  shell.dataset.harmonyVenueReturn = "departing";
  if (carriesVisibleTitle) venueDetail.dataset.harmonyReturnTitleCarried = "";
  venueDetail.inert = true;
  shell.append(layer);
  const play = (node, frames, duration, easing) => {
    const animation = node.animate(frames, { duration, easing, fill: "both" });
    passage.animations.push(animation);
    if (passage.backTimer) animation.pause();
    const finished = animation.finished;
    finished.catch(() => {});
    return finished;
  };
  const transform = (x, y, scale) => "translate3d(" + x + "px, " + y + "px, 0) scale(" + scale + ")";
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

  async function run() {
    await Promise.all([
      play(venueDetail, [{ opacity: 1 }, { opacity: 0 }], 130, "ease-out"),
      !carriesVisibleTitle && play(ghost, [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], 130, "linear"),
    ]);
    if (!ownsView()) return clean();
    commit();
    const deadline = performance.now() + 180;
    do { await nextFrame(); } while (ownsView() && v3RouteContext.pending && performance.now() < deadline);
    if (!ownsView() || v3RouteContext.pending || !musicVenuesIndex.classList.contains("is-active")) return clean();

    const list = musicVenuesList.getBoundingClientRect();
    const top = list.top + musicVenuesList.clientTop;
    const bottom = top + musicVenuesList.clientHeight;
    const stage = musicVenueConnections.getBoundingClientRect();
    const visible = [...musicVenueBeacons.children].map((beacon, index) => ({ beacon, index, box: beacon.getBoundingClientRect() }))
      .filter(({ box }) => box.width && box.height && box.top < bottom && box.bottom > top);
    const selectedIndex = visible.findIndex(({ beacon }) => beacon.dataset.venueSlug === slug);
    if (selectedIndex < 0 || !stage.width || !stage.height) return clean();
    const centerX = stage.left + stage.width / 2;
    const shortLandscape = window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
    let centerY = stage.top + stage.height * (shortLandscape ? 0.64 : 0.45);
    const stack = visible.map(({ beacon, index, box }, order) => {
      const selected = order === selectedIndex;
      const depth = order - (visible.length - 1) / 2;
      return { beacon, index, box, selected, y: selected ? -19 : depth * 5, x: selected ? 0 : depth * 2,
        scale: selected ? 1.04 : 0.95 };
    });
    const clipped = stack.some(({ box }) => box.top < top || box.bottom > bottom);
    if (clipped) {
      const minY = Math.max(...stack.map(({ box, y, scale }) => top + box.height * scale / 2 - y));
      const maxY = Math.min(...stack.map(({ box, y, scale }) => bottom - box.height * scale / 2 - y));
      if (minY > maxY) return clean();
      centerY = Math.max(minY, Math.min(maxY, centerY));
    }
    const plates = stack.map(({ beacon, index, box, selected, x, y, scale }) => {
      const plate = beacon.cloneNode(true);
      const style = getComputedStyle(beacon);
      plate.classList.add("harmony-venue-passage__plate");
      plate.toggleAttribute("data-harmony-passage-selected", selected);
      const link = plate.querySelector("a");
      link.removeAttribute("href");
      Object.assign(link.style, { gridColumn: index % 2 ? "1" : "2", gridRow: "1" });
      Object.assign(plate.querySelector(".music-venue-beacon-label").style, { gridColumn: index % 2 ? "2" : "1", gridRow: "1" });
      const stacked = transform(centerX - (box.left + box.width / 2) + x, centerY - (box.top + box.height / 2) + y, scale);
      Object.assign(plate.style, {
        left: (box.left - shellBox.left) + "px", top: (box.top - shellBox.top) + "px",
        width: box.width + "px", height: box.height + "px", transform: stacked, opacity: "0",
        gridTemplateColumns: style.gridTemplateColumns, paddingInline: style.paddingInline,
      });
      layer.append(plate);
      return { plate, stacked, selected };
    });
    const name = plates[selectedIndex].plate.querySelector("strong");
    const textBox = node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    };
    const nameBox = textBox(name);
    const ghostText = textBox(ghost);
    const ghostBox = ghost.getBoundingClientRect();
    if (!nameBox.width || !nameBox.height || !ghostText.width || !ghostText.height) return clean();
    name.style.visibility = "hidden";
    musicVenuesIndex.inert = true;
    passage.lockedRegistry = true;
    const scale = Math.min(1, nameBox.width / ghostText.width, nameBox.height / ghostText.height);
    const ghostCenterX = ghostBox.left + ghostBox.width / 2;
    const ghostCenterY = ghostBox.top + ghostBox.height / 2;
    const x = nameBox.left + nameBox.width / 2 - ghostCenterX - (ghostText.left + ghostText.width / 2 - ghostCenterX) * scale;
    const y = nameBox.top + nameBox.height / 2 - ghostCenterY - (ghostText.top + ghostText.height / 2 - ghostCenterY) * scale;
    shell.dataset.harmonyVenueReturn = "descending";
    await Promise.all([
      play(ghost, [{ transform: "none" }, { transform: transform(x, y, scale) }], 360, "cubic-bezier(.25,.68,.25,1)"),
      ...plates.map(({ plate, selected }) => play(plate, [{ opacity: 0 }, { opacity: selected ? 1 : 0 }], 220, "ease-out")),
    ]);
    if (!ownsView()) return clean();
    ghost.remove();
    layer.style.removeProperty("clip-path");
    name.style.visibility = "";
    shell.dataset.harmonyVenueReturn = "hold";
    await play(plates[selectedIndex].plate, [{ opacity: 1 }, { opacity: 1 }], 125, "linear");
    if (!ownsView()) return clean();
    if (clipped) layer.style.clipPath = "inset(" + (top - shellBox.top) + "px 0 " + (shellBox.bottom - bottom) + "px)";
    shell.dataset.harmonyVenueReturn = "spreading";
    const reveal = [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }];
    await Promise.all([
      ...plates.map(({ plate, stacked, selected }) => play(plate, [
        { transform: stacked, opacity: selected ? 1 : 0 }, { transform: "none", opacity: 1 },
      ], 340, "cubic-bezier(.25,.7,.25,1)")),
      play(musicVenuesIndex, reveal, 340, "ease-out"),
      play(harmonySigil, reveal, 340, "ease-out"),
    ]);
    clean();
  }
  run().catch(finish);
  return true;
}

function focusMusicVenueBeacon(slug) {
  const beacon = [...musicVenueBeacons.children].find(row => row.dataset.venueSlug === slug);
  const target = beacon?.querySelector("a") || musicVenuesList.querySelector("#music-venues-archive-title");
  target?.focus({ preventScroll: true });
}

function getMusicVenueProjectionLogo(venue) {
  for (const candidate of [venue.logo, venue.logo_url, venue.logoUrl]) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    const source = candidate.trim();
    const absolute = /^https?:\/\//i.test(source);
    try {
      const decoded = decodeURIComponent(source).trim();
      if (decoded.includes("\\") || (!absolute && /^(?:\/\/|[a-z][a-z0-9+.-]*:)/i.test(decoded))) continue;
      const url = new URL(source, document.baseURI);
      if (!absolute && url.origin !== location.origin) continue;
      if (!url.username && !url.password
          && (url.protocol === "https:" || (url.protocol === "http:" && url.origin === location.origin))) {
        return url.href;
      }
    } catch { /* An unusable recorded logo leaves the existing Harmony Sigil in place. */ }
  }
  return "";
}

function closeMusicVenueProjection(restoreFocus = false) {
  const projection = musicVenueProjection;
  if (!projection) return;

  musicVenueProjection = null;
  cancelAnimationFrame(projection.ownerFrame);
  projection.observer.disconnect();
  projection.animations.forEach(animation => animation.cancel());
  harmonyVenueProjection.hidden = true;
  harmonyVenueLogo.replaceChildren();
  harmonyEnterVenue.removeAttribute("href");
  delete musicVenuesIndex.dataset.harmonyProjection;
  musicVenuesList.inert = false;
  musicVenuesList.removeAttribute("aria-hidden");
  if (restoreFocus) {
    if (projection.refreshAfterClose) renderMusicVenuesResults();
    focusMusicVenueBeacon(projection.slug);
  }
}

async function openMusicVenueProjection(venue) {
  if (musicVenueProjection || harmonyRegistryActivation || musicVenueSectorTransition
      || getRouteFromUrl().name !== "music-venues") return;

  const context = v3RouteContext;
  const pathname = location.pathname;
  const projection = { venue, slug: getMusicVenueSlug(venue), animations: [], observer: null, ownerFrame: 0 };
  settleHarmonyFilterMotion();
  musicVenueProjection = projection;
  inspectedMusicVenueSlug = projection.slug;
  const ownsProjection = () => musicVenueProjection === projection && v3RouteContext === context
    && shell.dataset.shellRoute === "music-venues";
  projection.observer = new MutationObserver(() => {
    if (!ownsProjection()) closeMusicVenueProjection();
  });
  projection.observer.observe(shell, { attributes: true, attributeFilter: ["data-shell-route"] });

  harmonyVenueName.textContent = getMusicVenueName(venue);
  harmonyVenueLocation.textContent = getMusicVenueLocationText(venue);
  harmonyEnterVenue.href = getMusicVenueRouteUrl(venue);
  const logoUrl = getMusicVenueProjectionLogo(venue);
  if (logoUrl) {
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("load", () => {
      if (ownsProjection() && image.naturalWidth > 0) harmonyVenueLogo.replaceChildren(image);
    }, { once: true });
    image.src = logoUrl;
  }

  musicVenuesList.inert = true;
  musicVenuesList.setAttribute("aria-hidden", "true");
  musicVenuesIndex.dataset.harmonyProjection = "outgoing";
  const show = () => {
    if (!ownsProjection() || location.pathname !== pathname) return false;
    musicVenuesIndex.dataset.harmonyProjection = "visible";
    projection.animations.forEach(animation => animation.cancel());
    projection.animations = [];
    if (harmonyVenueProjection.hidden) {
      harmonyVenueProjection.hidden = false;
      harmonyVenueName.focus({ preventScroll: true });
    }
    return true;
  };
  projection.finishImmediately = () => {
    cancelAnimationFrame(projection.ownerFrame);
    if (!show() && musicVenueProjection === projection) closeMusicVenueProjection();
  };
  if (reducedMotion.matches || typeof harmonyVenueProjection.animate !== "function") {
    projection.finishImmediately();
    return;
  }

  const watchOwner = () => {
    if (!ownsProjection() || location.pathname !== pathname) {
      if (musicVenueProjection === projection) closeMusicVenueProjection();
      return;
    }
    projection.ownerFrame = requestAnimationFrame(watchOwner);
  };
  projection.ownerFrame = requestAnimationFrame(watchOwner);
  projection.animations = [musicVenuesList, musicVenueConnections].map(surface =>
    surface.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "both" })
  );
  await Promise.all(projection.animations.map(animation => animation.finished.catch(() => {})));
  if (!ownsProjection() || location.pathname !== pathname) {
    if (musicVenueProjection === projection) closeMusicVenueProjection();
    return;
  }
  if (!harmonyVenueProjection.hidden || !show()) return;

  const incoming = harmonyVenueProjection.animate(
    [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
    { duration: 300, easing: "ease-out" }
  );
  projection.animations = [incoming];
  await incoming.finished.catch(() => {});
  cancelAnimationFrame(projection.ownerFrame);
  if (musicVenueProjection === projection && !ownsProjection()) closeMusicVenueProjection();
}

function settleHarmonyRegistryActivation() {
  const activation = harmonyRegistryActivation;
  if (!activation) return;

  harmonyRegistryActivation = null;
  cancelAnimationFrame(activation.frame);
  activation.sigil.cancel();
  activation.pulse.remove();
  activation.inlays.forEach((inlay) => inlay.style.removeProperty("opacity"));
  for (const plate of [...musicVenueBeacons.children, ...musicVenueConnections.querySelectorAll("line")]) {
    plate.style.removeProperty("--harmony-nameplate-start");
  }
  delete musicVenuesIndex.dataset.harmonyActivation;
  musicVenuesIndex.style.removeProperty("--harmony-registry-time");
  musicVenueBeacons.inert = false;
  musicVenuesTools.inert = !areMusicVenuesFiltersOpen();
  musicVenuesSectors.inert = false;
}

function getHarmonyStudArrival(index, sigilY) {
  return HARMONY_PULSE_MS * (sigilY - musicVenueBeaconPoints[index][1]) / (sigilY - HARMONY_PULSE_END_Y);
}

function paintHarmonyRegistryPulse(activation, elapsed) {
  const { artLeft, artTop, scale, sigilY } = activation.projection;
  const travel = elapsed / HARMONY_PULSE_MS;
  const nearY = 666;
  const sourceY = sigilY + (HARMONY_PULSE_END_Y - sigilY) * travel;
  const halfWidth = sourceY > nearY
    ? 2 + 126 * (sigilY - sourceY) / (sigilY - nearY)
    : 18 + 110 * (sourceY - HARMONY_PULSE_END_Y) / (nearY - HARMONY_PULSE_END_Y);
  const x = artLeft + (836 + 18 * travel) * scale;
  const y = artTop + sourceY * scale;
  activation.pulse.setAttribute("d", "M" + (x - halfWidth * scale) + " " + y + " H" + (x + halfWidth * scale));
  activation.pulse.style.opacity = String(0.94 * Math.min(1, 0.6 + travel * 8, (1 - travel) * 28));
}

function paintHarmonyRegistryActivation(activation, elapsed) {
  musicVenuesIndex.style.setProperty("--harmony-registry-time", String(elapsed));
  if (elapsed < HARMONY_PULSE_MS) {
    if (musicVenuesIndex.dataset.harmonyActivation !== "pulse") musicVenuesIndex.dataset.harmonyActivation = "pulse";
    paintHarmonyRegistryPulse(activation, elapsed);
  } else if (musicVenuesIndex.dataset.harmonyActivation !== "nameplates") {
    musicVenuesIndex.dataset.harmonyActivation = "nameplates";
    activation.pulse.remove();
  }
  if (elapsed <= HARMONY_PULSE_MS + HARMONY_STUD_LIGHT_MS) {
    activation.inlays.forEach((inlay, index) => {
      const arrival = getHarmonyStudArrival(index, activation.projection.sigilY);
      const light = Math.max(0, Math.min(1, (elapsed - arrival) / HARMONY_STUD_LIGHT_MS));
      inlay.style.opacity = String(0.14 + 0.86 * light);
    });
  } else {
    activation.inlays.forEach((inlay) => inlay.style.removeProperty("opacity"));
  }
}

function startHarmonyRegistryActivation() {
  if (reducedMotion.matches || typeof harmonySigil?.animate !== "function") return;

  const started = performance.now();
  const context = v3RouteContext;
  const pathname = location.pathname;
  const pulse = document.createElementNS("http://www.w3.org/2000/svg", "path");
  pulse.classList.add("harmony-registry-pulse");
  const activation = {
    sigil: harmonySigil.animate([{ opacity: 0.82 }, { opacity: 1 }], { duration: HARMONY_SIGIL_MS, easing: "ease-out" }),
    pulse,
    inlays: [],
    projection: null,
    revealStart: null,
    frame: 0,
  };
  harmonyRegistryActivation = activation;
  musicVenuesIndex.dataset.harmonyActivation = "sigil";
  musicVenueBeacons.inert = true;
  musicVenuesTools.inert = true;
  musicVenuesSectors.inert = true;

  const tick = (now) => {
    if (harmonyRegistryActivation !== activation) return;
    if (v3RouteContext !== context || location.pathname !== pathname || reducedMotion.matches) {
      settleHarmonyRegistryActivation();
      return;
    }
    if (activation.projection && activation.revealStart === null) {
      activation.revealStart = Math.max(started + HARMONY_SIGIL_MS, now);
    }
    const elapsed = now - (activation.revealStart ?? Infinity);
    if (elapsed >= HARMONY_SETTLE_MS) {
      settleHarmonyRegistryActivation();
      return;
    }
    if (elapsed >= 0 && activation.projection) {
      paintHarmonyRegistryActivation(activation, elapsed);
    } else if (now >= started + HARMONY_SIGIL_MS && musicVenuesIndex.dataset.harmonyActivation === "sigil") {
      musicVenuesIndex.dataset.harmonyActivation = "waiting";
    }
    activation.frame = requestAnimationFrame(tick);
  };
  activation.frame = requestAnimationFrame(tick);
}

function areMusicVenuesFiltersOpen() {
  return harmonyFilterSigil?.getAttribute("aria-expanded") === "true";
}

function settleHarmonyFilterMotion() {
  const motion = harmonyFilterMotion;
  harmonyFilterMotion = null;
  motion?.observer.disconnect();
  motion?.animation.cancel();
  if (!musicVenuesTools) return;
  const isOpen = areMusicVenuesFiltersOpen();
  delete musicVenuesIndex.dataset.harmonyFilterMotion;
  musicVenuesTools.hidden = !isOpen;
  musicVenuesTools.inert = !isOpen || Boolean(harmonyRegistryActivation);
}

function setMusicVenuesFiltersOpen(isOpen, moveFocus = false, shouldAnimate = moveFocus) {
  const wasOpen = areMusicVenuesFiltersOpen();
  const animate = shouldAnimate && isOpen !== wasOpen && !reducedMotion.matches
    && typeof musicVenuesTools.animate === "function";
  const previous = animate && harmonyFilterMotion ? getComputedStyle(musicVenuesTools) : null;
  const start = previous ? {
    opacity: previous.opacity,
    "--harmony-filter-core": previous.getPropertyValue("--harmony-filter-core").trim(),
    translate: previous.translate,
  } : null;
  harmonyFilterSigil.setAttribute("aria-expanded", String(isOpen));
  settleHarmonyFilterMotion();
  if (animate) {
    musicVenuesTools.hidden = false;
    const clear = { opacity: 1, "--harmony-filter-core": "0%", translate: "0 0" };
    const dissolved = { opacity: 0, "--harmony-filter-core": "115%", translate: "0 4px" };
    const frames = isOpen
      ? start ? [start, clear] : [
        { ...dissolved, offset: 0 },
        { ...dissolved, offset: 0.16 },
        { opacity: 0.82, "--harmony-filter-core": "58%", translate: "0 2px", offset: 0.58 },
        { ...clear, offset: 1 },
      ]
      : [start || clear, dissolved];
    musicVenuesIndex.dataset.harmonyFilterMotion = isOpen ? "opening" : "closing";
    const animation = musicVenuesTools.animate(frames, {
      duration: isOpen ? 410 : 300,
      easing: isOpen ? "cubic-bezier(0.32, 0.05, 0.23, 1)" : "ease-in-out",
      fill: "both",
    });
    const observer = new MutationObserver(() => {
      if (shell.dataset.shellRoute !== "music-venues") settleHarmonyFilterMotion();
    });
    const motion = { animation, observer };
    harmonyFilterMotion = motion;
    observer.observe(shell, { attributes: true, attributeFilter: ["data-shell-route"] });
    const finish = () => {
      if (harmonyFilterMotion === motion) settleHarmonyFilterMotion();
    };
    animation.finished.then(finish, finish);
  }
  if (isOpen) {
    const stage = musicVenueConnections.getBoundingClientRect();
    if (stage.width && stage.height) positionHarmonyFilters(stage);
    else scheduleMusicVenueConnectors();
    if (moveFocus) musicVenuesFilters.scrollTop = 0;
  }
  if (!moveFocus) return;
  const target = isOpen ? musicVenuesFilters.querySelector("[data-music-venues-filter='search']") : harmonyFilterSigil;
  target?.focus({ preventScroll: true });
}

function positionHarmonyFilters(stage) {
  const sigil = harmonySigil.getBoundingClientRect();
  const x = (sigil.left + sigil.right) / 2 - stage.left;
  const y = (sigil.top + sigil.bottom) / 2 - stage.top;
  const style = musicVenuesIndex.style;
  style.setProperty("--harmony-filter-x", x + "px");
  style.setProperty("--harmony-filter-y", y + "px");
  style.setProperty("--harmony-filter-target", sigil.width + "px");
  if (musicVenuesTools.hidden) return;

  const beacons = [...musicVenueBeacons.children];
  const gap = musicVenueBeacons.hidden ? 0 : parseFloat(getComputedStyle(musicVenueBeacons).columnGap);
  const firstPlate = beacons.length ? Math.min(...beacons.map(beacon => beacon.getBoundingClientRect().top)) : Infinity;
  const status = musicVenuesStatus.firstElementChild?.getBoundingClientRect().top ?? Infinity;
  const clearTop = Math.min(firstPlate, status, sigil.top) - stage.top;
  // Narrow scenes use the open sky above the labels. Wider scenes use the central aisle.
  const useAisle = gap > 140 || (clearTop < 130 && gap >= 64);
  const panelBottom = (useAisle ? sigil.top - stage.top : clearTop) - 8;
  const panelTop = Math.max(4, panelBottom - (useAisle ? 320 : 232));
  const panelWidth = useAisle ? gap - 12 : Math.min(stage.width - 16, 368);
  musicVenuesTools.dataset.harmonyFilterLayout = useAisle ? "aisle" : "sky";
  style.setProperty("--harmony-filter-panel-top", panelTop + "px");
  style.setProperty("--harmony-filter-panel-height", Math.max(0, panelBottom - panelTop) + "px");
  style.setProperty("--harmony-filter-panel-width", panelWidth + "px");
}

function scheduleMusicVenueConnectors() {
  if (!harmonyEnvironment || musicVenueConnectorFrame) return;
  musicVenueConnectorFrame = requestAnimationFrame(() => {
    musicVenueConnectorFrame = 0;
    const environment = harmonyEnvironment.getBoundingClientRect();
    if (!environment.width || !environment.height) return;

    // The transformed art box is the exact positioning area for background-size: cover.
    const paint = harmonyArt.getBoundingClientRect();
    const scale = Math.max(paint.width / 1672, paint.height / 941);
    const artStyle = getComputedStyle(harmonyArt);
    const cropY = Number(artStyle.getPropertyValue("--harmony-art-crop-y"));
    const artLeft = paint.left + (paint.width - 1672 * scale) / 2;
    const artTop = paint.top + (paint.height - 941 * scale) * cropY;

    const stage = musicVenueConnections.getBoundingClientRect();
    if (stage.width && stage.height) positionHarmonyFilters(stage);
    if (!stage.width || !stage.height || musicVenueBeacons.hidden) {
      if (!musicVenueBeacons.hidden) settleHarmonyRegistryActivation();
      musicVenueConnections.replaceChildren();
      return;
    }

    musicVenueConnections.setAttribute("viewBox", "0 0 " + stage.width + " " + stage.height);
    const connectors = [];
    const activation = harmonyRegistryActivation;
    const inlays = [];
    // Keep the activation on the same source-space path if the viewport crop changes mid-pulse.
    const sigilY = activation?.projection?.sigilY ?? Number(artStyle.getPropertyValue("--harmony-sigil-art-y"));
    Array.from(musicVenueBeacons.children).forEach((beacon, index) => {
      const plateStart = activation ? String(getHarmonyStudArrival(index, sigilY) + HARMONY_NAMEPLATE_LAG_MS) : "";
      if (activation) beacon.style.setProperty("--harmony-nameplate-start", plateStart);
      const label = beacon.getBoundingClientRect();
      const [artX, artY] = musicVenueBeaconPoints[index];
      const x = artLeft + artX * scale - stage.left;
      const y = artTop + artY * scale - stage.top;
      if (x < 0 || x > stage.width || y < 0 || y > stage.height) return;

      if (label.top >= stage.top && label.bottom <= stage.bottom) {
        // The line still points to the settled plate as it slides out over the endpoint.
        const shift = activation ? Number.parseFloat(getComputedStyle(beacon).translate) || 0 : 0;
        const labelX = (index % 2 ? label.left : label.right) - stage.left - shift;
        const labelY = (label.top + label.bottom) / 2 - stage.top;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", labelX);
        line.setAttribute("y1", labelY);
        line.setAttribute("x2", x);
        line.setAttribute("y2", y);
        if (activation) line.style.setProperty("--harmony-nameplate-start", plateStart);
        connectors.push(line);
      }
      const marker = document.createElementNS("http://www.w3.org/2000/svg", "g");
      marker.classList.add("music-venue-beacon-stud");
      const depthScale = 0.8 + (index - 2) * 0.04;
      marker.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + depthScale + ")");
      marker.innerHTML = `
        <path class="music-venue-beacon-stud__rim" d="M-5-.4-3.1-1.55h6.2L5-.4V.55L2.9 1.55h-5.8L-5 .55Z"/>
        <path class="music-venue-beacon-stud__inlay" d="M-3.2.6-2-.7h4l1.2 1.3Z"/>
      `;
      connectors.push(marker);
      if (activation) inlays[index] = marker.lastElementChild;
    });
    if (activation && !inlays.length) settleHarmonyRegistryActivation();
    if (activation && inlays.length) {
      activation.inlays = inlays;
      activation.projection = {
        artLeft: artLeft - stage.left,
        artTop: artTop - stage.top,
        scale,
        sigilY,
      };
      const elapsed = performance.now() - (activation.revealStart ?? Infinity);
      if (elapsed >= 0 && elapsed < HARMONY_SETTLE_MS) paintHarmonyRegistryActivation(activation, elapsed);
      if (elapsed < HARMONY_PULSE_MS) connectors.push(activation.pulse);
    }
    musicVenueConnections.replaceChildren(...connectors);
  });
}

function settleMusicVenueSectorTransition() {
  const transition = musicVenueSectorTransition;
  if (!transition) return;

  musicVenueSectorTransition = null;
  cancelAnimationFrame(transition.ownerFrame);
  transition.animations.forEach(animation => animation.cancel());
  musicVenueBeacons.inert = false;
  musicVenuesSectorSteps.forEach(button => button.removeAttribute("aria-disabled"));
}

async function moveMusicVenueSector(direction) {
  if (musicVenueSectorTransition) return;
  settleHarmonyRegistryActivation();
  const count = Math.ceil(getFilteredMusicVenues().length / MUSIC_VENUE_SECTOR_SIZE);
  if (count < 2) return;
  const targetSector = (activeMusicVenueSector + direction + count) % count;
  const swap = () => {
    inspectedMusicVenueSlug = "";
    activeMusicVenueSector = targetSector;
    musicVenueConnections.replaceChildren();
    renderMusicVenuesResults();
  };
  if (reducedMotion.matches || typeof musicVenueBeacons.animate !== "function") {
    swap();
    return;
  }

  const context = v3RouteContext;
  const pathname = location.pathname;
  const transition = { animations: [], swapped: false, refreshAfterFade: false, ownerFrame: 0 };
  musicVenueSectorTransition = transition;
  const isCurrent = () => musicVenueSectorTransition === transition
    && v3RouteContext === context && location.pathname === pathname;
  const finish = (commitTarget = false) => {
    if (musicVenueSectorTransition !== transition) return;
    if (isCurrent()) {
      if (commitTarget && !transition.swapped) {
        swap();
      } else if (transition.refreshAfterFade) {
        musicVenueConnections.replaceChildren();
        renderMusicVenuesResults();
      }
    }
    settleMusicVenueSectorTransition();
  };
  transition.finishImmediately = () => finish(true);
  musicVenueBeacons.inert = true;
  musicVenuesSectorSteps.forEach(button => button.setAttribute("aria-disabled", "true"));
  const surfaces = [musicVenueBeacons, musicVenueConnections];
  const fade = (from, to, duration, easing) => surfaces.map(surface =>
    surface.animate([{ opacity: from }, { opacity: to }], { duration, easing, fill: "both" })
  );
  const finished = (animations) => Promise.all(animations.map(animation => animation.finished.catch(() => {})));
  // A Shell departure can retain the Registry DOM without calling its visibility setter.
  const watchOwner = () => {
    if (!isCurrent()) {
      finish();
      return;
    }
    transition.ownerFrame = requestAnimationFrame(watchOwner);
  };
  transition.ownerFrame = requestAnimationFrame(watchOwner);

  try {
    const outgoing = fade(1, 0, 180, "ease-in");
    transition.animations = outgoing;
    await finished(outgoing);
    if (!isCurrent()) return;

    swap();
    transition.swapped = true;
    // The original surfaces stay at zero through the synchronous record and count swap.
    transition.animations = fade(0, 1, 220, "ease-out");
    outgoing.forEach(animation => animation.cancel());
    await finished(transition.animations);
  } finally {
    finish();
  }
}

function renderMusicVenuesResults(rows = musicVenuesLoaded ? getFilteredMusicVenues() : []) {
  if (!musicVenuesIndex?.classList.contains("is-active")) return;

  const sectorCount = Math.ceil(rows.length / MUSIC_VENUE_SECTOR_SIZE);
  if (musicVenuesLoaded) {
    activeMusicVenueSector = Math.min(activeMusicVenueSector, Math.max(0, sectorCount - 1));
  }
  const start = activeMusicVenueSector * MUSIC_VENUE_SECTOR_SIZE;
  const venues = rows.slice(start, start + MUSIC_VENUE_SECTOR_SIZE);
  musicVenueBeacons.replaceChildren(...venues.map(createMusicVenueBeacon));
  musicVenueBeacons.hidden = !venues.length;
  renderMusicVenueSectorSummary(venues, sectorCount);
  scheduleMusicVenueConnectors();

  if (rows.length) {
    musicVenuesStatus.replaceChildren();
    return;
  }
  const state = musicVenuesLoaded ? "empty" : musicVenuesDataState === "loading" ? "loading" : "error";
  if (state !== "loading") settleHarmonyRegistryActivation();
  if (musicVenuesStatus.firstElementChild?.dataset.v3State === state) return;

  const copy = {
    loading: { title: "Establishing Beacon Signals", text: "Receiving venue records from the archive." },
    empty: {
      title: "No Venue Beacons Found",
      text: musicVenuesCollection.length
        ? "No venues match the current filters."
        : "No venue records are available in the archive.",
    },
    error: { title: "Beacon Signals Unavailable", text: "Venue records could not load from the archive source." },
  };
  const status = createMusicV3StateCard(state, "musicVenues", {
    ...copy[state],
    small: true,
    retry: state === "error" ? { label: "Retry Venues", onClick: loadMusicVenuesBrowser } : false,
  });
  status.classList.add("harmony-registry-signal");
  musicVenuesStatus.replaceChildren(status);
}

function renderMusicVenuesArchive() {
  if (!musicVenuesIndex?.classList.contains("is-active")) return;
  const rows = getMusicVenuesArchiveRows();
  if (musicVenuesLoaded) normalizeActiveMusicVenueFilters(rows);
  renderMusicVenuesFilters(rows);
  renderMusicVenuesResults();
}

function showMusicVenuesBrowser() {
  setMusicVenueIndexVisible(true);
  void loadMusicVenuesBrowser();
}

function musicVenueSortUsesShows() {
  return activeMusicVenueSort === "events" || activeMusicVenueSort === "photos";
}

async function loadMusicVenuesBrowser() {
  const context = v3RouteContext;
  const isCurrent = () => v3RouteContext === context && getRouteFromUrl().name === "music-venues";
  const request = requestMusicVenuesData();
  renderMusicVenuesArchive();
  const loaded = await request;
  if (!isCurrent()) return;

  renderMusicVenuesArchive();
  // Show relationships refine the derived sorts after Venue records are already visible.
  const showsRequest = loaded && musicVenuesCollection.length && !musicShowsSetsLoaded
    ? requestMusicShowsSetsData()
    : null;
  notifyV3ResumeReady();

  if (!showsRequest) return;
  await showsRequest;
  if (!isCurrent()) return;
  // The invisible midpoint reads the latest order. If it already passed, finish the fade before resorting.
  if (musicVenueSortUsesShows()) {
    if (harmonyVenuePassage) harmonyVenuePassage.refreshAfterCancel = true;
    else if (musicVenueProjection) musicVenueProjection.refreshAfterClose = true;
    else if (!musicVenueSectorTransition) renderMusicVenuesResults();
    else if (musicVenueSectorTransition.swapped) musicVenueSectorTransition.refreshAfterFade = true;
  }
  notifyV3ResumeReady();
}

function navigateToMusicVenueDetail(venue) {
  navigateToRoute(getMusicVenueRouteUrl(venue), {
    historyState: {
      fromMusicVenuesIndex: true,
    },
  });
}

function getMusicShowVenueId(show) {
  return String(
    show?.venue_id
    || show?.venueId
    || show?.venue_details?.venue_id
    || show?.venueDetails?.venue_id
    || show?.venueDetails?.venueId
    || ""
  ).trim();
}

function getMusicVenueShows(venue) {
  const venueId = getMusicVenueId(venue).toLowerCase();
  if (!venueId) {
    return [];
  }

  return getMusicShowsIndexRows()
    .filter((show) => getMusicShowVenueId(show).toLowerCase() === venueId)
    .sort((left, right) => getMusicShowTimestamp(right) - getMusicShowTimestamp(left) || getMusicShowTitle(left).localeCompare(getMusicShowTitle(right)));
}

function readMusicVenueRelationshipId(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim().toLowerCase();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function collectMusicVenueArtists(value, target, bandField = false) {
  if (Array.isArray(value)) {
    value.forEach(item => collectMusicVenueArtists(item, target, bandField));
    return;
  }
  const structured = value && typeof value === "object";
  const name = structured
    ? readMusicVenueMetadataText(value.band, value.name, value.band_name, value.bandName,
      value.artist, value.artist_name, value.artistName, value.title)
    : readMusicVenueMetadataText(value);
  if (name && !/^(?:\[object object\]|guests?|tba|to be announced|(?:artist|band) pending|unknown (?:artist|band)|(?:artist|band) unknown)$/i.test(name)) {
    const typedBand = structured && [value.type, value.entity_type, value.entityType, value.kind]
      .some(type => typeof type === "string" && type.trim().toLowerCase() === "band");
    const genericId = structured && (bandField || typedBand) ? readMusicVenueRelationshipId(value.id, value.slug) : "";
    const bandId = structured ? readMusicVenueRelationshipId(value.band_id, value.bandId, genericId) : "";
    target.push({ name, bandId });
  }
}

function getMusicVenueArtists(venue, linkedShows = null) {
  const entries = [];
  const idsByName = new Map();
  const explicitNamesByShow = new Map();
  const shows = Array.isArray(linkedShows) ? linkedShows : getMusicVenueShows(venue);
  shows.forEach(show => {
    const artists = [];
    for (const record of [show, show.backend_record, show.backendRecord]) {
      if (!record) continue;
      const fields = ["band", "band_name", "bandName", "bands", "band_names", "artists", "artistNames", "performers", "lineup", "bill"];
      // The shared Show adapter derives bandNames from band/bands and can stringify malformed scalars.
      if (!["band", "band_name", "bandName", "bands"].some(key => Object.prototype.hasOwnProperty.call(record, key))) fields.push("bandNames");
      fields.forEach(key => collectMusicVenueArtists(record[key], artists, key === "band" || key === "bands"));
    }
    const showKey = readMusicVenueRelationshipId(show.show_id, show.showId, show.id);
    const appearance = showKey || show;
    for (const artist of artists) {
      const nameKey = artist.name.toLowerCase();
      if (artist.bandId) {
        if (!idsByName.has(nameKey)) idsByName.set(nameKey, new Set());
        idsByName.get(nameKey).add(artist.bandId);
        if (!explicitNamesByShow.has(appearance)) explicitNamesByShow.set(appearance, new Set());
        explicitNamesByShow.get(appearance).add(nameKey);
      }
      entries.push({ ...artist, nameKey, showKey, appearance });
    }
  });

  const artistsByKey = new Map();
  const ambiguousIds = new Set();
  for (const entry of entries) {
    const ids = idsByName.get(entry.nameKey);
    if (!entry.bandId && ids?.size > 1) {
      if (!explicitNamesByShow.get(entry.appearance)?.has(entry.nameKey)) ids.forEach(id => ambiguousIds.add(id));
      continue;
    }
    const bandId = entry.bandId || (ids?.size === 1 ? [...ids][0] : "");
    const key = bandId ? "id:" + bandId : "name:" + entry.nameKey;
    const artist = artistsByKey.get(key) || { name: entry.name, bandId, slug: createBandSlug(entry.name), shows: new Set(), unknown: false };
    if (entry.showKey) artist.shows.add(entry.showKey);
    else artist.unknown = true;
    artistsByKey.set(key, artist);
  }
  return [...artistsByKey.values()].map(({ shows: appearances, unknown, ...artist }) => ({
    ...artist, appearances: unknown || ambiguousIds.has(artist.bandId) ? null : appearances.size,
  })).sort((left, right) => (right.appearances ?? -1) - (left.appearances ?? -1) || left.name.localeCompare(right.name));
}

function getMusicVenuePhotoHighlightsIdentifier(venue, requestedSlug = "") {
  const source = venue && typeof venue === "object" ? venue : {};
  return [
    source.venue_id,
    source.venueId,
    source.venue_key,
    source.venueKey,
    source.id,
    requestedSlug,
  ].map((value) => String(value || "").trim()).find(Boolean) || "";
}

function getMusicVenuePhotoHighlightsKey(identifier) {
  return normalizeMusicVenueSlugValue(identifier) || String(identifier || "").trim().toLowerCase();
}

function createMusicVenuePhotoHighlightsState(identifier) {
  return {
    identifier,
    key: getMusicVenuePhotoHighlightsKey(identifier),
    status: "idle",
    isLoading: false,
    photos: [],
    photoKeys: new Set(),
    venueName: "",
    venueLocation: "",
    request: null,
  };
}

function getMusicVenuePhotoHighlightsState(identifier) {
  const key = getMusicVenuePhotoHighlightsKey(identifier);
  if (!key) {
    return null;
  }
  if (!musicVenuePhotoHighlightsStates.has(key)) {
    musicVenuePhotoHighlightsStates.set(key, createMusicVenuePhotoHighlightsState(identifier));
  }
  const state = musicVenuePhotoHighlightsStates.get(key);
  state.identifier = identifier;
  state.key = key;
  return state;
}

function buildMusicVenuePhotoHighlightsApiUrl(identifier, page = 1) {
  const encodedIdentifier = encodeURIComponent(String(identifier || "").trim());
  const apiUrl = new URL(`${MUSIC_VENUES_API_ROUTE}/${encodedIdentifier}/photos`, MUSIC_BANDS_INDEX_API_BASE_URL);
  apiUrl.searchParams.set("limit", String(MUSIC_VENUE_PHOTO_HIGHLIGHTS_LIMIT));
  apiUrl.searchParams.set("page", String(Math.max(1, Number.parseInt(page, 10) || 1)));
  return apiUrl;
}

function getMusicVenuePhotoHighlightsSection() {
  if (!venueDetail) {
    return null;
  }

  let section = venueDetail.querySelector("[data-venue-photo-highlights]");
  if (!section) {
    section = document.createElement("section");
    section.className = "venue-photo-highlights";
    section.dataset.venuePhotoHighlights = "";
    section.setAttribute("aria-labelledby", "venue-photo-highlights-title");

    const header = document.createElement("header");
    header.className = "venue-photo-highlights-header";

    const title = document.createElement("h4");
    title.className = "venue-photo-highlights-title";
    title.id = "venue-photo-highlights-title";
    title.textContent = "Photo Highlights";
    header.append(title);

    const body = document.createElement("div");
    body.className = "venue-photo-highlights-body";
    body.dataset.venuePhotoHighlightsBody = "";
    section.append(header, body);
  }

  const pane = getMusicVenueArchivePanel("highlights");
  if (section.parentElement !== pane) pane.append(section);

  return section;
}

function hideMusicVenuePhotoHighlightsSection() {
  activeMusicVenuePhotoHighlightsKey = "";
  const section = venueDetail?.querySelector("[data-venue-photo-highlights]");
  if (!section) {
    return;
  }
  section.hidden = true;
  section.setAttribute("aria-hidden", "true");
  section.setAttribute("aria-busy", "false");
}

function getMusicVenuePhotoHighlightsPayloadPhotos(payload) {
  if (!payload || payload.ok === false) return null;
  return [payload.photos, payload.data, payload.items, payload.results].find(Array.isArray) ?? null;
}

function getMusicVenuePhotoHighlightUrl(photo, fields) {
  for (const field of fields) {
    const value = typeof photo[field] === "string" ? photo[field].trim() : "";
    if (!/^(?:https?:\/\/|\/(?!\/))/i.test(value)) continue;
    try {
      const url = new URL(value, document.baseURI);
      if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return value;
    } catch { /* An invalid asset does not become a thumbnail. */ }
  }
  return "";
}

function getMusicVenuePhotoHighlightDedupeKeys(photo) {
  return [
    photo?.image_key,
    photo?.imageKey,
    photo?.large_url,
    photo?.largeUrl,
    photo?.medium_url,
    photo?.mediumUrl,
    photo?.small_url,
    photo?.smallUrl,
    photo?.thumbnail_url,
    photo?.thumbnailUrl,
  ].filter(value => typeof value === "string").map(value => value.trim().toLowerCase()).filter(Boolean);
}

function normalizeMusicVenuePhotoHighlight(photo, index = 0) {
  if (!photo || typeof photo !== "object") {
    return null;
  }

  const imageSrc = getMusicVenuePhotoHighlightUrl(photo, [
    "thumbnail_url",
    "thumbnailUrl",
    "thumbnailSrc",
    "small_url",
    "smallUrl",
    "smallSrc",
    "medium_url",
    "mediumUrl",
    "mediumSrc",
  ]);
  const lightboxSrc = getMusicVenuePhotoHighlightUrl(photo, [
    "large_url",
    "largeUrl",
    "largest_url",
    "largestUrl",
    "lightboxSrc",
    "medium_url",
    "mediumUrl",
    "mediumSrc",
    "small_url",
    "smallUrl",
    "smallSrc",
    "thumbnail_url",
    "thumbnailUrl",
    "thumbnailSrc",
  ]);
  if (!imageSrc && !lightboxSrc) {
    return null;
  }

  const explicitImageKey = readMusicVenueMetadataText(photo.image_key, photo.imageKey);
  const imageKey = explicitImageKey || lightboxSrc || imageSrc;
  const showTitle = readMusicVenueMetadataText(photo.show_title, photo.showTitle, photo.show_name, photo.showName, photo.title);
  const showDate = readMusicVenueMetadataText(photo.show_date, photo.showDate, photo.date, photo.date_taken, photo.dateTaken, photo.taken_at, photo.takenAt);
  const caption = [photo.caption, photo.Caption]
    .find(value => typeof value === "string" && value.trim())?.trim() || "";
  const label = caption || showTitle || `Venue photo ${index + 1}`;

  return {
    ...photo,
    imageKey,
    analyticsImageKey: explicitImageKey,
    dedupeKeys: getMusicVenuePhotoHighlightDedupeKeys(photo),
    imageSrc: imageSrc || lightboxSrc,
    lightboxSrc: lightboxSrc || imageSrc,
    caption,
    label,
    showTitle,
    showDate,
  };
}

function mergeMusicVenuePhotoHighlights(state, photos) {
  if (!state || !Array.isArray(photos)) {
    return 0;
  }

  let added = 0;
  photos
    .map(normalizeMusicVenuePhotoHighlight)
    .filter(Boolean)
    .forEach((photo) => {
      const keys = photo.dedupeKeys.length > 0 ? photo.dedupeKeys : [String(photo.imageSrc || photo.lightboxSrc || "").trim().toLowerCase()].filter(Boolean);
      if (keys.some((key) => state.photoKeys.has(key))) {
        return;
      }
      keys.forEach((key) => state.photoKeys.add(key));
      state.photos.push(photo);
      added += 1;
    });
  return added;
}

function createMusicVenuePhotoHighlightsStateCard(stateName, text) {
  const stateCard = createMusicV3StateCard(stateName, "musicVenues", { small: true, text });
  stateCard.classList.add("venue-photo-highlights-state");
  return stateCard;
}

function createMusicVenuePhotoHighlightsGrid(state) {
  const grid = document.createElement("div");
  grid.className = "venue-photo-grid";
  grid.dataset.venuePhotoGrid = state.key;
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Venue photo thumbnails");

  state.photos.forEach((photo, index) => {
    const button = document.createElement("button");
    button.className = "venue-photo-highlight-thumbnail";
    button.type = "button";
    button.dataset.venuePhotoHighlight = String(index);
    button.setAttribute("aria-label", "Open photo: " + photo.label);
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.dataset.venueThumbnailState = "loading";
    let generation = 0, pendingSource = "", revealedSource = "", fade = null;
    const reveal = async () => {
      const source = image.currentSrc || image.src;
      if (!source || pendingSource === source || revealedSource === source) return;
      const current = ++generation;
      pendingSource = source;
      image.dataset.venueThumbnailState = "decoding";
      try {
        await Promise.resolve().then(() => typeof image.decode === "function" ? image.decode() : undefined);
      } catch { /* A loaded, usable image remains displayable after a decode rejection. */ }
      if (current !== generation) return;
      pendingSource = "";
      if (source !== (image.currentSrc || image.src) || !image.complete || image.naturalWidth <= 0) return;
      revealedSource = source;
      image.dataset.venueThumbnailState = "ready";
      image.classList.add("is-venue-photo-ready");
      if (image.isConnected && !reducedMotion.matches && typeof image.animate === "function") {
        try {
          fade = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
        } catch { /* The ready image is the static fallback when animation is unavailable. */ }
      }
    };
    image.addEventListener("load", reveal);
    image.addEventListener("error", () => {
      generation += 1;
      pendingSource = "";
      revealedSource = "";
      fade?.cancel();
      image.classList.remove("is-venue-photo-ready");
      image.dataset.venueThumbnailState = "failed";
    });
    image.addEventListener("error", () => {
      image.dataset.venueThumbnailState = "loading";
      image.src = galleryImageFallbackSrc;
    }, { once: true });
    protectArchiveImage(image);
    image.src = photo.imageSrc;
    button.append(image);
    button.addEventListener("click", event => {
      openMusicVenuePhotoHighlightsLightbox(state, index, event.currentTarget, beginArchiveAnalytics(event));
    });
    grid.append(button);
    if (image.complete && image.naturalWidth > 0) void reveal();
  });
  return grid;
}

function createMusicVenuePhotoHighlightLightboxTile(photo, index, state) {
  const tile = document.createElement("button");
  tile.className = "archive-gallery-tile set-gallery-photo-tile";
  tile.type = "button";
  archiveAnalyticsTileIds.set(tile, { archive: "music", photo_id: photo.analyticsImageKey || photo.image_key || "", gallery_id: photo.analyticsAlbumId || photo.album_id });
  tile.dataset.galleryPhoto = "";
  tile.dataset.galleryPhotoLabel = photo.label;
  tile.dataset.galleryKind = "image";
  tile.dataset.galleryMediaId = photo.imageKey;
  tile.dataset.galleryLightboxId = `music-venue-photo-${normalizeMusicVenueSlugValue(photo.imageKey) || index + 1}`;
  tile.dataset.galleryLightboxSrc = photo.lightboxSrc || photo.imageSrc;
  tile.dataset.galleryBandTags = readMusicVenueMetadataText(photo.band) || "—";
  tile.dataset.galleryShow = photo.showTitle || "—";
  tile.dataset.galleryVenue = state.venueName || "—";
  tile.dataset.galleryLocation = readMusicVenueMetadataText(state.venueLocation) || "—";
  tile.dataset.galleryDate = photo.showDate || "—";
  tile.dataset.galleryPerformance = "—";
  tile.dataset.galleryCamera = readMusicVenueMetadataText(photo.camera) || "—";
  tile.dataset.venuePhotoCaption = photo.caption;
  tile.setAttribute("aria-label", photo.label);

  const image = document.createElement("img");
  image.className = "archive-gallery-image";
  image.alt = "";
  if (photo.imageSrc || photo.lightboxSrc) {
    image.dataset.galleryImageSrc = photo.imageSrc || photo.lightboxSrc;
  }
  tile.append(image);
  return tile;
}

function openMusicVenuePhotoHighlightsLightbox(state, index, trigger, analytics) {
  if (activeMusicVenuePhotoHighlightsKey !== state.key || !state.photos[index]) return;

  const returnContext = {
    source: "music-venue-photo-highlights",
    focusElement: trigger,
    previousActiveGalleryPhoto: activeGalleryPhoto || null,
    scrollTop: getMusicVenueArchiveViewport().scrollTop,
  };
  activeLightboxCustomTiles = state.photos.map((photo, tileIndex) => createMusicVenuePhotoHighlightLightboxTile(photo, tileIndex, state));
  showLightbox(activeLightboxCustomTiles[index], { returnContext, analytics });
}

function renderMusicVenuePhotoHighlightsState(state) {
  const section = getMusicVenuePhotoHighlightsSection();
  if (!section) return;

  section.hidden = false;
  section.removeAttribute("aria-hidden");
  section.dataset.venuePhotoHighlightsState = state.status;
  section.setAttribute("aria-busy", String(state.isLoading));
  const body = section.querySelector("[data-venue-photo-highlights-body]");
  if (state.status === "ready") {
    if (body.firstElementChild?.dataset.venuePhotoGrid !== state.key) {
      body.replaceChildren(createMusicVenuePhotoHighlightsGrid(state));
    }
    return;
  }

  if (state.status === "loading") {
    body.replaceChildren(createMusicVenuePhotoHighlightsStateCard("loading", "Scanning linked show archives..."));
  } else if (state.status === "error") {
    body.replaceChildren(createMusicVenuePhotoHighlightsStateCard("error", "Photo highlights unavailable."));
  } else {
    body.replaceChildren(createMusicVenuePhotoHighlightsStateCard("empty", "No photo highlights available."));
  }
}

function requestMusicVenuePhotoHighlightsPage(state, page = 1) {
  if (!state || !state.identifier || typeof fetch !== "function") {
    if (state) {
      state.status = "error";
      renderMusicVenuePhotoHighlightsState(state);
    }
    return Promise.resolve(false);
  }
  if (state.request) {
    return state.request;
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), MUSIC_VENUE_PHOTO_HIGHLIGHTS_TIMEOUT_MS)
    : 0;

  state.isLoading = true;
  state.status = "loading";
  renderMusicVenuePhotoHighlightsState(state);

  const request = withMusicRequestTimeout(fetch(buildMusicVenuePhotoHighlightsApiUrl(state.identifier, page), {
    cache: "no-store",
    signal: controller?.signal,
  }), controller, MUSIC_VENUE_PHOTO_HIGHLIGHTS_TIMEOUT_MS, "Music venue photo highlights")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Music venue photo highlights request failed (${response.status})`);
      }
      return response.json();
    })
    .then((payload) => {
      const payloadPhotos = getMusicVenuePhotoHighlightsPayloadPhotos(payload);
      if (!payloadPhotos) throw new Error("Invalid venue photo highlights");
      mergeMusicVenuePhotoHighlights(state, payloadPhotos.slice(0, MUSIC_VENUE_PHOTO_HIGHLIGHTS_LIMIT));
      if (payloadPhotos.length && !state.photos.length) throw new Error("No usable venue photo highlights");
      state.status = state.photos.length ? "ready" : "empty";
      return true;
    })
    .catch(() => {
      state.status = "error";
      return false;
    })
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      state.isLoading = false;
      state.request = null;
      if (activeMusicVenuePhotoHighlightsKey === state.key && venueDetail?.getAttribute("aria-hidden") === "false") {
        renderMusicVenuePhotoHighlightsState(state);
        restoreMusicVenueTabScroll();
        notifyV3ResumeReady();
      }
    });

  state.request = request;
  return request;
}

function syncMusicVenuePhotoHighlights(venue, requestedSlug = "") {
  const identifier = getMusicVenuePhotoHighlightsIdentifier(venue, requestedSlug);
  if (!identifier) {
    hideMusicVenuePhotoHighlightsSection();
    return;
  }

  const state = getMusicVenuePhotoHighlightsState(identifier);
  if (!state) {
    hideMusicVenuePhotoHighlightsSection();
    return;
  }

  state.venueName = getMusicVenueName(venue);
  state.venueLocation = getMusicVenueLocationText(venue);
  activeMusicVenuePhotoHighlightsKey = state.key;
  if (state.status === "idle") requestMusicVenuePhotoHighlightsPage(state, 1);
  else renderMusicVenuePhotoHighlightsState(state);
}

function formatMusicVenueDetailCount(value) {
  const numericValue = Number.parseInt(value, 10);
  return Number.isFinite(numericValue) && numericValue >= 0
    ? numericValue.toLocaleString()
    : "—";
}

function setMusicVenueDetailRelationshipValue(type, value) {
  const field = venueDetail?.querySelector(`[data-venue-archive-value="${type}"]`);
  if (field) field.textContent = value;
}

function setMusicVenueDetailRelationshipCount(type, value) {
  setMusicVenueDetailRelationshipValue(type, formatMusicVenueDetailCount(value));
}

function getMusicVenueArchiveDate(show) {
  const raw = String(show.rawDate || show.date || "").trim();
  if (/^(?:\d{4}-\d{1,2}-\d{1,2}(?:$|[T\s])|\d{1,2}\/\d{1,2}\/(?:\d{2}|\d{4})$)/.test(raw)) {
    return getSynchronicityTimelineDate(show);
  }
  const named = raw.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (!named) return null;
  const month = "january february march april may june july august september october november december".split(" ")
    .findIndex(name => [name, name.slice(0, 3)].includes(named[1].toLowerCase()));
  return month < 0 ? null : getSynchronicityTimelineDate({ rawDate: `${named[3]}-${month + 1}-${named[2]}` });
}

function getMusicVenueArchiveHistory(shows) {
  const dates = shows.map(getMusicVenueArchiveDate).filter(Boolean).sort((a, b) => a - b);
  if (!dates.length) return "—";
  const format = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
  const first = dates[0];
  const last = dates.at(-1);
  return first.getTime() === last.getTime() ? format.format(first) : format.format(first) + " → " + format.format(last);
}

function createVenueArtistsEmptyState(text = "No artists linked to this venue.") {
  const empty = createMusicV3StateCard("empty", "musicPeople", {
    small: true,
    text,
  });
  empty.classList.add("venue-shows-empty", "venue-artists-empty");
  return empty;
}

function getVenueArtistLetter(name) {
  const letter = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();
  return /^[A-Z]$/.test(letter) ? letter : "#";
}

function createVenueArtistPill(artist, index) {
  const item = document.createElement("a");
  item.className = "venue-artist-pill";
  item.href = getBandRouteUrl(artist.bandId || artist.slug || createBandSlug(artist.name));
  item.dataset.venueArtistName = artist.name;
  item.dataset.venueArtistAppearances = String(artist.appearances);
  item.setAttribute("aria-label", artist.name);
  const name = document.createElement("span");
  name.textContent = artist.name;
  const count = document.createElement("span");
  count.className = "venue-artist-appearances";
  count.id = "venue-artist-appearances-" + index;
  count.textContent = artist.appearances === null ? "Appearances unavailable"
    : artist.appearances.toLocaleString() + (artist.appearances === 1 ? " appearance" : " appearances");
  item.setAttribute("aria-describedby", count.id);
  item.append(name, count);
  item.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    item.focus({ preventScroll: true });
    navigateToRoute(item.getAttribute("href"));
  });
  const entry = document.createElement("li");
  entry.append(item);
  return entry;
}

function renderVenueArtistsGrid(grid, artists) {
  const groups = new Map();
  const ordered = [...artists].sort((left, right) => left.name.localeCompare(right.name));
  for (const artist of ordered) {
    const letter = getVenueArtistLetter(artist.name);
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(artist);
  }
  let rowIndex = 0;
  const letters = [...groups.keys()].sort((left, right) => left === "#" ? 1 : right === "#" ? -1 : left.localeCompare(right));
  for (const letter of letters) {
    const group = document.createElement("section");
    group.dataset.venueArtistLetter = letter;
    const heading = document.createElement("h6");
    heading.className = "venue-artists-letter-heading";
    heading.textContent = letter;
    heading.id = "venue-artists-letter-" + (letter === "#" ? "other" : letter);
    group.setAttribute("aria-labelledby", heading.id);
    const list = document.createElement("ul");
    for (const artist of groups.get(letter)) {
      const row = createVenueArtistPill(artist, rowIndex++);
      list.append(row);
    }
    group.append(heading, list);
    grid.append(group);
  }
  return groups;
}

function stopVenueArtistScrollTracking(panel) {
  if (panel?._venueArtistScroll) getMusicVenueArchiveViewport().removeEventListener("scroll", panel._venueArtistScroll);
  cancelAnimationFrame(panel?._venueArtistFrame);
}

function retryVenueArtists(card) {
  if (card._venueArtistRequest || card._venueContext !== v3RouteContext) return;
  const context = v3RouteContext;
  const request = requestMusicShowsSetsData();
  const panel = getVenueArtistsRelationshipPanel();
  renderVenueArtistsPanel(panel, [], card);
  card._venueArtistRequest = request.then(() => {
    if (v3RouteContext !== context || card._venueContext !== context) return;
    renderMusicVenueDossierRelationships(card._venueRecord);
    const events = musicVenueDossierEventsView;
    if (events?.context === context) events.load();
    notifyV3ResumeReady();
  }).finally(() => { card._venueArtistRequest = null; });
}

function renderVenueArtistsPanel(panel, artists, card) {
  stopVenueArtistScrollTracking(panel);
  panel._venueArtistScroll = null;
  panel.replaceChildren();
  const inner = document.createElement("div");
  inner.className = "venue-shows-panel-inner venue-artists-panel-inner";
  panel.append(inner);
  if (!hasVerifiedMusicVenueShows()) {
    const loading = musicShowsSetsDataState === "loading";
    inner.append(createMusicV3StateCard(loading ? "loading" : "error", "musicVenueArtists", {
      title: loading ? "Loading Featured Artists" : "Featured Artists Unavailable",
      text: loading ? "Receiving documented artist appearances." : "The artist relationships could not be loaded.",
      small: true, retry: loading ? false : { label: "Retry Featured Artists", onClick: () => retryVenueArtists(card) },
    }));
    return;
  }
  const venueArtists = Array.isArray(artists) ? artists : [];
  if (!venueArtists.length) {
    inner.append(createVenueArtistsEmptyState(card._hasLinkedVenueShows ? "No verified artist records for these linked shows." : undefined));
    return;
  }

  const state = card._venueArtistState;
  const summary = document.createElement("section");
  summary.className = "venue-artists-summary";
  const title = document.createElement("h5");
  title.className = "venue-artists-title";
  title.textContent = "Featured Artists";
  const copy = document.createElement("p");
  copy.className = "venue-artists-copy";
  copy.textContent = venueArtists.length.toLocaleString() + (venueArtists.length === 1 ? " artist" : " artists") + " documented at this venue";
  const top = document.createElement("div");
  top.className = "venue-artists-top";
  const topTitle = document.createElement("h6");
  topTitle.className = "venue-artists-top-title";
  topTitle.textContent = "Most Documented Artists";
  const topList = document.createElement("ol");
  topList.className = "venue-artists-top-list";
  top.append(topTitle, topList);
  summary.append(title, copy, top);

  const alphabet = document.createElement("nav");
  alphabet.className = "venue-artists-alphabet";
  alphabet.setAttribute("aria-label", "Artist alphabet");
  alphabet.dataset.venueArtistAlphabet = "";
  const rail = document.createElement("div");
  rail.className = "venue-artists-alphabet-rail";
  rail.dataset.venueArtistRail = "";
  alphabet.append(rail);
  const grid = document.createElement("div");
  grid.className = "venue-artists-grid";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  if (venueArtists.some(artist => getVenueArtistLetter(artist.name) === "#")) letters.push("#");
  const setActiveLetter = letter => {
    state.letter = letter;
    for (const button of rail.children) button.setAttribute("aria-pressed", String(button.dataset.venueArtistJump === letter));
  };
  const groups = renderVenueArtistsGrid(grid, venueArtists);
  const refreshRanking = () => {
    for (const row of grid.querySelectorAll("[data-venue-artist-appearances]")) {
      row.toggleAttribute("data-venue-artist-highlighted", state.level > 0 && Number(row.dataset.venueArtistAppearances) === state.level);
    }
    for (const button of topList.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.venueArtistLevel) === state.level));
    }
  };
  const viewport = getMusicVenueArchiveViewport();
  const getAlphabetTop = () => viewport.getBoundingClientRect().top + viewport.clientTop;
  const getStickyAlphabetHeight = () => getComputedStyle(alphabet).position === "sticky" ? alphabet.offsetHeight : 0;
  const jump = row => {
    if (!row) return;
    setActiveLetter(getVenueArtistLetter(row.dataset.venueArtistName));
    const stickyHeight = getStickyAlphabetHeight();
    const offset = row.getBoundingClientRect().top - getAlphabetTop() - stickyHeight - (stickyHeight ? 7 : 0);
    viewport.scrollTo({ top: Math.max(0, viewport.scrollTop + offset), behavior: reducedMotion.matches ? "instant" : "smooth" });
    row.focus({ preventScroll: true });
  };
  for (const letter of letters) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.venueArtistJump = letter;
    button.disabled = !groups.has(letter);
    button.textContent = letter;
    button.setAttribute("aria-label", letter === "#" ? "Other artist names" : "Artists beginning with " + letter);
    button.addEventListener("click", () => {
      const group = [...grid.children].find(node => node.dataset.venueArtistLetter === letter);
      jump(group?.querySelector("a"));
    });
    rail.append(button);
  }
  const levels = [...new Set(venueArtists.map(artist => artist.appearances))].filter(value => value > 0).sort((a, b) => b - a).slice(0, 3);
  if (!levels.length) {
    const unavailable = document.createElement("p");
    unavailable.className = "venue-artists-copy";
    unavailable.textContent = "Rankings unavailable. Verified appearance totals are not available.";
    topList.replaceWith(unavailable);
  }
  levels.forEach((level, index) => {
    const members = venueArtists.filter(artist => artist.appearances === level).sort((left, right) => left.name.localeCompare(right.name));
    const item = document.createElement("li");
    item.className = "venue-artists-top-card";
    const rank = document.createElement("span");
    rank.className = "venue-artist-rank";
    rank.textContent = "#" + (index + 1);
    const count = document.createElement("span");
    count.className = "venue-artist-count";
    count.textContent = level.toLocaleString();
    const name = document.createElement("span");
    name.className = "venue-artist-name";
    name.textContent = members.length > 1 ? members.length + " bands tied with " + level + " appearances" : members[0].name;
    const label = document.createElement("span");
    label.className = "venue-artist-label";
    label.textContent = level === 1 ? "Documented appearance" : "Documented appearances";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "venue-artists-rank-control";
    button.dataset.venueArtistLevel = String(level);
    button.setAttribute("aria-label", members.length > 1 ? name.textContent : members[0].name + ", " + level + " appearances");
    button.addEventListener("click", () => {
      state.level = level;
      refreshRanking();
      jump([...grid.querySelectorAll("a")].find(row => Number(row.dataset.venueArtistAppearances) === level));
    });
    item.append(rank, count, name, label, button);
    topList.append(item);
  });
  rail.addEventListener("scroll", () => { if (!card.hidden) state.rail = rail.scrollLeft; }, { passive: true });
  inner.append(summary, alphabet, grid);
  refreshRanking();
  setActiveLetter(groups.has(state.letter) ? state.letter : groups.keys().next().value || "");
  rail.scrollLeft = state.rail;
  panel._venueArtistScroll = () => {
    cancelAnimationFrame(panel._venueArtistFrame);
    panel._venueArtistFrame = requestAnimationFrame(() => {
      if (card._venueContext !== v3RouteContext || card.hidden) { stopVenueArtistScrollTracking(panel); return; }
      const line = getAlphabetTop() + getStickyAlphabetHeight() + 9;
      const groups = [...grid.querySelectorAll("[data-venue-artist-letter]")];
      const active = groups.filter(group => group.getBoundingClientRect().top <= line).at(-1) || groups[0];
      if (active) setActiveLetter(active.dataset.venueArtistLetter);
    });
  };
  if (!card.hidden) viewport.addEventListener("scroll", panel._venueArtistScroll, { passive: true });
}

function getMusicVenueArchivePanel(tab) {
  return venueDetail?.querySelector('[data-venue-archive-panel="' + tab + '"]');
}

function getMusicVenueArchiveTab(tab) {
  return [...venueDetail.querySelectorAll("[data-venue-archive-tab]")].find(button => button.dataset.venueArchiveTab === tab);
}

function getMusicVenueSavedTab(ui) {
  if (typeof ui.venueTab === "string" && getMusicVenueArchiveTab(ui.venueTab)) return ui.venueTab;
  if (ui.artistLink) return "artists";
  if (ui.eventsLink) return "events";
  if (ui.regionFocus) return "map";
  if (ui.events?.selected) return "events";
  const formerTabs = { shows: "events", bands: "artists", region: "map" };
  const panels = Array.isArray(ui.panels) ? ui.panels : [ui.panel];
  return panels.map(panel => formerTabs[panel]).find(tab => typeof tab === "string") || "events";
}

function centerMusicVenueArchiveTab(button) {
  if (!button) return;
  const rail = button.parentElement;
  const railBox = rail.getBoundingClientRect();
  const tabBox = button.getBoundingClientRect();
  rail.scrollTo({ left: rail.scrollLeft + (tabBox.left + tabBox.right - railBox.left - railBox.right) / 2, behavior: "instant" });
}

function getMusicVenueArchiveViewport() {
  return venueDetail.querySelector("[data-venue-archive-content]");
}

function rememberMusicVenueTabScroll() {
  const tab = venueDetail.dataset.venueArchiveActive;
  if (tab && pendingMusicVenueTabScroll !== tab && getMusicVenueArchiveViewport().clientHeight) {
    musicVenueTabScrolls.set(tab, getMusicVenueArchiveViewport().scrollTop);
  }
}

function restoreMusicVenueTabScroll() {
  const tab = pendingMusicVenueTabScroll;
  if (!tab || tab !== venueDetail.dataset.venueArchiveActive || renderedMusicVenueDossierContext !== v3RouteContext) return;
  const viewport = getMusicVenueArchiveViewport();
  if (!viewport.clientHeight || venueDetail.classList.contains("is-missing")) return;
  const top = musicVenueTabScrolls.get(tab) || 0;
  if (top > 0) {
    if (tab === "events" && (musicVenueDossierEventsView?.context !== v3RouteContext
        || !musicVenueDossierEventsView.ready)) return;
    if (tab === "artists" && (!getVenueArtistsRelationshipPanel()?.childElementCount
        || musicShowsSetsDataState === "loading")) return;
    if (tab === "highlights" && musicVenuePhotoHighlightsStates.get(activeMusicVenuePhotoHighlightsKey)?.request) return;
    if (tab === "map" && (musicVenueRegionView?.context !== v3RouteContext
        || !musicVenueRegionView.panel.dataset.venueRegionState
        || musicVenueRegionView.panel.dataset.venueRegionState === "loading")) return;
  }
  pendingMusicVenueTabScroll = "";
  viewport.scrollTop = top;
}

function setMusicVenueArchiveTab(tab, event = null) {
  const button = getMusicVenueArchiveTab(tab);
  if (!button) return;
  const previous = venueDetail.dataset.venueArchiveActive;
  if (previous !== tab) {
    rememberMusicVenueTabScroll();
    pendingMusicVenueTabScroll = tab;
  }
  venueDetail.dataset.venueArchiveActive = tab;
  for (const item of button.parentElement.children) {
    const active = item === button;
    item.tabIndex = active ? 0 : -1;
    item.setAttribute("aria-selected", String(active));
    const pane = getMusicVenueArchivePanel(item.dataset.venueArchiveTab);
    pane.hidden = pane.inert = !active;
  }
  setMusicVenueRegionOpen(musicVenueRegionView, tab === "map");
  const artistsPanel = getVenueArtistsRelationshipPanel();
  stopVenueArtistScrollTracking(artistsPanel);
  if (tab === "artists" && artistsPanel?._venueArtistScroll) {
    getMusicVenueArchiveViewport().addEventListener("scroll", artistsPanel._venueArtistScroll, { passive: true });
    const rail = artistsPanel.querySelector(".venue-artists-alphabet-rail");
    if (rail) rail.scrollLeft = artistsPanel.parentElement._venueArtistState.rail;
  }
  const events = musicVenueDossierEventsView;
  if (previous !== tab) getMusicVenueArchiveViewport().scrollTop = 0;
  if (tab === "events" && events?.context === v3RouteContext && !events.ready) events.load();
  restoreMusicVenueTabScroll();
  centerMusicVenueArchiveTab(button);
  const panelType = { events: "show_history", artists: "venue_artists" }[tab];
  if (event && previous !== tab && panelType) {
    reportArchiveContentExpansion(event, venueDetail, "music", "venue", panelType, false, true);
  }
}

function initializeMusicVenueArchiveTabs() {
  const rail = venueDetail.querySelector("[data-venue-archive-tabs]");
  if (rail.dataset.bound) return;
  rail.dataset.bound = "true";
  const viewport = getMusicVenueArchiveViewport();
  for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) {
    viewport.addEventListener(type, event => {
      if (event.isTrusted) pendingMusicVenueTabScroll = "";
    }, { passive: true });
  }
  rail.addEventListener("click", event => {
    const tab = event.target.closest("[data-venue-archive-tab]");
    if (tab) setMusicVenueArchiveTab(tab.dataset.venueArchiveTab, event);
  });
  rail.addEventListener("keydown", event => {
    const tab = event.target.closest("[data-venue-archive-tab]");
    if (!tab || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...rail.children];
    const current = tabs.indexOf(tab);
    const step = event.key === "ArrowLeft" ? -1 : 1;
    const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (current + step + tabs.length) % tabs.length;
    const next = tabs[index];
    tab.tabIndex = -1;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
    centerMusicVenueArchiveTab(next);
  });
  rail.addEventListener("focusout", event => {
    if (!rail.contains(event.relatedTarget)) {
      const active = getMusicVenueArchiveTab(venueDetail.dataset.venueArchiveActive);
      for (const tab of rail.children) tab.tabIndex = tab === active ? 0 : -1;
      centerMusicVenueArchiveTab(active);
    }
  });
}

function getVenueArtistsRelationshipPanel() {
  return getMusicVenueArchivePanel("artists")?.querySelector("[data-venue-artists-panel]");
}

function setupVenueArtistsRelationshipCard(venue, artists, hasLinkedShows) {
  const pane = getMusicVenueArchivePanel("artists");
  let panel = getVenueArtistsRelationshipPanel();
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "venue-artists-panel";
    panel.dataset.venueArtistsPanel = "";
    pane.append(panel);
  }
  if (pane._venueContext !== v3RouteContext) {
    const saved = v3ResumeUI();
    pane._venueContext = v3RouteContext;
    pane._venueArtistState = {
      letter: /^[A-Z#]$/.test(saved.artists?.letter || "") ? saved.artists.letter : "",
      level: Number.isSafeInteger(saved.artists?.level) && saved.artists.level > 0 ? saved.artists.level : null,
      rail: v3Number(saved.artists?.rail),
    };
  }
  pane._hasLinkedVenueShows = hasLinkedShows;
  pane._venueRecord = venue;
  renderVenueArtistsPanel(panel, artists, pane);
}

function setupVenueEventsRelationshipCard(venue) {
  const pane = getMusicVenueArchivePanel("events");
  let panel = pane.querySelector("[data-venue-shows-panel]");
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "venue-events-inline";
    panel.dataset.venueShowsPanel = "";
    panel.innerHTML = '<div class="venue-shows-panel-inner"><div data-venue-events-status></div><div data-venue-events-years></div></div>';
    pane.append(panel);
  }
  if (!venue) {
    musicVenueDossierEventsView = null;
    return;
  }
  const slug = getMusicVenueSlug(venue);
  if (musicVenueDossierEventsView?.context !== v3RouteContext || musicVenueDossierEventsView.slug !== slug) {
    musicVenueDossierEventsView = createMusicVenueEventsView(panel, slug, v3ResumeUI().events || {},
      view => musicVenueDossierEventsView === view && v3RouteContext === view.context, true);
  }
}
const MUSIC_VENUE_EVENTS_BATCH = 10;
const musicVenueEventsDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function getMusicVenueEventGroups(venue) {
  const groups = new Map();
  const visited = new Set();
  for (const show of getMusicVenueShows(venue)) {
    const showId = getMusicShowIdValue(show);
    const href = showId ? getMusicShowRouteUrl(show) : "";
    if (href && visited.has(href)) continue;
    if (href) visited.add(href);
    const date = getMusicVenueArchiveDate(show);
    const rawDate = String(show.rawDate || show.date || "").trim();
    const recordedYear = rawDate.match(/^(\d{4})(?:-(?:0?[1-9]|1[0-2]))?$/)?.[1]
      || [show.archive_year, show.show_year, show.event_year, show.backend_record?.year]
        .map(value => String(value ?? "").trim()).find(value => /^\d{4}$/.test(value));
    const year = date ? String(date.getFullYear()) : recordedYear || "undated";
    const title = readMusicVenueMetadataText(show.capturedName ?? show.name) || "Untitled event";
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push({ href, date, title });
  }
  for (const rows of groups.values()) rows.sort((left, right) => (right.date?.getTime() ?? -Infinity) - (left.date?.getTime() ?? -Infinity)
    || left.title.localeCompare(right.title));
  return [...groups].sort(([left], [right]) => (Number(right) || 0) - (Number(left) || 0));
}

function createMusicVenueEventRow(eventRecord, view) {
  const item = document.createElement("li");
  const row = document.createElement(eventRecord.href ? "a" : "div");
  row.className = "venue-events-row";
  const date = document.createElement(eventRecord.date ? "time" : "span");
  if (eventRecord.date) {
    const value = eventRecord.date;
    date.dateTime = [value.getFullYear(), value.getMonth() + 1, value.getDate()].map(part => String(part).padStart(2, "0")).join("-");
    date.textContent = musicVenueEventsDateFormat.format(value);
  } else date.textContent = "Date unavailable";
  const title = document.createElement("span");
  title.textContent = eventRecord.title;
  row.append(date, title);
  item.append(row);
  if (!eventRecord.href) return item;

  row.href = eventRecord.href;
  row.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    row.focus({ preventScroll: true });
    view.selected = eventRecord.href;
    const relationship = beginArchiveRelationshipAnalytics(event, "music", "venue", "show", () => ({
      source_content_id: view.venueId, target_content_id: getRouteFromUrl(eventRecord.href).showId,
    }));
    stageArchiveRelationshipAnalytics(relationship, eventRecord.href);
    navigateToRoute(eventRecord.href);
  });
  return item;
}

function renderMusicVenueEventsYear(view, year, rows, defaultOpen) {
  const group = document.createElement("details");
  group.className = "venue-events-year";
  group.dataset.venueEventsYear = year;
  const summary = document.createElement("summary");
  const label = document.createElement("span");
  label.textContent = year === "undated" ? "Date unavailable" : year;
  const count = document.createElement("span");
  count.className = "venue-events-year-count";
  count.textContent = rows.length.toLocaleString() + (rows.length === 1 ? " event" : " events");
  summary.append(label, count);
  const list = document.createElement("ul");
  list.className = "venue-events-list";
  list.setAttribute("aria-label", label.textContent + " events");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "venue-events-more";
  more.dataset.venueEventsMore = year;
  more.textContent = "Load More";
  more.setAttribute("aria-label", "Load More " + label.textContent + " events");
  group.append(summary, list, more);

  const appendRows = (limit, focus = false) => {
    const items = rows.slice(list.children.length, limit).map(row => createMusicVenueEventRow(row, view));
    list.append(...items);
    more.hidden = list.children.length >= rows.length;
    if (focus && items.length) {
      const first = items[0].firstElementChild;
      if (first.tagName !== "A") first.tabIndex = -1;
      first.focus();
    }
  };
  const showFirstBatch = () => {
    if (group.open && !list.children.length) appendRows(view.limits.get(year) || MUSIC_VENUE_EVENTS_BATCH);
  };
  group.open = view.expanded ? view.expanded.has(year) : defaultOpen;
  showFirstBatch();
  group.addEventListener("toggle", showFirstBatch);
  more.addEventListener("click", () => {
    const limit = Math.min(rows.length, list.children.length + MUSIC_VENUE_EVENTS_BATCH);
    view.limits.set(year, limit);
    appendRows(limit, true);
  });
  return group;
}

function showMusicVenueEvents(venueSlug) {
  const screen = musicNexusShell.querySelector("[data-music-venue-events]") || document.createElement("section");
  if (!screen.isConnected) {
    screen.className = "venue-events-screen";
    screen.dataset.musicVenueEvents = "";
    screen.setAttribute("aria-labelledby", "music-venue-events-title");
    screen.innerHTML = '<button class="venue-detail-back" type="button">Back</button>' +
      '<header class="venue-events-heading"><h3 id="music-venue-events-title" tabindex="-1">Archive Events</h3>' +
      '<p data-venue-events-venue hidden></p></header><div data-venue-events-status></div><div data-venue-events-years></div>';
    screen.querySelector("button").addEventListener("click", performShellBack);
    musicNexusShell.append(screen);
  }
  musicVenueEventsView = createMusicVenueEventsView(screen, venueSlug, v3ResumeUI(),
    view => musicVenueEventsView === view && v3RouteContext === view.context);
  if (!v3RouteContext.snapshot) musicNexusShell.scrollTo({ top: 0, behavior: "instant" });
  musicVenueEventsView.load();
}

// Both the inline Dossier archive and legacy /events deep links use the same records and pagination.
function createMusicVenueEventsView(screen, venueSlug, ui, ownsView, inline = false) {
  const validYear = value => typeof value === "string" && /^(?:\d{4}|undated)$/.test(value);
  const view = { screen, context: v3RouteContext, slug: normalizeMusicVenueSlugValue(venueSlug), ready: false, request: null,
    expanded: Array.isArray(ui.years) ? new Set(ui.years.filter(validYear).slice(0, 150)) : null,
    limits: new Map(Array.isArray(ui.limits) ? ui.limits.filter(row => Array.isArray(row) && validYear(row[0])
      && Number.isSafeInteger(row[1]) && row[1] >= MUSIC_VENUE_EVENTS_BATCH).slice(0, 150) : []),
    selected: v3Text(ui.selected),
  };
  const venueName = screen.querySelector("[data-venue-events-venue]");
  const status = screen.querySelector("[data-venue-events-status]");
  const years = screen.querySelector("[data-venue-events-years]");
  if (venueName) {
    venueName.hidden = true;
    venueName.textContent = "";
  }
  status.replaceChildren();
  years.replaceChildren();
  const showState = (state, title, text) => {
    status.replaceChildren(createMusicV3StateCard(state, "musicVenueEvents", {
      title, text, small: true, retry: state === "error" ? { label: "Retry Archive Events", onClick: () => load(true) } : false,
    }));
    view.ready = state !== "loading";
    if (view.ready) {
      if (inline) restoreMusicVenueTabScroll();
      notifyV3ResumeReady();
    }
  };
  const load = (retry = false) => {
    if (view.request || !ownsView(view)) return;
    view.ready = false;
    view.request = loadRecords(retry).finally(() => { view.request = null; });
  };
  async function loadRecords(retry) {
    if (!musicVenuesLoaded) {
      showState("loading", "Loading Venue Archive", "Finding the verified venue record.");
      const loaded = await requestMusicVenuesData();
      if (!ownsView(view)) return;
      if (!loaded) return showState("error", "Venue Archive Unavailable", "The venue record could not be loaded.");
    }
    const venue = venueSlugToVenue(view.slug);
    if (!venue) return showState("empty", "Archive Record Unavailable", "No matching venue record was found.");
    view.venueId = getMusicVenueId(venue);
    if (venueName) {
      venueName.textContent = getMusicVenueName(venue);
      venueName.hidden = false;
    }
    if (!hasVerifiedMusicVenueShows()) {
      if (inline && musicShowsSetsDataState === "error" && !retry) {
        return showState("error", "Archive Events Unavailable", "The event records could not be loaded.");
      }
      showState("loading", "Loading Archive Events", "Receiving verified event records for this venue.");
      const loaded = await requestMusicShowsSetsData();
      if (!ownsView(view)) return;
      if (inline && retry) renderMusicVenueDossierRelationships(venue);
      if (!loaded || !hasVerifiedMusicVenueShows()) return showState("error", "Archive Events Unavailable", "The event records could not be loaded.");
    }
    const groups = getMusicVenueEventGroups(venue);
    if (!groups.length) return showState("empty", "No Archive Events", "No events are linked to this venue in the archive.");
    status.replaceChildren();
    years.replaceChildren(...groups.map(([year, rows], index) => renderMusicVenueEventsYear(view, year, rows, index === 0)));
    view.ready = true;
    if (inline) restoreMusicVenueTabScroll();
    notifyV3ResumeReady();
  }
  view.load = load;
  return view;
}

const MUSIC_VENUE_MAP_TILE_ROOT = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const MUSIC_VENUE_MAP_ATTRIBUTION = "Powered by Esri &middot; &copy; Esri &middot; Maxar &middot; Earthstar Geographics &middot; HERE &middot; Garmin &middot; OpenStreetMap contributors &middot; GIS User Community";
const MUSIC_VENUE_MAP_HOME_ZOOM = 15;
const MUSIC_VENUE_MAP_LATITUDE_LIMIT = 85.05112878;
let musicVenueRegionView = null;
let musicVenueMapLibraryRequest = null;

function retryMusicVenueMapLibrary() {
  if (window.L?.map) return Promise.resolve(true);
  if (musicVenueMapLibraryRequest) return musicVenueMapLibraryRequest;
  const existing = document.querySelector('script[src*="/leaflet@"][src$="/leaflet.js"]');
  if (!existing) return Promise.resolve(false);
  musicVenueMapLibraryRequest = new Promise(resolve => {
    const script = document.createElement("script");
    script.src = existing.src;
    script.integrity = existing.integrity;
    script.crossOrigin = existing.crossOrigin;
    script.async = true;
    const settle = () => {
      clearTimeout(timeout);
      script.remove();
      resolve(Boolean(window.L?.map));
    };
    const timeout = setTimeout(settle, 8000);
    script.addEventListener("load", settle, { once: true });
    script.addEventListener("error", settle, { once: true });
    document.head.append(script);
  }).finally(() => { musicVenueMapLibraryRequest = null; });
  return musicVenueMapLibraryRequest;
}

function ownsMusicVenueRegion(view) {
  return musicVenueRegionView === view && view.context === v3RouteContext
    && venueDetail.getAttribute("aria-hidden") === "false";
}

function restoreMusicVenueArchiveFocus(target) {
  const previous = document.activeElement;
  if (!target || (previous !== document.body && !previous?.matches("[data-prototype-engine-return], [data-shell-back]"))) return;
  const context = v3RouteContext;
  const controller = new AbortController();
  const deadline = performance.now() + 1000;
  let frame = 0;
  const cancel = () => {
    controller.abort();
    cancelAnimationFrame(frame);
  };
  const focusWhenVisible = () => {
    if (v3RouteContext !== context || !target.isConnected
        || getRouteFromUrl().name !== "music-venue-detail"
        || (document.activeElement !== previous && document.activeElement !== document.body)
        || performance.now() >= deadline) {
      cancel();
      return;
    }
    if (!target.closest("[hidden], [inert]") && getComputedStyle(target).visibility === "visible" && target.getClientRects().length) {
      cancel();
      target.focus({ preventScroll: true });
      return;
    }
    frame = requestAnimationFrame(focusWhenVisible);
  };
  for (const type of ["pointerdown", "touchstart", "wheel", "keydown", "focusin"]) {
    document.addEventListener(type, event => { if (event.isTrusted) cancel(); },
      { capture: true, passive: true, signal: controller.signal });
  }
  focusWhenVisible();
}

function getMusicVenueRegionCamera(view) {
  if (!view.map || !view.mapReady) return view.camera;
  const center = view.map.wrapLatLng(view.map.getCenter());
  return { center: [center.lat, center.lng], zoom: view.map.getZoom() };
}

function releaseMusicVenueRegionMap(view) {
  cancelAnimationFrame(view.frame);
  clearTimeout(view.timeout);
  view.frame = view.timeout = 0;
  view.resize?.disconnect();
  view.resize = null;
  view.camera = getMusicVenueRegionCamera(view);
  const map = view.map;
  view.map = null;
  view.mapReady = false;
  view.touchActive = false;
  map?.remove();
  view.mapHost?.classList.remove("harmony-region-map--touch-active");
}

function setMusicVenueRegionTouch(view, active) {
  if (!view.mapReady || !view.touchCapable) return;
  view.touchActive = active;
  if (active) {
    view.map.dragging.enable();
    view.map.touchZoom.enable();
    view.map.doubleClickZoom.enable();
  } else {
    view.map.dragging.disable();
    view.map.touchZoom.disable();
    view.map.doubleClickZoom.disable();
  }
  view.mapHost.classList.toggle("harmony-region-map--touch-active", active);
  view.gestures.setAttribute("aria-pressed", String(active));
  view.gestures.textContent = active ? "Resume page scrolling" : "Enable map gestures";
}

function renderMusicVenueRegionState(view, state, title = "", message = "", retry = false) {
  view.panel.dataset.venueRegionState = state;
  view.status.replaceChildren();
  if (state !== "ready") {
    view.status.append(createMusicV3StateCard(state === "unavailable" ? "empty" : state, "musicVenueRegion", {
      title, text: message, small: true,
      retry: retry ? { label: "Retry venue map", onClick: () => {
        view.card.focus({ preventScroll: true });
        mountMusicVenueRegionMap(view, true);
      } } : false,
    }));
  }
  const ready = state === "ready";
  view.mapHost.inert = !ready;
  view.mapHost.setAttribute("aria-hidden", String(!ready));
  view.recenter.disabled = !ready;
  view.gestures.disabled = !ready;
  view.gestures.setAttribute("aria-pressed", "false");
  view.gestures.textContent = "Enable map gestures";
  if (state !== "loading") {
    restoreMusicVenueTabScroll();
    notifyV3ResumeReady();
  }
}

function mountMusicVenueRegionMap(view, retry = false) {
  if (!view.open || !ownsMusicVenueRegion(view) || view.map || view.frame || view.libraryPending) return;
  if (!view.coordinates || Math.abs(view.coordinates[0]) > MUSIC_VENUE_MAP_LATITUDE_LIMIT) {
    renderMusicVenueRegionState(view, "unavailable", "Venue map unavailable", view.coordinates
      ? "The recorded GPS coordinates are outside this map’s coverage."
      : "No verified GPS coordinates are available for this venue.");
    return;
  }
  renderMusicVenueRegionState(view, "loading", "Loading venue map", "Receiving geographic map tiles.");
  if (retry && !window.L?.map) {
    view.libraryPending = true;
    retryMusicVenueMapLibrary().then(loaded => {
      view.libraryPending = false;
      if (!view.open || !ownsMusicVenueRegion(view)) return;
      if (loaded) mountMusicVenueRegionMap(view);
      else renderMusicVenueRegionState(view, "error", "Venue map unavailable", "The map library could not load.", true);
    });
    return;
  }
  view.frame = requestAnimationFrame(() => {
    view.frame = 0;
    if (!view.open || !ownsMusicVenueRegion(view)) return;
    const leaflet = window.L;
    if (!leaflet?.map || !view.mapHost.clientWidth || !view.mapHost.clientHeight) {
      renderMusicVenueRegionState(view, "error", "Venue map unavailable", "The map could not start.", true);
      return;
    }
    let map;
    const fail = () => {
      if (!ownsMusicVenueRegion(view) || view.map !== map) return;
      releaseMusicVenueRegionMap(view);
      renderMusicVenueRegionState(view, "error", "Venue map unavailable", "Geographic imagery could not load.", true);
    };
    try {
      const camera = view.camera || { center: view.coordinates, zoom: MUSIC_VENUE_MAP_HOME_ZOOM };
      map = leaflet.map(view.mapHost, {
        center: camera.center, zoom: camera.zoom, minZoom: 3, maxZoom: 19, scrollWheelZoom: false,
        dragging: !view.touchCapable, touchZoom: false, doubleClickZoom: !view.touchCapable, tapHold: false, keyboard: true,
        inertia: !reducedMotion.matches,
        zoomAnimation: !reducedMotion.matches, fadeAnimation: !reducedMotion.matches, markerZoomAnimation: !reducedMotion.matches,
      });
      view.map = map;
      map.attributionControl?.setPrefix?.(false);
      const labels = map.createPane("harmony-venue-labels");
      labels.style.zIndex = "450";
      labels.style.pointerEvents = "none";
      const imagery = leaflet.tileLayer(MUSIC_VENUE_MAP_TILE_ROOT + "World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19, attribution: MUSIC_VENUE_MAP_ATTRIBUTION,
      });
      imagery.on("tileload", () => {
        if (!ownsMusicVenueRegion(view) || view.map !== map || view.mapReady) return;
        clearTimeout(view.timeout);
        view.mapReady = true;
        renderMusicVenueRegionState(view, "ready");
      });
      imagery.on("load", () => { if (!view.mapReady) queueMicrotask(fail); });
      view.timeout = setTimeout(fail, 8000);
      imagery.addTo(map);
      for (const layer of ["World_Transportation", "World_Boundaries_and_Places"]) {
        leaflet.tileLayer(MUSIC_VENUE_MAP_TILE_ROOT + "Reference/" + layer + "/MapServer/tile/{z}/{y}/{x}", {
          maxZoom: 19, pane: "harmony-venue-labels",
        }).addTo(map);
      }
      leaflet.marker(view.coordinates, {
        icon: leaflet.divIcon({ className: "harmony-region-map-marker", iconSize: [24, 24], iconAnchor: [12, 12] }),
        title: view.name, interactive: false, keyboard: false,
      }).addTo(map);
      if (typeof ResizeObserver === "function") {
        view.resize = new ResizeObserver(() => {
          if (view.open && ownsMusicVenueRegion(view) && view.map === map) map.invalidateSize({ animate: false, pan: false });
        });
        view.resize.observe(view.mapHost);
      }
    } catch {
      if (!ownsMusicVenueRegion(view)) return;
      releaseMusicVenueRegionMap(view);
      renderMusicVenueRegionState(view, "error", "Venue map unavailable", "The map could not start.", true);
    }
  });
}

function prepareMusicVenueRegionPanel(view) {
  const panel = document.createElement("div");
  panel.className = "venue-region-inline";
  panel.dataset.venueRegionPanel = "";
  panel.innerHTML = '<div class="venue-shows-panel-inner"><div class="harmony-region-map-toolbar">' +
    '<button type="button" data-venue-map-recenter disabled>Recenter map</button>' +
    '<button type="button" data-venue-map-gestures aria-pressed="false" disabled>Enable map gestures</button></div>' +
    '<div class="harmony-region-map-stage"><div data-venue-region-map tabindex="0" role="region" aria-hidden="true" inert></div>' +
    '<div data-venue-region-status aria-live="polite"></div></div></div>';
  getMusicVenueArchivePanel("map").append(panel);
  view.panel = panel;
  view.mapHost = panel.querySelector("[data-venue-region-map]");
  view.mapHost.setAttribute("aria-label", "Venue map for " + view.name);
  view.status = panel.querySelector("[data-venue-region-status]");
  view.recenter = panel.querySelector("[data-venue-map-recenter]");
  view.gestures = panel.querySelector("[data-venue-map-gestures]");
  view.gestures.hidden = !view.touchCapable;
  view.recenter.addEventListener("click", () => view.map?.setView(view.coordinates, MUSIC_VENUE_MAP_HOME_ZOOM, { animate: false }));
  view.gestures.addEventListener("click", () => setMusicVenueRegionTouch(view, !view.touchActive));
  panel.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !view.touchActive) return;
    event.preventDefault();
    event.stopPropagation();
    setMusicVenueRegionTouch(view, false);
    view.gestures.focus({ preventScroll: true });
  });
}

function setMusicVenueRegionOpen(view, open) {
  if (!view || view.context !== v3RouteContext || view.open === open) return;
  view.open = open;
  if (!open) {
    setMusicVenueRegionTouch(view, false);
    cancelAnimationFrame(view.frame);
    view.frame = 0;
    return;
  }
  if (view.map) {
    view.map.invalidateSize({ animate: false, pan: false });
    return;
  }
  if (!view.owner) {
    view.owner = new MutationObserver(() => {
      if (view.context !== v3RouteContext) {
        view.owner?.disconnect();
        view.owner = null;
        releaseMusicVenueRegionMap(view);
      } else if (venueDetail.getAttribute("aria-hidden") === "true" && (view.map || view.frame)) {
        view.suspended = true;
        releaseMusicVenueRegionMap(view);
      } else if (view.open && view.suspended && ownsMusicVenueRegion(view)) {
        view.suspended = false;
        mountMusicVenueRegionMap(view);
      }
    });
    view.owner.observe(shell, { attributes: true, attributeFilter: ["class", "data-shell-route"] });
    view.owner.observe(venueDetail, { attributes: true, attributeFilter: ["aria-hidden"] });
  }
  mountMusicVenueRegionMap(view);
}

function setupMusicVenueRegionCard(venue, coordinates) {
  const card = getMusicVenueArchiveTab("map");
  const previous = musicVenueRegionView;
  if (venue && previous?.context === v3RouteContext && String(previous.coordinates) === String(coordinates)) return;
  if (previous) {
    previous.owner?.disconnect();
    releaseMusicVenueRegionMap(previous);
    previous.panel?.remove();
    musicVenueRegionView = null;
  }
  if (!venue) return;
  const saved = v3ResumeUI().regionMap;
  const center = saved?.center;
  const camera = coordinates && Array.isArray(saved?.home) && saved.home.length === 2
    && saved.home.every((value, index) => value === coordinates[index])
    && Array.isArray(center) && center.length === 2 && center.every(Number.isFinite)
    && Math.abs(center[0]) <= MUSIC_VENUE_MAP_LATITUDE_LIMIT && Math.abs(center[1]) <= 180
    && Number.isFinite(saved.zoom) && saved.zoom >= 3 && saved.zoom <= 19 ? { center, zoom: saved.zoom } : null;
  const view = {
    context: v3RouteContext, card, coordinates, camera, name: getMusicVenueName(venue), open: false,
    touchCapable: navigator.maxTouchPoints > 0 || window.matchMedia("(any-pointer: coarse)").matches,
  };
  musicVenueRegionView = view;
  prepareMusicVenueRegionPanel(view);
}

function getMusicVenueDetailUnavailableStateName() {
  if (!musicVenuesLoaded && (musicVenuesRequest || (typeof fetch === "function" && musicVenuesDataState !== "error"))) {
    return "loading";
  }
  return musicVenuesDataState === "error" && !musicVenuesLoaded ? "error" : "empty";
}

function setMusicVenueRelationshipsHidden(isHidden) {
  const relationships = venueDetail?.querySelector("[data-venue-relationships]");
  if (!relationships) {
    return;
  }

  relationships.hidden = Boolean(isHidden);
  if (isHidden) {
    relationships.setAttribute("inert", "");
  } else {
    relationships.removeAttribute("inert");
  }
}

function clearMusicVenueDetailState() {
  const statePanel = venueDetail?.querySelector("[data-music-venue-detail-state]");
  if (statePanel) {
    statePanel.remove();
  }
  setMusicVenueRelationshipsHidden(false);
}

function renderMusicVenueDetailState(venueSlug, stateName = "empty") {
  if (!venueDetail) {
    return;
  }

  const isLoading = stateName === "loading";
  const isError = stateName === "error";
  let statePanel = venueDetail.querySelector("[data-music-venue-detail-state]");
  if (!statePanel) {
    statePanel = document.createElement("section");
    statePanel.className = "music-venue-detail-state";
    statePanel.dataset.musicVenueDetailState = "";
    statePanel.setAttribute("aria-live", "polite");
    const relationships = venueDetail.querySelector("[data-venue-relationships]");
    venueDetail.insertBefore(statePanel, relationships || null);
  }

  statePanel.dataset.musicVenueDetailState = stateName;
  statePanel.replaceChildren(createMusicV3StateCard(stateName, "musicVenues", {
    title: isLoading
      ? "Loading Venue Archive"
      : isError
        ? "Unable To Load Archive Data"
        : "Archive Record Unavailable",
    text: isLoading
      ? "Archive venue records are being prepared."
      : isError
        ? "Unable to load archive data."
        : "No matching archive record was found.",
    detail: venueSlug ? `Venue: ${venueSlug}` : "",
    retry: isError,
  }));
  setMusicVenueRelationshipsHidden(true);
}

function hasVerifiedMusicVenueShows() {
  return musicShowsSetsDataState === "live" || musicShowsSetsDataState === "empty";
}

function getMusicVenueEditorialText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function getMusicVenueMemoryDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function createMusicVenueMemoryDisclosure(title) {
  const disclosure = document.createElement("details");
  disclosure.className = "venue-archive-disclosure venue-archive-memory";
  const summary = document.createElement("summary");
  const heading = document.createElement("span");
  heading.className = "venue-archive-disclosure-title";
  heading.textContent = title;
  summary.append(heading);
  const body = document.createElement("div");
  body.className = "venue-archive-disclosure-body";
  disclosure.append(summary, body);
  return { disclosure, summary, body };
}

function renderMusicVenueEditorialPane(tab, entries, emptyText) {
  const pane = getMusicVenueArchivePanel(tab);
  pane.replaceChildren(...entries);
  if (entries.length || !emptyText) return;
  const empty = document.createElement("p");
  empty.className = "venue-detail-body-copy venue-archive-editorial-empty";
  empty.textContent = emptyText;
  pane.append(empty);
}

// Venue rows may carry published about_chapters and explicitly approved community_memories arrays.
function renderMusicVenueDossierEditorial(venue) {
  const chapters = [];
  for (const chapter of Array.isArray(venue?.about_chapters) ? venue.about_chapters : []) {
    const heading = getMusicVenueEditorialText(chapter?.heading);
    const paragraphs = Array.isArray(chapter?.paragraphs)
      ? chapter.paragraphs.map(getMusicVenueEditorialText).filter(Boolean) : [];
    if (!heading || !paragraphs.length) continue;
    const section = document.createElement("section");
    section.className = "venue-archive-chapter";
    const title = document.createElement("h4");
    title.className = "venue-archive-disclosure-title";
    title.textContent = heading;
    section.append(title);
    for (const text of paragraphs) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      section.append(paragraph);
    }
    chapters.push(section);
  }
  renderMusicVenueEditorialPane("about", chapters, venue && "Venue history has not been archived yet.");

  const memories = [];
  const seen = new Set();
  for (const record of Array.isArray(venue?.community_memories) ? venue.community_memories : []) {
    if (record?.approved !== true) continue;
    const id = getMusicVenueEditorialText(record.id);
    const title = getMusicVenueEditorialText(record.title);
    const contributor = getMusicVenueEditorialText(record.contributor_name);
    const preview = getMusicVenueEditorialText(record.preview);
    const memory = getMusicVenueEditorialText(record.memory);
    if (!id || !title || !contributor || !preview || !memory || seen.has(id)) continue;
    seen.add(id);
    memories.push({
      id, title, contributor, preview, memory, date: getMusicVenueMemoryDate(record.publication_date),
      connection: getMusicVenueEditorialText(record.contributor_connection),
      showId: readMusicVenueRelationshipId(record.show_id),
    });
  }
  const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
  memories.sort((left, right) => (right.date?.getTime() ?? -Infinity) - (left.date?.getTime() ?? -Infinity));
  const savedOpen = v3ResumeUI().communityOpen;
  const open = new Set(Array.isArray(savedOpen) ? savedOpen : []);
  const memoryNodes = memories.map(({ id, title, contributor, preview, memory, date, connection, showId }) => {
    const { disclosure, summary, body } = createMusicVenueMemoryDisclosure(title);
    disclosure.dataset.venueMemoryId = id;
    disclosure.open = open.has(id);
    const byline = document.createElement("span");
    byline.className = "venue-archive-memory-meta";
    const author = document.createElement("span");
    author.textContent = contributor;
    byline.append(author);
    if (date) {
      const time = document.createElement("time");
      time.dateTime = date.toISOString().slice(0, 10);
      time.textContent = dateFormat.format(date);
      byline.append(time);
    }
    const excerpt = document.createElement("span");
    excerpt.className = "venue-archive-memory-preview";
    excerpt.textContent = preview;
    summary.append(byline, excerpt);
    const text = document.createElement("p");
    text.textContent = memory;
    body.append(text);
    if (connection) {
      const relationship = document.createElement("p");
      relationship.className = "venue-archive-memory-meta";
      relationship.textContent = "Connection: " + connection;
      body.append(relationship);
    }
    if (showId) {
      const show = document.createElement("p");
      show.className = "venue-archive-memory-meta";
      show.dataset.venueMemoryShow = showId;
      show.hidden = true;
      body.append(show);
    }
    return disclosure;
  });
  renderMusicVenueEditorialPane("community", memoryNodes, venue && "No community memories archived yet.");
}

function updateMusicVenueMemoryShows(shows) {
  const associations = getMusicVenueArchivePanel("community").querySelectorAll("[data-venue-memory-show]");
  if (!associations.length) return;
  const viewport = venueDetail.dataset.venueArchiveActive === "community" ? getMusicVenueArchiveViewport() : null;
  const top = viewport?.scrollTop;
  const titles = new Map();
  for (const show of shows) {
    const id = readMusicVenueRelationshipId(show.show_id, show.showId, show.id);
    const title = readMusicVenueMetadataText(show.capturedName ?? show.name);
    if (!id || !title) continue;
    titles.set(id, titles.has(id) && titles.get(id) !== title ? "" : title);
  }
  for (const association of associations) {
    const title = titles.get(association.dataset.venueMemoryShow);
    const text = title ? "Associated show: " + title : "";
    association.hidden = !title;
    if (association.textContent !== text) association.textContent = text;
  }
  // Late Show metadata must not move the active Community pane’s saved position.
  if (viewport && viewport.scrollTop !== top) viewport.scrollTop = top;
}

function renderMusicVenueDossierRelationships(venue) {
  const shows = hasVerifiedMusicVenueShows() ? getMusicVenueShows(venue) : [];
  setMusicVenueDetailRelationshipValue("history", getMusicVenueArchiveHistory(shows));
  setupVenueArtistsRelationshipCard(venue, getMusicVenueArtists(venue, shows), shows.length > 0);
  updateMusicVenueMemoryShows(shows);
  restoreMusicVenueTabScroll();
}

function readMusicVenueMetadataText(...values) {
  for (const value of values) {
    const text = typeof value === "string" ? value.trim() : "";
    if (text && !/^(?:[-–—?]+|0|n[./]?\s*a\.?|not (?:available|provided|recorded|known)|unknown|pending|none|null|undefined|unavailable|tbd)$/i.test(text)) {
      return text;
    }
  }
  return "";
}

function readMusicVenueCoordinate(limit, ...values) {
  for (const value of values) {
    const coordinate = typeof value === "string" && /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())
      ? Number(value)
      : value;
    if (Number.isFinite(coordinate) && Math.abs(coordinate) <= limit) return coordinate;
  }
  return null;
}

function getMusicVenueDossierCoordinates(venue) {
  if (!venue) return null;
  const latitude = readMusicVenueCoordinate(90, venue.latitude, venue.lat, venue.gps_lat, venue.gpslat);
  const longitude = readMusicVenueCoordinate(180, venue.longitude, venue.lng, venue.lon,
    venue.gps_lng, venue.gpslng, venue.gps_lon, venue.gpslon);
  return latitude !== null && longitude !== null ? [latitude, longitude] : null;
}

function renderMusicVenueDossierMetadata(venue, coordinates) {
  const identity = venueDetail.querySelector("[data-venue-detail-identity]");
  const metadata = venueDetail.querySelector("[data-venue-detail-metadata]");
  identity.hidden = !venue;
  metadata.hidden = !venue;
  if (!venue) return;

  const city = readMusicVenueMetadataText(venue.city, venue.location_city, venue.locationCity, venue.venue_details?.city, venue.venueDetails?.city);
  const recordedState = readMusicVenueMetadataText(venue.state, venue.state_abbr, venue.stateAbbr, venue.location_state,
    venue.locationState, venue.venue_details?.state, venue.venueDetails?.state);
  const state = normalizeMusicVenueState(recordedState) || recordedState;
  const established = readMusicVenueMetadataText(
    ...[venue.established, venue.established_year, venue.establishedyear, venue.establishedYear]
      .map(value => Number.isSafeInteger(value) && value > 0 ? String(value) : value)
  );
  const gps = coordinates ? coordinates.join(", ") : "";
  const region = readMusicVenueMetadataText(venue.region, venue.venue_details?.region, venue.venueDetails?.region);
  const compositeLocation = !city && !state
    ? readMusicVenueMetadataText(venue.location, venue.location_label, venue.locationLabel)
    : "";
  const fields = { location: compositeLocation || [city, state].filter(Boolean).join(", "), established, gps, region };

  metadata.querySelector("[data-venue-detail-fields]").hidden = !Object.values(fields).some(Boolean);
  for (const field of metadata.querySelectorAll("[data-venue-detail-field]")) {
    const value = fields[field.dataset.venueDetailField];
    field.hidden = !value;
    field.querySelector("dd").textContent = value;
  }
  const missing = Object.entries({
    City: city || compositeLocation, State: state || compositeLocation, Established: established, GPS: gps, Region: region,
  })
    .filter(([, value]) => !value)
    .map(([label]) => label);
  const notice = metadata.querySelector("[data-venue-detail-missing]");
  notice.hidden = !missing.length;
  notice.textContent = missing.length ? "Unavailable Data: " + missing.join(", ") : "";
}

function renderMusicVenueDetail(venue, requestedSlug = "") {
  if (!venueDetail) {
    return;
  }

  const hasVenue = Boolean(venue);
  const unavailableState = hasVenue ? "" : getMusicVenueDetailUnavailableStateName();
  const name = hasVenue ? getMusicVenueName(venue)
    : unavailableState === "empty" ? "Venue Not Found"
    : unavailableState === "error" ? "Venue Archive Unavailable"
    : "Venue Dossier";
  const slug = hasVenue ? getMusicVenueSlug(venue) : normalizeMusicVenueSlugValue(requestedSlug);
  venueDetail.classList.toggle("is-missing", !hasVenue);
  venueDetail.dataset.venueSlug = slug;
  venueDetail.dataset.venueId = hasVenue ? getMusicVenueId(venue) : "";

  if (venueDetailTitle) {
    venueDetailTitle.textContent = name;
  }
  setDocumentTitle(hasVenue ? `Venue Dossier for ${name} - Voodoo Media` : "Venue Dossier - Voodoo Media");
  const coordinates = getMusicVenueDossierCoordinates(venue);
  renderMusicVenueDossierMetadata(venue, coordinates);
  setupVenueEventsRelationshipCard(venue);
  setupMusicVenueRegionCard(venue, coordinates);
  syncMusicVenuePhotoCensus(venue, slug);
  renderMusicVenueDossierEditorial(venue);
  if (!hasVenue) {
    setMusicVenueDetailRelationshipValue("history", "—");
    hideMusicVenuePhotoHighlightsSection();
    renderMusicVenueDetailState(slug, unavailableState);
    return;
  }
  clearMusicVenueDetailState();
  renderMusicVenueDossierRelationships(venue);
  syncMusicVenuePhotoHighlights(venue, slug);
  renderedMusicVenueDossierContext = v3RouteContext;
  setMusicVenueArchiveTab(venueDetail.dataset.venueArchiveActive);
}

function prepareHarmonyVenueSoloArrival(context, slug) {
  const cause = context.navigationCause;
  if (!["deep-link", "spa", "reload"].includes(cause) || (context.snapshot && cause !== "reload")
      || (cause === "spa" && history.state?.fromMusicVenuesIndex === true)
      || context.snapshot?.ui?.panel || ["artists", "map"].includes(context.snapshot?.ui?.venueTab)
      || harmonyVenueSoloContexts.has(context) || harmonyVenuePassage || harmonyVenueReturn
      || reducedMotion.matches || typeof venueDetailTitle?.animate !== "function" || typeof AbortController !== "function") return null;

  harmonyVenueSoloContexts.add(context);
  const controller = new AbortController();
  const engine = shell.querySelector("[data-portfolio-engine]");
  const arrival = { animations: [], revealed: [], frame: 0, timer: 0, scrollTop: null, engine };
  arrival.ownsView = () => {
    const route = getRouteFromUrl();
    return harmonyVenueSoloArrival === arrival && v3RouteContext === context && activeMusicVenueDetailSlug === slug
      && route.name === "music-venue-detail" && normalizeMusicVenueSlugValue(route.venueSlug) === slug
      && venueDetail.getAttribute("aria-hidden") === "false" && !shell.classList.contains("is-lightbox-view");
  };
  arrival.finish = () => {
    if (harmonyVenueSoloArrival !== arrival) return;
    harmonyVenueSoloArrival = null;
    controller.abort();
    clearTimeout(arrival.timer);
    cancelAnimationFrame(arrival.frame);
    arrival.animations.forEach(animation => animation.cancel());
    arrival.revealed.forEach(section => section.removeAttribute("data-harmony-solo-revealed"));
    delete shell.dataset.harmonySoloArrival;
  };
  harmonyVenueSoloArrival = arrival;
  // Keep the real loading state available. A late record renders normally without a delayed entrance.
  arrival.timer = setTimeout(arrival.finish, 1200);
  const signal = controller.signal;
  const onInteraction = event => {
    const target = event.target;
    if (target instanceof Node && (musicNexusShell.contains(target) || engine?.contains(target)
        || (event.type === "keydown" && target === document.body))) arrival.finish();
  };
  for (const type of ["pointerdown", "wheel", "keydown", "focusin"]) {
    document.addEventListener(type, onInteraction, { capture: true, passive: true, signal });
  }
  const viewport = getMusicVenueArchiveViewport();
  viewport.addEventListener("scroll", () => {
    if (arrival.scrollTop !== null && Math.abs(viewport.scrollTop - arrival.scrollTop) > 1) arrival.finish();
  }, { passive: true, signal });
  window.addEventListener("popstate", arrival.finish, { capture: true, signal });
  window.addEventListener("resize", arrival.finish, { signal });
  window.visualViewport?.addEventListener("resize", arrival.finish, { signal });
  window.addEventListener("pagehide", arrival.finish, { signal });
  reducedMotion.addEventListener?.("change", () => { if (reducedMotion.matches) arrival.finish(); }, { signal });
  return arrival;
}

function playHarmonyVenueSoloArrival(arrival, context, venue) {
  if (!arrival?.ownsView()) return;
  const recordedName = venue && readMusicVenueMetadataText(venue.venueName || venue.venue_name || venue.venue || venue.name || venue.title);
  if (!recordedName || recordedName !== venueDetailTitle.textContent) { arrival.finish(); return; }
  clearTimeout(arrival.timer);
  shell.dataset.harmonySoloArrival = "preparing";
  const title = venueDetailTitle;
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const watchOwner = () => {
    if (!arrival.ownsView()) { arrival.finish(); return; }
    arrival.frame = requestAnimationFrame(watchOwner);
  };
  arrival.frame = requestAnimationFrame(watchOwner);
  const play = (node, frames, duration, easing) => {
    const animation = node.animate(frames, { duration, easing, fill: "both" });
    arrival.animations.push(animation);
    const finished = animation.finished;
    finished.catch(() => {});
    return finished;
  };
  async function run() {
    // Cross-Pillar transport must finish before the existing solo title starts its own clock.
    while (arrival.ownsView() && zhentoRhythmEntry?.crossPillar) await nextFrame();
    if (!arrival.ownsView()) return arrival.finish();
    // The existing router owns the initial viewport reset and any saved scroll.
    const deadline = performance.now() + 180;
    await nextFrame();
    do { await nextFrame(); } while (arrival.ownsView() && context.pending && performance.now() < deadline);
    if (!arrival.ownsView() || context.pending) return arrival.finish();

    const titleBox = title.getBoundingClientRect();
    const scrollerBox = musicNexusShell.getBoundingClientRect();
    const top = scrollerBox.top + musicNexusShell.clientTop;
    const bottom = Math.min(top + musicNexusShell.clientHeight, arrival.engine?.getBoundingClientRect().top ?? scrollerBox.bottom);
    if (!titleBox.width || !titleBox.height || titleBox.height + 20 > bottom - top || titleBox.top >= bottom) {
      return arrival.finish();
    }
    arrival.scrollTop = getMusicVenueArchiveViewport().scrollTop;
    const centerY = (top + bottom - titleBox.top - titleBox.bottom) / 2;
    const centered = "translate3d(0, " + centerY + "px, 0)";
    // If a refresh restored the heading above the clip, end visible motion at that edge.
    const resting = titleBox.bottom < top
      ? "translate3d(0, " + Math.max(0, top - titleBox.bottom - 4) + "px, 0)" : "none";
    shell.dataset.harmonySoloArrival = "materializing";
    await play(title, [{ opacity: 0, transform: centered }, { opacity: 1, transform: centered }], 150, "ease-out");
    if (!arrival.ownsView()) return arrival.finish();
    shell.dataset.harmonySoloArrival = "hold";
    await play(title, [{ transform: centered }, { transform: centered }], 125, "linear");
    if (!arrival.ownsView()) return arrival.finish();
    shell.dataset.harmonySoloArrival = "rising";
    await play(title, [{ transform: centered }, { transform: resting }], 360, "cubic-bezier(.25,.68,.25,1)");
    if (!arrival.ownsView()) return arrival.finish();
    shell.dataset.harmonySoloArrival = "revealing";
    for (const selector of ["[data-venue-detail-metadata]", "[data-venue-archive-tab-bar]",
      "[data-venue-archive-content]"]) {
      const sections = [...venueDetail.querySelectorAll(selector)].filter(section => !section.hidden);
      await Promise.all(sections.map(section => {
        section.dataset.harmonySoloRevealed = "";
        arrival.revealed.push(section);
        return play(section, [{ opacity: 0 }, { opacity: 1 }], 110, "ease-out");
      }));
      if (!arrival.ownsView()) return arrival.finish();
    }
    arrival.finish();
  }
  run().catch(arrival.finish);
}

function hydrateMusicVenueDossier(context, venueSlug, soloArrival = null) {
  const ownsDossier = () => v3RouteContext === context && activeMusicVenueDetailSlug === venueSlug
    && venueDetail?.getAttribute("aria-hidden") === "false";
  if (!ownsDossier()) return;

  // The Dossier never substitutes fixture identity or starts optional work without a verified venue.
  const venue = venueSlugToVenue(venueSlug);
  const showsRequest = venue && !hasVerifiedMusicVenueShows() ? requestMusicShowsSetsData() : null;
  renderMusicVenueDetail(venue, venueSlug);
  playHarmonyVenueSoloArrival(soloArrival, context, venue);
  if (venue && typeof updateShellBreadcrumb === "function") updateShellBreadcrumb(context.route);
  notifyV3ResumeReady();
  if (!showsRequest) return;
  showsRequest.then(() => {
    if (!ownsDossier()) return;
    renderMusicVenueDossierRelationships(venue);
    notifyV3ResumeReady();
  });
}

function showMusicVenueDetail(venueSlug) {
  harmonyVenueSoloArrival?.finish();
  const context = v3RouteContext;
  const slug = normalizeMusicVenueSlugValue(venueSlug);
  activeMusicVenueDetailSlug = slug;
  setBandsIndexVisible(false);
  setPeopleIndexVisible(false);
  setMusicVenueIndexVisible(false);
  setMusicActivityPanelVisible(false);
  setVenueDetailVisible(true);
  setCurrentView("Venue Dossier");
  initializeMusicVenueArchiveTabs();
  const saved = v3ResumeUI();
  const tab = getMusicVenueSavedTab(saved);
  renderedMusicVenueDossierContext = null;
  musicVenueTabScrolls = new Map();
  for (const button of venueDetail.querySelectorAll("[data-venue-archive-tab]")) {
    const key = button.dataset.venueArchiveTab;
    const top = saved.tabScrolls?.[key];
    if (typeof top === "number" && Number.isFinite(top) && top >= 0) musicVenueTabScrolls.set(key, top);
  }
  if (!musicVenueTabScrolls.has(tab) && Array.isArray(context.snapshot?.scroll)) {
    const oldTop = context.snapshot.scroll.find(row => row?.key === "shell")?.top;
    if (typeof oldTop === "number" && Number.isFinite(oldTop) && oldTop > 0) musicVenueTabScrolls.set(tab, oldTop);
  }
  getMusicVenueArchiveViewport().scrollTop = 0;
  delete venueDetail.dataset.venueArchiveActive;
  pendingMusicVenueTabScroll = tab;
  setMusicVenueArchiveTab(tab);
  const soloArrival = prepareHarmonyVenueSoloArrival(context, slug);

  if (musicVenuesLoaded) {
    hydrateMusicVenueDossier(context, slug, soloArrival);
    return;
  }
  const request = requestMusicVenuesData();
  renderMusicVenueDetail(null, slug);
  request.then(() => hydrateMusicVenueDossier(context, slug, soloArrival));
}

function parseMusicShowDate(dateValue) {
  const rawDate = String(dateValue || "").trim();
  if (!rawDate) {
    return null;
  }

  const shortDateMatch = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (shortDateMatch) {
    const month = Number.parseInt(shortDateMatch[1], 10);
    const day = Number.parseInt(shortDateMatch[2], 10);
    const yearValue = Number.parseInt(shortDateMatch[3], 10);
    const year = shortDateMatch[3].length === 2 ? 2000 + yearValue : yearValue;
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      return date;
    }
  }

  const isoDateMatch = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (isoDateMatch) {
    const year = Number.parseInt(isoDateMatch[1], 10);
    const month = Number.parseInt(isoDateMatch[2], 10);
    const day = Number.parseInt(isoDateMatch[3], 10);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      return date;
    }
  }

  const cleanedDate = rawDate.replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, "$1");
  const parsedDate = new Date(cleanedDate);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function getOrdinalSuffix(day) {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) {
    return "th";
  }

  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function formatOrdinalNumber(value, fallbackValue = "Coming Soon") {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return fallbackValue;
  }

  const integerValue = Math.trunc(numericValue);
  return `${integerValue}${getOrdinalSuffix(integerValue)}`;
}

function formatMusicShowDate(dateValue) {
  const parsedDate = parseMusicShowDate(dateValue);
  if (!parsedDate) {
    return String(dateValue || "Date Pending").trim() || "Date Pending";
  }

  const month = parsedDate.toLocaleString("en-US", { month: "long" });
  const day = parsedDate.getDate();
  return `${month} ${day}${getOrdinalSuffix(day)}, ${parsedDate.getFullYear()}`;
}

function getMusicShowYear(dateValue) {
  const parsedDate = parseMusicShowDate(dateValue);
  return parsedDate ? String(parsedDate.getFullYear()) : "Pending";
}

function getMusicShowLocation(show) {
  const locationParts = [show?.city, show?.state]
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  return locationParts.length > 0 ? locationParts.join(", ") : "Location Pending";
}

function getMusicShowBandNames(show) {
  if (!show) {
    return [];
  }

  const bandCandidates = [
    show.band,
    show.band_name,
    show.bandName,
  ];
  if (Array.isArray(show.bands)) {
    show.bands.forEach((band) => {
      bandCandidates.push(band?.band, band?.name, band);
    });
  }

  return bandCandidates
    .map((band) => String(band?.band || band?.name || band || "").trim())
    .filter(Boolean);
}

function getMusicShowBandSlugs(show) {
  const slugCandidates = [
    show?.band_slug,
    show?.bandSlug,
    show?.band_id,
    show?.bandId,
    show?.band,
    show?.band_name,
    show?.bandName,
    show?.slug,
  ];
  if (Array.isArray(show?.bands)) {
    show.bands.forEach((band) => {
      if (band && typeof band === "object") {
        slugCandidates.push(band.band_slug, band.bandSlug, band.band_id, band.bandId, band.slug, band.band, band.name);
      } else {
        slugCandidates.push(band);
      }
    });
  }

  return slugCandidates
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .map((value) => createBandSlug(value))
    .filter(Boolean);
}

function isReadableMusicVenueName(venueName) {
  const normalizedVenue = String(venueName || "").trim();
  if (!normalizedVenue) {
    return false;
  }

  return !normalizedVenue.includes("_") && !/^[a-z0-9]+(?:-[a-z0-9]+)+$/i.test(normalizedVenue);
}

function getMusicShowVenueName(show) {
  const venueRecord = findMusicVenueById(show?.venue_id || show?.venueId);
  const displayCandidates = [
    show?.venue_details?.venue,
    show?.venue_details?.name,
    show?.venueDetails?.venue,
    show?.venueDetails?.name,
    show?.venue,
    venueRecord?.venueName,
    venueRecord?.venue,
    venueRecord?.name,
  ];

  return displayCandidates
    .map((venue) => String(venue || "").trim())
    .find(isReadableMusicVenueName) || "";
}

function getMusicShowIdValue(show) {
  return String(show?.show_id ?? show?.showId ?? "").trim();
}

function getMusicShowBandPerformanceValue(show, band, fallbackValue = "Coming Soon") {
  const showBands = Array.isArray(show?.bands) ? show.bands : [];
  if (showBands.length === 0) {
    return fallbackValue;
  }

  const bandNameKeys = [
    band?.name,
    band?.general?.name,
    band?.band,
    band?.title,
  ]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
  const bandSlugKeys = [
    getBandId(band),
    band?.band_id,
    band?.slug,
    ...bandNameKeys.map(createBandSlug),
  ]
    .map((value) => createBandSlug(value))
    .filter(Boolean);

  const matchingBand = showBands.find((showBand) => {
    const candidateNames = [
      showBand?.band,
      showBand?.name,
      showBand?.band_name,
      showBand?.bandName,
    ]
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean);
    const candidateSlugs = [
      showBand?.band_slug,
      showBand?.bandSlug,
      showBand?.band_id,
      showBand?.bandId,
      showBand?.slug,
      ...candidateNames.map(createBandSlug),
    ]
      .map((value) => createBandSlug(value))
      .filter(Boolean);

    return candidateNames.some((candidate) => bandNameKeys.includes(candidate)) ||
      candidateSlugs.some((candidate) => bandSlugKeys.includes(candidate));
  }) || (showBands.length === 1 ? showBands[0] : null);

  const rawCount = matchingBand?.bandViewCount ??
    matchingBand?.band_view_count ??
    matchingBand?.performanceCount ??
    matchingBand?.performance_count;

  return formatOrdinalNumber(rawCount, fallbackValue);
}

function getMusicShowContributorValue(show, fallbackValue = "Coming Soon") {
  const candidates = [
    show?.contributors,
    show?.contributor_count,
    show?.contributorCount,
    show?.contributors_count,
    show?.stats?.contributors,
    show?.stats?.contributorCount,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.length > 0 ? String(candidate.length) : fallbackValue;
    }
    if (candidate !== undefined && candidate !== null && String(candidate).trim()) {
      return String(candidate).trim();
    }
  }

  return fallbackValue;
}

function formatMusicShowCameras(show) {
  const cameras = [show?.camera_1, show?.camera_2]
    .map((camera) => String(camera || "").trim())
    .filter(Boolean);
  return cameras.length > 0 ? cameras.join("\n") : "N/A";
}

function getMusicShowNotes(show) {
  const notes = String(show?.notes || "").trim();
  return notes || "No notes at the moment.";
}

function getMusicShowPosterValue(show) {
  const candidates = [
    show?.poster,
    show?.poster_url,
    show?.posterUrl,
    show?.poster_image,
    show?.posterImage,
    show?.image_url,
    show?.imageUrl,
    show?.image,
    show?.media?.poster,
    show?.media?.image,
    show?.images?.poster,
    show?.images?.full,
    show?.images?.large,
    show?.logo_url,
  ];

  return candidates
    .map((candidate) => String(candidate || "").trim())
    .find(Boolean) || "";
}

function normalizeMusicShowSetRow(record, index = 0) {
  const source = record && typeof record === "object" ? record : {};
  const name = String(source.name || source.title || source.show_name || `Show ${index + 1}`).trim();
  const rawDate = String(source.date || source.show_date || source.eventDate || "").trim();
  const date = parseMusicShowDate(rawDate);
  const setCode = getSetCodeFromDateValue(rawDate) || createBandSlug(`${rawDate || index + 1}-${name}`);
  const poster = getMusicShowPosterValue(source);
  const city = String(source.city || source.location_city || source.venue_details?.city || source.venueDetails?.city || "").trim();
  const state = String(source.state || source.location_state || source.venue_details?.state || source.venueDetails?.state || "").trim();
  const venue = getMusicShowVenueName(source);
  const contributors = getMusicShowContributorValue(source);

  return {
    ...source,
    showId: getMusicShowIdValue(source),
    // Captured cards use authored titles and explicit show posters, never generic image aliases.
    capturedName: String(source.name || source.title || source.show_name || "").trim(),
    capturedPoster: String(source.poster || source.poster_url || source.posterUrl || source.poster_image || source.posterImage || source.media?.poster || source.images?.poster || "").trim(),
    setCode,
    year: getMusicShowYear(rawDate),
    rawDate,
    formattedDate: formatMusicShowDate(rawDate),
    name,
    title: name,
    city,
    state,
    location: getMusicShowLocation({ city, state }),
    venue,
    poster,
    bandNames: getMusicShowBandNames(source),
    bandSlugs: getMusicShowBandSlugs(source),
    contributors,
    camera: formatMusicShowCameras(source),
    notes: getMusicShowNotes(source),
    dateSort: date ? date.getTime() : 0,
  };
}

function normalizeMusicShowSetRows(payload) {
  return getMusicShowsPayloadRows(payload)
    .map(normalizeMusicShowSetRow)
    .filter((show) => show.name)
    .sort((a, b) => b.dateSort - a.dateSort || a.name.localeCompare(b.name));
}

function resetMusicShowsIndexRowsCache() {
  musicShowsIndexRowsCache = null;
  musicShowsIndexRowsCacheState = "";
  musicShowsIndexRowsCacheSource = null;
  musicShowsIndexRowsCacheLength = 0;
}

function getFallbackSetRowsData() {
  return Array.from(setsRows).map((row, index) => {
    const dataset = row.dataset || {};
    return {
      showId: dataset.setShowId || "",
      setCode: getSetCode(row, index),
      year: String(dataset.setYear || "2026"),
      rawDate: dataset.setDate || "",
      formattedDate: formatMusicShowDate(dataset.setDate),
      name: dataset.setTitle || `Set ${index + 1}`,
      title: dataset.setTitle || `Set ${index + 1}`,
      city: "",
      state: "",
      location: dataset.setLocation || "Location Pending",
      venue: dataset.setVenue || "",
      poster: "",
      bandNames: activeMusicBand ? [activeMusicBand.name] : [],
      bandSlugs: activeMusicBand ? [getBandId(activeMusicBand), createBandSlug(activeMusicBand.name)] : [],
      contributors: dataset.setContributors || "Coming Soon",
      camera: dataset.setCamera || "N/A",
      notes: dataset.setNotes || "No notes at the moment.",
      dateSort: parseMusicShowDate(dataset.setDate)?.getTime() || 0,
      fallbackDataset: { ...dataset },
    };
  });
}

function setMusicShowsSetsCollection(rows, stateName = "fallback") {
  musicShowsSetsCollection = Array.isArray(rows) ? rows : [];
  musicShowsSetsDataState = stateName;
  resetMusicShowsIndexRowsCache();
  if (setsArchive) {
    setsArchive.dataset.setsDataState = stateName;
    setsArchive.setAttribute("aria-busy", String(stateName === "loading"));
  }
}

function restoreMusicShowsSetsFallback() {
  setMusicShowsSetsCollection(getFallbackSetRowsData(), "fallback");
}

function getMusicShowsSetsApiUrl(page = 1) {
  const apiUrl = new URL(MUSIC_SHOWS_SETS_API_ROUTE, MUSIC_BANDS_INDEX_API_BASE_URL);
  apiUrl.searchParams.set("limit", String(MUSIC_SHOWS_SETS_API_LIMIT));
  apiUrl.searchParams.set("page", String(page));
  return apiUrl;
}

function fetchMusicShowsSetsPage(page, signal) {
  return withMusicRequestTimeout(fetch(getMusicShowsSetsApiUrl(page), {
    cache: "no-store",
    signal,
  }), null, MUSIC_SHOWS_SETS_TIMEOUT_MS, "Music shows")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Music shows request failed (${response.status})`);
      }
      return response.json();
    });
}

function getMusicShowsPayloadPageCount(payload) {
  const pageCount = Number(payload?.totalPages || payload?.meta?.pagination?.totalPages);
  return Number.isFinite(pageCount) && pageCount > 0 ? Math.trunc(pageCount) : 1;
}

function mergeMusicShowsPayloadPages(payloads) {
  const rows = payloads.flatMap(getMusicShowsPayloadRows);
  return {
    ...(payloads[0] || {}),
    data: rows,
    source: {
      ...(payloads[0]?.source && typeof payloads[0].source === "object" ? payloads[0].source : {}),
      data: rows,
    },
  };
}

function requestMusicShowsSetsData() {
  if (musicShowsSetsLoaded) {
    return Promise.resolve(true);
  }
  if (musicShowsSetsRequest) {
    return musicShowsSetsRequest;
  }
  if (typeof fetch !== "function") {
    restoreMusicShowsSetsFallback();
    return Promise.resolve(false);
  }

  musicShowsSetsDataState = "loading";
  resetMusicShowsIndexRowsCache();
  if (setsArchive) {
    setsArchive.dataset.setsDataState = "loading";
    setsArchive.setAttribute("aria-busy", "true");
  }
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), MUSIC_SHOWS_SETS_TIMEOUT_MS)
    : 0;
  musicShowsSetsRequest = fetchMusicShowsSetsPage(1, controller?.signal)
    .then((firstPayload) => {
      const totalPages = getMusicShowsPayloadPageCount(firstPayload);
      if (totalPages <= 1) {
        return firstPayload;
      }

      const pageRequests = [];
      for (let page = 2; page <= totalPages; page += 1) {
        pageRequests.push(fetchMusicShowsSetsPage(page, controller?.signal));
      }

      return Promise.all(pageRequests)
        .then((remainingPayloads) => mergeMusicShowsPayloadPages([firstPayload, ...remainingPayloads]));
    })
    .then(async (payload) => {
      // Harbor and its Dossier own essential Venue requests, including beneath a Shell overlay.
      const venueRoutes = ["music-venues", "music-venue-detail", "music-venue-events"];
      const ownsVenues = venueRoutes.includes(v3RouteContext.route?.name) || venueRoutes.includes(getRouteFromUrl().name);
      const venueRequest = ownsVenues ? musicVenuesRequest : requestMusicVenuesData();
      if (venueRequest) await venueRequest;
      return payload;
    })
    .then((payload) => {
      const liveRows = normalizeMusicShowSetRows(payload);
      if (liveRows.length === 0) {
        if (hasMusicExplicitEmptyPayload(payload, ["data", "rows", "items", "results", "records", "shows"])) {
          setMusicShowsSetsCollection([], "empty");
          musicShowsSetsLoaded = true;
          return true;
        }
        throw new Error("Music shows response contained no usable rows");
      }

      setMusicShowsSetsCollection(liveRows, "live");
      musicShowsSetsLoaded = true;
      return true;
    })
    .catch(() => {
      setMusicShowsSetsCollection(getFallbackSetRowsData(), "error");
      resetMusicShowsIndexRowsCache();
      return false;
    })
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      if (setsArchive) {
        setsArchive.setAttribute("aria-busy", "false");
      }
      musicShowsSetsRequest = null;
    });

  return musicShowsSetsRequest;
}

function getSetsRows() {
  return Array.from(document.querySelectorAll("[data-set-row]"));
}

function getBandLetter(band) {
  return band.name.slice(0, 1).toUpperCase();
}

function getRadarPointOffset(index, total) {
  const safeTotal = Math.max(1, total);
  const angle = (index * 137.508) * (Math.PI / 180);
  const radius = 8 + (41 * Math.sqrt((index + 1) / (safeTotal + 1)));
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  return [`${x.toFixed(2)}%`, `${y.toFixed(2)}%`];
}

function shouldUseBandsPanelFilters() {
  return activeBandsView === "list" || activeBandsView === "search";
}

function normalizeBandsRegionFilter(value) {
  const normalizedValue = String(value || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(bandsRegionFilterLabels, normalizedValue) ? normalizedValue : "";
}

function normalizeBandsStatusFilter(value) {
  const normalizedValue = String(value || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(bandsStatusFilterLabels, normalizedValue) ? normalizedValue : "";
}

function normalizeBandsLetterFilter(value) {
  const normalizedValue = String(value || "").trim().toUpperCase();
  return bandsAlphabet.includes(normalizedValue) ? normalizedValue : "";
}

function getBandRegionKey(band) {
  return String(band?.region || band?.stats?.region || "").trim().toLowerCase();
}

function getBandStatusKey(band) {
  const statusKey = String(band?.statusKey || band?.status_key || "").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(bandsStatusFilterLabels, statusKey)) {
    return statusKey;
  }

  const statusLabel = String(band?.status || "").trim().toLowerCase();
  if (statusLabel.includes("complete")) {
    return "complete";
  }
  if (statusLabel.includes("partial")) {
    return "partial";
  }
  if (statusLabel.includes("needs")) {
    return "needs";
  }
  return "";
}

function getBandSearchText(band) {
  return `${band.name} ${band.region} ${band.status} ${band.statusKey} ${band.archived_sets}/${band.total_sets} sets ${band.photo_count} photos`.toLowerCase();
}

function getBandsRegionStatusRows(rows) {
  let filteredRows = rows;
  if (activeBandsRegionFilter) {
    filteredRows = filterMockCollection(filteredRows, (band) => getBandRegionKey(band) === activeBandsRegionFilter);
  }
  if (activeBandsStatusFilter) {
    filteredRows = filterMockCollection(filteredRows, (band) => (musicBandsIndex?.hasAttribute("data-rhythm-source-index") ? getRhythmSourceStatus(band).key : getBandStatusKey(band)) === activeBandsStatusFilter);
  }
  return filteredRows;
}

function getBandsBrowseCollection() {
  const rows=getMusicBandsIndexCollection();
  return musicBandsIndex?.hasAttribute("data-rhythm-source-index")
    ? rows.filter(band=>getRhythmSourcePhotoCount(band)>0)
    : rows;
}

function getBandsFilterOptionRows() {
  return getBandsRegionStatusRows(getBandsBrowseCollection());
}

function hasActiveBandsPanelFilters() {
  return Boolean(activeBandsFilterLetter || activeBandsRegionFilter || activeBandsStatusFilter);
}

function getVisibleBands() {
  let rows = getBandsBrowseCollection();
  if (!shouldUseBandsPanelFilters()) {
    return rows;
  }

  rows = getBandsRegionStatusRows(rows);
  if (activeBandsFilterLetter) {
    rows = filterMockCollection(rows, (band) => getBandLetter(band) === activeBandsFilterLetter);
  }

  if (activeBandsView === "search") {
    const query = bandsSearchTerm.trim().toLowerCase();
    if (query) {
      rows = filterMockCollection(rows, (band) => getBandSearchText(band).includes(query));
    }
  }

  return rows;
}

function getListBands(rows) {
  if (!activeBandsFilterLetter) {
    return rows;
  }

  return filterMockCollection(rows, (band) => getBandLetter(band) === activeBandsFilterLetter);
}

function getBandsListScroller() {
  return bandsList ? bandsList.closest(".bands-list-panel") || bandsList : null;
}

function getBandLetterCounts(rows) {
  return rows.reduce((counts, band) => {
    const letter = getBandLetter(band);
    counts.set(letter, (counts.get(letter) || 0) + 1);
    return counts;
  }, new Map());
}

function syncActiveBandLetter(rows) {
  if (activeBandsView === "radar" && !activeBandsLetter) {
    return;
  }

  if (activeBandsFilterLetter) {
    activeBandsLetter = activeBandsFilterLetter;
    return;
  }

  if (rows.length === 0) {
    activeBandsLetter = activeBandsView === "radar" ? "" : "A";
    return;
  }

  const visibleLetters = new Set(rows.map(getBandLetter));
  if (!visibleLetters.has(activeBandsLetter)) {
    activeBandsLetter = getBandLetter(rows[0]);
  }
}

function setMusicPersonDetailVisible(isVisible) {
  if (!musicNexusShell || !personDetail) {
    return;
  }

  musicNexusShell.classList.toggle("is-person-detail", isVisible);
  if (isVisible) {
    setMusicShowDetailVisible(false);
    setBandDetailVisible(false);
    setSetsArchiveVisible(false);
    setSetGalleryVisible(false);
    setLightboxVisible(false);
  }
  if (!isVisible) { closeMusicPersonPhotoFocus(false); stopMusicPersonIdentityMotion(); }
  personDetail.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    personDetail.removeAttribute("inert");
    startMusicPersonIdentityMotion();
    musicPersonSelection?.sourceAnimation?.cancel();
  } else {
    personDetail.setAttribute("inert", "");
  }
}

function setMusicShowDetailVisible(isVisible) {
  if (!musicNexusShell || !showDetail) {
    return;
  }

  musicNexusShell.classList.toggle("is-show-detail", isVisible);
  if (isVisible) {
    setMusicPersonDetailVisible(false);
    setBandDetailVisible(false);
    setSetsArchiveVisible(false);
    setSetGalleryVisible(false);
    setLightboxVisible(false);
  }
  showDetail.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    showDetail.removeAttribute("inert");
  } else {
    showDetail.setAttribute("inert", "");
  }
}

function setVenueDetailVisible(isVisible) {
  if (!musicNexusShell || !venueDetail) {
    return;
  }

  if (!isVisible) {
    harmonyVenueSoloArrival?.finish();
    stopVenueArtistScrollTracking(venueDetail.querySelector("[data-venue-artists-panel]"));
  }
  musicNexusShell.classList.toggle("is-venue-detail", isVisible);
  if (isVisible) {
    setMusicVenueIndexVisible(false);
    setMusicPersonDetailVisible(false);
    setMusicShowDetailVisible(false);
    setBandDetailVisible(false);
    setSetsArchiveVisible(false);
    setSetGalleryVisible(false);
    setLightboxVisible(false);
  }
  venueDetail.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    venueDetail.removeAttribute("inert");
  } else {
    venueDetail.setAttribute("inert", "");
  }
}

// Content-only reveal: observe the Shell's opening; never advance its readiness or handoff.
const HARMONY_TITLE_TIMING = Object.freeze({
  veilLead: 420, directLead: 120, swipe: 700,
  settle: 180, accent: 520, hold: 733, dissolve: 850,
});
let harmonyTitleReveal = null;
function finishHarmonyTitleReveal(dissolved = false) {
  const reveal = harmonyTitleReveal;
  harmonyTitleReveal = null;
  reveal?.observer.disconnect();
  reveal?.events.abort();
  // Commit the invisible resting state before releasing the animation's final frame.
  if (dissolved === true) harmonyArrival.dataset.harmonyTitle = "complete";
  else harmonyArrival?.removeAttribute("data-harmony-title");
  reveal?.animations.forEach(animation => animation.cancel());
}

function prepareHarmonyTitleReveal() {
  finishHarmonyTitleReveal();
  if (reducedMotion.matches || v3RouteContext.skipEntryAnimation) return;
  const cut = harmonyArrival.querySelector('[data-harmony-title-cut="main"]');
  const ink = cut?.querySelector(".harmony-title__ink");
  const lockup = harmonyArrival.querySelector(".harmony-title");
  if (!cut || !ink || !lockup) return;
  const reveal = { animations: [], events: new AbortController(), context: v3RouteContext, started: false };
  const sync = () => {
    if (harmonyTitleReveal !== reveal) return;
    if (harmonyArrival.hidden || reveal.context !== v3RouteContext || getRouteFromUrl().name !== "music-venues" || reducedMotion.matches) {
      finishHarmonyTitleReveal();
      return;
    }
    if (reveal.started) return;
    const entry = shell.dataset.zhentoRhythmEntry;
    if (entry && entry !== "veil-revealing") return;
    reveal.started = true;
    // Preserve the opening lead-in; the longer title sequence never holds up the Veil.
    const timing = HARMONY_TITLE_TIMING;
    const lead = entry === "veil-revealing" ? timing.veilLead : timing.directLead;
    const epoch = document.timeline.currentTime;
    const options = { duration: timing.swipe, delay: lead, easing: "cubic-bezier(.2,.72,.18,1)", fill: "both" };
    const slant = getComputedStyle(cut).getPropertyValue("--harmony-title-slant").trim();
    const opposite = -parseFloat(slant) + "deg";
    const animations = [
      cut.animate([{ transform: `translateX(-110%) skewX(${slant})` }, { transform: `translateX(0%) skewX(${slant})` }], options),
      ink.animate([{ transform: `skewX(${opposite}) translateX(110%)` }, { transform: `skewX(${opposite}) translateX(0%)` }], options),
    ];
    animations.forEach(animation => { animation.startTime = epoch; reveal.animations.push(animation); });
    const readable = lead + timing.swipe;
    const accentStart = readable + timing.settle;
    // Harmony's teal builds into the lettering and halo, then dissolves with the title.
    // Only the existing small title gradient changes; its SVG geometry stays static.
    const accentOptions = { duration: timing.accent, delay: accentStart, easing: "ease-in-out", fill: "forwards" };
    const accent = lockup.animate([
      { filter: "drop-shadow(0 0 2px rgba(91,216,204,0)) drop-shadow(0 0 8px rgba(91,216,204,0))" },
      { filter: "drop-shadow(0 0 2px rgba(91,216,204,.95)) drop-shadow(0 0 8px rgba(91,216,204,.75))" },
    ], accentOptions);
    const tint = [...lockup.querySelectorAll("#harmony-title-metal stop")].map(stop => stop.animate([
      { stopColor: stop.getAttribute("stop-color") },
      { stopColor: "#5BD8CC" },
    ], accentOptions));
    const dissolve = lockup.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: timing.dissolve, delay: accentStart + timing.accent + timing.hold,
      easing: "cubic-bezier(.4,0,.35,1)", fill: "forwards",
    });
    for (const animation of [accent, ...tint, dissolve]) {
      animation.startTime = epoch;
      reveal.animations.push(animation);
    }
    harmonyArrival.dataset.harmonyTitle = "running";
    Promise.all(reveal.animations.map(animation => animation.finished)).then(() => {
      if (harmonyTitleReveal === reveal) finishHarmonyTitleReveal(true);
    }).catch(() => { if (harmonyTitleReveal === reveal) finishHarmonyTitleReveal(); });
  };
  reveal.observer = new MutationObserver(sync);
  harmonyTitleReveal = reveal;
  harmonyArrival.dataset.harmonyTitle = "waiting";
  reveal.observer.observe(shell, { attributes: true, attributeFilter: ["data-zhento-rhythm-entry", "data-shell-route"] });
  const options = { signal: reveal.events.signal };
  reducedMotion.addEventListener("change", sync, options);
  window.addEventListener("pagehide", finishHarmonyTitleReveal, options);
  sync();
}

function setHarmonyArrivalVisible(isVisible) {
  if (!harmonyArrival) return;
  const entering = isVisible && harmonyArrival.hidden;
  harmonyArrival.hidden = !isVisible;
  musicNexusShell?.classList.toggle("is-harmony-arrival", isVisible);
  if (!isVisible) finishHarmonyTitleReveal();
  else {
    if (entering) prepareHarmonyTitleReveal();
    scheduleMusicVenueConnectors();
  }
}

function setMusicVenueIndexVisible(isVisible) {
  if (!isVisible) {
    if (!harmonyVenuePassage?.committing) harmonyVenuePassage?.cancel();
    closeMusicVenueProjection();
    settleHarmonyRegistryActivation();
    settleMusicVenueSectorTransition();
    settleHarmonyFilterMotion();
  }
  setHarmonyArrivalVisible(false);
  if (!musicVenuesIndex) {
    return;
  }

  if (musicNexusShell) {
    musicNexusShell.classList.toggle("is-venues-index", isVisible);
  }
  musicVenuesIndex.classList.toggle("is-active", isVisible);
  musicVenuesIndex.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    setVenueDetailVisible(false);
    musicVenuesIndex.removeAttribute("inert");
  } else {
    musicVenuesIndex.setAttribute("inert", "");
  }
}

function setBandDetailVisible(isVisible) {
  if (!isVisible) cancelBandCapturedSetInteraction();
  if (!isVisible) cancelBandPersonnelLookup();
  if (!isVisible) settleBandContentTransition();
  if (!isVisible) clearBandIdentityReveal();
  if (!isVisible) clearBandDetailPhotograph();
  if (!musicNexusShell || !bandDetail) {
    return;
  }

  musicNexusShell.classList.toggle("is-band-detail", isVisible);
  if (isVisible) {
    setMusicPersonDetailVisible(false);
    setMusicShowDetailVisible(false);
    setSetsArchiveVisible(false);
    setSetGalleryVisible(false);
    setLightboxVisible(false);
  }
  bandDetail.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    bandDetail.removeAttribute("inert");
  } else {
    bandDetail.setAttribute("inert", "");
  }
}

function setSetsArchiveVisible(isVisible) {
  if (!musicNexusShell || !setsArchive) {
    return;
  }

  musicNexusShell.classList.toggle("is-sets-archive", isVisible);
  if (isVisible) {
    setSetGalleryVisible(false);
    setLightboxVisible(false);
  }
  if (!isVisible) {
    setSetDetailVisible(false);
  }
  setsArchive.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    setsArchive.removeAttribute("inert");
  } else {
    setsArchive.setAttribute("inert", "");
  }
}

function setSetGalleryVisible(isVisible) {
  if (!musicNexusShell || !setGallery) {
    return;
  }

  musicNexusShell.classList.toggle("is-set-gallery", isVisible);
  if (isVisible) {
    setLightboxVisible(false);
  }
  if (shell) {
    shell.classList.toggle("is-set-gallery-view", isVisible);
  }
  if (setsFeaturedOpen) {
    setsFeaturedOpen.setAttribute("aria-expanded", String(isVisible));
  }
  if (!isVisible) {
    closeSetFocus(false);
    setGalleryModeVisible(false);
  }
  setGallery.setAttribute("aria-hidden", String(!isVisible));
  setSetArchiveReadoutVisible(isVisible);
  if (isVisible) syncSetFeaturedPhoto(activeGalleryPhoto);
  else if (getRouteFromUrl().name !== "set-detail") resetSetFeaturedPhoto();
  if (isVisible) {
    setGallery.removeAttribute("inert");
  } else {
    setGallery.setAttribute("inert", "");
  }
}

function setLightboxInfoVisible(isVisible) {
  if (isVisible) {
    setLightboxThumbnailStripVisible(false);
  }
  if (lightboxScreen) {
    lightboxScreen.classList.toggle("is-info-open", isVisible);
  }
  if (lightboxInfoToggle) {
    lightboxInfoToggle.setAttribute("aria-expanded", String(isVisible));
    lightboxInfoToggle.setAttribute("aria-pressed", String(isVisible));
  }
  if (lightboxInfoPanel) {
    lightboxInfoPanel.setAttribute("aria-hidden", String(!isVisible));
    if (isVisible) {
      lightboxInfoPanel.removeAttribute("inert");
    } else {
      lightboxInfoPanel.setAttribute("inert", "");
    }
  }
}

function setLightboxVisible(isVisible) {
  if (!musicNexusShell || !lightboxScreen) {
    return;
  }

  musicNexusShell.classList.toggle("is-lightbox", isVisible);
  if (shell) {
    shell.classList.toggle("is-lightbox-view", isVisible);
  }
  if (!isVisible) {
    archiveAnalyticsPendingPhoto = null; archiveAnalyticsActiveTile = null;
    syncLightboxInFrame();
    setLightboxInfoVisible(false);
    setLightboxThumbnailStripVisible(false);
    setLightboxControlsHidden(false);
    resetLightboxSwipeState();
    lightboxScreen.classList.remove("is-entering");
    getCurrentGalleryPhotoTiles().forEach((tile) => {
      tile.classList.remove("is-transition-source");
    });
  } else {
    setLightboxControlsHidden(false);
  }
  if (document.documentElement) {
    document.documentElement.classList.toggle("is-lightbox-scroll-locked", isVisible);
  }
  lightboxScreen.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    lightboxScreen.removeAttribute("inert");
    window.requestAnimationFrame(() => {
      const focusTarget = lightboxBack || lightboxScreen;
      if (focusTarget) {
        focusTarget.focus({ preventScroll: true });
      }
    });
  } else {
    lightboxScreen.setAttribute("inert", "");
    activeLightboxCustomTiles = null;
    activeLightboxReturnContext = null;
  }
}

function showBandsIndexView(options = {}) {
  setLightboxVisible(false);
  setSetGalleryVisible(false);
  setSetsArchiveVisible(false);
  setBandDetailVisible(false);
  setMusicPersonDetailVisible(false);
  setMusicVenueIndexVisible(false);
  setMusicActivityPanelVisible(false);
  setBandsIndexVisible(true);
  syncBandsIndex();
  requestMusicBandsIndexData();
  if (options.shouldScroll !== false && musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
  if (options.shouldFocus && musicBandsIndex) {
    const activeTab = musicBandsIndex.querySelector("[data-bands-view-target][aria-selected='true']");
    if (activeTab) {
      activeTab.focus({ preventScroll: true });
    }
  }
  if (options.shouldUpdateRail !== false) {
    setCurrentView("Music Nexus");
  }
}

// Local Band Detail tabs. The inactive panel retains its grid space, not its interactivity.
const bandContentState = { bandId: null, entry: null, active: "statistics", transition: null };
function renderBandContentSelection() {
  const active = bandContentState.active;
  bandDetail?.querySelectorAll("[data-band-content-tab]").forEach(tab => {
    const selected = tab.dataset.bandContentTab === active;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  bandDetail?.querySelectorAll("[data-band-content-panel]").forEach(panel => {
    const selected = panel.dataset.bandContentPanel === active;
    panel.classList.toggle("is-active", selected);
    panel.setAttribute("aria-hidden", String(!selected));
    panel.toggleAttribute("inert", !selected);
    panel.tabIndex = selected ? 0 : -1;
  });
  if (active === "sets") loadBandCapturedSetPoster(bandCapturedSetsSession);
  else cancelBandCapturedSetInteraction();
}
function settleBandContentTransition() {
  const transition = bandContentState.transition;
  if (!transition) return;
  bandContentState.transition = null;
  clearTimeout(transition.deadline);
  transition.animations.forEach(animation => animation.cancel());
  transition.stage.removeAttribute("data-band-tab-transition");
  transition.stage.removeAttribute("aria-busy");
  renderBandContentSelection();
}
function syncBandContentBand(bandId) {
  const entry = v3RouteContext.entry;
  if (bandContentState.bandId === bandId && bandContentState.entry === entry) return;
  settleBandContentTransition();
  bandContentState.bandId = bandId;
  bandContentState.entry = entry;
  const saved = window.history.state?.bandContentSelection;
  const restored = saved?.bandId === bandId ? saved.tab : v3ResumeUI().bandTab;
  bandContentState.active = ["logo", "info", "statistics", "personnel", "sets"].includes(restored) ? restored : "statistics";
  renderBandContentSelection();
}
async function selectBandContent(next) {
  if (!["logo", "info", "statistics", "personnel", "sets"].includes(next) || bandContentState.transition?.target === next) return;
  if (next === "personnel") requestBandPersonnelLinks();
  settleBandContentTransition();
  if (next === bandContentState.active) return;
  cancelBandCapturedSetInteraction();
  const route = getRouteFromUrl();
  if (route.name === "band-detail" && route.bandId === bandContentState.bandId) {
    // Local UI state belongs to this existing history entry, not a new navigation.
    window.history.replaceState({ ...window.history.state, bandContentSelection: { bandId: route.bandId, tab: next } }, "", window.location.href);
  }
  const stage = bandDetail?.querySelector("[data-band-content-stage]");
  const pixels = Array.from(stage?.querySelectorAll("clipPath rect") || []);
  const commit = () => { bandContentState.active = next; renderBandContentSelection(); };
  if (!stage || reducedMotion.matches || document.hidden || !pixels.length || !pixels[0].animate) {
    commit();
    return;
  }
  const transition = { stage, target: next, animations: [], deadline: 0 };
  bandContentState.transition = transition;
  stage.setAttribute("aria-busy", "true");
  // Failure-safe settlement; canceled promises cannot revive an older selection.
  transition.deadline = setTimeout(() => {
    if (bandContentState.transition === transition) { commit(); settleBandContentTransition(); }
  }, 800);
  const phase = async entering => {
    stage.dataset.bandTabTransition = entering ? "in" : "out";
    transition.animations = pixels.map((pixel, index) => pixel.animate([
      { transform: entering ? "scale(0)" : "scale(1)" },
      { transform: entering ? "scale(1)" : "scale(0)" }
    ], { duration: 130, delay: ((index * 17) % 8) * 10, easing: "steps(4, end)", fill: "both" }));
    await Promise.all(transition.animations.map(animation => animation.finished));
  };
  try {
    await phase(false);
    if (bandContentState.transition !== transition) return;
    const outgoing = transition.animations;
    commit();
    const incoming = phase(true);
    outgoing.forEach(animation => animation.cancel());
    await incoming;
    if (bandContentState.transition === transition) settleBandContentTransition();
  } catch {
    if (bandContentState.transition === transition) { commit(); settleBandContentTransition(); }
  }
}
function initBandContentTabs() {
  const tabs = bandDetail?.querySelector(".band-content-tabs");
  const mask = bandDetail?.querySelector("#band-content-pixels");
  if (!tabs || !mask || mask.childElementCount) return;
  // Forty-eight independent clipping cells dissolve/rebuild the real content, without copies or canvas.
  for (let index = 0; index < 48; index += 1) {
    const pixel = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    pixel.setAttribute("x", String((index % 8) / 8));
    pixel.setAttribute("y", String(Math.floor(index / 8) / 6));
    pixel.setAttribute("width", String(1 / 8));
    pixel.setAttribute("height", String(1 / 6));
    mask.append(pixel);
  }
  tabs.addEventListener("click", event => {
    const tab = event.target.closest("[data-band-content-tab]");
    if (tab && !tab.disabled) selectBandContent(tab.dataset.bandContentTab);
  });
  tabs.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const buttons = Array.from(tabs.querySelectorAll("[data-band-content-tab]"));
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    const next = buttons[nextIndex];
    next.focus({ preventScroll: true });
    selectBandContent(next.dataset.bandContentTab);
  });
  const finish = () => {
    cancelBandCapturedSetInteraction();
    if (bandContentState.transition) bandContentState.active = bandContentState.transition.target;
    settleBandContentTransition();
  };
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) finish(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); });
  window.addEventListener("pagehide", finish);
  // The Shell can hide this retained viewport directly when returning to the Pillar.
  new MutationObserver(() => {
    if (bandDetailViewport.hidden || bandDetailViewport.inert) cancelBandCapturedSetInteraction();
  }).observe(bandDetailViewport, { attributes: true, attributeFilter: ["hidden", "inert"] });
}


function renderBandIdentityLastSeen(band) {
  const row = bandDetail?.querySelector("[data-band-identity-last-seen]");
  if (!row) return;
  const stats = getBandDetailStats(band);
  const fields = ["latest_seen", "latestSeen", "latest_seen_at", "latestSeenAt", "latest_show_date", "latestShowDate"];
  const rawDate = getBandDetailTextCandidate(...[stats, band].flatMap(source => fields.map(field => source[field])));
  const calendarDate = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  // A calendar day has no time zone; retain it rather than converting UTC midnight to local time.
  const value = calendarDate
    ? `${calendarDate[2]}/${calendarDate[3]}/${calendarDate[1]}`
    : getBandDetailLatestSeen(stats, band);
  row.hidden = false;
  row.lastElementChild.textContent = value === "Pending" ? "Not available" : value;
}

function renderBandIdentityDossier(band) {
  const hero = bandDetail?.querySelector(".band-detail-hero");
  if (!hero) return;
  hero.classList.add("band-identity-dossier");
  bandDetailLogoName?.remove();
  const raw = band.backend_record || band;
  const stats = getBandDetailStats(raw);
  const general = getBandDetailGeneral(raw);
  const region = getBandDetailTextCandidate(stats.region, raw.region, general.region);
  bandDetailRegion.textContent = region || "Not available";
  const location = [getBandDetailTextCandidate(stats.location, raw.location), getBandDetailTextCandidate(stats.state, raw.state)].filter(Boolean).join(" / ");
  bandDetailLocation.textContent = location || "Not available";
  const lifecycle = getBandDetailLifecycleStatus(general, raw).toLowerCase();
  const key = ["active", "inactive"].includes(lifecycle) ? lifecycle : "unknown";
  hero.dataset.bandStatus = key;
  renderBandIdentityLastSeen(band);
}

function renderBandArchiveTelemetry(band) {
  if (!bandDetailLastUpdated) return;
  const raw = band.backend_record || band;
  const stats = getBandDetailStats(raw);
  const number = (...values) => {
    for (const value of values) {
      if (value == null || String(value).trim() === "") continue;
      const parsed = getBandIndexNumber(value);
      if (parsed !== null && parsed >= 0) return parsed;
    }
    return null;
  };
  const archived = number(stats.archived_sets, raw.archived_sets);
  const total = number(stats.total_sets, raw.total_sets, raw.albums);
  const photos = number(stats.totalPhotos, stats.total_photos, raw.photo_count, raw.photos);
  const personnel = getBandDetailPersonnel(raw);
  const pastKeys = new Set(getUniqueBandDetailMembers(personnel.past_members).map(getBandDetailMemberKey));
  const members = getUniqueBandDetailMembers(personnel.members, pastKeys);
  const contributors = members.length > 0 ? members.length : number(raw.member_count, raw.memberCount, stats.member_count, stats.memberCount);
  // Preserve the completion meter's original sources; albums remains a sets-only fallback.
  const completionArchived = number(stats.archived_sets ?? raw.archived_sets);
  const completionTotal = number(stats.total_sets ?? raw.total_sets);
  const hasCompletion = completionArchived !== null && completionTotal !== null;
  const completion = hasCompletion ? getBandDetailCompletion(completionArchived, completionTotal) : null;
  bandDetailCompletionValue.textContent = hasCompletion ? `${completion}%` : "Not available";
  bandDetailProgressFill.style.width = `${completion ?? 0}%`;
  const progress = bandDetail.querySelector(".band-detail-progress");
  progress.hidden = !hasCompletion;
  progress.removeAttribute("aria-hidden");
  progress.setAttribute("role", "progressbar");
  progress.setAttribute("aria-label", "Archive completion");
  progress.setAttribute("aria-valuemin", "0");
  progress.setAttribute("aria-valuemax", "100");
  if (hasCompletion) progress.setAttribute("aria-valuenow", String(completion));
  else progress.removeAttribute("aria-valuenow");

  const values = [
    [bandDetailLifecycleStatus, getBandDetailLifecycleStatus(getBandDetailGeneral(raw), raw)],
    [bandDetailContributors, formatBandDetailNumber(MUSIC_CONTRIBUTOR_DISPLAY_COUNT)],
    [bandDetailYearsCovered, getBandDetailYearsCovered(stats, raw)],
    [bandDetailMostActiveYear, getBandDetailMostActiveYear(stats, raw)],
    [bandDetailSetsCaptured, archived === null || total === null ? null : `${formatBandDetailNumber(archived)}/${formatBandDetailNumber(total)}`],
    [bandDetailTotalPhotos, photos === null ? null : formatBandDetailNumber(photos)],
  ];
  values.forEach(([node, value]) => {
    node.textContent = value != null && value !== "Pending" && String(value).trim() !== "" ? String(value) : "Not available";
  });
  const dateFields = ["last_updated", "lastUpdated", "updated_at", "updatedAt"];
  const rawDate = getBandDetailTextCandidate(...[stats, raw].flatMap(source => dateFields.map(field => source[field])));
  const calendarDate = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const updated = calendarDate ? `${calendarDate[2]}/${calendarDate[3]}/${calendarDate[1]}` : getBandDetailLastUpdated(stats, raw);
  const hasUpdated = updated !== "Pending" && String(updated).trim() !== "";
  bandDetailLastUpdated.textContent = hasUpdated ? updated : "";
  bandDetailLastUpdated.closest(".band-coverage-item").hidden = !hasUpdated;
}

// One real HUD: B3 assembly, a short hold, then measured travel into its retained grid slot.
let bandIdentityReveal = null;
// Shell transfer and local arrival share the same measured destination, without moving layout.
function measureBandIdentityPlacement(hud) {
  const rect = hud.getBoundingClientRect(), viewport = bandDetailContent.getBoundingClientRect();
  const style = getComputedStyle(bandDetailContent), visual = window.visualViewport;
  const engine = document.querySelector("[data-portfolio-engine]")?.getBoundingClientRect();
  const top = Math.max(viewport.top + parseFloat(style.paddingTop), visual?.offsetTop || 0);
  const bottom = Math.min(viewport.bottom - parseFloat(style.paddingBottom), engine?.top ?? innerHeight,
    visual ? visual.offsetTop + visual.height : innerHeight);
  const left = viewport.left + parseFloat(style.paddingLeft), right = viewport.right - parseFloat(style.paddingRight);
  if (!rect.width || !rect.height || bottom <= top) return null;
  const scale = Math.min(1.18, (right - left) / rect.width, (bottom - top) / rect.height);
  return { rect, scale, transform: `translate(${(left + right) / 2 - (rect.left + rect.width / 2)}px, ${(top + bottom) / 2 - (rect.top + rect.height / 2)}px) scale(${scale})` };
}
function settleBandIdentityReveal(revealContent = false) {
  const session = bandIdentityReveal;
  if (!session) return;
  session.settled = true;
  clearTimeout(session.deadline);
  clearTimeout(session.revealTimer);
  cancelAnimationFrame(session.frame);
  session.observer.disconnect();
  session.resizeObserver?.disconnect();
  session.hud.removeEventListener("animationend", session.onEnd);
  session.hud.removeEventListener("animationcancel", session.onEnd);
  bandDetailContent.removeEventListener("scroll", session.onScroll);
  session.travel?.cancel();
  session.hud.style.removeProperty("transform");
  session.hud.removeAttribute("data-identity-reveal");
  session.hud.removeAttribute("data-band-identity-transfer");
  bandDetailViewport.removeAttribute("data-band-identity-arrival");
  bandDetailViewport.removeAttribute("data-band-identity-content");
  if (revealContent && !reducedMotion.matches && !bandDetailViewport.hidden) {
    bandDetailViewport.setAttribute("data-band-identity-content", "");
    session.revealTimer = setTimeout(() => bandDetailViewport.removeAttribute("data-band-identity-content"), 240);
  }
}
function clearBandIdentityReveal() {
  settleBandIdentityReveal();
  bandIdentityReveal = null;
}
function prepareBandIdentityReveal(band, options = {}) {
  const hud = bandDetailName?.closest(".band-identity-hud"), id = getBandId(band);
  const handoff = options.prepareRecordOpening ? bandRecordOpening : null;
  const entry = handoff || v3RouteContext.entry;
  if (!hud || !id || (bandIdentityReveal?.id === id && bandIdentityReveal.entry === entry)) return;
  clearBandIdentityReveal();
  if (reducedMotion.matches || document.hidden || typeof hud.animate !== "function" ||
      (!handoff && (!v3RouteContext.bandEntranceEligible || v3RouteContext.navigationCause === "bfcache"))) return;
  const session = { id, entry, hud, started:false, settled:false, frame:0, deadline:0, revealTimer:0, travel:null };
  bandIdentityReveal = session;
  const current = () => bandIdentityReveal === session && !session.settled;
  session.onEnd = event => {
    if (!current() || event.animationName !== "bandIdentityOutline") return;
    if (event.type === "animationcancel") { settleBandIdentityReveal(); return; }
    if (session.travel) return;
    // Keep the completed B3 appearance; the same HUD holds and moves, without reparenting.
    hud.removeEventListener("animationend", session.onEnd);
    hud.removeEventListener("animationcancel", session.onEnd);
    hud.removeAttribute("data-identity-reveal");
    hud.removeAttribute("data-band-identity-transfer");
    bandDetailViewport.dataset.bandIdentityArrival = "travel";
    session.travel = hud.animate([
      { transform:session.transform, offset:0 },
      { transform:session.transform, offset:350 / 1110, easing:"cubic-bezier(.22,.68,.24,1)" },
      { transform:"none", offset:1 },
    ], { duration:1110, fill:"both", easing:"linear" });
    session.travel.finished.then(() => { if (current()) settleBandIdentityReveal(true); })
      .catch(() => { if (current()) settleBandIdentityReveal(); });
  };
  session.onScroll = () => { if (current() && session.started && bandDetailContent.scrollTop !== session.scrollTop) settleBandIdentityReveal(); };
  const sync = () => {
    if (!current()) return;
    const preparingHandoff = session.entry === bandRecordOpening;
    if (document.hidden || (!preparingHandoff && (getRouteFromUrl().name !== "band-detail" ||
        getRouteFromUrl().bandId !== id || v3RouteContext.entry !== session.entry))) {
      settleBandIdentityReveal(); return;
    }
    if (session.started) {
      if (bandDetailViewport.hidden) settleBandIdentityReveal();
      return;
    }
    // Let the Shell finish handing the actual title into this single HUD.
    if (bandDetailViewport.hidden || bandDetailViewport.hasAttribute("data-band-record-stage") || zhentoRhythmEntry?.crossPillar) return;
    // Shell owns the scroll reset. Wait for it and font geometry without a new timed stage.
    if (bandDetailContent.scrollTop > 1 || document.fonts?.status === "loading") {
      session.frame = requestAnimationFrame(sync); return;
    }
    // Clear only the Shell's temporary placement before measuring the retained heading slot.
    hud.style.removeProperty("transform");
    const placement = measureBandIdentityPlacement(hud);
    if (!placement) { session.frame = requestAnimationFrame(sync); return; }
    const { rect, scale } = placement;
    if (scale < 1) { settleBandIdentityReveal(); return; }
    session.transform = placement.transform;
    session.started = true;
    session.scrollTop = bandDetailContent.scrollTop;
    hud.style.transform = session.transform;
    bandDetailViewport.dataset.bandIdentityArrival = "assembly";
    hud.dataset.identityReveal = "running";
    session.resizeObserver = new ResizeObserver(() => {
      if (current() && (Math.abs(hud.offsetWidth - rect.width) > 1 || Math.abs(hud.offsetHeight - rect.height) > 1)) settleBandIdentityReveal();
    });
    session.resizeObserver.observe(hud);
    // Failure-safe only: CSS/WAAPI completion owns normal timing.
    clearTimeout(session.deadline);
    session.deadline = setTimeout(() => { if (current()) settleBandIdentityReveal(); }, 3600);
  };
  session.observer = new MutationObserver(sync);
  session.observer.observe(bandDetailViewport, { attributes:true, attributeFilter:["hidden", "data-band-record-stage"] });
  session.observer.observe(shell, { attributes:true, attributeFilter:["data-zhento-rhythm-entry"] });
  hud.addEventListener("animationend", session.onEnd);
  hud.addEventListener("animationcancel", session.onEnd);
  bandDetailContent.addEventListener("scroll", session.onScroll, { passive:true });
  bandDetailViewport.dataset.bandIdentityArrival = "waiting";
  hud.dataset.identityReveal = "prepared";
  session.deadline = setTimeout(() => { if (current()) settleBandIdentityReveal(); }, 6000);
  session.frame = requestAnimationFrame(sync);
}
window.addEventListener("pagehide", () => settleBandIdentityReveal());
window.addEventListener("resize", () => { if (bandIdentityReveal?.started) settleBandIdentityReveal(); });
window.visualViewport?.addEventListener("resize", () => { if (bandIdentityReveal?.started) settleBandIdentityReveal(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) settleBandIdentityReveal(); });
reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) settleBandIdentityReveal(); });

function showBandDetail(band, options = {}) {
  if (!band || !bandDetail) {
    return;
  }

  if (bandDetailViewSets) {
    bandDetailViewSets.disabled = false;
    bandDetailViewSets.removeAttribute("aria-disabled");
  }

  const general = getBandDetailGeneral(band);
  const stats = getBandDetailStats(band);
  const personnel = getBandDetailPersonnel(band);
  const name = getBandDetailName(band);
  const region = String(stats.region || band.region || "Region Pending").trim() || "Region Pending";
  const logoUrl = getBandDetailLogoUrl(band, general);
  const tags = getBandDetailTags(general);
  const archivedSets = getBandDetailCount(stats.archived_sets, band.archived_sets);
  const totalSets = getBandDetailCount(stats.total_sets, band.total_sets, band.albums);
  const photoCount = getBandDetailCount(stats.totalPhotos, stats.total_photos, band.photo_count, band.photos);
  const rawPastMembers = Array.isArray(personnel.past_members) ? personnel.past_members : [];
  const pastMembers = getUniqueBandDetailMembers(rawPastMembers);
  const pastMemberKeys = new Set(pastMembers.map(getBandDetailMemberKey));
  const members = getUniqueBandDetailMembers(personnel.members, pastMemberKeys);
  const contributorCount = members.length > 0
    ? members.length
    : getBandDetailCount(band.member_count, band.memberCount, stats.member_count, stats.memberCount);
  const status = getBandArchiveStatus(archivedSets, totalSets);
  const lifecycleStatus = getBandDetailLifecycleStatus(general, band);
  const completion = getBandDetailCompletion(archivedSets, totalSets);

  activeMusicBand = {
    ...band,
    name,
    region,
    status: status.label,
    statusKey: status.key,
    albums: totalSets,
    thumb: getBandInitials(name),
    logoUrl,
    archived_sets: archivedSets,
    total_sets: totalSets,
    photo_count: photoCount,
    personnel: {
      ...personnel,
      members,
      past_members: pastMembers,
    },
  };
  if (bandDetailPoster) {
    bandDetailPoster.setAttribute("aria-label", `${name} band logo panel`);
  }
  setBandDetailLogo(logoUrl, name);
  if (bandDetailLogoName) {
    bandDetailLogoName.textContent = name;
  }
  if (bandDetailName) {
    bandDetailName.textContent = name;
  }
  syncBandContentBand(getBandId(band));
  prepareBandIdentityReveal(band, options);
  if (bandDetailRegion) {
    bandDetailRegion.textContent = region;
  }
  if (bandDetailTags) {
    bandDetailTags.textContent = tags.join(" / ");
    bandDetailTags.hidden = tags.length === 0;
  }
  if (bandDetailStatus) {
    bandDetailStatus.className = `band-detail-tag band-detail-tag--${status.key}`;
    bandDetailStatus.textContent = status.label;
  }
  if (bandDetailLocation) {
    bandDetailLocation.textContent = getBandDetailLocation(stats, band);
  }
  if (bandDetailCompletionValue) {
    bandDetailCompletionValue.textContent = `${completion}%`;
  }
  if (bandDetailProgressFill) {
    bandDetailProgressFill.style.width = `${completion}%`;
  }
  if (bandDetailYearsCovered) {
    bandDetailYearsCovered.textContent = getBandDetailYearsCovered(stats, band);
  }
  if (bandDetailMostActiveYear) {
    bandDetailMostActiveYear.textContent = getBandDetailMostActiveYear(stats, band);
  }
  if (bandDetailTotalPhotos) {
    bandDetailTotalPhotos.textContent = formatBandDetailNumber(photoCount);
  }
  if (bandDetailContributors) {
    bandDetailContributors.textContent = formatBandDetailNumber(MUSIC_CONTRIBUTOR_DISPLAY_COUNT);
  }
  if (bandDetailSetsCaptured) {
    bandDetailSetsCaptured.textContent = `${formatBandDetailNumber(archivedSets)}/${formatBandDetailNumber(totalSets)}`;
  }
  if (bandDetailDataStatus) {
    bandDetailDataStatus.textContent = status.label;
  }
  if (bandDetailLatestSeen) {
    bandDetailLatestSeen.textContent = getBandDetailLatestSeen(stats, band);
  }
  if (bandDetailLifecycleStatus) {
    bandDetailLifecycleStatus.textContent = lifecycleStatus;
  }
  if (bandDetailLastUpdated) {
    bandDetailLastUpdated.textContent = getBandDetailLastUpdated(stats, band);
  }
  renderBandIdentityDossier(band);
  renderBandArchiveTelemetry(band);
  renderBandPersonnel(band);
  showBandCapturedSets(band);
  prepareBandDetailPhotograph(band);
  refreshBandDetailArchiveCoverage(activeMusicBand);
  bandDetail.removeAttribute("data-band-detail-placeholder");
  if (options.prepareRecordOpening) return;

  setBandsIndexVisible(false);
  setBandDetailVisible(true);
  setCurrentView("Band Detail");
  if (bandDetailContent && !v3RouteContext.pending) {
    bandDetailContent.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function getSetImageLabel(row) {
  if (!row) {
    return activeMusicBand ? activeMusicBand.thumb : "SET";
  }

  const dateCode = (row.dataset.setDate || "").replace(/,.*/, "");
  return dateCode || row.dataset.setThumb || (activeMusicBand ? activeMusicBand.thumb : "SET");
}

function getSetImageAccent(row) {
  const key = `${row ? row.dataset.setDate : ""}${row ? row.dataset.setTitle : ""}`;
  const checksum = Array.from(key).reduce((total, character) => total + character.charCodeAt(0), 0);
  return setImageAccents[checksum % setImageAccents.length];
}

function updateSetDetailFromRow(row) {
  if (!row) {
    return;
  }

  const setData = row.dataset;
  if (setDetailBand) {
    setDetailBand.textContent = activeMusicBand ? activeMusicBand.name : "Band Detail";
  }
  if (setDetailTitle) {
    setDetailTitle.textContent = setData.setTitle || "";
  }
  if (setDetailCopy) {
    setDetailCopy.textContent = `${setData.setDate || "Date Pending"} / ${setData.setLocation || "Location Pending"}`;
  }
  if (setDetailDate) {
    setDetailDate.textContent = setData.setDate || "";
  }
  if (setDetailLocation) {
    setDetailLocation.textContent = setData.setLocation || "";
  }
  if (setDetailPhotos) {
    setDetailPhotos.textContent = setData.setPhotos || "";
  }
  if (setDetailContributors) {
    setDetailContributors.textContent = String(MUSIC_CONTRIBUTOR_DISPLAY_COUNT);
  }
  if (setDetailComplete) {
    setDetailComplete.textContent = setData.setComplete || "";
  }
}

function setSetDetailVisible(isVisible) {
  isSetDetailOpen = isVisible;
  if (!setDetailPlaceholder) {
    return;
  }

  setDetailPlaceholder.classList.toggle("is-active", isVisible);
  setDetailPlaceholder.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    setDetailPlaceholder.removeAttribute("inert");
  } else {
    setDetailPlaceholder.setAttribute("inert", "");
  }
  if (setsFeaturedOpen) {
    setsFeaturedOpen.setAttribute("aria-expanded", String(isVisible));
  }
}

function getFirstVisibleSetRow() {
  return getSetsRows().find((candidate) => {
    const item = candidate.closest("li");
    return !item || !item.hidden;
  });
}

function getSetVenue(row) {
  if (!row) {
    return "Venue Pending";
  }

  const show = findSetDataByCode(getSetCode(row), activeMusicBand);
  const liveVenue = show ? getMusicShowVenueName(show) : "";
  if (liveVenue) {
    return liveVenue;
  }

  if (isReadableMusicVenueName(row.dataset.setVenue)) {
    return row.dataset.setVenue;
  }
  return "Venue Pending";
}

function getSetShowId(row) {
  if (!row) {
    return "Pending";
  }

  const show = findSetDataByCode(getSetCode(row), activeMusicBand);
  const liveShowId = getMusicShowIdValue(show);
  if (liveShowId) {
    return liveShowId;
  }

  return String(row.dataset.setShowId || "").trim() || "Pending";
}

function getMusicShowAlbumForBand(show, band = activeMusicBand, dateFolder = "") {
  const albums = getMusicShowSmugAlbums(show);
  if (albums.length === 0) {
    return null;
  }

  const bandKeys = new Set([
    getBandId(band),
    band?.band_id,
    band?.id,
    band?.slug,
    band?.name,
    band?.general?.name,
    band?.band,
    band?.title,
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .map(createBandSlug));
  const setCode = normalizeSetCode(dateFolder || getMusicShowRouteCode(show));

  const matchedAlbum = albums.find((album) => {
    const albumBandKeys = [
      getMusicShowAlbumBandId(album),
      getMusicShowAlbumBandName(album),
      album?.lineupBand,
      album?.lineup_band,
      album?.band_folder,
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .map(createBandSlug);
    const bandMatches = bandKeys.size === 0 || albumBandKeys.some((key) => bandKeys.has(key));
    const albumDateFolder = getMusicShowAlbumDateFolder(show, album);
    const dateMatches = !setCode || !albumDateFolder || albumDateFolder === setCode;
    return bandMatches && dateMatches;
  });

  return matchedAlbum || (albums.length === 1 ? albums[0] : null);
}

function getSetSmugAlbum(row) {
  if (!row) {
    return null;
  }

  const show = findSetDataByCode(getSetCode(row), activeMusicBand);
  return show ? getMusicShowAlbumForBand(show, activeMusicBand, getSetCode(row)) : null;
}

function getMusicShowAlbumPhotoCount(album) {
  return getMusicShowDetailCountCandidate(
    album?.photo_count,
    album?.photoCount,
    album?.photos,
    album?.image_count,
    album?.imageCount
  );
}

function formatSetPhotoCount(row) {
  const albumPhotoCount = getMusicShowAlbumPhotoCount(getSetSmugAlbum(row));
  if (albumPhotoCount !== null && albumPhotoCount > 0) {
    return albumPhotoCount.toLocaleString();
  }

  const rowPhotoCount = getMusicShowDetailCountCandidate(row?.dataset?.setPhotos);
  return rowPhotoCount !== null && rowPhotoCount > 0
    ? rowPhotoCount.toLocaleString()
    : "Pending";
}

function readSetAlbumPhotoTotal(...values) {
  for (const value of values) {
    const count = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
    if (Number.isSafeInteger(count) && count >= 0) return count;
  }
  return null;
}

function getSetAlbumPhotoTotal(row) {
  const album = getSetSmugAlbum(row);
  const albumId = getSetAlbumId(row);
  if (!albumId) return null;

  const previewKey = getMusicSmugmugAlbumPhotoCacheKey(albumId, "page");
  return getSetGalleryAllModeCache(albumId)?.total ??
    musicSmugmugAlbumPhotosCache.get(previewKey)?.albumTotal ??
    readSetAlbumPhotoTotal(album.photo_count, album.photoCount, album.photos, album.image_count, album.imageCount);
}

function getAlbumStatusLabelFromValue(value) {
  const status = String(value || "").trim().toLowerCase();
  if (!status) {
    return "Pending";
  }
  if (["resolved", "synced", "sync", "complete", "completed", "success", "ok"].includes(status)) {
    return "Synced";
  }
  if (["error", "failed", "fail", "failure"].includes(status)) {
    return "Error";
  }
  return "Pending";
}

function getSetAlbumStatus(row) {
  const album = getSetSmugAlbum(row);
  return getAlbumStatusLabelFromValue(album?.status || row?.dataset?.setAlbumStatus);
}

function getSetAlbumId(row) {
  const album = getSetSmugAlbum(row);
  return String(album?.album_id || album?.albumId || album?.gallery_id || album?.galleryId || "").trim();
}

function getSetPerformanceValue(row) {
  const setPerformance = String(row?.dataset?.setPerformance || "").trim();
  if (setPerformance && setPerformance.toLowerCase() !== "coming soon") {
    return setPerformance;
  }

  const album = getSetSmugAlbum(row);
  return formatOrdinalNumber(album?.bandViewCount ?? album?.band_view_count, "Pending");
}

function getSetCamera(row) {
  return row && row.dataset.setCamera ? row.dataset.setCamera : "N/A";
}

function getSetNotes(row) {
  return row && row.dataset.setNotes
    ? row.dataset.setNotes
    : "No notes at the moment.";
}

function updateSetGalleryFromRow(row) {
  if (!row) {
    return;
  }

  const freshVisit = beginSetDossierVisit(row);
  if (freshVisit) resetSetFeaturedPhoto();
  const setData = row.dataset;
  const imageAccent = getSetImageAccent(row);
  if (setGalleryBand) {
    setGalleryBand.textContent = activeMusicBand ? activeMusicBand.name : "Band Detail";
  }
  if (setGalleryImage) {
    setGalleryImage.setAttribute("aria-label", `${setData.setTitle || "Set"} poster`);
    setGalleryImage.style.setProperty("--set-image-x", imageAccent.x);
    setGalleryImage.style.setProperty("--set-image-y", imageAccent.y);
    setGalleryImage.style.setProperty("--set-image-accent", imageAccent.color);
  }
  setArchivePosterImage(
    setGalleryPoster,
    setData.setPoster || SET_GALLERY_NO_POSTER_IMAGE_SRC,
    setGalleryThumb,
    "has-poster"
  );
  if (setGalleryThumb) {
    setGalleryThumb.textContent = setData.setPoster ? getSetImageLabel(row) : "No Poster Available";
  }
  if (setGalleryDate) {
    setGalleryDate.textContent = setData.setDate || "";
  }
  if (setGalleryTitle) {
    setGalleryTitle.textContent = setData.setTitle || "Untitled Show";
  }
  if (setGalleryShowId) {
    setGalleryShowId.textContent = getSetShowId(row);
  }
  if (setGalleryCity) {
    setGalleryCity.textContent = setData.setLocation || "";
  }
  if (setGalleryVenue) {
    setGalleryVenue.textContent = getSetVenue(row);
  }
  if (setGalleryPerformance) {
    setGalleryPerformance.textContent = getSetPerformanceValue(row);
  }
  if (setGalleryPhotos) {
    setGalleryPhotos.textContent = formatSetPhotoCount(row);
  }
  if (setGalleryContributors) {
    setGalleryContributors.textContent = getSetAlbumStatus(row);
  }
  if (setGalleryCamera) {
    setGalleryCamera.textContent = getSetCamera(row);
  }
  if (setGalleryNotes) {
    setGalleryNotes.textContent = getSetNotes(row);
  }
  syncSetReadout();
  if (!freshVisit) return;
  activeSetGalleryPhotoMode = "preview";
  const resume = v3ResumeUI();
  const mode = resume.mode === "all" || (resume.mode === "focus" && resume.origin === "all") ? "all" : "preview";
  loadSetGalleryPhotoHighlights(row, { mode });
}

function getPhotoCountLabel(count) {
  return Number(count) === 1 ? "Photo" : "Photos";
}

function updateSetGalleryPhotoSummary(state) {
  if (!galleryPhotoCount) return;

  const shown = state === "ready" ? getCurrentGalleryPhotoTiles().length : 0;
  const total = activeSetGalleryPhotoTotal;
  const shownText = `${shown.toLocaleString()} ${getPhotoCountLabel(shown)}`;
  if (state === "loading") {
    galleryPhotoCount.textContent = "Loading photos...";
  } else if (state === "error" || total === null || total < shown) {
    galleryPhotoCount.textContent = shown > 0 ? `Showing ${shownText} \u2022 Total unavailable` : "Photo total unavailable";
  } else if (total === 0) {
    galleryPhotoCount.textContent = "0 Photos";
  } else if (activeSetGalleryPhotoMode === "all" && shown === total) {
    galleryPhotoCount.textContent = `Showing All ${shownText}`;
  } else {
    galleryPhotoCount.textContent = `Showing ${shown.toLocaleString()} of ${total.toLocaleString()} ${getPhotoCountLabel(total)}`;
  }
}

function setSetGalleryPhotoWarning(message = "") {
  if (!galleryPhotoWarning) {
    return;
  }

  const warningText = String(message || "").trim();
  galleryPhotoWarning.textContent = warningText;
  galleryPhotoWarning.hidden = !warningText;
}

function setSetGalleryLoadingCopy(title = "Loading archive photos...", text = "Preparing preview frames.") {
  const loadingState = Array.from(galleryStates || []).find((statePanel) => statePanel.dataset.galleryState === "loading");
  if (!loadingState) {
    return;
  }

  const titleNode = loadingState.querySelector(".archive-gallery-state-title");
  const textNode = loadingState.querySelector(".archive-gallery-state-text");
  if (titleNode) {
    titleNode.textContent = title;
  }
  if (textNode) {
    textNode.textContent = text;
  }
}

function getSetGalleryAllModeCache(albumId, options = {}) {
  const safeAlbumId = String(albumId || "").trim();
  if (!safeAlbumId) {
    return null;
  }
  if (!musicSetGalleryAllModeCache.has(safeAlbumId) && options.create) {
    musicSetGalleryAllModeCache.set(safeAlbumId, {
      photos: [],
      photoKeys: new Set(),
      loadedStarts: new Set(),
      loadingStarts: new Set(),
      nextStart: 1,
      hasMore: true,
      partialError: false,
      total: null,
    });
  }
  return musicSetGalleryAllModeCache.get(safeAlbumId) || null;
}

function isSetGalleryAllModeActive(albumId) {
  const route = typeof getRouteFromUrl === "function" ? getRouteFromUrl() : null;
  const safeAlbumId = String(albumId || "").trim();
  return activeSetGalleryPhotoMode === "all" &&
    activeSetGalleryAlbumRequestKey === `${safeAlbumId}:all` &&
    route?.name === "set-detail" &&
    activeSetRow &&
    getSetAlbumId(activeSetRow) === safeAlbumId;
}

function getSetGalleryLoadMoreButton() {
  if (setGalleryLoadMoreButton || !galleryViewAll || !galleryViewAll.parentElement) {
    return setGalleryLoadMoreButton;
  }

  setGalleryLoadMoreButton = document.createElement("button");
  setGalleryLoadMoreButton.className = "v3-card v3-card--interactive set-gallery-view-all set-gallery-load-more";
  setGalleryLoadMoreButton.type = "button";
  setGalleryLoadMoreButton.hidden = true;
  setGalleryLoadMoreButton.setAttribute("aria-controls", galleryGrid?.id || "set-gallery-photo-grid");
  setGalleryLoadMoreButton.setAttribute("aria-disabled", "true");
  setGalleryLoadMoreButton.textContent = "Load More Photos";
  setGalleryLoadMoreButton.addEventListener("click", loadMoreSetGalleryAllPhotos);
  galleryStatesShell.insertAdjacentElement("afterend", setGalleryLoadMoreButton);
  return setGalleryLoadMoreButton;
}

function syncSetGalleryLoadMoreButton(stateName = "ready") {
  const button = getSetGalleryLoadMoreButton();
  if (!button) {
    return;
  }

  const albumId = setGallery?.dataset.albumId || "";
  const cache = getSetGalleryAllModeCache(albumId);
  const shouldShow = stateName === "ready" &&
    activeSetGalleryPhotoMode === "all" &&
    Boolean(cache?.hasMore);
  button.hidden = !shouldShow;
  button.disabled = !shouldShow || activeSetGalleryAllModeLoading;
  button.setAttribute("aria-disabled", String(button.disabled));
  button.textContent = activeSetGalleryAllModeLoading ? "Loading Photos..." : "Load More Photos";
}

function syncSetGalleryPhotoToggleButton(stateName = "ready") {
  if (!galleryViewAll) {
    return;
  }

  const isAll = activeSetGalleryPhotoMode === "all";
  const canTogglePhotos = isAll || (stateName === "ready" && getCurrentGalleryPhotoTiles().length > 0);
  galleryViewAll.disabled = !canTogglePhotos;
  galleryViewAll.hidden = !isAll && stateName !== "ready" && activeSetGalleryPhotoTotal <= MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT;
  galleryViewAll.setAttribute("aria-disabled", String(!canTogglePhotos));
  galleryViewAll.setAttribute("aria-expanded", String(isAll));
  galleryViewAll.textContent = isAll ? "Return to Hero" : "View All";
  const title = setGallery?.querySelector(".set-gallery-highlights-title");
  if (title) title.textContent = isAll ? "All Photographs" : "Photo Highlights";
  galleryGrid?.setAttribute("aria-label", isAll ? "Album photographs" : "Photo highlight previews");
  const emptyState = setGallery?.querySelector('[data-gallery-state="empty"]');
  if (emptyState) {
    emptyState.querySelector(".archive-gallery-state-title").textContent = isAll ? "No photographs available." : "No preview photos available.";
    emptyState.querySelector(".archive-gallery-state-text").textContent = isAll ? "No photographs were returned for this album." : "This album has no preview frames yet.";
  }
}

function setGalleryState(stateName = "ready") {
  const activeState = ["loading", "empty", "error"].includes(stateName) ? stateName : "ready";
  const shouldShowGrid = activeState === "ready";
  if (activeState === "empty" || activeState === "error") {
    resetSetFeaturedPhoto();
    if (typeof reportShellDataConduitReadiness === "function") {
      reportShellDataConduitReadiness(v3RouteContext, setGallery?.dataset.albumId || "", activeState);
    }
  }

  if (!shouldShowGrid) {
    setGalleryModeVisible(false);
  }
  if (galleryGrid) {
    galleryGrid.classList.toggle("is-gallery-hidden", !shouldShowGrid);
  }
  if (galleryStatesShell) {
    galleryStatesShell.classList.toggle("is-active", !shouldShowGrid);
  }
  getCurrentGalleryPhotoTiles().forEach((tile) => {
    if (shouldShowGrid) {
      tile.removeAttribute("tabindex");
    } else {
      tile.setAttribute("tabindex", "-1");
    }
  });
  galleryStates.forEach((statePanel) => {
    const isActive = statePanel.dataset.galleryState === activeState;
    statePanel.classList.toggle("is-active", isActive);
    statePanel.setAttribute("aria-hidden", String(!isActive));
    if (isActive) {
      statePanel.removeAttribute("inert");
    } else {
      statePanel.setAttribute("inert", "");
    }
  });
  updateSetGalleryPhotoSummary(activeState);
  syncSetGalleryPhotoToggleButton(activeState);
  syncSetGalleryLoadMoreButton(activeState);
  flushArchiveGalleryRangeAnalytics(activeState);
  if (activeState === "ready") {
    syncSetFeaturedPhoto(activeGalleryPhoto);
    flushArchiveAnalytics();
  }
  if (getRouteFromUrl().name === "set-detail") queueMicrotask(() => { notifyV3ResumeReady(); if (!v3RouteContext.pending) checkpointV3Resume(); });
}

function getGalleryPhotoLabel(photoTile) {
  return photoTile ? photoTile.dataset.galleryPhotoLabel || photoTile.textContent.trim() : "Photo 01";
}

function syncLightboxPrepTitle() {
  if (!galleryLightboxTitle) {
    return;
  }

  galleryLightboxTitle.textContent = `${getGalleryPhotoLabel(activeGalleryPhoto)} selected`;
}

function selectGalleryPhoto(photoTile, options = {}) {
  if (!photoTile) {
    return;
  }

  activeGalleryPhoto = photoTile;
  getCurrentGalleryPhotoTiles().forEach((tile) => {
    const isActive = tile === photoTile;
    tile.classList.toggle("is-active", isActive);
    tile.setAttribute("aria-pressed", String(isActive));
  });
  syncLightboxPrepTitle();
  syncSetFeaturedPhoto(photoTile, options.heroIntent);
}

function setGalleryViewMode(viewMode = "grid") {
  const normalizedMode = viewMode === "list" ? "list" : "grid";
  activeGalleryViewMode = normalizedMode;
  if (galleryGrid) {
    galleryGrid.classList.toggle("is-list-view", normalizedMode === "list");
    galleryGrid.setAttribute("data-gallery-view-mode", normalizedMode);
  }
  galleryViewOptions.forEach((option) => {
    const isActive = option.dataset.galleryViewOption === normalizedMode;
    option.classList.toggle("is-active", isActive);
    option.setAttribute("aria-pressed", String(isActive));
  });
}

function setGalleryModeVisible(isVisible) {
  isGalleryModeOpen = isVisible;
  if (galleryLightboxPrep) {
    galleryLightboxPrep.classList.toggle("is-active", isVisible);
    galleryLightboxPrep.setAttribute("aria-hidden", String(!isVisible));
    if (isVisible) {
      galleryLightboxPrep.removeAttribute("inert");
    } else {
      galleryLightboxPrep.setAttribute("inert", "");
    }
  }
}

function toggleGalleryMode() {
  const nextState = !isGalleryModeOpen;
  const tiles = getCurrentGalleryPhotoTiles();
  if (!activeGalleryPhoto && tiles[0]) {
    selectGalleryPhoto(tiles[0]);
  }
  setGalleryModeVisible(nextState);
  if (nextState && galleryLightboxPrep) {
    galleryLightboxPrep.scrollIntoView({
      block: "nearest",
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function getGalleryPhotoIndex(photoTile) {
  const index = getCurrentGalleryPhotoTiles().indexOf(photoTile);
  return index >= 0 ? index : 0;
}

function getGalleryPhotoImageSrc(photoTile) {
  const image = photoTile ? photoTile.querySelector(".archive-gallery-image") : null;
  return image && image.getAttribute("src")
    ? image.getAttribute("src")
    : galleryImageFallbackSrc;
}

function getGalleryPhotoLightboxSrc(photoTile) {
  const lightboxSrc = String(photoTile?.dataset?.galleryLightboxSrc || "").trim();
  return lightboxSrc || getGalleryPhotoImageSrc(photoTile);
}

function markLightboxTransitionSource(photoTile) {
  getCurrentGalleryPhotoTiles().forEach((tile) => {
    tile.classList.remove("is-transition-source");
  });
  window.clearTimeout(lightboxTransitionSourceTimer);
  if (!photoTile || reducedMotion.matches) {
    return;
  }

  photoTile.classList.add("is-transition-source");
  lightboxTransitionSourceTimer = window.setTimeout(() => {
    photoTile.classList.remove("is-transition-source");
  }, lightboxTransitionDuration);
}

function runLightboxEntryTransition() {
  window.clearTimeout(lightboxEntryTimer);
  if (!lightboxScreen || reducedMotion.matches) {
    return;
  }

  lightboxScreen.classList.remove("is-entering");
  void lightboxScreen.offsetWidth;
  lightboxScreen.classList.add("is-entering");
  lightboxEntryTimer = window.setTimeout(() => {
    lightboxScreen.classList.remove("is-entering");
  }, lightboxTransitionDuration);
}

function runLightboxImageTransition() {
  window.clearTimeout(lightboxImageTransitionTimer);
  if (!lightboxPhoto || reducedMotion.matches) {
    return;
  }

  lightboxPhoto.classList.remove("is-image-changing");
  void lightboxPhoto.offsetWidth;
  lightboxPhoto.classList.add("is-image-changing");
  lightboxImageTransitionTimer = window.setTimeout(() => {
    lightboxPhoto.classList.remove("is-image-changing");
  }, lightboxImageTransitionDuration);
}

function setLightboxImageStatus(status) {
  if (!lightboxPhoto || !lightboxImage) {
    return;
  }

  const nextStatus = ["loading", "loaded", "error"].includes(status) ? status : "loaded";
  lightboxPhoto.dataset.imageStatus = nextStatus;
  lightboxImage.dataset.imageStatus = nextStatus;
  lightboxPhoto.classList.toggle("is-image-loading", nextStatus === "loading");
  lightboxPhoto.classList.toggle("is-image-loaded", nextStatus === "loaded");
  lightboxPhoto.classList.toggle("is-image-error", nextStatus === "error");
  if (nextStatus === "loaded") flushArchiveAnalytics();
}

function setLightboxImageSource(imageSrc) {
  if (!lightboxImage) {
    return;
  }

  const nextSrc = imageSrc || galleryImageFallbackSrc;
  lightboxFallbackAttempted = false;
  setLightboxImageStatus("loading");
  if (lightboxImage.getAttribute("src") !== nextSrc) {
    lightboxImage.setAttribute("src", nextSrc);
    return;
  }

  if (lightboxImage.complete) {
    if (lightboxImage.naturalWidth > 0) {
      setLightboxImageStatus("loaded");
    } else {
      handleLightboxImageError();
    }
  }
}

function handleLightboxImageLoad() {
  lightboxFallbackAttempted = false;
  setLightboxImageStatus("loaded");
}

function handleLightboxImageError() {
  archiveAnalyticsPendingPhoto = null;
  if (!lightboxImage) {
    return;
  }

  if (!lightboxFallbackAttempted && lightboxImage.getAttribute("src") !== galleryImageFallbackSrc) {
    lightboxFallbackAttempted = true;
    setLightboxImageStatus("loading");
    lightboxImage.setAttribute("src", galleryImageFallbackSrc);
    return;
  }

  setLightboxImageStatus("error");
}

function preventArchiveImageDrag(event) {
  event.preventDefault();
}

function protectArchiveImage(image) {
  if (!image) {
    return;
  }

  image.setAttribute("draggable", "false");
  image.addEventListener("dragstart", preventArchiveImageDrag);
}

function getCurrentGalleryPhotoTiles() {
  if (Array.isArray(activeLightboxCustomTiles) && activeLightboxCustomTiles.length > 0) {
    return activeLightboxCustomTiles;
  }

  return galleryGrid
    ? Array.from(galleryGrid.querySelectorAll("[data-gallery-photo]"))
    : Array.from(galleryPhotoTiles || []);
}

function normalizeMusicSmugmugAlbumPhotoLimit(limit) {
  const parsedLimit = Number.parseInt(limit, 10);
  return Number.isFinite(parsedLimit) && parsedLimit > 0
    ? parsedLimit
    : MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT;
}

function normalizeMusicSmugmugAlbumPhotoStart(start) {
  const parsedStart = Number.parseInt(start, 10);
  return Number.isFinite(parsedStart) && parsedStart > 0 ? parsedStart : 1;
}

function normalizeMusicSmugmugHasMore(value) {
  if (typeof value === "boolean") {
    return value;
  }
  return ["1", "true", "yes"].includes(String(value || "").trim().toLowerCase());
}

function getMusicSmugmugAlbumPhotosApiUrl(albumId, limit = MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT, start = 1) {
  const apiUrl = new URL(
    `${MUSIC_SMUGMUG_ALBUM_PHOTOS_API_ROUTE}/${encodeURIComponent(albumId)}/photos`,
    MUSIC_BANDS_INDEX_API_BASE_URL
  );
  apiUrl.searchParams.set("limit", String(normalizeMusicSmugmugAlbumPhotoLimit(limit)));
  apiUrl.searchParams.set("start", String(normalizeMusicSmugmugAlbumPhotoStart(start)));
  return apiUrl;
}

function getMusicAlbumPhotoImageSrc(photo) {
  return String(
    photo?.medium_url ||
    photo?.mediumUrl ||
    photo?.small_url ||
    photo?.smallUrl ||
    photo?.thumbnail_url ||
    photo?.thumbnailUrl ||
    photo?.large_url ||
    photo?.largeUrl ||
    ""
  ).trim();
}

function getMusicAlbumPhotoLightboxSrc(photo) {
  return String(
    photo?.large_url ||
    photo?.largeUrl ||
    photo?.medium_url ||
    photo?.mediumUrl ||
    photo?.small_url ||
    photo?.smallUrl ||
    photo?.thumbnail_url ||
    photo?.thumbnailUrl ||
    ""
  ).trim();
}

function normalizeMusicAlbumPhoto(photo, index = 0) {
  const imageSrc = getMusicAlbumPhotoImageSrc(photo);
  if (!imageSrc) {
    return null;
  }

  const rawImageKey = String(photo?.image_key || photo?.imageKey || "").trim();
  const caption = String(photo?.caption || photo?.Caption || "").trim();
  const label = String(photo?.caption || photo?.title || rawImageKey || `Preview photo ${index + 1}`).trim();
  return {
    dedupeKey: rawImageKey || imageSrc,
    imageKey: rawImageKey || `album-photo-${index + 1}`,
    analyticsImageKey: rawImageKey,
    analyticsAlbumId: photo.album_id,
    imageSrc,
    thumbnail_url: String(photo?.thumbnail_url || photo?.thumbnailUrl || "").trim(),
    small_url: String(photo?.small_url || photo?.smallUrl || "").trim(),
    medium_url: String(photo?.medium_url || photo?.mediumUrl || "").trim(),
    large_url: String(photo?.large_url || photo?.largeUrl || "").trim(),
    date_time_original: String(photo?.date_time_original || photo?.dateTimeOriginal || photo?.DateTimeOriginal || "").trim(),
    caption,
    label: label || `Preview photo ${index + 1}`,
    lightboxSrc: getMusicAlbumPhotoLightboxSrc(photo) || imageSrc,
  };
}

function normalizeMusicAlbumPhotosPayload(payload, limit = MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT, start = 1) {
  const safeLimit = normalizeMusicSmugmugAlbumPhotoLimit(limit);
  const photos = Array.isArray(payload?.photos) ? payload.photos : [];
  const normalizedPhotos = photos
    .slice(0, safeLimit)
    .map(normalizeMusicAlbumPhoto)
    .filter(Boolean);
  const nextStart = Number.parseInt(payload?.next_start ?? payload?.nextStart, 10);
  const hasMore = normalizeMusicSmugmugHasMore(payload?.has_more ?? payload?.hasMore);
  const emptyAlbum = start === 1 && Array.isArray(payload?.photos) && photos.length === 0 && !hasMore && !(nextStart > start);

  return {
    albumTotal: readSetAlbumPhotoTotal(payload?.total, payload?.total_count, payload?.totalCount) ?? (emptyAlbum ? 0 : null),
    count: getMusicShowDetailCountCandidate(payload?.count, photos.length, normalizedPhotos.length) || normalizedPhotos.length,
    hasMore,
    nextStart: Number.isFinite(nextStart) && nextStart > 0 ? nextStart : null,
    photos: normalizedPhotos,
    total: getMusicShowDetailCountCandidate(payload?.total, payload?.total_count, payload?.totalCount, payload?.count),
  };
}

function getMusicSmugmugAlbumPhotoCacheKey(albumId, type, limit = MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT, start = 1) {
  return `${String(albumId || "").trim()}:${type}:${normalizeMusicSmugmugAlbumPhotoLimit(limit)}:${normalizeMusicSmugmugAlbumPhotoStart(start)}`;
}

function requestMusicSmugmugAlbumPhotosPage(albumId, limit = MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT, start = 1) {
  const safeAlbumId = String(albumId || "").trim();
  const safeLimit = normalizeMusicSmugmugAlbumPhotoLimit(limit);
  const safeStart = normalizeMusicSmugmugAlbumPhotoStart(start);
  const cacheKey = getMusicSmugmugAlbumPhotoCacheKey(safeAlbumId, "page", safeLimit, safeStart);
  if (!safeAlbumId || typeof fetch !== "function") {
    return Promise.resolve({ count: 0, hasMore: false, nextStart: null, photos: [], total: 0 });
  }
  if (musicSmugmugAlbumPhotosCache.has(cacheKey)) {
    return Promise.resolve(musicSmugmugAlbumPhotosCache.get(cacheKey));
  }
  if (musicSmugmugAlbumPhotosRequests.has(cacheKey)) {
    return musicSmugmugAlbumPhotosRequests.get(cacheKey);
  }

  const request = withMusicRequestTimeout(
    fetch(getMusicSmugmugAlbumPhotosApiUrl(safeAlbumId, safeLimit, safeStart), { cache: "no-store" }),
    null,
    MUSIC_SMUGMUG_ALBUM_PHOTOS_TIMEOUT_MS,
    "Music album photos"
  )
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Album photos request failed (${response.status})`);
      }
      return response.json();
    })
    .then((payload) => {
      const result = normalizeMusicAlbumPhotosPayload(payload, safeLimit, safeStart);
      musicSmugmugAlbumPhotosCache.set(cacheKey, result);
      return result;
    })
    .finally(() => {
      musicSmugmugAlbumPhotosRequests.delete(cacheKey);
    });

  musicSmugmugAlbumPhotosRequests.set(cacheKey, request);
  return request;
}

function getUniqueMusicAlbumPhotos(photos) {
  const seenKeys = new Set();
  return photos.filter((photo) => {
    const uniqueKey = String(photo?.dedupeKey || photo?.imageKey || photo?.imageSrc || "").trim();
    if (!uniqueKey || seenKeys.has(uniqueKey)) {
      return false;
    }
    seenKeys.add(uniqueKey);
    return true;
  });
}

function requestAllMusicSmugmugAlbumPhotos(albumId) {
  const safeAlbumId = String(albumId || "").trim();
  const cacheKey = getMusicSmugmugAlbumPhotoCacheKey(safeAlbumId, "all", MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT, 1);
  if (!safeAlbumId || typeof fetch !== "function") {
    return Promise.resolve({ isComplete: false, partialError: true, photos: [], total: 0 });
  }
  if (musicSmugmugAlbumPhotosCache.has(cacheKey)) {
    return Promise.resolve(musicSmugmugAlbumPhotosCache.get(cacheKey));
  }
  if (musicSmugmugAlbumPhotosRequests.has(cacheKey)) {
    return musicSmugmugAlbumPhotosRequests.get(cacheKey);
  }

  const request = (async () => {
    const photos = [];
    let start = 1;
    let total = 0;
    let hasMore = true;
    let partialError = false;

    for (let pageIndex = 0; pageIndex < MUSIC_SMUGMUG_ALBUM_PHOTOS_MAX_PAGES && hasMore; pageIndex += 1) {
      let page;
      try {
        page = await requestMusicSmugmugAlbumPhotosPage(safeAlbumId, MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT, start);
      } catch (error) {
        partialError = true;
        break;
      }

      photos.push(...page.photos);
      total = page.total || total || page.count || photos.length;
      hasMore = Boolean(page.hasMore);
      if (!hasMore) {
        break;
      }
      if (!page.nextStart || page.nextStart <= start) {
        partialError = true;
        break;
      }
      start = page.nextStart;
    }

    if (hasMore) {
      partialError = true;
    }

    const uniquePhotos = getUniqueMusicAlbumPhotos(photos);
    const isComplete = !partialError && (!total || uniquePhotos.length >= total || !hasMore);
    const result = {
      count: uniquePhotos.length,
      isComplete,
      partialError,
      photos: uniquePhotos,
      total: total || uniquePhotos.length,
    };
    if (isComplete) {
      musicSmugmugAlbumPhotosCache.set(cacheKey, result);
    }
    return result;
  })().finally(() => {
    musicSmugmugAlbumPhotosRequests.delete(cacheKey);
  });

  musicSmugmugAlbumPhotosRequests.set(cacheKey, request);
  return request;
}

function requestMusicSmugmugAlbumPhotos(albumId, options = {}) {
  return options.mode === "all"
    ? requestAllMusicSmugmugAlbumPhotos(albumId)
    : requestMusicSmugmugAlbumPhotosPage(albumId, MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT, 1);
}

function applyMusicGalleryImageLoading(image, index = 0, options = {}) {
  if (!image) {
    return;
  }

  const isFirstVisible = options.firstVisible === true && index === 0;
  image.loading = isFirstVisible ? "eager" : "lazy";
  image.decoding = "async";
  if (!isFirstVisible) {
    image.setAttribute("fetchpriority", "low");
  }
}

function createSetGalleryPhotoTile(photo, index = 0) {
  const tile = document.createElement("button");
  tile.className = `archive-gallery-tile set-gallery-photo-tile${index === 0 ? " is-active" : ""}`;
  tile.type = "button";
  archiveAnalyticsTileIds.set(tile, { archive: "music", photo_id: photo.analyticsImageKey || photo.image_key || "", gallery_id: photo.analyticsAlbumId || photo.album_id });
  setFeaturedPhotoRecords.set(tile, photo);
  tile.dataset.galleryPhoto = "";
  tile.dataset.galleryPhotoLabel = photo.label;
  tile.dataset.galleryKind = "image";
  tile.dataset.galleryMediaId = photo.imageKey;
  tile.dataset.galleryLightboxId = `music-album-photo-${photo.imageKey || index + 1}`;
  tile.dataset.galleryLightboxSrc = photo.lightboxSrc || photo.imageSrc;
  tile.setAttribute("aria-label", photo.label);
  tile.setAttribute("aria-pressed", String(index === 0));

  const image = document.createElement("img");
  image.className = "archive-gallery-image";
  image.src = photo.imageSrc;
  image.alt = "";
  applyMusicGalleryImageLoading(image, index, { firstVisible: true });
  image.onerror = () => {
    image.onerror = null;
    image.src = galleryImageFallbackSrc;
  };
  protectArchiveImage(image);
  tile.append(image);
  tile.addEventListener("click", (event) => {
    if (isSetFeaturedPhotoActive() && galleryGrid.contains(tile)) {
      selectSetFeaturedTile(tile, event, "thumbnail");
    } else if (getRouteFromUrl().name === "set-detail") {
      openSetFocus(tile, event);
    } else {
      showLightbox(tile, { analytics: beginArchiveAnalytics(event) });
    }
  });
  return tile;
}

// S13F: Set-local state participates in the Shell's existing entry snapshots.
let setDossierVisit = null;
let setDossierRestore = null;
function setDossierPhotoKey(tile = activeGalleryPhoto) {
  return getSetGalleryAllModePhotoKey(setFeaturedPhotoRecords.get(tile));
}
function captureSetDossierState() {
  const visit = setDossierVisit;
  if (!visit || visit.context !== v3RouteContext) return {};
  const focus = setFocusSession, origin = focus?.origin || activeSetGalleryPhotoMode;
  if (origin === "preview") {
    visit.heroKey = setDossierPhotoKey() || visit.heroKey;
    visit.stripLeft = galleryGrid.scrollLeft;
    visit.heroScroll = focus?.scrollTop ?? getActiveShellScroller().scrollTop;
  } else {
    visit.gridKey = setDossierPhotoKey() || visit.gridKey;
    visit.gridScroll = focus?.scrollTop ?? getActiveShellScroller().scrollTop;
  }
  return { album: visit.album, mode: focus ? "focus" : origin, origin,
    heroKey: visit.heroKey, stripLeft: visit.stripLeft, heroScroll: visit.heroScroll,
    gridKey: visit.gridKey, gridScroll: visit.gridScroll,
    allCount: getSetGalleryAllModeCache(visit.album)?.photos.length || 0,
    focusKey: focus ? setDossierPhotoKey() : "", readout: setReadoutState.index,
    paused: setReadoutState.paused, manualUntil: setReadoutState.manualUntil };
}
function beginSetDossierVisit(row) {
  if (setDossierVisit?.context === v3RouteContext && setDossierVisit.album === getSetAlbumId(row)) return false;
  setDossierRestore = null;
  setDossierVisit = { context: v3RouteContext, album: getSetAlbumId(row), heroKey: "", stripLeft: 0,
    heroScroll: 0, gridKey: "", gridScroll: 0 };
  ensureSetDossierHistory();
  return true;
}
function restoreSetDossierState(ui = {}) {
  if (!setDossierVisit || setDossierVisit.context !== v3RouteContext || setGallery.getAttribute("aria-hidden") !== "false") {
    return musicBandsIndex?.dataset.bandsDataState === "error" || musicShowsSetsDataState === "error";
  }
  const visit = setDossierVisit;
  if (ui.album && ui.album !== visit.album) return true;
  if (!setDossierRestore || setDossierRestore.ui !== ui) {
    setDossierRestore = { ui };
    visit.heroKey = v3Text(ui.heroKey); visit.stripLeft = v3Number(ui.stripLeft);
    visit.heroScroll = v3Number(ui.heroScroll); visit.gridKey = v3Text(ui.gridKey);
    visit.gridScroll = v3Number(ui.gridScroll);
    closeSetFocus(false);
    settleSetReadout();
    setReadoutState.entry = v3RouteContext.entry;
    setReadoutState.index = Math.floor(v3Number(ui.readout, 0, 10));
    setReadoutState.paused = reducedMotion.matches || ui.paused === true;
    setReadoutState.manualUntil = Math.min(Date.now() + 5000, v3Number(ui.manualUntil, 0, Number.MAX_SAFE_INTEGER));
    renderSetReadout();
  }
  let origin = ui.mode === "all" || (ui.mode === "focus" && ui.origin === "all") ? "all" : "preview";
  const failedAll = origin === "all" && getSetGalleryAllModeCache(visit.album)?.partialError && !getSetGalleryAllModeCache(visit.album)?.photos.length;
  if (failedAll) {
    origin = "preview";
    if (!setDossierRestore.previewRecovery) {
      setDossierRestore.previewRecovery = true;
      loadSetGalleryPhotoHighlights(activeSetRow);
    }
  }
  if (activeSetGalleryPhotoMode !== origin) loadSetGalleryPhotoHighlights(activeSetRow, { mode: origin });
  if (galleryGrid.classList.contains("is-gallery-hidden")) {
    return Boolean(galleryStatesShell?.querySelector('[data-gallery-state="error"].is-active,[data-gallery-state="empty"].is-active'));
  }
  const cache = getSetGalleryAllModeCache(visit.album);
  if (origin === "all" && cache?.hasMore && cache.photos.length < v3Number(ui.allCount, 0, 10000)) {
    if (!activeSetGalleryAllModeLoading) loadNextSetGalleryAllModePage(activeSetRow);
    return false;
  }
  const tiles = getCurrentGalleryPhotoTiles();
  if (!tiles.length) return true;
  const key = ui.mode === "focus" ? v3Text(ui.focusKey) : origin === "preview" ? visit.heroKey : visit.gridKey;
  const tile = tiles.find(item => setDossierPhotoKey(item) === key) || tiles[0];
  selectGalleryPhoto(tile);
  const scroller = getActiveShellScroller();
  scroller.scrollTo({ top: origin === "preview" ? visit.heroScroll : visit.gridScroll, behavior: "instant" });
  if (origin === "preview") { galleryGrid.scrollLeft = visit.stripLeft; if (ui.revealHero) revealSetFeaturedThumbnail(tile); }
  if (ui.mode === "focus" && !failedAll) openSetFocus(tile, null, { history: false });
  setDossierRestore = null;
  queueMicrotask(scheduleSetReadoutCycle);
  return true;
}

// S13E.2: a local readout of the existing normalized Set metadata bindings.
const setReadout = document.querySelector("[data-set-readout]");
const setReadoutText = setReadout?.querySelector("[data-set-readout-text]");
const setReadoutLabel = setReadout?.querySelector("[data-set-readout-label]");
const setReadoutValue = setReadout?.querySelector("[data-set-readout-value]");
const setReadoutPrevious = setReadout?.querySelector("[data-set-readout-previous]");
const setReadoutNext = setReadout?.querySelector("[data-set-readout-next]");
const setReadoutPlay = setReadout?.querySelector("[data-set-readout-play]");
const setReadoutFields = [
  ["Event Title", setGalleryTitle], ["Show ID", setGalleryShowId],
  ["City / State", setGalleryCity], ["Venue", setGalleryVenue],
  ["Event Date", setGalleryDate], ["Performance Number", setGalleryPerformance],
  ["Photograph Count", setGalleryPhotos], ["Album Status", setGalleryContributors],
  ["Camera", setGalleryCamera], ["Notes", setGalleryNotes], ["Band Name", setGalleryBand]
];
const setReadoutState = { entry: null, index: 0, shown: -1, transition: null, events: null, pixels: [], timer: 0, paused: false, manualUntil: 0, interacting: false };

function createMusicReadoutPixels(mask) {
  mask.replaceChildren();
  const pixels = [];
  for (let index = 0; index < 48; index += 1) {
    const pixel = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    pixel.setAttribute("x", String((index % 12) / 12));
    pixel.setAttribute("y", String(Math.floor(index / 12) / 4));
    pixel.setAttribute("width", String(1 / 12)); pixel.setAttribute("height", String(1 / 4));
    mask.append(pixel); pixels.push(pixel);
  }
  return pixels;
}

function animateMusicReadoutPixels(pixels, entering) {
  return pixels.map((pixel, index) => pixel.animate([
    { transform: entering ? "scale(0)" : "scale(1)" },
    { transform: entering ? "scale(1)" : "scale(0)" }
  ], { duration: 70, delay: ((index * 17) % 6) * 5, easing: "steps(4, end)", fill: "both" }));
}

function renderSetReadout() {
  if (!setReadout) return;
  const state = setReadoutState, [label, source] = setReadoutFields[state.index];
  const value = source?.textContent.trim() || "N/A";
  setReadoutLabel.textContent = label;
  if (setReadoutValue.textContent !== value) setReadoutValue.textContent = value;
  setReadoutValue.title = value;
  setReadoutValue.setAttribute("aria-label", `${label}: ${value}`);
  setReadout.dataset.field = String(state.index);
  setReadoutValue.classList.toggle("is-notes", label === "Notes");
  if (state.shown !== state.index) setReadoutValue.scrollTop = setReadoutValue.scrollLeft = 0;
  state.shown = state.index;
  if (state.index === 9 && !state.paused && setReadoutValue.scrollHeight > setReadoutValue.clientHeight + 1) scheduleSetReadoutCycle();
  setReadoutPrevious.setAttribute("aria-label", `Previous archive field; current field: ${label}`);
  setReadoutNext.setAttribute("aria-label", `Next archive field; current field: ${label}`);
}

function settleSetReadout() {
  const transition = setReadoutState.transition;
  setReadoutState.transition = null;
  if (transition) {
    clearTimeout(transition.deadline);
    transition.animations.forEach(animation => animation.cancel());
  }
  setReadoutText?.removeAttribute("data-pixel-transition");
  setReadoutText?.removeAttribute("aria-busy");
  renderSetReadout();
}

function clearSetReadoutCycle() {
  clearTimeout(setReadoutState.timer);
  setReadoutState.timer = 0;
}
function scheduleSetReadoutCycle() {
  const state = setReadoutState;
  clearSetReadoutCycle();
  const paused = state.paused;
  setReadoutPlay.textContent = paused ? "\u25b6" : "\u2161";
  setReadoutPlay.setAttribute("aria-label", paused ? "Resume automatic archive readout" : "Pause automatic archive readout");
  setReadoutPlay.setAttribute("aria-pressed", String(paused));
  if (paused || !state.events || setReadout.hidden || document.hidden || !document.hasFocus() ||
      getRouteFromUrl().name !== "set-detail" || v3RouteContext.pending || state.interacting ||
      (state.index === 9 && setReadoutValue === document.activeElement)) return;
  const longNotes = state.index === 9 && setReadoutValue.scrollHeight > setReadoutValue.clientHeight + 1;
  const interval = longNotes ? Math.min(15000, Math.max(5000, setReadoutValue.textContent.length * 35)) : 1500;
  const delay = Math.max(interval, state.manualUntil - Date.now());
  state.timer = setTimeout(() => {
    state.timer = 0;
    if (!state.events || setReadout.hidden || document.hidden || !document.hasFocus() || v3RouteContext.pending) return;
    moveSetReadout(1, true);
    scheduleSetReadoutCycle();
  }, delay);
}
function pauseSetReadoutForInteraction() {
  setReadoutState.manualUntil = Date.now() + 5000;
  scheduleSetReadoutCycle();
}

function syncSetReadout() {
  const entry = v3RouteContext.entry;
  if (setReadoutState.entry !== entry) {
    settleSetReadout();
    setReadoutState.entry = entry;
    setReadoutState.index = 0;
    setReadoutState.paused = reducedMotion.matches;
    setReadoutState.manualUntil = 0;
  }
  if (!setReadoutState.transition || setReadoutState.transition.phase === "in") renderSetReadout();
}

async function moveSetReadout(direction, automatic = false) {
  if (!setReadout || setReadout.hidden || getRouteFromUrl().name !== "set-detail") return;
  const state = setReadoutState;
  state.index = (state.index + direction + setReadoutFields.length) % setReadoutFields.length;
  setReadoutText.setAttribute("aria-live", automatic ? "off" : "polite");
  if (!automatic) pauseSetReadoutForInteraction();
  // Rapid presses update the target without restarting the current pixel sequence.
  if (state.transition) {
    if (state.transition.phase === "in") renderSetReadout();
    return;
  }
  if (reducedMotion.matches || document.hidden || !state.pixels[0]?.animate) {
    renderSetReadout(); return;
  }
  const transition = { animations: [], deadline: 0, phase: "out" };
  state.transition = transition;
  setReadoutText.setAttribute("aria-busy", "true");
  transition.deadline = setTimeout(() => { if (state.transition === transition) settleSetReadout(); }, 400);
  const phase = async entering => {
    transition.phase = entering ? "in" : "out";
    setReadoutText.dataset.pixelTransition = transition.phase;
    transition.animations = animateMusicReadoutPixels(state.pixels, entering);
    await Promise.all(transition.animations.map(animation => animation.finished));
  };
  try {
    await phase(false);
    if (state.transition !== transition) return;
    const outgoing = transition.animations;
    renderSetReadout();
    const incoming = phase(true);
    outgoing.forEach(animation => animation.cancel());
    await incoming;
    if (state.transition === transition) settleSetReadout();
  } catch {
    if (state.transition === transition) settleSetReadout();
  }
}

function setSetArchiveReadoutVisible(visible) {
  if (!setReadout) return;
  const show = visible && getRouteFromUrl().name === "set-detail";
  setReadout.hidden = !show;
  if (!show) {
    clearSetReadoutCycle();
    setReadoutState.interacting = false;
    settleSetReadout();
    setReadoutState.events?.abort();
    setReadoutState.events = null;
    return;
  }
  syncSetReadout();
  if (setReadoutState.events) return;
  const events = new AbortController();
  setReadoutState.events = events;
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal: events.signal });
  if (!setReadoutState.pixels.length) {
    const mask = setReadout.querySelector("clipPath");
    // Same clipping-cell technique as Band tabs, confined to the small text display.
    setReadoutState.pixels = createMusicReadoutPixels(mask);
  }
  listen(setReadoutPrevious, "click", () => moveSetReadout(-1));
  listen(setReadoutNext, "click", () => moveSetReadout(1));
  listen(setReadout, "keydown", event => {
    // The value region keeps native keyboard scrolling, particularly for Notes.
    if (!event.target.closest("button") || event.altKey || event.ctrlKey || event.metaKey ||
      !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    moveSetReadout(event.key === "ArrowLeft" ? -1 : 1);
  });
  listen(setReadoutPlay, "click", () => {
    setReadoutState.paused = !setReadoutState.paused;
    setReadoutState.manualUntil = 0;
    scheduleSetReadoutCycle();
  });
  for (const type of ["wheel", "scroll", "keydown", "focusin"]) listen(setReadoutValue, type, pauseSetReadoutForInteraction);
  listen(setReadoutValue, "focusout", pauseSetReadoutForInteraction);
  listen(setReadoutValue, "pointerdown", () => { setReadoutState.interacting = true; pauseSetReadoutForInteraction(); });
  for (const type of ["pointerup", "pointercancel"]) listen(window, type, () => {
    if (setReadoutState.interacting) { setReadoutState.interacting = false; pauseSetReadoutForInteraction(); }
  });
  listen(reducedMotion, "change", () => {
    if (reducedMotion.matches) { setReadoutState.paused = true; settleSetReadout(); }
    scheduleSetReadoutCycle();
  });
  listen(document, "visibilitychange", () => { if (document.hidden) settleSetReadout(); scheduleSetReadoutCycle(); });
  listen(window, "blur", clearSetReadoutCycle);
  listen(window, "focus", scheduleSetReadoutCycle);
  listen(window, "pagehide", () => setSetArchiveReadoutVisible(false));
  scheduleSetReadoutCycle();
}

// One Focus controller; the Set and Person adapters retain their own data/history.
let setFocusSession = null;
let musicPhotoFocusSession = null;
let personPhotoFocusSession = null;

function isSetFocusCurrent(session = setFocusSession) {
  return Boolean(session && session === setFocusSession && session.context === v3RouteContext &&
    getRouteFromUrl().name === "set-detail" && setGallery?.dataset.albumId === session.albumId &&
    activeSetGalleryPhotoMode === session.origin && session.root.isConnected);
}

function isMusicPhotoFocusCurrent(session = musicPhotoFocusSession) {
  return Boolean(session && session === musicPhotoFocusSession && session.context === v3RouteContext &&
    session.entry === v3RouteContext.entry && session.root.isConnected && session.owner.current(session));
}

function closeMusicPhotoFocus(session = musicPhotoFocusSession, restore = true) {
  if (!session || session !== musicPhotoFocusSession) return;
  const canRestore = restore && (isMusicPhotoFocusCurrent(session) || session.owner.restoreAllowed?.(session));
  musicPhotoFocusSession = null;
  if (setFocusSession === session) setFocusSession = null;
  if (personPhotoFocusSession === session) personPhotoFocusSession = null;
  session.events.abort();
  if (session.pending) { session.pending.onload = session.pending.onerror = null; session.pending.removeAttribute("src"); }
  session.root.hidden = true; session.root.removeAttribute("aria-busy");
  session.image.replaceChildren(); session.status.textContent = "";
  session.siblings.forEach(([node, inert]) => { node.inert = inert; });
  session.owner.closed(session, canRestore);
}

function closeSetFocus(restore = true) {
  if (restore && backSetDossierMode()) return;
  if (setFocusSession) closeMusicPhotoFocus(setFocusSession, restore);
}

function selectMusicPhotoFocusPhoto(index, intent = null) {
  const s = musicPhotoFocusSession;
  if (!isMusicPhotoFocusCurrent(s) || !s.entries.length) return;
  const position = ((index % s.entries.length) + s.entries.length) % s.entries.length, entry = s.entries[position];
  if (!s.owner.contains(entry)) { closeMusicPhotoFocus(s, false); return; }
  const key = entry.key; s.index = position; s.owner.select(entry, position);
  s.counter.textContent = String(position + 1).padStart(2, "0") + " / " + String(s.entries.length).padStart(2, "0");
  s.stage.setAttribute("aria-label", "Photograph " + (position + 1) + " of " + s.entries.length + " " + (s.owner.collectionLabel || "loaded photographs"));
  s.owner.render?.(s, entry, position);
  if (s.key === key && (s.pending || s.displayedKey === key)) return;
  s.key = key;
  queueMicrotask(() => { if (isMusicPhotoFocusCurrent(s)) checkpointV3Resume(); });
  const request = ++s.request;
  if (s.pending) { s.pending.onload = s.pending.onerror = null; s.pending.removeAttribute("src"); }
  s.pending = null; s.root.setAttribute("aria-busy", "true"); s.status.textContent = "Loading photograph " + (position + 1) + "...";
  const current = () => isMusicPhotoFocusCurrent(s) && s.request === request && s.entries[s.index]?.key === key && s.owner.selectedKey(s) === key;
  const commit = (image, failed = false) => {
    if (!current()) return;
    s.pending = null; s.image.replaceChildren(image); s.displayedKey = key;
    s.root.setAttribute("aria-busy", "false"); s.status.textContent = failed ? "Photograph unavailable." : "";
    s.images.delete(key); s.images.set(key, { image, failed });
    while (s.images.size > 3) s.images.delete(s.images.keys().next().value);
    if (!failed && intent && currentArchiveAnalyticsIntent(intent) && document.visibilityState === "visible") {
      dispatchArchiveAnalytics("photo_view", { archive: "music", content_type: "photo",
        photo_position: position + 1, navigation_method: intent.method }, intent.ticket, entry.tile);
    }
  };
  const cached = s.images.get(key);
  if (cached) { commit(cached.image, cached.failed); return; }
  if (!s.image.firstChild) {
    const preview = entry.preview?.();
    if (preview?.complete && preview.naturalWidth) {
      const copy = preview.cloneNode(); copy.className = ""; copy.removeAttribute("loading"); copy.alt = entry.alt;
      protectArchiveImage(copy); s.image.replaceChildren(copy);
    }
  }
  const sources = [...new Set([...entry.sources, galleryImageFallbackSrc].filter(Boolean))]; let sourceIndex = 0;
  function load() {
    if (!current()) return;
    if (sourceIndex >= sources.length) {
      s.pending = null; s.image.replaceChildren(); s.root.setAttribute("aria-busy", "false"); s.status.textContent = "Photograph unavailable."; return;
    }
    const src = sources[sourceIndex++], image = new Image(), failed = src === galleryImageFallbackSrc;
    s.pending = image; image.alt = failed ? "Photograph unavailable" : entry.alt;
    applyMusicGalleryImageLoading(image, 0, { firstVisible: true }); protectArchiveImage(image);
    image.onload = async () => {
      if (!current()) return;
      if (!image.naturalWidth || !image.naturalHeight) { image.onerror(); return; }
      if (image.decode) { try { await image.decode(); } catch { /* A loaded image remains usable. */ } }
      image.onload = image.onerror = null; commit(image, failed);
    };
    image.onerror = () => { image.onload = image.onerror = null; load(); };
    image.src = src;
  }
  load();
}

function selectSetFocusPhoto(index, intent = null) {
  if (setFocusSession && setFocusSession === musicPhotoFocusSession) selectMusicPhotoFocusPhoto(index, intent);
}

function openMusicPhotoFocus(owner, index, intent = null) {
  if (musicPhotoFocusSession || !owner.root || !owner.entries.length || !owner.scroller) return null;
  const root = owner.root;
  const s = { ...owner.state, owner, root, scroller: owner.scroller, context: v3RouteContext, entry: v3RouteContext.entry,
    entries: owner.entries, trigger: owner.trigger, scrollTop: owner.scroller.scrollTop, scrollLeft: owner.scroller.scrollLeft,
    events: new AbortController(), pending: null, request: 0, index, key: "", displayedKey: "", images: new Map(), gesture: null,
    image: root.querySelector("[data-set-focus-image]"), stage: root.querySelector("[data-set-focus-stage]"),
    close: root.querySelector("[data-set-focus-close]"), previous: root.querySelector("[data-set-focus-prev]"),
    next: root.querySelector("[data-set-focus-next]"), counter: root.querySelector("[data-set-focus-counter]"),
    status: root.querySelector("[data-set-focus-status]"), siblings: owner.siblings.map(node => [node, node.inert]) };
  musicPhotoFocusSession = s; owner.opened(s);
  s.siblings.forEach(([node]) => { node.inert = true; }); root.hidden = false;
  s.close.textContent = owner.closeLabel; root.querySelector("[data-set-focus-range]").textContent = owner.range;
  s.previous.disabled = s.next.disabled = s.entries.length < 2;
  const listen = (node, name, handler) => node.addEventListener(name, handler, { signal: s.events.signal });
  const move = (direction, event, method) => {
    if (!isMusicPhotoFocusCurrent(s)) { closeMusicPhotoFocus(s, false); return; }
    if (s.entries.length > 1) selectMusicPhotoFocusPhoto(s.index + direction, beginArchiveAnalytics(event, method));
  };
  listen(s.close, "click", owner.requestClose);
  listen(s.previous, "click", event => move(-1, event, "previous"));
  listen(s.next, "click", event => move(1, event, "next"));
  listen(root, "keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input,textarea,select,[contenteditable=true]")) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); owner.requestClose(); }
    else if (["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); event.stopPropagation(); move(event.key === "ArrowLeft" ? -1 : 1, event, "keyboard"); }
  });
  listen(s.stage, "pointerdown", event => {
    if (!event.isPrimary || !["touch", "pen"].includes(event.pointerType)) return;
    s.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { s.stage.setPointerCapture(event.pointerId); } catch { /* Older webviews may omit capture. */ }
  });
  listen(s.stage, "pointerup", event => {
    const g = s.gesture; s.gesture = null; if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x, dy = event.clientY - g.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1, event, "swipe");
  });
  listen(s.stage, "pointercancel", () => { s.gesture = null; });
  listen(window, "pagehide", () => closeMusicPhotoFocus(s, false));
  owner.setup?.(s, listen);
  selectMusicPhotoFocusPhoto(index, intent); s.close.focus({ preventScroll: true });
  return s;
}

function openSetFocus(tile, event, options = {}) {
  if (v3RouteContext.pending && options.history !== false) return;
  if (getRouteFromUrl().name !== "set-detail" || !setGallery?.closest(".set-dossier-viewport") ||
    setGallery.getAttribute("aria-hidden") !== "false" || galleryGrid.classList.contains("is-gallery-hidden") ||
    isLightboxOpen() || musicPhotoFocusSession) return;
  const tiles = Array.from(galleryGrid.querySelectorAll("[data-gallery-photo]")).filter(node => setFeaturedPhotoRecords.has(node));
  const index = tiles.indexOf(tile), root = setGallery.querySelector("[data-set-focus]"), scroller = getActiveShellScroller();
  if (!root || !scroller || index < 0) return;
  if (options.history !== false) pushSetDossierMode("focus", activeSetGalleryPhotoMode);
  const origin = activeSetGalleryPhotoMode;
  const entries = tiles.map(node => {
    const photo = setFeaturedPhotoRecords.get(node), key = getSetGalleryAllModePhotoKey(photo);
    return { tile: node, photo, key, sources: [getGalleryPhotoLightboxSrc(node), photo.imageSrc],
      alt: photo.caption || "Concert photograph of " + (setGalleryBand?.textContent || "this band"),
      preview: () => setFeaturedPhotoLoad?.displayedKey === key ? setGallery.querySelector("[data-set-featured-open] img") || node.querySelector("img") : node.querySelector("img") };
  });
  openMusicPhotoFocus({
    root, scroller, entries, trigger: event?.currentTarget || tile,
    state: { albumId: setGallery.dataset.albumId, origin, tiles }, siblings: Array.from(setGallery.children).filter(node => node !== root),
    current: s => isSetFocusCurrent(s), contains: entry => galleryGrid.contains(entry.tile),
    selectedKey: () => getSetGalleryAllModePhotoKey(setFeaturedPhotoRecords.get(activeGalleryPhoto)),
    select: entry => selectGalleryPhoto(entry.tile),
    closeLabel: origin === "preview" ? "Return to Hero" : "Return to Gallery",
    range: tiles.length + " loaded" + (activeSetGalleryPhotoTotal > 0 ? " / " + activeSetGalleryPhotoTotal + " in album" : ""),
    opened: s => { setFocusSession = s; setGallery.classList.add("is-set-focus"); },
    closed: (s, restore) => {
      setGallery.classList.remove("is-set-focus");
      if (!restore) return;
      if (s.origin === "preview") syncSetFeaturedPhoto(activeGalleryPhoto);
      s.scroller.scrollTo({ top: s.scrollTop, left: s.scrollLeft, behavior: "instant" });
      const target = s.origin === "preview" ? setGallery.querySelector("[data-set-featured-open]") : s.trigger;
      if (target?.isConnected) target.focus({ preventScroll: true });
    },
    requestClose: () => closeSetFocus()
  }, index, beginArchiveAnalytics(event));
  if (options.history !== false) checkpointV3Resume();
}


// S13B: activeGalleryPhoto remains the sole selection shared with the existing viewer.
// These references belong to the existing normalized records, not another album cache.
const setFeaturedPhotoRecords = new WeakMap();
let setFeaturedPhotoLoad = null;

function resetSetFeaturedPhoto() {
  closeSetFocus(false);
  const session = setFeaturedPhotoLoad;
  setFeaturedPhotoLoad = null;
  session?.controller.abort();
  if (session?.pending) {
    session.pending.onload = session.pending.onerror = null;
    session.pending.removeAttribute("src");
  }
  const figure = setGallery?.querySelector("[data-set-featured-photo]");
  if (figure) {
    figure.hidden = true;
    figure.removeAttribute("aria-busy");
    figure.style.removeProperty("--set-hero-ratio");
    figure.querySelector("[data-set-featured-open]").replaceChildren();
    figure.querySelector("[data-set-featured-status]").textContent = "";
  }
}

function isSetFeaturedPhotoActive() {
  const s = setFeaturedPhotoLoad;
  return Boolean(s && s.context === v3RouteContext && getRouteFromUrl().name === "set-detail" &&
    setGallery.dataset.albumId === s.albumId && activeSetGalleryPhotoMode === "preview");
}

function getSetFeaturedTiles() {
  return Array.from(galleryGrid?.querySelectorAll("[data-gallery-photo]") || [])
    .slice(0, MUSIC_SMUGMUG_ALBUM_PHOTOS_PREVIEW_LIMIT);
}

function revealSetFeaturedThumbnail(tile) {
  if (!galleryGrid?.clientWidth || setGallery.getAttribute("aria-hidden") !== "false") return;
  const strip = galleryGrid.getBoundingClientRect(), thumb = tile.getBoundingClientRect();
  const delta = thumb.left < strip.left + 5 ? thumb.left - strip.left - 5
    : thumb.right > strip.right - 5 ? thumb.right - strip.right + 5 : 0;
  if (delta) galleryGrid.scrollTo({ left: galleryGrid.scrollLeft + delta, behavior: "instant" });
}

function selectSetFeaturedTile(tile, event, method) {
  if (!isSetFeaturedPhotoActive() || isLightboxOpen() || !getSetFeaturedTiles().includes(tile)) return;
  setFeaturedPhotoLoad.initial = false;
  selectGalleryPhoto(tile, { heroIntent: beginArchiveAnalytics(event, method) });
  queueMicrotask(checkpointV3Resume);
}

function moveSetFeaturedPhoto(direction, event, method) {
  if (!isSetFeaturedPhotoActive()) return;
  const tiles = getSetFeaturedTiles(), index = tiles.indexOf(activeGalleryPhoto);
  const next = index + direction;
  if (index >= 0 && next >= 0 && next < tiles.length) selectSetFeaturedTile(tiles[next], event, method);
}

function syncSetFeaturedPhoto(tile, intent = null) {
  if (!isSetFeaturedPhotoActive() || setFocusSession) return;
  const s = setFeaturedPhotoLoad, tiles = getSetFeaturedTiles(), index = tiles.indexOf(tile);
  const photo = setFeaturedPhotoRecords.get(tile);
  if (index < 0 || !photo) return;
  s.figure.hidden = false;
  s.prev.disabled = index === 0;
  s.next.disabled = index === tiles.length - 1;
  s.counter.textContent = `${String(index + 1).padStart(2, "0")} / ${String(tiles.length).padStart(2, "0")}`;
  s.open.setAttribute("aria-label", `Open photograph ${index + 1} of ${tiles.length} in Focus Mode`);
  revealSetFeaturedThumbnail(tile);
  const key = getSetGalleryAllModePhotoKey(photo);
  if (s.requestedKey === key && (s.displayedKey === key || s.pending)) return;
  const request = ++s.request;
  s.requestedKey = key;
  if (s.pending) { s.pending.onload = s.pending.onerror = null; s.pending.removeAttribute("src"); }
  s.pending = null;
  s.figure.setAttribute("aria-busy", "true");
  s.open.setAttribute("aria-disabled", "true");
  s.status.textContent = `Loading photograph ${String(index + 1).padStart(2, "0")}...`;
  const current = () => isSetFeaturedPhotoActive() && setFeaturedPhotoLoad === s &&
    s.request === request && getSetGalleryAllModePhotoKey(setFeaturedPhotoRecords.get(activeGalleryPhoto)) === key;
  const commit = (image, failed = false) => {
    if (!current()) return;
    s.pending = null;
    s.initial = false;
    if (!s.figure.style.getPropertyValue("--set-hero-ratio")) {
      s.figure.style.setProperty("--set-hero-ratio", `${image.naturalWidth} / ${image.naturalHeight}`);
    }
    // Fix the initial presentation ratio for this visit so later selections never move the filmstrip.
    s.open.replaceChildren(image);
    s.displayedKey = key;
    s.figure.setAttribute("aria-busy", "false");
    s.open.setAttribute("aria-disabled", "false");
    s.status.textContent = failed ? "Photograph unavailable." : "";
    s.images.delete(key); s.images.set(key, { image, failed });
    // Only three decoded display images are retained; the existing browser/API caches do the rest.
    while (s.images.size > 3) s.images.delete(s.images.keys().next().value);
    if (typeof reportShellDataConduitReadiness === "function") {
      reportShellDataConduitReadiness(s.context, s.albumId, failed ? "unavailable" : "ready", failed ? "" : key);
    }
    if (!failed && intent && currentArchiveAnalyticsIntent(intent) && !isLightboxOpen() &&
      setGallery.getAttribute("aria-hidden") === "false" && document.visibilityState === "visible") {
      dispatchArchiveAnalytics("photo_view", { archive: "music", content_type: "photo",
        photo_position: getSetFeaturedTiles().indexOf(activeGalleryPhoto) + 1,
        navigation_method: intent.method }, intent.ticket, activeGalleryPhoto);
    }
  };
  const cached = s.images.get(key);
  if (cached) { commit(cached.image, cached.failed); return; }
  const sources = [...new Set([photo.lightboxSrc, photo.imageSrc].filter(Boolean))];
  let nextSource = 0;
  function loadSource(fallback = false) {
    if (!current()) return;
    if (!fallback && nextSource >= sources.length) {
      const currentTiles = getSetFeaturedTiles(), currentIndex = currentTiles.indexOf(activeGalleryPhoto);
      if (s.initial && currentIndex + 1 < currentTiles.length) { selectGalleryPhoto(currentTiles[currentIndex + 1]); return; }
      loadSource(true); return;
    }
    const image = new Image();
    s.pending = image;
    image.className = "set-featured-photo-image";
    image.alt = fallback ? "Photograph unavailable" : photo.caption || `Concert photograph of ${setGalleryBand?.textContent || "this band"}`;
    applyMusicGalleryImageLoading(image, 0, { firstVisible: true });
    protectArchiveImage(image);
    image.onload = async () => {
      if (!current()) { if (s.pending === image) s.pending = null; return; }
      if (!image.naturalWidth || !image.naturalHeight) { image.onerror(); return; }
      if (image.decode) { try { await image.decode(); } catch { /* Loaded fallback remains usable. */ } }
      if (!current()) { if (s.pending === image) s.pending = null; return; }
      image.onload = image.onerror = null;
      commit(image, fallback);
    };
    image.onerror = () => {
      if (!current()) { if (s.pending === image) s.pending = null; return; }
      image.onload = image.onerror = null;
      if (!fallback) { loadSource(); return; }
      s.pending = null; s.initial = false;
      s.open.replaceChildren(); s.displayedKey = "";
      s.figure.setAttribute("aria-busy", "false");
      s.status.textContent = "Photograph unavailable.";
      if (typeof reportShellDataConduitReadiness === "function") reportShellDataConduitReadiness(s.context, s.albumId, "unavailable");
    };
    image.src = fallback ? galleryImageFallbackSrc : sources[nextSource++];
  }
  loadSource();
}

function renderSetFeaturedPhoto(photos) {
  const figure = setGallery?.querySelector("[data-set-featured-photo]");
  const albumId = setGallery?.dataset.albumId || "";
  if (!figure || !albumId || !photos.length) return;
  if (activeSetGalleryPhotoMode !== "preview") {
    // The established full-grid viewer owns selection in All mode; never grow the preview strip.
    if (setFeaturedPhotoLoad) {
      setFeaturedPhotoLoad.request++;
      setFeaturedPhotoLoad.requestedKey = "";
    }
    figure.hidden = true; return;
  }
  if (setFeaturedPhotoLoad?.albumId === albumId && setFeaturedPhotoLoad.context === v3RouteContext) return;
  resetSetFeaturedPhoto();
  const s = { albumId, context: v3RouteContext, figure, request: 0, requestedKey: "", displayedKey: "",
    pending: null, initial: true, images: new Map(), controller: new AbortController(), gesture: null, suppressClickUntil: 0,
    open: figure.querySelector("[data-set-featured-open]"), prev: figure.querySelector("[data-set-featured-prev]"),
    next: figure.querySelector("[data-set-featured-next]"), counter: figure.querySelector("[data-set-featured-counter]"),
    status: figure.querySelector("[data-set-featured-status]") };
  setFeaturedPhotoLoad = s;
  figure.hidden = false;
  const listen = (element, name, handler) => element.addEventListener(name, handler, { signal: s.controller.signal });
  listen(s.prev, "click", event => moveSetFeaturedPhoto(-1, event, "previous"));
  listen(s.next, "click", event => moveSetFeaturedPhoto(1, event, "next"));
  listen(s.open, "click", event => {
    if (Date.now() < s.suppressClickUntil || !isSetFeaturedPhotoActive() || isLightboxOpen() ||
      s.figure.getAttribute("aria-busy") === "true" || s.open.getAttribute("aria-disabled") === "true") return;
    openSetFocus(activeGalleryPhoto, event);
  });
  listen(figure, "keydown", event => {
    if (!isSetFeaturedPhotoActive() || isLightboxOpen() || event.altKey || event.ctrlKey || event.metaKey ||
      ![s.open, s.prev, s.next].includes(event.target) || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    moveSetFeaturedPhoto(event.key === "ArrowLeft" ? -1 : 1, event, "keyboard");
  });
  listen(s.open, "pointerdown", event => {
    if (!event.isPrimary || !["touch", "pen"].includes(event.pointerType) || !isSetFeaturedPhotoActive()) return;
    s.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    s.open.setPointerCapture(event.pointerId);
  });
  listen(s.open, "pointermove", event => {
    const g = s.gesture;
    if (g?.id === event.pointerId && Math.hypot(event.clientX - g.x, event.clientY - g.y) > 12) s.suppressClickUntil = Date.now() + 500;
  });
  listen(s.open, "pointerup", event => {
    const g = s.gesture; s.gesture = null;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x, dy = event.clientY - g.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      s.suppressClickUntil = Date.now() + 500;
      moveSetFeaturedPhoto(dx < 0 ? 1 : -1, event, "swipe");
    }
  });
  listen(s.open, "pointercancel", () => { s.gesture = null; s.suppressClickUntil = Date.now() + 500; });
}

function renderSetGalleryPhotoHighlights(photos, options = {}) {
  if (!galleryGrid) {
    return;
  }

  const fragment = document.createDocumentFragment();
  const appendMode = options.append === true;
  if (!appendMode) closeSetFocus(false);
  const heroKey = activeSetGalleryPhotoMode === "preview" ? setFeaturedPhotoLoad?.displayedKey : "";
  const startIndex = appendMode ? getCurrentGalleryPhotoTiles().length : 0;
  photos.forEach((photo, index) => {
    fragment.append(createSetGalleryPhotoTile(photo, startIndex + index));
  });
  if (appendMode) {
    galleryGrid.append(fragment);
    return;
  }

  galleryGrid.replaceChildren(fragment);
  renderSetFeaturedPhoto(photos);
  activeGalleryPhoto = null;
  const tiles = getCurrentGalleryPhotoTiles();
  const firstTile = (heroKey && tiles.find(tile => getSetGalleryAllModePhotoKey(setFeaturedPhotoRecords.get(tile)) === heroKey)) || tiles[0] || null;
  if (firstTile) {
    selectGalleryPhoto(firstTile);
  }
}

function getSetGalleryAllModePhotoKey(photo) {
  return String(photo?.dedupeKey || photo?.imageKey || photo?.imageSrc || photo?.lightboxSrc || "").trim();
}

function appendSetGalleryAllModePhotos(cache, photos) {
  const appendedPhotos = [];
  (Array.isArray(photos) ? photos : []).forEach((photo) => {
    const photoKey = getSetGalleryAllModePhotoKey(photo);
    if (!photoKey || cache.photoKeys.has(photoKey)) {
      return;
    }
    cache.photoKeys.add(photoKey);
    cache.photos.push(photo);
    appendedPhotos.push(photo);
  });
  return appendedPhotos;
}

function updateSetGalleryAllModeControls(albumId, stateName = "ready") {
  const cache = getSetGalleryAllModeCache(albumId);
  if (cache?.partialError) {
    setSetGalleryPhotoWarning("Full archive could not fully load.");
  }
  syncSetGalleryPhotoToggleButton(stateName);
  syncSetGalleryLoadMoreButton(stateName);
}

function requestSetGalleryAllModePage(albumId, start) {
  const safeAlbumId = String(albumId || "").trim();
  const safeStart = normalizeMusicSmugmugAlbumPhotoStart(start);
  const requestKey = `${safeAlbumId}:${safeStart}`;
  if (!safeAlbumId) {
    return Promise.resolve({ count: 0, hasMore: false, nextStart: null, photos: [], total: 0 });
  }
  if (musicSetGalleryAllModePageRequests.has(requestKey)) {
    return musicSetGalleryAllModePageRequests.get(requestKey);
  }
  const request = requestMusicSmugmugAlbumPhotosPage(safeAlbumId, MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT, safeStart)
    .finally(() => {
      musicSetGalleryAllModePageRequests.delete(requestKey);
    });
  musicSetGalleryAllModePageRequests.set(requestKey, request);
  return request;
}

function loadNextSetGalleryAllModePage(row, options = {}) {
  const albumId = getSetAlbumId(row);
  const cache = getSetGalleryAllModeCache(albumId, { create: true });
  if (!albumId || !cache || activeSetGalleryAllModeLoading || (!cache.hasMore && cache.photos.length > 0)) {
    return Promise.resolve(cache);
  }

  const context = v3RouteContext;
  const requestKey = `${albumId}:all`;
  const start = normalizeMusicSmugmugAlbumPhotoStart(cache.nextStart || 1);
  if (cache.loadingStarts.has(start)) {
    return Promise.resolve(cache);
  }

  activeSetGalleryAllModeLoading = true;
  cache.loadingStarts.add(start);
  if (cache.photos.length === 0) {
    setSetGalleryLoadingCopy("Loading full archive...", "Fetching first photo page.");
    setGalleryState("loading");
  } else {
    syncSetGalleryLoadMoreButton("ready");
  }

  return requestSetGalleryAllModePage(albumId, start)
    .then((page) => {
      if (v3RouteContext !== context || !isSetGalleryAllModeActive(albumId) || activeSetGalleryAlbumRequestKey !== requestKey) {
        return cache;
      }

      cache.loadedStarts.add(start);
      const pagePhotos = Array.isArray(page?.photos) ? page.photos : [];
      const appendedPhotos = appendSetGalleryAllModePhotos(cache, pagePhotos);
      if (page.albumTotal != null) {
        cache.total = page.albumTotal;
        activeSetGalleryPhotoTotal = page.albumTotal;
      }

      const nextStart = Number.parseInt(page?.nextStart, 10);
      cache.hasMore = Boolean(page?.hasMore);
      if (cache.hasMore && Number.isFinite(nextStart) && nextStart > start) {
        cache.nextStart = nextStart;
      } else {
        if (cache.hasMore) {
          cache.partialError = true;
        }
        cache.hasMore = false;
        cache.nextStart = null;
      }

      if (cache.photos.length === 0) {
        if (galleryGrid) {
          galleryGrid.replaceChildren();
        }
        setGalleryState("empty");
        return cache;
      }

      if (options.replace || getCurrentGalleryPhotoTiles().length === 0) {
        renderSetGalleryPhotoHighlights(cache.photos);
      } else if (appendedPhotos.length > 0) {
        renderSetGalleryPhotoHighlights(appendedPhotos, { append: true });
      }
      updateSetGalleryAllModeControls(albumId, "ready");
      setGalleryState("ready");
      return cache;
    })
    .catch(() => {
      if (v3RouteContext !== context || !isSetGalleryAllModeActive(albumId) || activeSetGalleryAlbumRequestKey !== requestKey) {
        return cache;
      }
      cache.partialError = true;
      cache.hasMore = false;
      if (cache.photos.length > 0) {
        setSetGalleryPhotoWarning("More archive photos could not load.");
        updateSetGalleryAllModeControls(albumId, "ready");
        setGalleryState("ready");
        return cache;
      }

      activeSetGalleryPhotoMode = "preview";
      if (setGallery) {
        setGallery.dataset.albumPhotoMode = activeSetGalleryPhotoMode;
      }
      setSetGalleryPhotoWarning("Full archive could not load.");
      setGalleryState("ready");
      return cache;
    })
    .finally(() => {
      cache.loadingStarts.delete(start);
      if (v3RouteContext === context && activeSetGalleryAlbumRequestKey === requestKey) {
        activeSetGalleryAllModeLoading = false;
        syncSetGalleryLoadMoreButton(activeSetGalleryPhotoMode === "all" ? "ready" : "loading");
      }
    });
}

function loadSetGalleryAllMode(row) {
  const albumId = getSetAlbumId(row);
  const cache = getSetGalleryAllModeCache(albumId, { create: true });
  activeSetGalleryPhotoMode = "all";
  activeSetGalleryPhotoTotal = getSetAlbumPhotoTotal(row);
  activeSetGalleryAlbumRequestKey = `${albumId}:all`;
  activeSetGalleryAllModeLoading = false;
  if (setGallery) {
    setGallery.dataset.albumId = albumId;
    setGallery.dataset.albumPhotoMode = activeSetGalleryPhotoMode;
  }
  setSetGalleryPhotoWarning("");

  if (!albumId) {
    if (galleryGrid) {
      galleryGrid.replaceChildren();
    }
    setGalleryState("empty");
    return;
  }

  if (cache?.photos.length > 0) {
    renderSetGalleryPhotoHighlights(cache.photos);
    updateSetGalleryAllModeControls(albumId, "ready");
    setGalleryState("ready");
    return;
  }

  loadNextSetGalleryAllModePage(row, { replace: true });
}

function loadSetGalleryPhotoHighlights(row, options = {}) {
  const albumId = getSetAlbumId(row);
  const requestedMode = options.mode === "all" ? "all" : "preview";
  if (requestedMode === "all") {
    loadSetGalleryAllMode(row);
    return;
  }

  const context = v3RouteContext;
  const requestKey = `${albumId}:${requestedMode}`;
  activeSetGalleryPhotoMode = requestedMode;
  activeSetGalleryPhotoTotal = getSetAlbumPhotoTotal(row);
  activeSetGalleryAlbumRequestKey = requestKey;
  activeSetGalleryAllModeLoading = false;
  if (setGallery) {
    setGallery.dataset.albumId = albumId;
    setGallery.dataset.albumPhotoMode = activeSetGalleryPhotoMode;
  }
  setSetGalleryPhotoWarning("");
  if (!albumId) {
    if (galleryGrid) {
      galleryGrid.replaceChildren();
    }
    setGalleryState("empty");
    return;
  }

  setSetGalleryLoadingCopy(
    requestedMode === "all" ? "Loading full archive..." : "Loading archive photos...",
    requestedMode === "all" ? "Fetching album pages." : "Preparing preview frames."
  );
  setGalleryState("loading");
  requestMusicSmugmugAlbumPhotos(albumId, { mode: requestedMode })
    .then((result) => {
      if (v3RouteContext !== context || activeSetGalleryAlbumRequestKey !== requestKey) {
        return;
      }
      const photos = result?.photos || [];
      activeSetGalleryPhotoTotal = result.albumTotal ?? activeSetGalleryPhotoTotal;
      if (photos.length === 0) {
        if (galleryGrid) {
          galleryGrid.replaceChildren();
        }
        setGalleryState("empty");
        return;
      }
      renderSetGalleryPhotoHighlights(photos);
      if (requestedMode === "all" && result?.partialError) {
        setSetGalleryPhotoWarning("Full archive could not fully load.");
      }
      setGalleryState("ready");
    })
    .catch(() => {
      if (v3RouteContext !== context || activeSetGalleryAlbumRequestKey !== requestKey) {
        return;
      }
      if (requestedMode === "all") {
        activeSetGalleryPhotoMode = "preview";
        if (setGallery) {
          setGallery.dataset.albumPhotoMode = activeSetGalleryPhotoMode;
        }
        setSetGalleryPhotoWarning("Full archive could not fully load.");
        setGalleryState("ready");
        return;
      }
      if (galleryGrid) {
        galleryGrid.replaceChildren();
      }
      setGalleryState("error");
    });
}

function loadMoreSetGalleryAllPhotos() {
  const row = activeSetRow || getFirstVisibleSetRow() || getSetsRows()[0] || null;
  if (!row || activeSetGalleryPhotoMode !== "all" || activeSetGalleryAllModeLoading) {
    return;
  }
  loadNextSetGalleryAllModePage(row);
}

function toggleSetGalleryPhotoRange(event = null) {
  if (v3RouteContext.pending) return;
  const row = activeSetRow || getFirstVisibleSetRow() || getSetsRows()[0] || null;
  if (!row || !galleryViewAll || galleryViewAll.disabled || galleryViewAll.getAttribute("aria-disabled") === "true") {
    return;
  }

  if (activeSetGalleryPhotoMode === "all" && backSetDossierMode()) return;
  pushSetDossierMode("all", "preview");
  const nextMode = "all";
  const intent = nextMode === "all" ? beginArchiveAnalytics(event) : null;
  archiveGalleryRangePending = intent ? {intent, context: v3RouteContext, album: getSetAlbumId(row)} : null;
  loadSetGalleryPhotoHighlights(row, { mode: nextMode });
  // A mode change starts at the photography area; only the existing Dossier scrollport moves.
  const scroller = getActiveShellScroller();
  const photography = setGallery;
  if (scroller && photography && scroller.contains(photography)) {
    const inset = Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0;
    const top = scroller.scrollTop + photography.getBoundingClientRect().top - scroller.getBoundingClientRect().top - inset;
    scroller.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  }
}

function normalizeLightboxIndex(index) {
  const photoCount = Math.max(getCurrentGalleryPhotoTiles().length, 1);
  return ((index % photoCount) + photoCount) % photoCount;
}

function getLightboxPhotoData(index) {
  const photoCount = Math.max(getCurrentGalleryPhotoTiles().length, 1);
  const normalizedIndex = normalizeLightboxIndex(index);
  const tile = getCurrentGalleryPhotoTiles()[normalizedIndex] || null;
  const label = getGalleryPhotoLabel(tile) || `Photo ${String(normalizedIndex + 1).padStart(2, "0")}`;
  const accent = setImageAccents[normalizedIndex % setImageAccents.length];

  return {
    accent,
    imageSrc: getGalleryPhotoLightboxSrc(tile),
    label,
    lightboxId: tile ? tile.dataset.galleryLightboxId || "" : "",
    mediaId: tile ? tile.dataset.galleryMediaId || "" : "",
    normalizedIndex,
    photoCount,
    tile,
  };
}

function syncLightboxThumbButtons() {
  lightboxThumbButtons.forEach((button, index) => {
    const data = getLightboxPhotoData(index);
    const isActive = index === activeLightboxIndex;

    button.textContent = data.label;
    button.setAttribute("aria-label", `Open ${data.label}`);
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
    if (data.accent) {
      button.style.setProperty("--thumb-x", data.accent.x);
      button.style.setProperty("--thumb-y", data.accent.y);
      button.style.setProperty("--thumb-accent", data.accent.color);
    }
  });
}

let lightboxInFrameStrip = null;
let lightboxInFrameActions = null;
let lightboxInFrameResizeObserver = null;
let lightboxInFrameLayoutFrame = 0;
let lightboxInFramePhotoActions = null;

function cancelLightboxPhotoDownload() {
  lightboxInFramePhotoActions?.cancel();
}

function createLightboxPhotoActions({ isCurrent, noteId, analyticsPhoto = () => archiveAnalyticsActiveTile }) {
  let lightboxPhotoDownloadSession = null;

  function cancel() {
    const session = lightboxPhotoDownloadSession;
    lightboxPhotoDownloadSession = null;
    if (!session) return;
    session.controller?.abort();
    clearTimeout(session.timeout);
    clearTimeout(session.revokeTimer);
    if (session.objectUrl) URL.revokeObjectURL(session.objectUrl);
    element?.querySelector("a")?.removeAttribute("aria-busy");
  }

  async function downloadLightboxPhoto(event) {
    const session = lightboxPhotoDownloadSession;
    if (!session || event.defaultPrevented) return;
    const current = () => lightboxPhotoDownloadSession === session && location.pathname === session.path &&
      isCurrent();
    if (!current()) { event.preventDefault(); return; }
    if (session.pending) { event.preventDefault(); return; }
    const analyticsIntent = beginArchiveAnalytics(event);
    if (analyticsIntent && event.button <= 0) dispatchArchiveAnalytics("photo_download_click", { archive: "wrestling", content_type: "photo" }, analyticsIntent.ticket, analyticsPhoto());
    if (session.fallback || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    const link = element.querySelector("a");
    const note = element.querySelector("p");
    session.pending = true;
    session.controller = new AbortController();
    link.setAttribute("aria-busy", "true");
    note.textContent = "Preparing photo download…";
    session.timeout = setTimeout(() => session.controller.abort(), 20000);
    try {
      const response = await fetch(session.url, { signal: session.controller.signal });
      if (!response.ok) throw new Error("Photo response unavailable");
      const blob = await response.blob();
      if (!current()) return;
      if (!blob.size) throw new Error("Empty photo response");
      let mime = blob.type.split(";")[0].toLowerCase();
      if (mime === "application/octet-stream" || !mime) {
        const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
        const text = String.fromCharCode(...bytes);
        mime = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" :
          bytes[0] === 137 && text.slice(1, 4) === "PNG" ? "image/png" :
          /^GIF8[79]a/.test(text) ? "image/gif" :
          text.startsWith("RIFF") && text.slice(8, 12) === "WEBP" ? "image/webp" :
          text.slice(4, 12) === "ftypavif" ? "image/avif" : "";
      }
      if (!mime.startsWith("image/")) throw new Error("Response is not a photo");
      if (!current()) return;
      const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
        "image/avif": "avif", "image/gif": "gif", "image/svg+xml": "svg", "image/tiff": "tif", "image/bmp": "bmp" }[mime];
      let filename = session.filename;
      if (extension) filename = filename.replace(/\.[a-z0-9]{1,5}$/i, "") + "." + extension;
      if (session.objectUrl) { clearTimeout(session.revokeTimer); URL.revokeObjectURL(session.objectUrl); }
      session.objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = session.objectUrl;
      anchor.download = filename;
      anchor.hidden = true;
      document.body.append(anchor);
      try { anchor.click(); } finally { anchor.remove(); }
      session.revokeTimer = setTimeout(() => {
        if (session.objectUrl) URL.revokeObjectURL(session.objectUrl);
        session.objectUrl = null;
      }, 30000);
      note.textContent = "Photo download started.";
    } catch {
      if (!current()) return;
      session.fallback = true;
      note.textContent = "Direct download unavailable. Select Download Photo again to open the image and save.";
    } finally {
      clearTimeout(session.timeout);
      session.pending = false;
      if (current()) link.removeAttribute("aria-busy");
    }
  }

  const element = document.createElement("div");
  element.className = "v3-lightbox-photo-actions";
  const download = document.createElement("a");
  download.className = "v3-lightbox-photo-actions__download";
  download.textContent = "DOWNLOAD PHOTO";
  download.setAttribute("aria-describedby", noteId);
  download.addEventListener("click", downloadLightboxPhoto);
  const buy = document.createElement("button");
  buy.type = "button";
  buy.disabled = true;
  buy.className = "v3-lightbox-photo-actions__buy";
  buy.append(document.createTextNode("BUY PRINT"));
  const soon = document.createElement("span");
  soon.textContent = "COMING SOON";
  buy.append(soon);
  buy.setAttribute("aria-label", "Buy print. Coming soon; print purchasing is not available.");
  const note = document.createElement("p");
  note.id = noteId;
  note.className = "v3-lightbox-photo-actions__note";
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  element.append(download, buy, note);

  function sync(tileDataset) {
    const download = element.querySelector("a");
    const note = element.querySelector("p");
    const downloadPath = new URL(tileDataset.wrestlingLightboxRoute || location.href, document.baseURI).pathname;
    const downloadKey = [tileDataset.galleryLightboxId, tileDataset.galleryDownloadUrl, downloadPath].join("|");
    const retainedDownload = lightboxPhotoDownloadSession?.key === downloadKey;
    const retainedNote = retainedDownload ? note.textContent : "";
    if (!retainedDownload) cancel();
    ["href", "download", "target", "rel", "aria-disabled", "tabindex"].forEach((name) => download.removeAttribute(name));
    let downloadUrl = null;
    try {
      const candidate = new URL(tileDataset.galleryDownloadUrl || "", document.baseURI);
      if (tileDataset.galleryDownloadUrl && ["http:", "https:"].includes(candidate.protocol)) downloadUrl = candidate;
    } catch { /* An unavailable source has no actionable link. */ }
    if (downloadUrl) {
      download.href = downloadUrl.href;
      if (!retainedDownload) lightboxPhotoDownloadSession = { key: downloadKey, path: downloadPath,
        url: downloadUrl.href, filename: tileDataset.galleryDownloadFilename || "vmpix-photo", pending: false, fallback: false };
      if (downloadUrl.origin === location.origin) {
        download.download = tileDataset.galleryDownloadFilename || "vmpix-photo";
        note.textContent = "Save the available image file.";
      } else {
        download.target = "_blank";
        download.rel = "noopener noreferrer";
        note.textContent = "Opens the image in a new tab. Use your browser’s Save Image option.";
      }
    } else {
      download.setAttribute("aria-disabled", "true");
      download.tabIndex = -1;
      note.textContent = "Download unavailable for this photo.";
    }
    if (downloadUrl) note.textContent = retainedNote || "Save the available image file.";
    element.hidden = false;
  }
  return { element, sync, cancel };
}

function layoutLightboxInFrame() {
  lightboxInFrameLayoutFrame = 0;
  if (!lightboxScreen?.classList.contains("has-match-in-frame") || !lightboxImage || !lightboxPhoto) return;
  const stage = lightboxPhoto.parentElement;
  const gap = Number.parseFloat(getComputedStyle(stage).rowGap) || 0;
  const availableHeight = Math.max(1, stage.clientHeight - lightboxInFrameStrip.offsetHeight -
    (lightboxInFrameActions?.offsetHeight || 0) - gap * 2);
  const ratio = lightboxImage.naturalWidth && lightboxImage.naturalHeight
    ? lightboxImage.naturalWidth / lightboxImage.naturalHeight : 1;
  const width = Math.min(stage.clientWidth, availableHeight * ratio, lightboxImage.naturalWidth || stage.clientWidth);
  lightboxPhoto.style.setProperty("--in-frame-photo-width", `${width}px`);
  lightboxPhoto.style.setProperty("--in-frame-photo-height", `${width / ratio}px`);
  stage.style.setProperty("--in-frame-photo-center", `${lightboxPhoto.offsetTop + lightboxPhoto.offsetHeight / 2}px`);
}

function scheduleLightboxInFrameLayout() {
  if (!lightboxInFrameLayoutFrame) lightboxInFrameLayoutFrame = requestAnimationFrame(layoutLightboxInFrame);
}

function syncLightboxInFrame(tileDataset = null) {
  const route = typeof getRouteFromUrl === "function" ? getRouteFromUrl() : null;
  const enabled = Boolean(tileDataset?.galleryInFrameTags && tileDataset.wrestlingMatchRef &&
    typeof isWrestlingMatchDetailPhotoRoute === "function" && isWrestlingMatchDetailPhotoRoute(route));
  lightboxScreen?.classList.toggle("has-match-in-frame", enabled);
  if (!enabled) {
    cancelLightboxPhotoDownload();
    if (lightboxInFrameStrip) { lightboxInFrameStrip.hidden = true; lightboxInFrameStrip.querySelector("p").textContent = ""; }
    if (lightboxInFrameActions) {
      lightboxInFrameActions.hidden = true;
      const download = lightboxInFrameActions.querySelector("a");
      ["href", "download", "target", "rel"].forEach((name) => download.removeAttribute(name));
    }
    lightboxInFrameResizeObserver?.disconnect();
    cancelAnimationFrame(lightboxInFrameLayoutFrame);
    lightboxInFrameLayoutFrame = 0;
    lightboxPhoto?.style.removeProperty("--in-frame-photo-width");
    lightboxPhoto?.style.removeProperty("--in-frame-photo-height");
    lightboxPhoto?.parentElement?.style.removeProperty("--in-frame-photo-center");
    return;
  }
  if (!lightboxInFrameStrip) {
    lightboxInFrameStrip = document.createElement("section");
    lightboxInFrameStrip.className = "v3-lightbox-in-frame";
    lightboxInFrameStrip.setAttribute("aria-label", "Photo caption tags");
    const label = document.createElement("span");
    label.className = "v3-lightbox-in-frame__label";
    label.textContent = "IN FRAME";
    const names = document.createElement("p");
    names.className = "v3-lightbox-in-frame__names";
    lightboxInFrameStrip.append(label, names);
    lightboxInFramePhotoActions = createLightboxPhotoActions({
      isCurrent: () => lightboxScreen?.classList.contains("has-match-in-frame"),
      noteId: "v3-photo-download-note",
    });
    lightboxInFrameActions = lightboxInFramePhotoActions.element;
    lightboxPhoto.parentElement.append(lightboxInFrameStrip, lightboxInFrameActions);
    lightboxImage.addEventListener("load", scheduleLightboxInFrameLayout);
    lightboxInFrameResizeObserver = new ResizeObserver(scheduleLightboxInFrameLayout);
  }
  let tags = [];
  try { tags = JSON.parse(tileDataset.galleryInFrameTags); } catch { /* Missing caption remains unknown. */ }
  if (!Array.isArray(tags)) tags = [];
  lightboxInFrameStrip.querySelector("p").textContent = tags.length ? tags.join(" · ") : "No tags recorded";
  lightboxInFrameStrip.hidden = false;
  lightboxInFramePhotoActions.sync(tileDataset);
  lightboxInFrameResizeObserver.observe(lightboxInFrameActions);
  lightboxInFrameResizeObserver.observe(lightboxPhoto.parentElement);
  lightboxInFrameResizeObserver.observe(lightboxInFrameStrip);
  scheduleLightboxInFrameLayout();
}
function setLightboxActivePhoto(index, options = {}) {
  const data = getLightboxPhotoData(index);
  const analyticsOpening = !isLightboxOpen();
  const analyticsIntent = options.analytics || takeArchivePhotoRouteAnalytics();
  armArchivePhotoAnalytics(data.tile, analyticsIntent, { opening: analyticsOpening, index: data.normalizedIndex, source: data.imageSrc, galleryOpen: options.analyticsGalleryOpen });
  const didChangePhoto = activeLightboxIndex !== data.normalizedIndex;
  const tileDataset = data.tile?.dataset || {};
  syncLightboxInFrame(tileDataset);
  activeLightboxIndex = data.normalizedIndex;

  if (options.shouldSyncGallery !== false && data.tile) {
    selectGalleryPhoto(data.tile);
  }
  if (lightboxPhoto) {
    lightboxPhoto.setAttribute("aria-label", data.label);
    lightboxPhoto.dataset.galleryMediaId = data.mediaId;
    lightboxPhoto.dataset.galleryLightboxId = data.lightboxId;
    lightboxPhoto.style.setProperty("--lightbox-photo-ratio", lightboxPhotoRatios[activeLightboxIndex % lightboxPhotoRatios.length]);
    if (data.accent) {
      lightboxPhoto.style.setProperty("--lightbox-photo-x", data.accent.x);
      lightboxPhoto.style.setProperty("--lightbox-photo-y", data.accent.y);
      lightboxPhoto.style.setProperty("--lightbox-photo-accent", data.accent.color);
    }
  }
  if (lightboxImage && data.imageSrc) {
    setLightboxImageSource(data.imageSrc);
  }
  if (lightboxPhotoTitle) {
    lightboxPhotoTitle.textContent = data.label;
  }
  if (lightboxCounter) {
    lightboxCounter.textContent = `${data.normalizedIndex + 1} / ${data.photoCount}`;
  }
  if (lightboxMetaTitle) {
    lightboxMetaTitle.textContent = data.label;
  }
  const venueCaption = lightboxInfoPanel?.querySelector("[data-venue-lightbox-caption]");
  if (venueCaption) {
    const isVenuePhoto = activeLightboxReturnContext?.source === "music-venue-photo-highlights";
    const caption = isVenuePhoto ? tileDataset.venuePhotoCaption || "" : "";
    if (isVenuePhoto && !caption && !venueCaption.parentElement.hidden) {
      const active = document.activeElement;
      const shouldRestoreFocus = active === lightboxInfoToggle || lightboxInfoPanel.contains(active);
      setLightboxInfoVisible(false);
      if (shouldRestoreFocus) lightboxBack?.focus({ preventScroll: true });
    }
    lightboxInfoPanel.toggleAttribute("data-venue-photo-info", isVenuePhoto);
    venueCaption.textContent = caption;
    venueCaption.parentElement.hidden = !caption;
    if (lightboxInfoToggle) lightboxInfoToggle.hidden = !caption;
  }
  if (lightboxMetaBandTags) {
    lightboxMetaBandTags.textContent = tileDataset.galleryBandTags || (activeMusicBand ? activeMusicBand.name : "13 High");
  }
  if (lightboxMetaShow) {
    lightboxMetaShow.textContent = tileDataset.galleryShow || (activeSetRow && activeSetRow.dataset.setTitle
      ? activeSetRow.dataset.setTitle
      : "In Yo Face Tour 2018");
  }
  if (lightboxMetaVenue) {
    lightboxMetaVenue.textContent = tileDataset.galleryVenue || (activeSetRow ? getSetVenue(activeSetRow) : "O'Donoghues Pub");
  }
  if (lightboxMetaLocation) {
    lightboxMetaLocation.textContent = tileDataset.galleryLocation || (activeSetRow && activeSetRow.dataset.setLocation
      ? activeSetRow.dataset.setLocation
      : "Brunswick, Maine");
  }
  if (lightboxMetaDate) {
    lightboxMetaDate.textContent = tileDataset.galleryDate || (activeSetRow && activeSetRow.dataset.setDate
      ? activeSetRow.dataset.setDate
      : "July 14th, 2018");
  }
  if (lightboxMetaPerformance) {
    lightboxMetaPerformance.textContent = tileDataset.galleryPerformance || (activeSetRow && activeSetRow.dataset.setPerformance
      ? activeSetRow.dataset.setPerformance
      : "11th");
  }
  if (lightboxMetaCamera) {
    lightboxMetaCamera.textContent = tileDataset.galleryCamera || (activeSetRow && activeSetRow.dataset.setCamera
      ? activeSetRow.dataset.setCamera
      : "Canon EOS 80D");
  }
  if (!options.skipTransition && (didChangePhoto || options.forceTransition)) {
    runLightboxImageTransition();
  }
  syncLightboxThumbButtons();
  if (isLightboxThumbnailStripOpen) {
    const activeThumb = Array.from(lightboxThumbButtons)[activeLightboxIndex];
    if (activeThumb && lightboxThumbnailStrip) {
      const maxLeft = Math.max(0, lightboxThumbnailStrip.scrollWidth - lightboxThumbnailStrip.clientWidth);
      const targetLeft = activeThumb.offsetLeft - (lightboxThumbnailStrip.clientWidth - activeThumb.offsetWidth) / 2;
      lightboxThumbnailStrip.scrollTo({
        left: Math.max(0, Math.min(targetLeft, maxLeft)),
        behavior: "auto",
      });
    }
  }
  flushArchiveAnalytics();
}

function setLightboxThumbnailStripVisible(isVisible) {
  if (isVisible) {
    setLightboxInfoVisible(false);
  }
  isLightboxThumbnailStripOpen = isVisible;
  if (lightboxThumbnailStrip) {
    lightboxThumbnailStrip.classList.toggle("is-active", isVisible);
    lightboxThumbnailStrip.setAttribute("aria-hidden", String(!isVisible));
    if (isVisible) {
      lightboxThumbnailStrip.removeAttribute("inert");
    } else {
      lightboxThumbnailStrip.setAttribute("inert", "");
    }
  }
  lightboxViewToggles.forEach((button) => {
    const shouldBeActive = isVisible
      ? button.dataset.lightboxViewToggle === "thumbs"
      : button.dataset.lightboxViewToggle === "grid";
    button.classList.toggle("is-active", shouldBeActive);
    button.setAttribute("aria-pressed", String(shouldBeActive));
  });
  if (isVisible) {
    syncLightboxThumbButtons();
  }
}

function setLightboxControlsHidden(isHidden) {
  areLightboxControlsHidden = isHidden;
  if (isHidden) {
    setLightboxInfoVisible(false);
    setLightboxThumbnailStripVisible(false);
  }
  if (lightboxScreen) {
    lightboxScreen.classList.toggle("is-controls-hidden", isHidden);
  }
}

function shouldPreserveLightboxCustomTiles(returnContext) {
  return ["person-detail", "music-venue-photo-highlights", "wrestling-match-gallery"].includes(returnContext?.source);
}

function showLightbox(photoTile = activeGalleryPhoto, options = {}) {
  if (!lightboxScreen) {
    return;
  }

  activeLightboxReturnContext = options.returnContext || { source: "set-gallery" };
  if (!shouldPreserveLightboxCustomTiles(activeLightboxReturnContext)) {
    activeLightboxCustomTiles = null;
  }

  const tiles = getCurrentGalleryPhotoTiles();
  if (tiles.length === 0) {
    return;
  }
  const requestedTile = photoTile && typeof photoTile.matches === "function" && photoTile.matches("[data-gallery-photo]")
    ? photoTile
    : null;
  const targetTile = requestedTile || activeGalleryPhoto || tiles[0] || null;
  if (!targetTile) {
    return;
  }
  selectGalleryPhoto(targetTile);
  if (!options.skipEntryAnimation) markLightboxTransitionSource(targetTile);
  setGalleryModeVisible(false);
  setLightboxActivePhoto(getGalleryPhotoIndex(targetTile), { forceTransition: true, shouldSyncGallery: false, skipTransition: options.skipEntryAnimation, analytics: options.analytics, analyticsGalleryOpen: ["person-detail", "music-venue-photo-highlights"].includes(activeLightboxReturnContext?.source) });
  setLightboxInfoVisible(false);
  setLightboxThumbnailStripVisible(false);
  setSetGalleryVisible(false);
  setLightboxVisible(true);
  flushArchiveAnalytics();
  if (!options.skipEntryAnimation) runLightboxEntryTransition();
  setCurrentView("Lightbox");
  if (musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function returnToSetGalleryFromLightbox() {
  const returnContext = activeLightboxReturnContext;
  if (returnContext?.source === "person-detail") {
    const previousActiveGalleryPhoto = returnContext.previousActiveGalleryPhoto || null;
    const focusTarget = returnContext.focusElement && document.contains(returnContext.focusElement)
      ? returnContext.focusElement
      : null;
    const scrollTop = Number.isFinite(returnContext.scrollTop) ? returnContext.scrollTop : null;

    setLightboxVisible(false);
    activeGalleryPhoto = previousActiveGalleryPhoto;
    setMusicPersonDetailVisible(true);
    setCurrentView("The Note");
    const owner = v3RouteContext;
    window.requestAnimationFrame(() => {
      if (v3RouteContext !== owner || getRouteFromUrl().name !== "person-detail") return;
      if (personDetail && scrollTop !== null) {
        personDetail.scrollTo({ top: scrollTop, behavior: "auto" });
      }
      if (focusTarget) {
        focusTarget.focus({ preventScroll: true });
      }
    });
    return;
  }

  if (returnContext?.source === "wrestling-match-gallery") {
    const focusTarget = returnContext.focusElement && document.contains(returnContext.focusElement)
      ? returnContext.focusElement
      : null;
    const scrollTop = Number.isFinite(returnContext.scrollTop) ? returnContext.scrollTop : null;

    setLightboxVisible(false);
    if (typeof closeWrestlingMatchLightboxBridge === "function") {
      closeWrestlingMatchLightboxBridge();
    }
    setCurrentView("Match Gallery");
    window.requestAnimationFrame(() => {
      if (wrestlingMatchGalleryShell && scrollTop !== null) {
        wrestlingMatchGalleryShell.scrollTo({ top: scrollTop, behavior: "auto" });
      }
      if (focusTarget) {
        focusTarget.focus({ preventScroll: true });
      }
    });
    return;
  }

  if (returnContext?.source === "music-venue-photo-highlights") {
    const previousActiveGalleryPhoto = returnContext.previousActiveGalleryPhoto || null;
    const focusTarget = returnContext.focusElement && document.contains(returnContext.focusElement)
      ? returnContext.focusElement
      : null;
    const scrollTop = Number.isFinite(returnContext.scrollTop) ? returnContext.scrollTop : null;

    setLightboxVisible(false);
    activeGalleryPhoto = previousActiveGalleryPhoto;
    setVenueDetailVisible(true);
    setCurrentView("Venue Dossier");
    window.requestAnimationFrame(() => {
      if (scrollTop !== null) {
        getMusicVenueArchiveViewport().scrollTo({ top: scrollTop, behavior: "instant" });
      }
      if (focusTarget) {
        focusTarget.focus({ preventScroll: true });
      }
    });
    return;
  }

  setLightboxVisible(false);
  setSetGalleryVisible(true);
  setCurrentView(activeSetRow?.dataset.setTitle || "Set Gallery");
  window.requestAnimationFrame(() => {
    const focusTarget = activeGalleryPhoto || galleryViewAll;
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  });
  if (musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function getLightboxGesturePoint(event) {
  return {
    x: Number.isFinite(event.clientX) ? event.clientX : 0,
    y: Number.isFinite(event.clientY) ? event.clientY : 0,
  };
}

function clampLightboxSwipeOffset(deltaX) {
  const maxOffset = 42;
  return Math.max(-maxOffset, Math.min(maxOffset, deltaX * 0.32));
}

function resetLightboxSwipeState() {
  if (lightboxPhoto) {
    lightboxPhoto.classList.remove("is-swipe-tracking");
    lightboxPhoto.style.setProperty("--lightbox-swipe-x", "0px");
  }
  lightboxSwipeGesture = null;
}

function handleLightboxSwipeStart(event) {
  if (
    !isLightboxOpen() ||
    event.defaultPrevented ||
    event.pointerType === "mouse" ||
    event.isPrimary === false ||
    (lightboxScreen && lightboxScreen.classList.contains("is-info-open"))
  ) {
    return;
  }

  const point = getLightboxGesturePoint(event);
  lightboxSwipeGesture = {
    pointerId: event.pointerId,
    startX: point.x,
    startY: point.y,
    latestX: point.x,
    latestY: point.y,
    startedAt: window.performance.now(),
    isTracking: false,
  };
  if (lightboxPhoto && typeof lightboxPhoto.setPointerCapture === "function") {
    try {
      lightboxPhoto.setPointerCapture(event.pointerId);
    } catch (error) {
      // Synthetic or older webview pointer streams may not support capture.
    }
  }
}

function handleLightboxSwipeMove(event) {
  if (!lightboxSwipeGesture || event.pointerId !== lightboxSwipeGesture.pointerId) {
    return;
  }

  const point = getLightboxGesturePoint(event);
  const deltaX = point.x - lightboxSwipeGesture.startX;
  const deltaY = point.y - lightboxSwipeGesture.startY;
  lightboxSwipeGesture.latestX = point.x;
  lightboxSwipeGesture.latestY = point.y;

  if (!lightboxSwipeGesture.isTracking && Math.abs(deltaY) > lightboxGestureVerticalLimit) {
    resetLightboxSwipeState();
    return;
  }

  if (Math.abs(deltaX) < 8 && !lightboxSwipeGesture.isTracking) {
    return;
  }

  lightboxSwipeGesture.isTracking = true;
  lightboxGestureSuppressClick = true;
  if (lightboxPhoto) {
    lightboxPhoto.classList.add("is-swipe-tracking");
    lightboxPhoto.style.setProperty("--lightbox-swipe-x", `${clampLightboxSwipeOffset(deltaX)}px`);
  }
  event.preventDefault();
}

function commitLightboxSwipe(direction) {
  if (!lightboxPhoto) {
    return;
  }

  window.clearTimeout(lightboxSwipeCommitTimer);
  lightboxPhoto.classList.remove("is-swipe-tracking");
  lightboxPhoto.classList.add("is-swipe-committing");
  lightboxPhoto.style.setProperty("--lightbox-swipe-x", direction < 0 ? "-32px" : "32px");
  lightboxSwipeCommitTimer = window.setTimeout(() => {
    lightboxPhoto.classList.remove("is-swipe-committing");
    lightboxPhoto.style.setProperty("--lightbox-swipe-x", "0px");
  }, lightboxImageTransitionDuration);
}

function handleLightboxSwipeEnd(event) {
  if (!lightboxSwipeGesture || event.pointerId !== lightboxSwipeGesture.pointerId) {
    return;
  }

  const point = getLightboxGesturePoint(event);
  const deltaX = point.x - lightboxSwipeGesture.startX;
  const deltaY = point.y - lightboxSwipeGesture.startY;
  const gestureDuration = window.performance.now() - lightboxSwipeGesture.startedAt;
  const isSwipe = Math.abs(deltaX) >= lightboxGestureThreshold &&
    Math.abs(deltaY) <= lightboxGestureVerticalLimit &&
    gestureDuration <= lightboxGestureMaxDuration;

  resetLightboxSwipeState();
  if (isSwipe) {
    const direction = deltaX < 0 ? 1 : -1;
    lightboxGestureSuppressClick = true;
    setLightboxControlsHidden(false);
    commitLightboxSwipe(direction);
    setLightboxActivePhoto(activeLightboxIndex + direction, { analytics: beginArchiveAnalytics(event, "swipe") });
  }
}

function handleLightboxSwipeCancel(event) {
  if (!lightboxSwipeGesture || event.pointerId !== lightboxSwipeGesture.pointerId) {
    return;
  }

  resetLightboxSwipeState();
}

function isLightboxOpen() {
  return Boolean(lightboxScreen && lightboxScreen.getAttribute("aria-hidden") === "false");
}

function handleLightboxKeydown(event) {
  if (!isLightboxOpen() || event.defaultPrevented) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    if (lightboxScreen && lightboxScreen.classList.contains("is-info-open")) {
      setLightboxInfoVisible(false);
      if (lightboxInfoToggle) {
        lightboxInfoToggle.focus({ preventScroll: true });
      }
      return;
    }
    returnToSetGalleryFromLightbox();
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    setLightboxControlsHidden(false);
    setLightboxActivePhoto(activeLightboxIndex - 1, { analytics: beginArchiveAnalytics(event, "keyboard") });
    return;
  }

  if (event.key === "ArrowRight") {
    event.preventDefault();
    setLightboxControlsHidden(false);
    setLightboxActivePhoto(activeLightboxIndex + 1, { analytics: beginArchiveAnalytics(event, "keyboard") });
  }
}

function openSelectedSetDetail(event) {
  const row = activeSetRow || getFirstVisibleSetRow() || getSetsRows()[0];
  if (!row) {
    return;
  }

  navigateToSetDetail(row, event);
}

function closeSelectedSetDetail() {
  if (getRouteFromUrl().name === "set-detail") {
    returnToBandDetailRoute();
    return;
  }

  setSetDetailVisible(false);
  if (setsFeaturedOpen) {
    setsFeaturedOpen.focus({ preventScroll: true });
  }
}

function showSetGallery() {
  const row = activeSetRow || getFirstVisibleSetRow() || getSetsRows()[0];
  if (!row || !setGallery) {
    return;
  }

  showSetGalleryRoute(row);
}

function returnToSetsArchiveFromGallery() {
  const route = getRouteFromUrl();
  if (returnToCapturedBandDetail(route, window.history.state || {})) return;
  if (route.name === "set-detail") {
    const historyState = window.history.state || {};
    const bandId = route.bandId || getBandId(activeMusicBand);
    if (!bandId) {
      returnToBandsIndexRoute();
      return;
    }

    const setsArchiveUrl = historyState.setsArchiveUrl || getBandSetsRouteUrl(bandId);
    if (historyState.setsArchiveUrl && historyState.fromSetsArchive) {
      window.history.back();
      return;
    }

    navigateToRoute(setsArchiveUrl, { navigationDirection: "back",
      historyState: {
        bandUrl: historyState.bandUrl || getBandRouteUrl(bandId),
        returnUrl: normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl),
        fromBandDetail: true,
        fromBandsIndex: Boolean(historyState.fromBandsIndex),
      },
    });
    return;
  }

  setSetGalleryVisible(false);
  setSetsArchiveVisible(true);
  setCurrentView(activeMusicBand ? `Sets ${activeMusicBand.name}` : "Sets Archive");
  if (musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function getSetsArchiveRowsForBand(band) {
  const rows = musicShowsSetsCollection.length > 0 ? musicShowsSetsCollection : getFallbackSetRowsData();
  if (musicShowsSetsDataState !== "live" || !band) {
    return rows;
  }

  const bandNames = [
    band.name,
    band.general?.name,
    band.band,
    band.title,
  ]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
  const bandSlugs = new Set([
    getBandId(band),
    band.band_id,
    band.id,
    band.slug,
    ...bandNames,
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .map(createBandSlug));

  return rows.filter((show) => {
    const showBands = show.bandNames || [];
    const showBandMatches = showBands.some((showBand) => {
      const normalizedBand = String(showBand || "").trim().toLowerCase();
      return bandNames.includes(normalizedBand) || bandSlugs.has(createBandSlug(normalizedBand));
    });
    const showSlugMatches = (show.bandSlugs || []).some((showSlug) => bandSlugs.has(createBandSlug(showSlug)));
    return showBandMatches || showSlugMatches;
  });
}

let bandCapturedSetsSession = null;

function returnToCapturedBandDetail(route, historyState) {
  if (route.name !== 'set-detail' || !historyState.fromBandCapturedSets) return false;
  const bandUrl = historyState.bandUrl || getBandRouteUrl(route.bandId);
  if (historyState.__v3ShellPreviousRoute === bandUrl) window.history.back();
  else navigateToRoute(bandUrl, { navigationDirection: 'back', historyState: {
    returnUrl: normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl),
    fromBandsIndex: Boolean(historyState.fromBandsIndex),
  } });
  return true;
}

function restoreBandCapturedSetsScroll(session) {
  // The Shell snapshot is newer than the last captured-set departure position.
  if (v3RouteContext.snapshot) return;
  const saved = window.history.state?.bandCapturedSets;
  if (!saved || saved.bandId !== session.bandId || !Number.isFinite(saved.scrollTop)) return;
  // Run after the existing route's viewport reset; restore only this retained history entry.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const route = getRouteFromUrl();
    if (bandCapturedSetsSession === session && route.name === 'band-detail' && route.bandId === session.bandId && window.history.state?.bandCapturedSets?.scrollTop === saved.scrollTop) {
      bandDetailContent.scrollTo({ top: saved.scrollTop, behavior: 'instant' });
    }
  }));
}

function renderBandCapturedSetsState(state, band = null) {
  const panel = bandDetail?.querySelector('[data-band-captured-sets]');
  if (!panel) return;
  panel.setAttribute('aria-busy', String(state === 'loading'));
  const message = document.createElement('p');
  message.className = 'band-captured-sets-state';
  message.setAttribute('role', 'status');
  message.textContent = state === 'loading' ? 'Loading captured sets...'
    : state === 'empty' ? 'No captured sets are documented for this band.'
    : state === 'error' ? 'Captured sets could not be loaded.' : 'Captured sets are not available.';
  panel.replaceChildren(message);
  if (state === 'error' && band) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'band-captured-sets-retry';
    retry.textContent = 'Retry';
    retry.addEventListener('click', () => showBandCapturedSets(band));
    panel.append(retry);
  }
}

function loadBandCapturedSetPoster(session) {
  if (!session || bandCapturedSetsSession !== session || bandContentState.active !== 'sets') return;
  const card = session.list.children[session.selected]?.firstElementChild;
  const image = card?.querySelector('img');
  if (!image || image.dataset.posterRequested) return;
  image.dataset.posterRequested = 'true';
  const fallback = card.querySelector('.band-captured-set-fallback');
  const poster = session.rows[session.selected].capturedPoster;
  if (poster) fallback.textContent = 'Loading poster';
  setArchivePosterImage(image, poster, fallback, 'has-poster');
  if (poster) {
    const failed = image.onerror;
    image.onerror = () => { failed(); fallback.textContent = 'Poster unavailable'; };
  }
}

function cancelBandCapturedSetInteraction(session = bandCapturedSetsSession) {
  if (!session) return;
  const gesture = session.gesture;
  session.gesture = null;
  if (gesture && session.list.hasPointerCapture?.(gesture.id)) session.list.releasePointerCapture(gesture.id);
  session.animation?.cancel();
  session.animation = null;
  session.suppressClickUntil = 0;
}

function bindBandCapturedSetInteraction(session, panel) {
  const list = session.list;
  const available = () => bandCapturedSetsSession === session && bandContentState.active === 'sets'
    && !bandContentState.transition && !bandDetail.closest('[inert], [aria-hidden="true"]')
    && getRouteFromUrl().name === 'band-detail' && getRouteFromUrl().bandId === session.bandId;
  list.addEventListener('pointerdown', event => {
    if (!available() || event.pointerType === 'mouse' || !event.isPrimary) return;
    session.suppressClickUntil = 0;
    session.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false, context: v3RouteContext };
  });
  list.addEventListener('pointermove', event => {
    const gesture = session.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    const x = Math.abs(event.clientX - gesture.x), y = Math.abs(event.clientY - gesture.y);
    if (!gesture.horizontal && y > 12 && y >= x) { session.gesture = null; return; }
    if (x > 12 && x > y) {
      gesture.horizontal = true;
      // Capture only a deliberate horizontal drag; normal taps retain their poster target.
      try { list.setPointerCapture(event.pointerId); } catch { /* Capture is optional. */ }
      event.preventDefault();
    }
  }, { passive: false });
  list.addEventListener('pointerup', event => {
    const gesture = session.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    session.gesture = null;
    if (list.hasPointerCapture?.(event.pointerId)) list.releasePointerCapture(event.pointerId);
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (!available() || gesture.context !== v3RouteContext) {
      session.suppressClickUntil = performance.now() + 500;
      event.preventDefault();
      return;
    }
    if (!gesture.horizontal && Math.abs(x) <= Math.abs(y)) return;
    if (Math.abs(x) > 12 || gesture.horizontal) {
      // Also suppress edge/sub-threshold drags; they must not accidentally open a set.
      session.suppressClickUntil = performance.now() + 500;
      event.preventDefault();
    }
    // Hall of Crusades uses a 36px, horizontally dominant swipe. No wrapping at either end.
    if (Math.abs(x) >= 36 && Math.abs(x) > Math.abs(y)) selectBandCapturedSet(session, session.selected + (x < 0 ? 1 : -1), true);
  });
  list.addEventListener('pointercancel', () => { session.gesture = null; });
  list.addEventListener('lostpointercapture', event => { if (event.target === list) session.gesture = null; });
  list.addEventListener('click', event => {
    if (event.detail && performance.now() < session.suppressClickUntil) {
      session.suppressClickUntil = 0;
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
  panel.closest('[role=tabpanel]').addEventListener('keydown', event => {
    if (event.defaultPrevented || !available() || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selectBandCapturedSet(session, session.selected + (event.key === 'ArrowRight' ? 1 : -1), true);
  }, { signal: session.events.signal });
}

function selectBandCapturedSet(session, index, userInitiated = false) {
  if (bandCapturedSetsSession !== session || !Number.isInteger(index) || index < 0 || index >= session.rows.length) return;
  const changed = session.selected !== index;
  const direction = Math.sign(index - session.selected);
  const focusedPoster = session.list.contains(document.activeElement);
  const focusedControl = [session.previous, session.next].find(button => button === document.activeElement);
  session.animation?.cancel();
  session.animation = null;
  session.selected = index;
  Array.from(session.list.children).forEach((item, position) => {
    const selected = position === index;
    item.classList.toggle('is-active', selected);
    item.setAttribute('aria-hidden', String(!selected));
    item.toggleAttribute('inert', !selected);
  });
  session.previous.disabled = index === 0;
  session.next.disabled = index === session.rows.length - 1;
  session.counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(session.rows.length).padStart(2, '0');
  loadBandCapturedSetPoster(session);
  if (changed && userInitiated) {
    window.history.replaceState({ ...window.history.state, bandCapturedSets: {
      bandId: session.bandId, index, setCode: session.rows[index].setCode,
    } }, '', window.location.href);
    const current = session.list.children[index];
    if (focusedPoster) (current.querySelector('button:not(:disabled)') || session.list).focus({ preventScroll: true });
    else if (focusedControl?.disabled) (index === 0 ? session.next : session.previous).focus({ preventScroll: true });
    if (!reducedMotion.matches && !document.hidden && current.animate) {
      session.animation = current.animate([
        { transform: 'translateX(' + (direction * 12) + 'px)', opacity: .65 },
        { transform: 'translateX(0)', opacity: 1 },
      ], { duration: 180, easing: 'ease-out' });
    }
  }
}

function getBandCapturedSetResumeIndex(rows, bandId, existing) {
  const saved = window.history.state?.bandCapturedSets;
  const resume = v3ResumeUI();
  const code = resume.capturedSetCode || (saved?.bandId === bandId ? saved.setCode : '') || (existing?.bandId === bandId && existing.entry === v3RouteContext.entry ? existing.rows[existing.selected]?.setCode : '');
  const found = rows.findIndex(show => show.setCode === code);
  return found >= 0 ? found : Math.max(0, Math.min(rows.length - 1, Math.floor(v3Number(resume.capturedIndex ?? (saved?.bandId === bandId ? saved.index : 0)))));
}

function renderBandCapturedSets(band) {
  const panel = bandDetail?.querySelector('[data-band-captured-sets]');
  if (!panel) return;
  const bandId = getBandId(band);
  const existing = bandCapturedSetsSession;
  if (existing?.bandId === bandId && existing.source === musicShowsSetsCollection && musicShowsSetsDataState === 'live') {
    if (existing.entry !== v3RouteContext.entry) {
      selectBandCapturedSet(existing, getBandCapturedSetResumeIndex(existing.rows, bandId, existing));
      existing.entry = v3RouteContext.entry;
    }
    restoreBandCapturedSetsScroll(existing);
    return;
  }
  cancelBandCapturedSetInteraction();
  existing?.events.abort();
  bandCapturedSetsSession = null;
  // Legacy fallback rows are not evidence of this Band's captured sets.
  if (!['live', 'empty'].includes(musicShowsSetsDataState)) {
    renderBandCapturedSetsState(musicShowsSetsDataState === 'error' ? 'error' : musicShowsSetsDataState === 'loading' ? 'loading' : 'unavailable', band);
    return;
  }
  const rows = musicShowsSetsDataState === 'live' ? getSortedSetsArchiveRows(getSetsArchiveRowsForBand(band)) : [];
  if (!rows.length) { renderBandCapturedSetsState('empty'); return; }
  const list = document.createElement('ul');
  list.className = 'band-captured-sets-list';
  list.tabIndex = -1;
  list.setAttribute('aria-label', 'Captured sets; use Left and Right arrow keys to browse');
  rows.forEach((show, index) => {
    const item = createSetsListRow(show, false, { captured: true });
    item.setAttribute('aria-label', 'Set ' + (index + 1) + ' of ' + rows.length);
    item.querySelector('.band-captured-set-date').textContent = 'SET ' + String(index + 1).padStart(2, '0') + ' \u2014 ' + (parseMusicShowDate(show.rawDate) ? show.formattedDate : 'Date not available');
    list.append(item);
  });
  const controls = document.createElement('div');
  controls.className = 'band-captured-sets-controls';
  const previous = document.createElement('button');
  previous.type = 'button'; previous.textContent = 'Previous'; previous.dataset.capturedDirection = 'previous';
  previous.setAttribute('aria-label', 'Previous captured set');
  const counter = document.createElement('span');
  counter.className = 'band-captured-sets-counter'; counter.setAttribute('role', 'status');
  counter.setAttribute('aria-live', 'polite'); counter.setAttribute('aria-atomic', 'true');
  const next = document.createElement('button');
  next.type = 'button'; next.textContent = 'Next'; next.dataset.capturedDirection = 'next';
  next.setAttribute('aria-label', 'Next captured set');
  controls.append(previous, counter, next);
  const session = { bandId, entry: v3RouteContext.entry, source: musicShowsSetsCollection, rows, selected: 0, list, previous, next, counter, events: new AbortController() };
  bandCapturedSetsSession = session;
  previous.addEventListener('click', () => selectBandCapturedSet(session, session.selected - 1, true));
  next.addEventListener('click', () => selectBandCapturedSet(session, session.selected + 1, true));
  bindBandCapturedSetInteraction(session, panel);
  const index = getBandCapturedSetResumeIndex(rows, bandId, existing);
  panel.setAttribute('aria-busy', 'false');
  panel.replaceChildren(list, controls);
  selectBandCapturedSet(session, index);
  restoreBandCapturedSetsScroll(session);
}

function showBandCapturedSets(band) {
  const request = musicShowsSetsLoaded ? null : requestMusicShowsSetsData();
  renderBandCapturedSets(band);
  request?.then(() => {
    const route = getRouteFromUrl();
    const bandId = getBandId(band);
    if ((route.name === 'band-detail' && route.bandId === bandId) || bandRecordOpening?.bandId === bandId) renderBandCapturedSets(band);
  });
}

function getSetsArchiveDateSort(row) {
  const existingSort = Number(row?.dateSort);
  if (Number.isFinite(existingSort) && existingSort > 0) {
    return existingSort;
  }

  return parseMusicShowDate(row?.rawDate || row?.date || row?.formattedDate)?.getTime() || 0;
}

function getSortedSetsArchiveRows(rows) {
  return [...rows].sort((a, b) => {
    const dateDelta = getSetsArchiveDateSort(b) - getSetsArchiveDateSort(a);
    if (dateDelta !== 0) {
      return dateDelta;
    }

    return String(a?.name || "").localeCompare(String(b?.name || ""));
  });
}

function setArchivePosterImage(image, imageSrc, fallbackElement, loadedClassName) {
  if (!image) {
    return;
  }

  const shell = image.parentElement;
  if (shell && loadedClassName) {
    shell.classList.remove(loadedClassName);
  }
  image.onload = null;
  image.onerror = null;
  image.hidden = true;
  image.removeAttribute("src");
  if (fallbackElement) {
    fallbackElement.hidden = false;
  }

  if (!imageSrc) {
    return;
  }

  image.onload = () => {
    image.hidden = false;
    if (fallbackElement) {
      fallbackElement.hidden = true;
    }
    if (shell && loadedClassName) {
      shell.classList.add(loadedClassName);
    }
  };
  image.onerror = () => {
    image.hidden = true;
    image.removeAttribute("src");
    if (fallbackElement) {
      fallbackElement.hidden = false;
    }
    if (shell && loadedClassName) {
      shell.classList.remove(loadedClassName);
    }
  };
  image.src = imageSrc;
}

function createSetsListRow(show, isActive = false, { captured = false } = {}) {
  const item = document.createElement("li");
  const row = document.createElement("button");
  const setAlbum = getMusicShowAlbumForBand(show, activeMusicBand, show.setCode);
  const setAlbumPhotoCount = getMusicShowAlbumPhotoCount(setAlbum);
  const setAlbumStatus = getAlbumStatusLabelFromValue(setAlbum?.status);
  const setPerformance = getMusicShowBandPerformanceValue(
    show,
    activeMusicBand,
    formatOrdinalNumber(setAlbum?.bandViewCount ?? setAlbum?.band_view_count, "Pending")
  );
  row.className = "sets-list-row";
  row.type = "button";
  row.dataset.setRow = "";
  row.dataset.setCode = show.setCode;
  row.dataset.setShowId = getMusicShowIdValue(show);
  row.dataset.setYear = show.year;
  row.dataset.setDate = show.formattedDate;
  row.dataset.setRawDate = show.rawDate || "";
  row.dataset.setTitle = show.name;
  row.dataset.setLocation = show.location;
  row.dataset.setCity = show.city || "";
  row.dataset.setState = show.state || "";
  row.dataset.setPoster = show.poster || "";
  row.dataset.setVenue = getMusicShowVenueName(show);
  row.dataset.setPerformance = setPerformance;
  row.dataset.setPhotos = setAlbumPhotoCount !== null && setAlbumPhotoCount > 0
    ? String(setAlbumPhotoCount)
    : "Pending";
  row.dataset.setAlbumStatus = setAlbumStatus;
  row.dataset.setContributors = show.contributors || "Coming Soon";
  row.dataset.setComplete = "";
  row.dataset.setCamera = show.camera || "N/A";
  row.dataset.setNotes = show.notes || "No notes at the moment.";
  row.dataset.setThumb = getSetImageLabel({ dataset: { setDate: show.formattedDate, setThumb: activeMusicBand?.thumb || "" } });
  row.setAttribute("aria-label", `Open ${show.name}, ${show.formattedDate}, ${show.location}`);
  if (isActive) {
    row.classList.add("is-active");
    row.setAttribute("aria-pressed", "true");
  } else {
    row.setAttribute("aria-pressed", "false");
  }

  const thumb = document.createElement("span");
  thumb.className = "sets-row-thumb";
  thumb.setAttribute("aria-hidden", "true");
  const poster = document.createElement("img");
  poster.className = "sets-row-poster";
  poster.alt = "";
  poster.loading = "lazy";
  poster.decoding = "async";
  poster.hidden = true;
  const fallback = document.createElement("span");
  fallback.className = "sets-row-fallback";
  fallback.textContent = row.dataset.setThumb;
  thumb.append(poster, fallback);
  if (!captured) setArchivePosterImage(poster, show.poster, fallback, "has-poster");

  const copy = document.createElement("span");
  copy.className = "sets-list-copy";
  const date = document.createElement("span");
  date.className = "sets-list-date";
  date.textContent = show.formattedDate;
  const title = document.createElement("span");
  title.className = "sets-list-title";
  title.textContent = show.name;
  const location = document.createElement("span");
  location.className = "sets-list-location";
  location.textContent = show.location;
  copy.append(date, title, location);
  row.append(thumb, copy);
  if (captured) {
    // Reuse the normalized fields, safe poster fallback, and destination; replace only framing.
    for (const [node, className] of [[row,'band-captured-set-row'],[thumb,'band-captured-set-art'],[poster,'band-captured-set-image'],[fallback,'band-captured-set-fallback'],[copy,'band-captured-set-copy'],[date,'band-captured-set-date'],[title,'band-captured-set-title'],[location,'band-captured-set-location']]) node.className = className;
    row.removeAttribute('data-set-row');
    row.removeAttribute('aria-pressed');
    // Keep the existing route/data bindings, but expose only a resolvable captured-set destination.
    row.disabled = !show.setCode || findSetDataByCode(show.setCode) !== show;
    row.dataset.setPoster = show.capturedPoster || '';
    title.textContent = show.capturedName || 'Show name not available';
    const place = [show.city, show.state].filter(Boolean).join(', ');
    location.textContent = [show.venue, place].filter(Boolean).join(' \u2014 ') || 'Location not available';
    fallback.textContent = 'Poster not archived';
    poster.loading = 'eager'; // Only the selected slide receives a source.
    row.setAttribute('aria-label', (row.disabled ? '' : 'Open captured set: ') + title.textContent + ', ' + (parseMusicShowDate(show.rawDate) ? show.formattedDate : 'Date not available') + (row.disabled ? '. Archive destination unavailable.' : ''));
    row.replaceChildren(date, thumb, title, location);
  }
  row.addEventListener("click", (event) => {
    navigateToSetDetail(row, event);
  });
  item.append(row);
  return item;
}

function renderSetsEmptyState(message = "No live shows indexed for this band yet.") {
  if (!setsList) {
    return;
  }

  const item = document.createElement("li");
  item.className = "sets-list-empty";
  item.append(createMusicV3StateCard("empty", "musicShows", {
    small: true,
    text: message,
  }));
  setsList.replaceChildren(item);
}

function renderSetsListRows(rows, selectedSetCode = "") {
  if (!setsList) {
    return;
  }

  if (musicShowsSetsDataState === "error" && !musicShowsSetsLoaded) {
    const item = document.createElement("li");
    item.className = "sets-list-empty";
    item.append(createMusicV3StateCard("error", "musicShows", {
      small: true,
      text: "Sets for this band could not load from the archive source.",
    }));
    setsList.replaceChildren(item);
    return;
  }

  if (rows.length === 0) {
    renderSetsEmptyState();
    return;
  }

  const activeCode = selectedSetCode || rows[0].setCode;
  const fragment = document.createDocumentFragment();
  rows.forEach((show) => {
    fragment.append(createSetsListRow(show, show.setCode === activeCode));
  });
  setsList.replaceChildren(fragment);
}

function getSetsArchiveYearValue(row) {
  const parsedDate = parseMusicShowDate(row?.rawDate || row?.date || row?.formattedDate);
  if (parsedDate) {
    return parsedDate.getFullYear();
  }

  const yearValue = Number.parseInt(row?.year, 10);
  return Number.isFinite(yearValue) ? yearValue : null;
}

function updateSetsArchiveSummary(rows = []) {
  if (!setsArchiveSummary) {
    return;
  }

  const setCount = rows.length;
  if (setCount === 0) {
    setsArchiveSummary.textContent = "0 SETS";
    return;
  }
  const years = rows
    .map(getSetsArchiveYearValue)
    .filter((year) => Number.isFinite(year));
  const minYear = years.length > 0 ? Math.min(...years) : null;
  const maxYear = years.length > 0 ? Math.max(...years) : null;
  const yearRange = minYear && maxYear
    ? (minYear === maxYear ? String(minYear) : `${minYear}\u2013${maxYear}`)
    : "YEAR PENDING";

  setsArchiveSummary.textContent = `${setCount} SET${setCount === 1 ? "" : "S"} \u2022 ${yearRange}`;
}

function renderSetsArchiveRows(rows, options = {}) {
  const archiveRows = getSortedSetsArchiveRows(rows);
  const selectedSetCode = normalizeSetCode(options.selectedSetCode || "");
  const selectedRowData = archiveRows.find((row) => normalizeSetCode(row.setCode) === selectedSetCode) || archiveRows[0] || null;

  updateSetsArchiveSummary(archiveRows);
  renderSetsListRows(archiveRows, selectedRowData?.setCode || selectedSetCode);
  updateSetsFeaturedFromRow(
    findSetRowByCode(selectedRowData?.setCode || selectedSetCode) || getSetsRows()[0] || null
  );
}

function updateSetsFeaturedFromRow(row) {
  if (!row) {
    activeSetRow = null;
    setArchivePosterImage(setsFeaturedPoster, "", setsFeaturedThumb, "has-poster");
    if (setsFeaturedImage) {
      setsFeaturedImage.setAttribute("aria-label", "Featured set placeholder image");
    }
    if (setsFeaturedThumb) {
      setsFeaturedThumb.textContent = activeMusicBand ? getBandInitials(activeMusicBand.name) : "SET";
    }
    if (setsFeaturedDate) {
      setsFeaturedDate.textContent = "Date Pending";
    }
    if (setsFeaturedTitle) {
      setsFeaturedTitle.textContent = "No live shows indexed";
    }
    if (setsFeaturedLocation) {
      setsFeaturedLocation.textContent = "Location Pending";
    }
    return;
  }

  activeSetRow = row;
  getSetsRows().forEach((candidate) => {
    const isActive = candidate === row;
    candidate.classList.toggle("is-active", isActive);
    candidate.setAttribute("aria-pressed", String(isActive));
  });

  const setData = row.dataset;
  const imageAccent = getSetImageAccent(row);
  if (setsFeaturedImage) {
    setsFeaturedImage.setAttribute("aria-label", `${setData.setTitle} featured show poster`);
    setsFeaturedImage.style.setProperty("--set-image-x", imageAccent.x);
    setsFeaturedImage.style.setProperty("--set-image-y", imageAccent.y);
    setsFeaturedImage.style.setProperty("--set-image-accent", imageAccent.color);
  }
  setArchivePosterImage(setsFeaturedPoster, setData.setPoster || "", setsFeaturedThumb, "has-poster");
  if (setsFeaturedThumb) {
    setsFeaturedThumb.textContent = getSetImageLabel(row);
  }
  if (setsFeaturedDate) {
    setsFeaturedDate.textContent = setData.setDate || "";
  }
  if (setsFeaturedTitle) {
    setsFeaturedTitle.textContent = setData.setTitle || "";
  }
  if (setsFeaturedLocation) {
    setsFeaturedLocation.textContent = setData.setLocation || "";
  }
  if (isSetDetailOpen) {
    updateSetDetailFromRow(row);
  }
}

function loadBandSetsArchive(band, selectedSetCode) {
  const context = v3RouteContext;
  const request = musicShowsSetsLoaded ? null : requestMusicShowsSetsData();
  const render = () => {
    if (musicShowsSetsLoaded) {
      const rows = musicShowsSetsDataState === "live" ? getSetsArchiveRowsForBand(band) : [];
      renderSetsArchiveRows(rows, { selectedSetCode });
      return;
    }

    const loading = musicShowsSetsDataState === "loading";
    if (setsArchiveSummary) {
      setsArchiveSummary.textContent = loading ? "LOADING" : "SET TOTAL UNAVAILABLE";
    }
    if (setsList) {
      renderMusicV3State(setsList, loading ? "loading" : "error", "musicShows", {
        itemTag: "li",
        itemClass: "sets-list-empty",
        small: true,
        text: loading ? "Loading sets for this band." : "Sets for this band could not load from the archive source.",
        onRetry: !loading && typeof fetch === "function" ? () => loadBandSetsArchive(band, selectedSetCode) : undefined,
        retryLabel: "Retry Shows",
      });
    }
    updateSetsFeaturedFromRow(null);
  };

  render();
  request?.then(() => {
    if (v3RouteContext === context && setsArchive.getAttribute("aria-hidden") === "false" &&
        getBandId(activeMusicBand) === getBandId(band)) {
      render();
    }
  });
}

function showSetsArchive(options = {}) {
  const band = activeMusicBand || musicBandIndexRows[0];
  if (!band || !setsArchive) {
    return;
  }

  const selectedSetRow = options.selectedSetRow || null;
  const selectedSetCode = normalizeSetCode(options.selectedSetCode || getSetCode(selectedSetRow));
  activeMusicBand = band;
  if (setsArchiveBand) {
    setsArchiveBand.textContent = band.name;
  }

  setBandsIndexVisible(false);
  setBandDetailVisible(false);
  setSetsArchiveVisible(true);
  setSetDetailVisible(false);
  loadBandSetsArchive(band, selectedSetCode);
  setCurrentView(`Sets ${band.name}`);
  if (options.shouldScroll !== false && musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function returnToBandDetailFromSets() {
  if (!activeMusicBand) {
    showBandsIndexView({ shouldFocus: true });
    return;
  }

  setSetsArchiveVisible(false);
  setSetDetailVisible(false);
  setBandDetailVisible(true);
  setCurrentView("Band Detail");
  if (musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function createBandsFilterOption(value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
}

function syncActiveBandsFilterOptions() {
  if (!shouldUseBandsPanelFilters()) {
    return;
  }

  activeBandsRegionFilter = normalizeBandsRegionFilter(activeBandsRegionFilter);
  activeBandsStatusFilter = normalizeBandsStatusFilter(activeBandsStatusFilter);
  activeBandsFilterLetter = normalizeBandsLetterFilter(activeBandsFilterLetter);

  if (!activeBandsFilterLetter) {
    return;
  }

  const availableLetters = new Set(getBandsFilterOptionRows().map(getBandLetter));
  if (!availableLetters.has(activeBandsFilterLetter)) {
    activeBandsFilterLetter = "";
  }
}

function renderBandsFilterSelects() {
  if (bandsFilterSelects.length === 0) {
    return;
  }

  const letterCounts = getBandLetterCounts(getBandsFilterOptionRows());
  bandsFilterSelects.forEach((select) => {
    const filterType = select.dataset.bandsFilter;
    if (filterType === "letter") {
      const fragment = document.createDocumentFragment();
      fragment.append(createBandsFilterOption("", "All"));
      bandsAlphabet.forEach((letter) => {
        if ((letterCounts.get(letter) || 0) > 0) {
          fragment.append(createBandsFilterOption(letter, letter));
        }
      });
      select.replaceChildren(fragment);
      select.value = activeBandsFilterLetter && letterCounts.has(activeBandsFilterLetter)
        ? activeBandsFilterLetter
        : "";
      return;
    }

    if (filterType === "region") {
      select.value = activeBandsRegionFilter;
      return;
    }

    if (filterType === "status") {
      select.value = activeBandsStatusFilter;
    }
  });
}

function updateBandsFilterResetButtons() {
  bandsFilterResetButtons.forEach((button) => {
    button.disabled = !hasActiveBandsPanelFilters();
    button.setAttribute("aria-disabled", String(button.disabled));
  });
}

function renderBandsLetterNavs(rows) {
  if (bandsLetterNavs.length === 0) {
    return;
  }

  const counts = getBandLetterCounts(rows);
  bandsLetterNavs.forEach((nav) => {
    const isListNav = nav.hasAttribute("data-bands-letter-nav-list");
    const isRadarNav = nav.hasAttribute("data-bands-letter-nav") && !isListNav;
    const fragment = document.createDocumentFragment();
    if (isListNav || isRadarNav) {
      const allButton = document.createElement("button");
      allButton.className = `bands-letter-button bands-letter-button--all${rows.length > 0 ? " has-signal" : ""}`;
      allButton.type = "button";
      allButton.textContent = "All";
      allButton.disabled = rows.length === 0;
      allButton.setAttribute("aria-pressed", String(isRadarNav ? !activeBandsLetter : !activeBandsFilterLetter));
      allButton.setAttribute("aria-label", `${rows.length} total band signals`);
      allButton.addEventListener("click", (event) => {
        const analyticsBefore = beginMusicArchiveControl(event, "bands");
        if (isRadarNav) {
          activeBandsLetter = "";
        } else {
          activeBandsFilterLetter = "";
        }
        syncBandsIndex();
        reportMusicArchiveControl(event, "bands", analyticsBefore, "filter");
        const listScroller = getBandsListScroller();
        if (!isRadarNav && listScroller) {
          listScroller.scrollTo({
            top: 0,
            behavior: reducedMotion.matches ? "auto" : "smooth",
          });
        }
      });
      fragment.append(allButton);
    }
    bandsAlphabet.forEach((letter) => {
      const count = counts.get(letter) || 0;
      if ((isListNav || isRadarNav) && count === 0) {
        return;
      }
      const button = document.createElement("button");
      const isSearchMatch = activeBandsView === "search" && Boolean(bandsSearchTerm) && count > 0;
      button.className = `bands-letter-button${count > 0 ? " has-signal" : ""}${isSearchMatch ? " is-search-match" : ""}`;
      button.type = "button";
      button.textContent = letter;
      button.disabled = count === 0;
      button.setAttribute("aria-pressed", String(isListNav ? activeBandsFilterLetter === letter : letter === activeBandsLetter));
      button.setAttribute("aria-label", count > 0 ? `${letter}, ${count} band signals` : `${letter}, no band signals`);
      button.addEventListener("click", (event) => {
        setBandsLetter(letter, {
          shouldFilterList: isListNav,
          shouldOpenList: false,
        }, event);
      });
      fragment.append(button);
    });
    nav.replaceChildren(fragment);
  });
}

// One visual arrival per viewport entry; data and retained browse state remain independent.
let rhythmArrival = null;
let rhythmArrivalPresented = false;
const rhythmArrivalGroups = {
  world: '.rhythm-heading, .zhento-top-hud-rail, .zhento-side-hud-rail',
  controls: '.rhythm-modes, .rhythm-source-filters, [data-rhythm-source-status], .rhythm-search-control',
  dossier: '.rhythm-source-list > li.is-active, .rhythm-rolodex-controls, [data-bands-search-summary]',
};
function syncRhythmArrivalInput() {
  if (!rhythmViewport || !musicBandsIndex) return;
  const complete = rhythmViewport.dataset.rhythmArrival === 'complete';
  const controls = complete || rhythmViewport.hasAttribute('data-rhythm-controls-ready');
  const dossier = complete || rhythmViewport.hasAttribute('data-rhythm-dossier-ready');
  musicBandsIndex.querySelectorAll(rhythmArrivalGroups.controls).forEach(node => { node.inert = !controls; });
  musicBandsIndex.querySelectorAll('.rhythm-rolodex-controls, [data-bands-search-summary]').forEach(node => { node.inert = !dossier; });
  musicBandsIndex.querySelectorAll('.rhythm-source-list > li').forEach(node => { node.inert = !(complete || (dossier && node.classList.contains('is-active'))); });
  musicBandsIndex.querySelectorAll('.rhythm-search-results, .rhythm-source-more').forEach(node => { node.inert = !complete; });
  const scanner = musicBandsIndex.querySelector('[data-rhythm-rolodex]');
  if (scanner) scanner.tabIndex = complete ? 0 : -1;
}
// The one-shot heartbeat is presentation only: it never owns browse readiness.
let rhythmHeartbeatCleanup = null;
function stopRhythmHeartbeat() {
  rhythmHeartbeatCleanup?.();
  rhythmHeartbeatCleanup = null;
  rhythmViewport.removeAttribute('data-rhythm-heartbeat');
}
function startRhythmHeartbeat() {
  stopRhythmHeartbeat();
  if (rhythmViewport.hidden) return;
  if (reducedMotion.matches) {
    rhythmViewport.dataset.rhythmHeartbeat = 'still';
    return;
  }
  const settled = event => {
    if (event.target === rhythmViewport && event.animationName === 'rhythmHeartbeatWave') stopRhythmHeartbeat();
  };
  rhythmViewport.addEventListener('animationend', settled);
  rhythmViewport.addEventListener('animationcancel', settled);
  rhythmHeartbeatCleanup = () => {
    rhythmViewport.removeEventListener('animationend', settled);
    rhythmViewport.removeEventListener('animationcancel', settled);
  };
  rhythmViewport.dataset.rhythmHeartbeat = 'running';
}
window.addEventListener('pagehide', stopRhythmHeartbeat);
function finishRhythmArrival() {
  stopRhythmHeartbeat();
  const arrival = rhythmArrival;
  rhythmArrival = null;
  arrival?.animations.forEach(animation => animation.cancel());
  rhythmViewport.dataset.rhythmArrival = 'complete';
  rhythmViewport.removeAttribute('data-rhythm-controls-ready');
  rhythmViewport.removeAttribute('data-rhythm-dossier-ready');
  rhythmViewport.querySelectorAll('[data-rhythm-peek-reveal]').forEach(node => node.removeAttribute('data-rhythm-peek-reveal'));
  syncRhythmArrivalInput();
}
function prepareRhythmArrival(restore = false) {
  finishRhythmArrival();
  if (reducedMotion.matches) { rhythmViewport.dataset.rhythmHeartbeat = 'still'; return; }
  if (v3RouteContext.skipEntryAnimation || (restore && rhythmArrivalPresented)) return;
  // Prepare transparent heartbeat layers during arrival, before their first visible frame.
  rhythmViewport.dataset.rhythmHeartbeat = 'prepared';
  rhythmArrival = { animations: [], started: false };
  rhythmViewport.dataset.rhythmArrival = 'waiting';
  syncRhythmArrivalInput();
}
async function startRhythmArrival() {
  const arrival = rhythmArrival;
  if (!arrival || arrival.started || rhythmViewport.hidden || shell.hasAttribute('data-zhento-rhythm-entry')) return;
  if (reducedMotion.matches) { finishRhythmArrival(); return; }
  arrival.started = true;
  rhythmArrivalPresented = true;
  // Sequential animation completion keeps interaction tied to the painted tier, not API timers.
  for (const [tier, duration] of [['world',250],['controls',300],['dossier',350],['peeks',350]]) {
    if (rhythmArrival !== arrival) return;
    rhythmViewport.dataset.rhythmArrival = tier;
    let nodes;
    if (tier === 'peeks') {
      const scanner = musicBandsIndex.querySelector('[data-rhythm-rolodex]');
      const bounds = scanner.getBoundingClientRect();
      nodes = [...musicBandsIndex.querySelectorAll('.rhythm-source-list > li:not(.is-active)')].filter(node => {
        const rect = node.getBoundingClientRect();
        return rect.bottom > bounds.top && rect.top < bounds.bottom;
      });
      nodes.forEach(node => node.setAttribute('data-rhythm-peek-reveal',''));
      nodes.push(...musicBandsIndex.querySelectorAll('.rhythm-search-results, .rhythm-source-more'));
    } else nodes = [...rhythmViewport.querySelectorAll(rhythmArrivalGroups[tier])];
    nodes = nodes.filter(node => node.getClientRects().length && !node.closest('[hidden]'));
    // Empty tiers add no artificial wait; real loading/error feedback remains usable.
    const animations = nodes.map(node => node.animate([{opacity:0},{opacity:getComputedStyle(node).opacity}], {duration,easing:'cubic-bezier(.2,.65,.3,1)',fill:'backwards'}));
    arrival.animations.push(...animations);
    await Promise.all(animations.map(animation => animation.finished.catch(() => {})));
    if (rhythmArrival !== arrival) return;
    animations.forEach(animation => animation.cancel());
    if (tier === 'controls') rhythmViewport.setAttribute('data-rhythm-controls-ready','');
    if (tier === 'dossier') rhythmViewport.setAttribute('data-rhythm-dossier-ready','');
    syncRhythmArrivalInput();
  }
  if (rhythmArrival === arrival) {
    finishRhythmArrival();
    startRhythmHeartbeat();
  }
}
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  if (rhythmArrival) finishRhythmArrival();
  startRhythmHeartbeat();
});

let rhythmSourceSession = null;
function getRhythmSourceStatus(band) {
  const raw=band.backend_record||band, stats=raw.stats||{};
  const explicit=String(raw.statusKey||raw.status_key||raw.status||'').trim().toLowerCase();
  const supported=Object.entries(bandsStatusFilterLabels).find(([key,label])=>key&& (explicit===key||explicit===String(label).toLowerCase()));
  if(supported)return {key:supported[0],label:supported[1]};
  const known=value=>value!=null&&String(value).trim()!==''&&getBandIndexNumber(value)!==null;
  return known(stats.archived_sets)&&known(stats.total_sets)?getBandArchiveStatus(stats.archived_sets,stats.total_sets):{key:'',label:''};
}
function getRhythmSourcePhotoCount(band) {
  const raw=band.backend_record||band,stats=raw.stats||{};
  const value=stats.totalPhotos??stats.total_photos??raw.photo_count;
  return (typeof value==='number'||typeof value==='string')&&String(value).trim()!==''
    ? getBandIndexNumber(value) : null;
}
function createRhythmSourceTelemetry(band) {
  const raw=band.backend_record||band,stats=raw.stats||{};
  const number=value=>value==null||String(value).trim()===''||getBandIndexNumber(value)===null?'—':formatBandIndexNumber(value,'—');
  const values=[['Region',stats.region||raw.region||raw.general?.region||'—'],['Live Sets',number(stats.total_sets)],['Photos',number(getRhythmSourcePhotoCount(band))]];
  const telemetry=document.createElement('span');telemetry.className='rhythm-source-telemetry';
  values.forEach(([label,value])=>{const cell=document.createElement('span'),key=document.createElement('span'),data=document.createElement('span');key.className='rhythm-telemetry-label';data.className='rhythm-telemetry-value';key.textContent=label;data.textContent=value;cell.append(key,data);telemetry.append(cell);});
  return telemetry;
}
function createRhythmSourceRow(band,select,{direct=false}={}) {
  const item=document.createElement('li'),row=document.createElement('button');row.type='button';row.className='rhythm-source-row';row.dataset.bandId=getBandId(band);row.setAttribute('aria-label','Select '+band.name);
  const art=document.createElement('span');art.className='rhythm-source-art';art.setAttribute('aria-hidden','true');art.textContent=getBandInitials(band.name);
  const showUnarchivedArtwork=()=>{
    const label=document.createElement('span');label.className='rhythm-source-unarchived';label.textContent='IMAGE\nNOT\nARCHIVED';
    art.replaceChildren(label);row.setAttribute('aria-description','Image not archived');
  };
  const url=getBandDetailLogoUrl(band);
  if(url){
    const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';
    image.addEventListener('error',()=>{image.remove();if(!direct)showUnarchivedArtwork();},{once:true});
    image.src=url;art.append(image);
  }else if(!direct)showUnarchivedArtwork();
  const name=document.createElement('span');name.className='rhythm-source-name';
  const title=document.createElement('span');title.className='rhythm-source-title';title.textContent=band.name;
  if(band.name.length>48)row.classList.add('has-long-source-name');
  if(!direct){const selected=document.createElement('span');selected.className='rhythm-source-selection';selected.textContent='ACTIVE SOURCE';selected.setAttribute('aria-hidden','true');name.append(selected);}
  const raw=band.backend_record||band,lifecycle=getBandDetailLifecycleStatus(getBandDetailGeneral(raw),raw).trim().toLowerCase();
  const statusKey=lifecycle==='active'||lifecycle==='inactive'?lifecycle:'unknown';
  row.dataset.bandStatus=statusKey;
  const status=document.createElement('span');status.className='rhythm-source-lifecycle';
  const statusLabel=document.createElement('span');statusLabel.textContent='Status';
  const statusValue=document.createElement('span');statusValue.className='rhythm-source-lifecycle-value';statusValue.textContent=statusKey.toUpperCase();
  if(statusKey!=='unknown')status.dataset.lifecycle=statusKey;
  status.append(statusLabel,statusValue);name.append(title,status);
  row.append(art,name);row.addEventListener('click',()=>{if(direct||row.classList.contains('is-active'))navigateToBandDetail(band,row);else select();});item.append(row);return item;
}
function renderRhythmSourceIndex() {
  if(!musicBandsIndex||musicBandsIndex.getAttribute('aria-hidden')==='true')return;
  syncActiveBandsFilterOptions();renderBandsFilterSelects();updateBandsFilterResetButtons();
  const all=getMusicBandsIndexCollection(),state=musicBandsIndex.dataset.bandsDataState,key=[state,activeBandsFilterLetter,activeBandsRegionFilter,activeBandsStatusFilter].join('|');
  if(rhythmSourceSession?.all===all&&rhythmSourceSession.key===key&&!musicSourceResume)return;
  if(rhythmSourceSession?.frame)cancelAnimationFrame(rhythmSourceSession.frame);
  const list=musicBandsIndex.querySelector('[data-rhythm-source-list]'),status=musicBandsIndex.querySelector('[data-rhythm-source-status]'),more=musicBandsIndex.querySelector('[data-rhythm-source-more]'),view=musicBandsIndex.querySelector('[data-rhythm-rolodex]'),previous=musicBandsIndex.querySelector('[data-rhythm-previous]'),next=musicBandsIndex.querySelector('[data-rhythm-next]');
  // Keep the existing controls beside the scanner without changing desktop flow.
  if(!view.parentElement.classList.contains('rhythm-rolodex-stage')){const stage=document.createElement('div');stage.className='rhythm-rolodex-stage';view.before(stage);stage.append(previous.parentElement,view);}
  list.replaceChildren();status.replaceChildren();more.hidden=true;more.onclick=null;view.onscroll=null;view.hidden=true;previous.disabled=true;next.disabled=true;
  const session={all,key,active:-1,frame:0};rhythmSourceSession=session;
  if(state!=='live'){status.textContent=state==='error'?'Source Index unavailable. ':'Retrieving Source Index…';if(state==='error'){const retry=document.createElement('button');retry.type='button';retry.textContent='Retry Bands';retry.addEventListener('click',retryMusicBandsIndexState);status.append(retry);}return;}
  const archive=getBandsBrowseCollection(),rows=getListBands(getVisibleBands()).slice().sort((a,b)=>a.name.localeCompare(b.name));if(!rows.length){status.textContent=archive.length?'No Bands match these filters.':'No Bands archived yet.';return;}
  view.hidden=false;let count=0;const buttons=[];
  function sync(){
    session.frame=0;if(rhythmSourceSession!==session||!view.clientHeight)return;
    const center=view.getBoundingClientRect().top+view.clientHeight/2;let nearest=0,distance=Infinity;
    buttons.forEach((button,index)=>{const rect=button.getBoundingClientRect(),d=Math.abs(rect.top+rect.height/2-center);if(d<distance){distance=d;nearest=index;}});
    activate(nearest,true);
    previous.disabled=nearest===0;next.disabled=nearest>=rows.length-1;
  }
  function activate(nearest,preserveCenter=false){
    if(session.active!==nearest){
      const mobile=window.matchMedia('(max-width: 899px)').matches;
      const before=buttons[nearest].parentElement.getBoundingClientRect();
      buttons.forEach((button,index)=>{const active=index===nearest;button.parentElement.classList.toggle('is-active',active);button.classList.toggle('is-active',active);button.setAttribute('aria-current',String(active));button.querySelector('.rhythm-source-telemetry')?.remove();button.setAttribute('aria-label',(active?'Open ':'Select ')+rows[index].name+(active?' band detail':'')+(button.dataset.bandStatus==='unknown'?'':', '+button.dataset.bandStatus+' band'));if(active)button.append(createRhythmSourceTelemetry(rows[index]));});session.active=nearest;
      // A compact peek grows into the dossier. Keep its center fixed on screen
      // so the height swap cannot select a different row or jump the scroll.
      if(mobile&&preserveCenter){const after=buttons[nearest].parentElement.getBoundingClientRect();view.scrollTop+=after.top+after.height/2-before.top-before.height/2;}
    }
  }
  function center(index,behavior=reducedMotion.matches?'auto':'smooth'){
    index=Math.max(0,Math.min(index,buttons.length-1));const button=buttons[index];if(!button)return;
    // Resolve the mobile card height before centering, not midway through a scroll.
    if(window.matchMedia('(max-width: 899px)').matches){activate(index);behavior='auto';}
    const rect=button.getBoundingClientRect();view.scrollTo({top:view.scrollTop+rect.top+rect.height/2-view.getBoundingClientRect().top-view.clientHeight/2,behavior});if(behavior==='auto')sync();
  }
  const append=()=>{const fragment=document.createDocumentFragment(),end=Math.min(count+24,rows.length);while(count<end){const index=count++,item=createRhythmSourceRow(rows[index],()=>center(index));buttons.push(item.firstElementChild);fragment.append(item);}list.append(fragment);status.textContent=count+' / '+rows.length+' Bands'+(rows.length!==archive.length?' · '+archive.length+' in archive':'');more.hidden=count>=rows.length;sync();};
  view.onscroll=()=>{if(!session.frame)session.frame=requestAnimationFrame(sync);};
  previous.onclick=()=>center(session.active-1);next.onclick=()=>{const index=session.active+1;if(index>=count&&count<rows.length)append();center(index);};more.onclick=append;
  append();
  const resumed=musicSourceResume || v3ResumeUI();
  while(count<Math.min(rows.length,v3Number(resumed.count,24,10000)))append();
  const selected=rows.findIndex(row=>getBandId(row)===resumed.selected);
  center(selected>=0?selected:rows.length>2?1:0,'auto');
  if (resumed.sourceScroll!=null) view.scrollTop=v3Number(resumed.sourceScroll);
  if(view.clientHeight)musicSourceResume=null;
}

function renderRhythmSearch() {
  if (!musicBandsIndex || musicBandsIndex.getAttribute("aria-hidden") === "true") return;
  const state = musicBandsIndex.dataset.bandsDataState;
  const query = bandsSearchTerm.trim().toLowerCase();
  const fragment = document.createDocumentFragment();
  if (bandsSearchInput.value !== bandsSearchTerm) bandsSearchInput.value = bandsSearchTerm;
  bandsSearchSummary.replaceChildren();
  if (state !== "live") {
    bandsSearchSummary.textContent = state === "error" ? "Band archive unavailable. " : "Retrieving Band archive…";
    if (state === "error") {
      const retry = document.createElement("button");
      retry.type = "button"; retry.textContent = "Retry Bands";
      retry.addEventListener("click", retryMusicBandsIndexState);
      bandsSearchSummary.append(retry);
    }
  } else if (!query) {
    bandsSearchSummary.textContent = "SEARCH THE SOURCES";
  } else {
    // Search the same eligible archive, independently of retained Source filters.
    const rows = getBandsBrowseCollection().filter((band) => {
      const raw = band.backend_record || band;
      const lifecycle = getBandDetailLifecycleStatus(getBandDetailGeneral(raw), raw);
      return `${band.name} ${band.region || ""} ${lifecycle} ${getRhythmSourcePhotoCount(band)} photos`.toLowerCase().includes(query);
    }).sort((a, b) => a.name.localeCompare(b.name));
    bandsSearchSummary.textContent = rows.length ? `${rows.length} Band${rows.length === 1 ? "" : "s"}` : "NO SOURCES FOUND";
    rows.forEach((band) => {
      const item = createRhythmSourceRow(band, null, {direct:true});
      const row = item.firstElementChild;
      row.classList.add("rhythm-search-result");
      row.setAttribute("aria-label", `Open ${band.name} band detail${row.dataset.bandStatus === "unknown" ? "" : ", " + row.dataset.bandStatus + " band"}`);
      row.querySelector(".rhythm-source-lifecycle").remove();
      const meta = document.createElement("span");
      meta.className = "rhythm-source-meta";
      meta.textContent = `${band.region || "—"} · ${formatBandIndexNumber(getRhythmSourcePhotoCount(band), "—")} photos`;
      row.querySelector(".rhythm-source-name").append(meta);
      fragment.append(item);
    });
  }
  bandsSearchResults.replaceChildren(fragment);
}

function renderBandsRadar(rows) {
  const forcedState = getForcedMockState("musicBands");
  const dataState = musicBandsIndex?.dataset.bandsDataState || "";
  const isAllRadar = !activeBandsLetter;
  const activeRows = isAllRadar ? rows : rows.filter((band) => getBandLetter(band) === activeBandsLetter);

  if (bandsRadarLetter) {
    bandsRadarLetter.textContent = isAllRadar ? "All" : activeBandsLetter;
    const radarCore = bandsRadarLetter.closest(".bands-radar-core");
    if (radarCore) {
      radarCore.classList.toggle("is-all-mode", isAllRadar);
    }
  }
  if (bandsRadarCount) {
    bandsRadarCount.textContent = `${activeRows.length} signal${activeRows.length === 1 ? "" : "s"}`;
  }
  if (bandsRadarSignals) {
    const fragment = document.createDocumentFragment();
    if (forcedState && forcedState !== "partial") {
      const empty = document.createElement("li");
      empty.className = "bands-radar-signal bands-radar-empty";
      empty.append(createMusicV3StateCard(forcedState, "musicBands", { small: true }));
      fragment.append(empty);
    } else if (dataState === "loading" && !musicBandsIndexLoaded) {
      const empty = document.createElement("li");
      empty.className = "bands-radar-signal bands-radar-empty";
      empty.append(createMusicV3StateCard("loading", "musicBands", { small: true }));
      fragment.append(empty);
    } else if (dataState === "error" && !musicBandsIndexLoaded) {
      const empty = document.createElement("li");
      empty.className = "bands-radar-signal bands-radar-empty";
      empty.append(createMusicV3StateCard("error", "musicBands", {
        retry: true,
        small: true,
      }));
      fragment.append(empty);
    } else if (activeRows.length === 0) {
      const empty = document.createElement("li");
      empty.className = "bands-radar-signal bands-radar-empty";
      empty.append(createMusicV3StateCard("empty", "musicBands", {
        small: true,
        text: "No active signal.",
      }));
      fragment.append(empty);
    } else {
      const signalRows = activeRows.slice(0, 8);
      signalRows.forEach((band) => {
        const item = document.createElement("li");
        item.className = "bands-radar-signal";
        const button = document.createElement("button");
        button.className = "bands-radar-signal-button";
        button.type = "button";
        button.textContent = band.name;
        button.setAttribute("aria-label", `Open ${band.name} band detail`);
        button.addEventListener("click", () => {
          navigateToBandDetail(band);
        });
        item.append(button);
        fragment.append(item);
      });
      if (activeRows.length > signalRows.length) {
        const summary = document.createElement("li");
        summary.className = "bands-radar-signal bands-radar-more";
        summary.textContent = `${activeRows.length - signalRows.length} more`;
        fragment.append(summary);
      }
    }
    bandsRadarSignals.replaceChildren(fragment);
  }
  if (bandsRadarPoints) {
    const fragment = document.createDocumentFragment();
    rows.forEach((band, index) => {
      const point = document.createElement("span");
      const offset = getRadarPointOffset(index, rows.length);
      point.className = `bands-radar-point${!isAllRadar && getBandLetter(band) === activeBandsLetter ? " is-letter-active" : ""}`;
      point.style.setProperty("--radar-x", offset[0]);
      point.style.setProperty("--radar-y", offset[1]);
      point.setAttribute("title", band.name);
      fragment.append(point);
    });
    bandsRadarPoints.replaceChildren(fragment);
  }
}

function createBandListRow(band, options = {}) {
  const letter = getBandLetter(band);
  const photoCount = getBandIndexNumber(band.photo_count ?? band.photos ?? band.stats?.totalPhotos) ?? 0;
  const archivedSetCount = getBandIndexNumber(band.archived_sets ?? band.stats?.archived_sets) ?? 0;
  const totalSetCount = getBandIndexNumber(band.total_sets ?? band.albums ?? band.stats?.total_sets) ?? 0;
  const shouldShowArchiveSize = band.statusKey !== "needs";
  const archiveSizeLabel = shouldShowArchiveSize
    ? `, ${formatBandIndexNumber(photoCount)} photos, ${formatBandIndexNumber(archivedSetCount)} of ${formatBandIndexNumber(totalSetCount)} sets archived`
    : "";
  const row = document.createElement("button");
  const isLetterActive = Boolean(activeBandsFilterLetter && letter === activeBandsLetter && !options.skipLetterFilter);
  row.className = `bands-list-row${isLetterActive ? " is-letter-active" : ""}`;
  row.type = "button";
  row.dataset.bandLetter = letter;
  row.dataset.bandId = getBandId(band);
  row.setAttribute("aria-label", `Open ${band.name} band detail, ${band.region}, ${band.status}${archiveSizeLabel}`);

  const thumb = document.createElement("span");
  thumb.className = "bands-row-thumb";
  thumb.setAttribute("aria-hidden", "true");
  const initials = document.createElement("span");
  initials.className = "bands-row-initials";
  initials.textContent = band.thumb || getBandInitials(band.name);
  thumb.append(initials);
  if (band.logoUrl) {
    const logo = document.createElement("img");
    logo.className = "bands-row-logo";
    logo.alt = "";
    logo.loading = "lazy";
    logo.decoding = "async";
    logo.addEventListener("load", () => {
      thumb.classList.add("has-logo");
    }, { once: true });
    logo.addEventListener("error", () => {
      thumb.classList.remove("has-logo");
      logo.remove();
    }, { once: true });
    logo.src = band.logoUrl;
    thumb.append(logo);
  }

  const main = document.createElement("span");
  main.className = "bands-row-main";

  const name = document.createElement("span");
  name.className = "bands-row-name";
  name.textContent = band.name;

  const meta = document.createElement("span");
  meta.className = "bands-row-meta";

  const region = document.createElement("span");
  region.className = "bands-row-meta-item bands-row-region";
  region.textContent = band.region;

  const status = document.createElement("span");
  status.className = `bands-row-meta-item bands-row-status bands-row-status--${band.statusKey}`;
  status.textContent = band.status;

  const stats = document.createElement("span");
  stats.className = "bands-row-meta-item bands-row-stats";

  if (shouldShowArchiveSize) {
    const photos = document.createElement("span");
    photos.className = "bands-row-stat";
    photos.setAttribute("aria-label", `${formatBandIndexNumber(photoCount)} photos`);
    const photoLabel = document.createElement("span");
    photoLabel.className = "bands-row-stat-icon bands-row-stat-icon--photos";
    photoLabel.setAttribute("aria-hidden", "true");
    const photoValue = document.createElement("span");
    photoValue.textContent = formatBandIndexNumber(photoCount);
    photos.append(photoLabel, photoValue);

    const sets = document.createElement("span");
    sets.className = "bands-row-stat";
    sets.setAttribute("aria-label", `${formatBandIndexNumber(archivedSetCount)} of ${formatBandIndexNumber(totalSetCount)} sets archived`);
    const setLabel = document.createElement("span");
    setLabel.className = "bands-row-stat-icon bands-row-stat-icon--sets";
    setLabel.setAttribute("aria-hidden", "true");
    const setValue = document.createElement("span");
    setValue.textContent = `${formatBandIndexNumber(archivedSetCount)}/${formatBandIndexNumber(totalSetCount)}`;
    sets.append(setLabel, setValue);
    stats.append(photos, sets);
  }

  const arrow = document.createElement("span");
  arrow.className = "bands-row-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = ">";
  const action = document.createElement("span");
  action.className = "bands-row-action";

  meta.append(region);
  if (shouldShowArchiveSize) {
    action.append(stats);
  }
  main.append(name, meta);
  action.append(arrow);
  row.append(thumb, main, status, action);
  row.addEventListener("click", () => {
    activeBandsLetter = letter;
    navigateToBandDetail(band);
  });

  return row;
}

function renderBandsList(rows) {
  if (!bandsList) {
    return;
  }

  const forcedState = getForcedMockState("musicBands");
  const dataState = musicBandsIndex?.dataset.bandsDataState || "";
  const listRows = getListBands(rows);
  if (forcedState && forcedState !== "partial") {
    renderMusicV3State(bandsList, forcedState, "musicBands");
  } else if (dataState === "loading" && !musicBandsIndexLoaded) {
    renderMusicV3State(bandsList, "loading", "musicBands");
  } else if (dataState === "error" && !musicBandsIndexLoaded) {
    renderMusicV3State(bandsList, "error", "musicBands", { retry: true });
  } else {
    const fragment = document.createDocumentFragment();
    listRows.forEach((band) => {
      fragment.append(createBandListRow(band));
    });
    if (!forcedState && listRows.length === 0) {
      fragment.append(createMusicV3StateCard("empty", "musicBands", {
        text: "No bands match the current filters.",
      }));
    }
    if (forcedState === "partial") {
      fragment.append(createMockStateCard("partial", "musicBands"));
    }
    bandsList.replaceChildren(fragment);
  }

  if (bandsEmpty) {
    bandsEmpty.classList.remove("is-active");
  }
  if (bandsListFilterBar) {
    bandsListFilterBar.hidden = !activeBandsFilterLetter;
  }
  if (bandsFilterLetter) {
    bandsFilterLetter.textContent = activeBandsFilterLetter || activeBandsLetter;
  }
  if (bandsFilterSummary) {
    const letter = activeBandsFilterLetter || activeBandsLetter;
    bandsFilterSummary.textContent = `${letter} lane / ${listRows.length} signal${listRows.length === 1 ? "" : "s"}`;
  }

  if (activeBandsView === "list" && activeBandsFilterLetter) {
    const activeRow = bandsList.querySelector(`[data-band-letter="${activeBandsLetter}"]`);
    if (activeRow) {
      const listScroller = getBandsListScroller();
      if (!listScroller) {
        return;
      }
      const listRect = listScroller.getBoundingClientRect();
      const rowRect = activeRow.getBoundingClientRect();
      const rowTop = rowRect.top - listRect.top + listScroller.scrollTop;
      const rowBottom = rowRect.bottom - listRect.top + listScroller.scrollTop;
      const listBottom = listScroller.scrollTop + listScroller.clientHeight;
      let targetTop = null;

      if (rowTop < listScroller.scrollTop) {
        targetTop = rowTop;
      } else if (rowBottom > listBottom) {
        targetTop = rowBottom - listScroller.clientHeight;
      }

      if (targetTop !== null) {
        listScroller.scrollTo({
          top: Math.max(0, targetTop),
          behavior: reducedMotion.matches ? "auto" : "smooth",
        });
      }
    }
  }
}

function renderBandsSearch(rows) {
  const forcedState = getForcedMockState("musicBands");
  const dataState = musicBandsIndex?.dataset.bandsDataState || "";
  if (bandsSearchInput && bandsSearchInput.value !== bandsSearchTerm) {
    bandsSearchInput.value = bandsSearchTerm;
  }
  if (bandsSearchSummary) {
    bandsSearchSummary.textContent = (forcedState && forcedState !== "partial")
      ? getMockStateCopy(forcedState, "musicBands").title
      : dataState === "loading" && !musicBandsIndexLoaded
      ? "Loading band rows"
      : dataState === "error" && !musicBandsIndexLoaded
      ? getMockStateCopy("error", "musicBands").title
      : `${rows.length} row${rows.length === 1 ? "" : "s"}`;
  }
  if (bandsSearchResults) {
    const fragment = document.createDocumentFragment();
    if (forcedState && forcedState !== "partial") {
      fragment.append(createMusicV3StateItem(forcedState, "musicBands", { itemClass: "bands-search-result-row" }));
    } else if (dataState === "loading" && !musicBandsIndexLoaded) {
      fragment.append(createMusicV3StateItem("loading", "musicBands", { itemClass: "bands-search-result-row" }));
    } else if (dataState === "error" && !musicBandsIndexLoaded) {
      fragment.append(createMusicV3StateItem("error", "musicBands", {
        itemClass: "bands-search-result-row",
        retry: true,
      }));
    } else {
      rows.forEach((band) => {
        const item = document.createElement("li");
        item.className = "bands-search-result-row";
        item.append(createBandListRow(band, { skipLetterFilter: true }));
        fragment.append(item);
      });
      if (forcedState === "partial") {
        const item = document.createElement("li");
        item.className = "bands-search-result-row";
        item.append(createMockStateCard("partial", "musicBands"));
        fragment.append(item);
      }
    }
    if (!forcedState && !["loading", "error"].includes(dataState) && rows.length === 0) {
      fragment.append(createMusicV3StateItem("empty", "musicBands", {
        itemClass: "bands-search-result",
        text: "No matching signal.",
      }));
    }
    bandsSearchResults.replaceChildren(fragment);
  }
  bandsSearchChips.forEach((chip) => {
    chip.setAttribute("aria-pressed", String(chip.dataset.bandsSearchTerm === bandsSearchTerm));
  });
}

function updateBandsStatus(rows) {
  if (!bandsStatus) {
    return;
  }

  const listRows = getListBands(rows);
  const activeCount = activeBandsView === "radar" && !activeBandsLetter
    ? rows.length
    : activeBandsFilterLetter
    ? listRows.length
    : rows.filter((band) => getBandLetter(band) === activeBandsLetter).length;
  bandsStatus.textContent = `${activeBandsLetter || "ALL"} / ${activeCount} / ${activeBandsView.toUpperCase()}`;
}

function scrollBandsIndexIntoView() {
  if (!musicBandsIndex || !musicNexusShell) {
    return;
  }

  window.requestAnimationFrame(() => {
    musicNexusShell.scrollTo({
      top: Math.max(0, musicBandsIndex.offsetTop),
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  });
}

function syncBandsIndex() {
  if (musicBandsIndex?.hasAttribute("data-rhythm-source-index")) {
    if (activeBandsView === "search") renderRhythmSearch(); else renderRhythmSourceIndex();
    syncRhythmArrivalInput();
    return;
  }
  const allRows = getMusicBandsIndexCollection();
  syncActiveBandsFilterOptions();
  const rows = getVisibleBands();
  syncActiveBandLetter(activeBandsView === "radar" ? allRows : rows);
  if (musicBandsIndex) {
    musicBandsIndex.classList.toggle("is-letter-filtered", shouldUseBandsPanelFilters() && Boolean(activeBandsFilterLetter));
    musicBandsIndex.classList.toggle("is-search-filtered", activeBandsView === "search" && Boolean(bandsSearchTerm));
    musicBandsIndex.classList.toggle("is-select-filtered", shouldUseBandsPanelFilters() && hasActiveBandsPanelFilters());
  }
  renderBandsFilterSelects();
  updateBandsFilterResetButtons();
  renderBandsLetterNavs(allRows);
  renderBandsRadar(allRows);
  renderBandsList(rows);
  renderBandsSearch(rows);
  updateBandsStatus(rows);
}

function setBandsLetter(letter, options = {}, event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "bands");
  if (!bandsAlphabet.includes(letter)) {
    return;
  }

  activeBandsLetter = letter;
  if (options.shouldFilterList) {
    activeBandsFilterLetter = letter;
  }
  if (options.shouldOpenList) {
    setBandsView("list", false, { preserveFilter: true });
    scrollBandsIndexIntoView();
    return;
  }

  syncBandsIndex();
  reportMusicArchiveControl(event, "bands", analyticsBefore, "filter");
}

function setBandsView(viewName, shouldFocus = false, options = {}) {
  if (musicBandsIndex?.hasAttribute("data-rhythm-source-index")) {
    const nextView = normalizeBandsView(viewName);
    if (options.shouldRoute) {
      if (getRouteFromUrl().view !== nextView) navigateToRoute(getBandsRouteUrl(nextView), {shouldFocusBandsView:shouldFocus});
      else if (shouldFocus && nextView === "search") bandsSearchInput.focus({preventScroll:true});
      return;
    }
    const changed = activeBandsView !== nextView;
    const scanner = musicBandsIndex.querySelector("[data-rhythm-rolodex]");
    if (changed && activeBandsView === "list" && rhythmSourceSession) rhythmSourceSession.scrollTop = scanner.scrollTop;
    activeBandsView = nextView;
    musicBandsIndex.querySelectorAll("[data-bands-view-target]").forEach(button => button.setAttribute("aria-selected", String(button.dataset.bandsViewTarget === nextView)));
    musicBandsIndex.querySelectorAll("[data-bands-view]").forEach(panel => {
      const selected = panel.dataset.bandsView === nextView;
      panel.hidden = !selected;
      panel.inert = !selected;
      panel.setAttribute("aria-hidden", String(!selected));
    });
    syncBandsIndex();
    if (changed && nextView === "list" && rhythmSourceSession?.scrollTop != null) scanner.scrollTop = rhythmSourceSession.scrollTop;
    if (shouldFocus && nextView === "search") bandsSearchInput.focus({preventScroll:true});
    return;
  }
  if (!routedBandsViews.includes(viewName)) {
    return;
  }
  if (options.shouldRoute) {
    navigateToRoute(getBandsRouteUrl(viewName), { shouldFocusBandsView: shouldFocus });
    return;
  }

  activeBandsView = viewName;
  if (viewName === "radar" && !options.preserveFilter) {
    activeBandsLetter = "";
    activeBandsFilterLetter = "";
  }
  bandsViewButtons.forEach((button) => {
    const isActive = button.dataset.bandsViewTarget === viewName;
    button.setAttribute("aria-selected", String(isActive));
  });
  bandsViewPanels.forEach((panel) => {
    const isActive = panel.dataset.bandsView === viewName;
    panel.classList.toggle("is-active", isActive);
    panel.setAttribute("aria-hidden", String(!isActive));
    if (isActive) {
      panel.removeAttribute("inert");
    } else {
      panel.setAttribute("inert", "");
    }
  });
  syncBandsIndex();

  if (shouldFocus && viewName === "search" && bandsSearchInput) {
    bandsSearchInput.focus({ preventScroll: true });
  }
}

function setBandsSearchTerm(value, event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "bands");
  bandsSearchTerm = musicBandsIndex?.hasAttribute("data-rhythm-source-index") ? value : value.trim();
  syncBandsIndex();
  reportMusicArchiveControl(event, "bands", analyticsBefore, "search");
}

function scrollActiveBandsResultsToTop() {
  const scroller = activeBandsView === "search" ? bandsSearchResults : getBandsListScroller();
  if (!scroller) {
    return;
  }
  scroller.scrollTo({
    top: 0,
    behavior: reducedMotion.matches ? "auto" : "smooth",
  });
}

function setBandsFilterValue(filterType, value, event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "bands");
  if (filterType === "letter") {
    activeBandsFilterLetter = normalizeBandsLetterFilter(value);
    if (activeBandsFilterLetter) {
      activeBandsLetter = activeBandsFilterLetter;
    }
  } else if (filterType === "region") {
    activeBandsRegionFilter = normalizeBandsRegionFilter(value);
  } else if (filterType === "status") {
    activeBandsStatusFilter = normalizeBandsStatusFilter(value);
  }

  syncBandsIndex();
  scrollActiveBandsResultsToTop();
  reportMusicArchiveControl(event, "bands", analyticsBefore, "filter");
}

function clearBandsPanelFilters(event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "bands");
  activeBandsFilterLetter = "";
  activeBandsRegionFilter = "";
  activeBandsStatusFilter = "";
  syncBandsIndex();
  scrollActiveBandsResultsToTop();
  reportMusicArchiveControl(event, "bands", analyticsBefore, "filter");
}

function returnToBandsRadar() {
  activeBandsLetter = "";
  activeBandsFilterLetter = "";
  activeBandsRegionFilter = "";
  activeBandsStatusFilter = "";
  setBandsView("radar", false, { shouldRoute: true });
  scrollBandsIndexIntoView();
}

function setBandsIndexVisible(isVisible) {
  if (!musicBandsIndex) {
    return;
  }

  if (musicNexusShell) {
    musicNexusShell.classList.toggle("is-bands-index", isVisible);
  }
  musicBandsIndex.classList.toggle("is-active", isVisible);
  musicBandsIndex.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    musicBandsIndex.removeAttribute("inert");
  } else {
    musicBandsIndex.setAttribute("inert", "");
  }
}

function formatMusicPeopleCount(value, label) {
  const count = Number.parseInt(value, 10) || 0;
  return `${count} ${label}${count === 1 ? "" : "s"}`;
}

function formatMusicPeopleNumber(value) {
  const count = Number.parseInt(value, 10) || 0;
  return count.toLocaleString();
}

function getMusicPeopleText(value) {
  return String(value ?? "").trim();
}

function getMusicPeopleObjectText(value, keys) {
  if (!value || typeof value !== "object") {
    return "";
  }
  const key = keys.find((candidate) => getMusicPeopleText(value[candidate]));
  return key ? getMusicPeopleText(value[key]) : "";
}

function collectMusicPeopleTextValues(value, objectKeys = ["name", "title", "band", "association", "label", "value"]) {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => {
    if (Array.isArray(item)) {
      return collectMusicPeopleTextValues(item, objectKeys);
    }
    if (item && typeof item === "object") {
      const objectText = getMusicPeopleObjectText(item, objectKeys);
      return objectText ? [objectText] : [];
    }
    const text = getMusicPeopleText(item);
    return text ? [text] : [];
  });
}

function uniqueMusicPeopleValues(values) {
  const seen = new Set();
  return values
    .map(getMusicPeopleText)
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

function createMusicPeopleSlug(value) {
  return getMusicPeopleText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getMusicPeopleRouteId(person) {
  return getMusicPeopleText(person?.slug)
    || getMusicPeopleText(person?.personId)
    || getMusicPeopleText(person?.id)
    || createMusicPeopleSlug(person?.name)
    || getMusicPeopleText(person?.person_id)
    || "unknown-person";
}

function getMusicPeopleCategory(person) {
  const sourceCategory = getMusicPeopleText(person?.category ?? person?.backend_record?.category ?? person?.role);
  if (/fallen/i.test(sourceCategory)) {
    return "The Fallen";
  }
  if (/friend/i.test(sourceCategory)) {
    return "Friend";
  }
  if (
    !sourceCategory
    || /perform|vocal|guitar|bass|drum|keys|synth|music|artist|band/i.test(sourceCategory)
  ) {
    return "Performers";
  }
  return sourceCategory;
}

function getMusicPeopleCategoryTokens(category) {
  return getMusicPeopleText(category)
    .toLowerCase()
    .split(/\s*(?:,|\/|;|\|)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function getMusicPeopleCategoryDisplay(category) {
  const categoryFilterValue = getMusicPeopleCategoryFilterValue(category);
  if (categoryFilterValue === "the fallen") {
    return "⚘ The Fallen";
  }
  if (categoryFilterValue === "friend") {
    return "Friend";
  }
  if (categoryFilterValue === "performers") {
    return "Performer";
  }
  return getMusicPeopleText(category) || "Performer";
}

function getMusicPeopleCategoryFilterValue(category) {
  const normalizedCategory = getMusicPeopleText(category).toLowerCase();
  const categoryTokens = getMusicPeopleCategoryTokens(category);
  if (categoryTokens.includes("the fallen")) {
    return "the fallen";
  }
  if (categoryTokens.includes("friend") || categoryTokens.includes("friends")) {
    return "friend";
  }
  if (categoryTokens.includes("performer") || categoryTokens.includes("performers")) {
    return "performers";
  }
  return normalizedCategory;
}

function getMusicPeopleBandNames(person) {
  return uniqueMusicPeopleValues([
    ...collectMusicPeopleTextValues(person?.bands, ["band", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.related_bands, ["band", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.bands, ["band", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.band, ["band", "name", "title", "label", "value"]),
  ]);
}

function splitMusicPeopleInstrumentValues(values) {
  return uniqueMusicPeopleValues(
    values.flatMap((value) => getMusicPeopleText(value)
      .split(/\s*(?:,|\/|;|\|)\s*/)
      .map((part) => part.trim())
      .filter(Boolean))
  );
}

function getMusicPeopleInstrumentNames(person) {
  const directInstruments = splitMusicPeopleInstrumentValues([
    ...collectMusicPeopleTextValues(person?.instrument, ["instrument", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.instruments, ["instrument", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.bands, ["instrument", "role", "position"]),
    ...collectMusicPeopleTextValues(person?.related_bands, ["instrument", "role", "position"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.instrument, ["instrument", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.instruments, ["instrument", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.bands, ["instrument", "role", "position"]),
  ]);
  if (directInstruments.length > 0) {
    return directInstruments;
  }

  const roleText = getMusicPeopleText(person?.role ?? person?.category ?? person?.backend_record?.category);
  return splitMusicPeopleInstrumentValues(
    roleText
      .split(/\s*(?:\/|,|;|\|)\s*/)
      .map((part) => part.trim())
      .filter((part) => part && !/^(performer|performers|friend|the fallen)$/i.test(part))
  );
}

function getMusicPeopleAssociationValues(person) {
  return uniqueMusicPeopleValues([
    ...collectMusicPeopleTextValues(person?.association, ["association", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.associations, ["association", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.association, ["association", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.associations, ["association", "name", "title", "label", "value"]),
  ]);
}

function getMusicPeopleAliases(person) {
  return uniqueMusicPeopleValues([
    ...collectMusicPeopleTextValues(person?.aliases, ["alias", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(person?.backend_record?.aliases, ["alias", "name", "title", "label", "value"]),
  ]);
}

function getMusicPeopleCountValue(...values) {
  const foundValue = values.find((value) => {
    const parsedValue = Number.parseInt(value, 10);
    return Number.isFinite(parsedValue) && parsedValue >= 0;
  });
  return Number.parseInt(foundValue, 10) || 0;
}

function getOptionalMusicPeopleCountValue(...values) {
  const foundValue = values.find((value) => {
    if (value === null || typeof value === "undefined" || value === "") {
      return false;
    }
    const parsedValue = Number.parseInt(value, 10);
    return Number.isFinite(parsedValue) && parsedValue >= 0;
  });
  if (typeof foundValue === "undefined") {
    return null;
  }
  const parsedValue = Number.parseInt(foundValue, 10);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function getMusicPeopleLetter(person) {
  const firstLetter = getMusicPeopleText(person?.name).charAt(0).toUpperCase();
  return musicPeopleAlphabet.includes(firstLetter) ? firstLetter : "#";
}

function getVerifiedMusicPeoplePhotoCount(person) {
  const fields = ["relationship_status", "photo_count_status", "photo_count_source", "verified_photo_count"];
  if (!fields.some(key => Object.prototype.hasOwnProperty.call(person || {}, key))) return undefined;
  return person.relationship_status === "ready" && person.photo_count_status === "verified"
    && person.photo_count_source === "relationship_cache" && Number.isSafeInteger(person.verified_photo_count)
    && person.verified_photo_count >= 0 ? person.verified_photo_count : null;
}

function normalizeMusicPeopleIndexRow(person) {
  const source = person?.backend_record && typeof person.backend_record === "object"
    ? { ...person.backend_record, ...person }
    : { ...person };
  const routeId = getMusicPeopleRouteId(source);
  const name = getMusicPeopleText(source.name ?? source.title) || "Unknown Person";
  const category = getMusicPeopleCategory(source);
  const categoryFilterValue = getMusicPeopleCategoryFilterValue(category);
  const categoryDisplay = getMusicPeopleCategoryDisplay(category);
  const isFriend = categoryFilterValue === "friend";
  const bandNames = getMusicPeopleBandNames(source);
  const instrumentNames = getMusicPeopleInstrumentNames(source);
  const appearances = getOptionalMusicPeopleCountValue(
    source.appearances,
    source.appearance_count,
    source.appearances_count,
    source.show_count,
    source.showCount,
    source.event_count,
    source.eventCount,
    source.stats?.showCount,
    source.stats?.show_count,
    source.stats?.eventCount,
    source.stats?.event_count,
    source.stats?.appearanceCount,
    source.sets,
    source.set_count,
    source.setCount,
    source.backend_record?.stats?.showCount,
    source.backend_record?.stats?.show_count,
    source.backend_record?.stats?.eventCount,
    source.backend_record?.stats?.event_count,
    source.backend_record?.stats?.appearanceCount
  );
  const verifiedPhotos = getVerifiedMusicPeoplePhotoCount(source);
  const photos = verifiedPhotos !== undefined ? verifiedPhotos : getOptionalMusicPeopleCountValue(
    source.photos,
    source.photoCount,
    source.photo_count,
    source.matched_photos_count,
    source.matchedPhotosCount,
    source.tagged_photo_count,
    source.taggedPhotoCount,
    source.stats?.photo_count,
    source.stats?.taggedPhotoCount,
    source.stats?.tagged_photo_count,
    source.stats?.matchedPhotosCount,
    source.stats?.matched_photos_count,
    source.stats?.photoCount,
    source.backend_record?.photoCount,
    source.backend_record?.photo_count,
    source.backend_record?.stats?.taggedPhotoCount,
    source.backend_record?.stats?.tagged_photo_count,
    source.backend_record?.stats?.matchedPhotosCount,
    source.backend_record?.stats?.matched_photos_count,
    source.backend_record?.stats?.photoCount
  );
  const aliases = getMusicPeopleAliases(source);
  const associations = getMusicPeopleAssociationValues(source);

  return {
    ...source,
    personId: routeId,
    name,
    category,
    categoryDisplay,
    categoryFilterValue,
    bandNames,
    bandText: bandNames.length > 0 ? bandNames.join(", ") : (isFriend ? "" : "Bands pending"),
    instrumentNames,
    instrumentText: instrumentNames.length > 0 ? instrumentNames.join(", ") : (isFriend ? "" : "Instrument pending"),
    appearances,
    photos,
    letter: getMusicPeopleLetter({ name }),
    searchText: [
      name,
      category,
      aliases.join(" "),
      bandNames.join(" "),
      instrumentNames.join(" "),
      associations.join(" "),
    ].join(" ").toLowerCase(),
  };
}

function getMusicPeopleRowsWithCategoryNumbers(rows) {
  const categoryCounts = new Map();
  return rows.map((person) => {
    const categoryKey = person.categoryFilterValue || "people";
    const nextCount = (categoryCounts.get(categoryKey) || 0) + 1;
    categoryCounts.set(categoryKey, nextCount);
    return {
      ...person,
      categoryNumberText: `${person.categoryDisplay} #${nextCount}`,
    };
  });
}

function isPublicMusicPeopleIndexRow(person) {
  const categoryTokens = [
    ...getMusicPeopleCategoryTokens(person?.category),
    ...getMusicPeopleCategoryTokens(person?.backend_record?.category),
    ...getMusicPeopleCategoryTokens(person?.role),
  ];
  return person.categoryFilterValue !== "friend"
    && !categoryTokens.includes("friend")
    && !categoryTokens.includes("friends");
}

function hasVisibleMusicPeoplePhotoCount(person) {
  return Number.isFinite(person?.photos) && person.photos > 0;
}

function getMusicPeopleIndexRows() {
  return getMusicPeopleIndexCollection()
    .map(normalizeMusicPeopleIndexRow)
    .filter((person) => person.name && isPublicMusicPeopleIndexRow(person))
    .filter(hasVisibleMusicPeoplePhotoCount)
    .sort((left, right) => left.name.localeCompare(right.name));
}

function getMusicPeopleInstrumentOptions(rows) {
  return uniqueMusicPeopleValues(rows.flatMap((person) => person.instrumentNames))
    .sort((left, right) => left.localeCompare(right));
}

function getMusicPeopleCategoryOptions(rows) {
  const categoryLabels = new Map();
  rows.forEach((person) => {
    const value = person.categoryFilterValue;
    if (!value || value === "friend") {
      return;
    }
    categoryLabels.set(value, person.categoryDisplay);
  });

  const preferredOptions = musicPeopleCategoryFilters
    .filter((filter) => filter.value && categoryLabels.has(filter.value))
    .map((filter) => ({ ...filter }));
  const preferredValues = new Set(preferredOptions.map((filter) => filter.value));
  const dynamicOptions = Array.from(categoryLabels.entries())
    .filter(([value]) => !preferredValues.has(value))
    .map(([value, label]) => ({ value, label }))
    .sort((left, right) => left.label.localeCompare(right.label));

  return [...preferredOptions, ...dynamicOptions];
}

function normalizeActiveMusicPeopleFilters(rows) {
  const letters = new Set(rows.map((person) => person.letter));
  const categoryValues = new Set(getMusicPeopleCategoryOptions(rows).map((filter) => filter.value));
  const instruments = new Set(getMusicPeopleInstrumentOptions(rows));
  if (activeMusicPeopleLetterFilter && !letters.has(activeMusicPeopleLetterFilter)) {
    activeMusicPeopleLetterFilter = "";
  }
  if (activeMusicPeopleCategoryFilter && !categoryValues.has(activeMusicPeopleCategoryFilter)) {
    activeMusicPeopleCategoryFilter = "";
  }
  if (activeMusicPeopleInstrumentFilter && !instruments.has(activeMusicPeopleInstrumentFilter)) {
    activeMusicPeopleInstrumentFilter = "";
  }
}

function getFilteredMusicPeopleRows() {
  const rows = getMusicPeopleIndexRows();
  normalizeActiveMusicPeopleFilters(rows);
  const searchTerm = activeMusicPeopleSearch.trim().toLowerCase();

  return rows.filter((person) => {
    if (activeMusicPeopleLetterFilter && person.letter !== activeMusicPeopleLetterFilter) {
      return false;
    }
    if (activeMusicPeopleCategoryFilter && person.categoryFilterValue !== activeMusicPeopleCategoryFilter) {
      return false;
    }
    if (activeMusicPeopleInstrumentFilter && !person.instrumentNames.includes(activeMusicPeopleInstrumentFilter)) {
      return false;
    }
    if (!searchTerm) {
      return true;
    }
    return person.searchText.includes(searchTerm);
  });
}

function setActiveMusicPeopleRow(personId) {
  activeMusicPeopleId = normalizeMusicPersonId(personId);
  if (!musicPeopleList) {
    return;
  }

  musicPeopleList.querySelectorAll(".music-people-row").forEach((row) => {
    const isActive = normalizeMusicPersonId(row.dataset.personId) === activeMusicPeopleId;
    row.classList.toggle("is-active", isActive);
    row.setAttribute("aria-pressed", String(isActive));
  });
}

function getMusicPersonDisplayName(value) {
  const name = getMusicPeopleText(value);
  if (!name) {
    return "Person Archive";
  }
  if (/[a-z]/.test(name)) {
    return name;
  }
  return name.toLowerCase().replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function getMusicPersonSummaryCount(source, matcher) {
  const summaryItems = Array.isArray(source?.summaryItems) ? source.summaryItems : [];
  const summaryItem = summaryItems.find((item) => matcher.test(getMusicPeopleText(item)));
  if (!summaryItem) {
    return null;
  }
  const countMatch = getMusicPeopleText(summaryItem).match(/\d[\d,]*/);
  if (!countMatch) {
    return null;
  }
  const parsedCount = Number.parseInt(countMatch[0].replace(/,/g, ""), 10);
  return Number.isFinite(parsedCount) ? parsedCount : null;
}

function getMusicPersonDateTimeOriginalValue(photo) {
  if (!photo || typeof photo !== "object") {
    return "";
  }
  return getMusicPeopleText(
    photo.date_time_original ||
    photo.dateTimeOriginal ||
    photo.DateTimeOriginal ||
    photo.date_taken ||
    photo.dateTaken ||
    photo.DateTaken ||
    photo.taken_at ||
    photo.takenAt ||
    photo.TakenAt ||
    photo.show_date ||
    photo.showDate ||
    photo.date
  );
}

function getMusicPersonOriginalDateTime(source, type) {
  const sourceKeys = type === "first"
    ? ["first_seen_date_time_original", "firstSeenDateTimeOriginal"]
    : ["latest_seen_date_time_original", "latestSeenDateTimeOriginal"];
  return sourceKeys
    .map((key) => getMusicPeopleText(source?.[key] ?? source?.stats?.[key] ?? source?.backend_record?.[key]))
    .find(Boolean) || "";
}

function getMusicPersonArchiveDateParts(value) {
  const timestampDate = getMusicArchiveTimestampDateParts(value);
  if (timestampDate) return timestampDate;
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return {
      year: value.getUTCFullYear(),
      month: value.getUTCMonth() + 1,
      day: value.getUTCDate(),
    };
  }

  const text = getMusicPeopleText(value);
  if (!text) {
    return null;
  }

  const displayMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (displayMatch) {
    const yearValue = Number.parseInt(displayMatch[3], 10);
    return {
      year: displayMatch[3].length === 2 ? 2000 + yearValue : yearValue,
      month: Number.parseInt(displayMatch[1], 10),
      day: Number.parseInt(displayMatch[2], 10),
    };
  }

  const archiveMatch = text.match(/^(\d{4})[:/-](\d{1,2})[:/-](\d{1,2})/);
  if (archiveMatch) {
    return {
      year: Number.parseInt(archiveMatch[1], 10),
      month: Number.parseInt(archiveMatch[2], 10),
      day: Number.parseInt(archiveMatch[3], 10),
    };
  }

  const cleanedDate = text.replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, "$1");
  const parsedDate = new Date(cleanedDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  return {
    year: parsedDate.getUTCFullYear(),
    month: parsedDate.getUTCMonth() + 1,
    day: parsedDate.getUTCDate(),
  };
}

function isValidMusicPersonArchiveDateParts(parts) {
  if (!parts) {
    return false;
  }

  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return date.getUTCFullYear() === parts.year &&
    date.getUTCMonth() === parts.month - 1 &&
    date.getUTCDate() === parts.day;
}

function formatMusicPersonArchiveDateParts(parts) {
  return isValidMusicPersonArchiveDateParts(parts)
    ? [
      String(parts.month).padStart(2, "0"),
      String(parts.day).padStart(2, "0"),
      String(parts.year),
    ].join("/")
    : "";
}

function parseMusicPersonOriginalDateTime(value) {
  const timestampDate = getMusicArchiveTimestampDateParts(value);
  if (timestampDate) return timestampDate.time;
  const text = getMusicPeopleText(value);
  if (!text) {
    return null;
  }

  const displayMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (displayMatch) {
    return Date.UTC(
      Number.parseInt(displayMatch[3], 10),
      Number.parseInt(displayMatch[1], 10) - 1,
      Number.parseInt(displayMatch[2], 10)
    );
  }

  const exifMatch = text.match(/^(\d{4})[:/-](\d{1,2})[:/-](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (exifMatch) {
    return Date.UTC(
      Number.parseInt(exifMatch[1], 10),
      Number.parseInt(exifMatch[2], 10) - 1,
      Number.parseInt(exifMatch[3], 10),
      Number.parseInt(exifMatch[4] || "0", 10),
      Number.parseInt(exifMatch[5] || "0", 10),
      Number.parseInt(exifMatch[6] || "0", 10)
    );
  }

  const parsedTime = Date.parse(text);
  return Number.isFinite(parsedTime) ? parsedTime : null;
}

function formatMusicPersonSeenDateTime(time, sourceValue) {
  return formatMusicPersonArchiveDateParts(getMusicPersonArchiveDateParts(sourceValue ?? new Date(time)));
}

function getMusicPersonOriginalDateTimeCandidates(source, type) {
  const originalField = getMusicPersonOriginalDateTime(source, type);
  const matchedPhotoDates = getMusicPersonMatchedPhotos(source).map(getMusicPersonDateTimeOriginalValue);
  const taggedShowPhotoDates = getMusicPersonTaggedShowRows(source)
    .flatMap(getMusicPersonTaggedShowPhotos)
    .map(getMusicPersonDateTimeOriginalValue);
  return [originalField, ...matchedPhotoDates, ...taggedShowPhotoDates].filter(Boolean);
}

function getMusicPersonSeenValue(source, type) {
  const originalTimes = getMusicPersonOriginalDateTimeCandidates(source, type)
    .map(value => ({ value, time: parseMusicPersonOriginalDateTime(value) }))
    .filter(candidate => Number.isFinite(candidate.time));
  if (originalTimes.length > 0) {
    const target = originalTimes.reduce((current, candidate) =>
      (type === "first" ? candidate.time < current.time : candidate.time > current.time) ? candidate : current);
    return formatMusicPersonSeenDateTime(target.time, target.value);
  }

  const sourceKeys = type === "first"
    ? ["firstSeenDisplay", "first_seen_display", "firstSeen", "first_seen"]
    : ["latestSeenDisplay", "latest_seen_display", "latestSeen", "latest_seen"];
  const directValue = sourceKeys
    .map((key) => getMusicPeopleText(source?.[key] ?? source?.stats?.[key] ?? source?.backend_record?.[key]))
    .find(Boolean);
  if (directValue) {
    const parsedTime = parseMusicPersonOriginalDateTime(directValue);
    return Number.isFinite(parsedTime) ? formatMusicPersonSeenDateTime(parsedTime, directValue) : directValue;
  }

  const label = type === "first" ? "First Seen" : "Latest Seen";
  const seenItems = Array.isArray(source?.seenItems) ? source.seenItems : [];
  const seenItem = seenItems.find((item) => new RegExp(`^${label}\\b`, "i").test(getMusicPeopleText(item)));
  return seenItem ? getMusicPeopleText(seenItem).replace(new RegExp(`^${label}\\s*`, "i"), "") : "Pending";
}

function getMusicPersonInstrumentPills(source, person) {
  const roleItems = collectMusicPeopleTextValues(source?.roleItems, ["name", "title", "label", "value"]);
  return uniqueMusicPeopleValues([
    ...person.instrumentNames,
    ...roleItems,
  ]).filter((item) => {
    return isMusicPersonDisplayInstrument(item);
  });
}

function isMusicPersonDisplayInstrument(value) {
  const normalizedValue = getMusicPeopleText(value).toLowerCase();
  return Boolean(normalizedValue) && !/^(performer|performers|friend|the fallen)$/.test(normalizedValue);
}

function findMusicBandByName(bandName, liveOnly = false) {
  const normalizedBandName = createBandSlug(bandName);
  if (!normalizedBandName) {
    return null;
  }
  const bandSources = liveOnly ? getMusicBandsIndexCollection() : [
    ...getMusicBandsIndexCollection(),
    ...(Array.isArray(musicBandIndexRows) ? musicBandIndexRows : []),
  ];
  const matches = bandSources.filter((band) => {
    const general = getBandDetailGeneral(band);
    return [
      getBandId(band),
      band?.band_id,
      band?.id,
      band?.slug,
      general.slug,
      getBandDetailName(band),
    ].some((candidate) => createBandSlug(candidate) === normalizedBandName);
  });
  return liveOnly ? (matches.length === 1 ? matches[0] : null) : matches[0] || null;
}

function getMusicPersonBandAssociationName(association) {
  return getMusicPeopleObjectText(association, ["band", "band_name", "bandName", "band_title", "bandTitle", "name", "title", "label", "value"])
    || getMusicPeopleText(association);
}

function getMusicPersonBandAssociationEntries(source) {
  return [
    source?.associatedBands,
    source?.associated_bands,
    source?.bands,
    source?.relatedBands,
    source?.related_bands,
    source?.bandDetails,
    source?.band_details,
    source?.backend_record?.associatedBands,
    source?.backend_record?.associated_bands,
    source?.backend_record?.bands,
    source?.backend_record?.relatedBands,
    source?.backend_record?.related_bands,
    source?.backend_record?.bandDetails,
    source?.backend_record?.band_details,
    source?.band,
    source?.backend_record?.band,
  ].flatMap((value) => Array.isArray(value) ? value : [value])
    .filter(Boolean);
}

function getMusicPersonBandAssociationInstruments(association) {
  if (!association || typeof association !== "object") {
    return [];
  }

  return splitMusicPeopleInstrumentValues([
    ...collectMusicPeopleTextValues(association.instrument, ["instrument", "instrument_name", "instrumentName", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.instruments, ["instrument", "instrument_name", "instrumentName", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.instrument_name, ["instrument", "instrument_name", "instrumentName", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.instrumentName, ["instrument", "instrument_name", "instrumentName", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.role, ["role", "instrument", "instrument_name", "instrumentName", "position", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.roles, ["role", "instrument", "instrument_name", "instrumentName", "position", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.position, ["position", "instrument", "instrument_name", "instrumentName", "role", "name", "title", "label", "value"]),
    ...collectMusicPeopleTextValues(association.positions, ["position", "instrument", "instrument_name", "instrumentName", "role", "name", "title", "label", "value"]),
  ]).filter(isMusicPersonDisplayInstrument);
}

function getMusicPersonBandSpecificInstruments(source, bandName) {
  const normalizedBandName = createBandSlug(bandName);
  if (!normalizedBandName) {
    return [];
  }

  return uniqueMusicPeopleValues(getMusicPersonBandAssociationEntries(source)
    .filter((association) => createBandSlug(getMusicPersonBandAssociationName(association)) === normalizedBandName)
    .flatMap(getMusicPersonBandAssociationInstruments));
}

function getMusicPersonAssociatedBandItems(source, person) {
  const associatedBandNames = uniqueMusicPeopleValues([
    ...collectMusicPeopleTextValues(source?.associatedBands, ["band", "name", "title", "label", "value"]),
    ...getMusicPeopleBandNames(source),
    ...person.bandNames,
  ]);

  return associatedBandNames.map((bandName) => {
    const band = findMusicBandByName(bandName, true);
    const name = bandName;
    const bandInstruments = getMusicPersonBandSpecificInstruments(source, name);
    const instruments = bandInstruments.length > 0
      ? bandInstruments
      : (associatedBandNames.length === 1 ? getMusicPersonInstrumentPills(source, person) : []);
    return {
      name,
      bandId: band ? getBandId(band) : "",
      band_id: band?.band_id || "",
      id: band?.id || "",
      slug: band?.slug || "",
      logoUrl: band ? getBandDetailLogoUrl(band) : "",
      initials: getBandInitials(name),
      instruments,
    };
  });
}

function getMusicPersonBandMatchSets(associatedBands) {
  const names = associatedBands
    .map((band) => getMusicPeopleText(band.name).toLowerCase())
    .filter(Boolean);
  const slugs = associatedBands
    .flatMap((band) => [band.name, band.bandId, band.band_id, band.id, band.slug])
    .map(createBandSlug)
    .filter(Boolean);

  return {
    names: new Set(names),
    slugs: new Set(slugs),
  };
}

function doesMusicPersonShowMatchBands(show, bandMatches) {
  if (!show || bandMatches.names.size === 0 && bandMatches.slugs.size === 0) {
    return false;
  }

  const showBandNameMatch = (show.bandNames || []).some((bandName) => {
    const normalizedName = getMusicPeopleText(bandName).toLowerCase();
    return bandMatches.names.has(normalizedName) || bandMatches.slugs.has(createBandSlug(normalizedName));
  });
  if (showBandNameMatch) {
    return true;
  }

  return (show.bandSlugs || []).some((bandSlug) => bandMatches.slugs.has(createBandSlug(bandSlug)));
}

function getMusicPersonTaggedShowBandContext(show, associatedBands) {
  if (!show || !Array.isArray(associatedBands) || associatedBands.length === 0) {
    return "";
  }

  const showBandNames = new Set((show.bandNames || [])
    .map((bandName) => getMusicPeopleText(bandName).toLowerCase())
    .filter(Boolean));
  const showBandSlugs = new Set([
    ...(show.bandSlugs || []),
    ...(show.bandNames || []),
  ].map(createBandSlug).filter(Boolean));

  const matchedBand = associatedBands.find((band) => {
    const bandName = getMusicPeopleText(band.name);
    const bandKeys = [band.name, band.bandId, band.band_id, band.id, band.slug].map(createBandSlug);
    return showBandNames.has(bandName.toLowerCase()) || bandKeys.some((bandKey) => showBandSlugs.has(bandKey));
  });

  return getMusicPeopleText(matchedBand?.name || (associatedBands.length === 1 ? associatedBands[0]?.name : ""));
}

function getMusicPersonShowDateParts(show) {
  const dateParts = getMusicPersonArchiveDateParts(show?.rawDate || show?.date || show?.show_date || show?.eventDate || show?.formattedDate);
  if (!isValidMusicPersonArchiveDateParts(dateParts)) {
    return { month: "Date", day: "--", year: "Pending" };
  }

  const parsedDate = new Date(Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day));
  return {
    month: parsedDate.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
    day: String(dateParts.day).padStart(2, "0"),
    year: String(dateParts.year),
  };
}

function getMusicPersonTaggedPhotosLabel(show) {
  const taggedPhotoCount = getMusicPeopleCountValue(
    show?.taggedPhotos,
    show?.tagged_photos,
    show?.tagged_photo_count,
    show?.person_tagged_photos,
    show?.person_tagged_photo_count
  );

  return taggedPhotoCount > 0 ? formatMusicPeopleCount(taggedPhotoCount, "Tagged Photo") : "Tagged Photos Coming Soon";
}

function getMusicPersonMatchedPhotoUrl(photo) {
  if (!photo || typeof photo !== "object") {
    return "";
  }
  return getMusicPeopleText(photo.thumbnail_url || photo.thumbnailUrl || photo.small_url || photo.smallUrl || photo.medium_url || photo.mediumUrl || photo.imageSrc);
}

function getMusicPersonMatchedPhotoLightboxUrl(photo) {
  if (!photo || typeof photo !== "object") {
    return "";
  }
  return getMusicPeopleText(
    photo.large_url ||
    photo.largeUrl ||
    photo.medium_url ||
    photo.mediumUrl ||
    photo.small_url ||
    photo.smallUrl ||
    photo.thumbnail_url ||
    photo.thumbnailUrl ||
    photo.lightboxSrc ||
    photo.imageSrc
  );
}

function getMusicPersonTaggedShowRows(source) {
  return [
    source?.tagged_shows,
    source?.taggedShows,
    source?.stats?.tagged_shows,
    source?.stats?.taggedShows,
    source?.backend_record?.tagged_shows,
    source?.backend_record?.taggedShows,
  ].find((value) => Array.isArray(value) && value.length > 0) || [];
}

function getMusicPersonMatchedPhotos(source) {
  return [
    source?.matched_photos,
    source?.matchedPhotos,
    source?.stats?.matched_photos,
    source?.stats?.matchedPhotos,
    source?.backend_record?.matched_photos,
    source?.backend_record?.matchedPhotos,
  ].find((value) => Array.isArray(value) && value.length > 0) || [];
}

function getMusicPersonTaggedShowPhotos(show) {
  return [
    show?.matched_photos,
    show?.matchedPhotos,
    show?.photos,
    show?.thumbnails,
  ].find((value) => Array.isArray(value) && value.length > 0) || [];
}

function getMusicPersonTaggedShowAlbumId(show) {
  return getMusicPeopleText(show?.album_id || show?.albumId || show?.gallery_id || show?.galleryId);
}

function getMusicPersonTaggedShowVenue(show) {
  const directVenue = getMusicPeopleText(show?.venue);
  if (isReadableMusicVenueName(directVenue)) {
    return directVenue;
  }

  const matchedShow = findMusicShowById(show?.show_id || show?.showId);
  return getMusicShowVenueName(matchedShow) || "";
}

function getMusicPersonBandRouteSlug(band) {
  return createBandSlug(getBandId(band) || band?.band_id || band?.id || band?.slug || band?.name || band);
}

function getMusicPersonTaggedShowMatchedShow(show) {
  if (musicShowsSetsDataState !== "live") return null;
  const rows = getMusicShowsIndexRows();
  const stable = getMusicPeopleText(show?.show_id || show?.showId);
  if (stable) {
    const exact = rows.filter(row => getMusicPeopleText(row.show_id ?? row.backend_record?.show_id ?? row.showId ?? row.id) === stable);
    return exact.length === 1 ? exact[0] : null;
  }
  const key = getMusicPeopleText(show?.show_key || show?.showKey);
  if (!key) return null;
  const matches = rows.filter(row => [row.show_key, row.showKey, getMusicShowRouteCode(row)]
    .some(value => getMusicPeopleText(value) === key));
  return matches.length === 1 ? matches[0] : null;
}

function getMusicPersonTaggedShowBandSlug(show, associatedBands = [], matchedShow = null) {
  const showBandSlugs = [
    show?.band_id,
    show?.bandId,
    show?.band_slug,
    show?.bandSlug,
    show?.band,
    show?.band_name,
    show?.bandName,
    show?.bandContext,
    show?.band_context,
  ].map(createBandSlug).filter(Boolean);

  const matchedBand = associatedBands.find((band) => {
    const bandSlug = getMusicPersonBandRouteSlug(band);
    return bandSlug && (
      showBandSlugs.includes(bandSlug) ||
      (matchedShow?.bandSlugs || []).some((showSlug) => createBandSlug(showSlug) === bandSlug) ||
      (matchedShow?.bandNames || []).some((showBand) => createBandSlug(showBand) === bandSlug)
    );
  });
  if (matchedBand) {
    return getMusicPersonBandRouteSlug(matchedBand);
  }

  if (associatedBands.length === 1) {
    return getMusicPersonBandRouteSlug(associatedBands[0]);
  }

  return showBandSlugs[0] || createBandSlug((matchedShow?.bandSlugs || [])[0] || (matchedShow?.bandNames || [])[0]);
}

function getMusicPersonTaggedShowAlbumKey(album) {
  return getMusicPeopleText(
    album?.album_id ||
    album?.albumId ||
    album?.album_key ||
    album?.albumKey ||
    album?.gallery_id ||
    album?.galleryId ||
    album?.id ||
    album?.key
  );
}

function getMusicPersonTaggedShowAlbum(show, matchedShow, associatedBands = []) {
  const albums = getMusicShowSmugAlbums(matchedShow);
  if (albums.length === 0) {
    return null;
  }

  const albumId = getMusicPersonTaggedShowAlbumId(show);
  if (albumId) {
    const matchingAlbum = albums.find((album) => getMusicPersonTaggedShowAlbumKey(album) === albumId);
    if (matchingAlbum) {
      return matchingAlbum;
    }
  }

  const bandSlug = getMusicPersonTaggedShowBandSlug(show, associatedBands, matchedShow);
  return albums.find((album) => {
    return [getMusicShowAlbumBandId(album), getMusicShowAlbumBandName(album), album?.lineupBand, album?.lineup_band, album?.band_folder]
      .map(createBandSlug)
      .some((albumBandSlug) => albumBandSlug && albumBandSlug === bandSlug);
  }) || (albums.length === 1 ? albums[0] : null);
}

function getMusicPersonTaggedShowSetCode(show, matchedShow = null, album = null) {
  return normalizeSetCode(
    (album && matchedShow ? getMusicShowAlbumDateFolder(matchedShow, album) : "") ||
    show?.showKey ||
    show?.show_key ||
    show?.setCode ||
    show?.set_code ||
    show?.date_folder ||
    show?.dateFolder ||
    show?.album_date_folder ||
    show?.albumDateFolder ||
    matchedShow?.date_folder ||
    matchedShow?.dateFolder ||
    matchedShow?.setCode ||
    matchedShow?.set_code ||
    getSetCodeFromDateValue(show?.rawDate || show?.date || show?.show_date || show?.showDate || show?.eventDate || show?.formattedDate) ||
    getMusicShowRouteCode(matchedShow)
  );
}

function getMusicPersonTaggedShowRoute(show, associatedBands = []) {
  const matchedShow = getMusicPersonTaggedShowMatchedShow(show);
  const albumId = getMusicPersonTaggedShowAlbumId(show);
  if (!matchedShow || !albumId) return "";
  const album = getMusicShowSmugAlbums(matchedShow).find(item => getMusicPersonTaggedShowAlbumKey(item) === albumId);
  return album ? getMusicShowAlbumSetRoute(matchedShow, album) || "" : "";
}

function normalizeMusicPersonTaggedShowRow(show, index, associatedBands = [], verified = false) {
  const title = getMusicPeopleText(show?.title || show?.show_title || show?.showTitle || show?.show_name || show?.showName || show?.name) || `Tagged Show ${index + 1}`;
  const matchedShow = getMusicPersonTaggedShowMatchedShow(show);
  const taggedPhotos = getMusicPeopleCountValue(show?.tagged_photo_count, show?.taggedPhotoCount, show?.photo_count, show?.photoCount);
  const photos = getMusicPersonTaggedShowPhotos(show)
    .filter((photo) => typeof photo === "object" ? getMusicPersonMatchedPhotoUrl(photo) : getMusicPeopleText(photo))
    .slice()
    .sort(compareMusicPersonMatchedPhotosByOriginalDate);
  const hasRealThumbnails = photos.some((photo) => typeof photo === "object" && getMusicPersonMatchedPhotoUrl(photo));
  return {
    showId: getMusicPeopleText(show?.show_id || show?.showId || show?.album_id || show?.albumId) || createMusicPeopleSlug(`${title}-${index + 1}`),
    documentedShowId: getMusicPeopleText(show?.show_id || show?.showId || show?.show_key || show?.showKey),
    showKey: getMusicPeopleText(show?.show_key || show?.showKey),
    albumId: getMusicPersonTaggedShowAlbumId(show),
    date: getMusicPersonShowDateParts(show),
    title,
    venue: getMusicPersonTaggedShowVenue(show),
    location: getMusicPeopleText(show?.location),
    bandContext: getMusicPeopleText(show?.bandContext || show?.band_context),
    showRoute: getMusicPersonTaggedShowRoute(show, associatedBands),
    detailRoute: matchedShow ? getMusicShowRouteUrl(matchedShow) : "",
    venueId: getMusicPeopleText(matchedShow?.venue_id || matchedShow?.venueId),
    photosComplete: verified && Number.isSafeInteger(show?.tagged_photo_count) && show.tagged_photo_count === photos.length
      && new Set(photos.map(getMusicPersonTaggedPhotoIdentity)).size === photos.length,
    setCode: getMusicPersonTaggedShowSetCode(show, matchedShow),
    taggedPhotosLabel: verified && Number.isSafeInteger(show?.tagged_photo_count) ? formatMusicPeopleCount(show.tagged_photo_count, "Tagged Photo") : formatMusicPeopleCount(photos.length, "Loaded Preview"),
    expectedPhotoCount: verified && Number.isSafeInteger(show?.tagged_photo_count) ? show.tagged_photo_count : null,
    expanded: false,
    contributors: getMusicPeopleText(show?.contributors),
    notes: getMusicPeopleText(show?.notes),
    thumbnails: photos,
  };
}

function compareMusicPersonMatchedPhotosByOriginalDate(left, right) {
  const leftTime = parseMusicPersonOriginalDateTime(getMusicPersonDateTimeOriginalValue(left)) || 0;
  const rightTime = parseMusicPersonOriginalDateTime(getMusicPersonDateTimeOriginalValue(right)) || 0;
  if (rightTime !== leftTime) {
    return rightTime - leftTime;
  }
  return getMusicPeopleText(right?.image_key || right?.imageKey).localeCompare(getMusicPeopleText(left?.image_key || left?.imageKey));
}

function getMusicPersonTaggedShowsFromMatchedPhotos(source, associatedBands = []) {
  const photos = getMusicPersonMatchedPhotos(source)
    .filter((photo) => photo && typeof photo === "object" && getMusicPersonMatchedPhotoUrl(photo))
    .slice()
    .sort(compareMusicPersonMatchedPhotosByOriginalDate);
  if (photos.length === 0) {
    return [];
  }

  const groups = new Map();
  photos.forEach((photo) => {
    const showId = getMusicPeopleText(photo.show_id || photo.showId || photo.show_key || photo.showKey);
    const albumId = getMusicPersonTaggedShowAlbumId(photo);
    const groupKey = JSON.stringify([showId, albumId]);
    if (!groups.has(groupKey)) {
      const title = getMusicPeopleText(photo.show_title || photo.showTitle || photo.show_name || photo.showName || photo.title) || "Tagged Archive Photos";
      groups.set(groupKey, {
        showId: showId || albumId || "matched-photos",
        showKey: getMusicPeopleText(photo.show_key || photo.showKey),
        albumId: getMusicPersonTaggedShowAlbumId(photo),
        rawDate: getMusicPeopleText(photo.show_date || photo.showDate || photo.date),
        dateFolder: getMusicPeopleText(photo.date_folder || photo.dateFolder || photo.album_date_folder || photo.albumDateFolder),
        date: getMusicPersonShowDateParts({ date: photo.show_date || photo.showDate || photo.date }),
        title,
        venue: getMusicPersonTaggedShowVenue(photo),
        location: getMusicPeopleText(photo.location),
        bandContext: getMusicPeopleText(photo.band_name || photo.bandName),
        taggedPhotosLabel: "",
        expanded: false,
        contributors: "",
        notes: "",
        thumbnails: [],
      });
    }
    const group = groups.get(groupKey);
    group.thumbnails.push(photo);
  });

  return Array.from(groups.values()).map((group) => ({
    ...group,
    showRoute: getMusicPersonTaggedShowRoute(group, associatedBands),
    setCode: getMusicPersonTaggedShowSetCode(group, getMusicPersonTaggedShowMatchedShow(group)),
    taggedPhotosLabel: formatMusicPeopleCount(group.thumbnails.length, "Tagged Photo"),
  }));
}

function getMusicPersonTaggedShowMergeKeys(show) {
  if (!show || typeof show !== "object") {
    return new Set();
  }

  const date = show.date || {};
  return new Set([
    show.showId,
    show.show_id,
    show.showKey,
    show.show_key,
    show.albumId,
    show.album_id,
    show.setCode,
    show.set_code,
    show.dateFolder,
    show.date_folder,
    show.albumDateFolder,
    show.album_date_folder,
    [show.title, show.venue, show.location, date.month, date.day, date.year].map(getMusicPeopleText).join("|"),
  ].map((value) => getMusicPeopleText(value).toLowerCase()).filter(Boolean));
}

function findMusicPersonMatchedPhotoShow(show, matchedPhotoShows) {
  const showKeys = getMusicPersonTaggedShowMergeKeys(show);
  if (showKeys.size === 0 || !Array.isArray(matchedPhotoShows)) {
    return null;
  }

  return matchedPhotoShows.find((matchedShow) => {
    const matchedKeys = getMusicPersonTaggedShowMergeKeys(matchedShow);
    return Array.from(matchedKeys).some((key) => showKeys.has(key));
  }) || null;
}

function mergeMusicPersonTaggedShowWithMatchedPhotos(show, matchedPhotoShows) {
  const matchedShow = findMusicPersonMatchedPhotoShow(show, matchedPhotoShows);
  const matchedThumbnails = Array.isArray(matchedShow?.thumbnails) ? matchedShow.thumbnails : [];
  const showThumbnails = Array.isArray(show?.thumbnails) ? show.thumbnails : [];
  if (matchedThumbnails.length <= showThumbnails.length) {
    return show;
  }

  return {
    ...show,
    showRoute: show.showRoute || matchedShow.showRoute,
    setCode: show.setCode || matchedShow.setCode,
    taggedPhotosLabel: show.taggedPhotosLabel || matchedShow.taggedPhotosLabel,
    thumbnails: matchedThumbnails,
  };
}

function getMusicPersonTaggedShowsForBands(associatedBands) {
  if (musicShowsSetsDataState !== "live" || musicShowsSetsCollection.length === 0 || associatedBands.length === 0) {
    return [];
  }

  const bandMatches = getMusicPersonBandMatchSets(associatedBands);
  return musicShowsSetsCollection
    .filter((show) => doesMusicPersonShowMatchBands(show, bandMatches))
    .map((show, index) => {
      const title = getMusicPeopleText(show.name || show.title) || `Tagged Show ${index + 1}`;
      return {
        showId: getMusicPeopleText(show.showId || show.show_id || show.setCode) || createMusicPeopleSlug(`${title}-${index + 1}`),
        date: getMusicPersonShowDateParts(show),
        title,
        venue: getMusicPeopleText(show.venue) || "Venue Pending",
        location: getMusicPeopleText(show.location) || getMusicShowLocation(show),
        bandContext: getMusicPersonTaggedShowBandContext(show, associatedBands),
        showRoute: getMusicPersonTaggedShowRoute(show, associatedBands),
        setCode: getMusicPersonTaggedShowSetCode(show, show),
        taggedPhotosLabel: getMusicPersonTaggedPhotosLabel(show),
        expanded: false,
        contributors: getMusicPeopleText(show.contributors) ? `Contributors: ${show.contributors}` : "Contributors: Coming Soon",
        notes: "",
        thumbnails: ["Photo 01", "Photo 02", "Photo 03", "Photo 04"],
      };
    });
}

function getMusicPersonArchiveAppearanceCount(source) {
  return getOptionalMusicPeopleCountValue(
    source?.show_count,
    source?.showCount,
    source?.event_count,
    source?.eventCount,
    source?.tagged_shows_count,
    source?.taggedShowsCount,
    source?.stats?.show_count,
    source?.stats?.showCount,
    source?.stats?.event_count,
    source?.stats?.eventCount,
    source?.stats?.tagged_shows_count,
    source?.stats?.taggedShowsCount,
    source?.backend_record?.show_count,
    source?.backend_record?.showCount,
    source?.backend_record?.event_count,
    source?.backend_record?.eventCount,
    source?.backend_record?.tagged_shows_count,
    source?.backend_record?.taggedShowsCount,
    source?.backend_record?.stats?.show_count,
    source?.backend_record?.stats?.showCount,
    source?.backend_record?.stats?.event_count,
    source?.backend_record?.stats?.eventCount,
    source?.backend_record?.stats?.tagged_shows_count,
    source?.backend_record?.stats?.taggedShowsCount,
    source?.set_count,
    source?.setCount,
    source?.stats?.set_count,
    source?.stats?.setCount,
    source?.backend_record?.set_count,
    source?.backend_record?.setCount,
    source?.backend_record?.stats?.set_count,
    source?.backend_record?.stats?.setCount
  );
}

function getMusicPersonArchivePhotoCount(source) {
  const matchedPhotos = getMusicPersonMatchedPhotos(source);
  return getOptionalMusicPeopleCountValue(
    source?.photo_count,
    source?.photoCount,
    source?.matched_photos_count,
    source?.matchedPhotosCount,
    source?.tagged_photo_count,
    source?.taggedPhotoCount,
    source?.stats?.photo_count,
    source?.stats?.photoCount,
    source?.stats?.matched_photos_count,
    source?.stats?.matchedPhotosCount,
    source?.stats?.tagged_photo_count,
    source?.stats?.taggedPhotoCount,
    source?.backend_record?.photo_count,
    source?.backend_record?.photoCount,
    source?.backend_record?.matched_photos_count,
    source?.backend_record?.matchedPhotosCount,
    source?.backend_record?.tagged_photo_count,
    source?.backend_record?.taggedPhotoCount,
    source?.backend_record?.stats?.photo_count,
    source?.backend_record?.stats?.photoCount,
    source?.backend_record?.stats?.matched_photos_count,
    source?.backend_record?.stats?.matchedPhotosCount,
    source?.backend_record?.stats?.tagged_photo_count,
    source?.backend_record?.stats?.taggedPhotoCount,
    matchedPhotos.length > 0 ? matchedPhotos.length : null
  );
}

function getMusicPersonDetailViewData(source, requestedPersonId) {
  const person = normalizeMusicPeopleIndexRow(source);
  const raw = { ...(source.backend_record || {}), ...source };
  const verified = raw.photo_count_status === "verified" && Number.isSafeInteger(raw.verified_photo_count) && raw.verified_photo_count >= 0;
  const associatedBands = getMusicPersonAssociatedBandItems(source, person);
  const hasPhotoRelationships = !verified || raw.verified_photo_count > 0;
  const taggedShowRows = hasPhotoRelationships ? getMusicPersonTaggedShowRows(source) : [];
  const taggedShows = taggedShowRows.flatMap(show => {
    const photos = getMusicPersonTaggedShowPhotos(show).filter(photo => photo && typeof photo === "object");
    const albums = [...new Set(photos.map(getMusicPersonTaggedShowAlbumId).filter(Boolean))];
    if (albums.length < 2) return [normalizeMusicPersonTaggedShowRow(show, 0, associatedBands, verified)];
    const complete = verified && show.tagged_photo_count === photos.length;
    return albums.map(album => {
      const albumPhotos = photos.filter(photo => getMusicPersonTaggedShowAlbumId(photo) === album);
      return normalizeMusicPersonTaggedShowRow({ ...show, album_id: album, matched_photos: albumPhotos,
        tagged_photo_count: complete ? albumPhotos.length : null }, 0, associatedBands, complete);
    });
  });
  if (hasPhotoRelationships && !taggedShowRows.length) taggedShows.push(...getMusicPersonTaggedShowsFromMatchedPhotos(source, associatedBands).map(show => ({
    ...show, photosComplete: false, expectedPhotoCount: null,
    documentedShowId: getMusicPeopleText(show.thumbnails.find(photo => photo.show_id || photo.show_key)?.show_id || show.thumbnails.find(photo => photo.show_key)?.show_key),
    taggedPhotosLabel: formatMusicPeopleCount(show.thumbnails.length, "Loaded Preview"),
    detailRoute: getMusicPersonTaggedShowMatchedShow(show) ? getMusicShowRouteUrl(getMusicPersonTaggedShowMatchedShow(show)) : ""
  })));
  const rows = [];
  if (verified) {
    rows.push({ label: "Verified photographs", value: formatMusicPeopleNumber(raw.verified_photo_count) });
    for (const [label, key] of [["Documented shows", "show_count"], ["Archived sets", "set_count"]]) {
      const count = raw[key] ?? raw.stats?.[key];
      if (Number.isSafeInteger(count) && count >= 0) rows.push({ label, value: formatMusicPeopleNumber(count) });
    }
    for (const [label, type] of [["First photographed", "first"], ["Latest photographed", "latest"]]) {
      const value = getMusicPersonSeenValue(source, type);
      if (value && value !== "Pending") rows.push({ label, value });
    }
  }
  return { ...source, state: "ready", personId: normalizeMusicPersonId(requestedPersonId || person.personId),
    name: getMusicPersonDisplayName(source.name ?? person.name), instrumentNames: person.instrumentNames,
    categoryPill: getMusicPeopleText(raw.category), instrumentPills: getMusicPersonInstrumentPills(source, person),
    aliases: uniqueMusicPeopleValues(collectMusicPeopleTextValues(raw.aliases, ["name", "alias", "value"])),
    archiveRows: rows, associatedBands, taggedShows, verified };
}

function createMusicPersonPill(text) {
  const pill = document.createElement("span");
  pill.className = "person-detail-pill band-detail-tag band-detail-tag--neutral";
  pill.textContent = text;
  return pill;
}

function createMusicPersonPillList(data) {
  const pillList = document.createElement("div");
  pillList.className = "person-detail-pill-list";
  const pillValues = uniqueMusicPeopleValues([
    data.categoryPill,
    ...(Array.isArray(data.instrumentPills) ? data.instrumentPills : []),
  ]);
  pillValues.forEach((pillText) => {
    pillList.append(createMusicPersonPill(pillText));
  });
  return pillList;
}

function createMusicPersonArchiveBlock(rows) {
  const archiveBlock = document.createElement("dl");
  archiveBlock.className = "person-detail-archive-data";
  const appendRow = (labelText, valueText, kind) => {
    const item = document.createElement("div");
    item.className = "person-detail-archive-row";
    item.dataset.personStat = kind;
    const label = document.createElement("dt");
    label.className = "person-detail-archive-label";
    label.textContent = labelText;
    const value = document.createElement("dd");
    value.className = "person-detail-archive-value";
    value.textContent = valueText;
    item.append(label, value);
    archiveBlock.append(item);
  };
  [["Photographs", "Verified photographs"], ["Sets", "Archived sets"], ["Shows", "Documented shows"]].forEach(([label, sourceLabel]) => {
    const row = rows.find(item => item.label === sourceLabel);
    if (row && getMusicPeopleText(row.value)) appendRow(label, getMusicPeopleText(row.value), label.toLowerCase());
  });
  const firstParts = getMusicPersonArchiveDateParts(rows.find(row => row.label === "First photographed")?.value);
  const latestParts = getMusicPersonArchiveDateParts(rows.find(row => row.label === "Latest photographed")?.value);
  const first = formatMusicPersonArchiveDateParts(firstParts), latest = formatMusicPersonArchiveDateParts(latestParts);
  if (first && latest && Date.UTC(firstParts.year, firstParts.month - 1, firstParts.day) <= Date.UTC(latestParts.year, latestParts.month - 1, latestParts.day)) {
    appendRow("Span of Photography:", first === latest ? first : first + " \u2013 " + latest, "span");
  }
  return archiveBlock;
}

function createMusicPersonAssociatedBand(band) {
  const item = document.createElement("div");
  item.className = "person-detail-band-card";

  const logo = document.createElement("span");
  logo.className = "person-detail-band-thumb";
  logo.setAttribute("aria-hidden", "true");

  const mark = document.createElement("span");
  mark.className = "person-detail-band-mark";
  mark.textContent = band.initials;
  mark.hidden = Boolean(band.logoUrl);
  logo.append(mark);

  if (band.logoUrl) {
    const image = document.createElement("img");
    image.className = "person-detail-band-logo";
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.hidden = true;
    image.onload = () => {
      image.hidden = false;
      mark.hidden = true;
      logo.classList.add("has-logo");
    };
    image.onerror = () => {
      image.hidden = true;
      logo.classList.remove("has-logo");
    };
    image.src = band.logoUrl;
    logo.prepend(image);
  }

  const name = document.createElement("span");
  name.className = "person-detail-band-name-pill person-detail-pill band-detail-tag band-detail-tag--neutral";
  name.textContent = band.name;
  item.append(logo, name);

  const instruments = uniqueMusicPeopleValues(Array.isArray(band.instruments) ? band.instruments : []);
  if (instruments.length > 0) {
    const instrumentList = document.createElement("div");
    instrumentList.className = "person-detail-band-instruments";
    instruments.forEach((instrument) => {
      const pill = document.createElement("span");
      pill.className = "person-detail-band-instrument-pill person-detail-pill band-detail-tag band-detail-tag--neutral";
      pill.textContent = instrument;
      instrumentList.append(pill);
    });
    item.append(instrumentList);
  }
  return item;
}

function createMusicPersonEmptyState(text) {
  const emptyState = createMusicV3StateCard("empty", "musicPeople", {
    small: true,
    text,
  });
  emptyState.classList.add("person-detail-empty-state");
  return emptyState;
}

function createMusicPersonTaggedPhotoState(stateName = "empty", text = "") {
  const stateCard = createMusicV3StateCard(stateName, "musicPeople", {
    small: true,
    text,
  });
  stateCard.classList.add("person-detail-empty-state");
  return stateCard;
}

function toggleMusicPersonShowCard(card, event = null) {
  const isExpanded = !card.classList.contains("is-expanded");
  const summary = card.querySelector(".person-show-summary");
  const panel = card.querySelector(".person-show-expanded");
  const toggle = card.querySelector(".person-show-toggle");

  card.classList.toggle("is-expanded", isExpanded);
  if (summary) {
    summary.setAttribute("aria-expanded", String(isExpanded));
  }
  if (panel) {
    panel.hidden = !isExpanded && !card.closest(".person-legacy-show")?._personLegacyExpansion;
  }
  if (toggle) {
    toggle.textContent = isExpanded ? "-" : "+";
  }
  if (isExpanded) {
    triggerMusicPersonShowCardHydration(card, { priority: true });
  }
  syncMusicPersonLegacyShowGroup(card.closest(".person-legacy-show"));
  reportArchiveContentExpansion(event, card, "music", "person", "show_photos", !isExpanded, isExpanded);
}

function getMusicPersonTaggedLightboxPhotos(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === "object" && getMusicPersonMatchedPhotoLightboxUrl(item));
}

function getMusicPersonTaggedShowDateLabel(show) {
  const date = show?.date || {};
  const month = getMusicPeopleText(date.month);
  const day = getMusicPeopleText(date.day);
  const year = getMusicPeopleText(date.year);
  if (!month || !day || !year || month === "Date" || day === "--" || year === "Pending") {
    return "";
  }
  return `${month} ${day}, ${year}`;
}

function getMusicPersonLightboxPhotoLabel(photo, index = 0) {
  return getMusicPeopleText(
    photo?.label ||
    photo?.title ||
    photo?.caption ||
    photo?.Caption ||
    photo?.image_key ||
    photo?.imageKey
  ) || `Tagged photo ${index + 1}`;
}

function createMusicPersonTaggedLightboxTile(photo, index = 0, show = {}) {
  const imageSrc = getMusicPersonMatchedPhotoUrl(photo) || getMusicPersonMatchedPhotoLightboxUrl(photo);
  const lightboxSrc = getMusicPersonMatchedPhotoLightboxUrl(photo) || imageSrc;
  const imageKey = getMusicPeopleText(photo?.image_key || photo?.imageKey || photo?.dedupeKey || lightboxSrc) || `tagged-photo-${index + 1}`;
  const label = getMusicPersonLightboxPhotoLabel(photo, index);
  const tile = document.createElement("button");
  tile.className = `archive-gallery-tile set-gallery-photo-tile${index === 0 ? " is-active" : ""}`;
  tile.type = "button";
  archiveAnalyticsTileIds.set(tile, { archive: "music", photo_id: photo.analyticsImageKey || photo.image_key || "", gallery_id: photo.analyticsAlbumId || photo.album_id });
  tile.dataset.galleryPhoto = "";
  tile.dataset.galleryPhotoLabel = label;
  tile.dataset.galleryKind = "image";
  tile.dataset.galleryMediaId = imageKey;
  tile.dataset.galleryLightboxId = `music-person-tagged-photo-${createMusicPeopleSlug(imageKey) || index + 1}`;
  tile.dataset.galleryLightboxSrc = lightboxSrc;
  tile.dataset.galleryBandTags = getMusicPeopleText(show.bandContext);
  tile.dataset.galleryShow = getMusicPeopleText(show.title);
  tile.dataset.galleryVenue = getMusicPeopleText(show.venue);
  tile.dataset.galleryLocation = getMusicPeopleText(show.location);
  tile.dataset.galleryDate = getMusicPersonTaggedShowDateLabel(show);
  tile.setAttribute("aria-label", label);
  tile.setAttribute("aria-pressed", String(index === 0));

  const image = document.createElement("img");
  image.className = "archive-gallery-image";
  image.alt = "";
  if (imageSrc || lightboxSrc) {
    image.dataset.galleryImageSrc = imageSrc || lightboxSrc;
  }
  applyMusicGalleryImageLoading(image, index);
  protectArchiveImage(image);
  tile.append(image);
  return tile;
}

async function openMusicPersonTaggedPhotoLightboxFromThumb(item, lightboxPhotos, photoIndex, trigger, options = {}) {
  const show = options.show || {};
  const context = getMusicPersonTaggedShowHydrationContext({ ...show,
    personId: options.personId || show.personId, personName: options.personName });
  const token = musicPersonTaggedShowHydrationToken, owner = v3RouteContext, ownerEntry = v3RouteContext.entry;
  let photos = getMusicPersonTaggedLightboxPhotos(lightboxPhotos);
  const agrees = photos => !Number.isSafeInteger(show.expectedPhotoCount) || photos.length === show.expectedPhotoCount;
  if (!show.photosComplete || !agrees(photos)) {
    const cached = getMusicPersonTaggedShowHydrationCacheEntry(context);
    if (cached?.isComplete && Array.isArray(cached.allPhotos) && agrees(cached.allPhotos)) photos = getMusicPersonTaggedLightboxPhotos(cached.allPhotos);
    else {
      if (cached?.isComplete) musicPersonTaggedShowHydrationCache.delete(getMusicPersonTaggedShowHydrationKey(context));
      if (!context.albumId || !context.personName || trigger.getAttribute("aria-busy") === "true") return;
      trigger.setAttribute("aria-busy", "true");
      const card = trigger.closest(".person-show-card");
      let status = card?.querySelector("[data-person-gallery-status]");
      if (!status && card) {
        status = document.createElement("div"); status.dataset.personGalleryStatus = "";
        status.setAttribute("role", "status"); card.append(status);
      }
      if (status) status.textContent = "Preparing the complete photo gallery…";
      try {
        const result = await requestMusicPersonTaggedShowMatchedPhotos(context, { mode: "all", priority: true, token });
        if (owner !== v3RouteContext || !isMusicPersonTaggedShowHydrationCurrent(context.personId, token) || !trigger.isConnected) return;
        if (!result?.isComplete || result.partialError || !agrees(result.matchedPhotos || [])) {
          musicPersonTaggedShowHydrationCache.delete(getMusicPersonTaggedShowHydrationKey(context));
          throw new Error("Incomplete gallery");
        }
        photos = getMusicPersonTaggedLightboxPhotos(result.matchedPhotos);
        if (status) status.replaceChildren();
        // Retain the activated source control until the shared lightbox returns.
        if (card) card.dataset.personShowHydration = "complete";
      } catch (_) {
        if (owner !== v3RouteContext || !trigger.isConnected) return;
        if (status) {
          status.textContent = "The complete gallery is unavailable. ";
          const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry gallery";
          retry.addEventListener("click", () => openMusicPersonTaggedPhotoLightboxFromThumb(item, lightboxPhotos, photoIndex, trigger, options));
          status.append(retry);
        }
        return;
      } finally { trigger.removeAttribute("aria-busy"); }
    }
  }
  if (owner !== v3RouteContext || !trigger.isConnected || !isMusicPersonTaggedShowHydrationCurrent(context.personId, token)) return;
  openMusicPersonTaggedPhotoLightbox(photos, getMusicPersonTaggedLightboxIndexForPhoto(photos, item, photoIndex), trigger, show, options.analytics, { ...options, expectedEntry: options.expectedEntry || ownerEntry });
}

let personPhotoFocusRoot = null;
let personPhotoFocusRestore = null;

function getMusicPersonPhotoFocusRoot() {
  if (personPhotoFocusRoot?.parentElement === personDetail) return personPhotoFocusRoot;
  const template = setGallery?.querySelector("[data-set-focus]");
  if (!template) return null;
  const root = template.cloneNode(true); root.hidden = true; root.dataset.personPhotoFocus = "";
  root.classList.add("person-photo-focus");
  root.querySelector("[data-set-focus-image]").replaceChildren();
  root.querySelector("[data-set-focus-status]").textContent = "";
  const range = root.querySelector("[data-set-focus-range]"); range.id = "person-photo-focus-range";
  root.querySelector("[data-set-focus-stage]").setAttribute("aria-describedby", range.id);
  const rail = document.createElement("nav"); rail.className = "person-photo-focus-thumbs"; rail.dataset.personFocusThumbs = "";
  rail.setAttribute("aria-label", "Person photographs in this collection");
  root.querySelector(".set-focus-toolbar").prepend(createMusicPersonPhotoReadoutRoot()); root.append(rail);
  personDetail.append(root); personPhotoFocusRoot = root; return root;
}

function getMusicPersonPhotoFocusInfo(photo, show) {
  const rows = [
    ["Caption", photo?.caption || photo?.Caption], ["Show", show?.title], ["Band", show?.bandContext],
    ["Venue", show?.venue], ["Location", show?.location], ["Event date", getMusicPersonTaggedShowDateLabel(show)]
  ];
  const parts = getMusicPersonArchiveDateParts(photo?.originalDateTime || photo?.original_date_time || photo?.DateTimeOriginal || photo?.date_taken);
  const date = formatMusicPersonArchiveDateParts(parts); if (date) rows.push(["Photographed", date]);
  return rows.map(([label, value]) => [label, typeof value === "string" ? value.trim() : ""])
    .filter(([label, value]) => value && !/^(pending|coming soon|unknown|(?:venue|location|show|band|date) pending)$/i.test(value)
      && (label !== "Show" || !/^(Tagged Show \d+|Tagged Archive Photos)$/i.test(value)));
}

function createMusicPersonPhotoReadoutRoot() {
  const root = document.createElement("section"); root.className = "person-photo-readout"; root.dataset.personFocusReadout = "";
  root.setAttribute("aria-label", "Photograph archive readout");
  const button = (hook, label, text) => {
    const node = document.createElement("button"); node.type = "button"; node.dataset[hook] = "";
    node.setAttribute("aria-label", label); node.textContent = text; return node;
  };
  const previous = button("personReadoutPrevious", "Previous photograph field", "‹");
  const next = button("personReadoutNext", "Next photograph field", "›");
  const play = button("personReadoutPlay", "Pause automatic photograph readout", "Ⅱ"); play.className = "set-readout-play";
  const text = document.createElement("div"); text.className = "set-readout-text"; text.dataset.personReadoutText = "";
  text.setAttribute("aria-live", "polite"); text.setAttribute("aria-atomic", "true");
  const label = document.createElement("span"); label.className = "set-readout-label"; label.dataset.personReadoutLabel = "";
  const value = document.createElement("div"); value.className = "set-readout-value"; value.dataset.personReadoutValue = "";
  value.tabIndex = 0; value.setAttribute("role", "region"); text.append(label, value);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.classList.add("set-readout-mask"); svg.setAttribute("aria-hidden", "true");
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs"), mask = document.createElementNS("http://www.w3.org/2000/svg", "clipPath");
  mask.id = "person-photo-readout-pixels"; mask.setAttribute("clipPathUnits", "objectBoundingBox"); defs.append(mask); svg.append(defs);
  root.append(previous, text, next, play, svg); return root;
}

function alignMusicPersonPhotoFocusThumbs(rail, index) {
  const active = rail?.children[index]; if (!active) return;
  const max = Math.max(0, rail.scrollWidth - rail.clientWidth);
  const target = max > 1 ? rail.scrollLeft + active.getBoundingClientRect().left - rail.getBoundingClientRect().left
    - (rail.clientWidth - active.offsetWidth) / 2 : 0;
  rail.scrollTo({ left: Math.max(0, Math.min(max, target)), behavior: "instant" });
}

function createMusicPersonPhotoReadout(session, listen, restored = null) {
  const root = session.root.querySelector("[data-person-focus-readout]");
  const text = root.querySelector("[data-person-readout-text]"), label = root.querySelector("[data-person-readout-label]");
  const value = root.querySelector("[data-person-readout-value]"), previous = root.querySelector("[data-person-readout-previous]");
  const next = root.querySelector("[data-person-readout-next]"), play = root.querySelector("[data-person-readout-play]");
  const state = { key: null, rows: [], index: 0, shown: -1, timer: 0, transition: null, disposed: false,
    paused: reducedMotion.matches || restored?.paused === true, manualUntil: 0, interacting: false };
  const pixels = createMusicReadoutPixels(root.querySelector("clipPath"));
  const current = () => !state.disposed && isMusicPhotoFocusCurrent(session) && !session.root.hidden;
  const clearCycle = () => { clearTimeout(state.timer); state.timer = 0; };
  const render = () => {
    if (!state.rows.length) return;
    const [name, contents] = state.rows[state.index]; label.textContent = name; value.textContent = contents;
    value.title = contents; value.setAttribute("aria-label", name + ": " + contents);
    value.classList.toggle("is-notes", name === "Notes" || name === "Caption"); root.dataset.field = String(state.index);
    if (state.shown !== state.index) value.scrollTop = value.scrollLeft = 0;
    state.shown = state.index;
    previous.setAttribute("aria-label", "Previous photograph field; current field: " + name);
    next.setAttribute("aria-label", "Next photograph field; current field: " + name);
  };
  const settle = () => {
    const transition = state.transition; state.transition = null;
    if (transition) { clearTimeout(transition.deadline); transition.animations.forEach(animation => animation.cancel()); }
    text.removeAttribute("data-pixel-transition"); text.removeAttribute("aria-busy"); render();
  };
  const schedule = () => {
    clearCycle(); play.textContent = state.paused ? "▶" : "Ⅱ";
    play.setAttribute("aria-label", state.paused ? "Resume automatic photograph readout" : "Pause automatic photograph readout");
    play.setAttribute("aria-pressed", String(state.paused));
    if (!current() || state.rows.length < 2 || state.paused || document.hidden || !document.hasFocus()
      || state.interacting || (value.classList.contains("is-notes") && document.activeElement === value)) return;
    const longNotes = ["Caption", "Notes"].includes(state.rows[state.index]?.[0]) && value.scrollHeight > value.clientHeight + 1;
    const interval = longNotes ? Math.min(15000, Math.max(5000, value.textContent.length * 35)) : 1500;
    state.timer = setTimeout(() => {
      state.timer = 0; if (!current() || document.hidden || !document.hasFocus()) return;
      move(1, true); schedule();
    }, Math.max(interval, state.manualUntil - Date.now()));
  };
  const interaction = () => { state.manualUntil = Date.now() + 5000; schedule(); };
  const afterMove = automatic => {
    if (!automatic || (value.classList.contains("is-notes") && value.scrollHeight > value.clientHeight + 1)) schedule();
  };
  const move = async (direction, automatic = false) => {
    if (!current() || state.rows.length < 2) return;
    state.index = (state.index + direction + state.rows.length) % state.rows.length;
    text.setAttribute("aria-live", automatic ? "off" : "polite"); if (!automatic) interaction();
    if (state.transition) { if (state.transition.phase === "in") render(); return; }
    if (reducedMotion.matches || document.hidden || !pixels[0]?.animate) { render(); afterMove(automatic); return; }
    const transition = { animations: [], phase: "out", deadline: 0 }; state.transition = transition;
    text.setAttribute("aria-busy", "true");
    transition.deadline = setTimeout(() => { if (state.transition === transition) { settle(); afterMove(automatic); } }, 400);
    const phase = async entering => {
      transition.phase = entering ? "in" : "out"; text.dataset.pixelTransition = transition.phase;
      transition.animations = animateMusicReadoutPixels(pixels, entering);
      await Promise.all(transition.animations.map(animation => animation.finished));
    };
    try {
      await phase(false); if (state.transition !== transition || !current()) return;
      const outgoing = transition.animations; render(); const incoming = phase(true); outgoing.forEach(animation => animation.cancel());
      await incoming; if (state.transition === transition) { settle(); afterMove(automatic); }
    } catch { if (state.transition === transition) { settle(); afterMove(automatic); } }
  };
  listen(previous, "click", () => move(-1)); listen(next, "click", () => move(1));
  listen(play, "click", () => { state.paused = !state.paused; state.manualUntil = 0; schedule(); });
  listen(root, "keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.stopPropagation();
    if (event.target.closest("button")) { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); }
  });
  for (const type of ["wheel", "scroll", "keydown", "focusin", "focusout"]) listen(value, type, interaction);
  listen(value, "pointerdown", () => { state.interacting = true; interaction(); });
  for (const type of ["pointerup", "pointercancel"]) listen(window, type, () => {
    if (state.interacting) { state.interacting = false; interaction(); }
  });
  listen(reducedMotion, "change", () => { if (reducedMotion.matches) { state.paused = true; settle(); } schedule(); });
  listen(document, "visibilitychange", () => { if (document.hidden) { state.interacting = false; settle(); } schedule(); });
  listen(window, "blur", () => { clearCycle(); state.interacting = false; settle(); });
  listen(window, "focus", schedule);
  return {
    update(key, rows) {
      if (!current()) return;
      if (state.key !== key) {
        clearCycle(); settle(); state.rows = rows; state.index = state.key === null && Number.isSafeInteger(restored?.index)
          ? Math.max(0, Math.min(rows.length - 1, restored.index)) : 0;
        state.key = key; state.shown = -1; state.manualUntil = 0; state.interacting = false;
      } else {
        if (state.transition && state.index >= rows.length) settle();
        state.rows = rows; state.index = Math.max(0, Math.min(state.index, rows.length - 1));
      }
      root.hidden = !rows.length; previous.disabled = next.disabled = play.disabled = rows.length < 2;
      render(); schedule();
    },
    capture: () => ({ index: state.index, paused: state.paused }),
    dispose() { state.disposed = true; clearCycle(); settle(); }
  };
}

function readMusicPersonSourceGeometry(value, person) {
  if (typeof person !== "string" || !person || !value || value.v !== 1 || value.p !== person || value.status !== "measured" || !Array.isArray(value.g)) return null;
  if (JSON.stringify(value).length > 16000) return null;
  const rows = new Map(), dimension = number => Number.isSafeInteger(number) && number > 0 && number <= 65535;
  for (const group of value.g) {
    if (!Array.isArray(group) || group.length !== 4) return null;
    const [show, album, prefix, photos] = group;
    if (![show, album].every(key => typeof key === "string" && key.length > 0 && key.length <= 300)
      || typeof prefix !== "string" || prefix.length > 4096 || !Array.isArray(photos)) return null;
    for (const photo of photos) {
      if (!Array.isArray(photo) || photo.length !== 4) return null;
      const [key, suffix, width, height] = photo;
      if (typeof suffix !== "string") return null;
      const asset = prefix + suffix;
      if (typeof key !== "string" || !key.startsWith("id:") || key.length <= 3 || key.length > 600 || typeof suffix !== "string"
        || asset.length > 4096 || !/^https?:\/\//i.test(asset) || !dimension(width) || !dimension(height)) return null;
      const identity = JSON.stringify([show, album, key, asset]);
      if (rows.has(identity)) return null;
      rows.set(identity, { show, album, key, asset, width, height });
    }
  }
  return rows;
}

function getMusicPersonSourceGeometryTargets() {
  return [...personDetail.querySelectorAll(".person-show-tagged-thumb")].map(node => {
    const image = node.querySelector("img"), card = node.closest(".person-show-card");
    return { node, image, show: card?.dataset.personShowId || "", album: card?.dataset.personShowAlbumId || "",
      key: node.dataset.personLegacyPhotoKey || "", asset: image?.currentSrc || image?.src || "" };
  }).filter(target => target.image);
}

function captureMusicPersonSourceGeometry(person, previous = null) {
  const known = readMusicPersonSourceGeometry(previous, person), groups = new Map();
  const dimension = number => Number.isSafeInteger(number) && number > 0 && number <= 65535;
  let unavailable = false;
  const targets = getMusicPersonSourceGeometryTargets();
  if (previous?.v === 1 && previous.p === person && previous.status === "budget"
    && targets.some(target => !target.image.complete || !target.image.naturalWidth || !target.image.naturalHeight)) return { v: 1, p: person, status: "budget", g: [] };
  targets.forEach(target => {
    const identity = JSON.stringify([target.show, target.album, target.key, target.asset]), prior = known?.get(identity);
    const loaded = target.image.complete && target.image.naturalWidth > 0 && target.image.naturalHeight > 0;
    if (!loaded && !prior) return;
    const width = loaded ? target.image.naturalWidth : prior.width, height = loaded ? target.image.naturalHeight : prior.height;
    if (!target.key.startsWith("id:") || !target.show || !target.album || !/^https?:\/\//i.test(target.asset)
      || !dimension(width) || !dimension(height)) { unavailable = true; return; }
    const groupKey = JSON.stringify([target.show, target.album]);
    if (!groups.has(groupKey)) groups.set(groupKey, { show: target.show, album: target.album, rows: [] });
    const rows = groups.get(groupKey).rows;
    if (!rows.some(row => row.key === target.key && row.asset === target.asset)) rows.push({ ...target, width, height });
  });
  if (unavailable) return { v: 1, p: person, status: "unavailable", g: [] };
  const g = [...groups.values()].map(group => {
    let prefix = group.rows[0].asset;
    group.rows.slice(1).forEach(row => { while (prefix && !row.asset.startsWith(prefix)) prefix = prefix.slice(0, -1); });
    return [group.show, group.album, prefix, group.rows.map(row => [row.key, row.asset.slice(prefix.length), row.width, row.height])];
  });
  const result = { v: 1, p: person, status: "measured", g };
  return JSON.stringify(result).length <= 16000 ? result : { v: 1, p: person, status: "budget", g: [] };
}

function applyMusicPersonSourceGeometry(value, person) {
  const rows = readMusicPersonSourceGeometry(value, person);
  if (!rows) return { status: value?.status === "budget" ? "budget" : "unavailable", applied: 0 };
  let applied = 0;
  getMusicPersonSourceGeometryTargets().forEach(target => {
    const row = rows.get(JSON.stringify([target.show, target.album, target.key, target.asset]));
    if (!row) return;
    const loaded = target.image.complete && target.image.naturalWidth > 0 && target.image.naturalHeight > 0;
    const current = loaded && Number.isSafeInteger(target.image.naturalWidth) && target.image.naturalWidth <= 65535
      && Number.isSafeInteger(target.image.naturalHeight) && target.image.naturalHeight <= 65535;
    if (loaded && !current) return;
    target.image.setAttribute("width", String(current ? target.image.naturalWidth : row.width));
    target.image.setAttribute("height", String(current ? target.image.naturalHeight : row.height)); applied++;
  });
  return { status: applied === rows.size ? "matched" : "mismatch", applied };
}

function fitMusicPersonSourceGeometrySnapshot(ui) {
  const focus = ui?.photoFocus;
  if (!focus?.geometry) return ui;
  const size = () => JSON.stringify({ version: V3_RESUME_VERSION, entry: v3RouteContext.entry, url: v3RouteContext.url,
    ui, scroll: captureV3Scroll() }).length;
  if (size() <= 16000) return ui;
  focus.geometry = { v: 1, p: focus.person, status: "budget", g: [] };
  if (personPhotoFocusSession) personPhotoFocusSession.sourceGeometryStatus = "budget";
  if (size() > 16000) delete focus.geometry;
  return ui;
}

function captureMusicPersonPhotoFocusState() {
  const s = personPhotoFocusSession;
  if (!s || s.context !== v3RouteContext) return null;
  return { open: true, show: s.showId, album: s.albumId, person: s.personKey,
    photo: s.entries[s.index]?.key || "", trigger: s.trigger?.id || "",
    top: s.scrollTop, left: s.scrollLeft, rail: s.root.querySelector("[data-person-focus-thumbs]")?.scrollLeft || 0,
    readout: s.readout?.capture(), geometry: captureMusicPersonSourceGeometry(s.personKey, s.sourceGeometry) };
}

function adoptMusicPersonPhotoFocusEntry(entry) {
  if (getRouteFromUrl().name !== "person-detail") return;
  const key = JSON.stringify([entry || "", personDetail.querySelector("[data-person-signature]")?.dataset.signatureId || personDetail.dataset.personIdentity]);
  const motion = musicPersonIdentityMotion, previous = motion?.entryKey;
  if (motion && previous) {
    if (musicPersonIdentityRevealVisits.has(previous)) musicPersonIdentityRevealVisits.add(key);
    if (musicPersonResonanceRevealVisits.has(previous)) musicPersonResonanceRevealVisits.add(key);
    if (musicPersonLegacyRevealVisits.has(previous)) musicPersonLegacyRevealVisits.set(key, musicPersonLegacyRevealVisits.get(previous));
    motion.entryKey = key;
  }
  personDetail.dataset.personEntry = entry;
  personDetail.querySelectorAll(".person-legacy-show").forEach(group => {
    if (group._personGalleryState) group._personGalleryState.entry = entry;
    if (group._personLegacyExpansion) group._personLegacyExpansion.entry = entry;
  });
}

function closeMusicPersonPhotoFocus(restore = true) {
  if (restore && backShellLocalDrilldown("music-person-focus")) return;
  if (personPhotoFocusSession) closeMusicPhotoFocus(personPhotoFocusSession, restore);
}

function restoreMusicPersonPhotoFocusHistory(open, ui = {}) {
  if (!open) { closeMusicPhotoFocus(personPhotoFocusSession, true); personPhotoFocusRestore = null; return true; }
  const value = ui.photoFocus;
  if (!value || typeof value !== "object" || Array.isArray(value)) return true;
  const valid = ["show", "album", "person", "photo", "trigger"].every(key => typeof value[key] === "string" && value[key].length <= 1500);
  if (!valid || !value.photo || value.person !== personDetail.querySelector("[data-person-signature]")?.dataset.signatureId) return true;
  const existing = personPhotoFocusSession;
  if (existing && isMusicPhotoFocusCurrent(existing) && existing.personKey === value.person && existing.showId === value.show && existing.albumId === value.album) {
    const position = existing.entries.findIndex(entry => entry.key === value.photo);
    if (position < 0) { closeMusicPhotoFocus(existing, true); return true; }
    if (position !== existing.index) selectMusicPhotoFocusPhoto(position);
    return true;
  }
  if (existing) closeMusicPhotoFocus(existing, false);
  const context = v3RouteContext, entry = context.entry, key = value.show + "|" + value.album + "|" + value.photo;
  if (personPhotoFocusRestore?.context === context && personPhotoFocusRestore.entry === entry && personPhotoFocusRestore.key === key)
    return !personPhotoFocusRestore.pending;
  const card = [...personDetail.querySelectorAll(".person-show-card")].find(node => node.dataset.personShowId === value.show && node.dataset.personShowAlbumId === value.album);
  const show = card?._personShowData;
  const trigger = document.getElementById(value.trigger) || card?.querySelector(".person-show-tagged-thumb");
  if (!show || !trigger || !card.contains(trigger)) return true;
  const photos = Array.isArray(show.thumbnails) ? show.thumbnails : [], item = photos[0];
  if (!item) return true;
  const state = { context, entry, key, pending: true }; personPhotoFocusRestore = state;
  openMusicPersonTaggedPhotoLightboxFromThumb(item, getMusicPersonTaggedLightboxPhotos(photos), 0, trigger, {
    personId: card.dataset.personId, personName: card.dataset.personName, show, history: false, expectedEntry: entry, restoredFocus: value
  }).finally(() => {
    state.pending = false;
    if (personPhotoFocusRestore === state && v3RouteContext === context && context.entry === entry) v3ResumeWake?.();
  });
  return false;
}

function openMusicPersonTaggedPhotoLightbox(photos, photoIndex, trigger, show, analytics = null, options = {}) {
  const collection = getMusicPersonTaggedLightboxPhotos(photos);
  if (!collection.length || musicPhotoFocusSession || getRouteFromUrl().name !== "person-detail"
    || (options.expectedEntry && options.expectedEntry !== v3RouteContext.entry) || (v3RouteContext.pending && options.history !== false)) return;
  const card = trigger?.closest(".person-show-card"), root = getMusicPersonPhotoFocusRoot();
  if (!card || !root || !card.contains(trigger)) return;
  const personKey = personDetail.querySelector("[data-person-signature]")?.dataset.signatureId || "";
  const token = musicPersonTaggedShowHydrationToken, context = v3RouteContext;
  const entries = collection.map((photo, index) => {
    const tile = createMusicPersonTaggedLightboxTile(photo, index, show), key = getMusicPersonTaggedPhotoIdentity(photo);
    return { photo, tile, key, sources: [getMusicPersonMatchedPhotoLightboxUrl(photo), getMusicPersonMatchedPhotoUrl(photo)],
      alt: getMusicPeopleText(photo.caption || photo.Caption) || "Person archive photograph",
      preview: () => index === photoIndex ? trigger.querySelector("img") : null };
  });
  let index = Math.max(0, Math.min(Number(photoIndex) || 0, entries.length - 1));
  const restored = options.restoredFocus;
  if (restored) {
    const found = entries.findIndex(entry => entry.key === restored.photo);
    if (found < 0) {
      let status = card.querySelector("[data-person-gallery-status]");
      if (!status) { status = document.createElement("p"); status.dataset.personGalleryStatus = ""; status.setAttribute("role", "status"); card.append(status); }
      status.textContent = "The saved photograph is unavailable in this collection."; return;
    }
    index = found;
  }
  const sourceGeometry = restored?.geometry;
  const geometryResult = sourceGeometry ? applyMusicPersonSourceGeometry(sourceGeometry, personKey) : { status: "missing", applied: 0 };
  personDetail.querySelectorAll(".person-legacy-show").forEach(group => { if (group._personLegacyExpansion) settleMusicPersonLegacyExpansion(group); });
  if (options.history !== false && !pushShellLocalDrilldown("music-person-focus")) return;
  const sourceCurrent = s => s.context === v3RouteContext && getRouteFromUrl().name === "person-detail"
    && personDetail.querySelector("[data-person-signature]")?.dataset.signatureId === s.personKey
    && musicPersonTaggedShowHydrationToken === token && s.trigger.isConnected;
  const owner = {
    root, scroller: personDetail, entries, trigger, collectionLabel: "person photographs",
    state: { personKey, showId: card.dataset.personShowId, albumId: card.dataset.personShowAlbumId, sourceGeometry, sourceGeometryStatus: geometryResult.status },
    siblings: Array.from(personDetail.children).filter(node => node !== root), current: sourceCurrent, restoreAllowed: sourceCurrent,
    contains: () => card.isConnected && card.dataset.personShowId === show.showId && card.dataset.personShowAlbumId === show.albumId,
    selectedKey: s => s.entries[s.index]?.key, select() {},
    closeLabel: "Return to Legacy", range: collection.length + " person photographs",
    opened: s => {
      personPhotoFocusSession = s; personDetail.classList.add("is-person-photo-focus");
      if (restored) { s.scrollTop = v3Number(restored.top); s.scrollLeft = v3Number(restored.left); }
      personDetail.scrollTo({ top: 0, left: 0, behavior: "instant" });
    },
    closed: (s, restore) => {
      s.readout?.dispose(); s.railObserver?.disconnect();
      personDetail.classList.remove("is-person-photo-focus");
      if (restore) {
        s.scroller.scrollTo({ top: s.scrollTop, left: s.scrollLeft, behavior: "instant" });
        if (s.trigger?.isConnected && !s.trigger.closest("[hidden],[inert]")) s.trigger.focus({ preventScroll: true });
      }
    },
    requestClose: () => closeMusicPersonPhotoFocus(),
    setup: (s, listen) => {
      const rail = root.querySelector("[data-person-focus-thumbs]"); rail.replaceChildren();
      entries.forEach((entry, position) => {
        const button = document.createElement("button"); button.type = "button"; button.dataset.personFocusThumb = String(position);
        button.setAttribute("aria-label", "View photograph " + (position + 1) + " of " + entries.length);
        const image = document.createElement("img"); image.alt = ""; applyMusicGalleryImageLoading(image, position);
        image.src = getMusicPersonMatchedPhotoUrl(entry.photo); protectArchiveImage(image); button.append(image);
        listen(button, "click", event => selectMusicPhotoFocusPhoto(position, beginArchiveAnalytics(event, "thumbnail")));
        rail.append(button);
      });
      if (restored) rail.scrollLeft = v3Number(restored.rail);
      s.readout = createMusicPersonPhotoReadout(s, listen, restored?.readout);
      const align = () => { if (isMusicPhotoFocusCurrent(s)) alignMusicPersonPhotoFocusThumbs(rail, s.index); };
      if (typeof ResizeObserver === "function") { s.railObserver = new ResizeObserver(align); s.railObserver.observe(rail); }
      else listen(window, "resize", align);
    },
    render: (s, entry, position) => {
      const rail = root.querySelector("[data-person-focus-thumbs]");
      rail.querySelectorAll("button").forEach((button, buttonIndex) => {
        button.setAttribute("aria-current", String(buttonIndex === position)); button.classList.toggle("is-active", buttonIndex === position);
      });
      alignMusicPersonPhotoFocusThumbs(rail, position);
      s.readout.update(entry.key, getMusicPersonPhotoFocusInfo(entry.photo, show));
    }
  };
  openMusicPhotoFocus(owner, index, analytics);
  checkpointV3Resume();
}

function createMusicPersonTaggedThumb(item, options = {}) {
  const lightboxPhotos = getMusicPersonTaggedLightboxPhotos(options.lightboxPhotos);
  const lightboxIndex = lightboxPhotos.indexOf(item);
  const canOpenLightbox = lightboxIndex >= 0;
  const thumb = document.createElement(canOpenLightbox ? "button" : "span");
  thumb.className = "person-show-tagged-thumb";
  thumb.id = "person-photo-" + encodeURIComponent([options.personId, options.show?.showId, options.show?.albumId, getMusicPersonTaggedPhotoIdentity(item)].join("|"));
  if (canOpenLightbox) {
    thumb.type = "button";
    thumb.setAttribute(
      "aria-label",
      `Open ${getMusicPeopleText(options.show?.title) || "tagged show"} tagged photo ${lightboxIndex + 1} of ${lightboxPhotos.length}`
    );
    thumb.addEventListener("click", (event) => {
      event.stopPropagation();
      const current = thumb.closest(".person-show-card")?._personShowData || options.show;
      openMusicPersonTaggedPhotoLightboxFromThumb(item, current?.photosComplete ? current.thumbnails : lightboxPhotos, lightboxIndex, thumb, { ...options, show: current, analytics: beginArchiveAnalytics(event) });
    });
  }

  const imageUrl = getMusicPersonMatchedPhotoUrl(item);
  if (imageUrl) {
    const image = document.createElement("img");
    image.alt = getMusicPeopleText(item?.caption) || "Tagged archive photo";
    applyMusicGalleryImageLoading(image, lightboxIndex >= 0 ? lightboxIndex : 0);
    if (options.lazy) { image.loading = "lazy"; image.decoding = "async"; }
    image.src = imageUrl;
    thumb.append(image);
    return thumb;
  }

  thumb.textContent = getMusicPeopleText(item) || "Photo";
  return thumb;
}

function getMusicPersonCaptionNameParts(photo) {
  return getMusicPeopleText(photo?.caption || photo?.Caption)
    .split(";")
    .map((name) => name.trim())
    .filter(Boolean);
}

function doesMusicPersonCaptionMatch(photo, personName) {
  const normalizedPersonName = getMusicPeopleText(personName).toLowerCase();
  if (!normalizedPersonName) {
    return false;
  }
  return getMusicPersonCaptionNameParts(photo)
    .some((name) => name.toLowerCase() === normalizedPersonName);
}

function getMusicPersonShowCardById(showId) {
  const normalizedShowId = getMusicPeopleText(showId);
  if (!personDetail || !normalizedShowId) {
    return null;
  }
  return Array.from(personDetail.querySelectorAll(".person-show-card"))
    .find((card) => getMusicPeopleText(card.dataset.personShowId) === normalizedShowId) || null;
}

function updateMusicPersonShowCardThumbnails(card, thumbnails, options = {}) {
  const thumbGrid = card?.querySelector(".person-show-tagged-thumbs");
  if (!thumbGrid || !Array.isArray(thumbnails) || thumbnails.length === 0) {
    return;
  }

  const group = card.closest(".person-legacy-show");
  if (group) {
    const show = card._personShowData || {};
    if (options.isComplete && !isMusicPersonCompletePhotoCollection(thumbnails, show)) return;
    card._personPhotoCollection = { photos: thumbnails, complete: !!options.isComplete };
    card.dataset.personShowHydration = options.isComplete ? "complete" : "ready";
    renderMusicPersonLegacyPreview(group);
    return;
  }
  const show = {
    personId: getMusicPeopleText(card.dataset.personId),
    albumId: getMusicPeopleText(card.dataset.personShowAlbumId),
    showId: getMusicPeopleText(card.dataset.personShowId),
    title: getMusicPeopleText(card.dataset.personShowTitle),
    venue: getMusicPeopleText(card.dataset.personShowVenue),
    location: getMusicPeopleText(card.dataset.personShowLocation),
    bandContext: getMusicPeopleText(card.dataset.personShowBandContext),
    date: {
      month: getMusicPeopleText(card.dataset.personShowDateMonth),
      day: getMusicPeopleText(card.dataset.personShowDateDay),
      year: getMusicPeopleText(card.dataset.personShowDateYear),
    },
  };
  const lightboxPhotos = getMusicPersonTaggedLightboxPhotos(thumbnails);
  const previewThumbnails = thumbnails.slice(0, MUSIC_PERSON_TAGGED_SHOW_PREVIEW_LIMIT);
  const fragment = document.createDocumentFragment();
  previewThumbnails.forEach((thumbnail) => {
    fragment.append(createMusicPersonTaggedThumb(thumbnail, {
      lightboxPhotos,
      personId: show.personId,
      personName: getMusicPeopleText(card.dataset.personName),
      show,
    }));
  });
  thumbGrid.replaceChildren(fragment);
  card.dataset.personShowHydration = options.isComplete ? "complete" : "ready";

  const count = card.querySelector(".person-show-count");
  if (count && options.updateCount !== false) {
    count.textContent = options.countLabel || formatMusicPeopleCount(thumbnails.length, "Tagged Photo");
  }
}

function getMusicPersonTaggedPhotoIdentity(photo) {
  return getMusicPeopleText(
    photo?.dedupeKey ||
    photo?.imageKey ||
    photo?.image_key ||
    photo?.large_url ||
    photo?.largeUrl ||
    photo?.medium_url ||
    photo?.mediumUrl ||
    photo?.small_url ||
    photo?.smallUrl ||
    photo?.thumbnail_url ||
    photo?.thumbnailUrl ||
    photo?.imageSrc
  );
}

function getMusicPersonTaggedLightboxIndexForPhoto(photos, targetPhoto, fallbackIndex = 0) {
  const targetIdentity = getMusicPersonTaggedPhotoIdentity(targetPhoto);
  if (targetIdentity) {
    const matchedIndex = (Array.isArray(photos) ? photos : [])
      .findIndex((photo) => getMusicPersonTaggedPhotoIdentity(photo) === targetIdentity);
    if (matchedIndex >= 0) {
      return matchedIndex;
    }
  }
  return Math.max(0, Number.parseInt(fallbackIndex, 10) || 0);
}

function getMusicPersonTaggedShowHydrationKey(context = {}) {
  const personId = normalizeMusicPersonId(context.personId);
  const personName = getMusicPeopleText(context.personName).toLowerCase();
  const showId = getMusicPeopleText(context.showId);
  const albumId = getMusicPeopleText(context.albumId);
  return personId && personName && albumId
    ? [personId, personName, showId || "show", albumId].join("::")
    : "";
}

function getMusicPersonTaggedShowHydrationCacheEntry(context = {}) {
  const cacheKey = getMusicPersonTaggedShowHydrationKey(context);
  return cacheKey ? musicPersonTaggedShowHydrationCache.get(cacheKey) || null : null;
}

function getMusicPersonTaggedShowCachedLightboxPhotos(context = {}) {
  const cached = getMusicPersonTaggedShowHydrationCacheEntry(context);
  const cachedPhotos = Array.isArray(cached?.allPhotos) && cached.allPhotos.length > 0
    ? cached.allPhotos
    : cached?.isComplete && Array.isArray(cached?.previewPhotos)
      ? cached.previewPhotos
      : [];
  return getMusicPersonTaggedLightboxPhotos(cachedPhotos);
}

function getMusicPersonTaggedShowHydrationContext(source = {}) {
  if (source?.dataset) {
    return {
      personId: getMusicPeopleText(source.dataset.personId),
      personName: getMusicPeopleText(source.dataset.personName),
      showId: getMusicPeopleText(source.dataset.personShowId),
      albumId: getMusicPeopleText(source.dataset.personShowAlbumId),
    };
  }
  return {
    personId: getMusicPeopleText(source.personId),
    personName: getMusicPeopleText(source.personName),
    showId: getMusicPeopleText(source.showId || source.show_id),
    albumId: getMusicPersonTaggedShowAlbumId(source),
  };
}

function isMusicPersonTaggedShowHydrationCurrent(personId, token = musicPersonTaggedShowHydrationToken) {
  const route = typeof getRouteFromUrl === "function" ? getRouteFromUrl() : null;
  return token === musicPersonTaggedShowHydrationToken &&
    route?.name === "person-detail" &&
    normalizeMusicPersonId(route.personId) === normalizeMusicPersonId(personId);
}

function enqueueMusicPersonTaggedShowHydration(task, options = {}) {
  return new Promise((resolve, reject) => {
    const job = { task, resolve, reject };
    if (options.priority) {
      musicPersonTaggedShowHydrationQueue.unshift(job);
    } else {
      musicPersonTaggedShowHydrationQueue.push(job);
    }
    runMusicPersonTaggedShowHydrationQueue();
  });
}

function runMusicPersonTaggedShowHydrationQueue() {
  while (
    musicPersonTaggedShowHydrationActiveCount < MUSIC_PERSON_TAGGED_SHOW_HYDRATION_CONCURRENCY &&
    musicPersonTaggedShowHydrationQueue.length > 0
  ) {
    const job = musicPersonTaggedShowHydrationQueue.shift();
    musicPersonTaggedShowHydrationActiveCount += 1;
    Promise.resolve()
      .then(job.task)
      .then(job.resolve, job.reject)
      .finally(() => {
        musicPersonTaggedShowHydrationActiveCount = Math.max(0, musicPersonTaggedShowHydrationActiveCount - 1);
        runMusicPersonTaggedShowHydrationQueue();
      });
  }
}

async function requestMusicPersonTaggedShowMatchedPhotos(context, options = {}) {
  const mode = options.mode === "all" ? "all" : "preview";
  const targetLimit = mode === "all" ? Number.POSITIVE_INFINITY : MUSIC_PERSON_TAGGED_SHOW_PREVIEW_LIMIT;
  const cacheKey = getMusicPersonTaggedShowHydrationKey(context);
  const requestKey = `${cacheKey}:${mode}`;
  const cached = cacheKey ? musicPersonTaggedShowHydrationCache.get(cacheKey) : null;
  if (!cacheKey || typeof fetch !== "function") {
    return { isComplete: false, matchedPhotos: [], partialError: true };
  }
  if (mode === "preview" && cached?.previewPhotos) {
    return {
      isComplete: Boolean(cached.isComplete),
      matchedPhotos: cached.previewPhotos,
      partialError: Boolean(cached.partialError),
      reachedPreviewLimit: Boolean(cached.reachedPreviewLimit),
    };
  }
  if (mode === "all" && cached?.isComplete && Array.isArray(cached?.allPhotos)) {
    return {
      isComplete: Boolean(cached.isComplete),
      matchedPhotos: cached.allPhotos,
      partialError: Boolean(cached.partialError),
      reachedPreviewLimit: false,
    };
  }
  if (musicPersonTaggedShowHydrationRequests.has(requestKey)) {
    return musicPersonTaggedShowHydrationRequests.get(requestKey);
  }

  const request = enqueueMusicPersonTaggedShowHydration(async () => {
    const token = options.token || musicPersonTaggedShowHydrationToken;
    if (!isMusicPersonTaggedShowHydrationCurrent(context.personId, token) && !options.allowStaleCache) {
      return { isComplete: false, matchedPhotos: [], partialError: false, stale: true };
    }

    const matchedPhotos = [];
    const seenKeys = new Set();
    let start = 1;
    let hasMore = true;
    let partialError = false;
    let reachedPreviewLimit = false;

    for (let pageIndex = 0; pageIndex < MUSIC_SMUGMUG_ALBUM_PHOTOS_MAX_PAGES && hasMore; pageIndex += 1) {
      if (!isMusicPersonTaggedShowHydrationCurrent(context.personId, token) && !options.allowStaleCache) {
        return { isComplete: false, matchedPhotos, partialError, stale: true };
      }

      let page;
      try {
        page = await requestMusicSmugmugAlbumPhotosPage(context.albumId, MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT, start);
      } catch (error) {
        partialError = true;
        break;
      }

      const pagePhotos = getUniqueMusicAlbumPhotos(Array.isArray(page?.photos) ? page.photos : [])
        .filter((photo) => doesMusicPersonCaptionMatch(photo, context.personName));
      pagePhotos.forEach((photo) => {
        const identity = getMusicPersonTaggedPhotoIdentity(photo);
        if (!identity || seenKeys.has(identity)) {
          return;
        }
        seenKeys.add(identity);
        matchedPhotos.push(photo);
      });

      hasMore = Boolean(page?.hasMore);
      if (mode !== "all" && matchedPhotos.length >= targetLimit) {
        reachedPreviewLimit = true;
        break;
      }
      if (!hasMore) {
        break;
      }
      if (!page?.nextStart || page.nextStart <= start) {
        partialError = true;
        break;
      }
      start = page.nextStart;
    }

    if (hasMore && mode === "all") {
      partialError = true;
    }

    const sortedPhotos = getUniqueMusicAlbumPhotos(matchedPhotos)
      .sort(compareMusicPersonMatchedPhotosByOriginalDate);
    const isComplete = !partialError && !hasMore && !reachedPreviewLimit;
    const nextCache = {
      ...(musicPersonTaggedShowHydrationCache.get(cacheKey) || {}),
      partialError,
    };
    if (mode === "all" || isComplete) {
      nextCache.allPhotos = sortedPhotos;
      nextCache.previewPhotos = sortedPhotos;
      nextCache.isComplete = isComplete;
      nextCache.reachedPreviewLimit = false;
    } else {
      nextCache.previewPhotos = sortedPhotos;
      nextCache.isComplete = false;
      nextCache.reachedPreviewLimit = reachedPreviewLimit;
    }
    if (!partialError || sortedPhotos.length > 0) {
      musicPersonTaggedShowHydrationCache.set(cacheKey, nextCache);
    }

    return {
      isComplete: Boolean(nextCache.isComplete),
      matchedPhotos: sortedPhotos,
      partialError,
      reachedPreviewLimit,
    };
  }, options).finally(() => {
    musicPersonTaggedShowHydrationRequests.delete(requestKey);
  });

  musicPersonTaggedShowHydrationRequests.set(requestKey, request);
  return request;
}

function setMusicPersonShowCardTaggedPhotoState(card, stateName, text) {
  const thumbGrid = card?.querySelector(".person-show-tagged-thumbs");
  if (!thumbGrid) {
    return;
  }
  thumbGrid.replaceChildren(createMusicPersonTaggedPhotoState(stateName, text));
  card.dataset.personShowHydration = stateName === "loading" ? "loading" : stateName;
}

function applyMusicPersonShowCardHydrationResult(card, result, options = {}) {
  if (!card?.isConnected || result?.stale) {
    return;
  }
  const personId = card.dataset.personId;
  if (!isMusicPersonTaggedShowHydrationCurrent(personId, options.token)) {
    return;
  }
  const matchedPhotos = Array.isArray(result?.matchedPhotos) ? result.matchedPhotos : [];
  if (matchedPhotos.length > 0) {
    updateMusicPersonShowCardThumbnails(card, matchedPhotos, {
      isComplete: Boolean(result?.isComplete),
      updateCount: Boolean(result?.isComplete),
    });
    return;
  }
  if (result?.partialError) {
    setMusicPersonShowCardTaggedPhotoState(card, "error", "Tagged photos could not be loaded.");
    return;
  }
  setMusicPersonShowCardTaggedPhotoState(card, "empty", "No person-tagged photos in this show yet.");
}

function triggerMusicPersonShowCardHydration(card, options = {}) {
  if (!card || ["complete", "ready"].includes(card.dataset.personShowHydration)) {
    return Promise.resolve(null);
  }
  const context = getMusicPersonTaggedShowHydrationContext(card);
  const token = options.token || musicPersonTaggedShowHydrationToken;
  if (!context.albumId || !context.personName || !isMusicPersonTaggedShowHydrationCurrent(context.personId, token)) {
    return Promise.resolve(null);
  }
  if (card.dataset.personShowHydration !== "ready") {
    setMusicPersonShowCardTaggedPhotoState(card, "loading", "Scanning captions...");
  }
  return requestMusicPersonTaggedShowMatchedPhotos(context, {
    mode: options.mode,
    priority: options.priority,
    token,
  })
    .then((result) => {
      applyMusicPersonShowCardHydrationResult(card, result, { token });
      return result;
    })
    .catch(() => {
      if (card?.isConnected && isMusicPersonTaggedShowHydrationCurrent(context.personId, token)) {
        setMusicPersonShowCardTaggedPhotoState(card, "error", "Tagged photos could not be loaded.");
      }
      return null;
    });
}

function disconnectMusicPersonTaggedShowHydrationObserver() {
  if (musicPersonTaggedShowHydrationObserver) {
    musicPersonTaggedShowHydrationObserver.disconnect();
    musicPersonTaggedShowHydrationObserver = null;
  }
}

function hydrateMusicPersonTaggedShowPhotos(data, options = {}) {
  disconnectMusicPersonTaggedShowHydrationObserver();
  if (!options.keepToken) musicPersonTaggedShowHydrationToken += 1;

  const token = musicPersonTaggedShowHydrationToken;
  const personId = normalizeMusicPersonId(data?.personId);
  const personName = getMusicPeopleText(data?.name);
  if (!personId || !personName || typeof fetch !== "function" || !personDetail) {
    return;
  }

  const cards = Array.from(personDetail.querySelectorAll(".person-show-card[data-person-show-album-id]"))
    .filter((card) => getMusicPeopleText(card.dataset.personShowAlbumId));
  if (cards.length === 0) {
    return;
  }

  cards.forEach((card) => {
    if (card.classList.contains("is-expanded")) {
      triggerMusicPersonShowCardHydration(card, { priority: true, token });
    }
  });

  if (typeof IntersectionObserver !== "function") {
    return;
  }

  musicPersonTaggedShowHydrationObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) {
        return;
      }
      const card = entry.target;
      if (musicPersonTaggedShowHydrationObserver) {
        musicPersonTaggedShowHydrationObserver.unobserve(card);
      }
      triggerMusicPersonShowCardHydration(card, { token });
    });
  }, {
    root: musicNexusShell || null,
    rootMargin: MUSIC_PERSON_TAGGED_SHOW_HYDRATION_ROOT_MARGIN,
    threshold: 0.01,
  });

  cards.forEach((card) => {
    if (!card.classList.contains("is-expanded")) {
      musicPersonTaggedShowHydrationObserver.observe(card);
    }
  });
}

function createMusicPersonShowCard(show, personName) {
  const card = document.createElement("article");
  const isExpanded = false;
  const taggedThumbnails = Array.isArray(show.thumbnails) ? show.thumbnails : [];
  const albumId = getMusicPersonTaggedShowAlbumId(show);
  card.className = "person-show-card";
  card._personShowData = show;
  card.classList.toggle("is-expanded", isExpanded);
  card.dataset.personId = getMusicPeopleText(show.personId) || activeMusicPersonDetailId || activeMusicPeopleId || "";
  card.dataset.personName = getMusicPeopleText(personName);
  card.dataset.personShowId = show.showId;
  card.dataset.personShowAlbumId = albumId;
  card.dataset.personShowTitle = getMusicPeopleText(show.title);
  card.dataset.personShowVenue = getMusicPeopleText(show.venue);
  card.dataset.personShowLocation = getMusicPeopleText(show.location);
  card.dataset.personShowBandContext = getMusicPeopleText(show.bandContext);
  card.dataset.personShowDateMonth = getMusicPeopleText(show.date?.month);
  card.dataset.personShowDateDay = getMusicPeopleText(show.date?.day);
  card.dataset.personShowDateYear = getMusicPeopleText(show.date?.year);
  card.dataset.personShowHydration = show.photosComplete ? "complete" : taggedThumbnails.length > 0
    ? "ready"
    : albumId
      ? "idle"
      : "empty";

  const count = document.createElement("p"); count.className = "person-show-count";
  count.textContent = getMusicPeopleText(show.taggedPhotosLabel);

  const expanded = document.createElement("div");
  expanded.className = "person-show-expanded";
  expanded.hidden = !isExpanded;

  const thumbs = document.createElement("div");
  thumbs.className = "person-show-tagged-thumbs";
  thumbs.setAttribute("aria-label", `${show.title} ${personName} tagged photos`);
  // The Show-wide inventory owns the four-photo preview budget.

  const meta = document.createElement("p");
  meta.className = "person-show-expanded-meta";
  meta.textContent = getMusicPeopleText(show.contributors);
  meta.hidden = !meta.textContent;

  const noteText = getMusicPeopleText(show.notes);
  const notes = noteText ? document.createElement("p") : null;
  if (notes) {
    notes.className = "person-show-expanded-notes";
    notes.textContent = noteText;
  }

  expanded.append(thumbs, meta);
  if (notes) {
    expanded.append(notes);
  }
  card.append(count, expanded);
  return card;
}

function renderMusicPersonDetailState(data) {
  const panel = document.createElement("section"); panel.className = "person-detail-state"; panel.dataset.personDetailState = data.state;
  panel.setAttribute("role", "status");
  const title = document.createElement("h3"); title.id = "person-detail-title";
  title.textContent = data.state === "loading" ? "Tuning the Note" : data.title;
  const copy = document.createElement("p"); copy.textContent = data.state === "loading" ? "Establishing resonance" : data.copy;
  panel.append(title, copy);
  if (data.state === "error") {
    const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry"; retry.dataset.personDetailRetry = "";
    retry.disabled = !!musicPeopleIndexRequest;
    retry.addEventListener("click", () => {
      if (musicPersonDetailArchiveRequests.has(data.personId) || musicPeopleIndexRequest) return;
      if (musicPeopleIndexDataState === "error") {
        if (musicPeopleIndexRetryAllowed === false) requestMusicPeopleIndexData();
        else retryMusicPeopleIndexState();
      }
      showMusicPersonDetail(data.personId, { force: true });
    });
    panel.append(retry);
  }
  personDetail.replaceChildren(panel);
}

function getMusicPersonControlId(kind, target) {
  const person = personDetail.querySelector("[data-person-signature]")?.dataset.signatureId || activeMusicPersonDetailId;
  return "person-" + kind + "-" + encodeURIComponent(person + "|" + target);
}

function createMusicPersonConnectionLink(label, url, key = label) {
  const node = document.createElement(url ? "a" : "span"); node.textContent = label;
  if (url) node.id = getMusicPersonControlId("connection", url + "|" + key);
  if (url) { node.href = url; node.addEventListener("click", event => { if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigateToRoute(node.getAttribute("href")); }); }
  return node;
}

function renderMusicPersonConnections(data) {
  const section = document.createElement("section"); section.dataset.personResonance = "";
  const bands = Array.isArray(data.associatedBands) ? data.associatedBands : [];
  section.hidden = bands.length === 0;
  const title = document.createElement("h4"); title.textContent = "Resonance";
  const list = document.createElement("div"); list.className = "person-connection-list";
  bands.forEach(band => {
    const card = createMusicPersonAssociatedBand(band);
    card.dataset.personBandKey = band.bandId ? "id:" + band.bandId : "name:" + band.name;
    card.dataset.personBandName = band.name;
    if (band.bandId) card.append(createMusicPersonConnectionLink("Band Detail", getBandRouteUrl(band.bandId), band.bandId + "|" + band.name));
    list.append(card);
  });
  section.append(title, list);
  if (bands.length && ["idle", "loading", "error"].includes(musicBandsIndex.dataset.bandsDataState)) {
    const status = document.createElement("p"); status.className = "person-band-status";
    const failed = musicBandsIndex.dataset.bandsDataState === "error";
    status.textContent = failed ? "Band details are unavailable." : "Checking band details…";
    if (failed) {
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry connections";
      retry.id = getMusicPersonControlId("band-retry", "connections");
      retry.addEventListener("click", () => {
        const owner = v3RouteContext; retry.disabled = true; musicBandsIndexLoaded = false;
        requestMusicBandsIndexData().then(() => {
          if (v3RouteContext === owner && getRouteFromUrl().name === "person-detail")
            renderMusicPersonDetail(getMusicPersonDetailData(activeMusicPersonDetailId));
        });
      });
      status.append(" ", retry);
    }
    section.append(status);
  }
  return section;
}

function getMusicPersonStablePhotoKey(photo) {
  const value = Object.prototype.hasOwnProperty.call(photo || {}, "analyticsImageKey")
    ? photo.analyticsImageKey : photo?.image_key ?? photo?.imageKey;
  return typeof value === "string" ? value.trim() : "";
}

function isMusicPersonCompletePhotoCollection(photos, show) {
  if (!Array.isArray(photos)) return false;
  const keys = photos.map(getMusicPersonStablePhotoKey), seen = new Set(keys);
  if (keys.some(key => !key) || seen.size !== photos.length
    || photos.some(photo => !getMusicPersonMatchedPhotoUrl(photo) || !getMusicPersonMatchedPhotoLightboxUrl(photo))) return false;
  if (Number.isSafeInteger(show.expectedPhotoCount) && photos.length !== show.expectedPhotoCount) return false;
  return (show.thumbnails || []).map(getMusicPersonStablePhotoKey).every(key => key && seen.has(key));
}

function getMusicPersonLegacyGalleryState(group) {
  if (!group._personGalleryState || group._personGalleryState.entry !== v3RouteContext.entry)
    group._personGalleryState = { entry: v3RouteContext.entry, owner: v3RouteContext, revealed: false, request: null, error: "" };
  else if (group._personGalleryState.owner !== v3RouteContext) {
    group._personGalleryState.owner = v3RouteContext; group._personGalleryState.request = null; group._personGalleryState.error = "";
  }
  return group._personGalleryState;
}

function getMusicPersonLegacyInventory(group) {
  const items = [], seen = new Set(), collections = [];
  const cards = [...group.querySelectorAll(".person-show-card")];
  cards.forEach(card => {
    const show = card._personShowData || {}, saved = card._personPhotoCollection;
    const dto = Array.isArray(show.thumbnails) ? show.thumbnails : [];
    const dtoComplete = show.photosComplete && isMusicPersonCompletePhotoCollection(dto, show);
    const cached = saved?.complete && isMusicPersonCompletePhotoCollection(saved.photos, show);
    const photos = dtoComplete ? dto : cached ? saved.photos : saved?.complete === false ? saved.photos : dto;
    const complete = Boolean(dtoComplete || cached);
    const collection = { card, show, photos, complete }; collections.push(collection);
    photos.forEach((photo, index) => {
      const stable = getMusicPersonStablePhotoKey(photo);
      const key = stable ? "id:" + stable : "row:" + card.dataset.personShowAlbumId + "|" + index;
      if (stable && seen.has(stable)) return;
      if (stable) seen.add(stable);
      items.push({ key, photo, collection });
    });
  });
  const complete = collections.every(item => item.complete);
  const verified = complete && collections.every(item => Number.isSafeInteger(item.show.expectedPhotoCount));
  return { items, collections, complete, verified };
}

function renderMusicPersonLegacyPreview(group, options = {}) {
  const state = getMusicPersonLegacyGalleryState(group), inventory = getMusicPersonLegacyInventory(group);
  const visible = state.revealed ? inventory.items : inventory.items.slice(0, 4);
  const firstNew = [];
  inventory.collections.forEach(collection => {
    const { card, show, photos } = collection, grid = card.querySelector(".person-show-tagged-thumbs");
    const desired = visible.filter(item => item.collection.card === card);
    const existing = new Map([...grid.children].filter(node => node._personLegacyPhotoKey).map(node => [node._personLegacyPhotoKey, node]));
    const wanted = desired.map(item => {
      let node = existing.get(item.key);
      if (!node) {
        node = createMusicPersonTaggedThumb(item.photo, { lightboxPhotos: getMusicPersonTaggedLightboxPhotos(photos),
          personId: card.dataset.personId, personName: card.dataset.personName, show, lazy: state.revealed });
        node._personLegacyPhotoKey = item.key;
        node.dataset.personLegacyPhotoKey = item.key;
        firstNew.push(node);
      }
      return node;
    });
    [...grid.children].forEach(node => { if (!wanted.includes(node)) node.remove(); });
    wanted.forEach((node, index) => { if (grid.children[index] !== node) grid.insertBefore(node, grid.children[index] || null); });
    card.hidden = !wanted.length;
  });
  const more = group.querySelector("[data-person-show-more]"), status = group.querySelector("[data-person-show-more-status]");
  const focusNew = options.focusNew && document.activeElement === more && !document.hidden
    && group.classList.contains("is-expanded") && !group.closest('[hidden], [inert], [aria-hidden="true"]')
    && (typeof isLightboxVisible !== "function" || !isLightboxVisible());
  if (more) {
    more.hidden = inventory.complete && (state.revealed || inventory.items.length <= 4);
    more.disabled = false;
    more.setAttribute("aria-disabled", String(!!state.request));
    more.setAttribute("aria-busy", String(!!state.request));
    more.textContent = state.error ? "Retry Show More" : "Show More" + (!state.revealed && inventory.verified ? " (" + Math.max(0, inventory.items.length - 4) + " Remaining)" : "");
  }
  if (status) {
    status.textContent = state.error || (state.request ? "Preparing the remaining person photographs…" : "");
    status.hidden = !status.textContent;
  }
  if (firstNew.length && group._personLegacyExpansion?.expanded) retargetMusicPersonLegacyExpansion(group);
  musicPersonIdentityMotion?.legacyRefresh?.({ immediate: !!options.restore });
  if (focusNew) (firstNew[0] || group.querySelector("[data-person-show-gallery-toggle]"))?.focus({ preventScroll: true });
  return inventory;
}

function showMoreMusicPersonLegacyPhotos(group, options = {}) {
  const state = getMusicPersonLegacyGalleryState(group);
  if (state.request) return state.request;
  const owner = v3RouteContext, token = musicPersonTaggedShowHydrationToken;
  const inventory = getMusicPersonLegacyInventory(group);
  const current = () => group.isConnected && group._personGalleryState === state && v3RouteContext === owner
    && state.entry === owner.entry && getRouteFromUrl().name === "person-detail"
    && isMusicPersonTaggedShowHydrationCurrent(inventory.collections[0]?.card.dataset.personId, token);
  if (!current()) return Promise.resolve(false);
  if (inventory.complete) {
    state.revealed = true; state.error = ""; renderMusicPersonLegacyPreview(group, { focusNew: !options.restore, restore: !!options.restore }); return Promise.resolve(true);
  }
  state.error = "";
  const request = Promise.allSettled(inventory.collections.map(async collection => {
    if (collection.complete) return collection;
    const context = getMusicPersonTaggedShowHydrationContext(collection.card);
    if (!context.albumId || !context.personName) throw new Error("Unavailable collection");
    const result = await requestMusicPersonTaggedShowMatchedPhotos(context, { mode: "all", priority: true, token });
    if (!result?.isComplete || result.partialError || result.stale
      || !isMusicPersonCompletePhotoCollection(result.matchedPhotos, collection.show)) {
      musicPersonTaggedShowHydrationCache.delete(getMusicPersonTaggedShowHydrationKey(context));
      throw new Error("Incomplete collection");
    }
    return { ...collection, photos: result.matchedPhotos, complete: true };
  })).then(results => {
    if (!current()) return false;
    if (results.some(result => result.status !== "fulfilled")) throw new Error("Unavailable gallery");
    results.forEach(result => {
      const collection = result.value;
      collection.card._personPhotoCollection = { photos: collection.photos, complete: true };
    });
    state.revealed = true; state.error = ""; return true;
  }).catch(() => {
    if (current()) state.error = "The remaining photographs are unavailable. Your previews are preserved.";
    return false;
  }).then(success => {
    if (group._personGalleryState === state && state.request === request) state.request = null;
    if (current()) renderMusicPersonLegacyPreview(group, { focusNew: success && !options.restore, restore: !!options.restore });
    return success;
  });
  state.request = request; renderMusicPersonLegacyPreview(group); return request;
}

function getMusicPersonLegacyPhotoSummary(shows) {
  const identities = [];
  const complete = shows.every(show => {
    const photos = Array.isArray(show.thumbnails) ? show.thumbnails : [];
    const keys = photos.map(getMusicPersonStablePhotoKey);
    if (!show.photosComplete || !Number.isSafeInteger(show.expectedPhotoCount)
      || photos.length !== show.expectedPhotoCount || keys.some(key => !key) || new Set(keys).size !== keys.length) return false;
    identities.push(...keys); return true;
  });
  if (complete) return formatMusicPeopleCount(new Set(identities).size, "Verified Photograph");
  return shows.map((show, index) => Number.isSafeInteger(show.expectedPhotoCount) && show.expectedPhotoCount >= 0
    ? "Collection " + (index + 1) + ": " + formatMusicPeopleCount(show.expectedPhotoCount, "Verified Photograph")
    : "Collection " + (index + 1) + ": photograph total unavailable").join(" · ");
}

function syncMusicPersonLegacyShowGroup(group) {
  if (!group) return;
  const expanded = [...group.querySelectorAll(".person-show-card")].some(card => card.classList.contains("is-expanded"));
  group.classList.toggle("is-expanded", expanded);
  group.querySelector("[data-person-show-gallery-toggle]")?.setAttribute("aria-expanded", String(expanded));
  const panel = group.querySelector("[data-person-show-gallery-panel]");
  if (panel) panel.hidden = !expanded && !group._personLegacyExpansion;
}

function setMusicPersonLegacyShowExpanded(group, expanded, event = null, options = {}) {
  const panel = group.querySelector("[data-person-show-gallery-panel]"), previous = group._personLegacyExpansion;
  if (!event && !options.immediate && previous?.expanded === expanded && previous.entry === v3RouteContext.entry) return;
  const animated = !!event && panel && typeof panel.animate === "function" && typeof IntersectionObserver === "function" && !reducedMotion.matches && !document.hidden
    && getRouteFromUrl().name === "person-detail" && !group.closest('[hidden], [inert], [aria-hidden="true"]');
  const height = animated ? panel.getBoundingClientRect().height : 0;
  const opacity = animated && !panel.hidden ? Number.parseFloat(getComputedStyle(panel).opacity) || 0 : 0;
  if (previous) { previous.resize?.disconnect(); previous.animation?.cancel(); group._personLegacyExpansion = null; }
  const record = animated ? { expanded, entry: v3RouteContext.entry, animation: null } : null;
  group._personLegacyExpansion = record;
  group.querySelectorAll(".person-show-card").forEach(card => {
    if (card.classList.contains("is-expanded") !== expanded) toggleMusicPersonShowCard(card, event);
  });
  syncMusicPersonLegacyShowGroup(group);
  if (!record) {
    if (previous) { group._personLegacyExpansion = previous; settleMusicPersonLegacyExpansion(group); }
    musicPersonIdentityMotion?.legacyRefresh?.({ closedShow: !expanded ? group.dataset.personLegacyShow : undefined, immediate: !!options.immediate }); return;
  }
  panel.hidden = false;
  if (!expanded && panel.contains(document.activeElement)) group.querySelector("[data-person-show-gallery-toggle]")?.focus({ preventScroll: true });
  if (expanded) panel.removeAttribute("inert"); else panel.setAttribute("inert", "");
  panel.dataset.personLegacyExpansion = "";
  const target = expanded ? panel.scrollHeight : 0; record.target = target;
  const animation = panel.animate([{ height: height + "px", opacity }, { height: target + "px", opacity: expanded ? 1 : 0 }],
    { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" });
  record.animation = animation;
  animation.finished.then(() => { if (group._personLegacyExpansion === record && record.animation === animation) settleMusicPersonLegacyExpansion(group); }, () => {});
  if (typeof ResizeObserver === "function") {
    record.resize = new ResizeObserver(() => {
      if (group._personLegacyExpansion === record && record.expanded && Math.abs(panel.scrollHeight - record.target) > 1) retargetMusicPersonLegacyExpansion(group);
    });
    group.querySelectorAll(".person-show-card").forEach(card => record.resize.observe(card));
  }
  musicPersonIdentityMotion?.legacyRefresh?.({ interactShow: group.dataset.personLegacyShow });
}

function createMusicPersonLegacyShowGroup(shows, personName, options = {}) {
  const show = shows[0], group = document.createElement("section");
  group.className = "person-legacy-show"; group.dataset.personLegacyShow = show.showId;
  const button = document.createElement("button"); button.type = "button";
  button.className = "person-legacy-show-title"; button.dataset.personShowGalleryToggle = "";
  button.id = getMusicPersonControlId("show-gallery", show.showId);
  const name = document.createElement("span"); name.className = "person-legacy-show-name";
  name.id = getMusicPersonControlId("show-name", show.showId); name.textContent = show.title;
  button.setAttribute("aria-expanded", "false");
  const metadata = document.createElement("span"); metadata.className = "person-legacy-show-meta";
  metadata.id = getMusicPersonControlId("show-metadata", show.showId);
  metadata.textContent = [getMusicPersonTaggedShowDateLabel(show), show.venue, show.location].filter(Boolean).join(" · ");
  metadata.hidden = !metadata.textContent;
  const count = document.createElement("span"); count.className = "person-legacy-show-count";
  count.id = getMusicPersonControlId("show-count", show.showId);
  count.textContent = getMusicPersonLegacyPhotoSummary(shows).replace(/\bVerified\s+/g, "");
  button.append(name, metadata, count);
  button.setAttribute("aria-labelledby", [name.id, metadata.id, count.id].join(" "));
  const actions = document.createElement("div"); actions.className = "person-legacy-show-links";
  const routes = [...new Set(shows.map(row => row.detailRoute).filter(Boolean))];
  const venues = [...new Set(shows.map(row => row.venueId).filter(Boolean))];
  if (routes.length === 1) {
    const link = createMusicPersonConnectionLink("Show Detail", routes[0], show.showId);
    link.className = "person-show-detail-link"; link.id = getMusicPersonControlId("show-link", show.showId);
    actions.append(link);
  }
  if (venues.length === 1) {
    const link = createMusicPersonConnectionLink("Venue Detail", getMusicVenueRouteUrl({ venue_id: venues[0], venue_key: venues[0] }), show.showId);
    link.className = "person-show-venue-link"; link.id = getMusicPersonControlId("venue-link", show.showId);
    actions.append(link);
  }
  actions.hidden = !actions.childNodes.length;
  const panel = document.createElement("div"); panel.className = "person-legacy-show-gallery";
  panel.dataset.personShowGalleryPanel = ""; panel.hidden = true;
  panel.id = getMusicPersonControlId("show-gallery-panel", show.showId);
  button.setAttribute("aria-controls", panel.id);
  shows.forEach(row => {
    const card = createMusicPersonShowCard(row, personName);
    card.querySelector(".person-show-count").hidden = shows.length === 1;
    panel.append(card);
  });
  button.addEventListener("click", event => setMusicPersonLegacyShowExpanded(group, !group.classList.contains("is-expanded"), event));
  const more = document.createElement("button"); more.type = "button"; more.dataset.personShowMore = "";
  more.className = "person-show-more"; more.id = getMusicPersonControlId("show-more", show.showId);
  const status = document.createElement("p"); status.dataset.personShowMoreStatus = ""; status.className = "person-show-more-status";
  status.setAttribute("role", "status"); status.tabIndex = -1; status.hidden = true;
  more.addEventListener("click", () => showMoreMusicPersonLegacyPhotos(group));
  panel.append(more, status);
  group.append(button, actions, panel);
  if (!options.deferPreview) renderMusicPersonLegacyPreview(group);
  return group;
}

function updateMusicPersonLegacyShowMetadata(retained, fresh) {
  for (const selector of [".person-legacy-show-name", ".person-legacy-show-meta", ".person-legacy-show-count"]) {
    const old = retained.querySelector(selector), next = fresh.querySelector(selector);
    old.textContent = next.textContent; old.hidden = next.hidden;
  }
  const actions = retained.querySelector(".person-legacy-show-links"), nextActions = fresh.querySelector(".person-legacy-show-links");
  for (const className of [".person-show-detail-link", ".person-show-venue-link"]) {
    const old = actions.querySelector(className), next = nextActions.querySelector(className);
    if (old && next) old.href = next.href;
    else if (old) old.remove();
    else if (next) actions.append(next);
  }
  actions.hidden = !actions.childNodes.length;
}

function renderMusicPersonDetail(data) {
  if (!personDetail) return;
  if (data.state !== "ready") {
    closeMusicPersonPhotoFocus(false); stopMusicPersonIdentityMotion(); delete personDetail.dataset.personIdentity;
    renderMusicPersonDetailState(data); return;
  }
  const same = personDetail.dataset.personIdentity === data.personId && personDetail.querySelector("[data-person-note]");
  const preserveGalleries = same && personDetail.dataset.personEntry === v3RouteContext.entry;
  const expanded = new Set(preserveGalleries ? [...personDetail.querySelectorAll(".person-show-card.is-expanded")].map(card => card.dataset.personShowId + "|" + card.dataset.personShowAlbumId) : []);
  personDetail.dataset.personEntry = v3RouteContext.entry;
  const top = personDetail.scrollTop, focused = document.activeElement;
  const resonanceFocus = personDetail.querySelector("[data-person-resonance]")?.contains(focused) ? focused.id : "";
  disconnectMusicPersonTaggedShowHydrationObserver();
  if (!same) musicPersonTaggedShowHydrationToken++;
  if (!same) {
    stopMusicPersonIdentityMotion();
    const hero = document.createElement("section"); hero.className = "person-detail-hero"; hero.dataset.personNote = "";
    const kicker = document.createElement("p"); kicker.className = "person-detail-kicker"; kicker.textContent = "The Note";
    const signature = createMusicPeopleEchoNote(getMusicPeopleSignatureDescriptor(data));
    signature.dataset.personSignature = ""; signature.querySelector("svg").style.setProperty("--echo-note-opacity", "1");
    const copy = document.createElement("div"); copy.className = "person-detail-copy";
    const name = document.createElement("h3"); name.id = "person-detail-title"; name.className = "person-detail-name"; name.tabIndex = -1; name.textContent = data.name;
    copy.append(name, createMusicPersonPillList(data));
    if (data.aliases?.length) { const aliases = document.createElement("p"); aliases.className = "person-detail-aliases"; aliases.textContent = data.aliases.join(" · "); copy.append(aliases); }
    hero.append(kicker, signature, copy, createMusicPersonArchiveBlock(data.archiveRows));
    personDetail.replaceChildren(hero); personDetail.dataset.personIdentity = data.personId;

  } else {
    const copy = personDetail.querySelector(".person-detail-copy");
    const name = copy.querySelector("h3"); name.textContent = data.name;
    copy.querySelector(".person-detail-pill-list")?.replaceWith(createMusicPersonPillList(data));
    copy.querySelector(".person-detail-aliases")?.remove();
    if (data.aliases?.length) { const aliases = document.createElement("p"); aliases.className = "person-detail-aliases"; aliases.textContent = data.aliases.join(" · "); copy.append(aliases); }
    const archive = personDetail.querySelector(".person-detail-archive-data");
    archive?.replaceChildren(...createMusicPersonArchiveBlock(data.archiveRows).childNodes);
  }
  const resonance = renderMusicPersonConnections(data), legacy = document.createElement("section");
  legacy.dataset.personLegacy = ""; legacy.className = "person-tagged-shows";
  const title = document.createElement("h4"); title.textContent = "Legacy"; legacy.append(title);
  const groups = new Map();
  data.taggedShows.forEach(show => { if (!groups.has(show.showId)) groups.set(show.showId, []); groups.get(show.showId).push(show); });
  groups.forEach(shows => legacy.append(createMusicPersonLegacyShowGroup(shows, data.name, { deferPreview: true })));
  if (!data.taggedShows.length) legacy.append(createMusicPersonEmptyState("No documented performances or photographs available."));
  const oldLegacy = personDetail.querySelector("[data-person-legacy]");
  let keepLegacy = false;
  if (same && oldLegacy) {
    const key = card => card.dataset.personShowId + "|" + card.dataset.personShowAlbumId;
    const oldCards = new Map([...oldLegacy.querySelectorAll(".person-show-card")].map(card => [key(card), card]));
    const newCards = [...legacy.querySelectorAll(".person-show-card")];
    keepLegacy = newCards.length === oldCards.size && newCards.every(card => oldCards.has(key(card)));
    if (keepLegacy) newCards.forEach(card => {
      const retained = oldCards.get(key(card)); retained._personShowData = card._personShowData;
      retained.querySelector(".person-show-count").textContent = card.querySelector(".person-show-count").textContent;
    });
    if (keepLegacy) oldLegacy.querySelectorAll(".person-legacy-show").forEach(group => {
      const fresh = [...legacy.querySelectorAll(".person-legacy-show")].find(node => node.dataset.personLegacyShow === group.dataset.personLegacyShow);
      if (fresh) updateMusicPersonLegacyShowMetadata(group, fresh);
    });
  }
  const oldResonance = personDetail.querySelector("[data-person-resonance]");
  if (oldResonance) {
    oldResonance.hidden = resonance.hidden;
    oldResonance.replaceChildren(...resonance.childNodes);
  }
  else personDetail.append(resonance);
  if (!keepLegacy) {
    if (oldLegacy) oldLegacy.replaceChildren(...legacy.childNodes);
    else personDetail.append(legacy);
  }
  if (same) {
    personDetail.scrollTop = top;
    personDetail.querySelectorAll("[data-person-legacy] .person-legacy-show").forEach(group => {
      const open = [...group.querySelectorAll(".person-show-card")].some(card => expanded.has(card.dataset.personShowId + "|" + card.dataset.personShowAlbumId));
      setMusicPersonLegacyShowExpanded(group, open);
    });
    if (resonanceFocus && document.activeElement === document.body) {
      const target = document.getElementById(resonanceFocus);
      (target && !target.closest("[hidden]") ? target : personDetail.querySelector("#person-detail-title"))?.focus({ preventScroll: true });
    }
  }
  personDetail.querySelectorAll("[data-person-legacy] .person-legacy-show").forEach(group => renderMusicPersonLegacyPreview(group));
  rememberMusicPersonNoteOrigin(data);
  hydrateMusicPersonTaggedShowPhotos(data, { keepToken: !!same }); startMusicPersonIdentityMotion();
}

function showMusicPersonDetail(personId, options = {}) {
  const context = v3RouteContext, request = requestMusicPersonDetailArchive(personId, options);
  const refresh = () => {
    const route = getRouteFromUrl();
    if (v3RouteContext !== context || route.name !== "person-detail" || normalizeMusicPersonId(route.personId) !== normalizeMusicPersonId(personId)) return;
    const data = getMusicPersonDetailData(personId);
    activeMusicPersonDetailId = data.personId; setActiveMusicPeopleRow(data.personId); renderMusicPersonDetail(data);
  };
  refresh();
  setBandsIndexVisible(false); setPeopleIndexVisible(false); setMusicVenueIndexVisible(false); setMusicActivityPanelVisible(false);
  setMusicPersonDetailVisible(true); setCurrentView("The Note");
  if (!context.snapshot) personDetail.scrollTop = 0;
  request.then(refresh);
  Promise.allSettled([requestMusicPeopleIndexData(), requestMusicBandsIndexData(), requestMusicShowsSetsData()]).then(refresh);
}

function returnToMusicPeopleRoute() {
  performShellBack();
}

function getMusicPersonNotePopulationKey(rows) {
  return JSON.stringify(getMusicPeopleEchoPopulation(rows).map(record => record.descriptor.id ? record.key : record.key + ":" + record.person.personId).sort());
}

function getMusicPersonNoteUIKey(ui) {
  return JSON.stringify([ui?.query || "", ui?.letter || "", ui?.category || "", ui?.instrument || "", ui?.mode || "score"]);
}

function captureMusicPersonNoteOrigin(person, trigger) {
  if (musicPeoplePresentationMode !== "score" || !musicPeopleEchoController || !trigger?.id) return null;
  const scene = musicPeopleList.querySelector("[data-music-people-echoes]");
  const slot = musicPeopleEchoController.lanes.flatMap(lane => lane.slots).find(item => item.button === trigger);
  const descriptor = getMusicPeopleSignatureDescriptor(person);
  if (!scene || !slot?.record || !descriptor.id || slot.record.descriptor.id !== descriptor.id) return null;
  const entry = v3RouteContext.entry, fingerprint = getMusicPersonNotePopulationKey(scene._echoRows);
  const visit = musicPeopleEchoVisits.get(JSON.stringify([entry, fingerprint]));
  if (!visit || visit.entry !== entry) return null;
  return { sourceEntry: entry, sourceUrl: v3RouteContext.url, control: trigger.id, id: descriptor.id, descriptor: JSON.stringify(descriptor),
    fingerprint, visit, key: slot.record.key, ordinal: slot.ordinal, width: musicPeopleEchoController.width,
    ui: getMusicPersonNoteUIKey({ query: activeMusicPeopleSearch, letter: activeMusicPeopleLetterFilter,
      category: activeMusicPeopleCategoryFilter, instrument: activeMusicPeopleInstrumentFilter, mode: musicPeoplePresentationMode }) };
}

function rememberMusicPersonNoteOrigin(data) {
  const selection = musicPersonSelection, origin = selection?.origin, route = getRouteFromUrl();
  const descriptor = JSON.stringify(getMusicPeopleSignatureDescriptor(data));
  const previous = musicPersonNoteOrigins.get(v3RouteContext.entry);
  if (previous && previous.descriptor !== descriptor) musicPersonNoteOrigins.delete(v3RouteContext.entry);
  if (!origin || route.name !== "person-detail" || v3RouteContext.entry === origin.sourceEntry
    || getShellHistoryOrigin(route) !== origin.sourceUrl || window.history.state?.fromPeopleIndex !== true
    || descriptor !== origin.descriptor) return;
  musicPersonNoteOrigins.set(v3RouteContext.entry, { ...origin, detailEntry: v3RouteContext.entry });
  if (musicPersonNoteOrigins.size > 12) musicPersonNoteOrigins.delete(musicPersonNoteOrigins.keys().next().value);
}

function createMusicPersonNoteCarry(note, pose) {
  const carry = note.cloneNode(true), ids = new Map(), sequence = ++musicPersonNoteReturnSequence;
  const nodes = [carry, ...carry.querySelectorAll("*")];
  nodes.forEach(node => { if (node.id) { const id = "music-person-return-" + sequence + "-" + ids.size; ids.set(node.id, id); node.id = id; } });
  nodes.forEach(node => {
    for (const name of ["href", "xlink:href", "mask", "clip-path", "filter", "fill", "stroke", "style"]) {
      const value = node.getAttribute(name); if (!value) continue;
      let next = value.replace(/url\((["']?)#([^"')]+)\1\)/g, (all, quote, id) => ids.has(id) ? "url(#" + ids.get(id) + ")" : all);
      if ((name === "href" || name === "xlink:href") && value[0] === "#" && ids.has(value.slice(1))) next = "#" + ids.get(value.slice(1));
      if (next !== value) node.setAttribute(name, next);
    }
  });
  const style = getComputedStyle(note);
  carry.removeAttribute("data-person-signature"); carry.setAttribute("aria-hidden", "true");
  Object.assign(carry.style, { position: "absolute", display: "block", left: pose.left + "px", top: pose.top + "px", margin: "0",
    width: pose.width + "px", height: pose.height + "px", inlineSize: pose.width + "px", blockSize: pose.height + "px",
    opacity: style.opacity, color: style.color, visibility: "visible", animation: "none", transform: "none", transformOrigin: "center", pointerEvents: "none" });
  const svg = carry.querySelector("svg"); if (svg) Object.assign(svg.style, { display: "block", width: "100%", height: "100%", opacity: getComputedStyle(note.querySelector("svg")).opacity });
  return carry;
}

function holdMusicPersonReturnTarget(note, controlId) {
  const passage = musicPersonNoteReturn;
  if (!passage || v3RouteContext.entry !== passage.origin.sourceEntry || controlId !== passage.origin.control
    || note.dataset.signatureId !== passage.origin.id) return;
  passage.targets.add(note); note.style.visibility = "hidden";
}

function isMusicPersonNoteReturnHeld(entry) {
  return musicPersonNoteReturn?.origin.sourceEntry === entry;
}

function startMusicPersonNoteReturn(sourceRoute, targetRoute, historyState, restore) {
  if (sourceRoute?.name !== "person-detail" || targetRoute?.name !== "music-people") return false;
  const sourceContext = v3RouteContext, origin = musicPersonNoteOrigins.get(sourceContext.entry), entry = historyState?.v3EntryId;
  const snapshot = v3ResumeSnapshots.get(v3ResumeKey(entry, targetRoute.canonicalUrl)) || historyState?.v3Resume;
  const memory = origin?.visit?.memory;
  const savedScroll = Array.isArray(snapshot?.scroll) ? snapshot.scroll.find(row => row?.key === "[data-music-people-list]") : null;
  const savedSlot = Array.isArray(memory?.slots) ? memory.slots.find(slot => slot?.key === origin.key && slot.ordinal === origin.ordinal && !slot.released) : null;
  const note = personDetail?.querySelector("[data-person-signature]");
  if (musicPersonNoteReturn || sourceRoute?.name !== "person-detail" || targetRoute.name !== "music-people" || !origin
    || origin.detailEntry !== sourceContext.entry || entry !== origin.sourceEntry || targetRoute.canonicalUrl !== origin.sourceUrl
    || snapshot?.version !== V3_RESUME_VERSION || snapshot.entry !== entry || snapshot.url !== origin.sourceUrl
    || snapshot.ui?.focus !== origin.control || getMusicPersonNoteUIKey(snapshot.ui) !== origin.ui
    || !memory || memory.entry !== entry || !savedSlot || !Number.isFinite(savedSlot.progress) || !Number.isFinite(origin.width) || origin.width <= 0
    || !savedScroll || !Number.isFinite(savedScroll.top) || !Number.isFinite(savedScroll.left)
    || musicPeopleEchoVisits.get(JSON.stringify([entry, origin.fingerprint])) !== origin.visit
    || !musicPeopleIndexLoaded || musicPeopleIndexDataState !== "live" || musicPeopleIndexRequest
    || !note || note.dataset.signatureId !== origin.id || personDetail.getAttribute("aria-hidden") !== "false"
    || reducedMotion.matches || document.hidden || typeof note.animate !== "function" || typeof AbortController !== "function") return false;
  const sourceBox = note.getBoundingClientRect(), shellBox = shell.getBoundingClientRect(), view = personDetail.getBoundingClientRect();
  const engine = shell.querySelector("[data-portfolio-engine]")?.getBoundingClientRect();
  const top = view.top + personDetail.clientTop, bottom = Math.min(top + personDetail.clientHeight, engine?.top || shellBox.bottom);
  if (!sourceBox.width || !sourceBox.height || sourceBox.height + 24 > bottom - top || sourceBox.width + 24 > view.width) return false;
  const wasVisible = sourceBox.bottom > top && sourceBox.top < bottom && sourceBox.right > view.left && sourceBox.left < view.right;
  const pose = { left: wasVisible ? sourceBox.left : Math.max(view.left + 12, Math.min(view.right - sourceBox.width - 12, sourceBox.left)),
    top: wasVisible ? sourceBox.top : Math.max(top + 12, Math.min(bottom - sourceBox.height - 12, sourceBox.top)), width: sourceBox.width, height: sourceBox.height };
  const carry = createMusicPersonNoteCarry(note, { ...pose, left: pose.left - shellBox.left, top: pose.top - shellBox.top });
  const layer = document.createElement("div"); layer.className = "music-person-note-return"; layer.inert = true; layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "absolute", inset: "0", zIndex: "96", pointerEvents: "none", overflow: "hidden",
    clipPath: "inset(" + Math.max(0, top - shellBox.top) + "px 0 " + Math.max(0, shellBox.bottom - bottom) + "px 0)" });
  layer.append(carry);
  const controller = new AbortController(), passage = { origin, targets: new Set(), animations: [], frame: 0, restored: false, destination: null, target: null };
  const ownsEntry = () => history.state?.v3EntryId === entry && getRouteFromUrl().name === "music-people";
  const owns = () => musicPersonNoteReturn === passage && ownsEntry() && v3RouteContext === (passage.destination || sourceContext);
  const commit = () => { if (!passage.restored && owns()) { passage.restored = true; restore(); passage.destination = v3RouteContext; } };
  const clean = () => {
    if (musicPersonNoteReturn !== passage) return;
    musicPersonNoteReturn = null; controller.abort(); cancelAnimationFrame(passage.frame);
    passage.animations.forEach(animation => animation.cancel()); layer.remove(); note.style.visibility = sourceVisibility;
    passage.targets.forEach(target => { target.style.visibility = ""; }); syncMusicPeopleEchoes();
  };
  const finish = () => { try { commit(); } finally { clean(); } };
  const watch = () => {
    if (!owns() || (passage.target && !passage.target.isConnected)) { clean(); return; }
    passage.frame = requestAnimationFrame(watch);
  };
  const sourceVisibility = note.style.visibility;
  musicPersonNoteReturn = passage; note.style.visibility = "hidden"; shell.append(layer); passage.frame = requestAnimationFrame(watch);
  const signal = controller.signal;
  window.addEventListener("popstate", clean, { capture: true, signal }); window.addEventListener("pagehide", finish, { signal });
  window.addEventListener("resize", finish, { signal }); window.visualViewport?.addEventListener("resize", finish, { signal });
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) finish(); }, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, { signal });
  for (const type of ["click", "keydown"]) shell.addEventListener(type, event => {
    if (event.target.closest?.("[data-prototype-engine-return], [data-shell-back]") && (type === "click" || ["Enter", " "].includes(event.key))) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, { capture: true, signal });
  const play = (node, frames, duration, easing) => {
    const animation = node.animate(frames, { duration, easing, fill: "both" }); passage.animations.push(animation); animation.finished.catch(() => {}); return animation.finished;
  };
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function run() {
    const peers = [...personDetail.querySelectorAll("[data-person-note], [data-person-resonance], [data-person-legacy]")];
    const base = Number(getComputedStyle(carry).opacity) || 1;
    await Promise.all([...peers.map(peer => play(peer, [{ opacity: getComputedStyle(peer).opacity }, { opacity: 0 }], 160, "ease-in")),
      play(carry, [{ opacity: wasVisible ? base : 0 }, { opacity: 1 }, { opacity: base }], 160, "ease-in-out")]);
    if (!owns()) return clean(); commit();
    const deadline = performance.now() + 800;
    do { await nextFrame(); } while (owns() && passage.destination.pending && performance.now() < deadline);
    if (!owns() || passage.destination.pending || passage.destination.uiReady !== true || passage.destination.snapshot?.entry !== entry
      || document.activeElement?.id !== origin.control || musicPeoplePresentationMode !== "score"
      || getMusicPersonNoteUIKey(passage.destination.snapshot.ui) !== origin.ui
      || Math.abs(musicPeopleList.scrollTop - savedScroll.top) > 1 || Math.abs(musicPeopleList.scrollLeft - savedScroll.left) > 1) return clean();
    const scene = musicPeopleList.querySelector("[data-music-people-echoes]"), session = musicPeopleEchoController;
    if (!scene || getMusicPersonNotePopulationKey(scene._echoRows) !== origin.fingerprint || !session || session.width !== origin.width) return clean();
    const slot = session.lanes.flatMap(lane => lane.slots).find(item => item.button?.id === origin.control && item.ordinal === origin.ordinal && item.record?.key === origin.key);
    if (!slot || JSON.stringify(slot.record.descriptor) !== origin.descriptor) return clean();
    const phase = slot.animation ? Number(slot.animation.currentTime || 0) / slot.duration : slot.progress || 0;
    if (Math.abs(phase - savedSlot.progress) > .0001) return clean();
    const target = slot.button.querySelector("[data-signature-id]"), bounds = target?.getBoundingClientRect(), root = musicPeopleList.getBoundingClientRect();
    if (!bounds?.width || !bounds.height || bounds.left < root.left || bounds.right > root.right || bounds.top < root.top || bounds.bottom > root.bottom) return clean();
    const paint = target.querySelector("svg")?.getBoundingClientRect();
    if (!paint?.width || !paint.height) return clean();
    passage.target = target; passage.targets.add(target); target.style.visibility = "hidden";
    await play(carry, [{ transform: "none" }, { transform: "translate(" + (paint.left + paint.width / 2 - pose.left - pose.width / 2) + "px," +
      (paint.top + paint.height / 2 - pose.top - pose.height / 2) + "px) scale(" + paint.width / pose.width + ")" }], 320, "cubic-bezier(.2,.7,.2,1)");
    clean();
  }
  run().catch(() => { if (owns()) finish(); else clean(); });
  return true;
}

// Local selection cue; the Shell remains the route/history owner.
function enterMusicPersonNote(person, trigger) {
  if (getRouteFromUrl().name !== "music-people" || musicPersonSelection?.pending) return;
  trigger?.focus({ preventScroll: true });
  const signature = trigger?.querySelector(".music-people-note");
  const selection = { pending: true, context: v3RouteContext, id: getMusicPeopleSignatureDescriptor(person).id,
    rect: signature?.getBoundingClientRect(), at: performance.now(), origin: captureMusicPersonNoteOrigin(person, trigger) };
  musicPersonSelection = selection;
  const go = () => {
    if (musicPersonSelection !== selection || v3RouteContext !== selection.context || getRouteFromUrl().name !== "music-people") { selection.pending = false; selection.sourceAnimation?.cancel(); if (musicPersonSelection === selection) musicPersonSelection = null; return; }
    selection.pending = false; setActiveMusicPeopleRow(person.personId);
    const rows = getMusicPeopleIndexCollection().filter(row => getMusicPeopleRouteId(row) === getMusicPeopleRouteId(person));
    const destination = rows.length > 1 && selection.id ? selection.id : person.personId;
    navigateToRoute(getMusicPersonRouteUrl(destination), { historyState: { fromPeopleIndex: true } });
  };
  if (reducedMotion.matches || !signature?.animate) { go(); if (musicPersonSelection === selection) musicPersonSelection = null; return; }
  const viewport = musicPeopleList.getBoundingClientRect();
  const peers = [...musicPeopleList.querySelectorAll(".music-people-echo-transit, .music-people-row")].filter(node => {
    if (node.contains(trigger)) return false;
    const box = node.getBoundingClientRect();
    return box.right > viewport.left && box.left < viewport.right && box.bottom > viewport.top && box.top < viewport.bottom;
  });
  const base = Number(getComputedStyle(signature).opacity) || 1;
  const animations = [signature.animate([{ opacity: base }, { opacity: 1 }, { opacity: base }], { duration: 160, easing: "ease-in-out" }),
    ...peers.map(node => node.animate([{ opacity: 1 }, { opacity: .18 }], { duration: 160, fill: "forwards", easing: "ease-in" }))];
  selection.sourceAnimation = { cancel() { animations.forEach(animation => animation.cancel()); },
    finished: Promise.all(animations.map(animation => animation.finished)) };
  selection.sourceAnimation.finished.then(go, () => { selection.pending = false; if (musicPersonSelection === selection) musicPersonSelection = null; });
}

function stopMusicPersonIdentityMotion() {
  musicPersonIdentityMotion?.dispose(); musicPersonIdentityMotion = null;
}

function advanceMusicPeopleSignatureShimmer(effect, elapsed, budget = Infinity) {
  if (effect.wait === null) {
    effect.wait = effect.firstSweep ? 1200 + effect.random() * 2400 : 5000 + effect.random() * 5000;
    effect.duration = 900 + effect.random() * 200;
  }
  if (effect.sweep < 0) {
    const availableWait = budget - effect.duration - 250;
    if (availableWait < 0) return false;
    if (effect.firstSweep) effect.wait = Math.min(effect.wait, availableWait);
    effect.wait -= elapsed;
    if (effect.wait > 0) return true;
    effect.sweep = 0; effect.firstSweep = false;
  }
  effect.sweep += elapsed / effect.duration;
  if (effect.sweep >= 1) {
    effect.sweep = -1; effect.wait = 5000 + effect.random() * 5000;
    effect.shimmer.setAttribute("opacity", "0"); return true;
  }
  effect.shimmer.setAttribute("opacity", ".58");
  effect.band.setAttribute("transform", "translate(" + (-16 + effect.sweep * 96) + " 0)");
  return true;
}

function createMusicPersonLegacyReveal(entryKey, owner) {
  const section = personDetail.querySelector("[data-person-legacy]");
  if (!section?.style || typeof IntersectionObserver !== "function") return null;
  if (!musicPersonLegacyRevealVisits.has(entryKey)) musicPersonLegacyRevealVisits.set(entryKey, new Set());
  const served = musicPersonLegacyRevealVisits.get(entryKey), records = new Map(), activated = new Set();
  let disposed = false, last = 0, first = true;
  const within = node => {
    if (!node.isConnected || node.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const box = node.getBoundingClientRect(), root = personDetail.getBoundingClientRect();
    const clipping = node.closest("[data-person-legacy-expansion]")?.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.bottom > root.top && box.top < root.bottom && box.right > root.left && box.left < root.right
      && (!clipping || box.bottom > clipping.top && box.top < clipping.bottom);
  };
  const clear = record => {
    record.node.removeAttribute("data-person-legacy-reveal"); record.node.style.removeProperty("--person-legacy-opacity");
  };
  const finish = record => { record.done = true; record.started = false; served.add(record.key); clear(record); };
  const detach = record => {
    observer.unobserve(record.view || record.node); clear(record);
    if (record.image) { record.image.removeEventListener("load", record.load); record.image.removeEventListener("error", record.error); }
  };
  const schedule = () => {
    if (disposed || !owner.owns() || reducedMotion.matches) return;
    const heading = records.get("heading"), top = personDetail.getBoundingClientRect().top;
    if (owner.ready()) records.forEach(record => {
      if (!record.done && record.kind !== "photo" && (record.view || record.node).getBoundingClientRect().bottom <= top) finish(record);
    });
    ["heading", "summary", "photo"].forEach(kind => {
      const pending = [...records.values()].filter(record => record.kind === kind && !record.done && !record.started && record.visible && record.ready && (owner.ready() || kind === "photo" && activated.has(record.show))
        && (kind === "heading" || heading?.done) && (kind !== "photo" || records.get("show:" + record.show)?.done));
      const spacing = kind === "photo" ? 80 : kind === "summary" ? 100 : 0;
      const queue = [...records.values()].filter(record => record.kind === kind && record.started && !record.done && record.visible && record.ready);
      const delay = queue.length ? Math.max(0, spacing - Math.min(...queue.map(record => record.age))) : 0;
      pending.forEach((record, index) => { record.started = true; record.age = -(delay + index * spacing); });
    });
  };
  const observer = new IntersectionObserver(entries => {
    if (disposed) return;
    entries.forEach(entry => {
      const record = [...records.values()].find(item => (item.view || item.node) === entry.target);
      if (!record) return;
      record.visible = entry.isIntersecting && within(record.view || record.node);
      if (!record.visible && record.started && owner.owns() && record.node.closest(".person-legacy-show")?._personLegacyExpansion?.expanded !== false) finish(record);
    });
    sync(); owner.wake();
  }, { root: personDetail, threshold: .01 });
  const refresh = (options = {}) => {
    if (disposed) return;
    const targets = [];
    const heading = section.querySelector("h4"); if (heading) targets.push({ key: "heading", node: heading, kind: "heading" });
    section.querySelectorAll(".person-legacy-show").forEach(group => {
      const show = group.dataset.personLegacyShow;
      targets.push({ key: "show:" + show, node: group, view: group.querySelector("[data-person-show-gallery-toggle]") || group, kind: "summary", show });
      group.querySelectorAll(".person-show-tagged-thumb").forEach(node => {
        const image = node.querySelector("img"), asset = image?.currentSrc || image?.src || "";
        targets.push({ key: "photo:" + show + "|" + (node.dataset.personLegacyPhotoKey || node.id) + "|" + asset, node, kind: "photo", show, image });
      });
    });
    const keys = new Set(targets.map(item => item.key));
    records.forEach((record, key) => { if (!keys.has(key)) { detach(record); records.delete(key); } });
    targets.forEach(target => {
      let record = records.get(target.key);
      if (record && record.node !== target.node) { detach(record); record.node = target.node; record.image = null; }
      if (!record) { record = { ...target, started: false, done: served.has(target.key), age: 0 }; records.set(target.key, record); }
      record.view = target.view; record.visible = within(target.view || target.node);
      record.ready = !target.image || (target.image.complete && target.image.naturalWidth > 0);
      if (target.image && record.image !== target.image || target.image && !record.load) {
        record.image = target.image;
        record.load = () => { if (disposed) return; record.ready = record.image.complete && record.image.naturalWidth > 0; sync(); owner.wake(); };
        record.error = () => { if (disposed) return; record.ready = true; finish(record); sync(); owner.wake(); };
        target.image.addEventListener("load", record.load); target.image.addEventListener("error", record.error);
      }
      if ((first && owner.immediate) || options.immediate || reducedMotion.matches || record.done
        || (target.image?.complete && target.image.naturalWidth === 0 && (target.image.currentSrc || target.image.src))) finish(record);
      else {
        target.node.dataset.personLegacyReveal = target.kind;
        const value = Math.max(0, Math.min(1, record.age / 280)); target.node.style.setProperty("--person-legacy-opacity", String(value * value * (3 - 2 * value)));
      }
      observer.observe(target.view || target.node);
    });
    if (options.closedShow) records.forEach(record => { if (record.kind === "photo" && record.show === options.closedShow && record.started && record.age > 0) finish(record); });
    if (options.interactShow) {
      activated.add(options.interactShow);
      [records.get("heading"), records.get("show:" + options.interactShow)].filter(Boolean).forEach(finish);
    }
    first = false; schedule();
  };
  const active = () => !disposed && owner.owns() && !reducedMotion.matches && [...records.values()].some(record => record.started && !record.done && record.visible && record.ready);
  const advance = now => {
    schedule();
    if (!active()) { last = 0; return; }
    const delta = last ? Math.min(250, Math.max(0, now - last)) : 0; last = now;
    records.forEach(record => {
      if (!record.started || record.done || !record.visible || !record.ready) return;
      record.age += delta;
      const value = Math.max(0, Math.min(1, record.age / 280));
      record.node.style.setProperty("--person-legacy-opacity", String(value * value * (3 - 2 * value)));
      if (record.age >= 280) finish(record);
    });
    schedule();
  };
  const sync = () => {
    last = 0;
    if (reducedMotion.matches) records.forEach(finish);
    section.querySelectorAll(".person-legacy-show").forEach(group => {
      const animation = group._personLegacyExpansion?.animation;
      if (reducedMotion.matches) settleMusicPersonLegacyExpansion(group);
      else if (animation && !["idle", "finished"].includes(animation.playState)) { if (owner.owns()) animation.play(); else animation.pause(); }
    });
    schedule();
  };
  const focus = event => {
    records.forEach(record => { if (record.key === "heading" || record.node === event.target || record.node.contains(event.target)) { finish(record); if (record.show) activated.add(record.show); } });
    sync(); owner.wake();
  };
  section.addEventListener("focusin", focus);
  refresh();
  return { active, advance, sync, refresh, dispose() {
    disposed = true; observer.disconnect(); section.removeEventListener("focusin", focus);
    records.forEach(detach); records.clear();
    section.querySelectorAll(".person-legacy-show").forEach(settleMusicPersonLegacyExpansion);
  } };
}

function retargetMusicPersonLegacyExpansion(group) {
  const record = group?._personLegacyExpansion;
  if (!record?.expanded || !record.animation) return;
  const panel = group.querySelector("[data-person-show-gallery-panel]");
  const height = panel.getBoundingClientRect().height, opacity = Number.parseFloat(getComputedStyle(panel).opacity) || 0;
  record.animation.cancel(); record.target = panel.scrollHeight;
  const animation = panel.animate([{ height: height + "px", opacity }, { height: record.target + "px", opacity: 1 }],
    { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" });
  record.animation = animation;
  animation.finished.then(() => { if (group._personLegacyExpansion === record && record.animation === animation) settleMusicPersonLegacyExpansion(group); }, () => {});
}

function settleMusicPersonLegacyExpansion(group) {
  const record = group?._personLegacyExpansion;
  if (!record) return;
  group._personLegacyExpansion = null; record.resize?.disconnect(); record.animation?.cancel();
  const panel = group.querySelector("[data-person-show-gallery-panel]");
  panel.removeAttribute("data-person-legacy-expansion"); panel.removeAttribute("inert");
  group.querySelectorAll(".person-show-card").forEach(card => { const body = card.querySelector(".person-show-expanded"); if (body) body.hidden = !card.classList.contains("is-expanded"); });
  syncMusicPersonLegacyShowGroup(group);
  musicPersonIdentityMotion?.legacyRefresh?.({ closedShow: !record.expanded ? group.dataset.personLegacyShow : undefined });
}

function createMusicPersonResonanceReveal(note, entryKey, owner) {
  const section = personDetail.querySelector("[data-person-resonance]");
  if (!section?.style) return null;
  const immediate = owner.immediate || typeof IntersectionObserver !== "function" || musicPersonResonanceRevealVisits.has(entryKey);
  let phase = immediate || section.hidden ? "done" : "waiting", visible = false, elapsed = 0, last = 0, pulse = null, path = null, pulseDone = false, disposed = false;
  const affiliations = new Map(), authoredNames = new Map(), images = new Map();
  let nextAffiliationOrder = 0;
  const cards = () => [...section.querySelectorAll(".person-detail-band-card")];
  const fade = (time, start, duration) => { const value = Math.max(0, Math.min(1, (time - start) / duration)); return value * value * (3 - 2 * value); };
  const removePulse = () => { pulse?.remove(); pulse = null; };
  const clear = () => {
    removePulse(); delete section.dataset.personResonanceReveal;
    section.style.removeProperty("--person-resonance-heading"); section.style.removeProperty("--person-resonance-status");
    cards().forEach(card => { card.style.removeProperty("--person-band-logo"); card.style.removeProperty("--person-band-text"); });
  };
  const rememberAssets = () => images.forEach(record => {
    if (record.loadedAsset && record.state && (phase === "done" || elapsed >= record.state.logo + 300)
      && (!record.animation || ["idle", "finished"].includes(record.animation.playState))) record.state.servedAssets.add(record.loadedAsset);
  });
  const finish = () => { phase = "done"; last = 0; rememberAssets(); clear(); musicPersonResonanceRevealVisits.add(entryKey); };
  const bind = () => {
    const current = cards();
    return current.map((card, index) => {
      const key = card.dataset.personBandKey || String(index), name = card.dataset.personBandName;
      const uniqueName = name && current.filter(item => item.dataset.personBandName === name).length === 1;
      let named = null, state = affiliations.get(key);
      if (uniqueName) {
        if (!authoredNames.has(name)) authoredNames.set(name, { ids: new Set(), state: null, ambiguous: false });
        named = authoredNames.get(name);
        if (key.startsWith("id:")) named.ids.add(key);
        if (named.ids.size > 1 && !named.ambiguous) {
          named.ambiguous = true; named.state = null; affiliations.delete("name:" + name);
          if (key === "name:" + name) state = null;
        }
      }
      const prior = named && !named.ambiguous ? named.state : null;
      if (prior) {
        if (state && state !== prior) {
          state.servedAssets.forEach(asset => prior.servedAssets.add(asset)); state.servedAssets = prior.servedAssets;
        }
        state = prior;
      }
      if (!state) {
        const order = nextAffiliationOrder++;
        state = { order, logo: 400 + order * 110, servedAssets: new Set() };
      }
      affiliations.set(key, state);
      if (named && !named.ambiguous) {
        named.state = state;
        const fallback = affiliations.get("name:" + name);
        if (fallback && fallback !== state) {
          fallback.servedAssets.forEach(asset => state.servedAssets.add(asset)); fallback.servedAssets = state.servedAssets;
          affiliations.set("name:" + name, state);
        }
      }
      return { card, state };
    });
  };
  const watchImages = () => {
    bind();
    const current = new Set(section.querySelectorAll(".person-detail-band-logo"));
    images.forEach((record, image) => {
      if (!current.has(image)) {
        if (record.animation && record.loadedAsset) record.state?.servedAssets.add(record.loadedAsset);
        image.removeEventListener("load", record.listener); record.animation?.cancel(); images.delete(image);
      }
    });
    current.forEach(image => {
      if (images.has(image)) return;
      const record = { animation: null, listener: null, state: null, loadedAsset: "" };
      record.listener = () => {
        if (disposed || image.hidden) return;
        const state = affiliations.get(image.closest(".person-detail-band-card")?.dataset.personBandKey);
        const asset = image.currentSrc || image.src || ""; record.state = state; record.loadedAsset = asset;
        if (asset && state?.servedAssets.has(asset)) return;
        if (immediate || reducedMotion.matches || !visible || !owner.owns() || !image.isConnected
          || typeof image.animate !== "function" || (phase !== "done" && (!state || elapsed < state.logo + 300))) { rememberAssets(); return; }
        record.animation?.cancel();
        const animation = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: "both" }); record.animation = animation;
        animation.finished.then(() => {
          if (record.animation === animation) { if (asset) state?.servedAssets.add(asset); animation.cancel(); record.animation = null; }
        }, () => {});
      };
      image.addEventListener("load", record.listener); images.set(image, record);
      if (image.complete && image.naturalWidth > 0 && !image.hidden) record.listener();
    });
  };
  const paint = () => {
    if (phase === "done") return;
    section.style.setProperty("--person-resonance-heading", String(fade(elapsed, path?.headingAt ?? 0, 240)));
    let end = 0;
    bind().forEach(({ card, state }) => {
      card.style.setProperty("--person-band-logo", String(fade(elapsed, state.logo, 300)));
      card.style.setProperty("--person-band-text", String(fade(elapsed, state.logo + 300, 300)));
      end = Math.max(end, state.logo + 600);
    });
    section.style.setProperty("--person-resonance-status", String(fade(elapsed, Math.max(0, end - 300), 300)));
    if (pulse && path) {
      const points = path.waypoints, end = points[points.length - 1].at;
      const index = points.findIndex(point => point.at >= elapsed);
      const to = points[index < 0 ? points.length - 1 : index], from = points[Math.max(0, (index < 0 ? points.length - 1 : index) - 1)];
      const progress = Math.max(0, Math.min(1, (elapsed - from.at) / Math.max(1, to.at - from.at)));
      pulse.style.setProperty("--person-pulse-x", (from.x + (to.x - from.x) * progress) + "px");
      pulse.style.setProperty("--person-pulse-y", (from.y + (to.y - from.y) * progress) + "px");
      pulse.style.opacity = String(.65 * Math.min(1, elapsed / 80) * Math.max(0, Math.min(1, (end + 80 - elapsed) / 80)));
      if (elapsed >= end + 80) { removePulse(); pulseDone = true; }
    }
    rememberAssets();
    if (phase === "revealing" && elapsed >= end && elapsed >= (path?.headingAt ?? 0) + 240) finish();
  };
  const begin = () => {
    if (phase !== "waiting" || !owner.ready() || !owner.owns() || !visible) return;
    if (section.hidden || !cards().length) { finish(); return; }
    const box = section.getBoundingClientRect(), source = note.getBoundingClientRect();
    const heading = section.querySelector("h4")?.getBoundingClientRect();
    const targets = bind().map(item => ({ ...item, box: item.card.querySelector(".person-detail-band-thumb")?.getBoundingClientRect() }));
    if (!heading || targets.some(item => !item.box?.width || !item.box.height)) { finish(); return; }
    const fromY = source.bottom - box.top, toY = Math.max(...targets.map(item => item.box.top + item.box.height / 2 - box.top));
    if (!(toY > fromY)) { finish(); return; }
    const at = y => Math.max(0, Math.min(1, (y - fromY) / (toY - fromY))) * 400;
    path = { fromX: source.left + source.width / 2 - box.left, fromY, headingAt: at(heading.top + heading.height / 2 - box.top) };
    targets.forEach(({ state, box: target }) => { state.logo = at(target.top + target.height / 2 - box.top) + state.order * 110; });
    path.waypoints = [{ at: 0, x: path.fromX, y: path.fromY },
      { at: path.headingAt, x: heading.left + heading.width / 2 - box.left, y: heading.top + heading.height / 2 - box.top },
      ...targets.map(({ state, box: target }) => ({ at: state.logo, x: target.left + target.width / 2 - box.left, y: target.top + target.height / 2 - box.top }))]
      .sort((first, second) => first.at - second.at);
    phase = "revealing"; last = performance.now(); section.dataset.personResonanceReveal = "revealing";
    musicPersonResonanceRevealVisits.add(entryKey);
    pulse = document.createElement("span"); pulse.className = "person-resonance-pulse"; pulse.setAttribute("aria-hidden", "true");
    pulse.style.color = note.style.getPropertyValue("--melody-signature-color") || getComputedStyle(note).color;
    section.append(pulse); paint();
  };
  const refresh = () => {
    if (phase === "done") { clear(); watchImages(); return; }
    if (section.hidden || !cards().length) { finish(); watchImages(); return; }
    // Replaced children keep the clock; a measured pulse must not drift to a new layout.
    if (phase === "revealing" && !pulseDone) { removePulse(); pulseDone = true; }
    bind(); watchImages(); paint(); begin();
  };
  const sync = () => {
    if (disposed) return;
    last = 0; if (reducedMotion.matches) finish(); else { begin(); paint(); }
    images.forEach(record => {
      const animation = record.animation;
      if (!animation || ["finished", "idle"].includes(animation.playState)) return;
      if (reducedMotion.matches || !visible) animation.cancel();
      else if (!owner.owns()) animation.pause();
      else if (animation.playState === "paused") animation.play();
    });
  };
  const active = () => phase === "revealing" && visible && owner.owns() && !reducedMotion.matches;
  const advance = now => {
    begin();
    if (!active()) { last = 0; return; }
    elapsed += last ? Math.min(250, Math.max(0, now - last)) : 0; last = now; paint();
  };
  if (phase !== "done") {
    section.dataset.personResonanceReveal = "waiting";
    section.style.setProperty("--person-resonance-heading", "0");
    bind().forEach(({ card }) => { card.style.setProperty("--person-band-logo", "0"); card.style.setProperty("--person-band-text", "0"); });
    section.style.setProperty("--person-resonance-status", "0");
  }
  watchImages();
  const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    if (disposed) return;
    visible = entries[0]?.isIntersecting === true;
    if (!visible && phase === "revealing" && owner.owns()) finish();
    sync(); owner.wake();
  }, { root: personDetail, threshold: .01 }) : null;
  observer?.observe(section);
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
    if (phase === "revealing" && !pulseDone) { removePulse(); pulseDone = true; }
  }) : null;
  resize?.observe(section);
  const focus = () => { if (phase !== "done" && owner.owns()) finish(); };
  section.addEventListener("focusin", focus);
  return { active, advance, refresh, sync, done: () => phase === "done", dispose() {
    disposed = true; phase = "done"; observer?.disconnect(); resize?.disconnect(); section.removeEventListener("focusin", focus);
    images.forEach((record, image) => { image.removeEventListener("load", record.listener); record.animation?.cancel(); }); images.clear(); clear();
  } };
}

function startMusicPersonIdentityMotion() {
  const note = personDetail?.querySelector("[data-person-signature]");
  if (!note) return;
  const context = v3RouteContext, entryKey = JSON.stringify([context.entry || "", note.dataset.signatureId || personDetail.dataset.personIdentity]);
  if (musicPersonIdentityMotion?.entryKey === entryKey && musicPersonIdentityMotion.note === note) { musicPersonIdentityMotion.refresh(); return; }
  musicPersonIdentityMotion?.dispose(); musicPersonIdentityMotion = null;
  const effect = note._echoNoteEffect;
  let frame = 0, last = 0, visible = false, disposed = false, resonance = null, legacy = null;
  const flights = [];
  const owns = () => !disposed && note.isConnected && getRouteFromUrl().name === "person-detail"
    && !document.hidden && !document.documentElement.hasAttribute("data-v3-booting")
    && getComputedStyle(personDetail).visibility !== "hidden"
    && !note.parentElement?.closest('[hidden], [inert], [aria-hidden="true"]');
  const focusOwner = () => {
    const owner = v3RouteContext, active = document.activeElement;
    if (!owns() || owner.pending || owner.snapshot || musicPersonFocusOwners.has(owner)) return;
    if (active !== document.body && !active?.closest('[inert], [aria-hidden="true"]')) return;
    const heading = personDetail.querySelector("#person-detail-title");
    heading?.focus({ preventScroll: true });
    if (document.activeElement === heading) musicPersonFocusOwners.add(owner);
  };
  const hero = personDetail.querySelector("[data-person-note]");
  const stages = [["name", 0], ["labels", 120], ["photographs", 260], ["sets", 380], ["shows", 500], ["span", 640]];
  const restoring = (context.snapshot?.ui?.photoFocus?.open === true && context.snapshot.ui.open !== false)
    || (context.navigationCause !== "reload" && (context.snapshot || context.isResume || context.navigationCause === "bfcache"));
  const fresh = hero?.style && typeof note.animate === "function" && typeof IntersectionObserver === "function"
    && !reducedMotion.matches && !restoring && !musicPersonIdentityRevealVisits.has(entryKey);
  let identityPhase = fresh ? "waiting" : "done", identityElapsed = 0, identityLast = 0, intersectionSeen = false;
  const clearIdentity = () => {
    if (!hero) return;
    delete hero.dataset.personIdentityReveal;
    stages.forEach(([name]) => hero.style?.removeProperty("--person-identity-" + name));
  };
  const settleIdentity = () => {
    identityPhase = "done"; identityLast = 0; clearIdentity(); musicPersonIdentityRevealVisits.add(entryKey);
  };
  if (fresh) {
    hero.dataset.personIdentityReveal = "waiting";
    stages.forEach(([name]) => hero.style.setProperty("--person-identity-" + name, "0"));
  }
  const beginIdentity = () => {
    if (identityPhase !== "waiting" || awaitingSettle || !owns()) return;
    musicPersonIdentityRevealVisits.add(entryKey);
    if (intersectionSeen && !visible) { settleIdentity(); return; }
    identityPhase = "revealing"; identityLast = performance.now(); hero.dataset.personIdentityReveal = "revealing";
  };
  const advanceIdentity = now => {
    if (identityPhase !== "revealing") return;
    identityElapsed += identityLast ? Math.min(250, Math.max(0, now - identityLast)) : 0; identityLast = now;
    stages.forEach(([name, offset]) => {
      const progress = Math.max(0, Math.min(1, (identityElapsed - offset) / 360));
      hero.style.setProperty("--person-identity-" + name, String(progress * progress * (3 - 2 * progress)));
    });
    if (identityElapsed >= 1000) settleIdentity();
  };
  const selection = musicPersonSelection;
  const matching = selection?.rect && selection.id === note.dataset.signatureId && performance.now() - selection.at < 5000 && !reducedMotion.matches;
  let pendingFlight = matching, awaitingSettle = matching;
  if (pendingFlight) note.style.visibility = "hidden";
  const flight = () => {
    if (!pendingFlight || !owns()) return;
    const target = note.getBoundingClientRect(), source = selection.rect;
    if (!target.width || !target.height) return;
    pendingFlight = false; selection.sourceAnimation?.cancel(); musicPersonSelection = null;
    note.style.visibility = "";
    flights.push(note.animate([{ transform: "translate(" + (source.left + source.width / 2 - target.left - target.width / 2) + "px," +
      (source.top + source.height / 2 - target.top - target.height / 2) + "px) scale(" + source.width / target.width + ")" }, { transform: "none" }],
      { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" }));
    flights[0].finished.then(() => {
      if (disposed) return;
      awaitingSettle = false; beginIdentity(); focusOwner(); resonance?.sync(); legacy?.sync();
      if (!frame && owns() && (visible || resonance?.active() || legacy?.active()) && !reducedMotion.matches) frame = requestAnimationFrame(tick);
    }, () => {});
    flights.forEach(animation => animation.finished.then(() => animation.cancel(), () => {}));
  };
  const tick = now => {
    frame = 0;
    if (!owns() || (!visible && !resonance?.active() && !legacy?.active()) || reducedMotion.matches) { last = 0; note.removeAttribute("data-signature-visible"); return; }
    if (visible) {
      note.setAttribute("data-signature-visible", "");
      const delta = last ? Math.min(250, Math.max(0, now - last)) : 0; last = now;
      advanceMusicPeopleSignatureShimmer(effect, delta);
      advanceIdentity(now);
    } else { last = 0; note.removeAttribute("data-signature-visible"); }
    resonance?.advance(now); legacy?.advance(now);
    if (visible || resonance?.active() || legacy?.active()) frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; identityLast = 0;
    if (reducedMotion.matches) { pendingFlight = false; awaitingSettle = false; settleIdentity(); note.style.visibility = ""; flights.forEach(animation => animation.cancel()); effect.shimmer.setAttribute("opacity", "0"); }
    flight(); beginIdentity(); resonance?.sync(); legacy?.sync();
    flights.forEach(animation => {
      if (["finished", "idle"].includes(animation.playState)) return;
      if (owns()) { if (animation.playState === "paused") animation.play(); }
      else animation.pause();
    });
    if (!pendingFlight && flights.every(animation => ["finished", "idle"].includes(animation.playState))) focusOwner();
    if (owns() && (visible || resonance?.active() || legacy?.active()) && !reducedMotion.matches) frame = requestAnimationFrame(tick);
    else note.removeAttribute("data-signature-visible");
  };
  resonance = createMusicPersonResonanceReveal(note, entryKey, { owns, ready: () => identityPhase === "done", wake: sync,
    immediate: reducedMotion.matches || restoring || typeof note.animate !== "function" });
  legacy = createMusicPersonLegacyReveal(entryKey, { owns, wake: () => {
    if (!frame && owns() && legacy?.active() && !reducedMotion.matches) frame = requestAnimationFrame(tick);
  }, immediate: !!restoring || reducedMotion.matches,
    ready: () => {
      const preceding = personDetail.querySelector("[data-person-resonance]");
      return identityPhase === "done" && (!preceding || preceding.hidden || resonance?.done() || preceding.getBoundingClientRect().bottom <= personDetail.getBoundingClientRect().top);
    } });
  const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    visible = entries[0]?.isIntersecting === true; intersectionSeen = true;
    if (!visible && identityPhase === "revealing" && owns()) settleIdentity();
    sync();
  }, { root: personDetail, threshold: .1 }) : null;
  observer?.observe(note);
  const ownerObserver = typeof MutationObserver === "function" ? new MutationObserver(sync) : null;
  for (let node = note.parentElement; node; node = node.parentElement) ownerObserver?.observe(node, { attributes: true, attributeFilter: ["inert", "aria-hidden", "hidden", "data-v3-booting"] });
  document.addEventListener("visibilitychange", sync); reducedMotion.addEventListener("change", sync);
  musicPersonIdentityMotion = { entryKey, note, refresh() {
    resonance?.refresh(); legacy?.refresh();
    if (!frame && owns() && (visible || resonance?.active() || legacy?.active()) && !reducedMotion.matches) frame = requestAnimationFrame(tick);
  }, legacyRefresh(options) {
    legacy?.refresh(options);
    if (!frame && owns() && legacy?.active() && !reducedMotion.matches) frame = requestAnimationFrame(tick);
  }, dispose() {
    disposed = true; clearIdentity(); resonance?.dispose(); legacy?.dispose(); if (frame) cancelAnimationFrame(frame); observer?.disconnect(); ownerObserver?.disconnect();
    document.removeEventListener("visibilitychange", sync); reducedMotion.removeEventListener("change", sync);
    flights.forEach(animation => animation.cancel()); note.style.visibility = "";
    note.removeAttribute("data-signature-visible"); effect.shimmer.setAttribute("opacity", "0");
  } };
  sync();
}

// Melody v1: database identity owns variation; documented roles only select notation.
function getMusicPeopleSignatureDescriptor(person) {
  const normalizeId = value => {
    if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? String(value) : "";
    if (typeof value !== "string") return "";
    const id = value.trim();
    if (!id || id.length > 128) return "";
    if (/^\d+$/.test(id)) {
      const number = Number(id);
      return Number.isSafeInteger(number) && number > 0 ? String(number) : "";
    }
    if (/^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|nan|infinity)$/i.test(id)) return "";
    return /^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(id) && !/^(unknown|null|undefined|none|n\/?a)$/i.test(id) ? id : "";
  };
  const supplied = [person?.person_id, person?.backend_record?.person_id].filter(value => value != null);
  const ids = supplied.map(normalizeId);
  const id = ids.length && ids.every(value => value && value === ids[0]) ? ids[0] : "";
  if (!id) return { version: 1, id: "", role: "universal", families: [], seed: 0, color: "#e1c596", duration: 8, delay: 0 };

  const roles = Array.isArray(person.instrumentNames) ? person.instrumentNames.filter(value => typeof value === "string").join(" ").toLowerCase() : "";
  const families = new Set();
  const instruments = new Set();
  const withoutBassDrum = roles.replace(/\bbass\s+drums?\b/g, "");
  const strings = [
    ["guitar", /\bguitar(?:s|ists?)?\b/], ["bass", /\bbass(?:ists?)?\b/], ["violin", /\b(?:violin|fiddle)\b/],
    ["cello", /\bcello\b/], ["banjo", /\bbanjo\b/], ["mandolin", /\bmandolin\b/], ["ukulele", /\bukulele\b/]
  ];
  strings.forEach(([name, pattern]) => { if (pattern.test(withoutBassDrum)) { families.add("strings"); instruments.add(name); } });
  if (/\bstrings?\b/.test(roles)) families.add("strings");
  if (/\b(?:drums?|drummer|percussion|percussionist|cajon|timpani|cymbals?)\b/.test(roles)) families.add("percussion");
  if (/\b(?:keys|keyboard|keyboards|keyboardist|piano|pianist|organ|organist|synth|synthesizer)\b/.test(roles)) families.add("keys");
  if (/\b(?:vocals?|vocalist|voice|singer|singing)\b/.test(roles)) families.add("vocals");
  const sorted = [...families].sort();
  const blended = sorted.length > 1 || instruments.size > 1 || /\bmulti[ -]?instrument(?:alist|alists|al)?\b/.test(roles);
  let seed = 2166136261;
  for (const character of `melody:v1:${id}`) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  const palette = [[275, 62, 76], [307, 57, 75], [18, 46, 72], [37, 73, 73], [47, 73, 75]];
  const [hue, saturation, lightness] = palette[seed % palette.length];
  return {
    version: 1, id, seed, families: sorted, role: blended ? "blended" : sorted[0] || "universal",
    color: `hsl(${hue + ((seed >>> 5) % 9) - 4} ${saturation}% ${lightness + ((seed >>> 9) % 5) - 2}%)`,
    duration: 6 + (seed % 4001) / 1000, delay: -((seed >>> 12) % 10000) / 1000
  };
}

function createMusicPeopleSignature(descriptor) {
  const signature = document.createElement("span");
  signature.className = "music-people-note";
  signature.setAttribute("aria-hidden", "true");
  signature.dataset.melodySignature = String(descriptor.version);
  signature.dataset.signatureRole = descriptor.role;
  if (descriptor.id) signature.dataset.signatureId = descriptor.id;
  signature.style.setProperty("--melody-signature-color", descriptor.color);
  signature.style.setProperty("--melody-signature-duration", `${descriptor.duration}s`);
  signature.style.setProperty("--melody-signature-delay", `${descriptor.delay}s`);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("focusable", "false");
  const add = (tag, attributes, parent = svg) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    parent.appendChild(node);
    return node;
  };
  const unit = (descriptor.seed & 65535) / 65535;
  const headX = descriptor.id ? 21 + unit * 4 : 23;
  const headY = descriptor.id ? 45 + ((descriptor.seed >>> 16) / 65535) * 4 : 47;
  const stemX = headX + 8;
  const top = descriptor.id ? 10 + ((descriptor.seed >>> 7) % 401) / 100 : 12;
  const accent = add("g", { fill: "none", stroke: "currentColor", "stroke-width": 1.15, "stroke-linecap": "round", opacity: .6 });
  descriptor.families.forEach(family => {
    if (family === "strings") add("path", { d: "M5 16H23 M5 21H23 M5 26H23 M11 14V28 M18 19V23" }, accent);
    if (family === "percussion") add("path", { d: "M43 42L49 48 M49 42L43 48 M51 51L57 57 M57 51L51 57 M38 55H46" }, accent);
    if (family === "keys") add("path", { d: "M5 27H57 M5 32H57 M5 37H57 M47 29V35 M51 34V40" }, accent);
    if (family === "vocals") add("path", { d: "M47 30Q55 36 47 42 M51 25Q64 36 51 47" }, accent);
  });
  if (descriptor.role === "blended") {
    add("ellipse", { cx: 49, cy: 50, rx: 3.5, ry: 2.5, fill: "currentColor", stroke: "none", transform: "rotate(-20 49 50)" }, accent);
    add("path", { d: "M52 49V36 M52 36Q58 39 56 44", "stroke-width": 1.8 }, accent);
  }
  if (descriptor.id) {
    const dotY = 51 + ((descriptor.seed >>> 11) % 501) / 100;
    add("path", { d: `M7 ${dotY}H12 M9.5 ${dotY - 2}V${dotY + 2}` }, accent);
  }
  add("ellipse", { cx: headX, cy: headY, rx: 9, ry: 6, transform: `rotate(-${descriptor.id ? 16 + unit * 10 : 20} ${headX} ${headY})`, fill: "currentColor" });
  add("path", {
    d: `M${stemX} ${headY - 2}V${top} M${stemX} ${top}C${stemX + 1} ${top + 9} ${stemX + 15} ${top + 7} ${stemX + 13} ${top + 20}C${stemX + 9} ${top + 14} ${stemX + 4} ${top + 14} ${stemX} ${top + 11}`,
    fill: "none", stroke: "currentColor", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round"
  });
  signature.appendChild(svg);
  return signature;
}

let musicPeopleSignatureObserver = null;
let musicPeopleSignatureGeneration = 0;
let musicPeopleSignatureLifecycleBound = false;
let musicPeopleSignatureMountObserver = null;

function stopMusicPeopleSignatureMotion() {
  musicPeopleSignatureGeneration += 1;
  musicPeopleSignatureObserver?.disconnect();
  musicPeopleSignatureObserver = null;
  musicPeopleList?.querySelectorAll("[data-signature-visible]").forEach(note => note.removeAttribute("data-signature-visible"));
}

function syncMusicPeopleSignatureMotion() {
  stopMusicPeopleSignatureMotion();
  if (!musicPeopleSignatureLifecycleBound) {
    document.addEventListener("visibilitychange", syncMusicPeopleSignatureMotion);
    reducedMotion.addEventListener?.("change", syncMusicPeopleSignatureMotion);
    if (musicNexusShell && typeof MutationObserver === "function") {
      musicPeopleSignatureMountObserver = new MutationObserver(syncMusicPeopleSignatureMotion);
      musicPeopleSignatureMountObserver.observe(musicNexusShell, { attributes: true, attributeFilter: ["aria-hidden", "inert", "hidden"] });
    }
    musicPeopleSignatureLifecycleBound = true;
  }
  if (!musicPeopleList || !musicPeopleIndex?.isConnected || !musicPeopleIndex.classList.contains("is-active")
    || musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]') || document.hidden || reducedMotion.matches
    || typeof IntersectionObserver !== "function") return;
  const generation = musicPeopleSignatureGeneration;
  musicPeopleSignatureObserver = new IntersectionObserver(entries => {
    if (generation !== musicPeopleSignatureGeneration) return;
    entries.forEach(({ target, isIntersecting }) => {
      if (target.isConnected) target.toggleAttribute("data-signature-visible", isIntersecting);
    });
  }, { root: musicPeopleList, threshold: .01 });
  musicPeopleList.querySelectorAll("[data-signature-id]").forEach(note => musicPeopleSignatureObserver.observe(note));
}

function createMusicPeopleRow(person) {
  const row = document.createElement("button");
  row.className = "music-people-row";
  row.type = "button";
  row.dataset.personId = person.personId;
  row.dataset.peopleCategory = person.categoryFilterValue;
  row.classList.toggle("is-friend", person.categoryFilterValue === "friend");
  row.classList.toggle("is-fallen", person.categoryFilterValue === "the fallen");
  row.classList.toggle("is-active", person.personId === activeMusicPeopleId);
  row.setAttribute("aria-pressed", String(person.personId === activeMusicPeopleId));
  const documented = values => Array.isArray(values) ? values.filter(value => typeof value === "string")
    .map(value => value.trim()).filter(value => value && !/^(unknown|n\/a|not available|bands pending|instrument pending)$/i.test(value)) : [];
  const instruments = documented(person.instrumentNames);
  const bands = documented(person.bandNames);
  row.setAttribute("aria-label", [person.name, instruments.join(", "), bands.join(", ")].filter(Boolean).join(", "));

  const signature = createMusicPeopleSignature(getMusicPeopleSignatureDescriptor(person));

  const name = document.createElement("span");
  name.className = "music-people-name";
  name.textContent = person.name;
  row.append(signature, name);
  if (instruments.length) {
    const instrument = document.createElement("span");
    instrument.className = "music-people-instrument";
    instrument.textContent = instruments.join(", ");
    row.appendChild(instrument);
  }
  if (bands.length) {
    const band = document.createElement("span");
    band.className = "music-people-band";
    band.textContent = bands.join(", ");
    row.appendChild(band);
  }
  row.addEventListener("click", () => {
    enterMusicPersonNote(person, row);
  });
  return row;
}

let musicPeopleTuningOpen = false;
let musicPeopleTuningListenersBound = false;
let musicPeopleTuningMountObserver = null;
const musicPeopleTuningRailOffsets = new Map();

function rememberMusicPeopleTuningRails() {
  if (!musicPeopleTuningOpen || !isMusicPeopleTuningVisible()) return;
  const panel = musicPeopleIndex.querySelector("[data-music-people-tuning-panel]");
  if (!panel || panel.hidden || !panel.getClientRects().length) return;
  panel.querySelectorAll("[data-music-people-tuning-rail]").forEach(rail => {
    if (rail.clientWidth > 0) musicPeopleTuningRailOffsets.set(rail.dataset.musicPeopleTuningRail, rail.scrollLeft);
  });
}

function restoreMusicPeopleTuningRails() {
  const panel = musicPeopleIndex?.querySelector("[data-music-people-tuning-panel]");
  if (!musicPeopleTuningOpen || !panel || panel.hidden) return;
  panel.querySelectorAll("[data-music-people-tuning-rail]").forEach(rail => {
    if (rail.clientWidth > 0 && musicPeopleTuningRailOffsets.has(rail.dataset.musicPeopleTuningRail)) {
      rail.scrollLeft = musicPeopleTuningRailOffsets.get(rail.dataset.musicPeopleTuningRail);
    }
  });
}


function isMusicPeopleTuningVisible() {
  return Boolean(musicPeopleIndex?.isConnected && musicPeopleIndex.classList.contains("is-active")
    && !musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]')
    && getRouteFromUrl().name === "music-people" && musicPeopleIndex.getClientRects().length);
}

function setMusicPeopleTuningOpen(isOpen, moveFocus = false) {
  rememberMusicPeopleTuningRails();
  musicPeopleTuningOpen = Boolean(isOpen && isMusicPeopleTuningVisible());
  const filters = musicPeopleIndex?.querySelector("[data-music-people-filters]");
  const sigil = filters?.querySelector("[data-music-people-tuning-sigil]");
  const panel = filters?.querySelector("[data-music-people-tuning-panel]");
  sigil?.setAttribute("aria-expanded", String(musicPeopleTuningOpen));
  if (panel) {
    panel.hidden = !musicPeopleTuningOpen;
    panel.inert = !musicPeopleTuningOpen;
  }
  restoreMusicPeopleTuningRails();
  syncMusicPeopleEchoes();
  if (moveFocus && isMusicPeopleTuningVisible()) {
    const target = musicPeopleTuningOpen ? panel?.querySelector("[data-music-people-filter='search']") : sigil;
    target?.focus({ preventScroll: true });
  }
}

function createMusicPeopleFilterRail(labelText, fieldName, options, activeValue, rows) {
  const group = document.createElement("div");
  group.className = "music-people-tuning-group";
  group.dataset.musicPeopleTuningGroup = fieldName;
  const label = document.createElement("span");
  label.className = "music-people-tuning-group-title";
  label.textContent = labelText;
  const rail = document.createElement("div");
  rail.className = "music-people-tuning-rail";
  rail.dataset.musicPeopleTuningRail = fieldName;
  rail.setAttribute("role", "group");
  rail.setAttribute("aria-label", labelText);
  rail.addEventListener("scroll", () => {
    if (musicPeopleTuningOpen && isMusicPeopleTuningVisible() && rail.clientWidth > 0) {
      musicPeopleTuningRailOffsets.set(fieldName, rail.scrollLeft);
    }
  }, { passive: true });
  const choices = [{ value: "", label: "All" }, ...options.map(option => typeof option === "object" ? option : { value: option, label: option })];
  const letters = new Set(rows.map(person => person.letter));
  choices.forEach(option => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "music-people-tuning-option";
    button.dataset.musicPeopleFilter = fieldName;
    button.dataset.musicPeopleValue = option.value;
    button.setAttribute("aria-pressed", String(option.value === activeValue));
    button.setAttribute("aria-label", `${labelText}: ${option.label}`);
    if (fieldName === "letter" && option.value && !letters.has(option.value)) button.disabled = true;
    if (fieldName === "instrument") {
      const symbol = document.createElement("span");
      symbol.className = "music-people-tuning-symbol";
      symbol.setAttribute("aria-hidden", "true");
      const instrument = option.value.toLowerCase();
      symbol.textContent = /drum|percussion|cymbal/.test(instrument) ? "𝄽"
        : /guitar|bass|strings|violin|cello/.test(instrument) ? "♫"
        : /piano|keys|keyboard|organ|synth/.test(instrument) ? "♮"
        : /vocal|voice|singer/.test(instrument) ? "◉" : "♪";
      button.appendChild(symbol);
    }
    const text = document.createElement("span");
    text.textContent = option.label;
    button.appendChild(text);
    button.addEventListener("click", event => {
      setMusicPeopleTuningOpen(false);
      updateMusicPeopleFilter(fieldName, option.value, event);
      setMusicPeopleTuningOpen(false, true);
    });
    rail.appendChild(button);
  });
  group.append(label, rail);
  return group;
}

function createMusicPeopleFilters(rows) {
  if (!musicPeopleTuningListenersBound) {
    document.addEventListener("pointerdown", event => {
      if (!musicPeopleTuningOpen || event.defaultPrevented) return;
      if (!isMusicPeopleTuningVisible()) { setMusicPeopleTuningOpen(false); return; }
      const filters = musicPeopleIndex?.querySelector("[data-music-people-filters]");
      if (!event.composedPath().includes(filters)) setMusicPeopleTuningOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !event.defaultPrevented && musicPeopleTuningOpen && isMusicPeopleTuningVisible()) {
        event.preventDefault();
        setMusicPeopleTuningOpen(false, true);
      }
    });
    if (musicNexusShell && typeof MutationObserver === "function") {
      musicPeopleTuningMountObserver = new MutationObserver(() => {
        if (musicPeopleTuningOpen && !isMusicPeopleTuningVisible()) setMusicPeopleTuningOpen(false);
      });
      musicPeopleTuningMountObserver.observe(musicNexusShell, { attributes: true, attributeFilter: ["aria-hidden", "inert", "hidden"] });
    }
    musicPeopleTuningListenersBound = true;
  }
  const filters = document.createElement("section");
  filters.className = "music-people-filters";
  filters.dataset.musicPeopleFilters = "";
  filters.setAttribute("aria-label", "Tune the Chorus");
  filters.addEventListener("focusout", event => {
    if (musicPeopleTuningOpen && event.relatedTarget && !filters.contains(event.relatedTarget)) setMusicPeopleTuningOpen(false);
  });
  const active = Boolean(activeMusicPeopleSearch || activeMusicPeopleLetterFilter || activeMusicPeopleCategoryFilter || activeMusicPeopleInstrumentFilter);
  filters.toggleAttribute("data-active-filters", active);
  const sigil = document.createElement("button");
  sigil.type = "button";
  sigil.className = "music-people-tuning-sigil";
  sigil.dataset.musicPeopleTuningSigil = "";
  sigil.setAttribute("aria-expanded", String(musicPeopleTuningOpen));
  sigil.setAttribute("aria-controls", "music-people-tuning-panel");
  sigil.setAttribute("aria-label", active ? "Tune the Chorus, filters active" : "Tune the Chorus");
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.classList.add("music-people-tuning-note");
  icon.setAttribute("viewBox", "0 0 64 64");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const note = document.createElementNS("http://www.w3.org/2000/svg", "path");
  note.setAttribute("d", "M31 45V12 M31 12C32 21 46 19 44 32C40 26 35 26 31 23 M31 45C31 49 26 53 21 53C16 53 13 50 15 46C17 42 23 40 27 41C30 42 31 43 31 45Z");
  note.setAttribute("fill", "currentColor");
  note.setAttribute("stroke", "currentColor");
  note.setAttribute("stroke-width", "2.5");
  note.setAttribute("stroke-linecap", "round");
  note.setAttribute("stroke-linejoin", "round");
  icon.appendChild(note);
  const title = document.createElement("span");
  title.textContent = "Tune the Chorus";
  sigil.append(icon, title);
  sigil.addEventListener("click", () => setMusicPeopleTuningOpen(!musicPeopleTuningOpen, true));

  const panel = document.createElement("div");
  panel.className = "music-people-tuning-panel";
  panel.id = "music-people-tuning-panel";
  panel.dataset.musicPeopleTuningPanel = "";
  panel.hidden = !musicPeopleTuningOpen;
  panel.inert = !musicPeopleTuningOpen;
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "Chorus filters");
  const form = document.createElement("form");
  form.className = "music-people-tuning-search";
  form.dataset.musicPeopleTuningSearch = "";
  const searchLabel = document.createElement("label");
  searchLabel.className = "music-people-tuning-search-label";
  const searchText = document.createElement("span");
  searchText.textContent = "Search People";
  const searchInput = document.createElement("input");
  searchInput.className = "music-people-search-input";
  searchInput.type = "search";
  searchInput.autocomplete = "off";
  searchInput.enterKeyHint = "search";
  searchInput.placeholder = "Name, band or instrument";
  searchInput.value = activeMusicPeopleSearch;
  searchInput.dataset.musicPeopleFilter = "search";
  searchInput.addEventListener("input", event => updateMusicPeopleFilter("search", searchInput.value, event));
  searchLabel.append(searchText, searchInput);
  form.addEventListener("submit", event => {
    event.preventDefault();
    setMusicPeopleTuningOpen(false, true);
  });
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "Reset";
  reset.dataset.musicPeopleTuningAction = "reset";
  reset.addEventListener("click", event => {
    setMusicPeopleTuningOpen(false);
    resetMusicPeopleFilters(event);
    setMusicPeopleTuningOpen(false, true);
  });
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close";
  close.dataset.musicPeopleTuningAction = "close";
  close.addEventListener("click", () => setMusicPeopleTuningOpen(false, true));
  form.append(searchLabel, reset, close);
  panel.append(
    form,
    createMusicPeopleFilterRail("A–Z", "letter", musicPeopleAlphabet, activeMusicPeopleLetterFilter, rows),
    createMusicPeopleFilterRail("Category", "category", getMusicPeopleCategoryOptions(rows), activeMusicPeopleCategoryFilter, rows),
    createMusicPeopleFilterRail("Instrument", "instrument", getMusicPeopleInstrumentOptions(rows), activeMusicPeopleInstrumentFilter, rows)
  );
  filters.append(sigil, panel);
  return filters;
}

function getMusicPeopleFilterFocusMeta() {
  rememberMusicPeopleTuningRails();
  const active = document.activeElement;
  const filters = musicPeopleIndex?.querySelector("[data-music-people-filters]");
  if (!active || !filters?.contains(active)) return null;
  return {
    filterName: active.dataset.musicPeopleFilter || "",
    optionValue: active.dataset.musicPeopleValue ?? null,
    action: active.dataset.musicPeopleTuningAction || "",
    sigil: active.hasAttribute("data-music-people-tuning-sigil"),
    selectionStart: typeof active.selectionStart === "number" ? active.selectionStart : null,
    selectionEnd: typeof active.selectionEnd === "number" ? active.selectionEnd : null
  };
}

function restoreMusicPeopleFilterFocus(focusMeta) {
  if (!focusMeta || !musicPeopleIndex) return;
  window.requestAnimationFrame(() => {
    if (!musicPeopleIndex.isConnected || musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]')) return;
    const filters = musicPeopleIndex.querySelector("[data-music-people-filters]");
    if (!filters) return;
    restoreMusicPeopleTuningRails();
    if (document.activeElement !== document.body && document.activeElement !== document.documentElement) return;
    let target = filters.querySelector("[data-music-people-tuning-sigil]");
    if (musicPeopleTuningOpen && !focusMeta.sigil) {
      target = focusMeta.action
        ? [...filters.querySelectorAll("[data-music-people-tuning-action]")].find(node => node.dataset.musicPeopleTuningAction === focusMeta.action)
        : [...filters.querySelectorAll("[data-music-people-filter]")].find(node => node.dataset.musicPeopleFilter === focusMeta.filterName
          && (focusMeta.optionValue === null || node.dataset.musicPeopleValue === focusMeta.optionValue));
    }
    target?.focus({ preventScroll: true });
    if (target?.dataset.musicPeopleFilter === "search" && focusMeta.selectionStart !== null) {
      target.setSelectionRange?.(focusMeta.selectionStart, focusMeta.selectionEnd ?? focusMeta.selectionStart);
    }
  });
}

function updateMusicPeopleFilter(filterName, value, event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "people");
  const nextValue = getMusicPeopleText(value);
  if (filterName === "search") {
    activeMusicPeopleSearch = nextValue;
  } else if (filterName === "letter") {
    activeMusicPeopleLetterFilter = musicPeopleAlphabet.includes(nextValue) ? nextValue : "";
  } else if (filterName === "category") {
    activeMusicPeopleCategoryFilter = nextValue.toLowerCase();
  } else if (filterName === "instrument") {
    activeMusicPeopleInstrumentFilter = nextValue;
  }
  renderMusicPeopleIndex();
  reportMusicArchiveControl(event, "people", analyticsBefore, filterName === "search" ? "search" : "filter");
}

function resetMusicPeopleFilters(event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "people");
  activeMusicPeopleSearch = "";
  activeMusicPeopleLetterFilter = "";
  activeMusicPeopleCategoryFilter = "";
  activeMusicPeopleInstrumentFilter = "";
  renderMusicPeopleIndex();
  reportMusicArchiveControl(event, "people", analyticsBefore, "filter");
}

let musicPeoplePresentationMode = "score";
const musicPeoplePresentationScroll = { score: 0, directory: 0 };

function rememberMusicPeoplePresentationScroll() {
  const mode = musicPeopleIndex?.dataset.peoplePresentation;
  if (["score", "directory"].includes(mode) && musicPeopleList?.clientHeight
    && !musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]')) {
    musicPeoplePresentationScroll[mode] = musicPeopleList.scrollTop;
  }
}
function setMusicPeoplePresentation(mode) {
  if (!["score", "directory"].includes(mode) || mode === musicPeoplePresentationMode) return;
  rememberMusicPeoplePresentationScroll();
  musicPeoplePresentationMode = mode;
  renderMusicPeopleIndex({ restorePresentation: true });
  const target = mode === "directory"
    ? musicPeopleList.querySelector("[data-music-people-return-score]")
    : musicPeopleIndex.querySelector("[data-music-people-tuning-sigil]");
  target?.focus({ preventScroll: true });
}
function createMusicPeopleDirectoryHeader() {
  const header = document.createElement("div");
  header.className = "music-people-directory-header";
  const heading = document.createElement("h3");
  heading.id = "music-people-directory-title";
  heading.className = "music-people-directory-title";
  heading.textContent = "Archive directory";
  const back = document.createElement("button");
  back.type = "button";
  back.className = "music-people-directory-jump";
  back.dataset.musicPeopleReturnScore = "";
  back.textContent = "Living Score";
  back.addEventListener("click", () => setMusicPeoplePresentation("score"));
  header.append(heading, back);
  return header;
}

let musicPeopleEchoController = null;
let musicPeopleEchoMemory = null;

// Ordered-population seam: current verified, filtered alphabetical rows only.
function getMusicPeopleEchoPopulation(rows) {
  return rows.map((person, index) => {
    const descriptor = getMusicPeopleSignatureDescriptor(person);
    return { person, descriptor, key: descriptor.id ? "id:" + descriptor.id : "row:" + index, index };
  });
}

const musicPeopleEchoVisits = new Map();
let musicPeopleEchoVisitOwner = null;

function captureMusicPeopleEchoVisitOwner() {
  if (getRouteFromUrl().name === "music-people" && v3RouteContext.route?.name === "music-people"
    && typeof v3RouteContext.entry === "string" && v3RouteContext.entry) {
    musicPeopleEchoVisitOwner = { context: v3RouteContext, entry: v3RouteContext.entry };
  }
}

function shuffleMusicPeopleEchoKeys(keys, random = Math.random) {
  const shuffled = [...keys];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function getMusicPeopleEchoVisit(rows) {
  captureMusicPeopleEchoVisitOwner();
  if (musicPeopleEchoVisitOwner?.context !== v3RouteContext || v3RouteContext.route?.name !== "music-people"
    || musicPeopleEchoVisitOwner.entry !== v3RouteContext.entry) return null;
  const canonical = getMusicPeopleEchoPopulation(rows);
  const fingerprint = JSON.stringify(canonical.map(record =>
    record.descriptor.id ? record.key : record.key + ":" + record.person.personId).sort());
  const cacheKey = JSON.stringify([v3RouteContext.entry, fingerprint]);
  let visit = musicPeopleEchoVisits.get(cacheKey);
  if (!visit) {
    visit = { entry: v3RouteContext.entry, order: shuffleMusicPeopleEchoKeys(canonical.map(record => record.key)), memory: null };
    musicPeopleEchoVisits.set(cacheKey, visit);
    if (musicPeopleEchoVisits.size > 24) musicPeopleEchoVisits.delete(musicPeopleEchoVisits.keys().next().value);
  }
  const byKey = new Map(canonical.map(record => [record.key, record]));
  return { visit, pool: visit.order.map(key => byKey.get(key)).filter(Boolean) };
}

let musicPeopleEchoNoteSequence = 0;
let musicPeopleEchoNameSequence = 0;

// Score-only paint layers: the persistent glyph remains unchanged beneath a masked sweep.
function createMusicPeopleEchoNote(descriptor) {
  const note = createMusicPeopleSignature(descriptor);
  const svg = note.querySelector("svg");
  const instance = ++musicPeopleEchoNoteSequence;
  const prefix = `melody-echo-note-${instance}`;
  const add = (tag, attributes, parent) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    parent.appendChild(node);
    return node;
  };
  const glyph = document.createElementNS("http://www.w3.org/2000/svg", "g");
  glyph.id = `${prefix}-glyph`;
  glyph.dataset.echoNoteGlyph = "";
  while (svg.firstChild) glyph.appendChild(svg.firstChild);
  const definitions = add("defs", {}, svg);
  const gradient = add("linearGradient", { id: `${prefix}-light`, x1: "0%", y1: "0%", x2: "100%", y2: "0%" }, definitions);
  [[0, 0, "#9e91ad"], [28, .28, "#9e91ad"], [43, .65, "#f3e8ff"], [49, 1, "#fff"],
    [55, .85, "#fff"], [68, .18, "#cbbfda"], [100, 0, "#cbbfda"]]
    .forEach(([offset, opacity, color]) => add("stop", { offset: `${offset}%`, "stop-color": color, "stop-opacity": opacity }, gradient));
  const mask = add("mask", { id: `${prefix}-mask`, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 64, height: 64, "mask-type": "alpha" }, definitions);
  add("use", { href: `#${prefix}-glyph` }, mask);
  svg.appendChild(glyph);
  const shimmer = add("g", { mask: `url(#${prefix}-mask)`, opacity: 0, "data-echo-note-shimmer": "" }, svg);
  const band = add("rect", { x: -16, y: 0, width: 32, height: 64, fill: `url(#${prefix}-light)`, transform: "translate(-16 0)" }, shimmer);
  svg.dataset.echoNote = "";
  svg.style.setProperty("--echo-note-opacity", "0");
  let visualSeed = (descriptor.seed ^ Math.imul(instance, 2654435761) ^ (performance.now() * 1000)) >>> 0 || 1;
  const random = () => {
    visualSeed ^= visualSeed << 13;
    visualSeed ^= visualSeed >>> 17;
    visualSeed ^= visualSeed << 5;
    return (visualSeed >>> 0) / 4294967296;
  };
  note._echoNoteEffect = { svg, shimmer, band, random, wait: null, firstSweep: true,
    sweep: -1, duration: 1000, lastTime: 0, alpha: 0, arrival: 0, arrivalDelay: 0, arrivalTime: 0, arrivalVisible: false };
  return note;
}

function createMusicPeopleEchoToken(record, slotIndex) {
  const { person, descriptor, index } = record;
  const echo = document.createElement("button");
  echo.type = "button";
  echo.className = "music-people-echo";
  echo.id = descriptor.id ? `music-people-echo-id-${encodeURIComponent(descriptor.id)}` : `music-people-echo-row-${index}`;
  echo.dataset.musicPeopleEcho = person.personId;
  echo.dataset.echoPersonKey = record.key;
  echo.setAttribute("aria-label", person.name);
  echo.style.setProperty("--echo-depth", String(descriptor.id ? .9 + ((descriptor.seed >>> 12) % 23) / 100 : 1));
  echo.style.setProperty("--echo-pitch-y", `${descriptor.id ? ((descriptor.seed >>> 16) % 5 - 2) * 4.5 : 0}px`);
  const name = document.createElement("span");
  name.className = "music-people-echo-name";
  name.textContent = person.name;
  if (descriptor.id && typeof IntersectionObserver === "function") {
    echo.dataset.echoNameMotion = "caption";
    let nameSeed = (descriptor.seed ^ Math.imul(++musicPeopleEchoNameSequence, 2246822519) ^ (performance.now() * 1000)) >>> 0 || 1;
    const random = () => {
      nameSeed ^= nameSeed << 13;
      nameSeed ^= nameSeed >>> 17;
      nameSeed ^= nameSeed << 5;
      return (nameSeed >>> 0) / 4294967296;
    };
    echo._echoNameEffect = { node: name, random, phase: "waiting", elapsed: 0, wait: null, opacity: 0,
      served: false, lastTime: 0, hovered: null, pressed: false, interacting: false };
    name.style.setProperty("--echo-name-opacity", "0");
  }
  const note = createMusicPeopleEchoNote(descriptor);
  holdMusicPersonReturnTarget(note, echo.id);
  echo._echoNoteEffect = note._echoNoteEffect;
  echo.append(note, name);
  echo.addEventListener("click", () => {
    enterMusicPersonNote(person, echo);
  });
  return echo;
}

function stopMusicPeopleEchoes() {
  musicPeopleEchoController?.dispose();
}
function syncMusicPeopleEchoes() {
  musicPeopleEchoController?.sync();
}

function startMusicPeopleEchoes() {
  const scene = musicPeopleList?.querySelector("[data-music-people-echoes]");
  if (!scene || musicPeopleEchoController) return;
  const discovery = getMusicPeopleEchoVisit(scene._echoRows);
  if (!discovery) return;
  const { visit, pool } = discovery;
  if (!pool.length) return;
  const populationKey = JSON.stringify(pool.map(record => record.key));
  const saved = visit.memory?.entry === visit.entry && visit.memory.populationKey === populationKey ? visit.memory : null;
  const ledger = { pending: [...(saved?.pending || visit.order)], served: [...(saved?.served || [])], cursor: saved?.cursor || 0, cycle: saved?.cycle || 0 };
  const field = scene.querySelector("[data-music-people-staff]");
  const manual = scene.querySelector("[data-music-people-echo-controls]");
  const records = new Map(pool.map(record => [record.key, record]));
  const session = { scene, lanes: [], frame: 0, pendingResize: false,
    manualStart: saved?.manualStart || 0, width: 0, desktop: null, static: false, disposed: false };
  const cleanup = [];
  const active = new Set();
  const alive = () => musicPeopleEchoController === session && !session.disposed;
  const ownsView = () => Boolean(musicPeopleIndex?.isConnected && musicPeopleIndex.classList.contains("is-active")
    && !musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]')
    && getRouteFromUrl().name === "music-people" && musicPeoplePresentationMode === "score" && !scene.hidden && !document.hidden);
  const interacting = lane => lane.hovered || lane.focused || lane.held;
  const busy = () => session.lanes.some(interacting);
  const progress = slot => slot.animation ? Math.min(1, Math.max(0, Number(slot.animation.currentTime || 0) / slot.duration)) : slot.progress || 0;
  const snapshot = () => ({
    entry: visit.entry, populationKey, order: [...visit.order], cursor: ledger.cursor, cycle: ledger.cycle,
    pending: [...ledger.pending], served: [...ledger.served], manualStart: session.manualStart,
    static: session.static, laneCount: session.lanes.length, spacingKey: session.spacingKey,
    pinnedKey: session.lanes.flatMap(lane => lane.slots).find(slot => slot.button === document.activeElement)?.record?.key || session.pinnedKey || "",
    slots: session.lanes.flatMap(lane => lane.slots.map(slot => {
      const phase = progress(slot);
      const released = Boolean(slot.released || slot.waiting || (!session.static && (slot.animation?.playState === "finished" || phase >= 1)));
      const effect = slot.button?._echoNoteEffect;
      const preservingArrival = musicPeoplePresentationMode === "score" && getRouteFromUrl().name === "music-people"
        && v3RouteContext.route?.name === "music-people" && v3RouteContext.entry === visit.entry;
      return { key: released ? "" : slot.record?.key || "", ordinal: slot.ordinal, progress: phase, released,
        arrival: preservingArrival ? effect?.arrival ?? 1 : 1, arrivalDelay: preservingArrival ? effect?.arrivalDelay || 0 : 0,
        shimmer: effect ? { firstSweep: effect.firstSweep, wait: effect.wait, duration: effect.duration, sweep: effect.sweep } : null,
        name: slot.button?._echoNameEffect ? (({ phase, elapsed, wait, opacity, served }) => ({ phase, elapsed, wait, opacity, served }))(slot.button._echoNameEffect) : null };
    }))
  });
  const listen = (node, type, handler, options) => {
    node.addEventListener(type, handler, options);
    cleanup.push(() => node.removeEventListener(type, handler, options));
  };
  const pauseNoteEffect = slot => {
    const effect = slot.button?._echoNoteEffect;
    if (!effect) return;
    effect.lastTime = 0;
  };
  const unwatch = slot => {
    pauseNoteEffect(slot);
    slot.button?._echoNoteEffect?.shimmer.setAttribute("opacity", "0");
    if (slot.button?._echoNameEffect) slot.button._echoNameEffect.lastTime = 0;
    const note = slot.button?.querySelector("[data-signature-id]");
    if (note) musicPeopleSignatureObserver?.unobserve(note);
  };
  const markServed = key => {
    const index = ledger.pending.indexOf(key);
    if (index < 0) return;
    ledger.pending.splice(index, 1);
    ledger.served.push(key);
    ledger.cursor = ledger.served.length;
  };
  const nextRecord = () => {
    if (!ledger.pending.length) {
      ledger.pending = [...visit.order];
      ledger.served = [];
      ledger.cursor = 0;
      ledger.cycle += 1;
    }
    const key = ledger.pending.find(candidate => !active.has(candidate));
    if (!key) return null;
    markServed(key);
    return records.get(key);
  };
  const position = slot => -slot.width + progress(slot) * (session.width + slot.width);
  const freeze = slot => {
    if (!slot.animation) return;
    slot.wrapper.style.transform = `translate3d(${position(slot)}px, -50%, 0)`;
    slot.animation.cancel();
    slot.animation = null;
  };
  const setAccessible = (slot, visible) => {
    if (!slot.button || slot.accessible === visible) return;
    slot.accessible = visible;
    slot.button.tabIndex = visible ? 0 : -1;
    slot.button.inert = !visible;
    slot.button.setAttribute("aria-hidden", String(!visible));
  };
  const setCaptionVisible = (slot, visible) => {
    if (!slot.button || session.static || slot.captionVisible === visible) return;
    slot.captionVisible = visible;
    slot.button.toggleAttribute("data-echo-caption-visible", visible);
  };
  const notePresentationActive = () => !session.static && ownsView() && !musicPeopleTuningOpen && !musicPeopleList.inert
    && !["loading", "holding"].includes(musicPeopleIndex.dataset.peopleLoading);
  const ensureTick = () => {
    const pendingArrival = notePresentationActive() && session.lanes.some(lane => lane.slots.some(slot => {
      const effect = slot.button?._echoNoteEffect;
      return effect?.arrivalVisible && effect.arrival < 1;
    }));
    if (!session.frame && (pendingArrival || session.lanes.some(lane => lane.running && lane.slots.some(slot => slot.animation?.playState === "running")))) session.frame = requestAnimationFrame(tick);
  };
  const recycle = (lane, slot, completed = null) => {
    if (!alive() || !session.lanes.includes(lane) || !lane.slots.includes(slot) || !slot.wrapper.isConnected) return;
    if (completed ? slot.animation !== completed : !slot.waiting) return;
    if (interacting(lane) || !ownsView() || musicPeopleTuningOpen || !lane.visible) { slot.waiting = true; return; }
    if (!slot.released) {
      unwatch(slot);
      active.delete(slot.record.key);
      setAccessible(slot, false);
      setCaptionVisible(slot, false);
      freeze(slot);
      slot.progress = 1;
      slot.released = true;
      slot.record = null;
      slot.button = null;
      slot.wrapper.replaceChildren();
      slot.wrapper.removeAttribute("data-echo-token");
      slot.wrapper.dataset.echoWaiting = "";
    }
    const record = nextRecord();
    if (!record) { slot.waiting = true; return; }
    slot.record = record;
    active.add(record.key);
    slot.animation?.cancel();
    slot.button = createMusicPeopleEchoToken(record, slot.ordinal);
    slot.wrapper.replaceChildren(slot.button);
    slot.wrapper.dataset.echoToken = record.key;
    slot.accessible = null;
    slot.captionVisible = null;
    slot.waiting = false;
    slot.released = false;
    slot.wrapper.removeAttribute("data-echo-waiting");
    animateSlot(lane, slot, 0);
    const note = slot.button.querySelector("[data-signature-id]");
    if (note) musicPeopleSignatureObserver?.observe(note);
    session.sync();
  };
  const animateSlot = (lane, slot, phase) => {
    const oldWidth = Math.min(168, Math.max(112, session.width * .42));
    const referenceDuration = Math.max(24000, Math.min(70000, (session.width + oldWidth) / 28 * 1000));
    const referenceVelocity = (session.width + oldWidth) / referenceDuration;
    slot.duration = (session.width + slot.width) / (referenceVelocity * 1.25);
    slot.animation = slot.wrapper.animate([
      { transform: `translate3d(${-slot.width}px, -50%, 0)` },
      { transform: `translate3d(${session.width}px, -50%, 0)` }
    ], { duration: slot.duration, easing: "linear", fill: "both" });
    slot.animation.pause();
    slot.animation.currentTime = phase * slot.duration;
    if (lane.running) slot.animation.play();
    const animation = slot.animation;
    animation.finished.then(() => {
      if (slot.animation === animation) recycle(lane, slot, animation);
    }, () => {});
    setAccessible(slot, false);
  };
  const updateNoteEffect = (lane, slot, viewport, now) => {
    const effect = slot.button?._echoNoteEffect;
    if (!effect) return;
    const bounds = effect.svg.getBoundingClientRect();
    const staff = lane.node.getBoundingClientRect();
    const left = Math.max(viewport.left + musicPeopleList.clientLeft, staff.left);
    const right = Math.min(viewport.left + musicPeopleList.clientLeft + musicPeopleList.clientWidth, staff.right);
    const top = Math.max(viewport.top + musicPeopleList.clientTop, staff.top);
    const bottom = Math.min(viewport.top + musicPeopleList.clientTop + musicPeopleList.clientHeight, staff.bottom);
    const overlapX = Math.max(0, Math.min(bounds.right, right) - Math.max(bounds.left, left));
    const overlapY = Math.max(0, Math.min(bounds.bottom, bottom) - Math.max(bounds.top, top));
    const fraction = bounds.width && bounds.height ? Math.min(1, overlapX / bounds.width, overlapY / bounds.height) : 0;
    const geometryAlpha = fraction * fraction * (3 - 2 * fraction);
    const visible = geometryAlpha > 0 && notePresentationActive();
    effect.arrivalVisible = visible;
    const arrivalElapsed = visible && effect.arrivalTime ? Math.min(250, Math.max(0, now - effect.arrivalTime)) : 0;
    effect.arrivalTime = visible ? now : 0;
    if (visible && effect.arrival < 1) {
      const delay = Math.min(effect.arrivalDelay, arrivalElapsed);
      effect.arrivalDelay -= delay;
      effect.arrival = Math.min(1, effect.arrival + (arrivalElapsed - delay) / 500);
    }
    const running = visible && lane.running;
    const elapsed = running && effect.lastTime ? Math.min(250, Math.max(0, now - effect.lastTime)) : 0;
    const materialization = effect.arrival * effect.arrival * (3 - 2 * effect.arrival);
    const alpha = geometryAlpha * materialization;
    if (alpha !== effect.alpha) {
      effect.alpha = alpha;
      effect.svg.style.setProperty("--echo-note-opacity", alpha.toFixed(3));
    }
    if (!running || effect.arrival < 1 || musicPeopleIndex.dataset.peopleLoading || geometryAlpha < .999) {
      pauseNoteEffect(slot);
      return;
    }
    effect.lastTime = now;
    const velocity = (session.width + slot.width) / slot.duration;
    const budget = velocity > 0 ? Math.max(0, (right - bounds.right - 4) / velocity) : 0;
    if (!advanceMusicPeopleSignatureShimmer(effect, elapsed, budget)) pauseNoteEffect(slot);
  };
  const updateNameEffect = (lane, slot, viewport, now) => {
    const effect = slot.button?._echoNameEffect;
    if (!effect || session.static) return;
    const svg = slot.button._echoNoteEffect.svg.getBoundingClientRect();
    const name = effect.node.getBoundingClientRect();
    const staff = lane.node.getBoundingClientRect();
    const left = Math.max(viewport.left + musicPeopleList.clientLeft, staff.left);
    const right = Math.min(viewport.left + musicPeopleList.clientLeft + musicPeopleList.clientWidth, staff.right);
    const top = Math.max(viewport.top + musicPeopleList.clientTop, staff.top);
    const bottom = Math.min(viewport.top + musicPeopleList.clientTop + musicPeopleList.clientHeight, staff.bottom);
    const fraction = Math.min(...[svg, name].map(rect => Math.min(
      Math.max(0, Math.min(rect.right, right) - Math.max(rect.left, left)) / Math.max(1, rect.right - rect.left),
      Math.max(0, Math.min(rect.bottom, bottom) - Math.max(rect.top, top)) / Math.max(1, rect.bottom - rect.top))));
    const visibilityGain = fraction * fraction * (3 - 2 * fraction);
    const fits = [svg, name].every(rect => rect.left >= left && rect.right <= right && rect.top >= top && rect.bottom <= bottom);
    const interactionReady = fits && notePresentationActive();
    const ready = interactionReady && !musicPeopleIndex.dataset.peopleLoading && slot.button._echoNoteEffect.arrival >= 1;
    if (effect.hovered === null) effect.hovered = slot.button.matches(":hover");
    const interaction = interactionReady && (effect.hovered || effect.pressed || slot.button === document.activeElement);
    const paint = () => {
      effect.node.style.setProperty("--echo-name-opacity", String(effect.opacity * visibilityGain));
      slot.button.dataset.echoNamePhase = effect.phase;
    };
    if (interaction || effect.interacting) {
      effect.phase = "hold";
      effect.elapsed = 0;
      effect.opacity = .96;
      effect.lastTime = 0;
      effect.interacting = interaction;
      paint();
      if (interaction) return;
    }
    if (!ready || !lane.running) { effect.lastTime = 0; paint(); return; }
    const elapsed = effect.lastTime ? Math.min(250, Math.max(0, now - effect.lastTime)) : 0;
    effect.lastTime = now;
    if (effect.phase === "waiting") {
      const velocity = (session.width + slot.width) / slot.duration;
      const budget = velocity > 0 ? Math.max(0, (right - Math.max(svg.right, name.right) - 4) / velocity) : 0;
      const availableWait = budget - 2400 - 250;
      if (availableWait < 0) return;
      if (effect.wait === null) {
        const maximum = Math.min(2800, availableWait);
        const minimum = Math.min(600, maximum * .25);
        effect.wait = effect.served ? 3500 + effect.random() * 4500 : minimum + effect.random() * (maximum - minimum);
      }
      effect.wait -= elapsed;
      if (effect.wait > 0) return;
      effect.phase = "in";
      effect.elapsed = 0;
    }
    effect.elapsed += elapsed;
    if (effect.phase === "in") {
      const phase = Math.min(1, effect.elapsed / 400);
      effect.opacity = .96 * phase * phase * (3 - 2 * phase);
      if (phase === 1) { effect.phase = "hold"; effect.elapsed = 0; }
    } else if (effect.phase === "hold") {
      effect.opacity = .96;
      if (effect.elapsed >= 1500) { effect.served = true; effect.phase = "out"; effect.elapsed = 0; }
    } else if (effect.phase === "out") {
      const phase = Math.min(1, effect.elapsed / 500);
      effect.opacity = .96 * (1 - phase * phase * (3 - 2 * phase));
      if (phase === 1) { effect.phase = "waiting"; effect.elapsed = 0; effect.wait = null; }
    }
    paint();
  };
  const refreshAccess = () => {
    if (session.static) return;
    const viewport = musicPeopleList.getBoundingClientRect();
    const now = performance.now();
    session.lanes.forEach(lane => lane.slots.forEach(slot => {
      if (!slot.button) return;
      const bounds = slot.button.getBoundingClientRect();
      const fullyVisible = lane.visible && bounds.left >= viewport.left + musicPeopleList.clientLeft
        && bounds.right <= viewport.right - musicPeopleList.clientLeft
        && bounds.top >= viewport.top + musicPeopleList.clientTop && bounds.bottom <= viewport.bottom - musicPeopleList.clientTop;
      updateNoteEffect(lane, slot, viewport, now);
      updateNameEffect(lane, slot, viewport, now);
      setCaptionVisible(slot, fullyVisible && lane.running);
      setAccessible(slot, slot.button === document.activeElement || fullyVisible);
    }));
  };
  function tick() {
    session.frame = 0;
    if (!alive()) return;
    session.sync(false);
    refreshAccess();
    ensureTick();
  }
  session.sync = (schedule = true) => {
    if (!alive()) return;
    if (session.pendingResize && !busy()) { layout(); return; }
    if (!notePresentationActive()) session.lanes.forEach(lane => lane.slots.forEach(slot => {
      if (slot.button?._echoNoteEffect) slot.button._echoNoteEffect.arrivalTime = 0;
    }));
    session.lanes.forEach(lane => {
      const run = !session.static && ownsView() && !musicPeopleTuningOpen && lane.visible && !interacting(lane) && !session.pendingResize && !isMusicPersonNoteReturnHeld(visit.entry);
      if (run !== lane.running) {
        lane.running = run;
        lane.node.dataset.echoState = run ? "running" : "paused";
        lane.slots.forEach(slot => { if (slot.animation) run && !slot.waiting ? slot.animation.play() : slot.animation.pause(); });
      }
      if (!run) lane.slots.forEach(slot => setCaptionVisible(slot, false));
      if (!run) lane.slots.forEach(pauseNoteEffect);
      if (!run) lane.slots.forEach(slot => { if (slot.button?._echoNameEffect) slot.button._echoNameEffect.lastTime = 0; });
      if (run) lane.slots.filter(slot => slot.waiting).forEach(slot => { if (slot.waiting) recycle(lane, slot); });
    });
    if (schedule && notePresentationActive()) {
      const viewport = musicPeopleList.getBoundingClientRect();
      const now = performance.now();
      session.lanes.forEach(lane => lane.slots.forEach(slot => {
        if (slot.button) {
          updateNoteEffect(lane, slot, viewport, now);
          updateNameEffect(lane, slot, viewport, now);
        }
      }));
    }
    if (isMusicPersonNoteReturnHeld(visit.entry) && ownsView()) {
      refreshAccess();
      if (v3RouteContext.entry === visit.entry && v3RouteContext.pending && session.lanes.some(lane => lane.slots.some(slot =>
        slot.accessible && slot.button?.id === musicPersonNoteReturn.origin.control))) notifyV3ResumeReady();
    }
    if (schedule) ensureTick();
  };
  let laneObserver = null;
  const laneCleanup = [];
  const bindLane = (node, type, handler) => {
    node.addEventListener(type, handler);
    laneCleanup.push(() => node.removeEventListener(type, handler));
  };
  function layout(initial = false, manualPage = false) {
    if (!alive()) return;
    if (busy()) {
      session.pendingResize = true;
      session.sync(false);
      const width = Math.round(field.clientWidth);
      if (!session.static && width > 0) session.lanes.forEach(lane => lane.slots.forEach(slot => {
        if (slot.button !== document.activeElement) return;
        session.pinnedKey = slot.record.key;
        const x = slot.fittedX ?? position(slot);
        slot.width = Math.min(slot.width, width);
        slot.wrapper.style.inlineSize = slot.width + "px";
        slot.fittedX = Math.max(0, Math.min(width - slot.width, x));
        slot.progress = (slot.fittedX + slot.width) / (width + slot.width);
        slot.wrapper.style.transform = `translate3d(${slot.fittedX}px, -50%, 0)`;
        slot.animation?.cancel();
        slot.animation = null;
        if (ownsView()) {
          const viewport = musicPeopleList.getBoundingClientRect();
          const bounds = slot.button.getBoundingClientRect();
          const top = viewport.top + musicPeopleList.clientTop;
          const bottom = viewport.bottom - musicPeopleList.clientTop;
          const excess = bounds.top < top ? bounds.top - top : Math.max(0, bounds.bottom - bottom);
          if (excess) musicPeopleList.scrollTo({ top: musicPeopleList.scrollTop + excess, behavior: "instant" });
        }
      }));
      refreshAccess();
      return;
    }
    const memory = initial ? saved : snapshot();
    session.pendingResize = false;
    session.desktop = matchMedia("(min-width: 64rem)").matches;
    session.width = Math.round(field.clientWidth || musicPeopleList.clientWidth || 320);
    const staticMode = reducedMotion.matches || typeof IntersectionObserver !== "function" || typeof field.animate !== "function";
    session.static = staticMode;
    const hidingFocusedManual = !staticMode && manual.contains(document.activeElement);
    scene.dataset.echoMode = staticMode ? "static" : "moving";
    manual.hidden = !staticMode;
    laneObserver?.disconnect();
    laneCleanup.splice(0).forEach(remove => remove());
    session.lanes.forEach(lane => lane.slots.forEach(slot => { unwatch(slot); freeze(slot); }));
    active.clear();
    field.replaceChildren();
    const count = session.desktop ? 4 : 3;
    const tokenWidth = session.desktop ? 168 : Math.min(112, Math.max(96, session.width * .28));
    const target = session.desktop ? 8 : 6;
    const fit = Math.max(1, Math.floor((session.width + (staticMode ? 12 : tokenWidth)) / (tokenWidth + 12)));
    const perLane = Math.min(target, fit);
    field.dataset.laneCount = String(count);
    field.dataset.perLane = String(perLane);
    const pageSize = Math.min(pool.length, count * perLane);
    if (staticMode) session.manualStart = Math.floor(Math.min(session.manualStart, pool.length - 1) / pageSize) * pageSize;
    const capacity = staticMode ? Math.min(pageSize, pool.length - session.manualStart) : pageSize;
    session.pageSize = pageSize;
    session.spacingKey = [count, perLane, capacity, tokenWidth.toFixed(2)].join(":");
    const retained = manualPage || staticMode ? [] : (memory?.slots || []).filter(slot => slot.released || records.has(slot.key)).map(slot => ({ ...slot }));
    const pinned = retained.find(slot => slot.key === memory?.pinnedKey);
    if (pinned && pinned.ordinal >= capacity) {
      retained.forEach(slot => { if (slot !== pinned && slot.ordinal === capacity - 1) slot.ordinal = -1; });
      pinned.ordinal = capacity - 1;
    }
    for (let index = 0; index < count; index += 1) {
      const node = document.createElement("div");
      node.className = "music-people-staff-lane";
      node.dataset.echoLane = String(index);
      node.dataset.echoState = "paused";
      node.setAttribute("aria-label", `Melody staff ${index + 1}`);
      const lane = { node, slots: [], visible: false, running: false, hovered: false, focused: false, held: false };
      session.lanes.push(lane);
      field.appendChild(node);
      bindLane(node, "pointerenter", event => { if (event.pointerType === "mouse") { lane.hovered = true; session.sync(); } });
      bindLane(node, "pointerover", event => {
        const button = event.target.closest("[data-echo-person-key]");
        if (event.pointerType === "mouse" && button?._echoNameEffect) { button._echoNameEffect.hovered = true; session.sync(); }
      });
      bindLane(node, "pointerout", event => {
        const button = event.target.closest("[data-echo-person-key]");
        if (event.pointerType === "mouse" && button?._echoNameEffect && !button.contains(event.relatedTarget)) { button._echoNameEffect.hovered = false; session.sync(); }
      });
      bindLane(node, "pointerleave", event => { if (event.pointerType === "mouse") { lane.hovered = false; session.sync(); } });
      bindLane(node, "pointerdown", event => {
        lane.held = true;
        const nameEffect = event.target.closest("[data-echo-person-key]")?._echoNameEffect;
        if (nameEffect) nameEffect.pressed = true;
        session.pinnedKey = event.target.closest("[data-echo-person-key]")?.dataset.echoPersonKey || session.pinnedKey;
        session.sync();
      });
      bindLane(node, "focusin", event => {
        lane.focused = true;
        session.pinnedKey = event.target.closest("[data-echo-person-key]")?.dataset.echoPersonKey || session.pinnedKey;
        session.sync();
      });
      bindLane(node, "focusout", event => {
        if (!node.contains(event.relatedTarget)) {
          lane.focused = false;
          queueMicrotask(() => { if (alive()) session.sync(); });
        }
      });
    }
    // The old lane array is replaced only after its transforms were retained/cancelled.
    session.lanes = session.lanes.slice(-count);
    const retainedByOrdinal = new Map();
    retained.forEach(slot => {
      if (slot.ordinal < 0 || slot.ordinal >= capacity || retainedByOrdinal.has(slot.ordinal)) return;
      if (!slot.released && active.has(slot.key)) return;
      retainedByOrdinal.set(slot.ordinal, slot);
      if (!slot.released) {
        active.add(slot.key);
        if (memory?.static) markServed(slot.key);
      }
    });
    for (let index = 0; index < capacity; index += 1) {
      const lane = session.lanes[index % count];
      const remembered = retainedByOrdinal.get(index);
      const record = staticMode ? pool[session.manualStart + index]
        : remembered?.released ? null : remembered ? records.get(remembered.key) : nextRecord();
      if (record) active.add(record.key);
      const wrapper = document.createElement("div");
      wrapper.className = "music-people-echo-transit";
      const button = record ? createMusicPeopleEchoToken(record, index) : null;
      if (record) {
        const effect = button._echoNoteEffect;
        effect.arrival = staticMode ? 1 : remembered ? remembered.arrival ?? 1 : 0;
        effect.arrivalDelay = staticMode ? 0 : remembered ? remembered.arrivalDelay || 0
          : index / Math.max(1, capacity - 1) * 600;
        if (remembered) {
          const shimmer = remembered.shimmer;
          effect.firstSweep = shimmer?.firstSweep ?? false;
          if (shimmer) {
            effect.wait = shimmer.wait;
            effect.duration = shimmer.duration;
            effect.sweep = shimmer.sweep;
            if (effect.sweep >= 0) {
              effect.shimmer.setAttribute("opacity", ".58");
              effect.band.setAttribute("transform", `translate(${-16 + effect.sweep * 96} 0)`);
            }
          }
        }
        if (remembered?.name && button._echoNameEffect) {
          Object.assign(button._echoNameEffect, remembered.name);
          button._echoNameEffect.node.style.setProperty("--echo-name-opacity", String(button._echoNameEffect.opacity));
        }
        wrapper.dataset.echoToken = record.key;
        wrapper.appendChild(button);
      }
      else wrapper.dataset.echoWaiting = "";
      lane.node.appendChild(wrapper);
      const slot = { record, wrapper, button, ordinal: index, width: tokenWidth, animation: null,
        progress: record ? 0 : 1, accessible: null, released: !record, waiting: !record };
      wrapper.style.inlineSize = slot.width + "px";
      lane.slots.push(slot);
      if (!record) wrapper.style.transform = `translate3d(${session.width}px, -50%, 0)`;
      else if (staticMode) setAccessible(slot, true);
      else {
        const phase = remembered && !memory?.static && memory?.laneCount === count && memory?.spacingKey === session.spacingKey
          ? remembered.progress : ((Math.floor(index / count) + .25) / Math.ceil(capacity / count));
        animateSlot(lane, slot, phase);
      }
      const note = button?.querySelector("[data-signature-id]");
      if (note) musicPeopleSignatureObserver?.observe(note);
    }
    if (!staticMode) {
      laneObserver = new IntersectionObserver(entries => {
        if (!alive()) return;
        entries.forEach(entry => {
          const lane = session.lanes.find(item => item.node === entry.target);
          if (lane) {
            lane.visible = entry.isIntersecting;
            if (!lane.visible) lane.slots.forEach(slot => {
              if (slot.button !== document.activeElement) setAccessible(slot, false);
            });
          }
        });
        session.sync();
      }, { root: musicPeopleList, threshold: .01 });
      session.lanes.forEach(lane => laneObserver.observe(lane.node));
    }
    manual.querySelectorAll("button").forEach(button => { button.disabled = pool.length <= pageSize; });
    session.capacity = capacity;
    session.sync();
    if (hidingFocusedManual && ownsView() && (document.activeElement === document.body || manual.contains(document.activeElement))) {
      scene.querySelector("[data-music-people-directory-jump]")?.focus({ preventScroll: true });
    }
    refreshAccess();
  }
  session.dispose = () => {
    if (!alive()) return;
    visit.memory = musicPeopleEchoMemory = snapshot();
    session.disposed = true;
    cancelAnimationFrame(session.frame);
    laneObserver?.disconnect();
    laneCleanup.splice(0).forEach(remove => remove());
    cleanup.splice(0).forEach(remove => remove());
    session.lanes.forEach(lane => lane.slots.forEach(slot => { unwatch(slot); freeze(slot); }));
    musicPeopleEchoController = null;
  };
  musicPeopleEchoController = session;
  listen(document, "visibilitychange", () => session.sync());
  listen(document, "click", () => session.sync());
  listen(window, "popstate", () => session.sync());
  const releasePointer = () => {
    session.lanes.forEach(lane => {
      lane.held = false;
      lane.slots.forEach(slot => { if (slot.button?._echoNameEffect) slot.button._echoNameEffect.pressed = false; });
    });
    session.sync();
  };
  listen(window, "pointerup", releasePointer);
  listen(window, "pointercancel", releasePointer);
  const mediaChange = () => layout();
  reducedMotion.addEventListener?.("change", mediaChange);
  cleanup.push(() => reducedMotion.removeEventListener?.("change", mediaChange));
  const mountObserver = new MutationObserver(() => session.sync());
  for (let node = musicPeopleIndex; node; node = node.parentElement) {
    mountObserver.observe(node, { attributes: true, attributeFilter: ["hidden", "inert", "aria-hidden", "class", "data-shell-route"] });
  }
  cleanup.push(() => mountObserver.disconnect());
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => {
      if (Math.round(field.clientWidth) !== session.width || matchMedia("(min-width: 64rem)").matches !== session.desktop) layout();
    });
    observer.observe(field);
    cleanup.push(() => observer.disconnect());
  } else listen(window, "resize", () => layout());
  manual.querySelectorAll("button").forEach(button => listen(button, "click", () => {
    if (button.dataset.musicPeopleEchoPage === "next") {
      session.manualStart = session.manualStart + session.pageSize >= pool.length ? 0 : session.manualStart + session.pageSize;
    } else {
      session.manualStart = session.manualStart ? Math.max(0, session.manualStart - session.pageSize)
        : Math.floor((pool.length - 1) / session.pageSize) * session.pageSize;
    }
    layout(false, true);
  }));
  layout(true);
}

function createMusicPeopleEchoes(rows) {
  const scene = document.createElement("section");
  scene.className = "music-people-echoes";
  scene.dataset.musicPeopleEchoes = "";
  scene._echoRows = rows;
  scene.setAttribute("aria-labelledby", "music-people-echoes-title");
  const title = document.createElement("h3");
  title.id = "music-people-echoes-title";
  title.className = "music-people-echoes-title";
  title.textContent = "Echoes of Melody";
  const field = document.createElement("div");
  field.className = "music-people-echoes-field music-people-staff";
  field.dataset.musicPeopleStaff = "";
  const footer = document.createElement("div");
  footer.className = "music-people-echoes-footer";
  const controls = document.createElement("div");
  controls.dataset.musicPeopleEchoControls = "";
  controls.hidden = true;
  for (const [value, text] of [["previous", "Previous notes"], ["next", "Next notes"]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.musicPeopleEchoPage = value;
    button.textContent = text;
    controls.appendChild(button);
  }
  const directory = document.createElement("button");
  directory.type = "button";
  directory.className = "music-people-directory-jump";
  directory.dataset.musicPeopleDirectoryJump = "";
  directory.textContent = "Archive directory";
  directory.addEventListener("click", () => setMusicPeoplePresentation("directory"));
  footer.append(controls, directory);
  scene.append(title, field, footer);
  return scene;
}

function createMusicPeopleEmptyState(hasPublicRows = true) {
  const empty = createMusicV3StateCard("empty", "musicPeople", {
    text: hasPublicRows
      ? "No people found. Try clearing filters."
      : "No public people records are available.",
  });
  empty.classList.add("music-people-empty");
  return empty;
}

let musicPeopleLoadingPresentation = null;
const musicPeopleLoadingEntries = new Set();

function clearMusicPeopleLoadingPresentation() {
  const current = musicPeopleLoadingPresentation;
  if (!current) return;
  musicPeopleLoadingPresentation = null;
  cancelAnimationFrame(current.frame);
  window.clearTimeout(current.timer);
  musicPeopleList.inert = current.wasListInert;
  current.resize?.disconnect();
  current.owner?.disconnect();
  current.cleanup.forEach(remove => remove());
  current.animations.forEach(animation => animation.cancel());
  current.layer.remove();
  delete musicPeopleIndex.dataset.peopleLoading;
  const filters = musicPeopleIndex.querySelector("[data-music-people-filters]");
  if (filters) filters.inert = false;
}

function createMusicPeopleLoadingMotif() {
  const layer = document.createElement("div");
  layer.className = "music-people-loading";
  layer.dataset.musicPeopleLoading = "";
  layer.setAttribute("role", "status");
  layer.setAttribute("aria-live", "polite");
  const motif = document.createElement("div");
  motif.className = "music-people-loading-motif";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 160 140");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = '<circle cx="80" cy="0" r="1.6" fill="#e1bd7e"/>'
    + '<path class="music-people-loading-fork" d="M80 4V20M80 20L64 28M80 20L96 28M64 28V58Q64 72 80 72Q96 72 96 58V28M80 72V87" fill="none" stroke="#d9be98" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<g class="music-people-loading-note"><path d="M81 109V87" fill="none" stroke="#d6b0e1" stroke-width="2.5" stroke-linecap="round"/>'
    + '<ellipse cx="73" cy="111" rx="8.5" ry="5.7" transform="rotate(-20 73 111)" fill="#d6b0e1"/></g>'
    + '<g class="music-people-loading-resonance" fill="none" stroke="#c5a2d6" stroke-width="1" stroke-linecap="round">'
    + '<g class="music-people-loading-wave music-people-loading-wave--left"><path d="M54 99Q44 108 54 117M43 94Q27 108 43 122"/></g>'
    + '<g class="music-people-loading-wave music-people-loading-wave--right"><path d="M104 99Q114 108 104 117M115 94Q131 108 115 122"/></g>'
    + '</g>';
  const title = document.createElement("h3");
  title.textContent = "Tuning the Chorus";
  const copy = document.createElement("p");
  copy.textContent = "Establishing resonance";
  motif.append(svg, title, copy);
  layer.appendChild(motif);
  return layer;
}

function syncMusicPeopleLoadingPresentation(isLoading, hasContent) {
  if (v3RouteContext.route?.name !== "music-people" || getRouteFromUrl().name !== "music-people") {
    clearMusicPeopleLoadingPresentation();
    return;
  }
  const entry = v3RouteContext.entry;
  const current = musicPeopleLoadingPresentation;
  const sameOwner = current?.context === v3RouteContext;
  if (current && !sameOwner) {
    clearMusicPeopleLoadingPresentation();
    syncMusicPeopleLoadingPresentation(isLoading, hasContent);
    return;
  }
  if (!isLoading) {
    if (!current) {
      if (hasContent && !musicPeopleLoadingEntries.has(entry) && !reducedMotion.matches) {
        syncMusicPeopleLoadingPresentation(true, false);
        if (musicPeopleLoadingPresentation) musicPeopleLoadingPresentation.hasContent = true;
      } else musicPeopleLoadingEntries.add(entry);
      return;
    }
    current.hasContent = Boolean(hasContent);
    const filters = musicPeopleIndex.querySelector("[data-music-people-filters]");
    if (!sameOwner || !hasContent || reducedMotion.matches
      || !current.layer.isConnected || typeof current.layer.animate !== "function" || typeof musicPeopleList.animate !== "function") {
      clearMusicPeopleLoadingPresentation();
      return;
    }
    if (!current.painted || !current.canPresent()) {
      musicPeopleList.inert = true;
      if (filters) filters.inert = true;
      return;
    }
    musicPeopleList.inert = current.phase === "leaving" ? current.wasListInert : true;
    if (filters) filters.inert = current.phase !== "leaving";
    if (current.phase === "holding" || current.phase === "leaving") return;
    current.phase = "holding";
    musicPeopleIndex.dataset.peopleLoading = "holding";
    const begin = () => {
      current.timer = 0;
      if (musicPeopleLoadingPresentation !== current) return;
      if (v3RouteContext !== current.context || reducedMotion.matches || !current.canPresent()) {
        clearMusicPeopleLoadingPresentation();
        return;
      }
      current.phase = "leaving";
      musicPeopleIndex.dataset.peopleLoading = "leaving";
      musicPeopleList.inert = current.wasListInert;
      syncMusicPeopleEchoes();
      const activeFilters = musicPeopleIndex.querySelector("[data-music-people-filters]");
      if (activeFilters) activeFilters.inert = false;
      current.layer.setAttribute("aria-hidden", "true");
      current.layer.removeAttribute("role");
      current.layer.removeAttribute("aria-live");
      try {
        current.animations.push(current.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, easing: "ease-out", fill: "both" }));
        current.animations.push(musicPeopleList.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1200, easing: "ease-out", fill: "both" }));
        Promise.all(current.animations.map(animation => animation.finished)).then(() => {
          if (musicPeopleLoadingPresentation === current) clearMusicPeopleLoadingPresentation();
        }, () => {
          if (musicPeopleLoadingPresentation === current) clearMusicPeopleLoadingPresentation();
        });
      } catch { clearMusicPeopleLoadingPresentation(); }
    };
    const remaining = Math.max(0, 1500 - (performance.now() - current.visibleAt));
    if (remaining) current.timer = window.setTimeout(begin, remaining);
    else begin();
    return;
  }
  if (v3RouteContext.route?.name !== "music-people") { clearMusicPeopleLoadingPresentation(); return; }
  if (current && (!sameOwner || current.phase !== "loading")) clearMusicPeopleLoadingPresentation();
  if (!musicPeopleLoadingPresentation) {
    const layer = createMusicPeopleLoadingMotif();
    const state = { layer, context: v3RouteContext, phase: "loading", hasContent: false, painted: false, visibleAt: 0, frame: 0, timer: 0,
      wasListInert: Boolean(musicPeopleList.inert), cleanup: [], animations: [] };
    musicPeopleLoadingPresentation = state;
    musicPeopleLoadingEntries.add(entry);
    musicPeopleIndex.appendChild(layer);
    const ownsView = () => musicPeopleLoadingPresentation === state && v3RouteContext === state.context
      && v3RouteContext.route?.name === "music-people" && musicPeopleIndex.classList.contains("is-active")
      && musicPeopleIndex.getAttribute("aria-hidden") !== "true"
      && musicNexusShell?.getAttribute("aria-hidden") !== "true" && !musicNexusShell?.hasAttribute("inert");
    state.canPresent = () => ownsView() && getRouteFromUrl().name === "music-people" && !document.hidden && !shell.inert
      && !document.documentElement.hasAttribute("data-v3-booting")
      && !musicPeopleIndex.closest('[hidden], [inert], [aria-hidden="true"]');
    const schedulePaint = () => {
      if (state.painted || state.frame || state.phase !== "loading") return;
      state.frame = requestAnimationFrame(() => {
        state.frame = 0;
        if (musicPeopleLoadingPresentation !== state || state.phase !== "loading") return;
        state.frame = requestAnimationFrame(() => {
          state.frame = 0;
          if (state.canPresent()) {
            state.painted = true;
            state.visibleAt = performance.now();
            if (state.hasContent) syncMusicPeopleLoadingPresentation(false, true);
          }
        });
      });
    };
    const position = () => {
      if (musicPeopleLoadingPresentation !== state) return;
      const environment = shell.getBoundingClientRect();
      const index = musicPeopleIndex.getBoundingClientRect();
      if (environment.width && environment.height && index.width) {
        const scale = Math.max(environment.width / 1672, environment.height / 941);
        layer.style.setProperty("--melody-source-x", environment.left + (environment.width - 1672 * scale) / 2 + 835 * scale - index.left + "px");
        layer.style.setProperty("--melody-source-y", environment.top + (environment.height - 941 * scale) / 2 + 275 * scale - index.top + "px");
      }
      schedulePaint();
    };
    if (typeof ResizeObserver === "function") {
      state.resize = new ResizeObserver(position);
      state.resize.observe(shell);
      state.resize.observe(musicPeopleIndex);
    } else {
      window.addEventListener("resize", position);
      state.cleanup.push(() => window.removeEventListener("resize", position));
    }
    if (typeof MutationObserver === "function") {
      state.owner = new MutationObserver(() => {
        if (musicPeopleLoadingPresentation !== state) return;
        if (!ownsView() || (state.phase !== "loading" && !state.canPresent())) clearMusicPeopleLoadingPresentation();
        else position();
      });
      for (let node = musicPeopleIndex; node; node = node.parentElement) {
        state.owner.observe(node, { attributes: true, attributeFilter: ["class", "aria-hidden", "inert", "data-shell-route", "data-v3-booting"] });
      }
    }
    const onMotion = () => {
      if (reducedMotion.matches && state.phase !== "loading" && musicPeopleLoadingPresentation === state) clearMusicPeopleLoadingPresentation();
    };
    reducedMotion.addEventListener?.("change", onMotion);
    state.cleanup.push(() => reducedMotion.removeEventListener?.("change", onMotion));
    const onVisibility = () => {
      if (musicPeopleLoadingPresentation !== state) return;
      if (document.hidden && state.phase !== "loading") clearMusicPeopleLoadingPresentation();
      else if (!document.hidden && state.phase === "loading") position();
    };
    document.addEventListener("visibilitychange", onVisibility);
    state.cleanup.push(() => document.removeEventListener("visibilitychange", onVisibility));
    position();
  }
  musicPeopleIndex.dataset.peopleLoading = "loading";
  musicPeopleList.inert = true;
  setMusicPeopleTuningOpen(false);
  const filters = musicPeopleIndex.querySelector("[data-music-people-filters]");
  if (filters) filters.inert = true;
}

function createMusicPeopleErrorState() {
  const statusCheck = ["stalled", "bounded"].includes(musicPeopleIndexRecoveryState);
  const card = createMusicV3StateCard("error", "musicPeople", statusCheck ? {
    title: musicPeopleIndexRecoveryState === "stalled" ? "Resonance preparation stalled" : "Resonance is still preparing",
    text: "The archive has not published a new verified result. Check its status without restarting preparation.",
    retry: { label: "Check Status", onClick: retryMusicPeopleIndexState },
  } : { retry: true });
  card.dataset.musicPeopleRecovery = musicPeopleIndexRecoveryState || "unavailable";
  card.dataset.musicPeopleRetryAllowed = musicPeopleIndexRetryAllowed === undefined ? "legacy" : String(musicPeopleIndexRetryAllowed);
  card.querySelectorAll("button").forEach(button => {
    button.dataset.musicPeopleRetry = "";
    button.disabled = Boolean(musicPeopleIndexRequest) || (musicPeopleIndexRetryAllowed === false && !statusCheck);
    button.setAttribute("aria-disabled", String(button.disabled));
  });
  return card;
}

function renderMusicPeopleIndex(options = {}) {
  if (!musicPeopleList) {
    return;
  }

  rememberMusicPeoplePresentationScroll();
  const restorePresentation = isMusicPeopleTuningVisible() && (options.restorePresentation || !v3RouteContext.pending);
  const focusMeta = getMusicPeopleFilterFocusMeta();
  const allRows = getMusicPeopleIndexRows();
  normalizeActiveMusicPeopleFilters(allRows);
  if (musicPeopleIndex) {
    const existingFilters = musicPeopleIndex.querySelector("[data-music-people-filters]");
    if (existingFilters) {
      existingFilters.remove();
    }
    musicPeopleIndex.insertBefore(createMusicPeopleFilters(allRows), musicPeopleList);
    const existingPagination = musicPeopleIndex.querySelector("[data-music-people-pagination]");
    if (existingPagination) {
      existingPagination.remove();
    }
  }

  const forcedState = getForcedMockState("musicPeople");
  const dataState = musicPeopleIndexDataState || musicPeopleIndex?.dataset.peopleDataState || "idle";
  const filteredRows = getFilteredMusicPeopleRows();
  const numberedRows = getMusicPeopleRowsWithCategoryNumbers(filteredRows);
  const isLoading = forcedState === "loading" || ((!forcedState || forcedState === "partial") && dataState === "loading" && !musicPeopleIndexLoaded);
  const fragment = document.createDocumentFragment();
  if (musicPeoplePresentationMode === "directory") fragment.append(createMusicPeopleDirectoryHeader());
  if (isLoading) {
    // The native status motif is owned by the positioned index, outside live scroll content.
  } else if (forcedState && forcedState !== "partial") {
    fragment.append(createMusicV3StateCard(forcedState, "musicPeople"));
  } else if (dataState === "error" && numberedRows.length === 0) {
    fragment.append(createMusicPeopleErrorState());
  } else {
    if (musicPeoplePresentationMode === "score" && numberedRows.length) {
      fragment.append(createMusicPeopleEchoes(numberedRows));
    }
    if (musicPeoplePresentationMode === "directory") numberedRows.forEach((person, index) => {
      const row = createMusicPeopleRow(person);
      const signatureId = getMusicPeopleSignatureDescriptor(person).id;
      row.id = signatureId ? `music-people-directory-id-${encodeURIComponent(signatureId)}` : `music-people-directory-row-${index}`;
      fragment.appendChild(row);
    });
    if (forcedState === "partial") {
      fragment.append(createMockStateCard("partial", "musicPeople"));
    }
  }
  if (!forcedState && musicPeopleIndexLoaded && ["live", "empty"].includes(dataState) && filteredRows.length === 0) {
    fragment.append(createMusicPeopleEmptyState(allRows.length > 0));
  }
  if (!forcedState && dataState === "error" && numberedRows.length > 0) {
    fragment.append(createMusicPeopleErrorState());
  }
  stopMusicPeopleEchoes();
  stopMusicPeopleSignatureMotion();
  musicPeopleList.replaceChildren(fragment);
  musicPeopleIndex.dataset.peoplePresentation = musicPeoplePresentationMode;
  syncMusicPeopleSignatureMotion();
  startMusicPeopleEchoes();
  syncMusicPeopleLoadingPresentation(isLoading, !isLoading && dataState !== "error" && numberedRows.length > 0 && (!forcedState || forcedState === "partial"));
  if (restorePresentation) musicPeopleList.scrollTo({ top: musicPeoplePresentationScroll[musicPeoplePresentationMode], behavior: "instant" });
  restoreMusicPeopleFilterFocus(focusMeta);

  if (options.shouldResetScroll && typeof musicPeopleList.scrollTo === "function") {
    musicPeopleList.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

const musicShowsStateCopy = {
  empty: {
    title: "No shows found.",
    copy: "Try clearing filters.",
  },
  loading: {
    title: "Loading shows archive",
    copy: "Archive rows are being prepared.",
  },
  error: {
    title: "Unable to load archive",
    copy: "Shows archive data can be retried when the API is connected.",
  },
};
const musicShowsMonthOrder = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

function getMusicShowRouteCode(show) {
  return normalizeSetCode(
    show?.setCode ||
    getSetCodeFromDateValue(show?.rawDate || show?.date || show?.show_date || show?.eventDate) ||
    show?.showId || show?.show_id ||
    ""
  );
}

function getMusicShowRecordedDateKey(show) {
  const value = show?.rawDate || show?.date || show?.show_date || show?.eventDate;
  if (typeof value !== "string") return "";
  const text = value.trim();
  const short = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$)/);
  if (!short && !iso) return "";
  const year = short ? Number(short[3]) + (short[3].length === 2 ? 2000 : 0) : Number(iso[1]);
  const month = Number(short ? short[1] : iso[2]), day = Number(short ? short[2] : iso[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) return "";
  return String(month).padStart(2, "0") + String(day).padStart(2, "0") + String(year).slice(-2);
}

function getMusicShowRouteUrl(show) {
  if (musicShowsSetsDataState !== "live") return "";
  const id = getMusicShowIdValue(show), rows = getMusicShowsIndexRows();
  const matches = rows.filter(row => getMusicShowIdValue(row) === id);
  if (!id || matches.length !== 1) return "";
  const key = getMusicShowRecordedDateKey(matches[0]); if (!key) return "";
  const cohort = rows.filter(row => getMusicShowRecordedDateKey(row) === key);
  // A hypothetical stable ID shadowing another recorded date must not be guessed.
  if (rows.some(row => getMusicShowIdValue(row) === key && getMusicShowRecordedDateKey(row) !== key)) return "";
  return "/music/shows/" + key + (cohort.length > 1 ? "?show=" + encodeURIComponent(id) : "");
}

function resolveMusicShowRoute(token, selector = null) {
  const target = String(token || "").trim();
  const unavailable = status => ({ show: null, canonicalUrl: "", status });
  if (musicShowsSetsDataState !== "live") return unavailable("pending");
  if (!target || (selector !== null && (typeof selector !== "string" || !selector.trim()))) return unavailable("unavailable");
  const rows = getMusicShowsIndexRows(), dates = rows.filter(row => getMusicShowRecordedDateKey(row) === target);
  const ids = rows.filter(row => getMusicShowIdValue(row) === target);
  let show = null;
  if (dates.length) {
    if (ids.some(row => getMusicShowRecordedDateKey(row) !== target)) return unavailable("ambiguous");
    if (selector !== null) {
      const selected = dates.filter(row => getMusicShowIdValue(row) === selector);
      if (selected.length !== 1) return unavailable("unavailable");
      show = selected[0];
    } else {
      if (dates.length !== 1) return unavailable("ambiguous");
      show = dates[0];
    }
  } else {
    if (selector !== null || ids.length !== 1) return unavailable(ids.length > 1 ? "ambiguous" : "unavailable");
    show = ids[0];
  }
  const canonicalUrl = getMusicShowRouteUrl(show);
  return canonicalUrl ? { show, canonicalUrl, status: "resolved" } : unavailable("unavailable");
}

function findCanonicalMusicShowById(showId) {
  if (musicShowsSetsDataState !== "live") return null;
  const id = String(showId || "").trim(), exact = getMusicShowsIndexRows().filter(show => getMusicShowIdValue(show) === id);
  return exact.length === 1 ? exact[0] : null;
}

function findMusicShowById(showId) {
  const targetCode = normalizeSetCode(showId);
  if (!targetCode) {
    return null;
  }

  const indexedShow = getMusicShowsIndexRows().find((show) => {
    const showKeys = [
      getMusicShowRouteCode(show),
      show?.showId,
      show?.show_id,
      show?.id,
      show?.slug,
    ];
    return showKeys
      .map((key) => normalizeSetCode(key))
      .some((key) => key === targetCode);
  });
  if (indexedShow) {
    return indexedShow;
  }

  if (["live", "empty"].includes(musicShowsSetsDataState)) {
    return null;
  }

  const mockShow = getMockRecordById("musicShows", showId, ["showId", "id", "slug", "show_id"]);
  return mockShow ? normalizeMusicShowsIndexRow(mockShow) : null;
}

function createUnknownMusicShow(showId) {
  const safeShowId = String(showId || "unknown-show").trim() || "unknown-show";
  return {
    showId: safeShowId,
    name: "Show Detail",
    month: "TBD",
    day: "00",
    year: "Pending",
    title: "Show Detail",
    venue: "Pending Venue",
    location: "Pending City",
    bandCount: "0 bands",
    poster: "",
  };
}

function getMusicShowBandCount(show) {
  const directCount = Number.parseInt(show?.stats?.bandCount ?? show?.bandCount ?? "", 10);
  if (Number.isFinite(directCount) && directCount > 0) {
    return String(directCount);
  }
  if (Array.isArray(show?.bands)) {
    return String(show.bands.length);
  }
  const match = String(show?.bandCount || "").match(/\d+/);
  return match ? match[0] : "0";
}

function getMusicShowPhotoCount(show) {
  const photos = Number.parseInt(show?.photo_count ?? show?.photoCount ?? show?.stats?.photos ?? "", 10);
  if (Number.isFinite(photos) && photos > 0) {
    return String(photos);
  }
  const bands = Number.parseInt(getMusicShowBandCount(show), 10) || 0;
  return String(Math.max(48, bands * 54));
}

function getMusicShowDetailCountCandidate(...candidates) {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === "") {
      continue;
    }

    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return Math.max(0, Math.trunc(candidate));
    }

    const numericMatch = String(candidate).replace(/,/g, "").match(/\d+/);
    if (numericMatch) {
      const parsed = Number.parseInt(numericMatch[0], 10);
      if (Number.isFinite(parsed)) {
        return Math.max(0, parsed);
      }
    }
  }

  return null;
}

function getMusicShowSmugAlbums(show) {
  const candidates = [
    show?.smug_albums,
    show?.smugAlbums,
    show?.smugmug_albums,
    show?.smugmugAlbums,
    show?.stats?.smug_albums,
    show?.stats?.smugAlbums,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }

    if (typeof candidate === "string" && candidate.trim().startsWith("[")) {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (error) {
        return [];
      }
    }
  }

  return [];
}

function getMusicShowDetailBandCount(show) {
  const statsCount = getMusicShowDetailCountCandidate(show?.stats?.bandCount, show?.stats?.band_count);
  if (statsCount !== null) {
    return statsCount;
  }

  if (Array.isArray(show?.bands)) {
    return show.bands.length;
  }

  return getMusicShowDetailCountCandidate(show?.bandCount, show?.band_count);
}

function getMusicShowDetailPhotoCount(show) {
  return readSetAlbumPhotoTotal(show?.stats?.photoCount, show?.stats?.photo_count, show?.photoCount, show?.photo_count);
}

function getMusicShowDetailAlbumCount(show) {
  const albums = getMusicShowSmugAlbums(show);
  if (albums.length === 0) {
    return 0;
  }

  const albumsWithStatus = albums.filter((album) => String(album?.status || "").trim());
  const resolvedAlbums = albums.filter((album) => {
    const status = String(album?.status || "").trim().toLowerCase();
    const albumId = String(album?.album_id || album?.albumId || album?.gallery_id || album?.galleryId || "").trim();
    return status === "resolved" && albumId;
  });

  if (resolvedAlbums.length > 0) {
    return resolvedAlbums.length;
  }

  return albumsWithStatus.length === 0 ? albums.length : 0;
}

function formatMusicShowDetailStatValue(value) {
  return value === null ? "Pending" : value.toLocaleString();
}

function formatMusicShowArchiveStatusValue(value) {
  const status = String(value || "").trim();
  if (!status) {
    return "";
  }

  return status
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getMusicShowArchiveStatus(show, albumCount) {
  if (albumCount > 0) {
    return "Archive Synced";
  }

  return formatMusicShowArchiveStatusValue(show?.smug_sync_status || show?.smugSyncStatus) || "Archive Pending";
}

function getMusicShowDateLabel(show) {
  if (show?.formattedDate) {
    return show.formattedDate;
  }
  if (show?.date || show?.rawDate) {
    return formatMusicShowDate(show.rawDate || show.date);
  }
  return `${show?.month || "TBD"} ${show?.day || "00"}, ${show?.year || "Pending"}`;
}

function getMusicShowTitle(show) {
  return String(show?.name || show?.title || "Show Detail").trim() || "Show Detail";
}

function getMusicShowDetailVenue(show) {
  return getMusicShowVenueName(show) || "Venue Pending";
}

function getMusicShowDetailLocation(show) {
  const city = String(show?.city || show?.venue_details?.city || show?.venueDetails?.city || "").trim();
  const state = String(show?.state || show?.venue_details?.state || show?.venueDetails?.state || "").trim();
  const cityStateLocation = getMusicShowLocation({ city, state });
  if (cityStateLocation !== "Location Pending") {
    return cityStateLocation;
  }
  return String(show?.location || "").trim() || "Location Pending";
}

function getMusicShowDisplayId(show) {
  const showId = getMusicShowIdValue(show);
  if (showId) {
    return showId;
  }
  const month = String(musicShowsMonthOrder[String(show?.month || "").toUpperCase()] || "0").padStart(2, "0");
  const day = String(show?.day || "00").padStart(2, "0");
  const yearText = String(show?.year || "");
  const year = /^\d{4}$/.test(yearText) ? yearText.slice(-2) : "00";
  return `${show?.poster || "SD"}-${month}${day}${year}`;
}

function getMusicArchiveSlug(value, fallback = "archive-item") {
  const slug = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

function getMusicShowTimestamp(show) {
  const existingSort = Number(show?.dateSort);
  if (Number.isFinite(existingSort) && existingSort > 0) {
    return existingSort;
  }

  const parsedDate = parseMusicShowDate(show?.rawDate || show?.date || show?.formattedDate);
  if (parsedDate) {
    return parsedDate.getTime();
  }

  const year = Number.parseInt(show?.year || "0", 10);
  const month = musicShowsMonthOrder[String(show?.month || "").toUpperCase()] || 0;
  const day = Number.parseInt(show?.day || "0", 10);
  return (year * 10000) + (month * 100) + day;
}

function isMusicShowPosterImageSrc(value) {
  const poster = String(value || "").trim();
  return /^(https?:|data:image\/|\/|\.\.?\/)/i.test(poster);
}

function getMusicShowDetailCoverValue(show) {
  const candidates = [
    show?.cover_image_url,
    show?.coverImageUrl,
    show?.cover_image,
    show?.coverImage,
    show?.poster,
    show?.poster_url,
    show?.posterUrl,
    show?.poster_image,
    show?.posterImage,
    show?.image_url,
    show?.imageUrl,
    show?.image,
    show?.media?.poster,
    show?.media?.image,
    show?.images?.poster,
    show?.images?.full,
    show?.images?.large,
  ];

  return candidates
    .map((candidate) => String(candidate || "").trim())
    .find(Boolean) || "";
}

function getMusicShowDetailCoverSrc(show) {
  const cover = getMusicShowDetailCoverValue(show);
  return isMusicShowPosterImageSrc(cover) ? cover : SET_GALLERY_NO_POSTER_IMAGE_SRC;
}

function getMusicShowPosterSrc(show) {
  const poster = getMusicShowPosterValue(show);
  return isMusicShowPosterImageSrc(poster) ? poster : SET_GALLERY_NO_POSTER_IMAGE_SRC;
}

function setMusicShowPosterImage(image, imageSrc, fallbackElement) {
  if (!image) {
    return;
  }

  const shell = image.parentElement;
  const nextSrc = String(imageSrc || "").trim();
  const canLoadImage = isMusicShowPosterImageSrc(nextSrc);
  if (shell) {
    shell.classList.remove("has-poster");
    delete shell.dataset.showPosterSrc;
  }
  image.onload = null;
  image.onerror = null;
  image.removeAttribute("src");
  image.hidden = true;
  image.removeAttribute("data-show-poster-src");
  if (fallbackElement) {
    fallbackElement.hidden = false;
  }
  if (!canLoadImage) {
    return;
  }

  image.dataset.showPosterSrc = nextSrc;
  if (shell) {
    shell.dataset.showPosterSrc = nextSrc;
  }
  image.referrerPolicy = "strict-origin-when-cross-origin";
  image.onload = () => {
    image.hidden = false;
    if (fallbackElement) {
      fallbackElement.hidden = true;
    }
    if (shell) {
      shell.classList.add("has-poster");
    }
  };
  image.onerror = () => {
    image.hidden = true;
    image.removeAttribute("src");
    if (fallbackElement) {
      fallbackElement.hidden = false;
    }
    if (shell) {
      shell.classList.remove("has-poster");
    }
  };
  image.hidden = false;
  if (fallbackElement) {
    fallbackElement.hidden = true;
  }
  image.src = nextSrc;
  if (image.complete) {
    if (image.naturalWidth > 0) {
      image.onload();
    } else {
      image.onerror();
    }
  }
}

function normalizeMusicShowsIndexRow(record, index = 0) {
  const source = record && typeof record === "object" ? record : {};
  const normalized = source.name && source.formattedDate !== undefined
    ? { ...source }
    : normalizeMusicShowSetRow(source, index);
  const fallbackTitle = String(source.name || source.title || source.show_name || "").trim() || "Untitled Show";
  const city = String(normalized.city || source.city || source.location_city || source.venue_details?.city || "").trim();
  const state = String(normalized.state || source.state || source.location_state || source.venue_details?.state || "").trim();
  const venue = getMusicShowVenueName(source) || normalized.venue || "Venue Pending";
  const rawDate = String(normalized.rawDate || source.date || source.show_date || source.eventDate || "").trim();
  const formattedDate = formatMusicShowDate(rawDate);
  const parsedDate = parseMusicShowDate(rawDate);

  return {
    ...normalized,
    showId: getMusicShowIdValue(source) || normalized.showId || "",
    year: parsedDate ? String(parsedDate.getFullYear()) : String(normalized.year || "Pending"),
    rawDate,
    formattedDate,
    name: fallbackTitle,
    title: fallbackTitle,
    city,
    state,
    location: getMusicShowLocation({ city, state }),
    venue,
    poster: getMusicShowPosterValue(normalized) || getMusicShowPosterValue(source),
    dateSort: parsedDate ? parsedDate.getTime() : getMusicShowTimestamp(normalized),
  };
}

function getMusicShowsIndexSourceRows() {
  if (["live", "empty"].includes(musicShowsSetsDataState)) {
    return musicShowsSetsCollection;
  }

  return musicShowsArchiveRows.map((show) => show.backend_record || show);
}

function getMusicShowsIndexRows() {
  const isLiveSource = ["live", "empty"].includes(musicShowsSetsDataState);
  const sourceRows = getMusicShowsIndexSourceRows();
  const sourceRef = isLiveSource ? musicShowsSetsCollection : musicShowsArchiveRows;
  const cacheState = isLiveSource ? "live" : musicShowsSetsDataState;

  if (
    musicShowsIndexRowsCache &&
    musicShowsIndexRowsCacheState === cacheState &&
    musicShowsIndexRowsCacheSource === sourceRef &&
    musicShowsIndexRowsCacheLength === sourceRows.length
  ) {
    return musicShowsIndexRowsCache;
  }

  musicShowsIndexRowsCache = sourceRows
    .map(normalizeMusicShowsIndexRow)
    .filter((show) => show.name)
    .sort((left, right) => getMusicShowTimestamp(right) - getMusicShowTimestamp(left) || left.name.localeCompare(right.name));
  musicShowsIndexRowsCacheState = cacheState;
  musicShowsIndexRowsCacheSource = sourceRef;
  musicShowsIndexRowsCacheLength = sourceRows.length;

  return musicShowsIndexRowsCache;
}

function getMusicShowsUniqueOptions(rows, valueGetter, sortMode = "alpha") {
  const values = [...new Set(rows
    .map(valueGetter)
    .map((value) => String(value || "").trim())
    .filter(Boolean))];

  if (sortMode === "year-desc") {
    return values.sort((left, right) => Number.parseInt(right, 10) - Number.parseInt(left, 10));
  }

  return values.sort((left, right) => left.localeCompare(right));
}

function normalizeActiveMusicShowsFilters(rows) {
  const years = new Set(getMusicShowsUniqueOptions(rows, (show) => show.year, "year-desc"));
  const states = new Set(getMusicShowsUniqueOptions(rows, (show) => show.state));
  const venues = new Set(getMusicShowsUniqueOptions(rows, (show) => show.venue === "Venue Pending" ? "" : show.venue));
  if (activeMusicShowsYearFilter && !years.has(activeMusicShowsYearFilter)) {
    activeMusicShowsYearFilter = "";
  }
  if (activeMusicShowsStateFilter && !states.has(activeMusicShowsStateFilter)) {
    activeMusicShowsStateFilter = "";
  }
  if (activeMusicShowsVenueFilter && !venues.has(activeMusicShowsVenueFilter)) {
    activeMusicShowsVenueFilter = "";
  }
}

const MUSIC_SHOWS_SEARCH_DEBOUNCE_MS = 180;
let musicShowsSearchRenderTimer = 0;

function normalizeMusicShowsSearchValue(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function getMusicShowsSearchNeedle(value) {
  const normalized = normalizeMusicShowsSearchValue(value).replace(/["\u201c\u201d]/g, "");
  if (!normalized) {
    return null;
  }
  return {
    phrase: normalized,
    terms: normalized.split(" ").filter(Boolean),
  };
}

function doesMusicShowMatchSearch(show, searchNeedle) {
  if (!searchNeedle) {
    return true;
  }
  const haystack = normalizeMusicShowsSearchValue([
    show.name,
    show.venue,
    show.city,
    show.state,
    show.location,
  ].join(" "));
  if (haystack.includes(searchNeedle.phrase)) {
    return true;
  }
  return searchNeedle.terms.every((term) => haystack.includes(term));
}

function scheduleMusicShowsArchiveRender() {
  window.clearTimeout(musicShowsSearchRenderTimer);
  musicShowsSearchRenderTimer = window.setTimeout(() => {
    renderMusicShowsArchive();
  }, MUSIC_SHOWS_SEARCH_DEBOUNCE_MS);
}

function renderMusicShowsArchiveImmediately() {
  window.clearTimeout(musicShowsSearchRenderTimer);
  renderMusicShowsArchive();
}

function getFilteredMusicShows() {
  const rows = getMusicShowsIndexRows();
  normalizeActiveMusicShowsFilters(rows);
  const searchNeedle = getMusicShowsSearchNeedle(activeMusicShowsSearch);

  return rows.filter((show) => {
    if (activeMusicShowsYearFilter && show.year !== activeMusicShowsYearFilter) {
      return false;
    }
    if (activeMusicShowsStateFilter && show.state !== activeMusicShowsStateFilter) {
      return false;
    }
    if (activeMusicShowsVenueFilter && show.venue !== activeMusicShowsVenueFilter) {
      return false;
    }
    return doesMusicShowMatchSearch(show, searchNeedle);
  });
}

function updateMusicShowsFilter(filterName, value, event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "shows");
  if (filterName === "search") {
    const nextValue = String(value ?? "");
    if (nextValue === activeMusicShowsSearch) {
      reportMusicArchiveControl(event, "shows", analyticsBefore, "search");
      return;
    }
    activeMusicShowsSearch = nextValue;
    scheduleMusicShowsArchiveRender();
    reportMusicArchiveControl(event, "shows", analyticsBefore, "search");
    return;
  }

  const nextValue = String(value || "").trim();
  if (filterName === "year") {
    if (nextValue === activeMusicShowsYearFilter) {
      return;
    }
    activeMusicShowsYearFilter = nextValue;
  } else if (filterName === "state") {
    if (nextValue === activeMusicShowsStateFilter) {
      return;
    }
    activeMusicShowsStateFilter = nextValue;
  } else if (filterName === "venue") {
    if (nextValue === activeMusicShowsVenueFilter) {
      return;
    }
    activeMusicShowsVenueFilter = nextValue;
  } else {
    return;
  }
  renderMusicShowsArchiveImmediately();
  reportMusicArchiveControl(event, "shows", analyticsBefore, "filter");
}

function resetMusicShowsFilters(event = null) {
  const analyticsBefore = beginMusicArchiveControl(event, "shows");
  activeMusicShowsSearch = "";
  activeMusicShowsYearFilter = "";
  activeMusicShowsStateFilter = "";
  activeMusicShowsVenueFilter = "";
  renderMusicShowsArchiveImmediately();
  reportMusicArchiveControl(event, "shows", analyticsBefore, "filter");
}

function createMusicShowsState(stateName, stateCopy = musicShowsStateCopy[stateName] || musicShowsStateCopy.empty) {
  const state = createMusicV3StateCard(stateName, "musicShows", {
    title: stateCopy.title,
    text: stateCopy.copy,
  });
  state.classList.add("music-shows-state", `music-shows-state--${stateName}`);
  state.dataset.musicShowsState = stateName;
  return state;
}

function createMusicShowsStateTemplates() {
  const templates = document.createElement("div");
  templates.className = "music-shows-state-templates";
  templates.dataset.musicShowsStateTemplates = "";
  templates.hidden = true;
  templates.setAttribute("aria-hidden", "true");
  templates.append(
    createMusicShowsState("loading"),
    createMusicShowsState("error")
  );
  return templates;
}

// One local image handoff; Shell still owns the route, history and Back.
const MUSIC_SHOW_MEMORY_TIMING = Object.freeze({ departure: 320, arrival: 500, artwork: 450 });
let musicShowMemoryEntry = null;

function getMusicShowArtworkUrl(image) {
  const value = typeof image === "string" ? image : image?.currentSrc || image?.src || "";
  try { return value ? new URL(value, document.baseURI).href : ""; } catch { return ""; }
}

function preloadMusicShowPoster(show, source) {
  const url = getMusicShowArtworkUrl(String(show.capturedPoster || show.poster || "").trim());
  if (!url || !isMusicShowPosterImageSrc(url) || url === getMusicShowArtworkUrl(SET_GALLERY_NO_POSTER_IMAGE_SRC)
      || url === getMusicShowArtworkUrl(source)) return null;
  const image = new Image(); let done = false, resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const finish = result => {
    if (done) return;
    done = true; clearTimeout(timer); image.onload = image.onerror = null;
    if (!result) image.removeAttribute("src");
    resolveReady(result);
  };
  const cancel = () => finish(null), timer = setTimeout(cancel, 8000);
  image.decoding = "async"; image.referrerPolicy = "strict-origin-when-cross-origin";
  image.onerror = cancel;
  image.onload = async () => {
    try { if (image.decode) await image.decode(); } catch { cancel(); return; }
    finish(image.naturalWidth && image.naturalHeight ? image : null);
  };
  image.src = url;
  return { ready, cancel };
}

function blendMusicShowPoster(session, image) {
  if (canonicalMusicShowSession !== session || session.context !== v3RouteContext) return;
  const view = session.view, artwork = view.element.querySelector(".synchronicity-show-artwork");
  const previous = artwork.querySelector("img");
  if (getMusicShowArtworkUrl(previous) === getMusicShowArtworkUrl(image) || session.artworkBlend) return;
  if (!previous || reducedMotion.matches || typeof artwork.animate !== "function") { view.showImage(image, "poster"); return; }
  const entry = musicShowMemoryEntry?.session === session ? musicShowMemoryEntry : null;
  const duration = MUSIC_SHOW_MEMORY_TIMING.artwork;
  const start = Math.max(document.timeline.currentTime, (entry?.arrivalTime ?? -Infinity) + MUSIC_SHOW_MEMORY_TIMING.arrival - duration);
  const poster = image.cloneNode(); poster.alt = "Show poster for " + view.title.textContent; poster.draggable = false;
  poster.style.opacity = "0";
  artwork.dataset.artworkBlending = ""; artwork.append(poster);
  const blend = { animations: [] }; session.artworkBlend = blend;
  const animate = (node, frames, timing, clock, owner) => {
    const animation = node.animate(frames, { ...timing, fill: "both" }); animation.startTime = clock;
    owner.push(animation); return animation;
  };
  const opacity = (node, from, to, owner) => animate(node, [{ opacity: from }, { opacity: to }],
    { duration, easing: "ease-in-out" }, start, owner);
  opacity(previous, 1, 0, blend.animations);
  const incoming = opacity(poster, 0, 1, blend.animations);
  if (entry?.flight?.isConnected && entry.samples) {
    const movingPoster = poster.cloneNode(); movingPoster.alt = "";
    Object.assign(movingPoster.style, { width: image.naturalWidth + "px", height: image.naturalHeight + "px" });
    entry.flight.append(movingPoster);
    const frames = entry.samples.map(({ offset, width, height, sx, sy }) => {
      const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      return { offset, transform: `translate(${(width - image.naturalWidth * fit) / 2 / sx}px, ${(height - image.naturalHeight * fit) / 2 / sy}px) scale(${fit / sx}, ${fit / sy})` };
    });
    animate(movingPoster, frames, { duration: MUSIC_SHOW_MEMORY_TIMING.arrival }, entry.arrivalTime, entry.animations);
    opacity(entry.photo, 1, 0, entry.animations); opacity(movingPoster, 0, 1, entry.animations);
  }
  const finish = commit => {
    if (session.artworkBlend !== blend) return;
    session.artworkBlend = null; session.cancelArtwork = null;
    reducedMotion.removeEventListener("change", motion);
    // Establish the endpoint before releasing filled animation values.
    if (commit) { previous.remove(); poster.style.removeProperty("opacity"); artwork.dataset.imageKind = "poster"; }
    else poster.remove();
    delete artwork.dataset.artworkBlending;
    blend.animations.forEach(animation => animation.cancel());
  };
  const motion = () => { if (reducedMotion.matches) finish(true); };
  session.cancelArtwork = () => finish(false);
  reducedMotion.addEventListener("change", motion);
  incoming.finished.then(() => finish(true)).catch(() => {});
}


function finishMusicShowMemoryEntry(arrived = false) {
  const entry = musicShowMemoryEntry;
  if (!entry) return;
  musicShowMemoryEntry = null;
  clearTimeout(entry.timer); clearTimeout(entry.deadline); cancelAnimationFrame(entry.frame);
  entry.observer.disconnect();
  window.removeEventListener("popstate", entry.cancel);
  window.removeEventListener("pagehide", entry.cancel);
  window.removeEventListener("resize", entry.settle);
  reducedMotion.removeEventListener("change", entry.motion);
  entry.viewport.removeEventListener("click", entry.block, true);
  entry.viewport.removeEventListener("keydown", entry.key, true);
  delete entry.viewport.dataset.memoryEntry;
  if (!entry.promoted && synchronicityArchiveDrawer) synchronicityArchiveDrawer.canonicalOrigin = null;
  entry.sourceImage?.style.removeProperty("visibility");
  if (entry.view) {
    delete entry.view.element.dataset.memoryArrival;
    entry.view.element.inert = false;
  }
  entry.animations.forEach(animation => animation.cancel());
  entry.flight?.remove();
  if (!entry.session) entry.posterLoad?.cancel();
  if (arrived && entry.posterImage && entry.context === v3RouteContext) blendMusicShowPoster(entry.session, entry.posterImage);
  entry.memories?.setPaused(false);
  if (arrived) entry.session?.sync();
  else if (musicShowSelectionPreview?.id === entry.id) musicShowSelectionPreview = null;
}

function startMusicShowMemoryEntry(show, image, navigate) {
  const viewport = document.querySelector("[data-synchronicity-viewport]");
  if (getRouteFromUrl().name !== "music-shows" || !viewport || reducedMotion.matches || typeof viewport.animate !== "function") return false;
  const sourceContext = v3RouteContext;
  const box = image?.isConnected && image.complete && image.naturalWidth > 0 ? image.getBoundingClientRect() : null;
  const fit = box ? getComputedStyle(image).objectFit : "contain";
  const scale = box ? Math[fit === "cover" ? "max" : "min"](box.width / image.naturalWidth, box.height / image.naturalHeight) : 0;
  const drawn = box ? { width: image.naturalWidth * scale, height: image.naturalHeight * scale } : null;
  const source = box && box.width > 0 && box.height > 0 ? {
    left: box.left + (fit === "cover" ? 0 : (box.width - drawn.width) / 2),
    top: box.top + (fit === "cover" ? 0 : (box.height - drawn.height) / 2),
    width: fit === "cover" ? box.width : drawn.width, height: fit === "cover" ? box.height : drawn.height
  } : null;
  const surroundings = [...viewport.children].filter(node => node.getBoundingClientRect().height > 0);
  const entry = { id: getMusicShowIdValue(show), viewport, source, drawn, sourceImage: source ? image : null,
    memories: synchronicityMemoriesSession, animations: [], frame: 0, promoted: false, sourceContext,
    posterLoad: preloadMusicShowPoster(show, image) };
  musicShowMemoryEntry = entry;
  entry.cancel = () => finishMusicShowMemoryEntry();
  entry.block = event => { event.preventDefault(); event.stopPropagation(); };
  entry.key = event => {
    if (event.key === "Escape") { entry.block(event); finishMusicShowMemoryEntry(entry.promoted); }
    else if (["Enter", " "].includes(event.key)) entry.block(event);
  };
  entry.commit = () => {
    if (musicShowMemoryEntry !== entry || entry.promoted) return;
    if (v3RouteContext !== sourceContext || getRouteFromUrl().name !== "music-shows") { entry.cancel(); return; }
    entry.promoted = true;
    if (musicShowSelectionPreview) musicShowSelectionPreview.at = performance.now();
    navigate();
    if (!entry.view) finishMusicShowMemoryEntry();
  };
  entry.settle = () => {
    if (musicShowMemoryEntry !== entry) return;
    entry.commit();
    if (musicShowMemoryEntry === entry) finishMusicShowMemoryEntry(true);
  };
  entry.motion = () => { if (reducedMotion.matches) entry.settle(); };
  entry.observer = new MutationObserver(() => {
    if (musicShowMemoryEntry === entry && v3RouteContext !== (entry.context || sourceContext)) entry.cancel();
  });
  entry.observer.observe(shell, { attributes: true, attributeFilter: ["data-shell-route"] });
  window.addEventListener("popstate", entry.cancel);
  window.addEventListener("pagehide", entry.cancel);
  window.addEventListener("resize", entry.settle);
  reducedMotion.addEventListener("change", entry.motion);
  viewport.addEventListener("click", entry.block, true);
  viewport.addEventListener("keydown", entry.key, true);
  viewport.dataset.memoryEntry = "departure";
  entry.memories?.setPaused(true);
  if (source) {
    const flight = document.createElement("div"), photo = image.cloneNode();
    flight.className = "synchronicity-memory-flight"; flight.setAttribute("aria-hidden", "true");
    photo.removeAttribute("id"); photo.alt = "";
    Object.assign(flight.style, { left: source.left + "px", top: source.top + "px", width: source.width + "px", height: source.height + "px" });
    Object.assign(photo.style, { width: drawn.width + "px", height: drawn.height + "px",
      transform: `translate(${(source.width - drawn.width) / 2}px, ${(source.height - drawn.height) / 2}px)` });
    flight.append(photo); document.body.append(flight); entry.flight = flight; entry.photo = photo;
    image.style.visibility = "hidden";
    entry.focal = flight.animate([{ transform: "none" }, { transform: `translate(${-source.width * .02}px, ${-source.height * .02}px) scale(1.04)` }],
      { duration: MUSIC_SHOW_MEMORY_TIMING.departure, easing: "ease-in-out", fill: "both" });
    entry.animations.push(entry.focal);
  }
  for (const node of surroundings) entry.animations.push(node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }],
    { duration: MUSIC_SHOW_MEMORY_TIMING.departure, easing: "ease-in-out", fill: "both" }));
  entry.timer = setTimeout(entry.commit, MUSIC_SHOW_MEMORY_TIMING.departure);
  // A hidden tab or interrupted animation must never leave content suppressed.
  entry.deadline = setTimeout(entry.settle, 2000);
  return true;
}

function prepareMusicShowMemoryArrival(session, view) {
  const entry = musicShowMemoryEntry;
  if (!entry?.promoted || entry.id !== getMusicShowIdValue(session.show)) return;
  entry.session = session; entry.context = v3RouteContext; entry.view = view; session.memoryEntry = true;
  entry.viewport.dataset.memoryEntry = "arrival";
  view.element.dataset.memoryArrival = ""; view.element.inert = true;
  entry.frame = requestAnimationFrame(() => {
    if (musicShowMemoryEntry !== entry || entry.context !== v3RouteContext) return;
    const image = view.element.querySelector(".synchronicity-show-artwork img");
    const box = image?.getBoundingClientRect();
    const duration = MUSIC_SHOW_MEMORY_TIMING.arrival;
    entry.arrivalTime = document.timeline.currentTime;
    if (entry.flight && box?.width > 0 && box.height > 0) {
      const fit = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
      const photoTarget = { width: image.naturalWidth * fit, height: image.naturalHeight * fit };
      // A shared frame ends at the full artwork box. Each image keeps its own
      // contained size; different poster proportions cannot jump at landing.
      const target = box;
      const source = entry.source, frames = [], photos = []; entry.samples = [];
      // Precompute the crop opening with inverse image scale: no per-frame reads,
      // regenerated geometry or stretched photograph, including portrait sources.
      for (let i = 0; i <= 24; i++) {
        const offset = i / 24, t = Math.min(1, offset / .92), ease = t * t * (3 - 2 * t);
        const mix = (a, b) => a + (b - a) * ease;
        const width = mix(source.width * 1.04, target.width), height = mix(source.height * 1.04, target.height);
        const x = mix(source.left - source.width * .02, target.left), y = mix(source.top - source.height * .02, target.top);
        const sx = width / source.width, sy = height / source.height;
        const iw = mix(entry.drawn.width * 1.04, photoTarget.width), ih = mix(entry.drawn.height * 1.04, photoTarget.height);
        entry.samples.push({ offset, width, height, sx, sy });
        frames.push({ offset, transform: `translate(${x - source.left}px, ${y - source.top}px) scale(${sx}, ${sy})` });
        photos.push({ offset, transform: `translate(${(width - iw) / 2 / sx}px, ${(height - ih) / 2 / sy}px) scale(${iw / entry.drawn.width / sx}, ${ih / entry.drawn.height / sy})` });
      }
      entry.animations.push(entry.flight.animate(frames, { duration, fill: "both" }), entry.photo.animate(photos, { duration, fill: "both" }),
        entry.flight.animate([{ opacity: 1 }, { opacity: 1, offset: .92 }, { opacity: 0 }], { duration, fill: "both" }));
      entry.focal.cancel();
    } else entry.flight?.remove();
    const artwork = view.element.querySelector(".synchronicity-show-artwork");
    entry.animations.push(artwork.animate([{ opacity: 0 }, { opacity: 0, offset: entry.flight?.isConnected ? .92 : .2 }, { opacity: 1 }], { duration, fill: "both" }));
    entry.animations.push(view.element.animate(
      [{ opacity: 0 }, { opacity: 0, offset: .44 }, { opacity: 1 }], { duration, easing: "ease-in-out", fill: "both" }));
    const last = entry.animations[entry.animations.length - 1];
    // All travel and artwork tracks share one clock, including late-ready posters.
    entry.animations.filter(animation => animation.effect.getTiming().duration === duration).forEach(animation => { animation.startTime = entry.arrivalTime; });
    if (entry.posterImage) blendMusicShowPoster(session, entry.posterImage);
    last.finished.then(() => { if (musicShowMemoryEntry === entry) finishMusicShowMemoryEntry(true); }).catch(() => {});
  });
}


function selectMusicShowDetailHook(show, image = null, kind = "") {
  if (!musicActivityPanel || !show || musicShowMemoryEntry) {
    return;
  }

  const showId = getMusicShowIdValue(show);
  const showRoute = getMusicShowRouteUrl(show);
  if (!showRoute) return;
  image?.closest(".synchronicity-memory")?.focus({ preventScroll: true });
  musicActivityPanel.dataset.selectedShowRoute = showRoute;
  musicShowSelectionPreview = image?.complete && image.naturalWidth > 0 ? { id: showId, image, kind: kind || image.parentElement?.dataset.imageKind || (image.src === show.capturedPoster ? "poster" : "photo"), at: performance.now() } : null;
  const navigate = () => navigateToRoute(showRoute, {
    historyState: {
      fromShowsArchive: true,
      returnUrl: routePaths.musicShows,
    },
  });
  if (!startMusicShowMemoryEntry(show, image, navigate)) navigate();
}

function createMusicShowsFilterField(labelText, fieldName, options, activeValue) {
  const label = document.createElement("label");
  label.className = "music-shows-filter-field";

  const labelSpan = document.createElement("span");
  labelSpan.className = "music-shows-filter-label";
  labelSpan.textContent = labelText;

  const select = document.createElement("select");
  select.className = "music-shows-filter-select";
  select.dataset.musicShowsFilter = fieldName;
  select.setAttribute("aria-label", `Filter shows by ${labelText.toLowerCase()}`);

  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = fieldName === "year" ? "All Years" : fieldName === "state" ? "All States" : "All Venues";
  select.append(allOption);
  options.forEach((optionValue) => {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionValue;
    select.append(option);
  });
  select.value = activeValue;
  select.addEventListener("change", (event) => {
    updateMusicShowsFilter(fieldName, select.value, event);
  });

  label.append(labelSpan, select);
  return label;
}

function createMusicShowsFilters(rows) {
  const filters = document.createElement("section");
  filters.className = "music-shows-filters";
  filters.dataset.musicShowsFilters = "";
  filters.setAttribute("aria-label", "Shows archive filters");

  const searchLabel = document.createElement("label");
  searchLabel.className = "music-shows-filter-field music-shows-filter-field--search";
  const searchText = document.createElement("span");
  searchText.className = "music-shows-filter-label";
  searchText.textContent = "Search Shows";
  const searchInput = document.createElement("input");
  searchInput.className = "music-shows-search-input";
  searchInput.type = "search";
  searchInput.autocomplete = "off";
  searchInput.placeholder = "Search name, venue, city, state";
  searchInput.value = activeMusicShowsSearch;
  searchInput.dataset.musicShowsFilter = "search";
  searchInput.addEventListener("input", (event) => {
    updateMusicShowsFilter("search", searchInput.value, event);
  });
  searchLabel.append(searchText, searchInput);

  const years = getMusicShowsUniqueOptions(rows, (show) => show.year, "year-desc").filter((year) => /^\d{4}$/.test(year));
  const states = getMusicShowsUniqueOptions(rows, (show) => show.state);
  const venues = getMusicShowsUniqueOptions(rows, (show) => show.venue === "Venue Pending" ? "" : show.venue);

  const resetButton = document.createElement("button");
  resetButton.className = "music-shows-filter-reset";
  resetButton.type = "button";
  resetButton.textContent = "Reset Filters";
  resetButton.addEventListener("click", resetMusicShowsFilters);

  filters.append(
    searchLabel,
    createMusicShowsFilterField("Year", "year", years, activeMusicShowsYearFilter),
    createMusicShowsFilterField("State", "state", states, activeMusicShowsStateFilter),
    createMusicShowsFilterField("Venue", "venue", venues, activeMusicShowsVenueFilter),
    resetButton
  );

  return filters;
}

function createMusicShowIdText(show) {
  const showId = String(show.showId || "").trim();
  return showId ? `Show #${showId}` : "Show Pending";
}

function createMusicShowsCard(show) {
  const card = document.createElement("article");
  card.className = "music-show-card";
  card.dataset.showDetailRoute = getMusicShowRouteUrl(show);
  const posterSrc = getMusicShowPosterSrc(show);
  card.dataset.showPosterSrc = posterSrc;

  const poster = document.createElement("div");
  poster.className = "music-show-poster";
  poster.setAttribute("role", "img");
  poster.setAttribute("aria-label", `${show.name} poster`);
  poster.dataset.showPosterSrc = posterSrc;
  const posterImage = document.createElement("img");
  posterImage.className = "music-show-poster-image";
  posterImage.alt = "";
  posterImage.loading = "eager";
  posterImage.decoding = "async";
  posterImage.hidden = true;
  const posterFallback = document.createElement("span");
  posterFallback.className = "music-show-poster-fallback";
  posterFallback.textContent = "No Poster Available";
  poster.append(posterImage, posterFallback);
  setMusicShowPosterImage(posterImage, posterSrc, posterFallback);

  const body = document.createElement("div");
  body.className = "music-show-body";

  const title = document.createElement("h5");
  title.className = "music-show-title";
  title.textContent = show.name || "Untitled Show";

  const venue = document.createElement("p");
  venue.className = "music-show-venue";
  venue.textContent = show.venue || "Venue Pending";

  const location = document.createElement("p");
  location.className = "music-show-location";
  location.textContent = show.location || "Location Pending";

  const showDate = document.createElement("span");
  showDate.className = "music-show-date-text";
  showDate.textContent = show.formattedDate || "Date Pending";

  const footer = document.createElement("div");
  footer.className = "music-show-footer";

  const showNumber = document.createElement("span");
  showNumber.className = "music-show-number";
  showNumber.textContent = createMusicShowIdText(show);

  const action = document.createElement("button");
  action.className = "music-show-action";
  action.type = "button";
  action.textContent = "View Details";
  action.dataset.showDetailRoute = getMusicShowRouteUrl(show);
  action.disabled = !action.dataset.showDetailRoute;
  action.setAttribute("aria-label", `View Details for ${show.name || "Untitled Show"}`);
  action.addEventListener("click", (event) => {
    event.stopPropagation();
    selectMusicShowDetailHook(show);
  });

  card.addEventListener("click", (event) => {
    if (event.target.closest("button")) {
      return;
    }
    selectMusicShowDetailHook(show);
  });

  footer.append(showNumber, action);
  body.append(title, venue, location, showDate);
  card.append(poster, body, footer);
  return card;
}

function getMusicShowsFilterFocusMeta() {
  const activeElement = document.activeElement;
  if (!activeElement || !musicActivityPanel || !musicActivityPanel.contains(activeElement)) {
    return null;
  }
  const filterName = activeElement.dataset?.musicShowsFilter;
  if (!filterName) {
    return null;
  }
  return {
    filterName,
    selectionStart: typeof activeElement.selectionStart === "number" ? activeElement.selectionStart : null,
    selectionEnd: typeof activeElement.selectionEnd === "number" ? activeElement.selectionEnd : null,
  };
}

function restoreMusicShowsFilterFocus(focusMeta) {
  if (!focusMeta || !musicActivityPanel) {
    return;
  }
  window.requestAnimationFrame(() => {
    const target = musicActivityPanel.querySelector(`[data-music-shows-filter="${focusMeta.filterName}"]`);
    if (!target) {
      return;
    }
    target.focus({ preventScroll: true });
    if (focusMeta.filterName === "search" && focusMeta.selectionStart !== null && typeof target.setSelectionRange === "function") {
      target.setSelectionRange(focusMeta.selectionStart, focusMeta.selectionEnd ?? focusMeta.selectionStart);
    }
  });
}

function requestMusicShowsIndexData() {
  if (musicShowsSetsDataState === "live" || musicShowsIndexDataRequested) {
    return;
  }
  musicShowsIndexDataRequested = true;
  requestMusicShowsSetsData().then(() => {
    if (getRouteFromUrl().name === "music-shows") {
      renderMusicShowsArchive({ skipDataRequest: true });
    }
  });
}

// Synchronicity memories: stable show identities, bounded previews, and local motion lifecycle.

let synchronicityArchiveDrawer = null;

function initSynchronicityArchiveDrawer(viewport) {
  if (synchronicityArchiveDrawer) return;
  const layer = viewport.querySelector("[data-synchronicity-drawer-layer]");
  const drawer = layer?.querySelector(".synchronicity-drawer");
  const content = layer?.querySelector("[data-synchronicity-archive-content]");
  const explore = viewport.querySelector("[data-synchronicity-explore]");
  const close = layer?.querySelector("[data-synchronicity-drawer-close]");
  const expand = layer?.querySelector("[data-synchronicity-drawer-expand]");
  const memories = viewport.querySelector("[data-synchronicity-memories]");
  if (!layer || !drawer || !content || !explore || !close || !expand || !memories) return;
  const state = { open: false, blocking: false, expanded: false, scrollTop: 0, animation: null, motion: null, entry: null, visit: null };
  synchronicityArchiveDrawer = state;
  const available = () => !viewport.hidden && !viewport.inert && getRouteFromUrl().name === "music-shows";
  const setExpanded = expanded => {
    state.expanded = expanded;
    drawer.dataset.expanded = String(expanded);
    expand.textContent = expanded ? "Collapse" : "Expand";
    expand.setAttribute("aria-expanded", String(expanded));
  };
  const clearMotion = () => {
    const motion = state.motion;
    state.motion = null;
    state.animation = null;
    motion?.animations.forEach(animation => { animation.onfinish = null; animation.cancel(); });
    motion?.frames.forEach(frame => { delete frame.dataset.memoryConverging; });
    delete viewport.dataset.archiveDrawerMotion;
    drawer.style.removeProperty("transform-origin");
  };
  const finish = () => {
    // Establish the endpoint before removing animation overrides. The paused CSS
    // transforms are the same ones measured at departure, including the date phase.
    layer.hidden = !state.open;
    layer.inert = !state.open;
    state.blocking = state.open;
    if (state.open) viewport.dataset.archiveDrawerOpen = "";
    else delete viewport.dataset.archiveDrawerOpen;
    clearMotion();
    memories.inert = state.open;
    explore.inert = state.open;
    explore.setAttribute("aria-expanded", String(state.open));
    if (state.restoreFocus && available()) {
      if (state.open) close.focus({ preventScroll: true });
      else if (document.activeElement === document.body || layer.contains(document.activeElement)) explore.focus({ preventScroll: true });
    }
    const afterClose = state.afterClose;
    state.afterClose = null;
    if (!state.open && available()) afterClose?.();
    synchronicityMemoriesSession?.sync?.();
  };
  const playMotion = () => {
    const motion = state.motion;
    if (!motion) return;
    const position = Math.max(0, Math.min(motion.duration, Number(state.animation.currentTime) || 0));
    const direction = state.open ? 1 : -1;
    const now = document.timeline.currentTime;
    motion.animations.forEach(animation => {
      animation.pause();
      animation.currentTime = position;
      animation.playbackRate = direction;
      if (!document.hidden) {
        animation.play();
        animation.startTime = now - position / direction;
      }
    });
  };
  const change = (open, immediate = false, restoreFocus = true, afterClose = null) => {
    if (open && !available()) return;
    if (!immediate && state.open === open) return;
    if (!open && !layer.hidden && content.contains(musicActivityPanel)) state.scrollTop = content.scrollTop;
    state.open = open;
    state.restoreFocus = restoreFocus;
    state.afterClose = afterClose;
    state.blocking = true;
    memories.inert = true;
    explore.inert = true;
    explore.setAttribute("aria-expanded", String(open));
    // Freeze existing drift, dates, image crossfades and remaining rotation delays.
    // They keep their animation objects and clocks; no memory is remounted.
    synchronicityMemoriesSession?.sync?.();
    if (immediate || reducedMotion.matches || typeof drawer.animate !== "function") { finish(); return; }
    if (state.motion) { playMotion(); return; }
    // Commit pending pauses at the sampled phase, avoiding the browser's next-frame pause lag.
    memories.getAnimations({ subtree: true }).forEach(animation => {
      if (animation.playState === "paused" && animation.currentTime !== null) animation.currentTime = animation.currentTime;
    });

    layer.hidden = false;
    layer.inert = true;
    if (open) content.scrollTop = state.scrollTop;
    const buttonBounds = explore.getBoundingClientRect();
    const target = { x: buttonBounds.left + buttonBounds.width / 2, y: buttonBounds.top + buttonBounds.height / 2 };
    const bounds = drawer.getBoundingClientRect();
    const snapshots = Array.from(memories.querySelectorAll(".synchronicity-memory")).flatMap(frame => {
      const rect = frame.getBoundingClientRect();
      if (!rect.width || !rect.height) return [];
      const style = getComputedStyle(frame);
      const matrix = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
      return [{ frame, from: matrix.toString(), opacity: style.opacity,
        to: matrix.translate(target.x - rect.left - rect.width / 2, target.y - rect.top - rect.height / 2).scale(.03).toString() }];
    });
    const lead = snapshots.length ? 600 : 0;
    const duration = lead + 960;
    const motion = { duration, animations: [], frames: snapshots.map(snapshot => snapshot.frame) };
    state.motion = motion;
    drawer.style.transformOrigin = `${target.x - bounds.left}px ${target.y - bounds.top}px`;
    viewport.dataset.archiveDrawerMotion = "";
    snapshots.forEach(({ frame }) => { frame.dataset.memoryConverging = ""; });
    viewport.dataset.archiveDrawerOpen = "";
    const animate = (node, keyframes) => {
      const animation = node.animate(keyframes, { duration, easing: "linear", fill: "both" });
      animation.pause();
      animation.currentTime = open ? 0 : duration;
      motion.animations.push(animation);
      return animation;
    };
    const ease = "cubic-bezier(.22,.61,.36,1)";
    state.animation = animate(drawer, [
      { transform: "scale(.001,.003)", offset: 0 },
      { transform: "scale(.001,.003)", offset: lead / duration, easing: ease },
      { transform: "scale(1,.003)", offset: (lead + 330) / duration, easing: ease },
      { transform: "scale(1,1)", offset: (lead + 790) / duration },
      { transform: "scale(1,1)", offset: 1 }
    ]);
    animate(drawer, [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: Math.max(0, lead - 40) / duration },
      { opacity: 1, offset: (lead + 60) / duration },
      { opacity: 1, offset: 1 }
    ]);
    for (const node of [drawer.querySelector(".synchronicity-drawer-header"), content]) {
      animate(node, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: (duration - 220) / duration }, { opacity: 1, offset: 1 }]);
    }
    animate(explore, [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: Math.max(0, lead - 120) / duration },
      { opacity: 0, offset: (lead + 60) / duration },
      { opacity: 0, offset: 1 }
    ]);
    snapshots.forEach(({ frame, from, to, opacity }, index) => {
      const delay = snapshots.length > 1 ? index * 100 / (snapshots.length - 1) : 0;
      animate(frame, [
        { transform: from, opacity, offset: 0 },
        { transform: from, opacity, offset: delay / duration, easing: "cubic-bezier(.55,.02,.8,.45)" },
        { transform: to, opacity: 0, offset: (delay + 500) / duration },
        { transform: to, opacity: 0, offset: 1 }
      ]);
    });
    state.animation.onfinish = () => { if (state.motion === motion && state.animation.playState === "finished") finish(); };
    playMotion();
  };
  // Timeline browsing is a view exchange, not an S10 archive close/release.
  const clearSelectionFade = view => {
    layer.style.removeProperty("opacity");
    view.selection.panel.style.removeProperty("opacity");
    view.animations?.forEach(animation => { animation.onfinish = null; animation.cancel(); });
    view.animations = null;
    view.fade = null;
    delete viewport.dataset.archiveSelectionFading;
  };
  const finishSelection = (view, focus = true) => {
    if (state.selectionView !== view) return;
    if (view.canonical && (view.context !== v3RouteContext || view.entry !== v3RouteContext.entry || !available())) {
      clearSelectionFade(view); return;
    }
    layer.hidden = view.show;
    layer.inert = view.show;
    clearSelectionFade(view);
    if (view.show) {
      memories.inert = false;
      view.selection.panel.inert = false;
      if (focus && available()) view.selection.panel.querySelector(".synchronicity-show-title")?.focus({ preventScroll: true });
    } else {
      view.session.clearSelection();
      state.selectionView = null;
      delete viewport.dataset.archiveSelectedShow;
      memories.inert = true;
      content.scrollTop = state.scrollTop;
      if (focus && available()) {
        const target = view.origin?.isConnected ? view.origin : close;
        target.focus({ preventScroll: true });
      }
    }
    synchronicityMemoriesSession?.sync?.();
    if (view.canonical && view.show) {
      const image = view.selection.panel.querySelector(".synchronicity-show-artwork img");
      selectMusicShowDetailHook(view.selection.memory.show, image);
    }
  };
  const playSelection = view => {
    const position = Math.max(0, Math.min(320, Number(view.fade.currentTime) || 0));
    const direction = view.show === view.forwardToShow ? 1 : -1;
    const now = document.timeline.currentTime;
    view.animations.forEach(animation => {
      animation.pause();
      animation.currentTime = position;
      animation.playbackRate = direction;
      if (!document.hidden) {
        animation.play();
        animation.startTime = now - position / direction;
      }
    });
  };
  const exchangeSelection = view => {
    if (!view.fade) {
      // Seed the incoming hidden layer before exposing it; a new reverse-playing
      // animation can otherwise briefly paint its forward initial frame.
      layer.style.opacity = view.show ? "1" : "0";
      view.selection.panel.style.opacity = view.show ? "0" : "1";
    }
    layer.hidden = false;
    layer.inert = true;
    memories.inert = true;
    view.selection.panel.inert = true;
    if (!view.show) { setExpanded(true); content.scrollTop = state.scrollTop; }
    if (reducedMotion.matches || typeof layer.animate !== "function") { finishSelection(view); return; }
    viewport.dataset.archiveSelectionFading = "";
    if (!view.fade) {
      view.forwardToShow = view.show;
      view.animations = [
        layer.animate([{ opacity: view.show ? 1 : 0 }, { opacity: view.show ? 0 : 1 }], { duration: 320, easing: "ease-in-out", fill: "both" }),
        view.selection.panel.animate([{ opacity: view.show ? 0 : 1 }, { opacity: view.show ? 1 : 0 }], { duration: 320, easing: "ease-in-out", fill: "both" })
      ];
      view.fade = view.animations[0];
      view.animations.forEach(animation => { animation.pause(); animation.currentTime = 0; });
      view.fade.onfinish = () => {
        if (state.selectionView === view && view.fade?.playState === "finished") finishSelection(view);
      };
    }
    playSelection(view);
  };
  state.selectShow = (show, origin = document.activeElement) => {
    if (!available() || !state.open || state.motion || state.selectionView || musicShowMemoryEntry || !getMusicShowRouteUrl(show)) return;
    origin?.focus({ preventScroll: true });
    state.scrollTop = content.scrollTop;
    if (origin && !origin.id) origin.id = "synchronicity-timeline-" + encodeURIComponent(getMusicShowIdValue(show));
    state.canonicalOrigin = { focus: origin?.id || "", selectedShow: "", fromTimeline: false };
    // Fold the existing 320ms exchange into the shared image departure; do not
    // mount a second selected panel or run another fade before route entry.
    const image = origin?.querySelector(".synchronicity-timeline-thumb img");
    selectMusicShowDetailHook(show, image, "poster");
  };
  // Reuse the same selected-show presentation when returning from a Set, without replaying S10.
  state.restoreSetReturn = ui => {
    if (!available()) return false;
    const session = synchronicityMemoriesSession;
    const show = musicShowsSetsCollection.find(record => String(getMusicShowIdValue(record)) === ui.selectedShow);
    if (!session || session.entry !== v3RouteContext.entry) return false;
    state.scrollTop = v3Number(ui.drawerScroll);
    setExpanded(ui.drawerExpanded === true);
    change(ui.drawerOpen === true, true, false);
    content.scrollTop = state.scrollTop;
    if (show) {
      const selection = session.selectShow(show);
      if (!selection) return false;
      selection.fromTimeline = ui.fromTimeline === true;
      const bill = selection.bill?.element;
      const billBand = v3Text(ui.billBand);
      const index = [...(bill?.querySelectorAll(".show-set-card") || [])].findIndex(card => billBand && card.dataset.bandId === billBand);
      if (index >= 0) bill.querySelectorAll(".show-detail-bill-dots button")[index]?.click();
      if (selection.fromTimeline) {
        state.open = true; state.blocking = true;
        const view = { session, selection, origin: null, show: true, fade: null, animations: null };
        state.selectionView = view;
        viewport.dataset.archiveSelectedShow = "";
        finishSelection(view, false);
      }
    }
    return true;
  };
  state.restoreLocalHistory = (open, ui, immediate = false) => {
    if (!available()) return false;
    if (!open) {
      state.releaseSelection();
      change(false);
      return true;
    }
    if (ui.selectedShow) return state.restoreSetReturn(ui);
    state.scrollTop = v3Number(ui.drawerScroll);
    setExpanded(ui.drawerExpanded !== false);
    change(true, immediate);
    content.scrollTop = state.scrollTop;
    return true;
  };
  const requestClose = () => { if (!backShellLocalDrilldown("synchronicity-drawer")) change(false); };
  state.returnToArchive = selection => {
    const view = state.selectionView;
    if (!available() || !view || view.selection !== selection) return false;
    if (!view.show) return true;
    view.show = false;
    exchangeSelection(view);
    return true;
  };
  state.releaseSelection = session => {
    const view = state.selectionView;
    if (!view || (session && view.session !== session)) return;
    view.canonical = false; view.show = false;
    setExpanded(true);
    finishSelection(view, false);
  };
  document.addEventListener("visibilitychange", () => {
    if (state.selectionView?.fade) playSelection(state.selectionView);
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches && state.selectionView?.fade) finishSelection(state.selectionView);
  });
  state.syncRoute = () => {
    if (!available()) {
      state.releaseSelection();
      if (state.entry) {
        state.visit = { entry: state.entry, open: state.open, expanded: state.expanded, scrollTop: !layer.hidden && content.contains(musicActivityPanel) ? content.scrollTop : state.scrollTop };
        state.entry = null;
      }
      change(false, true, false);
      return;
    }
    if (state.entry === v3RouteContext.entry) return;
    state.entry = v3RouteContext.entry;
    // Keep only the last Shows visit in memory; full refresh/reconstruction restoration is S12.
    const saved = state.visit?.entry === state.entry ? state.visit : null;
    state.scrollTop = saved?.scrollTop || 0;
    setExpanded(Boolean(saved?.expanded));
    change(Boolean(saved?.open), true, false);
    content.scrollTop = state.scrollTop;
  };
  content.addEventListener("scroll", () => {
    if (state.entry && !layer.hidden && content.contains(musicActivityPanel)) state.scrollTop = content.scrollTop;
  }, { passive: true });
  explore.addEventListener("click", () => {
    if (!available() || state.open || !pushShellLocalDrilldown("synchronicity-drawer")) return;
    if (!state.motion) setExpanded(true);
    change(true);
    checkpointV3Resume();
  });
  close.addEventListener("click", requestClose);
  layer.querySelector("[data-synchronicity-drawer-backdrop]").addEventListener("click", requestClose);
  expand.addEventListener("click", () => {
    if (state.motion) return;
    const top = content.scrollTop;
    setExpanded(!state.expanded);
    content.scrollTop = top;
  });
  drawer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); requestClose(); }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && state.motion && available()) { event.preventDefault(); requestClose(); }
  });
  document.addEventListener("visibilitychange", () => { if (state.motion) playMotion(); });
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches && state.motion) finish(); });
  // Geometry is sampled once per sequence. A viewport change settles the requested
  // endpoint instead of chasing moving coordinates or leaving stale transforms.
  let width = viewport.clientWidth, height = viewport.clientHeight;
  new ResizeObserver(() => {
    const nextWidth = viewport.clientWidth, nextHeight = viewport.clientHeight;
    if (state.motion && (nextWidth !== width || nextHeight !== height)) finish();
    width = nextWidth; height = nextHeight;
  }).observe(viewport);
  window.addEventListener("pagehide", () => {
    state.releaseSelection();
    if (state.entry) state.visit = { entry: state.entry, open: state.open, expanded: state.expanded, scrollTop: !layer.hidden && content.contains(musicActivityPanel) ? content.scrollTop : state.scrollTop };
    state.entry = null;
    change(false, true, false);
  });
  window.addEventListener("pageshow", state.syncRoute);
  state.syncRoute();
}

let synchronicityMemoriesSession = null;
let synchronicityMemoriesWide = null;

function clearSynchronicityMemories() {
  const session = synchronicityMemoriesSession;
  synchronicityMemoriesSession = null;
  if (!session) return;
  session.dispose?.();
  session.cancelImages.forEach(cancel => cancel());
  session.stage.replaceChildren();
  session.stage.removeAttribute("aria-busy");
  delete session.stage.dataset.memoryCount;
  delete session.stage.dataset.memoryMotion;
  delete session.stage.dataset.memorySelected;
}

let canonicalMusicShowSession = null;
let musicShowSelectionPreview = null;

function createSynchronicityShowPanel(show, options) {
  const current = options.isCurrent, canonical = options.canonical === true;
  const panel = document.createElement("article"); panel.className = "synchronicity-show";
  const title = document.createElement("h2"); title.id = canonical ? "show-detail-title" : "synchronicity-selected-title";
  title.className = "synchronicity-show-title"; title.tabIndex = -1;
  title.textContent = show.capturedName || "Show name unavailable"; panel.setAttribute("aria-labelledby", title.id);
  const artwork = document.createElement("div"); artwork.className = "synchronicity-show-artwork"; artwork.textContent = "Image unavailable";
  const showImage = (image, kind) => {
    if (!current() || !image) return;
    const preview = image.cloneNode(); preview.style.removeProperty("visibility");
    preview.alt = (kind === "poster" ? "Show poster for " : "Concert photograph from ") + title.textContent;
    preview.draggable = false; artwork.replaceChildren(preview); artwork.dataset.imageKind = kind;
  };
  showImage(options.image, options.kind);
  const date = document.createElement("p"); date.className = "synchronicity-show-date";
  date.textContent = getSynchronicityTimelineDate(show) ? getMusicShowDateLabel(show) : "Date unavailable";
  const venue = document.createElement("p"); venue.className = "synchronicity-show-venue";
  const venueName = getMusicShowVenueName(show) || "Venue unavailable";
  let location = getMusicShowDetailLocation(show);
  if (canonical && location === "Location Pending") {
    const recordedVenue = findMusicVenueById(show.venue_id || show.venueId);
    if (recordedVenue) location = getMusicVenueLocationText(recordedVenue);
  }
  venue.textContent = venueName + (location && location !== "Location Pending" ? " * " + location : "");
  const number = document.createElement("p"); number.className = "synchronicity-show-number";
  const id = getMusicShowIdValue(show); number.textContent = id ? "Show #" + id : "Show number unavailable";
  panel.append(artwork, title, date, venue, number);
  if (canonical) {
    const stats = document.createElement("div"); stats.className = "synchronicity-show-stats";
    stats.append(createShowDetailStat("Bands", formatMusicShowDetailStatValue(getMusicShowDetailBandCount(show))),
      createShowDetailStat("Photos", formatMusicShowDetailStatValue(getMusicShowDetailPhotoCount(show))));
    panel.append(stats);
  } else {
    const actions = document.createElement("div"); actions.className = "synchronicity-show-actions";
    const leave = document.createElement("button"); leave.type = "button"; leave.textContent = "RETURN TO ECHOES";
    leave.addEventListener("click", options.onReturn); actions.append(leave); panel.append(actions);
  }
  const bill = createSynchronicityBill(show, current, { canonical }); panel.append(bill.element);
  return { element: panel, title, bill, showImage };
}

function clearCanonicalMusicShowDetail() {
  const session = canonicalMusicShowSession; canonicalMusicShowSession = null;
  if (!session) return;
  if (musicShowMemoryEntry?.session === session) finishMusicShowMemoryEntry();
  session.cancelArtwork?.();
  session.view?.bill.dispose(); session.cancelImage?.(); session.observer?.disconnect();
  cancelAnimationFrame(session.frame); document.removeEventListener("visibilitychange", session.sync);
}

function prepareSynchronicityMemories() {
  const viewport = document.querySelector("[data-synchronicity-viewport]");
  const stage = viewport?.querySelector("[data-synchronicity-memories]");
  if (!stage || viewport.hidden || getRouteFromUrl().name !== "music-shows") return;
  if (musicShowsSetsDataState !== "live") { clearSynchronicityMemories(); return; }
  const limit = synchronicityMemoriesWide?.matches ? 30 : 15;
  const source = musicShowsSetsCollection, entry = v3RouteContext.entry;
  if (synchronicityMemoriesSession?.source === source && synchronicityMemoriesSession.entry === entry && synchronicityMemoriesSession.limit === limit) return;
  clearSynchronicityMemories();
  const session = { source, entry, limit, stage, cancelImages: new Set(), results: [], seenImages: new Set() };
  synchronicityMemoriesSession = session;
  stage.setAttribute("aria-busy", "true");
  const current = () => synchronicityMemoriesSession === session && !viewport.hidden &&
    getRouteFromUrl().name === "music-shows" && v3RouteContext.entry === session.entry && musicShowsSetsCollection === source;
  const photoSrc = photo => String(photo?.small_url || photo?.smallUrl || getMusicAlbumPhotoImageSrc(photo)).trim();
  const usable = src => Boolean(src && isMusicShowPosterImageSrc(src) && src !== SET_GALLERY_NO_POSTER_IMAGE_SRC && !/\/(?:placeholders|Band-Logos)\//i.test(src));
  const decode = src => new Promise(resolve => {
    if (!current() || !usable(src)) { resolve(null); return; }
    const image = new Image();
    image.decoding = "async";
    image.referrerPolicy = "strict-origin-when-cross-origin";
    let done = false;
    const finish = ok => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      session.cancelImages.delete(cancel);
      image.onload = image.onerror = null;
      if (!ok) image.removeAttribute("src");
      resolve(ok ? image : null);
    };
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 8000);
    session.cancelImages.add(cancel);
    image.onerror = cancel;
    image.onload = async () => {
      try { if (typeof image.decode === "function") await image.decode(); } catch { cancel(); return; }
      finish(current() && image.naturalWidth > 0 && image.naturalHeight > 0);
    };
    image.src = src;
  });

  // Shared archive requests keep their cache/in-flight ownership. Late responses
  // may warm that cache, but cannot update a departed scene.
  const canPrepare = () => current() && !session.paused && !synchronicityArchiveDrawer?.blocking && !document.hidden && !viewport.inert;
  const active = () => canPrepare() && !reducedMotion.matches;
  // Fixed scatter anchors sized from Shell content bounds. Each complete drift
  // envelope stays inside its allocation; the lower center remains open.
  const mobileSlots = [[1,1],[0,0],[2,2],[0,4],[2,5],[1,0],[2,0],[0,2],[2,3],[0,5],[1,2],[0,1],[2,1],[0,3],[2,4]];
  const desktopSlots = [[2,1],[4,0],[0,2],[5,3],[1,4],[4,5],[3,0],[0,0],[5,1],[1,2],[4,3],[0,5],[3,2],[1,0],[5,5],[0,3],[4,1],[1,5],[2,0],[5,0],[0,1],[3,1],[4,2],[5,2],[1,1],[0,4],[1,3],[4,4],[5,4],[2,2]];
  const layoutField = () => {
    if (!current()) return;
    const style = getComputedStyle(viewport);
    const height = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const width = stage.clientWidth;
    if (height <= 0 || width <= 0) return;
    const short = height < 380, columns = short ? (limit === 30 ? 10 : 5) : (limit === 30 ? 6 : 3);
    const rows = short ? 3 : 6, cellW = width / columns, cellH = height / rows;
    const slots = short ? Array.from({ length: limit }, (_, i) => [(i * 7) % columns, Math.floor(i / columns)]) : limit === 30 ? desktopSlots : mobileSlots;
    const positions = [];
    slots.forEach(([column, row], index) => {
      const memory = session.results[index];
      const driftY = Math.min(16, Math.max(3, (cellH - 56) / 2));
      const driftX = Math.min(8, Math.max(3, (cellW - 78) / 2));
      const maxH = Math.min(limit === 30 ? 94 : 62, (cellW - 2 * driftX - 12) / 1.5, cellH - 2 * driftY - 10);
      const h = Math.max(44, maxH * [1,.86,.94,.8,.9][index % 5]), w = h * 1.5;
      const slackX = Math.max(0, cellW - w - 2 * driftX - 10);
      const slackY = Math.max(0, cellH - h - 2 * driftY - 10);
      const x = (column + .5) * cellW + (((index * 37) % 11) / 10 - .5) * slackX;
      const stagger = short ? 0 : [0,-.4,.37,-.22,.32,-.35][column] * cellH * Math.sin(Math.PI * (row + .5) / rows);
      const y = Math.max(h / 2 + driftY + 5, Math.min(height - h / 2 - driftY - 5,
        (row + .5) * cellH + stagger + (((index * 19) % 9) / 8 - .5) * slackY * .5));
      positions.push({ memory, column, x, y, w, h, driftX, driftY });
    });
    // Keep asymmetrical anchors, resolving only vertical drift-envelope collisions.
    for (let column = 0; column < columns; column++) {
      const lane = positions.filter(p => p.column === column).sort((a, b) => a.y - b.y);
      let edge = 5;
      for (const p of lane) {
        const radius = p.h / 2 + p.driftY;
        p.y = Math.max(p.y, edge + radius);
        edge = p.y + radius + 5;
      }
      edge = height - 5;
      for (const p of lane.reverse()) {
        const radius = p.h / 2 + p.driftY;
        p.y = Math.min(p.y, edge - radius);
        edge = p.y - radius - 5;
      }
    }
    for (const p of positions) {
      if (!p.memory?.frame) continue;
      for (const [key, value] of Object.entries({x:p.x, y:p.y, width:p.w, height:p.h, "drift-x":p.driftX, "drift-up":p.driftY, "drift-down":p.driftY})) {
        p.memory.frame.style.setProperty("--memory-" + key, value.toFixed(2) + "px");
      }
    }
  };
  const fieldResize = new ResizeObserver(layoutField);
  fieldResize.observe(viewport);

  const queue = [];
  let workers = 0;
  const pump = () => {
    while (canPrepare() && workers < 2 && queue.length) {
      // Initial photographs take priority; reduced motion still prepares static memories.
      let index = queue.findIndex(job => !job.motion);
      if (index < 0) index = active() ? 0 : -1;
      if (index < 0) break;
      const [job] = queue.splice(index, 1);
      workers++;
      Promise.resolve().then(() => current() ? job.run() : null).catch(() => null)
        .then(job.resolve).finally(() => { workers--; pump(); });
    }
  };
  const enqueue = (run, motion = true) => !current() ? Promise.resolve(null)
    : new Promise(resolve => { queue.push({ run, resolve, motion }); pump(); });
  const imageFor = (memory, src) => {
    if (!usable(src) || memory.failed.has(src)) return Promise.resolve(null);
    if (memory.images.has(src)) return Promise.resolve(memory.images.get(src));
    return enqueue(async () => {
      const image = await decode(src);
      if (image) {
        image.alt = memory.image.alt;
        image.draggable = false;
        memory.images.set(src, image);
      } else if (current()) memory.failed.add(src);
      return image;
    });
  };
  const stopFade = memory => {
    if (!memory.fade) return;
    memory.fade.onfinish = null;
    memory.fade.cancel();
    memory.incoming?.remove();
    memory.fade = null;
    memory.incoming = null;
  };
  const schedule = memory => {
    if (!active() || memory.timer || memory.busy || !memory.next) return;
    const wait = Math.max(memory.remaining ?? memory.interval, 0);
    memory.due = performance.now() + wait;
    memory.timer = setTimeout(() => {
      memory.timer = 0;
      if (!active()) return;
      // Keep the 700ms treatment: at most two mobile / three desktop fades overlap.
      const spacing = Math.max(limit === 30 ? 250 : 400, 4500 / Math.max(5, session.results.length));
      const separation = spacing - (performance.now() - (session.lastSwap ?? -Infinity));
      if (separation > 0) { memory.remaining = separation; schedule(memory); return; }
      const next = memory.next;
      memory.next = null;
      session.lastSwap = performance.now();
      memory.remaining = memory.interval - 700;
      memory.incoming = next.image;
      memory.frame.append(next.image);
      memory.fade = next.image.animate([{ opacity: 0 }, { opacity: .96 }], {
        duration: 700, easing: "ease-in-out", fill: "forwards"
      });
      memory.fade.onfinish = () => {
        if (!current() || !memory.fade) return;
        memory.image.remove();
        memory.image = next.image;
        memory.index = next.index;
        const fade = memory.fade;
        memory.fade = null;
        memory.incoming = null;
        fade.cancel();
        prepareNext(memory);
      };
    }, wait);
  };
  const prepareNext = async memory => {
    if (!active() || memory.busy || memory.next || memory.fade || memory.kind !== "photo") return;
    memory.busy = true;
    try {
      if (!memory.expanded) {
        // One extra page of at most three photos per selected show. No gallery traversal.
        memory.expanded = true;
        if (memory.page.hasMore && memory.page.nextStart > 1) {
          const page = await enqueue(() => requestMusicSmugmugAlbumPhotosPage(memory.albumId, 3, memory.page.nextStart));
          if (!current()) return;
          for (const photo of page?.photos || []) {
            const src = photoSrc(photo), key = photo.dedupeKey || src;
            if (usable(src) && !memory.keys.has(key) && !memory.sources.includes(src)) {
              memory.keys.add(key); memory.sources.push(src);
            }
          }
        }
      }
      for (let step = 1; step < memory.sources.length && current(); step++) {
        const index = (memory.index + step) % memory.sources.length;
        const image = await imageFor(memory, memory.sources[index]);
        if (!current()) return;
        if (image && image !== memory.image) {
          memory.next = { image, index };
          memory.frame.dataset.memoryLiving = "true";
          break;
        }
      }
    } finally {
      memory.busy = false;
      schedule(memory);
    }
  };
  // Local pause/resume is shared by visibility, reduced motion, and memory selection.
  // Hidden tabs freeze fades; reduced motion keeps the current valid photograph.
  session.sync = () => {
    const playing = active();
    stage.dataset.memoryMotion = playing ? "running" : "paused";
    for (const memory of session.results) {
      if (!memory.frame) continue;
      if (!playing) {
        if (memory.timer) {
          memory.remaining = Math.max(0, memory.due - performance.now());
          clearTimeout(memory.timer); memory.timer = 0;
        }
        if (reducedMotion.matches) stopFade(memory);
        else memory.fade?.pause();
      } else {
        memory.fade?.play();
        prepareNext(memory);
        schedule(memory);
      }
    }
    pump();
  };
  session.setPaused = paused => { session.paused = Boolean(paused); session.sync(); };
  session.dispose = () => {
    synchronicityArchiveDrawer?.releaseSelection?.(session);
    session.selection?.bill?.dispose();
    session.selection = null;
    document.removeEventListener("visibilitychange", session.sync);
    reducedMotion.removeEventListener("change", session.sync);
    fieldResize.disconnect();
    queue.splice(0).forEach(job => job.resolve(null));
    for (const memory of session.results) { clearTimeout(memory.timer); stopFade(memory); }
  };

  // Selection is local to this Shows scene; route restoration remains Shell-owned.
  session.clearSelection = () => {
    const selection = session.selection;
    if (!selection) return;
    session.selection = null;
    selection.bill?.dispose();
    selection.panel.remove();
    delete stage.dataset.memorySelected;
    for (const memory of session.results) if (memory.frame) memory.frame.inert = false;
    session.setPaused(false);
    viewport.scrollTop = selection.scrollTop;
  };
  const returnToEchoes = () => {
    const selection = session.selection;
    if (!current() || !selection) return;
    if (selection.fromTimeline && synchronicityArchiveDrawer?.returnToArchive?.(selection)) return;
    session.clearSelection();
    const returnTarget = selection.fromTimeline ? viewport.querySelector("[data-synchronicity-explore]") : selection.memory.frame;
    returnTarget?.focus({ preventScroll: true });
  };
  const selectMemory = (memory, fromTimeline = false) => {
    if (!current() || viewport.inert || (!fromTimeline && (session.selection || !session.results.includes(memory)))) return;
    const previous = session.selection;
    previous?.bill?.dispose();
    previous?.panel.remove();
    const selection = { id: memory.id, memory, fromTimeline, scrollTop: previous?.scrollTop ?? viewport.scrollTop };
    session.selection = selection;
    session.setPaused(true);
    stage.dataset.memorySelected = memory.id;
    for (const item of session.results) if (item.frame) item.frame.inert = true;

    const view = createSynchronicityShowPanel(memory.show, {
      isCurrent: () => current() && session.selection === selection,
      image: memory.image, kind: memory.kind, onReturn: returnToEchoes
    });
    const panel = view.element, title = view.title;
    selection.panel = panel; selection.bill = view.bill; selection.showImage = view.showImage;
    stage.append(panel); selection.bill.sync();
    if (fromTimeline) viewport.scrollTop = 0;
    else title.focus({ preventScroll: true });

    const poster = memory.show.capturedPoster;
    if ((!memory.image || memory.kind !== "poster") && usable(poster) && poster !== memory.image?.src) {
      // At most one poster lookup per memory, shared across repeated selections.
      memory.posterPreview ||= decode(poster);
      memory.posterPreview.then(image => selection.showImage(image, "poster"));
    }
    return selection;
  };

  // Timeline selections share the existing display and source records, without album requests.
  session.selectShow = show => {
    const id = getMusicShowIdValue(show);
    if (!current() || !id || !source.some(record => getMusicShowIdValue(record) === id)) return;
    const memory = session.results.find(item => item.id === id) || { id, show, image: null, kind: "poster" };
    return selectMemory(memory, true);
  };

  document.addEventListener("visibilitychange", session.sync);
  reducedMotion.addEventListener("change", session.sync);
  const seenShows = new Set();
  // No fallback/demo records and no date-derived route codes are used as identity.
  const candidates = getMusicShowsIndexRows().filter(show => {
    const id = getMusicShowIdValue(show);
    if (!id || seenShows.has(id)) return false;
    seenShows.add(id);
    return true;
  }).slice(0, limit * 2).map(show => ({ show, id: getMusicShowIdValue(show), album: getMusicShowSmugAlbums(show).find(album =>
    String(album.status || "").toLowerCase() === "resolved" &&
    String(album.album_id || album.gallery_id || "").trim() && getMusicShowAlbumPhotoCount(album) !== 0) }));
  const renderMemory = memory => {
    if (!current()) return;
    const index = session.results.indexOf(memory);
    const { show, id, image, kind } = memory;
    const frame = document.createElement("button");
    frame.type = "button";
    frame.className = "synchronicity-memory";
    frame.setAttribute("aria-label", show.capturedName ? "Show details for " + show.capturedName : "Show details for this performance");
    frame.id = "synchronicity-memory-" + encodeURIComponent(id);
    frame.disabled = !getMusicShowRouteUrl(show);
    frame.addEventListener("click", () => selectMusicShowDetailHook(show, memory.image, memory.kind));
    frame.inert = Boolean(session.selection);
    frame.dataset.memoryShowId = id;
    frame.dataset.memoryKind = kind;
    frame.style.animationDuration = (12 + (index * 3 % 5)) + "s";
    frame.style.animationDelay = (index % 7 * .23) + "s";
    frame.style.animationDirection = index % 2 ? "reverse" : "normal";
    image.alt = (kind === "photo" ? "Concert photograph from " : "Show poster for ") + getMusicShowTitle(show);
    image.draggable = false;
    Object.assign(memory, {
      frame, interval: 8200 + (index * 977 % 3800),
      remaining: 8200 + index * 263, index: 0,
      sources: [image.src], keys: new Set([memory.photoKey || image.src]),
      images: new Map([[image.src, image]]), failed: new Set()
    });
    frame.append(image);
    const memoryDate = getSynchronicityTimelineDate(show);
    if (memoryDate) {
      const label = document.createElement("time");
      label.className = "synchronicity-memory-date";
      label.dateTime = [memoryDate.getFullYear(), String(memoryDate.getMonth() + 1).padStart(2, "0"), String(memoryDate.getDate()).padStart(2, "0")].join("-");
      label.textContent = memoryDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      label.setAttribute("aria-hidden", "true");
      frame.setAttribute("aria-label", frame.getAttribute("aria-label") + ", " + getMusicShowDateLabel(show));
      frame.classList.add("synchronicity-memory--dated");
      frame.style.setProperty("--memory-date-delay", (.6 + index * 27 / limit).toFixed(2) + "s");
      frame.append(label);
    }
    stage.insertBefore(frame, session.selection?.panel || null);
    stage.dataset.memoryCount = String(session.results.length);
    layoutField();
    if (session.selection?.id === id && !session.selection.panel.querySelector(".synchronicity-show-artwork img")) {
      session.selection.showImage(image, kind);
    }
    session.sync();
  };
  const retain = result => {
    if (!result || !current() || session.results.length >= limit || session.seenImages.has(result.image.src)) return;
    session.seenImages.add(result.image.src);
    session.results.push(result);
    renderMemory(result);
  };
  (async () => {
    // Bounded one-photo previews with a small failed-gallery allowance. Initial
    // previews and rotation share the same two-worker queue.
    const albums = candidates.filter(candidate => candidate.album).slice(0, limit + 6);
    for (let start = 0; start < albums.length && current() && session.results.length < limit;) {
      const batch = albums.slice(start, start + Math.min(2, limit - session.results.length));
      start += batch.length;
      const results = await Promise.all(batch.map(async candidate => {
        try {
          const albumId = String(candidate.album.album_id || candidate.album.gallery_id).trim();
          const page = await enqueue(() => requestMusicSmugmugAlbumPhotosPage(albumId, 1, 1), false);
          if (!current() || !page) return null;
          const image = await enqueue(() => decode(photoSrc(page.photos[0])), false);
          return image ? { ...candidate, albumId, page, photoKey: page.photos[0]?.dedupeKey, image, kind: "photo" } : null;
        } catch { return null; }
      }));
      results.forEach(retain);
    }
    // Only real, explicit show posters fill vacancies; never repeat a show.
    for (const candidate of candidates) {
      if (!current() || session.results.length >= limit) break;
      if (session.results.some(result => result.id === candidate.id)) continue;
      const image = await enqueue(() => decode(candidate.show.capturedPoster), false);
      if (image) retain({ ...candidate, image, kind: "poster" });
    }
  })().catch(() => {}).finally(() => {
    if (current()) {
      stage.dataset.memoryCount = String(session.results.length);
      stage.setAttribute("aria-busy", "false");
    }
  });
}

function initSynchronicityMemories() {
  const viewport = document.querySelector("[data-synchronicity-viewport]");
  if (!viewport || synchronicityMemoriesWide) return;
  initSynchronicityArchiveDrawer(viewport);
  synchronicityMemoriesWide = window.matchMedia("(min-width: 1000px)");
  synchronicityMemoriesWide.addEventListener("change", prepareSynchronicityMemories);
  new MutationObserver(() => {
    synchronicityArchiveDrawer?.syncRoute();
    if (viewport.hidden) clearSynchronicityMemories();
    else { prepareSynchronicityMemories(); synchronicityMemoriesSession?.sync?.(); }
  }).observe(viewport, { attributes: true, attributeFilter: ["hidden", "inert"] });
  window.addEventListener("pagehide", clearSynchronicityMemories);
  window.addEventListener("pageshow", prepareSynchronicityMemories);
}

// S8: local accordion state survives drawer toggles; filtering reveals all matching years.
const synchronicityTimeline = { expanded: null, filterKey: "", filterSource: null, filteredExpanded: new Set() };

function getSynchronicityTimelineDate(show) {
  const raw = String(show.rawDate || show.date || "").trim();
  if (!raw || /^\d{4}(?:-\d{1,2})?$/.test(raw)) return null;
  const date = parseMusicShowDate(raw);
  if (!date) return null;
  // Do not assign a fabricated day when the shared parser accepts JS date rollover.
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  const short = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  const parts = iso ? [+iso[1], +iso[2], +iso[3]] : short
    ? [+short[3] + (short[3].length === 2 ? 2000 : 0), +short[1], +short[2]] : null;
  if (parts && (date.getFullYear() !== parts[0] || date.getMonth() + 1 !== parts[1] || date.getDate() !== parts[2])) return null;
  return date;
}

function createSynchronicityTimeline(rows, allRows) {
  const fragment = document.createDocumentFragment();
  const ordered = rows.map(show => ({ show, date: getSynchronicityTimelineDate(show) }))
    .sort((a, b) => (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity) ||
      getMusicShowTitle(a.show).localeCompare(getMusicShowTitle(b.show)));
  const years = new Map();
  for (const item of ordered) {
    const year = item.date ? String(item.date.getFullYear()) : "unknown";
    const month = item.date ? item.date.toLocaleString("en-US", { month: "long" }) : "Date unavailable";
    if (!years.has(year)) years.set(year, new Map());
    if (!years.get(year).has(month)) years.get(year).set(month, []);
    years.get(year).get(month).push(item);
  }
  if (!synchronicityTimeline.expanded && allRows.length && musicShowsSetsDataState === "live") {
    const latest = allRows.map(getSynchronicityTimelineDate).filter(Boolean).sort((a, b) => b - a)[0];
    synchronicityTimeline.expanded = new Set([latest ? String(latest.getFullYear()) : "unknown"]);
  }
  const filtered = Boolean(activeMusicShowsSearch.trim() || activeMusicShowsYearFilter || activeMusicShowsStateFilter || activeMusicShowsVenueFilter);
  const filterKey = JSON.stringify([activeMusicShowsSearch, activeMusicShowsYearFilter, activeMusicShowsStateFilter, activeMusicShowsVenueFilter]);
  if (synchronicityTimeline.filterKey !== filterKey || synchronicityTimeline.filterSource !== musicShowsSetsCollection) {
    synchronicityTimeline.filterKey = filterKey;
    synchronicityTimeline.filterSource = musicShowsSetsCollection;
    synchronicityTimeline.filteredExpanded = new Set(years.keys());
  }
  const expanded = filtered ? synchronicityTimeline.filteredExpanded : (synchronicityTimeline.expanded || new Set());
  for (const [year, months] of years) {
    const group = document.createElement("li");
    group.className = "synchronicity-timeline-year";
    group.dataset.timelineYear = year;
    const heading = document.createElement("h3");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "synchronicity-timeline-toggle";
    const label = document.createElement("span");
    label.textContent = year === "unknown" ? "Undated shows" : year;
    const count = [...months.values()].reduce((sum, items) => sum + items.length, 0);
    const total = document.createElement("span");
    total.className = "synchronicity-timeline-count";
    total.textContent = count + (count === 1 ? " show" : " shows");
    const chevron = document.createElement("span");
    chevron.className = "synchronicity-timeline-chevron";
    chevron.setAttribute("aria-hidden", "true");
    toggle.append(label, total, chevron);
    heading.append(toggle);
    const body = document.createElement("div");
    body.id = "synchronicity-year-" + year;
    body.className = "synchronicity-timeline-months";
    toggle.setAttribute("aria-controls", body.id);
    const update = () => {
      const open = expanded.has(year);
      toggle.setAttribute("aria-expanded", String(open));
      body.hidden = !open;
    };
    update();
    toggle.addEventListener("click", () => {
      expanded.has(year) ? expanded.delete(year) : expanded.add(year);
      update(); // Toggle existing nodes only; retain images, focus, and scroll ownership.
    });
    for (const [month, items] of months) {
      const monthHeading = document.createElement("h4");
      monthHeading.textContent = month;
      const list = document.createElement("ul");
      list.className = "synchronicity-timeline-entries";
      for (const { show, date } of items) {
        const row = document.createElement("li");
        const entry = document.createElement("button");
        entry.type = "button";
        entry.className = "synchronicity-timeline-entry";
        const id = getMusicShowIdValue(show);
        entry.dataset.timelineShowId = id;
        entry.id = "synchronicity-timeline-" + encodeURIComponent(id);
        entry.disabled = !id || musicShowsSetsDataState !== "live" || !getMusicShowRouteUrl(show);
        const thumb = document.createElement("span");
        thumb.className = "synchronicity-timeline-thumb";
        thumb.setAttribute("aria-hidden", "true");
        const fallback = document.createElement("span");
        fallback.textContent = "Image unavailable";
        thumb.append(fallback);
        // Explicit posters only; no per-entry gallery lookups or generic photographic aliases.
        const poster = show.capturedPoster;
        if (poster && isMusicShowPosterImageSrc(poster) && poster !== SET_GALLERY_NO_POSTER_IMAGE_SRC) {
          const image = document.createElement("img");
          image.alt = "";
          image.loading = "lazy";
          image.decoding = "async";
          image.width = 56;
          image.height = 72;
          image.addEventListener("load", () => { fallback.hidden = true; image.dataset.loaded = ""; }, { once: true });
          image.addEventListener("error", () => image.remove(), { once: true });
          image.src = poster;
          thumb.append(image);
        }
        const detail = document.createElement("span");
        detail.className = "synchronicity-timeline-detail";
        const name = document.createElement("strong");
        name.textContent = show.capturedName || "Show name unavailable";
        const when = document.createElement("span");
        when.textContent = date ? getMusicShowDateLabel(show) : "Date unavailable";
        const venue = document.createElement("span");
        const venueName = getMusicShowVenueName(show) || "Venue unavailable";
        const location = getMusicShowDetailLocation(show);
        venue.textContent = venueName + (location && location !== "Location Pending" ? " * " + location : "");
        detail.append(name);
        if (id) {
          const number = document.createElement("span");
          number.className = "synchronicity-timeline-number";
          number.textContent = "SHOW #" + id;
          detail.classList.add("synchronicity-timeline-detail--numbered");
          detail.append(number);
        }
        detail.append(when, venue);
        if (!id) {
          const unavailable = document.createElement("span");
          unavailable.textContent = "Show identity unavailable";
          detail.append(unavailable);
        }
        entry.append(thumb, detail);
        entry.addEventListener("click", event => synchronicityArchiveDrawer?.selectShow(show, event.currentTarget));
        row.append(entry);
        list.append(row);
      }
      body.append(monthHeading, list);
    }
    group.append(heading, body);
    fragment.append(group);
  }
  return fragment;
}

function renderMusicShowsArchive(options = {}) {
  if (!musicActivityPanel || !musicActivityList) {
    return;
  }

  const focusMeta = getMusicShowsFilterFocusMeta();
  const title = musicActivityPanel.querySelector(".music-nexus-section-title");
  if (title) {
    title.textContent = "";
    title.classList.add("sr-only");
  }

  musicActivityPanel.classList.add("music-shows-archive");
  musicActivityList.className = "music-shows-grid synchronicity-timeline";
  musicActivityList.setAttribute("aria-label", "Chronological Shows timeline");
  musicActivityList.replaceChildren();

  const existingYearBar = musicActivityPanel.querySelector("[data-music-shows-years]");
  if (existingYearBar) {
    existingYearBar.remove();
  }
  const existingFilters = musicActivityPanel.querySelector("[data-music-shows-filters]");
  if (existingFilters) {
    existingFilters.remove();
  }
  const allRows = getMusicShowsIndexRows();
  if (musicShowsSetsLoaded) normalizeActiveMusicShowsFilters(allRows);
  musicActivityPanel.insertBefore(createMusicShowsFilters(allRows), musicActivityList);

  const existingTemplates = musicActivityPanel.querySelector("[data-music-shows-state-templates]");
  if (existingTemplates) {
    existingTemplates.remove();
  }

  const forcedState = getForcedMockState("musicShows");
  const filteredRows = getFilteredMusicShows();
  const shouldShowLoadingState = !forcedState
    && !musicShowsSetsLoaded
    && musicShowsSetsDataState !== "error"
    && typeof fetch === "function";
  const shouldShowErrorState = !forcedState
    && musicShowsSetsDataState === "error"
    && !musicShowsSetsLoaded;
  const fragment = document.createDocumentFragment();
  if (forcedState && forcedState !== "partial") {
    fragment.append(createMusicV3StateItem(forcedState, "musicShows", { itemClass: "music-shows-empty" }));
  } else if (shouldShowLoadingState) {
    fragment.append(createMusicV3StateItem("loading", "musicShows", { itemClass: "music-shows-empty" }));
  } else if (shouldShowErrorState) {
    fragment.append(createMusicV3StateItem("error", "musicShows", {
      itemClass: "music-shows-empty",
      retry: true,
    }));
  } else {
    fragment.append(createSynchronicityTimeline(filteredRows, allRows));
    if (forcedState === "partial") {
      renderMockState(fragment, "partial", "musicShows", { itemTag: "li", itemClass: "music-shows-empty" });
    }
  }
  if (!forcedState && !shouldShowLoadingState && !shouldShowErrorState && filteredRows.length === 0) {
    const empty = document.createElement("li");
    empty.className = "music-shows-empty";
    empty.append(createMusicShowsState("empty"));
    fragment.append(empty);
  }

  musicActivityList.append(fragment);
  musicActivityPanel.append(createMusicShowsStateTemplates());
  prepareSynchronicityMemories();
  if (getRouteFromUrl().name === "music-shows") notifyV3ResumeReady();
  restoreMusicShowsFilterFocus(focusMeta);
  if (!options.skipDataRequest) {
    requestMusicShowsIndexData();
  }
}

function renderMusicActivityRows(sectionName, rows) {
  if (!musicActivityPanel || !musicActivityList) {
    return;
  }

  const title = musicActivityPanel.querySelector(".music-nexus-section-title");
  if (title) {
    title.textContent = "Recent Music Activity";
    title.classList.remove("sr-only");
  }

  musicActivityPanel.classList.remove("music-shows-archive");
  const existingYearBar = musicActivityPanel.querySelector("[data-music-shows-years]");
  if (existingYearBar) {
    existingYearBar.remove();
  }
  const existingFilters = musicActivityPanel.querySelector("[data-music-shows-filters]");
  if (existingFilters) {
    existingFilters.remove();
  }
  const existingTemplates = musicActivityPanel.querySelector("[data-music-shows-state-templates]");
  if (existingTemplates) {
    existingTemplates.remove();
  }
  delete musicActivityPanel.dataset.selectedShowRoute;
  musicActivityList.className = "music-activity-list";
  musicActivityList.setAttribute("aria-label", `${sectionName} music activity placeholder rows`);
  musicActivityList.replaceChildren();

  rows.forEach((rowText) => {
    const row = document.createElement("li");
    row.className = "v3-card v3-card--activity music-activity-row";
    row.textContent = rowText;
    musicActivityList.append(row);
  });
}

function returnToMusicShowsArchive() {
  performShellBack();
}

function createShowDetailStat(label, value) {
  const stat = document.createElement("div");
  stat.className = "show-detail-stat";

  const statValue = document.createElement("span");
  statValue.className = "show-detail-stat-value";
  statValue.textContent = value;

  const statLabel = document.createElement("span");
  statLabel.className = "show-detail-stat-label";
  statLabel.textContent = label;

  stat.append(statValue, statLabel);
  return stat;
}

function getMusicShowBillBands(show) {
  const sourceBands = Array.isArray(show?.bands) ? show.bands : [];
  return sourceBands
    .map((band, index) => {
      if (band && typeof band === "object") {
        const name = String(band.band || band.name || band.band_name || band.bandName || "").trim();
        const slot = String(band.slot || band.bandSlot || band.band_slot || band.position || index + 1).trim();
        return name ? { name, slot, slug: createBandSlug(name) } : null;
      }

      const name = String(band || "").trim();
      return name ? { name, slot: String(index + 1), slug: createBandSlug(name) } : null;
    })
    .filter(Boolean);
}

function getShowBillBandSetRoute(show, band) {
  if (band?.isEmpty) {
    return "";
  }

  const bandSlug = createBandSlug(band?.slug || band?.name);
  const setCode = normalizeSetCode(getSetCodeFromDateValue(show?.date) || getMusicShowRouteCode(show));
  if (!bandSlug || !setCode) {
    return "";
  }

  return getSetRouteUrl(bandSlug, setCode);
}

function navigateToShowBillBandSet(show, band) {
  const targetUrl = getShowBillBandSetRoute(show, band);
  if (!targetUrl) {
    return;
  }

  navigateToRoute(targetUrl, {
    historyState: {
      fromShowDetail: true,
      showDetailUrl: getMusicShowRouteUrl(show),
    },
  });
}

function getMusicShowAlbumBandName(album) {
  return String(album?.band || album?.name || album?.band_name || album?.bandName || "").trim();
}

function getMusicShowAlbumBandId(album) {
  return String(album?.band_id || album?.bandId || album?.slug || "").trim() || createBandSlug(getMusicShowAlbumBandName(album));
}

function getMusicShowAlbumDateFolder(show, album) {
  return normalizeSetCode(
    album?.date_folder ||
    album?.dateFolder ||
    show?.date_folder ||
    show?.dateFolder ||
    getMusicShowRouteCode(show)
  );
}

function getMusicShowAlbumSetRoute(show, album) {
  const bandId = getMusicShowAlbumBandId(album);
  const dateFolder = getMusicShowAlbumDateFolder(show, album);
  if (!bandId || !dateFolder) {
    return "";
  }

  return getSetRouteUrl(bandId, dateFolder);
}

function getMusicShowAlbumPhotoLabel(album) {
  const photoCount = getMusicShowDetailCountCandidate(
    album?.photo_count,
    album?.photoCount,
    album?.photos,
    album?.image_count,
    album?.imageCount
  );
  return photoCount && photoCount > 0
    ? `${photoCount.toLocaleString()} Photos`
    : "Pending Photos";
}

function getMusicShowResolvedAlbums(show) {
  const albums = getMusicShowSmugAlbums(show);
  const albumsWithStatus = albums.filter((album) => String(album?.status || "").trim());
  if (albumsWithStatus.length === 0) {
    return albums;
  }

  return albums.filter((album) => String(album?.status || "").trim().toLowerCase() === "resolved");
}

function getMusicShowAlbumSlotLabel(album, index) {
  const slot = String(album?.slot || album?.lineupSlot || album?.lineup_slot || album?.position ||
    (index === undefined ? "" : index + 1)).trim();
  if (!slot) {
    return "";
  }

  return /^slot\b/i.test(slot) ? slot : `Slot ${slot}`;
}

function getMusicShowAlbumStatusLabel(album) {
  const status = String(album?.status || "").trim();
  if (!status) {
    return "Archive Pending";
  }

  return status.toLowerCase() === "resolved"
    ? "Archive Synced"
    : formatMusicShowArchiveStatusValue(status);
}

function getMusicShowAlbumViewCountLabel(album) {
  const viewCount = getMusicShowDetailCountCandidate(album?.bandViewCount, album?.band_view_count);
  return viewCount && viewCount > 0
    ? `View ${viewCount.toLocaleString()}`
    : "";
}

const showSetPreviewCards = new Set();
let showSetPreviewVisibilityListenerAttached = false;
const SHOW_SET_CARD_PREVIEW_IMAGE_LIMIT = 6;
const SHOW_SET_CARD_PREVIEW_INTERVAL_MIN_MS = 2000;
const SHOW_SET_CARD_PREVIEW_INTERVAL_JITTER_MS = 500;

function isShowSetPreviewReducedMotion() {
  return Boolean(reducedMotion?.matches);
}

function getMusicShowImageUrlValue(source, options = {}) {
  if (!source || typeof source !== "object") {
    return String(source || "").trim();
  }

  const keys = [
    "thumbnail_url",
    "thumbnailUrl",
    "thumb_url",
    "thumbUrl",
    "thumbnailSrc",
    "small_url",
    "smallUrl",
    "smallSrc",
    "medium_url",
    "mediumUrl",
    "mediumSrc",
    "imageSrc",
    "large_url",
    "largeUrl",
    "lightboxSrc",
    "x2_url",
    "x2Url",
    "cover_image_url",
    "coverImageUrl",
    "cover_image",
    "coverImage",
    "image_url",
    "imageUrl",
    "photo_url",
    "photoUrl",
    "image",
    "small",
    "medium",
    "large",
    "xlarge",
    "x2",
    "display_url",
    "displayUrl",
    "secure_url",
    "secureUrl",
    "original_url",
    "originalUrl",
    ...(options.includeGenericUrl ? ["url", "src"] : []),
  ];

  for (const key of keys) {
    const imageUrl = String(source[key] || "").trim();
    if (imageUrl && isMusicShowPosterImageSrc(imageUrl)) {
      return imageUrl;
    }
  }

  return "";
}

function addMusicShowImageUrl(urls, value) {
  const imageUrl = String(value || "").trim();
  if (imageUrl && isMusicShowPosterImageSrc(imageUrl)) {
    urls.push(imageUrl);
  }
}

function addMusicShowImageUrlsFromObject(urls, source, options = {}) {
  addMusicShowImageUrl(urls, getMusicShowImageUrlValue(source, options));
}

function addMusicShowImageUrlsFromCollection(urls, collection) {
  if (typeof collection === "string" && collection.trim().startsWith("[")) {
    try {
      addMusicShowImageUrlsFromCollection(urls, JSON.parse(collection));
    } catch (error) {
      return;
    }
    return;
  }

  if (!Array.isArray(collection)) {
    return;
  }

  collection.forEach((item) => {
    addMusicShowImageUrlsFromObject(urls, item, { includeGenericUrl: true });
  });
}

function getMusicShowPhotoCaption(source) {
  if (!source || typeof source !== "object") {
    return "";
  }

  return String(source.caption || source.Caption || "").trim();
}

function getMusicShowPhotoDedupeKey(source, imageUrl) {
  if (!source || typeof source !== "object") {
    return imageUrl;
  }

  return String(
    source.dedupeKey ||
    source.image_key ||
    source.imageKey ||
    source.key ||
    source.Key ||
    source.id ||
    source.Id ||
    source.imageSrc ||
    imageUrl ||
    ""
  ).trim();
}

function addMusicShowAlbumPhotoCandidate(candidates, source, options = {}) {
  const imageUrl = getMusicShowImageUrlValue(source, options);
  if (!imageUrl || !isMusicShowPosterImageSrc(imageUrl)) {
    return;
  }

  candidates.push({
    url: imageUrl,
    caption: getMusicShowPhotoCaption(source),
    dedupeKey: getMusicShowPhotoDedupeKey(source, imageUrl),
  });
}

function addMusicShowAlbumPhotoCandidatesFromCollection(candidates, collection) {
  if (typeof collection === "string" && collection.trim().startsWith("[")) {
    try {
      addMusicShowAlbumPhotoCandidatesFromCollection(candidates, JSON.parse(collection));
    } catch (error) {
      return;
    }
    return;
  }

  if (!Array.isArray(collection)) {
    return;
  }

  collection.forEach((item) => addMusicShowAlbumPhotoCandidate(candidates, item, { includeGenericUrl: true }));
}

function getMusicShowAlbumPhotoCandidates(show, album, photos = null) {
  const candidates = [];
  const photoSource = Array.isArray(photos) && photos.length > 0 ? photos : [
    album?.preview_images,
    album?.previewImages,
    album?.album_images,
    album?.albumImages,
    album?.smug_images,
    album?.smugImages,
    album?.gallery_images,
    album?.galleryImages,
    album?.album_photos,
    album?.albumPhotos,
    album?.preview_urls,
    album?.previewUrls,
    album?.image_urls,
    album?.imageUrls,
    album?.photo_urls,
    album?.photoUrls,
    album?.photo_previews,
    album?.photoPreviews,
    album?.images,
    Array.isArray(album?.photos) ? album.photos : null,
    album?.thumbnails,
    album?.media,
    album?.items,
    album?.results,
  ];

  if (Array.isArray(photos) && photos.length > 0) {
    photos.forEach((photo) => addMusicShowAlbumPhotoCandidate(candidates, photo, { includeGenericUrl: true }));
  } else {
    photoSource.forEach((collection) => addMusicShowAlbumPhotoCandidatesFromCollection(candidates, collection));
  }

  if (candidates.length === 0) {
    addMusicShowAlbumPhotoCandidate(candidates, album, { includeGenericUrl: true });
    [
      show?.cover_image_url,
      show?.coverImageUrl,
      show?.poster,
    ].forEach((value) => addMusicShowAlbumPhotoCandidate(candidates, value, { includeGenericUrl: true }));
  }

  const seen = new Set();
  return candidates.filter((candidate) => {
    const key = candidate.dedupeKey || candidate.url;
    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function getMusicShowAlbumImageCandidates(show, album) {
  return getMusicShowAlbumPhotoCandidates(show, album).map((candidate) => candidate.url);
}

function shuffleMusicShowPreviewItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const nextIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[nextIndex]] = [shuffled[nextIndex], shuffled[index]];
  }

  return shuffled;
}

function normalizeMusicShowCaptionSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getMusicShowAlbumMemberNames(album) {
  const bandId = getMusicShowAlbumBandId(album);
  const bandRecord = findBandById(bandId) || findMusicBandByName(getMusicShowAlbumBandName(album));
  const personnel = getBandDetailPersonnel(bandRecord);
  const sources = [
    album?.members,
    album?.core_members,
    album?.coreMembers,
    album?.band_members,
    album?.bandMembers,
    album?.personnel?.members,
    album?.personnel?.core_members,
    personnel.members,
  ];
  const names = [];

  sources.forEach((source) => {
    if (Array.isArray(source)) {
      source.forEach((member) => {
        const name = getBandDetailMemberName(member);
        if (name) names.push(name);
      });
      return;
    }

    String(source || "")
      .split(/[;,|]/)
      .map((name) => name.trim())
      .filter(Boolean)
      .forEach((name) => names.push(name));
  });

  return Array.from(new Set(names));
}

function doesMusicShowCaptionMatchMember(caption, memberName) {
  const captionText = normalizeMusicShowCaptionSearchText(caption);
  const memberText = normalizeMusicShowCaptionSearchText(memberName);
  if (!captionText || !memberText) {
    return false;
  }

  if (captionText.includes(memberText)) {
    return true;
  }

  const memberTerms = memberText.split(" ").filter((term) => term.length > 2);
  if (memberTerms.length <= 1) {
    return memberTerms.length === 1 && captionText.split(" ").includes(memberTerms[0]);
  }

  const captionTerms = new Set(captionText.split(" "));
  return memberTerms.every((term) => captionTerms.has(term));
}

function getMusicShowCaptionMatchedPreviewCandidates(candidates, album) {
  const memberNames = getMusicShowAlbumMemberNames(album);
  if (memberNames.length === 0) {
    return [];
  }

  const selected = [];
  const selectedKeys = new Set();
  memberNames.forEach((memberName) => {
    const matches = candidates.filter((candidate) => {
      const key = candidate.dedupeKey || candidate.url;
      return key &&
        !selectedKeys.has(key) &&
        doesMusicShowCaptionMatchMember(candidate.caption, memberName);
    });
    const match = shuffleMusicShowPreviewItems(matches)[0];
    if (!match) {
      return;
    }

    selected.push(match);
    selectedKeys.add(match.dedupeKey || match.url);
  });

  return selected;
}

function selectMusicShowAlbumPreviewImages(show, album, photos = null) {
  const candidates = getMusicShowAlbumPhotoCandidates(show, album, photos);
  if (candidates.length <= 1) {
    return candidates.length === 1 ? [candidates[0].url] : [SET_GALLERY_NO_POSTER_IMAGE_SRC];
  }

  const captionMatches = getMusicShowCaptionMatchedPreviewCandidates(candidates, album);
  const selected = captionMatches.slice(0, SHOW_SET_CARD_PREVIEW_IMAGE_LIMIT);
  const selectedKeys = new Set(selected.map((candidate) => candidate.dedupeKey || candidate.url));
  const remaining = candidates.filter((candidate) => !selectedKeys.has(candidate.dedupeKey || candidate.url));

  selected.push(...shuffleMusicShowPreviewItems(remaining).slice(0, SHOW_SET_CARD_PREVIEW_IMAGE_LIMIT - selected.length));
  if (selected.length === 0) {
    selected.push(...shuffleMusicShowPreviewItems(candidates).slice(0, SHOW_SET_CARD_PREVIEW_IMAGE_LIMIT));
  }

  return selected.map((candidate) => candidate.url);
}

function getRandomizedMusicShowAlbumPreviewImages(show, album) {
  return selectMusicShowAlbumPreviewImages(show, album);
}

function getMusicShowAlbumCoverSrc(show, album) {
  const coverSrc = getMusicShowAlbumImageCandidates(show, album)[0] || "";
  return isMusicShowPosterImageSrc(coverSrc) ? coverSrc : SET_GALLERY_NO_POSTER_IMAGE_SRC;
}

function createShowSetCardPreviewImage(src, isActive = false) {
  const image = document.createElement("img");
  image.className = `show-set-card-image show-set-card-preview-image${isActive ? " is-active" : ""}`;
  image.alt = "";
  applyMusicGalleryImageLoading(image);
  image.dataset.previewSrc = src || SET_GALLERY_NO_POSTER_IMAGE_SRC;
  image.onerror = () => {
    image.onerror = null;
    image.src = SET_GALLERY_NO_POSTER_IMAGE_SRC;
  };
  return image;
}

function getMusicShowAlbumPreviewAlbumId(album) {
  return String(album?.album_id || album?.albumId || album?.gallery_id || album?.galleryId || "").trim();
}

function getUniqueShowSetPreviewUrls(urls) {
  return Array.from(new Set((Array.isArray(urls) ? urls : [])
    .map((url) => String(url || "").trim())
    .filter((url) => url && isMusicShowPosterImageSrc(url))));
}

function setShowSetCardPreviewUrls(card, urls) {
  const preview = card?.__showSetPreview;
  if (!preview) {
    return;
  }

  const uniqueUrls = getUniqueShowSetPreviewUrls(urls);
  if (uniqueUrls.length === 0) {
    return;
  }

  stopShowSetCardPreview(card);
  preview.urls = uniqueUrls;
  preview.currentIndex = 0;
  preview.activeSlot = 0;
  preview.images.forEach((image, index) => {
    image.classList.toggle("is-active", index === 0);
    image.dataset.previewSrc = uniqueUrls[index] || uniqueUrls[0] || SET_GALLERY_NO_POSTER_IMAGE_SRC;
    image.removeAttribute("src");
  });
  card.dataset.previewImageCount = String(uniqueUrls.length);
  primeShowSetCardPreviewImage(card);
  updateShowSetCardPreviewPlayback(card);
}

function loadShowSetCardPreviewImage(image, src) {
  const imageSrc = src || SET_GALLERY_NO_POSTER_IMAGE_SRC;
  if (!image) {
    return Promise.resolve(false);
  }

  image.dataset.previewSrc = imageSrc;

  if (image.getAttribute("src") === imageSrc && image.complete && image.naturalWidth > 0) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    image.onload = () => resolve(true);
    image.onerror = () => {
      image.onerror = null;
      image.src = SET_GALLERY_NO_POSTER_IMAGE_SRC;
      resolve(false);
    };
    image.src = imageSrc;
    if (image.complete) {
      resolve(image.naturalWidth > 0);
    }
  });
}

function isShowSetCardPreviewCurrent(card) {
  const preview = card?.__showSetPreview;
  if (!preview || !card?.isConnected) {
    return false;
  }
  if (preview.isCurrent) return preview.isCurrent();
  const route = typeof getRouteFromUrl === "function" ? getRouteFromUrl() : null;
  return route?.name === "show-detail" &&
    getMusicShowRouteCode(preview.show) === String(route.showId || "").trim();
}

function primeShowSetCardPreviewImage(card) {
  const preview = card?.__showSetPreview;
  const isActiveSlide = Boolean(card?.closest?.(".show-set-carousel-slide")?.classList.contains("is-active"));
  if (!preview || !card.isConnected || !preview.isCarouselActive || (!preview.isVisible && !isActiveSlide)) {
    return Promise.resolve(false);
  }
  if (isActiveSlide) {
    preview.isVisible = true;
  }
  const activeImage = preview.images[preview.activeSlot] || preview.images[0];
  const activeUrl = preview.urls[preview.currentIndex] ||
    activeImage?.dataset?.previewSrc ||
    preview.urls[0] ||
    SET_GALLERY_NO_POSTER_IMAGE_SRC;
  const loading = loadShowSetCardPreviewImage(activeImage, activeUrl);
  if (preview.onImageFailure) loading.then(loaded => {
    if (!loaded && isShowSetCardPreviewCurrent(card)) preview.onImageFailure(activeUrl);
  });
  return loading;
}

function getMusicShowAlbumPreviewCacheKey(albumId) {
  return String(albumId || "").trim();
}

function requestMusicShowAlbumPreviewUrls(preview) {
  const albumId = getMusicShowAlbumPreviewCacheKey(preview?.albumId);
  const cacheKey = preview?.isCurrent ? albumId + ":nexus" : albumId;
  if (!albumId) {
    return Promise.resolve([]);
  }
  if (musicShowAlbumPreviewUrlsCache.has(cacheKey)) {
    return Promise.resolve(musicShowAlbumPreviewUrlsCache.get(cacheKey));
  }
  if (musicShowAlbumPreviewRequests.has(cacheKey)) {
    return musicShowAlbumPreviewRequests.get(cacheKey);
  }

  const request = requestMusicSmugmugAlbumPhotos(albumId, { mode: "preview" })
    .then((result) => {
      const photos = Array.isArray(result?.photos) ? result.photos : [];
      if (photos.length === 0) {
        musicShowAlbumPreviewUrlsCache.set(cacheKey, []);
        return [];
      }
      // The Nexus uses the existing medium-image helper for its larger photographic surface.
      // Keep the legacy thumbnail selection and its cache untouched.
      const sources = preview.isCurrent ? photos.map(photo => ({ ...photo, thumbnail_url: getMusicAlbumPhotoImageSrc(photo) })) : photos;
      const urls = selectMusicShowAlbumPreviewImages(preview.show, preview.album, sources);
      const uniqueUrls = getUniqueShowSetPreviewUrls(urls);
      musicShowAlbumPreviewUrlsCache.set(cacheKey, uniqueUrls);
      return uniqueUrls;
    })
    .finally(() => {
      musicShowAlbumPreviewRequests.delete(cacheKey);
    });

  musicShowAlbumPreviewRequests.set(cacheKey, request);
  return request;
}

function ensureShowSetCardPreviewAlbumPhotos(card) {
  const preview = card?.__showSetPreview;
  if (
    !preview ||
    preview.albumPhotosLoaded ||
    preview.albumPhotosLoading ||
    !preview.albumId ||
    (isShowSetPreviewReducedMotion() && !preview.isCurrent)
  ) {
    return;
  }

  preview.albumPhotosLoading = true;
  requestMusicShowAlbumPreviewUrls(preview)
    .then((urls) => {
      preview.albumPhotosLoaded = true;
      if (!isShowSetCardPreviewCurrent(card)) {
        return;
      }
      if (Array.isArray(urls) && urls.length > 0) {
        setShowSetCardPreviewUrls(card, urls);
      } else {
        preview.onPhotosUnavailable?.();
      }
    })
    .catch(() => {
      preview.albumPhotosLoaded = true;
      if (isShowSetCardPreviewCurrent(card)) preview.onPhotosUnavailable?.();
    })
    .finally(() => {
      preview.albumPhotosLoading = false;
    });
}

function stopShowSetCardPreview(card) {
  const preview = card?.__showSetPreview;
  if (!preview?.timerId) {
    return;
  }

  window.clearInterval(preview.timerId);
  preview.timerId = 0;
}

function advanceShowSetCardPreview(card) {
  const preview = card?.__showSetPreview;
  if (!preview || !card.isConnected) {
    stopShowSetCardPreview(card);
    return;
  }
  if (preview.urls.length <= 1 || preview.isAdvancing || document.hidden || isShowSetPreviewReducedMotion()) {
    return;
  }

  const nextIndex = (preview.currentIndex + 1) % preview.urls.length;
  const nextSlot = preview.activeSlot === 0 ? 1 : 0;
  const nextImage = preview.images[nextSlot];
  const activeImage = preview.images[preview.activeSlot];
  preview.isAdvancing = true;
  const nextUrl = preview.urls[nextIndex];
  loadShowSetCardPreviewImage(nextImage, nextUrl).then((loaded) => {
    if (preview.isCurrent && !loaded) {
      if (preview.onImageFailure) { preview.onImageFailure(nextUrl); return; }
      const currentUrl = preview.urls[preview.currentIndex];
      preview.urls = preview.urls.filter(url => url !== nextUrl);
      preview.currentIndex = Math.max(0, preview.urls.indexOf(currentUrl));
      card.dataset.previewImageCount = String(preview.urls.length);
      if (preview.urls.length <= 1) stopShowSetCardPreview(card);
      return;
    }
    if (preview.isCurrent && (!isShowSetCardPreviewCurrent(card) || !preview.isCarouselActive)) return;
    if (!preview || !card.isConnected || document.hidden || isShowSetPreviewReducedMotion()) {
      return;
    }

    preview.currentIndex = nextIndex;
    nextImage.classList.add("is-active");
    activeImage.classList.remove("is-active");
    preview.activeSlot = nextSlot;
  }).finally(() => {
    preview.isAdvancing = false;
  });
}

function shouldPlayShowSetCardPreview(card) {
  const preview = card?.__showSetPreview;
  return Boolean(
    preview &&
    preview.urls.length > 1 &&
    preview.isCarouselActive &&
    preview.isVisible &&
    card.isConnected &&
    !document.hidden &&
    !isShowSetPreviewReducedMotion()
  );
}

function updateShowSetCardPreviewPlayback(card) {
  const preview = card?.__showSetPreview;
  if (preview?.isCurrent && !isShowSetCardPreviewCurrent(card)) {
    stopShowSetCardPreview(card);
    return;
  }
  if (!preview) {
    return;
  }

  if (!card.isConnected) {
    stopShowSetCardPreview(card);
    showSetPreviewCards.delete(card);
    return;
  }

  const isActiveSlide = Boolean(card?.closest?.(".show-set-carousel-slide")?.classList.contains("is-active"));
  if (preview.isCarouselActive && (preview.isVisible || isActiveSlide)) {
    if (isActiveSlide) {
      preview.isVisible = true;
    }
    primeShowSetCardPreviewImage(card);
    ensureShowSetCardPreviewAlbumPhotos(card);
  }

  if (!shouldPlayShowSetCardPreview(card)) {
    stopShowSetCardPreview(card);
    return;
  }

  if (!preview.timerId) {
    preview.timerId = window.setInterval(() => {
      advanceShowSetCardPreview(card);
    }, preview.intervalMs || SHOW_SET_CARD_PREVIEW_INTERVAL_MIN_MS);
  }
}

function setShowSetCardPreviewActive(card, isActive) {
  if (!card?.__showSetPreview) {
    return;
  }

  card.__showSetPreview.isCarouselActive = isActive;
  updateShowSetCardPreviewPlayback(card);
}

function cleanupShowSetCardPreviews() {
  showSetPreviewCards.forEach((card) => {
    const preview = card?.__showSetPreview;
    stopShowSetCardPreview(card);
    if (preview?.visibilityObserver) {
      preview.visibilityObserver.disconnect();
      preview.visibilityObserver = null;
    }
  });
  showSetPreviewCards.clear();
}

function ensureShowSetPreviewVisibilityListener() {
  if (showSetPreviewVisibilityListenerAttached || typeof document === "undefined") {
    return;
  }

  showSetPreviewVisibilityListenerAttached = true;
  document.addEventListener("visibilitychange", () => {
    showSetPreviewCards.forEach((card) => updateShowSetCardPreviewPlayback(card));
  });
}

function registerShowSetCardPreview(card) {
  const preview = card?.__showSetPreview;
  if (!preview || (preview.urls.length <= 1 && !preview.albumId)) {
    return;
  }

  showSetPreviewCards.add(card);
  ensureShowSetPreviewVisibilityListener();
  if (typeof IntersectionObserver === "function") {
    preview.visibilityObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      preview.isVisible = Boolean(entry?.isIntersecting);
      updateShowSetCardPreviewPlayback(card);
    }, { threshold: 0.35 });
    preview.visibilityObserver.observe(card);
  } else {
    preview.isVisible = true;
    updateShowSetCardPreviewPlayback(card);
  }
}

function primeActiveShowSetCardPreview(root = document) {
  const activeCard = root?.querySelector?.(".show-set-carousel-slide.is-active .show-set-card") || null;
  const preview = activeCard?.__showSetPreview;
  if (!preview) {
    return;
  }
  preview.isVisible = true;
  updateShowSetCardPreviewPlayback(activeCard);
}

// The documented lineup owns order and identity. Albums only enrich a verified member.
function getSynchronicityBillEntries(show) {
  const lineup = Array.isArray(show?.bands) ? show.bands : [];
  const albums = getMusicShowResolvedAlbums(show).filter(album =>
    String(album.status || "").trim().toLowerCase() === "resolved" && getMusicShowAlbumPreviewAlbumId(album));
  const entries = [];
  for (const band of lineup) {
    const name = typeof band === "string" ? band.trim() : getMusicShowAlbumBandName(band);
    const id = String(band?.band_id || band?.bandId || "").trim();
    if (!name || entries.some(entry => id && entry.id ? id === entry.id : name === entry.name)) continue;
    const matches = albums.filter(album => {
      const albumBandId = String(album.band_id || album.bandId || "").trim();
      if (id && albumBandId) return id === albumBandId;
      // Exact same-show ingestion label only: no slug generation, aliases, or fuzzy name matching.
      return String(album.lineupBand || getMusicShowAlbumBandName(album)).trim() === name;
    });
    const unique = new Map(matches.map(album => [getMusicShowAlbumPreviewAlbumId(album), album]));
    const album = unique.size === 1 ? unique.values().next().value : null;
    const route = album && String(album.band_id || album.bandId || "").trim()
      ? getMusicShowAlbumSetRoute(show, album) : "";
    entries.push({ name, id, album, route });
  }
  return entries;
}

// Reuse the Show Detail carousel; this owner supplies scene lifetime and Nexus presentation.
function createSynchronicityBill(show, isCurrent, options = {}) {
  let disposed = false;
  const entries = getSynchronicityBillEntries(show);
  const candidatePoster = String(show.capturedPoster || show.poster || "").trim();
  const poster = isMusicShowPosterImageSrc(candidatePoster) && candidatePoster !== SET_GALLERY_NO_POSTER_IMAGE_SRC ? candidatePoster : "";
  const section = createShowDetailBandsOnBill(show, {
    isCurrent: () => !disposed && isCurrent(),
    albumOnly: true, showDetailSource: options.canonical === true,
    albums: entries.map(entry => ({ ...entry.album, band: entry.name, band_id: entry.id || entry.album?.band_id || entry.album?.bandId })),
    getBandRoute: options.canonical ? index => {
      const id = entries[index]?.id || entries[index]?.album?.band_id || entries[index]?.album?.bandId;
      return id ? getBandRouteUrl(id) : "";
    } : undefined,
    getGalleryRoute: (_album, index) => entries[index].route,
    // Only the live Synchronicity selection opts into the Shell-owned transfer.
    getDataConduitIntent: (event, card, destination, albumId) =>
      !disposed && isCurrent() ? createShellDataConduitIntent(event, card, destination, albumId) : null,
    historyState: options.canonical ? { fromShowDetail: true, showDetailUrl: getMusicShowRouteUrl(show) } : { fromSetsArchive: true, setsArchiveUrl: "/music/shows" },
  });
  section.classList.add("synchronicity-bill");
  const titleId = options.canonical ? "synchronicity-canonical-bill-title" : "synchronicity-bill-title";
  section.setAttribute("aria-labelledby", titleId);
  const title = section.querySelector(".show-detail-bill-title"); title.id = titleId;
  title.textContent = "BANDS ON THE BILL";
  if (!options.canonical) section.querySelector(".show-detail-bill-active-name").remove();
  else section.querySelector(".show-detail-bill-active-name").id = "synchronicity-canonical-band";
  const heading = document.createElement("h3");
  heading.className = "synchronicity-bill-heading";
  heading.textContent = "RECONSTRUCTED MEMORY";
  section.prepend(heading);
  const empty = section.querySelector(".show-detail-bill-empty");
  if (empty) empty.textContent = "No documented band lineup available.";

  const cards = Array.from(section.querySelectorAll(".show-set-card"));
  for (const [index, card] of cards.entries()) {
    const preview = card.__showSetPreview;
    const entry = entries[index];
    if (options.canonical) card.id = "synchronicity-show-set-" + encodeURIComponent(getMusicShowIdValue(show) + "|" + (entry.album ? getMusicShowAlbumPreviewAlbumId(entry.album) : entry.id || entry.name));
    card.querySelectorAll(".show-set-card-meta > :not(.show-detail-bill-count)").forEach(item => item.remove());
    const count = getMusicShowDetailCountCandidate(preview.album.photo_count, preview.album.photoCount,
      preview.album.photos, preview.album.image_count, preview.album.imageCount);
    const countLabel = card.querySelector(".show-detail-bill-count");
    const photoLabel = count === null ? "Photo count unavailable" : count.toLocaleString() + " Photos";
    countLabel.textContent = entry.album ? photoLabel : "Captured photography unavailable";
    const action = card.querySelector(".show-set-card-action");
    if (action) { action.textContent = "CLICK TO VIEW"; action.hidden = !entry.route; }
    if (!entry.route) {
      // Keep pointer events available to the swipe viewport without advertising a gallery link.
      card.setAttribute("aria-disabled", "true");
      card.tabIndex = -1;
      card.setAttribute("aria-label", entry.name + ": captured gallery unavailable");
    }
    const placeholder = document.createElement("span");
    placeholder.className = "synchronicity-bill-placeholder";
    placeholder.textContent = entry.album ? "Loading photography" : "";
    card.querySelector(".show-set-card-media").append(placeholder);
    const failed = new Set();
    const fallback = () => {
      if (disposed || !isCurrent()) return;
      countLabel.textContent = entry.album ? photoLabel + " / Preview unavailable" : "Captured photography unavailable";
      placeholder.textContent = "";
      card.dataset.previewKind = "poster";
      setShowSetCardPreviewUrls(card, [poster && !failed.has(poster) ? poster : SET_GALLERY_NO_POSTER_IMAGE_SRC]);
    };
    preview.onPhotosUnavailable = fallback;
    preview.onImageFailure = src => {
      if (disposed || !isCurrent() || src === SET_GALLERY_NO_POSTER_IMAGE_SRC || failed.has(src)) return;
      failed.add(src);
      const currentImage = preview.images[preview.activeSlot];
      const currentUrl = preview.urls[preview.currentIndex];
      const remaining = preview.urls.filter(url => !failed.has(url));
      if (remaining.length === 0) { fallback(); return; }
      if (currentImage.complete && currentImage.naturalWidth > 0 && !currentImage.hidden && currentUrl !== src) {
        preview.urls = remaining;
        preview.currentIndex = Math.max(0, remaining.indexOf(currentUrl));
        card.dataset.previewImageCount = String(remaining.length);
        if (remaining.length <= 1) stopShowSetCardPreview(card);
      } else {
        setShowSetCardPreviewUrls(card, remaining);
      }
    };
    for (const image of preview.images) {
      // Sources are assigned only to the active slide / its next frame. Eager loading lets
      // a successfully decoded photograph replace a hidden placeholder, including reduced motion.
      image.loading = "eager";
      image.addEventListener("load", () => {
        if (disposed || !isCurrent()) return;
        const valid = image.naturalWidth > 0 && image.src !== new URL(SET_GALLERY_NO_POSTER_IMAGE_SRC, document.baseURI).href;
        image.hidden = !valid;
        if (valid) placeholder.hidden = true;
      });
    }
    if (!entry.album) {
      card.dataset.previewKind = "poster";
      preview.urls = [poster || SET_GALLERY_NO_POSTER_IMAGE_SRC];
      preview.images.forEach(image => { image.dataset.previewSrc = preview.urls[0]; });
    }
  }
  const sync = () => {
    if (disposed || !isCurrent()) return;
    // The shared factory is built while detached. Register after mounting, then prime only its active slide.
    for (const card of cards) {
      if (!showSetPreviewCards.has(card)) registerShowSetCardPreview(card);
      updateShowSetCardPreviewPlayback(card);
    }
  };
  reducedMotion.addEventListener("change", sync);
  return {
    element: section,
    sync,
    dispose() {
      disposed = true;
      reducedMotion.removeEventListener("change", sync);
      for (const card of cards) {
        stopShowSetCardPreview(card);
        card.__showSetPreview.isCarouselActive = false;
        card.__showSetPreview.visibilityObserver?.disconnect();
        showSetPreviewCards.delete(card);
      }
    },
  };
}

function createShowDetailAlbumCard(show, album, index, options = {}) {
  const bandName = getMusicShowAlbumBandName(album) || `Band ${index + 1}`;
  const bandId = getMusicShowAlbumBandId(album);
  const dateFolder = getMusicShowAlbumDateFolder(show, album);
  const targetUrl = options.getGalleryRoute ? options.getGalleryRoute(album, index) : getMusicShowAlbumSetRoute(show, album);
  const albumId = getMusicShowAlbumPreviewAlbumId(album);
  const previewSource = options.albumOnly ? {} : show;
  const previewImages = (isShowSetPreviewReducedMotion()
    ? getRandomizedMusicShowAlbumPreviewImages(previewSource, album).slice(0, 1)
    : getRandomizedMusicShowAlbumPreviewImages(previewSource, album));

  const card = document.createElement("button");
  card.type = "button";
  card.className = "show-detail-bill-card show-set-card";
  card.dataset.showAlbumRoute = targetUrl;
  card.dataset.bandId = bandId;
  card.dataset.dateFolder = dateFolder;
  card.dataset.previewImageCount = String(previewImages.length);
  card.setAttribute("aria-label", `Open ${bandName} set from ${getMusicShowDateLabel(show)}`);

  const media = document.createElement("div");
  media.className = "show-set-card-media";

  const primaryImage = createShowSetCardPreviewImage(previewImages[0], true);
  const secondaryImage = createShowSetCardPreviewImage(previewImages[1] || previewImages[0], false);

  const overlay = document.createElement("div");
  overlay.className = "show-set-card-overlay";
  media.append(primaryImage, secondaryImage, overlay);

  const body = document.createElement("div");
  body.className = "show-set-card-body";

  const name = document.createElement("span");
  name.className = "show-detail-bill-name show-set-card-title";
  name.textContent = bandName;

  const meta = document.createElement("div");
  meta.className = "show-set-card-meta";

  const unavailable = options.showDetailSource && !targetUrl;
  if (unavailable) {
    card.disabled = true;
    card.setAttribute("aria-label", `${bandName}: captured gallery unavailable`);
  }
  const metaValues = unavailable ? [
    { className: "show-detail-bill-count", text: "Captured photography unavailable" },
  ] : [
    { className: "show-detail-bill-count", text: getMusicShowAlbumPhotoLabel(album) },
    { className: "show-detail-bill-slot", text: getMusicShowAlbumSlotLabel(album, options.showDetailSource ? undefined : index) },
    { className: "show-detail-bill-status", text: getMusicShowAlbumStatusLabel(album) },
    { className: "show-detail-bill-view-count", text: getMusicShowAlbumViewCountLabel(album) },
  ];

  metaValues.forEach(({ className, text }) => {
    if (!text) {
      return;
    }

    const item = document.createElement("span");
    item.className = className;
    item.textContent = text;
    meta.append(item);
  });

  body.append(name, meta);
  const action = document.createElement("span");
  action.className = "show-set-card-action";
  action.textContent = "View Set";
  if (!unavailable) body.append(action);
  card.append(media, body);
  card.__showSetPreview = {
    urls: previewImages,
    images: [primaryImage, secondaryImage],
    show,
    album,
    albumId,
    activeSlot: 0,
    currentIndex: 0,
    timerId: 0,
    intervalMs: SHOW_SET_CARD_PREVIEW_INTERVAL_MIN_MS + Math.floor(Math.random() * SHOW_SET_CARD_PREVIEW_INTERVAL_JITTER_MS),
    isCarouselActive: false,
    isVisible: false,
    albumPhotosLoaded: false,
    albumPhotosLoading: false,
    visibilityObserver: null,
    isCurrent: options.isCurrent,
  };
  registerShowSetCardPreview(card);
  card.addEventListener("click", (event) => {
    if (!targetUrl || (options.showDetailSource && getRouteFromUrl().name !== "show-detail")) {
      return;
    }

    const relationship = beginArchiveRelationshipAnalytics(event, "music", "show", "set", () => ({
      source_content_id: musicShowsSetsDataState === "live" ? show.show_id : undefined,
    }));
    stageArchiveRelationshipAnalytics(relationship, targetUrl);
    stageArchiveGalleryAnalytics(event, "music", targetUrl);
    navigateToRoute(targetUrl, {
      dataConduitIntent: options.getDataConduitIntent?.(event, card, targetUrl, albumId) || null,
      historyState: options.historyState || {
        fromShowDetail: true,
        showDetailUrl: getMusicShowRouteUrl(show),
      },
    });
  });

  return card;
}

function createShowDetailBandsOnBill(show, options = {}) {
  const section = document.createElement("section");
  section.className = "show-detail-bill show-detail-viewing";
  section.setAttribute("aria-labelledby", "show-detail-bill-title");

  const albums = options.albums || getMusicShowResolvedAlbums(show);
  let activeIndex = 0;

  const header = document.createElement("div");
  header.className = "show-detail-viewing-header";

  const heading = document.createElement("div");
  heading.className = "show-detail-viewing-heading";

  const title = document.createElement("h4");
  title.className = "show-detail-viewing-title show-detail-bill-title";
  title.id = "show-detail-bill-title";
  title.textContent = "Bands On The Bill";

  heading.append(title);

  const activeBandName = document.createElement("a");
  activeBandName.className = "show-detail-bill-active-name";
  activeBandName.addEventListener("click", event => {
    if (!activeBandName.hasAttribute("href") || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateToRoute(activeBandName.getAttribute("href"));
  });

  header.append(heading, activeBandName);

  if (albums.length === 0) {
    const empty = document.createElement("p");
    empty.className = "show-detail-bill-empty";
    empty.textContent = "No documented band lineup available.";
    section.append(header, empty);
    return section;
  }

  const mediaFrame = document.createElement("div");
  mediaFrame.className = "show-detail-media-frame show-detail-bill-frame show-set-carousel";
  mediaFrame.setAttribute("aria-roledescription", "carousel");

  const previousButton = document.createElement("button");
  previousButton.type = "button";
  previousButton.className = "show-detail-carousel-arrow show-detail-carousel-arrow--prev";
  previousButton.setAttribute("aria-label", "Previous band set");
  previousButton.textContent = "<";

  const viewport = document.createElement("div");
  viewport.className = "show-detail-carousel-viewport show-detail-bill-viewport show-set-carousel-viewport";
  viewport.tabIndex = 0;
  viewport.setAttribute("aria-label", "Bands On The Bill carousel");

  const track = document.createElement("div");
  track.className = "show-detail-carousel-track show-set-carousel-track";

  const slideElements = albums.map((album, index) => {
    const slide = document.createElement("article");
    slide.className = "show-detail-carousel-slide show-set-carousel-slide";
    slide.setAttribute("aria-label", `${index + 1} of ${albums.length}`);
    slide.append(createShowDetailAlbumCard(show, album, index, options));
    track.append(slide);
    return slide;
  });

  viewport.append(track);

  const nextButton = document.createElement("button");
  nextButton.type = "button";
  nextButton.className = "show-detail-carousel-arrow show-detail-carousel-arrow--next";
  nextButton.setAttribute("aria-label", "Next band set");
  nextButton.textContent = ">";

  mediaFrame.append(previousButton, viewport, nextButton);

  const dots = document.createElement("div");
  dots.className = "show-detail-dots show-detail-bill-dots";
  dots.setAttribute("aria-label", "Band set carousel position");
  const dotButtons = albums.map((album, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "show-detail-dot";
    dot.setAttribute("aria-label", `Show ${getMusicShowAlbumBandName(album) || `band set ${index + 1}`}`);
    dot.addEventListener("click", () => {
      activeIndex = index;
      updateCarousel();
    });
    dots.append(dot);
    return dot;
  });

  function updateCarousel() {
    activeIndex = normalizeShowDetailSlideIndex(activeIndex, albums.length);
    track.style.transform = `translate3d(-${activeIndex * 100}%, 0, 0)`;
    activeBandName.textContent = getMusicShowAlbumBandName(albums[activeIndex]) || "";
    const bandRoute = options.getBandRoute?.(activeIndex);
    if (bandRoute) activeBandName.setAttribute("href", bandRoute);
    else activeBandName.removeAttribute("href");
    slideElements.forEach((slide, index) => {
      const isActive = index === activeIndex;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", String(!isActive));
      if (options.isCurrent) slide.inert = !isActive;
      setShowSetCardPreviewActive(slide.querySelector(".show-set-card"), isActive);
    });
    dotButtons.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === activeIndex);
      dot.setAttribute("aria-current", index === activeIndex ? "true" : "false");
    });
  }

  previousButton.addEventListener("click", () => {
    activeIndex -= 1;
    updateCarousel();
  });

  nextButton.addEventListener("click", () => {
    activeIndex += 1;
    updateCarousel();
  });

  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      activeIndex -= 1;
      updateCarousel();
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      activeIndex += 1;
      updateCarousel();
    }
  });

  let suppressClickUntil = 0;
  if (options.isCurrent) viewport.addEventListener("click", event => {
    if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerId = null;
  function clearPointerState() {
    pointerId = null;
    pointerStartX = 0;
    pointerStartY = 0;
  }
  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") {
      return;
    }
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
  });
  viewport.addEventListener("pointerup", (event) => {
    if (pointerId !== event.pointerId) {
      return;
    }
    const deltaX = event.clientX - pointerStartX;
    const deltaY = event.clientY - pointerStartY;
    if (Math.abs(deltaX) > 42 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35) {
      if (options.isCurrent) suppressClickUntil = performance.now() + 500;
      activeIndex += deltaX < 0 ? 1 : -1;
      updateCarousel();
    }
    clearPointerState();
  });
  viewport.addEventListener("pointercancel", clearPointerState);
  viewport.addEventListener("lostpointercapture", clearPointerState);

  if (albums.length <= 1) {
    previousButton.hidden = true;
    nextButton.hidden = true;
    dots.hidden = true;
  }

  updateCarousel();

  section.append(header, mediaFrame, dots);
  return section;
}

function formatShowDetailSlideCounter(index, total) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

function normalizeShowDetailSlideIndex(index, total) {
  return ((index % total) + total) % total;
}

function getMusicShowBandRelationships(show) {
  const bandTotal = Number.parseInt(getMusicShowBandCount(show), 10) || 0;
  const relationshipCount = Math.min(Math.max(bandTotal, 1), 4);
  const sourceBands = musicBandIndexRows.slice(0, relationshipCount);

  if (sourceBands.length === 0) {
    return [{
      band_id: `band-${getMusicArchiveSlug(show.showId, "unknown-show")}-pending`,
      name: "Pending Band",
      role: "Lineup placeholder",
      relationship_status: "static-hold",
    }];
  }

  return sourceBands.map((band, index) => ({
    band_id: band.bandId,
    name: band.name,
    role: index === 0 ? "Headliner placeholder" : "Lineup placeholder",
    relationship_status: "static-hook",
  }));
}

function getMusicShowMediaRelationships(show) {
  const showSlug = getMusicArchiveSlug(show.showId, "unknown-show");
  const photoCount = getMusicShowPhotoCount(show);
  const bandCount = getMusicShowBandCount(show);
  const showCode = getMusicShowDisplayId(show);

  return [
    {
      media_id: `${showSlug}-lead-photo`,
      kind: "photo",
      gallery_entry_id: `gallery-${showSlug}`,
      lightbox_entry_id: `lightbox-${showSlug}-lead`,
      tags: ["lead", "photo"],
      kicker: "Lead Frame",
      title: show.title,
      detail: getMusicShowDateLabel(show),
      caption: "Primary archive preview",
    },
    {
      media_id: `${showSlug}-venue-photo`,
      kind: "photo",
      gallery_entry_id: `gallery-${showSlug}`,
      lightbox_entry_id: `lightbox-${showSlug}-venue`,
      tags: ["venue", "room"],
      kicker: "Room View",
      title: show.venue,
      detail: show.location,
      caption: "Venue atmosphere placeholder",
    },
    {
      media_id: `${showSlug}-set-photo`,
      kind: "photo",
      gallery_entry_id: `gallery-${showSlug}`,
      lightbox_entry_id: `lightbox-${showSlug}-set`,
      tags: ["bands", "performance"],
      kicker: "Set Capture",
      title: `${bandCount} Band${bandCount === "1" ? "" : "s"}`,
      detail: "Music Nexus archive",
      caption: "Performance sequence preview",
    },
    {
      media_id: `${showSlug}-gallery-entry`,
      kind: "gallery",
      gallery_entry_id: `gallery-${showSlug}`,
      lightbox_entry_id: `lightbox-${showSlug}-gallery`,
      tags: ["gallery", "photos"],
      kicker: "Gallery Queue",
      title: `${photoCount} Photos`,
      detail: "Media pending live gallery source",
      caption: "Future lightbox entry point",
    },
    {
      media_id: `${showSlug}-video-hold`,
      kind: "video",
      gallery_entry_id: `gallery-${showSlug}`,
      lightbox_entry_id: `lightbox-${showSlug}-video`,
      tags: ["video", "hold"],
      kicker: "Video Hold",
      title: "Video Slot",
      detail: showCode,
      caption: "Reserved media relationship",
    },
  ];
}

function getMusicShowTags(show) {
  const locationParts = String(show.location || "").split(",");
  const region = locationParts.length > 1 ? locationParts[1].trim() : locationParts[0].trim();
  return [
    { tag_id: `tag-year-${getMusicArchiveSlug(show.year, "pending")}`, label: show.year || "Pending" },
    { tag_id: `tag-region-${getMusicArchiveSlug(region, "region")}`, label: region || "Region Hold" },
    { tag_id: `tag-venue-${getMusicArchiveSlug(show.venue, "venue")}`, label: "Venue Linked" },
    { tag_id: "tag-media-gallery", label: "Gallery Ready" },
  ];
}

function getMusicShowRelationshipSnapshot(show) {
  const showSlug = getMusicArchiveSlug(show.showId, "unknown-show");
  const venueId = `venue-${getMusicArchiveSlug(show.venue, "pending-venue")}`;
  const bands = getMusicShowBandRelationships(show);
  const media = getMusicShowMediaRelationships(show);
  const galleryEntryId = `gallery-${showSlug}`;
  const lightboxEntryId = `lightbox-${showSlug}`;

  return {
    show_id: show.showId || showSlug,
    venue_id: venueId,
    venue: {
      venue_id: venueId,
      name: show.venue || "Pending Venue",
      location: show.location || "Pending City",
      relationship_status: "static-hook",
    },
    band_count: getMusicShowBandCount(show),
    band_ids: bands.map((band) => band.band_id),
    bands,
    media_counts: {
      photos: getMusicShowPhotoCount(show),
      videos: "1",
    },
    media_ids: media.map((item) => item.media_id),
    media,
    tags: getMusicShowTags(show),
    archive_meta: {
      show_display_id: getMusicShowDisplayId(show),
      gallery_entry_id: galleryEntryId,
      lightbox_entry_id: lightboxEntryId,
      ingest_state: "static-placeholder",
      relationship_state: "schema-ready",
      source: "Music Nexus V3",
    },
  };
}

function getMusicShowCarouselSlides(show, relationships = getMusicShowRelationshipSnapshot(show)) {
  return relationships.media;
}

function createShowDetailRelationshipRow(label, value) {
  const row = document.createElement("div");
  row.className = "show-detail-relationship-row";

  const rowLabel = document.createElement("span");
  rowLabel.className = "show-detail-relationship-label";
  rowLabel.textContent = label;

  const rowValue = document.createElement("span");
  rowValue.className = "show-detail-relationship-value";
  rowValue.textContent = value;

  row.append(rowLabel, rowValue);
  return row;
}

function createShowDetailRelationshipChip(label, dataset = {}) {
  const chip = document.createElement("span");
  chip.className = "show-detail-relationship-chip";
  chip.textContent = label;
  Object.entries(dataset).forEach(([key, value]) => {
    chip.dataset[key] = value;
  });
  return chip;
}

function createShowDetailRelationshipPanel({ kicker, title, rows = [], chips = [], dataset = {} }) {
  const panel = document.createElement("article");
  panel.className = "show-detail-relationship-panel";
  Object.entries(dataset).forEach(([key, value]) => {
    panel.dataset[key] = value;
  });

  const panelKicker = document.createElement("p");
  panelKicker.className = "show-detail-relationship-kicker";
  panelKicker.textContent = kicker;

  const panelTitle = document.createElement("h5");
  panelTitle.className = "show-detail-relationship-title";
  panelTitle.textContent = title;

  const rowList = document.createElement("div");
  rowList.className = "show-detail-relationship-rows";
  rows.forEach((row) => {
    rowList.append(createShowDetailRelationshipRow(row.label, row.value));
  });

  panel.append(panelKicker, panelTitle, rowList);
  if (chips.length > 0) {
    const chipList = document.createElement("div");
    chipList.className = "show-detail-relationship-chips";
    chips.forEach((chip) => chipList.append(chip));
    panel.append(chipList);
  }

  return panel;
}

function createShowDetailRelationships(relationships) {
  const section = document.createElement("section");
  section.className = "show-detail-relationships";
  section.setAttribute("aria-labelledby", "show-detail-relationships-title");
  section.dataset.showId = relationships.show_id;
  section.dataset.venueId = relationships.venue_id;
  section.dataset.galleryEntryId = relationships.archive_meta.gallery_entry_id;
  section.dataset.lightboxEntryId = relationships.archive_meta.lightbox_entry_id;

  const header = document.createElement("div");
  header.className = "show-detail-relationships-header";

  const title = document.createElement("h4");
  title.className = "show-detail-relationships-title";
  title.id = "show-detail-relationships-title";
  title.textContent = "Archive Links";

  const state = document.createElement("span");
  state.className = "show-detail-relationships-state";
  state.textContent = relationships.archive_meta.relationship_state;

  header.append(title, state);

  const grid = document.createElement("div");
  grid.className = "show-detail-relationships-grid";

  grid.append(
    createShowDetailRelationshipPanel({
      kicker: "Venue",
      title: relationships.venue.name,
      dataset: { venueId: relationships.venue_id },
      rows: [
        { label: "venue_id", value: relationships.venue_id },
        { label: "Location", value: relationships.venue.location },
        { label: "Status", value: relationships.venue.relationship_status },
      ],
    }),
    createShowDetailRelationshipPanel({
      kicker: "Bands",
      title: `${relationships.band_count} Band${relationships.band_count === "1" ? "" : "s"}`,
      dataset: { bandIds: relationships.band_ids.join(",") },
      rows: [
        { label: "Linked", value: `${relationships.band_ids.length} static hooks` },
        { label: "Remaining", value: `${Math.max(0, Number.parseInt(relationships.band_count, 10) - relationships.band_ids.length)} slots` },
      ],
      chips: relationships.bands.map((band) =>
        createShowDetailRelationshipChip(band.name, { bandId: band.band_id })
      ),
    }),
    createShowDetailRelationshipPanel({
      kicker: "Media",
      title: `${relationships.media_counts.photos} Photos / ${relationships.media_counts.videos} Video`,
      dataset: {
        mediaIds: relationships.media_ids.join(","),
        galleryEntryId: relationships.archive_meta.gallery_entry_id,
        lightboxEntryId: relationships.archive_meta.lightbox_entry_id,
      },
      rows: [
        { label: "Gallery", value: relationships.archive_meta.gallery_entry_id },
        { label: "Lightbox", value: relationships.archive_meta.lightbox_entry_id },
        { label: "Media IDs", value: `${relationships.media_ids.length} staged` },
      ],
      chips: [
        createShowDetailRelationshipChip("Gallery Entry", { galleryEntryId: relationships.archive_meta.gallery_entry_id }),
        createShowDetailRelationshipChip("Lightbox Entry", { lightboxEntryId: relationships.archive_meta.lightbox_entry_id }),
      ],
    }),
    createShowDetailRelationshipPanel({
      kicker: "Metadata",
      title: relationships.archive_meta.show_display_id,
      dataset: { relationshipState: relationships.archive_meta.relationship_state },
      rows: [
        { label: "Source", value: relationships.archive_meta.source },
        { label: "Ingest", value: relationships.archive_meta.ingest_state },
      ],
      chips: relationships.tags.map((tag) =>
        createShowDetailRelationshipChip(tag.label, { tagId: tag.tag_id })
      ),
    })
  );

  section.append(header, grid);
  return section;
}

function renderMusicShowDetailState(stateName = "empty", showId = "") {
  if (!showDetail) return;
  clearCanonicalMusicShowDetail();
  const section = document.createElement("section"); section.className = "synchronicity-show show-detail-state";
  section.dataset.musicShowsState = stateName; section.setAttribute("role", stateName === "error" ? "alert" : "status");
  const title = document.createElement("h2"); title.className = "synchronicity-show-title";
  title.textContent = stateName === "loading" ? "Loading Show Archive" : stateName === "error" ? "Unable To Load Archive Data" : "Archive Record Unavailable";
  const text = document.createElement("p"); text.textContent = stateName === "loading" ? "Archive show records are being prepared."
    : stateName === "error" ? "Unable to load archive data." : "No matching archive record was found.";
  section.append(title, text);
  if (stateName === "error") {
    const actions = document.createElement("div"); actions.className = "synchronicity-show-actions";
    const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry Shows";
    retry.addEventListener("click", () => { requestMusicShowsSetsData(); showMusicShowDetail(showId); }); actions.append(retry); section.append(actions);
  }
  showDetail.replaceChildren(section);
}

function renderMusicShowDetail(show) {
  if (!showDetail || !show) return;
  if (canonicalMusicShowSession?.context === v3RouteContext && canonicalMusicShowSession.show === show) { canonicalMusicShowSession.sync(); return; }
  clearCanonicalMusicShowDetail();
  const context = v3RouteContext, entry = context.entry, id = getMusicShowIdValue(show);
  const session = { context, entry, show, focused: false, frame: 0 }; canonicalMusicShowSession = session;
  const current = () => canonicalMusicShowSession === session && v3RouteContext === context && v3RouteContext.entry === entry
    && getRouteFromUrl().name === "show-detail" && showDetail.isConnected;
  const hint = musicShowSelectionPreview; musicShowSelectionPreview = null;
  const image = hint?.id === id && performance.now() - hint.at < 5000 ? hint.image : null;
  const view = createSynchronicityShowPanel(show, { canonical: true, isCurrent: current, image, kind: hint?.kind || "photo" }); session.view = view;
  showDetail.dataset.showId = id; showDetail.setAttribute("aria-labelledby", view.title.id); showDetail.replaceChildren(view.element);
  prepareMusicShowMemoryArrival(session, view);
  const sync = () => {
    if (!current()) return;
    view.bill.sync();
    if (!session.focused && !context.snapshot && !document.hidden && !showDetail.closest('[hidden],[inert],[aria-hidden="true"]')
      && !document.documentElement.hasAttribute("data-v3-booting") && getComputedStyle(showDetail).visibility !== "hidden") {
      view.title.focus({ preventScroll: true }); session.focused = document.activeElement === view.title;
    }
  }; session.sync = sync;
  session.observer = new MutationObserver(sync);
  for (let node = showDetail; node; node = node.parentElement) session.observer.observe(node, { attributes: true, attributeFilter: ["hidden","inert","aria-hidden","data-v3-booting"] });
  document.addEventListener("visibilitychange", sync); session.frame = requestAnimationFrame(sync);
  const memoryEntry = musicShowMemoryEntry?.session === session ? musicShowMemoryEntry : null;
  const posterLoad = memoryEntry?.posterLoad || preloadMusicShowPoster(show, image);
  session.cancelImage = posterLoad?.cancel;
  posterLoad?.ready.then(poster => {
    if (!poster || !current()) return;
    const entry = musicShowMemoryEntry?.session === session ? musicShowMemoryEntry : null;
    if (entry) {
      entry.posterImage = poster;
      if (entry.arrivalTime !== undefined) blendMusicShowPoster(session, poster);
    } else if (session.memoryEntry) blendMusicShowPoster(session, poster);
    else view.showImage(poster, "poster");
  });
}

function renderUnusedShowDetailLegacyPreview(show, relationships) {
  const viewing = document.createElement("section");
  viewing.className = "show-detail-viewing";
  viewing.setAttribute("aria-labelledby", "show-detail-viewing-title");

  const viewingHeader = document.createElement("div");
  viewingHeader.className = "show-detail-viewing-header";

  const viewingHeading = document.createElement("div");
  viewingHeading.className = "show-detail-viewing-heading";

  const viewingTitle = document.createElement("h4");
  viewingTitle.className = "show-detail-viewing-title";
  viewingTitle.id = "show-detail-viewing-title";
  viewingTitle.textContent = "Currently Viewing";

  const showId = document.createElement("span");
  showId.className = "show-detail-show-id";
  showId.textContent = `Show ID ${getMusicShowDisplayId(show)}`;

  const counter = document.createElement("span");
  counter.className = "show-detail-slide-counter";
  viewingHeading.append(viewingTitle, showId);
  viewingHeader.append(viewingHeading, counter);

  const mediaFrame = document.createElement("div");
  mediaFrame.className = "show-detail-media-frame";
  mediaFrame.setAttribute("aria-roledescription", "carousel");

  const slides = getMusicShowCarouselSlides(show, relationships);
  let activeSlideIndex = 0;

  const previous = document.createElement("button");
  previous.className = "show-detail-carousel-arrow show-detail-carousel-arrow--prev";
  previous.type = "button";
  previous.textContent = "<";
  previous.setAttribute("aria-label", "Previous carousel item");

  const viewport = document.createElement("div");
  viewport.className = "show-detail-carousel-viewport";
  viewport.setAttribute("tabindex", "0");
  viewport.setAttribute("aria-label", `${show.title} media carousel`);

  const track = document.createElement("div");
  track.className = "show-detail-carousel-track";

  const slideElements = slides.map((slide, index) => {
    const slideElement = document.createElement("article");
    slideElement.className = `show-detail-carousel-slide${index === activeSlideIndex ? " is-active" : ""}`;
    slideElement.dataset.mediaId = slide.media_id;
    slideElement.dataset.mediaKind = slide.kind;
    slideElement.dataset.galleryEntryId = slide.gallery_entry_id;
    slideElement.dataset.lightboxEntryId = slide.lightbox_entry_id;
    slideElement.setAttribute("aria-roledescription", "slide");
    slideElement.setAttribute("aria-label", `${index + 1} of ${slides.length}: ${slide.title}`);
    slideElement.setAttribute("aria-hidden", String(index !== activeSlideIndex));

    const media = document.createElement("div");
    media.className = "show-detail-media";
    media.setAttribute("role", "img");
    media.setAttribute("aria-label", `${slide.title} archive media placeholder`);

    const mediaCopy = document.createElement("div");
    mediaCopy.className = "show-detail-media-copy";

    const mediaKicker = document.createElement("span");
    mediaKicker.className = "show-detail-media-kicker";
    mediaKicker.textContent = slide.kicker;

    const mediaTitle = document.createElement("span");
    mediaTitle.className = "show-detail-media-title";
    mediaTitle.textContent = slide.title;

    const mediaDetail = document.createElement("span");
    mediaDetail.className = "show-detail-media-detail";
    mediaDetail.textContent = slide.detail;

    const mediaCaption = document.createElement("span");
    mediaCaption.className = "show-detail-media-caption";
    mediaCaption.textContent = slide.caption;

    mediaCopy.append(mediaKicker, mediaTitle, mediaDetail, mediaCaption);
    media.append(mediaCopy);
    slideElement.append(media);
    track.append(slideElement);
    return slideElement;
  });

  viewport.append(track);

  const next = document.createElement("button");
  next.className = "show-detail-carousel-arrow show-detail-carousel-arrow--next";
  next.type = "button";
  next.textContent = ">";
  next.setAttribute("aria-label", "Next carousel item");

  mediaFrame.append(previous, viewport, next);

  const dots = document.createElement("div");
  dots.className = "show-detail-dots";
  dots.setAttribute("aria-label", "Carousel position");

  const dotButtons = slides.map((slide, index) => {
    const dot = document.createElement("button");
    dot.className = `show-detail-dot${index === activeSlideIndex ? " is-active" : ""}`;
    dot.type = "button";
    dot.setAttribute("aria-label", `Show carousel item ${index + 1}: ${slide.title}`);
    if (index === activeSlideIndex) {
      dot.setAttribute("aria-current", "true");
    }
    dots.append(dot);
    return dot;
  });

  function updateCarousel(nextIndex) {
    activeSlideIndex = normalizeShowDetailSlideIndex(nextIndex, slides.length);
    track.style.transform = `translate3d(-${activeSlideIndex * 100}%, 0, 0)`;
    counter.textContent = formatShowDetailSlideCounter(activeSlideIndex, slides.length);

    slideElements.forEach((slideElement, index) => {
      const isActive = index === activeSlideIndex;
      slideElement.classList.toggle("is-active", isActive);
      slideElement.setAttribute("aria-hidden", String(!isActive));
    });

    dotButtons.forEach((dot, index) => {
      const isActive = index === activeSlideIndex;
      dot.classList.toggle("is-active", isActive);
      if (isActive) {
        dot.setAttribute("aria-current", "true");
      } else {
        dot.removeAttribute("aria-current");
      }
    });
  }

  previous.addEventListener("click", () => updateCarousel(activeSlideIndex - 1));
  next.addEventListener("click", () => updateCarousel(activeSlideIndex + 1));
  dotButtons.forEach((dot, index) => {
    dot.addEventListener("click", () => updateCarousel(index));
  });

  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      updateCarousel(activeSlideIndex - 1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      updateCarousel(activeSlideIndex + 1);
    }
  });

  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerId = null;

  function clearPointerState() {
    pointerId = null;
    pointerStartX = 0;
    pointerStartY = 0;
  }

  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") {
      return;
    }
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
  });

  viewport.addEventListener("pointerup", (event) => {
    if (pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - pointerStartX;
    const deltaY = event.clientY - pointerStartY;
    if (Math.abs(deltaX) > 42 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35) {
      updateCarousel(activeSlideIndex + (deltaX < 0 ? 1 : -1));
    }
    clearPointerState();
  });

  viewport.addEventListener("pointercancel", clearPointerState);
  viewport.addEventListener("lostpointercapture", clearPointerState);

  updateCarousel(activeSlideIndex);

  viewing.append(viewingHeader, mediaFrame, dots);
  return viewing;
}

function showMusicShowDetail(showId, options = {}) {
  const context = v3RouteContext;
  const route = getRouteFromUrl(), entry = context.entry;
  const token = route.showRouteToken || String(showId || ""), selector = route.showSelector ?? null;
  const resolution = resolveMusicShowRoute(token, selector), show = resolution.show;
  const routeShowCode = token;
  if (show) {
    canonicalizeMusicShowRoute(show);
    renderMusicShowDetail(show);
  } else {
    const stateName = !musicShowsSetsLoaded && musicShowsSetsDataState !== "error" && typeof fetch === "function"
      ? "loading"
      : musicShowsSetsDataState === "error"
        ? "error"
        : "empty";
    renderMusicShowDetailState(stateName, routeShowCode);
  }
  setBandsIndexVisible(false);
  setPeopleIndexVisible(false);
  setMusicVenueIndexVisible(false);
  setMusicActivityPanelVisible(false);
  setMusicShowDetailVisible(true);
  setCurrentView("Show Detail");
  if (!options.skipDataRequest && (!musicShowsSetsLoaded || musicShowsSetsDataState !== "live")) {
    requestMusicShowsSetsData().then(() => {
      const currentRoute = getRouteFromUrl();
      const expected = resolveMusicShowRoute(token, selector).show;
      if (v3RouteContext !== context || context.entry !== entry || currentRoute.name !== "show-detail"
        || (expected && currentRoute.showId !== getMusicShowIdValue(expected))) {
        return;
      }
      showMusicShowDetail(currentRoute.showId || currentRoute.showRouteToken, { skipDataRequest: true });
    });
  }
  if (!v3RouteContext.snapshot) document.querySelector("[data-synchronicity-viewport]")?.scrollTo({ top: 0, behavior: "instant" });
}

function setPeopleIndexVisible(isVisible) {
  if (!musicPeopleIndex) {
    return;
  }

  if (isVisible) captureMusicPeopleEchoVisitOwner();
  if (isVisible && getRouteFromUrl().name === "music-people") musicPersonSelection?.sourceAnimation?.cancel();
  if (!isVisible) rememberMusicPeoplePresentationScroll();
  musicPeopleIndex.classList.toggle("is-active", isVisible);
  musicPeopleIndex.setAttribute("aria-hidden", String(!isVisible));
  if (!isVisible) {
    if (musicPersonSelection?.pending) { musicPersonSelection.sourceAnimation?.cancel(); musicPersonSelection.pending = false; }
    setMusicPeopleTuningOpen(false);
    stopMusicPeopleEchoes();
    clearMusicPeopleLoadingPresentation();
  }
  if (isVisible) {
    const peopleRequest = requestMusicPeopleIndexData();
    renderMusicPeopleIndex({ shouldResetScroll: false });
    peopleRequest.then(() => {
      if (getRouteFromUrl().name === "music-people") {
        renderMusicPeopleIndex({ shouldResetScroll: false });
      }
    });
    musicPeopleIndex.removeAttribute("inert");
  } else {
    musicPeopleIndex.setAttribute("inert", "");
  }
  syncMusicPeopleSignatureMotion();
}

function setMusicActivityPanelVisible(isVisible) {
  if (!musicActivityPanel) {
    return;
  }

  musicActivityPanel.classList.toggle("is-hidden", !isVisible);
  musicActivityPanel.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    musicActivityPanel.removeAttribute("inert");
  } else {
    musicActivityPanel.setAttribute("inert", "");
  }
}

function setMusicNexusLandingVisible(isVisible) {
  if (!musicNexusShell || !musicNexusLanding) {
    return;
  }

  musicNexusShell.classList.toggle("is-landing", isVisible);
  musicNexusLanding.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) {
    musicNexusLanding.removeAttribute("inert");
  } else {
    musicNexusLanding.setAttribute("inert", "");
  }
}

function showMusicNexusLanding(options = {}) {
  setBandDetailVisible(false);
  setSetsArchiveVisible(false);
  setSetGalleryVisible(false);
  setMusicPersonDetailVisible(false);
  setMusicShowDetailVisible(false);
  setVenueDetailVisible(false);
  setBandsIndexVisible(false);
  setPeopleIndexVisible(false);
  setMusicActivityPanelVisible(false);
  setMusicNexusLandingVisible(true);

  if (options.shouldScroll !== false && musicNexusShell) {
    musicNexusShell.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }
}

function setMusicNexusContext(sectionName, shouldFocusCard = false, shouldUpdateRail = true) {
  setMusicNexusLandingVisible(false);

  const rows = musicActivityContent[sectionName] || [];
  if (!musicActivityList) {
    return;
  }

  setBandDetailVisible(false);
  setSetsArchiveVisible(false);
  setSetGalleryVisible(false);
  setMusicPersonDetailVisible(false);
  setMusicShowDetailVisible(false);
  setVenueDetailVisible(false);
  setMusicVenueIndexVisible(false);
  let activeCardLabel = "";
  musicNexusCards.forEach((card) => {
    const isActive = card.dataset.musicNexusCard === sectionName;
    card.setAttribute("aria-pressed", String(isActive));
    if (isActive) {
      activeCardLabel = card.textContent.trim();
      card.setAttribute("tabindex", "0");
      centerCardInScroller(card, card.closest("[data-music-nexus-selector]"));
      if (shouldFocusCard) {
        card.focus({ preventScroll: true });
      }
    } else {
      card.setAttribute("tabindex", "-1");
    }
  });

  setBandsIndexVisible(sectionName === "bands");
  setPeopleIndexVisible(sectionName === "people");
  if (sectionName === "bands") {
    syncBandsIndex();
  }
  if (sectionName === "venues" && getRouteFromUrl().name === "music-venues") {
    if (v3ResumeUI().browsing === true) showMusicVenuesBrowser();
    else setHarmonyArrivalVisible(true);
  }

  const shouldShowActivityPanel = sectionName !== "bands" && sectionName !== "people" && sectionName !== "venues";
  setMusicActivityPanelVisible(shouldShowActivityPanel);
  if (shouldShowActivityPanel) {
    if (sectionName === "shows") {
      renderMusicShowsArchive();
    } else {
      renderMusicActivityRows(sectionName, rows);
    }
  }

  if (shouldUpdateRail && activeCardLabel) {
    setCurrentView(activeCardLabel);
  }
}

function moveMusicNexusSelection(direction) {
  const cards = Array.from(musicNexusCards);
  if (cards.length === 0) {
    return;
  }

  const activeIndex = Math.max(
    0,
    cards.findIndex((card) => card.getAttribute("aria-pressed") === "true")
  );
  const nextIndex = (activeIndex + direction + cards.length) % cards.length;
  setMusicNexusContext(cards[nextIndex].dataset.musicNexusCard, true);
}
function initMusicModule() {
  harmonyArrival?.querySelector("[data-harmony-browse]")?.addEventListener("click", () => {
    if (harmonyArrival.hidden || getRouteFromUrl().name !== "music-venues") return;
    inspectedMusicVenueSlug = "";
    activeMusicVenueSector = 0;
    setMusicVenuesFiltersOpen(false);
    startHarmonyRegistryActivation();
    showMusicVenuesBrowser();
    musicVenuesList.scrollTop = 0;
    musicVenuesIndex.querySelector("#music-venues-archive-title")?.focus({ preventScroll: true });
  });
  musicVenuesSectorSteps?.forEach(button => {
    button.addEventListener("click", () => moveMusicVenueSector(Number(button.dataset.musicVenuesSectorStep)));
  });
  harmonyVenueProjection?.querySelector("[data-harmony-back-to-beacons]")?.addEventListener("click", () => closeMusicVenueProjection(true));
  harmonyEnterVenue?.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!musicVenueProjection) return;
    event.preventDefault();
    navigateToMusicVenueDetail(musicVenueProjection.venue);
  });
  reducedMotion.addEventListener("change", () => {
    if (!reducedMotion.matches) return;
    harmonyVenuePassage?.finishImmediately();
    musicVenueSectorTransition?.finishImmediately();
    musicVenueProjection?.finishImmediately();
    settleHarmonyFilterMotion();
  });
  musicVenuesList?.addEventListener("scroll", scheduleMusicVenueConnectors, { passive: true });
  harmonyFilterSigil?.addEventListener("click", () => setMusicVenuesFiltersOpen(!areMusicVenuesFiltersOpen(), true));
  musicVenuesTools?.querySelector("[data-harmony-filter-close]")?.addEventListener("click", () => setMusicVenuesFiltersOpen(false, true));
  musicVenuesIndex?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !areMusicVenuesFiltersOpen() || musicVenueProjection) return;
    event.preventDefault();
    event.stopPropagation();
    setMusicVenuesFiltersOpen(false, true);
  });
  document.addEventListener("click", (event) => {
    if (!event.detail || !areMusicVenuesFiltersOpen() || harmonyVenuePassage || musicVenueProjection || harmonyRegistryActivation
        || shell?.dataset.shellRoute !== "music-venues" || getRouteFromUrl().name !== "music-venues"
        || !musicVenuesIndex?.classList.contains("is-active")) return;
    const target = event.target;
    // Reset may rebuild the controls before this click reaches the document.
    const path = event.composedPath();
    if (!(target instanceof Element) || path.includes(musicVenuesTools) || path.includes(harmonyFilterSigil)
        || target.closest(".music-venue-beacon-link")) return;
    const clickedControl = target.closest("a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]");
    const restoreFocus = !clickedControl && (document.activeElement === document.body || musicVenuesTools.contains(document.activeElement));
    setMusicVenuesFiltersOpen(false, restoreFocus, true);
  });
  if (harmonyEnvironment && musicVenuesIndex && typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(scheduleMusicVenueConnectors);
    observer.observe(harmonyEnvironment);
    observer.observe(musicVenuesIndex);
    observer.observe(musicVenueBeacons);
  }
  initSynchronicityMemories();
  initBandContentTabs();
  if (musicNexusBack) {
    musicNexusBack.addEventListener("click", () => {
      performShellBack();
    });
  }
  if (bandDetailBack) {
    bandDetailBack.addEventListener("click", returnToBandsIndexRoute);
  }
  if (setsArchiveBack) {
    setsArchiveBack.addEventListener("click", returnToBandDetailRoute);
  }
  if (bandDetailViewSets) {
    bandDetailViewSets.addEventListener("click", navigateToBandSetsArchive);
  }
  if (setsFeaturedOpen) {
    setsFeaturedOpen.addEventListener("click", openSelectedSetDetail);
  }
  if (setGalleryBack) {
    setGalleryBack.addEventListener("click", returnToSetsArchiveFromGallery);
  }
  galleryPhotoTiles.forEach((tile) => {
    protectArchiveImage(tile.querySelector(".archive-gallery-image"));
    tile.addEventListener("click", (event) => {
      showLightbox(tile, { analytics: beginArchiveAnalytics(event) });
    });
  });
  galleryViewOptions.forEach((option) => {
    option.addEventListener("click", () => {
      setGalleryViewMode(option.dataset.galleryViewOption);
    });
  });
  if (galleryViewAll) {
    galleryViewAll.addEventListener("click", toggleSetGalleryPhotoRange);
  }
  if (lightboxBack) {
    lightboxBack.addEventListener("click", returnToSetGalleryFromLightbox);
  }
  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", (event) => {
      setLightboxControlsHidden(false);
      setLightboxActivePhoto(activeLightboxIndex - 1, { analytics: beginArchiveAnalytics(event, "previous") });
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener("click", (event) => {
      setLightboxControlsHidden(false);
      setLightboxActivePhoto(activeLightboxIndex + 1, { analytics: beginArchiveAnalytics(event, "next") });
    });
  }
  if (lightboxImage) {
    protectArchiveImage(lightboxImage);
    lightboxImage.addEventListener("load", handleLightboxImageLoad);
    lightboxImage.addEventListener("error", handleLightboxImageError);
    setLightboxImageStatus(lightboxImage.complete && lightboxImage.naturalWidth > 0 ? "loaded" : "loading");
  }
  if (lightboxPhoto) {
    lightboxPhoto.addEventListener("click", (event) => {
      if (lightboxGestureSuppressClick) {
        lightboxGestureSuppressClick = false;
        return;
      }
      if (event.target === lightboxPhoto) {
        returnToSetGalleryFromLightbox();
      }
    });
    if (window.PointerEvent) {
      lightboxPhoto.addEventListener("pointerdown", handleLightboxSwipeStart);
      lightboxPhoto.addEventListener("pointermove", handleLightboxSwipeMove, { passive: false });
      lightboxPhoto.addEventListener("pointerup", handleLightboxSwipeEnd);
      lightboxPhoto.addEventListener("pointercancel", handleLightboxSwipeCancel);
    }
  }
  if (lightboxInfoToggle) {
    lightboxInfoToggle.addEventListener("click", () => {
      setLightboxControlsHidden(false);
      const isInfoOpen = Boolean(lightboxScreen && lightboxScreen.classList.contains("is-info-open"));
      setLightboxInfoVisible(!isInfoOpen);
    });
  }
  if (lightboxDrawerClose) {
    lightboxDrawerClose.addEventListener("click", () => {
      setLightboxControlsHidden(false);
      setLightboxInfoVisible(false);
      const focusTarget = lightboxInfoToggle?.hidden ? lightboxBack : lightboxInfoToggle;
      focusTarget?.focus({ preventScroll: true });
    });
  }
  lightboxViewToggles.forEach((button) => {
    button.addEventListener("click", () => {
      setLightboxControlsHidden(false);
      setLightboxThumbnailStripVisible(
        button.dataset.lightboxViewToggle === "thumbs"
          ? !isLightboxThumbnailStripOpen
          : false
      );
    });
  });
  lightboxThumbButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      setLightboxControlsHidden(false);
      setLightboxActivePhoto(Number.parseInt(button.dataset.lightboxThumbIndex || "0", 10), { analytics: beginArchiveAnalytics(event, "thumbnail") });
    });
  });
  if (lightboxFullscreenToggle) {
    lightboxFullscreenToggle.addEventListener("click", () => {
      const nextState = lightboxFullscreenToggle.getAttribute("aria-pressed") !== "true";
      lightboxFullscreenToggle.classList.toggle("is-active", nextState);
      lightboxFullscreenToggle.setAttribute("aria-pressed", String(nextState));
    });
  }
  window.addEventListener("keydown", handleLightboxKeydown);
  if (setDetailClose) {
    setDetailClose.addEventListener("click", closeSelectedSetDetail);
  }
  setsRows.forEach((row) => {
    row.addEventListener("click", (event) => {
      navigateToSetDetail(row, event);
    });
  });
  musicLandingRouteCards.forEach((card) => {
    const navigateToLandingRoute = () => {
      navigateToRoute(card.dataset.musicLandingRoute || routePaths.music);
    };
    card.addEventListener("click", navigateToLandingRoute);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        navigateToLandingRoute();
      }
    });
  });
  musicNexusCards.forEach((card) => {
    card.addEventListener("click", () => {
      const musicSection = card.dataset.musicNexusCard;
      if (musicSection === "bands") {
        navigateToRoute(getBandsRouteUrl("radar"));
        return;
      }
      if (musicSection === "people") {
        navigateToRoute(routePaths.musicPeople);
        return;
      }
      if (musicSection === "shows") {
        navigateToRoute(routePaths.musicShows);
        return;
      }
      if (musicSection === "venues") {
        navigateToRoute(routePaths.musicVenues);
        return;
      }
      const currentRoute = getRouteFromUrl().name;
      if (currentRoute === "music-bands" || currentRoute === "music-people" || currentRoute === "person-detail") {
        navigateToRoute(routePaths.music);
      }
      setMusicNexusContext(musicSection);
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        moveMusicNexusSelection(1);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        moveMusicNexusSelection(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        const firstCard = musicNexusCards[0];
        if (firstCard) {
          setMusicNexusContext(firstCard.dataset.musicNexusCard, true);
        }
      } else if (event.key === "End") {
        event.preventDefault();
        const lastCard = musicNexusCards[musicNexusCards.length - 1];
        if (lastCard) {
          setMusicNexusContext(lastCard.dataset.musicNexusCard, true);
        }
      }
    });
  });
  bandsViewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setBandsView(button.dataset.bandsViewTarget, true, { shouldRoute: true });
    });
  });
  if (bandsSearchInput) {
    bandsSearchInput.addEventListener("input", (event) => {
      setBandsSearchTerm(event.currentTarget.value, event);
    });
  }
  bandsSearchChips.forEach((chip) => {
    chip.addEventListener("click", (event) => {
      const analyticsBefore = beginMusicArchiveControl(event, "bands");
      setBandsSearchTerm(chip.dataset.bandsSearchTerm || "");
      setBandsView("search", true, { shouldRoute: true });
      reportMusicArchiveControl(event, "bands", analyticsBefore, "search");
    });
  });
  bandsFilterSelects.forEach((select) => {
    select.addEventListener("change", (event) => {
      setBandsFilterValue(event.currentTarget.dataset.bandsFilter, event.currentTarget.value, event);
    });
  });
  bandsFilterResetButtons.forEach((button) => {
    button.addEventListener("click", clearBandsPanelFilters);
  });
  if (bandsBackRadar) {
    bandsBackRadar.addEventListener("click", returnToBandsRadar);
  }
  hydrateSetRouteMetadata();
  setBandsView("radar");
}

let musicSourceResume=null;
function captureMusicVenueEventsState(view) {
  if (view?.context !== v3RouteContext) return {};
  const years = [...view.screen.querySelectorAll("[data-venue-events-year]")];
  return {
    years: years.length ? years.filter(group => group.open).map(group => group.dataset.venueEventsYear)
      : view.expanded ? [...view.expanded] : null,
    limits: [...view.limits], selected: view.selected,
  };
}
function captureMusicResumeState(route) {
  if (route.name === "music-people") return { query: activeMusicPeopleSearch, letter: activeMusicPeopleLetterFilter,
    category: activeMusicPeopleCategoryFilter, instrument: activeMusicPeopleInstrumentFilter, mode: musicPeoplePresentationMode,
    positions: { ...musicPeoplePresentationScroll }, focus: document.activeElement?.id || "" };

  if (route.name === "music-venues") return {
    browsing: musicVenuesIndex.classList.contains("is-active"),
    search: activeMusicVenueSearch,
    state: activeMusicVenueStateFilter,
    sort: activeMusicVenueSort,
    sector: activeMusicVenueSector,
    filtersOpen: areMusicVenuesFiltersOpen(),
    inspectedVenue: inspectedMusicVenueSlug,
  };
  if (route.name === "music-venue-events") return captureMusicVenueEventsState(musicVenueEventsView);
  if (route.name === "music-venue-detail") {
    rememberMusicVenueTabScroll();
    return {
      venueTab: venueDetail.dataset.venueArchiveActive,
      tabScrolls: Object.fromEntries(musicVenueTabScrolls),
      focusedTab: document.activeElement?.dataset.venueArchiveTab,
      events: captureMusicVenueEventsState(musicVenueDossierEventsView),
      regionFocus: document.activeElement === musicVenueRegionView?.card || musicVenueRegionView?.panel?.contains(document.activeElement),
      regionMap: musicVenueRegionView?.context === v3RouteContext && musicVenueRegionView.coordinates
        ? { ...getMusicVenueRegionCamera(musicVenueRegionView), home: musicVenueRegionView.coordinates } : null,
      artistLink: document.activeElement?.closest("[data-venue-artists-panel] a")?.getAttribute("href") || "",
      artists: { ...getMusicVenueArchivePanel("artists")._venueArtistState },
      communityOpen: [...getMusicVenueArchivePanel("community").querySelectorAll("details[open][data-venue-memory-id]")]
        .map(memory => memory.dataset.venueMemoryId).slice(0, 100),
    };
  }
  if(route.name==='person-detail'){
    const ui={more:[...personDetail.querySelectorAll('.person-legacy-show')].filter(group=>group._personGalleryState?.revealed).map(group=>group.dataset.personLegacyShow).slice(0,100),connections:[...personDetail.querySelectorAll('details[open][data-person-connection]')].map(node=>node.dataset.personConnection),photoFocus:captureMusicPersonPhotoFocusState(),focus:personPhotoFocusSession?.trigger?.id || document.activeElement?.id || '',expanded:[...personDetail.querySelectorAll('.person-show-card.is-expanded')]
    .map(card=>card.dataset.personShowId+'|'+card.dataset.personShowAlbumId).slice(0,100)};
    return fitMusicPersonSourceGeometrySnapshot(ui);
  }
  if(route.name==='show-detail'){
    const card=showDetail.querySelector('.show-set-carousel-slide.is-active .show-set-card');
    return {albumRoute:card?.dataset.showAlbumRoute || '',billBand:card?.dataset.bandId || '',focus:document.activeElement?.id || ''};
  }
  if(route.name==='sets-archive')return {selectedSet:activeSetRow?.dataset.setCode || ''};

  if(route.name==='set-detail')return captureSetDossierState();
  if(route.name==='music-shows')return {query:activeMusicShowsSearch,year:activeMusicShowsYearFilter,state:activeMusicShowsStateFilter,venue:activeMusicShowsVenueFilter,
    focus:synchronicityArchiveDrawer?.canonicalOrigin?.focus || document.activeElement?.id || '',
    selectedShow:synchronicityArchiveDrawer?.canonicalOrigin ? '' : synchronicityMemoriesSession?.selection?.id || '',fromTimeline:!synchronicityArchiveDrawer?.canonicalOrigin && synchronicityMemoriesSession?.selection?.fromTimeline === true,
    billBand:synchronicityMemoriesSession?.selection?.bill?.element.querySelector('.show-set-carousel-slide.is-active .show-set-card')?.dataset.bandId || '',
    drawerOpen:synchronicityArchiveDrawer?.open === true,drawerExpanded:synchronicityArchiveDrawer?.expanded === true,
    drawerScroll:synchronicityArchiveDrawer?.scrollTop || 0,years:synchronicityTimeline.expanded ? [...synchronicityTimeline.expanded] : null};
  if(route.name==='music')return {pillar:document.querySelector('[data-selected-destination]')?.dataset.selectedDestination || ''};
  if(route.name==='band-detail')return {personnel:bandDetail.querySelector('.band-personnel')?.dataset.personnelSelection,bandTab:bandContentState.transition?.target || bandContentState.active,capturedIndex:bandCapturedSetsSession?.selected || 0,capturedSetCode:bandCapturedSetsSession?.rows[bandCapturedSetsSession.selected]?.setCode || ''};
  return {letter:activeBandsFilterLetter,region:activeBandsRegionFilter,status:activeBandsStatusFilter,query:bandsSearchTerm,selected:musicSourceResume?.selected || musicBandsIndex.querySelector('.rhythm-source-row.is-active')?.dataset.bandId,count:musicSourceResume?.count || musicBandsIndex.querySelector('[data-rhythm-source-list]')?.children.length || 24,sourceScroll:musicSourceResume?.sourceScroll ?? musicBandsIndex.querySelector('[data-rhythm-rolodex]')?.scrollTop ?? 0};
}
function seedMusicResumeState(route,ui) {
  if (route.name === "music-people") {
    activeMusicPeopleSearch = v3Text(ui.query); activeMusicPeopleLetterFilter = v3Text(ui.letter);
    activeMusicPeopleCategoryFilter = v3Text(ui.category); activeMusicPeopleInstrumentFilter = v3Text(ui.instrument);
    musicPeoplePresentationMode = ui.mode === "directory" ? "directory" : "score";
    if (ui.positions) { musicPeoplePresentationScroll.score = v3Number(ui.positions.score); musicPeoplePresentationScroll.directory = v3Number(ui.positions.directory); }
    return;
  }

  if (route.name === "music-venues") {
    activeMusicVenueSearch = v3Text(ui.search);
    activeMusicVenueStateFilter = normalizeMusicVenueState(ui.state);
    activeMusicVenueSort = musicVenueSortOptions.some(option => option.value === ui.sort) ? ui.sort : "az";
    activeMusicVenueSector = Math.floor(v3Number(ui.sector));
    inspectedMusicVenueSlug = normalizeMusicVenueSlugValue(ui.inspectedVenue);
    setMusicVenuesFiltersOpen(ui.filtersOpen === true);
    return;
  }
  if(route.name==='music-shows'){
    activeMusicShowsSearch=v3Text(ui.query);activeMusicShowsYearFilter=v3Text(ui.year);activeMusicShowsStateFilter=v3Text(ui.state);activeMusicShowsVenueFilter=v3Text(ui.venue);
    if(Array.isArray(ui.years))synchronicityTimeline.expanded=new Set(ui.years.filter(year=>/^(?:[0-9]{4}|unknown)$/.test(year)).slice(0,150));return;
  }
  if(route.name!=='music-bands')return;
  musicSourceResume={entry:v3RouteContext.entry,selected:v3Text(ui.selected),count:v3Number(ui.count,24,10000),sourceScroll:v3Number(ui.sourceScroll)};
  activeBandsFilterLetter=/^(?:[A-Z#]|0-9)$/.test(v3Text(ui.letter))?ui.letter:"";activeBandsRegionFilter=["local","regional","national","international"].includes(ui.region)?ui.region:"";activeBandsStatusFilter=["complete","partial","needs"].includes(ui.status)?ui.status:"";bandsSearchTerm=v3Text(ui.query);
}
function settleMusicResumeLanding() {
  const landing=document.querySelector('[data-zhento-landing]') || musicNexusShell;
  landing?.getAnimations({ subtree: true }).forEach(animation => {
    if (!(animation instanceof CSSAnimation) || animation.effect?.getTiming().iterations === Infinity) return;
    // Replay the planet identity while the rest of the landing restores in place.
    if (animation.effect?.target?.closest(".zhento-identity")) return;
    try { animation.finish(); } catch {}
  });
}
function restoreMusicResumeState(route,ui) {
  if (route.name === "music-people") {
    if (musicPeopleIndexRequest || ["idle", "loading"].includes(musicPeopleIndexDataState)) return false;
    if (!musicPeopleList?.clientHeight || !musicPeopleIndex.classList.contains("is-active")
      || musicPeopleList.closest('[hidden], [inert], [aria-hidden="true"]')
      || document.documentElement.hasAttribute("data-v3-booting")
      || getComputedStyle(musicPeopleList).visibility === "hidden") return false;
    const focus = document.getElementById(v3Text(ui.focus));
    if (focus && musicPeopleList.contains(focus)) {
      if (focus.closest('[hidden], [inert], [aria-hidden="true"]') || focus.disabled) return false;
      focus.focus({ preventScroll: true });
      if (document.activeElement !== focus) return false;
    }
    return true;
  }

  if (route.name === "music-venues") {
    if (!ui.browsing) return true;
    if (musicVenuesRequest || (musicVenueSortUsesShows() && musicShowsSetsRequest)) return false;
    const slug = normalizeMusicVenueSlugValue(ui.inspectedVenue);
    if (slug) focusMusicVenueBeacon(slug);
    return true;
  }
  if (route.name === "music-venue-events") {
    const view = musicVenueEventsView;
    if (view?.context !== v3RouteContext || !view.ready) return false;
    if (view.selected) [...view.screen.querySelectorAll("a[href]")]
      .find(link => link.getAttribute("href") === view.selected)?.focus({ preventScroll: true });
    return true;
  }
  if (route.name === "music-venue-detail") {
    if (musicVenuesRequest || musicVenuesDataState === "loading") return false;
    if (venueDetail.classList.contains("is-missing")) return true;
    const tab = getMusicVenueSavedTab(ui);
    const button = getMusicVenueArchiveTab(tab);
    let focus = ui.focusedTab === tab ? button : null;
    if (tab === "events") {
      const view = musicVenueDossierEventsView;
      if (view?.context !== v3RouteContext || !view.ready) return false;
      if (view.selected) focus = [...view.screen.querySelectorAll("a[href]")]
        .find(link => link.getAttribute("href") === view.selected) || focus;
      if (ui.eventsLink) focus = button;
    } else if (tab === "artists") {
      if (musicShowsSetsRequest || musicShowsSetsDataState === "loading") return false;
      if (ui.artistLink) focus = [...getMusicVenueArchivePanel(tab).querySelectorAll("a[href]")]
        .find(link => link.getAttribute("href") === ui.artistLink) || focus;
    } else if (tab === "highlights" && musicVenuePhotoHighlightsStates.get(activeMusicVenuePhotoHighlightsKey)?.request) {
      return false;
    } else if (tab === "map" && ui.regionFocus) {
      focus = button;
    }
    restoreMusicVenueTabScroll();
    if (pendingMusicVenueTabScroll === tab) return false;
    restoreMusicVenueArchiveFocus(focus);
    return true;
  }
  if(['person-detail','show-detail','sets-archive'].includes(route.name)){
    const pending=state=>['idle','loading'].includes(state);
    // Legacy Sets can expose fallback rows while the shared Shows request is still pending.
    if(musicShowsSetsRequest)return false;
    if(route.name==='person-detail'){
      if(pending(musicPeopleIndexDataState)||pending(musicBandsIndex.dataset.bandsDataState)||pending(musicShowsSetsDataState)||musicPersonDetailArchiveRequests.has(normalizeMusicPersonId(route.personId)))return false;
      if (!personDetail.isConnected || !personDetail.clientHeight
        || personDetail.closest('[hidden], [inert], [aria-hidden="true"]')
        || document.documentElement.hasAttribute("data-v3-booting")
        || getComputedStyle(personDetail).visibility === "hidden") return false;
      if(Array.isArray(ui.connections))personDetail.querySelectorAll('details[data-person-connection]').forEach(node=>node.open=ui.connections.includes(node.dataset.personConnection));
      if(Array.isArray(ui.expanded)){
        const expanded=new Set(ui.expanded.filter(key=>typeof key==='string'&&key.length<=300).slice(0,100));
        personDetail.querySelectorAll('.person-legacy-show').forEach(group=>{
          const open=[...group.querySelectorAll('.person-show-card')].some(card=>expanded.has(card.dataset.personShowId+'|'+card.dataset.personShowAlbumId));
          setMusicPersonLegacyShowExpanded(group,open,null,{immediate:true});
        });
      }
      if (Array.isArray(ui.more)) {
        const shown = new Set(ui.more.filter(value => typeof value === "string").slice(0,100));
        for (const group of personDetail.querySelectorAll(".person-legacy-show")) {
          const state = getMusicPersonLegacyGalleryState(group);
          if (shown.has(group.dataset.personLegacyShow) && !state.revealed && !state.error) showMoreMusicPersonLegacyPhotos(group, { restore: true });
          else if (!shown.has(group.dataset.personLegacyShow)) { state.revealed = false; renderMusicPersonLegacyPreview(group); }
          if (state.request) return false;
        }
      }
      if (typeof ui.open === "boolean" || ui.photoFocus) {
        const open = typeof ui.open === "boolean" ? ui.open : !!ui.photoFocus?.open;
        if (!restoreMusicPersonPhotoFocusHistory(open, ui)) return false;
        if (open) return true;
      }
      const focus = document.getElementById(v3Text(ui.focus));
      if (focus && personDetail.contains(focus)) {
        if (focus.closest('[hidden], [inert], [aria-hidden="true"]') || focus.disabled) return false;
        focus.focus({ preventScroll: true });
        if (document.activeElement !== focus) return false;
      }
    }else if(route.name==='show-detail'){
      if(pending(musicShowsSetsDataState))return false;
      const cards=[...showDetail.querySelectorAll('.show-set-carousel-slide .show-set-card')];
      const band=v3Text(ui.billBand);
      const album=v3Text(ui.albumRoute);
      const index=cards.findIndex(card=>band ? card.dataset.bandId===band : album && card.dataset.showAlbumRoute===album);
      if(index>=0)showDetail.querySelectorAll('.show-detail-bill-dots button')[index]?.click();
      const focus = document.getElementById(v3Text(ui.focus));
      if (focus && showDetail.contains(focus)) {
        if (focus.closest('[hidden],[inert],[aria-hidden="true"]') || document.documentElement.hasAttribute("data-v3-booting") || getComputedStyle(focus).visibility === "hidden") return false;
        focus.focus({ preventScroll: true }); if (document.activeElement !== focus) return false;
      }
    }else{
      if(pending(musicShowsSetsDataState)||pending(musicBandsIndex.dataset.bandsDataState))return false;
      const row=getSetsRows().find(row=>row.dataset.setCode===normalizeSetCode(v3Text(ui.selectedSet)));
      if(row)updateSetsFeaturedFromRow(row);
    }
    return true;
  }

  if(route.name==='set-detail')return restoreSetDossierState(ui);
  if(route.name==='music-shows'){
    if(!musicShowsSetsLoaded){
      // A restored local drawer must still expose the existing loading/error UI.
      if(getShellLocalDrilldown()?.open && (!ui.selectedShow || musicShowsSetsDataState==='error'))
        return synchronicityArchiveDrawer?.restoreLocalHistory?.(true,{...ui,selectedShow:''},true) === true;
      return musicShowsSetsDataState==='error';
    }
    if (ui.selectedShow || ui.drawerOpen) {
      if (synchronicityArchiveDrawer?.restoreSetReturn?.(ui) !== true) return false;
    }
    if (ui.focus) {
      const focus = document.getElementById(v3Text(ui.focus));
      if (!focus || focus.closest('[hidden],[inert],[aria-hidden="true"]') || document.documentElement.hasAttribute("data-v3-booting") || getComputedStyle(focus).visibility === "hidden") return false;
      focus.focus({ preventScroll: true }); if (document.activeElement !== focus) return false;
    }
    return true;
  }
  if(route.name==='music'){
    settleMusicResumeLanding();
    const button=[...document.querySelectorAll('[data-zhento-destination]')].find(node=>node.dataset.zhentoDestination===v3Text(ui.pillar));
    if(button){button.inert=false;button.click();}return true;
  }
  if(route.name==='music-bands')return !['loading','idle'].includes(musicBandsIndex.dataset.bandsDataState);
  if(route.name==='band-detail'){
    if(!musicBandsIndexLoaded)return musicBandsIndex.dataset.bandsDataState==='error';
    if(!findBandById(route.bandId))return true;
    if(['logo','info','statistics','personnel','sets'].includes(ui.bandTab)){
      bandContentState.active=ui.bandTab;renderBandContentSelection();
      if(ui.bandTab==='personnel')requestBandPersonnelLinks();
    }
    return musicShowsSetsLoaded || musicShowsSetsDataState==='error';
  }
  return true;
}
