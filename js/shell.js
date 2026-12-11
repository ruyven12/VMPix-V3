/* =========================================================
   VMPix V3 shell.
   Universal shell behavior, transitions, module state, and event wiring.
   Extracted from the original single-file shell; keep this pass mechanical.
   ========================================================= */

function setCurrentView(viewName) {
  if (currentView) {
    currentView.textContent = viewName;
  }
  if (typeof setPortfolioEngineHudCurrentViewDetail === "function") {
    setPortfolioEngineHudCurrentViewDetail("");
  }
  const route = getRouteFromUrl();
  if (usesLegacyEngineCoverage(route) && route.name !== "music-venues") {
    setPortfolioEngineHudCurrentView(viewName);
  } else if (route.name === "band-detail") {
    setPortfolioEngineHudCurrentView(getBandDetailEngineTitle(route.bandId));
  } else if (route.name === "set-detail") {
    setPortfolioEngineHudCurrentView(viewName);
  }
}

const ROUTE_TITLE_LABELS = {
  home: "Welcome to Voodoo Media V3.0.01",
  portfolio: "The Interactive Portfolio - Voodoo Media V3.0.01",
};

function setDocumentTitle(title) {
  if (title) {
    document.title = title;
  }
}

const PORTFOLIO_WORLD_SELECTION_CONFIG = {
  portfolio: {
    id: "portfolio",
    label: "Interactive Portfolio",
    description: "Select a destination star to begin archive analysis.",
    status: "STANDBY",
    statusType: "standby",
  },
  horizon: {
    id: "horizon",
    label: "The Horizon",
    description: "Explore sunsets, landscapes, travel, and the quieter moments that exist beyond the stage and the ring.",
    status: "COMING SOON",
    statusType: "coming-soon",
  },
  soundtrack: {
    id: "soundtrack",
    label: "The Soundtrack",
    description: "Experience the artists, venues, and performances that shaped the soundtrack of the archive.",
    status: "DECODING",
    statusType: "decoding",
  },
  cosmos: {
    id: "cosmos",
    label: "The Cosmos",
    description: "Discover the creative universe where ideas, concepts, and the archive itself continue to evolve.",
    status: "COMING SOON",
    statusType: "coming-soon",
  },
  battleground: {
    id: "battleground",
    label: "The Battleground",
    eyebrow: "Planet Daiion",
    description: "Enter Daïion — a once-prosperous world transformed by conflict, where remnants of its past and the energy that shaped its fate surround the real matches, moments, champions, and photographs of the Wrestling Archive.",
    status: "Coordinates Locked",
    statusType: "decoding",
  },
  wild: {
    id: "wild",
    label: "The Wild",
    description: "Venture into the unexpected with wildlife, nature, and the untamed side of the archive.",
    status: "COMING SOON",
    statusType: "coming-soon",
  },
  story: {
    id: "story",
    label: "Undiscovered",
    description: "",
    status: "COMING SOON",
    statusType: "coming-soon",
  },
  trajectory: {
    id: "trajectory",
    label: "Gaming",
    description: "Journey through the generations of gaming content from retro to new-age. This will be a work in progress soon.",
    status: "COMING SOON",
    statusType: "coming-soon",
  },
  comms: {
    id: "comms",
    label: "Undiscovered",
    description: "",
    status: "INFORMATION",
    statusType: "information",
  },
};
const PORTFOLIO_GATEWAY_WORLD_CONFIG = {
  horizon: {
    route: "",
    background: "horizon",
    isRouteable: false,
  },
  soundtrack: {
    route: routePaths.music,
    background: "soundtrack",
    backgroundSrc: "/assets/media/background/zhento-main.png",
    isRouteable: true,
  },
  cosmos: {
    route: "",
    background: "cosmos",
    isRouteable: false,
  },
  battleground: {
    route: routePaths.wrestling,
    background: "battleground",
    backgroundSrc: "/assets/media/background/battleground-main.png",
    isRouteable: true,
  },
  wild: {
    route: "",
    background: "wild",
    isRouteable: false,
  },
};

const portfolioEngine = document.querySelector("[data-portfolio-engine]");
const portfolioEngineCurrentView = document.querySelector("[data-portfolio-engine-current-view]");
const portfolioEngineLightningOverlay = portfolioEngine?.querySelector(".engine-lightning-overlay") || null;
const portfolioEngineLightningMainPaths = portfolioEngineLightningOverlay
  ? Array.from(portfolioEngineLightningOverlay.querySelectorAll(".engine-lightning-main"))
  : [];
const portfolioEngineLightningMainPath = portfolioEngineLightningOverlay?.querySelector(".engine-lightning-main--center") || portfolioEngineLightningMainPaths[0] || null;
const portfolioEngineLightningBranchPaths = portfolioEngineLightningOverlay
  ? Array.from(portfolioEngineLightningOverlay.querySelectorAll(".engine-lightning-branch"))
  : [];
const portfolioBeaconHotspots = Array.from(document.querySelectorAll("[data-portfolio-star]"));
const portfolioEngineScanLine = document.querySelector("[data-portfolio-engine-scan-line]");
const portfolioEngineScanAnchor = document.querySelector(".portfolio-engine-left-core");
const prototypeEngineReturnEmitter = portfolioEngineScanAnchor;
let prototypeEngineReturnControl = null;
const portfolioRightEmitter = document.querySelector(".portfolio-engine-reactor");
const shellMenuPanel = document.querySelector("[data-shell-menu-panel]");
let shellMenuOpen = false;
let shellMenuReturnFocus = null;
let shellMenuPositionActive = false;
let shellMenuPositionFrame = 0;
let shellMenuEngineWait = null;
let shellMenuRouteKey = null;
let shellMenuPreviewPending = false;
const portfolioStarFeedOverlay = document.querySelector("[data-portfolio-star-feed-overlay]");
const portfolioStarFeedStrands = portfolioStarFeedOverlay
  ? Array.from(portfolioStarFeedOverlay.querySelectorAll("[data-portfolio-star-feed-strand]"))
  : [];
const portfolioEngineProjection = document.querySelector("[data-portfolio-engine-projection]");
const portfolioZhentoIdentification = document.querySelector("[data-portfolio-zhento-identification]");
let portfolioZhentoIdentificationGeneration = 0;
let portfolioZhentoIdentificationIgnition = Promise.resolve(false);
const portfolioZhentoBriefing = document.querySelector("[data-portfolio-zhento-briefing]");
const portfolioZhentoBriefingDescription = portfolioZhentoBriefing?.querySelector(".portfolio-zhento-briefing__description")?.textContent || "";
const portfolioWorldGateway = document.querySelector("[data-portfolio-world-gateway]");
const portfolioGatewayTrigger = document.querySelector("[data-portfolio-world-gateway-trigger]");
const portfolioDestinationIntro = document.querySelector("[data-portfolio-destination-intro]");
const portfolioBranding = document.querySelector("[data-portfolio-branding]");
let portfolioBrandingGeneration = 0;
const portfolioEngineProjectionTitle = document.querySelector("[data-portfolio-projection-title]");
const portfolioEngineProjectionDescription = document.querySelector("[data-portfolio-projection-description]");
const portfolioEngineProjectionStatus = document.querySelector("[data-portfolio-projection-status]");
const PORTFOLIO_ENGINE_SCAN_DURATION_MS = 1320;
const PORTFOLIO_ENGINE_PROJECTION_DELAY_MS = 820;
const PORTFOLIO_ENGINE_PROJECTION_RETRACT_MS = 260;
const PORTFOLIO_ENGINE_GATEWAY_PROJECTION_FADE_MS = 44;
const PORTFOLIO_ENGINE_REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const PORTFOLIO_STAR_FEEDING_DURATION_MS = 180;
const PORTFOLIO_RIGHT_EMITTER_CHARGING_DURATION_MS = 430;
const PORTFOLIO_RIGHT_EMITTER_READY_DURATION_MS = 0;
const PORTFOLIO_GATEWAY_FOCUS_DURATION_MS = 300;
const PORTFOLIO_GATEWAY_REDUCED_FOCUS_DURATION_MS = 180;
const PORTFOLIO_GATEWAY_PULL_DURATION_MS = 420;
const PORTFOLIO_GATEWAY_REDUCED_PULL_DURATION_MS = 180;
const PORTFOLIO_GATEWAY_OPENING_DURATION_MS = 760;
const PORTFOLIO_GATEWAY_REDUCED_OPENING_DURATION_MS = 180;
const PORTFOLIO_GATEWAY_REVEAL_DURATION_MS = 780;
const PORTFOLIO_GATEWAY_REDUCED_REVEAL_DURATION_MS = 180;
const PORTFOLIO_GATEWAY_ARRIVAL_DURATION_MS = 960;
const PORTFOLIO_GATEWAY_REDUCED_ARRIVAL_DURATION_MS = 120;
const ENGINE_LIGHTNING_BASE_Y = 12;
const ENGINE_LIGHTNING_MIN_DELAY_MS = 96;
const ENGINE_LIGHTNING_MAX_DELAY_MS = 146;
const ENGINE_LIGHTNING_MAIN_SEGMENT_COUNT = 30;
const ENGINE_LIGHTNING_PRIMARY_BOLTS = [
  { yOffset: -2.05, amplitudeScale: 0.66, harmonicOffset: 0.62 },
  { yOffset: 2.05, amplitudeScale: 0.66, harmonicOffset: -0.62 },
  { yOffset: 0, amplitudeScale: 1, harmonicOffset: 0 },
];
const ENGINE_LIGHTNING_CENTER_BOLT_INDEX = 2;
const ENGINE_LIGHTNING_BRANCH_MIN_COUNT = 8;
const ENGINE_LIGHTNING_BRANCH_MAX_COUNT = 12;
const ENGINE_LIGHTNING_MAIN_EASE_MS = 86;
const ENGINE_LIGHTNING_BRANCH_EASE_MS = 74;
let portfolioEngineScanTimer = 0;
let portfolioEngineScanFrame = 0;
let portfolioEngineScanTarget = null;
let portfolioEngineProjectionTimer = 0;
let portfolioEngineProjectionRetractTimer = 0;
let portfolioEngineProjectionGatewayFade = null;
let portfolioStarFeedingTimer = 0;
let portfolioRightEmitterChargingTimer = 0;
let portfolioRightEmitterReadyTimer = 0;
let portfolioGatewayPhaseTimer = 0;
let portfolioGatewayRouteHandoffTimer = 0;
let portfolioGatewayGeneration = 0;
let portfolioStarFeedAnimationCycle = 0;
let portfolioEngineLightningTimer = 0;
let portfolioEngineLightningFrame = 0;
let portfolioEngineLightningBranchPolarity = 0;
let portfolioEngineLightningMainPointSets = [];
let portfolioEngineLightningMainTargetPointSets = [];
let portfolioEngineLightningBranchPointSets = [];
let portfolioEngineLightningBranchTargetPointSets = [];
let portfolioEngineLightningBranchOpacityValues = [];
let portfolioEngineLightningBranchTargetOpacityValues = [];
let portfolioEngineLightningBranchDirections = [];
let portfolioEngineLightningLastFrameAt = 0;
let portfolioEngineLightningNextTargetAt = 0;

function getPortfolioWorldSelectionConfig(worldName) {
  return PORTFOLIO_WORLD_SELECTION_CONFIG[worldName] || PORTFOLIO_WORLD_SELECTION_CONFIG.portfolio;
}

function getPortfolioGatewayConfig(worldName) {
  return PORTFOLIO_GATEWAY_WORLD_CONFIG[worldName] || null;
}

function getPortfolioGatewayRoute(worldName) {
  const config = getPortfolioGatewayConfig(worldName);
  return config?.route || "";
}

function getPortfolioGatewayBackgroundSrc(worldName) {
  const config = getPortfolioGatewayConfig(worldName);
  return config?.backgroundSrc || "";
}

function applyPortfolioGatewayWorldBackground(worldName) {
  if (!portfolioWorldGateway) {
    return;
  }

  const backgroundSrc = getPortfolioGatewayBackgroundSrc(worldName);
  if (backgroundSrc) {
    portfolioWorldGateway.style.setProperty("--portfolio-gateway-world-image", `url("${backgroundSrc}")`);
    return;
  }

  portfolioWorldGateway.style.removeProperty("--portfolio-gateway-world-image");
}

function clearPortfolioGatewayWorldBackground() {
  portfolioWorldGateway?.style.removeProperty("--portfolio-gateway-world-image");
}

const PORTFOLIO_GATEWAY_SETTLED_SHELL_PROPERTIES = [
  ["--portfolio-gateway-reveal-radius-vmax", "96"],
  ["--portfolio-gateway-destination-opacity", "1"],
  ["--portfolio-gateway-destination-scale", "1"],
  ["--portfolio-gateway-portfolio-opacity", "0"],
  ["--portfolio-gateway-signal-opacity", "0"],
  ["--portfolio-gateway-rim-opacity", "0"],
];

function getPortfolioGatewaySettledFrameElements() {
  if (!portfolioWorldGateway) {
    return [];
  }

  return [
    portfolioWorldGateway,
    ...portfolioWorldGateway.querySelectorAll(".portfolio-world-gateway-background, .portfolio-world-gateway-ring"),
  ];
}

function applyPortfolioGatewaySettledFrame({ commitLayout = true, settleLegacyProperties = true } = {}) {
  if (!shell || !portfolioWorldGateway) {
    return;
  }

  // The modern animated exchange owns local planes; avoid invalidating every descendant with legacy inherited values.
  if (settleLegacyProperties) PORTFOLIO_GATEWAY_SETTLED_SHELL_PROPERTIES.forEach(([propertyName, propertyValue]) => {
    shell.style.setProperty(propertyName, propertyValue);
  });
  portfolioWorldGateway.style.setProperty("--portfolio-gateway-reveal-radius", "var(--portfolio-gateway-reveal-full-radius)");
  portfolioWorldGateway.style.visibility = "visible";
  portfolioWorldGateway.style.opacity = "1";
  portfolioWorldGateway.style.backgroundImage = "var(--portfolio-gateway-world-image, var(--portfolio-gateway-world-fallback))";
  portfolioWorldGateway.style.backgroundPosition = "center";
  portfolioWorldGateway.style.backgroundRepeat = "no-repeat";
  portfolioWorldGateway.style.backgroundSize = "cover";
  portfolioWorldGateway.style.transform = "translateZ(0) scale3d(1, 1, 1)";
  portfolioWorldGateway.style.transition = "none";

  getPortfolioGatewaySettledFrameElements().slice(1).forEach((element) => {
    element.style.visibility = "hidden";
    element.style.opacity = "0";
    element.style.transform = "translateZ(0) scale3d(1, 1, 1)";
    element.style.transition = "none";
  });
  // Direct arrivals commit immediately; animated promotion batches these writes under the wave.
  if (commitLayout) portfolioWorldGateway.getBoundingClientRect();
}

function clearPortfolioGatewaySettledFrame() {
  if (shell) {
    PORTFOLIO_GATEWAY_SETTLED_SHELL_PROPERTIES.forEach(([propertyName]) => {
      shell.style.removeProperty(propertyName);
    });
  }

  if (portfolioWorldGateway) {
    portfolioWorldGateway.style.removeProperty("--portfolio-gateway-reveal-radius");
  }

  getPortfolioGatewaySettledFrameElements().forEach((element) => {
    element.style.removeProperty("visibility");
    element.style.removeProperty("opacity");
    element.style.removeProperty("background-image");
    element.style.removeProperty("background-position");
    element.style.removeProperty("background-repeat");
    element.style.removeProperty("background-size");
    element.style.removeProperty("transform");
    element.style.removeProperty("transition");
  });
}
function isPortfolioGatewayWorldRouteable(worldName) {
  const config = getPortfolioGatewayConfig(worldName);
  return Boolean(config?.isRouteable && config.route);
}

function getPortfolioGatewayActiveWorld() {
  return shell?.dataset.activeWorld || "portfolio";
}

function isPortfolioGatewayActive() {
  return Boolean(
    shell?.classList.contains("is-portfolio-world-gateway-active") ||
    (shell?.dataset.portfolioGatewayState && shell.dataset.portfolioGatewayState !== "idle")
  );
}

function clearPortfolioGatewayPhaseTimer() {
  window.clearTimeout(portfolioGatewayPhaseTimer);
  portfolioGatewayPhaseTimer = 0;
}

function isPortfolioGatewayPhaseCurrent(state, worldName, route) {
  return Boolean(
    shell &&
    window.location.pathname === routePaths.portfolio &&
    shell.dataset.portfolioGatewayState === state &&
    shell.dataset.portfolioGatewayWorld === worldName &&
    shell.dataset.portfolioGatewayRoute === route &&
    shell.classList.contains("is-portfolio-world-gateway-active")
  );
}

function clearPortfolioGatewayRouteHandoffTimer() {
  window.clearTimeout(portfolioGatewayRouteHandoffTimer);
  portfolioGatewayRouteHandoffTimer = 0;
}

function getPortfolioGatewayRouteHandoffTarget(worldName = shell?.dataset.portfolioGatewayWorld) {
  return worldName === "soundtrack" ? routePaths.music : routePaths.wrestling || "/wrestling";
}

function isPortfolioGatewayRouteHandoffReady(worldName) {
  const gatewayWorld = shell?.dataset.portfolioGatewayWorld || worldName || getPortfolioGatewayActiveWorld();
  return Boolean(
    shell &&
    (gatewayWorld === "battleground" || gatewayWorld === "soundtrack") &&
    shell.dataset.portfolioGatewayState === "filling-screen" &&
    shell.classList.contains("is-portfolio-world-gateway-active") &&
    shell.classList.contains("is-portfolio-world-arrived")
  );
}

function updatePortfolioGatewayRouteHandoffUrl(targetUrl, method = "push") {
  const handoffState = {
    fromPortfolioGateway: true,
    portfolioGatewayWorld: shell?.dataset.portfolioGatewayWorld || "battleground",
  };

  if (method === "replace" && typeof replaceRouteUrl === "function") {
    replaceRouteUrl(targetUrl, handoffState);
    return;
  }

  if (method === "push" && typeof pushRouteUrl === "function") {
    pushRouteUrl(targetUrl, handoffState);
    return;
  }

  const historyMethod = method === "replace" ? "replaceState" : "pushState";
  if (!window.history || typeof window.history[historyMethod] !== "function") {
    return;
  }

  window.history[historyMethod]({ ...handoffState, route: targetUrl }, "", targetUrl);
}


function initDaiionArchiveStatsAfterGatewayHandoff() {
  if (window.location.pathname !== getPortfolioGatewayRouteHandoffTarget() || typeof initDaiionArchiveStatsPanel !== "function") {
    return;
  }

  const animationStartedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  initDaiionArchiveStatsPanel({ animationStartedAt });
  resetDaiionInformationSelector();
}

function confirmPortfolioGatewayRouteHandoff(worldName, generation) {
  portfolioGatewayRouteHandoffTimer = 0;
  if (generation !== portfolioGatewayGeneration || window.location.pathname !== getPortfolioGatewayRouteHandoffTarget() || !isPortfolioGatewayRouteHandoffReady(worldName)) {
    return;
  }

  shell.dataset.portfolioGatewayHandoff = "complete";

  if (worldName === "battleground") initDaiionArchiveStatsAfterGatewayHandoff();
}

function handoffPortfolioGatewayRoute(worldName, { confirmationDelay = 320 } = {}) {
  if (!isPortfolioGatewayRouteHandoffReady(worldName)) {
    return;
  }

  const handoffState = shell.dataset.portfolioGatewayHandoff;
  if (handoffState === "pushed" || handoffState === "complete") {
    return;
  }

  const targetUrl = getPortfolioGatewayRouteHandoffTarget();
  if (window.location.pathname !== targetUrl) {
    updatePortfolioGatewayRouteHandoffUrl(targetUrl);
  }

  adoptPersistentWrestlingRoute(getRouteFromUrl(targetUrl), { worldName });
  shell.dataset.portfolioGatewayHandoff = "pushed";
  clearPortfolioGatewayRouteHandoffTimer();
  const generation = portfolioGatewayGeneration;
  if (isPortfolioEngineReducedMotion()) {
    confirmPortfolioGatewayRouteHandoff(worldName, generation);
    return;
  }
  portfolioGatewayRouteHandoffTimer = window.setTimeout(() => {
    confirmPortfolioGatewayRouteHandoff(worldName, generation);
  }, confirmationDelay);
}

function completePortfolioGatewayWorldArrival(worldName, route) {
  portfolioGatewayPhaseTimer = 0;
  if (!isPortfolioGatewayPhaseCurrent("filling-screen", worldName, route)) {
    return;
  }

  shell.classList.add("is-portfolio-world-arrived");
  syncPortfolioGatewayTriggerState();
  handoffPortfolioGatewayRoute(worldName);
}

function queuePortfolioGatewayWorldArrival(worldName, route) {
  clearPortfolioGatewayPhaseTimer();
  const delay = isPortfolioEngineReducedMotion()
    ? PORTFOLIO_GATEWAY_REDUCED_ARRIVAL_DURATION_MS
    : PORTFOLIO_GATEWAY_ARRIVAL_DURATION_MS;
  portfolioGatewayPhaseTimer = window.setTimeout(() => {
    completePortfolioGatewayWorldArrival(worldName, route);
  }, delay);
}

function advancePortfolioGatewayToFillingScreen(worldName, route) {
  portfolioGatewayPhaseTimer = 0;
  if (!isPortfolioGatewayPhaseCurrent("revealing-world", worldName, route)) {
    return;
  }

  shell.dataset.portfolioGatewayState = "filling-screen";
  queuePortfolioGatewayWorldArrival(worldName, route);
  syncPortfolioGatewayTriggerState();
}

function queuePortfolioGatewayFillingScreen(worldName, route) {
  clearPortfolioGatewayPhaseTimer();
  const delay = isPortfolioEngineReducedMotion()
    ? PORTFOLIO_GATEWAY_REDUCED_REVEAL_DURATION_MS
    : PORTFOLIO_GATEWAY_REVEAL_DURATION_MS;
  portfolioGatewayPhaseTimer = window.setTimeout(() => {
    advancePortfolioGatewayToFillingScreen(worldName, route);
  }, delay);
}

function advancePortfolioGatewayToRevealingWorld(worldName, route) {
  portfolioGatewayPhaseTimer = 0;
  if (!isPortfolioGatewayPhaseCurrent("opening-ring", worldName, route)) {
    return;
  }

  shell.dataset.portfolioGatewayState = "revealing-world";
  queuePortfolioGatewayFillingScreen(worldName, route);
  syncPortfolioGatewayTriggerState();
}

function queuePortfolioGatewayRevealingWorld(worldName, route) {
  clearPortfolioGatewayPhaseTimer();
  const delay = isPortfolioEngineReducedMotion()
    ? PORTFOLIO_GATEWAY_REDUCED_OPENING_DURATION_MS
    : PORTFOLIO_GATEWAY_OPENING_DURATION_MS;
  portfolioGatewayPhaseTimer = window.setTimeout(() => {
    advancePortfolioGatewayToRevealingWorld(worldName, route);
  }, delay);
}

function advancePortfolioGatewayToOpeningRing(worldName, route) {
  portfolioGatewayPhaseTimer = 0;
  if (!isPortfolioGatewayPhaseCurrent("pulling-universe", worldName, route)) {
    return;
  }

  shell.dataset.portfolioGatewayState = "opening-ring";
  queuePortfolioGatewayRevealingWorld(worldName, route);
  syncPortfolioGatewayTriggerState();
}

function queuePortfolioGatewayOpeningRing(worldName, route) {
  clearPortfolioGatewayPhaseTimer();
  const delay = isPortfolioEngineReducedMotion()
    ? PORTFOLIO_GATEWAY_REDUCED_PULL_DURATION_MS
    : PORTFOLIO_GATEWAY_PULL_DURATION_MS;
  portfolioGatewayPhaseTimer = window.setTimeout(() => {
    advancePortfolioGatewayToOpeningRing(worldName, route);
  }, delay);
}

function advancePortfolioGatewayToPullingUniverse(worldName, route) {
  portfolioGatewayPhaseTimer = 0;
  if (!isPortfolioGatewayPhaseCurrent("focusing-star", worldName, route)) {
    return;
  }

  shell.dataset.portfolioGatewayState = "pulling-universe";
  queuePortfolioGatewayOpeningRing(worldName, route);
  syncPortfolioGatewayTriggerState();
}

function queuePortfolioGatewayPullingUniverse(worldName, route) {
  clearPortfolioGatewayPhaseTimer();
  const delay = isPortfolioEngineReducedMotion()
    ? PORTFOLIO_GATEWAY_REDUCED_FOCUS_DURATION_MS
    : PORTFOLIO_GATEWAY_FOCUS_DURATION_MS;
  portfolioGatewayPhaseTimer = window.setTimeout(() => {
    advancePortfolioGatewayToPullingUniverse(worldName, route);
  }, delay);
}

function clearPortfolioGatewayState({ transitionAlreadyCancelled = false } = {}) {
  if (!shell) {
    return false;
  }

  const wasDaiion = shell.dataset.portfolioGatewayWorld === "battleground";
  if (!transitionAlreadyCancelled) cancelDaiionGatewayTransition();
  cancelDaiionSelectorMorph();
  setDaiionInformationContext();
  portfolioWorldGateway?.setAttribute("aria-hidden", "true");
  const wasActive = isPortfolioGatewayActive() || shell.classList.contains("is-portfolio-world-arrived");
  portfolioGatewayGeneration += 1;
  shell.style.removeProperty("--portfolio-gateway-cover-radius-vmax");
  clearPortfolioGatewayPhaseTimer();
  clearPortfolioGatewayRouteHandoffTimer();
  clearPortfolioGatewaySettledFrame();
  delete shell.dataset.portfolioGatewayHandoff;
  shell.classList.remove("is-portfolio-world-gateway-active", "is-portfolio-world-arrived");
  shell.dataset.portfolioGatewayWorld = "";
  shell.dataset.portfolioGatewayRoute = "";
  shell.dataset.portfolioGatewayState = "idle";
  clearPortfolioGatewayWorldBackground();
  if (wasDaiion) syncAmbientMotion();
  return wasActive;
}

function primeWrestlingShowsRouteSurface() {
  if (!shell) {
    return;
  }

  shell.dataset.shellRoute = "wrestling-shows";
  shell.dataset.shellActiveTarget = "wrestling";
  shell.dataset.wrestlingShowsRouteHandoff = "active";
  shell.classList.remove("is-portfolio-world-gateway-active", "is-portfolio-world-arrived", "has-portfolio-entry-constellation");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-shows-view");
  clearPortfolioGatewayState();
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
    homeFrame.setAttribute("inert", "");
  }
  if (portfolioWorldGateway) {
    portfolioWorldGateway.style.visibility = "hidden";
    portfolioWorldGateway.style.opacity = "0";
    portfolioWorldGateway.style.transition = "none";
  }
}

function clearPortfolioGatewayFocusState() {
  if (!shell || shell.dataset.portfolioGatewayState !== "focusing-star") {
    return false;
  }

  return clearPortfolioGatewayState();
}

function shouldEnablePortfolioGatewayTrigger() {
  if (!shell || !portfolioGatewayTrigger || window.location.pathname !== routePaths.portfolio || isPortfolioGatewayActive()) {
    return false;
  }

  const activeWorld = getPortfolioGatewayActiveWorld();
  return Boolean(
    shell.dataset.portfolioEngineReady === "true" &&
    shell.dataset.portfolioStarFeedState === "ready" &&
    shell.dataset.portfolioStarFeedSource === activeWorld &&
    isPortfolioGatewayWorldRouteable(activeWorld)
  );
}

function syncPortfolioGatewayTriggerState() {
  if (!portfolioGatewayTrigger) {
    return;
  }

  const activeWorld = getPortfolioGatewayActiveWorld();
  const route = getPortfolioGatewayRoute(activeWorld);
  const isEnabled = shouldEnablePortfolioGatewayTrigger();
  const isVisible = window.location.pathname === routePaths.portfolio &&
    shell?.dataset.portfolioEngineReady === "true" &&
    isPortfolioGatewayWorldRouteable(activeWorld) && !isPortfolioGatewayActive();
  if (!isVisible && document.activeElement === portfolioGatewayTrigger) portfolioGatewayTrigger.blur();
  portfolioGatewayTrigger.hidden = !isVisible;
  portfolioGatewayTrigger.setAttribute("aria-hidden", String(!isVisible));
  portfolioGatewayTrigger.disabled = !isEnabled;
  portfolioGatewayTrigger.setAttribute("aria-disabled", String(!isEnabled));
  portfolioGatewayTrigger.dataset.portfolioGatewayWorld = isEnabled ? activeWorld : "";
  portfolioGatewayTrigger.dataset.portfolioGatewayRoute = isEnabled ? route : "";
  syncShellMenuAvailability();
}

// NAV-02A: canonical route eligibility, independent of the world's presentation alias.
function isShellMenuAvailable() {
  if (!shell || !portfolioRightEmitter || !shellMenuPanel || !portfolioEngine ||
      shell.inert || portfolioEngine.closest('[inert]') || !canOpenTrajectory() || trajectorySession) return false;
  const route = getRouteFromUrl();
  if (route.isUnknown || !isPrototypeEngineReturnRoute(route)) return false;
  if (route.name === 'portfolio' && (shell.dataset.portfolioEngineReady !== 'true' ||
      isPortfolioGatewayActive() || shell.classList.contains('is-portfolio-world-arrived'))) return false;
  // NAV-02B: integrated Focus is nonmodal; declared modals/preferences keep exclusive ownership.
  if (document.querySelector('dialog[open]') || [...document.querySelectorAll(
      '[aria-modal="true"], #v3-privacy-preferences')].some(element =>
      !element.hidden && element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length)) return false;
  const style = getComputedStyle(portfolioEngine);
  return style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0 &&
    portfolioEngine.getBoundingClientRect().height > 0;
}

function stopShellMenuPositioning() {
  shellMenuPositionActive = false;
  if (shellMenuPositionFrame) window.cancelAnimationFrame(shellMenuPositionFrame);
  shellMenuPositionFrame = 0;
}

function resetShellMenu() {
  shellMenuOpen = false;
  shellMenuReturnFocus = null;
  shellMenuEngineWait = null;
  stopShellMenuPositioning();
  shell?.classList.remove("is-shell-menu-open");
  portfolioRightEmitter?.setAttribute("aria-expanded", "false");
  portfolioRightEmitter?.setAttribute("aria-label", "Open Shell menu");
  if (shellMenuPanel) {
    shellMenuPanel.hidden = true;
    shellMenuPanel.inert = true;
    shellMenuPanel.setAttribute("aria-hidden", "true");
    syncShellMenuContext();
    shellMenuPanel.style.removeProperty("--shell-menu-emitter-x");
    shellMenuPanel.style.removeProperty("--shell-menu-emitter-y");
  }
}

function syncShellMenuContext() {
  const warpGroup = shellMenuPanel?.querySelector('.shell-menu-preview__warp');
  if (warpGroup) warpGroup.hidden = getRouteFromUrl().name === 'portfolio';
}

function positionShellMenu() {
  if (!isShellMenuAvailable()) return false;
  syncShellMenuContext();
  const rect = portfolioRightEmitter.getBoundingClientRect();
  if (!rect.width || !rect.height) return false;
  const viewport = window.visualViewport;
  // Native anchors still position the panel; these measurements also bound its layout.
  shellMenuPanel.style.setProperty("--shell-menu-emitter-x", (rect.left + rect.width / 2) + "px");
  shellMenuPanel.style.setProperty("--shell-menu-emitter-y", (rect.top + rect.height / 2) + "px");
  shellMenuPanel.style.setProperty("--shell-menu-viewport-top", (viewport?.offsetTop || 0) + "px");
  shellMenuPanel.style.setProperty("--shell-menu-viewport-left", (viewport?.offsetLeft || 0) + "px");
  shellMenuPanel.style.setProperty("--shell-menu-viewport-width", (viewport?.width || window.innerWidth) + "px");
  shellMenuPanel.removeAttribute('data-shell-menu-compact');
  const rows = shellMenuPanel.querySelector('.shell-menu-preview__rows');
  const availableHeight = parseFloat(getComputedStyle(shellMenuPanel).maxHeight);
  if (rows.offsetHeight > availableHeight) shellMenuPanel.setAttribute('data-shell-menu-compact', '');
  // Below the physical minimum, do not silently clip or introduce a scroll container.
  const fits = rows.offsetHeight <= availableHeight && rows.scrollWidth <= rows.clientWidth;
  if (!fits) {
    setShellMenuOpen(false);
    portfolioRightEmitter.setAttribute('aria-label', 'Shell menu needs more screen space; enlarge the viewport');
  }
  return fits;
}

function scheduleShellMenuPosition() {
  if (!shellMenuPositionActive || shellMenuPositionFrame) return;
  // One coalesced measurement after viewport handlers, never a positioning loop.
  shellMenuPositionFrame = window.requestAnimationFrame(() => {
    shellMenuPositionFrame = 0;
    if (shellMenuPositionActive) positionShellMenu();
  });
}

function setShellMenuOpen(isOpen) {
  if (!shellMenuPanel || !portfolioRightEmitter) return false;
  if (isOpen && (!isShellMenuAvailable() || portfolioRightEmitter.disabled || !positionShellMenu())) return false;
  if (isOpen && !shellMenuOpen) shellMenuReturnFocus ||= document.activeElement;
  if (!isOpen) shellMenuReturnFocus = null;
  const opening = isOpen && !shellMenuOpen;
  shellMenuOpen = isOpen;
  if (isOpen) shellMenuPositionActive = true;
  shell.classList.toggle("is-shell-menu-open", isOpen);
  portfolioRightEmitter.setAttribute("aria-expanded", String(isOpen));
  portfolioRightEmitter.setAttribute("aria-label", isOpen ? "Close Shell menu" : "Open Shell menu");
  shellMenuPanel.setAttribute("aria-hidden", String(!isOpen));
  shellMenuPanel.inert = !isOpen;
  if (opening) [...shellMenuPanel.querySelectorAll('a[href], button:not(:disabled)')]
    .find(element => !element.closest('[hidden]'))?.focus({ preventScroll: true });
  if (!isOpen && reducedMotion.matches) stopShellMenuPositioning();
  return true;
}

function syncShellMenuAvailability() {
  if (!portfolioRightEmitter || !shellMenuPanel) return;
  const available = isShellMenuAvailable();
  if (available) syncShellMenuContext();
  shell.toggleAttribute("data-shell-menu-available", available);
  if (!available) {
    if (document.activeElement === portfolioRightEmitter) portfolioRightEmitter.blur();
    portfolioRightEmitter.disabled = true;
    portfolioRightEmitter.tabIndex = -1;
    portfolioRightEmitter.setAttribute("aria-hidden", "true");
    resetShellMenu();
    return;
  }
  // Do not measure an unsettled Engine transform for the compatibility path.
  // Native completion gates only the new toggle, preserving all existing clocks.
  if (portfolioRightEmitter.disabled && !reducedMotion.matches) {
    if (shellMenuEngineWait) return;
    const tracks = (portfolioEngine?.getAnimations?.() || []).filter((animation) =>
      animation.transitionProperty === "transform" && (animation.playState === "running" || animation.pending));
    if (tracks.length) {
      const wait = {};
      shellMenuEngineWait = wait;
      const settled = () => {
        if (shellMenuEngineWait !== wait) return;
        shellMenuEngineWait = null;
        syncShellMenuAvailability();
      };
      Promise.all(tracks.map((animation) => animation.finished)).then(settled, settled);
      return;
    }
  }
  portfolioRightEmitter.disabled = false;
  portfolioRightEmitter.tabIndex = 0;
  portfolioRightEmitter.setAttribute("aria-hidden", "false");
  shellMenuPanel.hidden = false;
  if (shellMenuPreviewPending) {
    shellMenuPreviewPending = false;
    setShellMenuOpen(true);
  }
}

function syncShellMenuRoute(route) {
  const key = getRouteFromUrl().canonicalUrl || window.location.pathname + window.location.search;
  if (key !== shellMenuRouteKey) {
    resetShellMenu();
    shellMenuRouteKey = key;
    shellMenuPreviewPending = route.name === "portfolio" && new URLSearchParams(window.location.search).get("menuPreview") === "1";
  }
  shell?.toggleAttribute("data-shell-menu-preview", route.name === "portfolio" && new URLSearchParams(window.location.search).get("menuPreview") === "1");
  syncShellMenuAvailability();
}

function handleShellMenuToggle() {
  // Same-route history can reset the transient panel without changing its owner.
  syncShellMenuAvailability();
  if (!isShellMenuAvailable() || portfolioRightEmitter.disabled) return;
  if (shellMenuOpen) dismissShellMenu();
  else if (!setShellMenuOpen(true)) shellMenuReturnFocus = null;
}

function handleShellMenuEscape(event) {
  if (event.key !== "Escape" || !shellMenuOpen) return;
  // A newly opened modal owns this key even before the ownership observer runs.
  if (!isShellMenuAvailable()) { resetShellMenu(); return; }
  event.preventDefault();
  event.stopImmediatePropagation();
  dismissShellMenu();
}

function dismissShellMenu() {
  const returnFocus = shellMenuReturnFocus;
  setShellMenuOpen(false);
  if (!isShellMenuAvailable()) return;
  if (returnFocus?.isConnected && returnFocus !== document.body && returnFocus !== document.documentElement &&
      !returnFocus.closest('[inert], [hidden], [aria-hidden="true"]') &&
      !returnFocus.disabled && returnFocus.getClientRects().length) returnFocus.focus({ preventScroll: true });
  else if (!portfolioRightEmitter.disabled) portfolioRightEmitter.focus({ preventScroll: true });
}

function handleShellMenuFocus(event) {
  // A nonmodal disclosure never traps Tab or leaves hidden menu links focused.
  if (shellMenuOpen && !shellMenuPanel.contains(event.target) && !portfolioRightEmitter.contains(event.target) &&
      !prototypeEngineReturnEmitter?.contains(event.target)) {
    setShellMenuOpen(false);
  }
}

function isolateShellMenuKeys(event) {
  // Preserve native link/Tab activation without forwarding photo-navigation keys.
  if (!shellMenuOpen) return;
  event.stopPropagation();
  if (event.key === "Tab") window.requestAnimationFrame(() => {
    // Tab may leave the document for browser chrome (no subsequent focusin).
    if (shellMenuOpen && document.activeElement === document.body) setShellMenuOpen(false);
  });
}

function handleShellMenuOutside(event) {
  if (!shellMenuOpen) {
    // Capture the viewer/drawer control before pointer focus moves to the emitter.
    shellMenuReturnFocus = portfolioRightEmitter.contains(event.target) ? document.activeElement : null;
  }
  if (!shellMenuOpen || shellMenuPanel.contains(event.target) || portfolioRightEmitter.contains(event.target) ||
      prototypeEngineReturnEmitter?.contains(event.target)) return;
  // Let the original pointer event reach the underlying control; never consume its action.
  setShellMenuOpen(false);
  if (shellMenuPanel.contains(document.activeElement)) portfolioRightEmitter.focus({ preventScroll: true });
}

function settleShellMenuRetraction(event) {
  if (event.target === shellMenuPanel && event.propertyName === "transform" && !shellMenuOpen &&
    (event.type === "transitionend" || reducedMotion.matches)) stopShellMenuPositioning();
}

function syncShellMenuMotion() {
  if (reducedMotion.matches) {
    shellMenuEngineWait = null;
    if (!shellMenuOpen) stopShellMenuPositioning();
  }
  syncShellMenuAvailability();
  scheduleShellMenuPosition();
}

function handleShellMenuDestination(event) {
  if (!isShellMenuAvailable() || !shellMenuOpen || shellMenuPanel.hidden || shellMenuPanel.inert) {
    event.preventDefault();
    return;
  }
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const destination = routePaths[event.currentTarget.dataset.shellMenuRoute];
  if (!destination) return;
  event.preventDefault();
  dismissShellMenu();
  if (getRouteFromUrl().canonicalUrl !== destination) navigateToRoute(destination);
}

// Trajectory is a Shell overlay route: the mounted page remains its owner until a real departure.
const trajectoryOverlay = document.querySelector("[data-trajectory-overlay]");
const trajectoryFrame = trajectoryOverlay?.querySelector("[data-trajectory-frame]");
const trajectoryClose = trajectoryOverlay?.querySelector("[data-trajectory-close]");
let trajectorySession = null;
let trajectoryAnimation = null;
let trajectoryViewportFrame = 0;
let trajectoryEngineObserver = null;

function canOpenTrajectory() {
  return Boolean(trajectoryOverlay && trajectoryFrame && shell && !shell.inert && !shellBackSweep &&
    !bandRecordOpening && !zhentoRhythmEntry && !adminStationTravel && !activeWorldLanding &&
    !daiionGatewayTransition && !isDaiionDestinationDepartureActive() &&
    !shell.classList.contains("is-home-transitioning") && !shell.classList.contains("is-global-menu-open"));
}

function measureTrajectoryViewport() {
  if (!trajectorySession || !trajectoryOverlay) return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const bounds = portfolioEngine?.getBoundingClientRect();
  const engineStyle = portfolioEngine && getComputedStyle(portfolioEngine);
  const settledTop = engineStyle ? window.innerHeight - (parseFloat(engineStyle.bottom) || 0) - portfolioEngine.offsetHeight : bottom;
  const engineTop = bounds?.height ? Math.min(bounds.top, settledTop) : bottom;
  trajectoryOverlay.style.setProperty("--trajectory-top", top + "px");
  trajectoryOverlay.style.setProperty("--trajectory-height", Math.max(0, Math.min(bottom, engineTop) - top) + "px");
}

function scheduleTrajectoryViewport() {
  if (!trajectorySession || trajectoryViewportFrame) return;
  trajectoryViewportFrame = requestAnimationFrame(() => { trajectoryViewportFrame = 0; measureTrajectoryViewport(); });
}

function finishTrajectoryClose(restoreFocus = true) {
  const session = trajectorySession;
  if (!session) return;
  trajectorySession = null;
  trajectoryAnimation?.cancel();
  trajectoryAnimation = null;
  trajectoryEngineObserver?.disconnect();
  trajectoryEngineObserver = null;
  for (const type of ["wheel", "touchmove"]) document.removeEventListener(type, blockTrajectoryBackgroundScroll, true);
  shell.removeEventListener("portfolio:engine-ready", scheduleTrajectoryViewport);
  cancelAnimationFrame(trajectoryViewportFrame);
  trajectoryViewportFrame = 0;
  if (trajectoryOverlay.open && typeof trajectoryOverlay.close === "function") trajectoryOverlay.close();
  trajectoryOverlay.hidden = true;
  trajectoryOverlay.inert = true;
  trajectoryOverlay.setAttribute("aria-hidden", "true");
  delete trajectoryOverlay.dataset.state;
  shell.removeAttribute("data-trajectory-open");
  session.surfaces.forEach(({ node, inert, ariaHidden }) => {
    if (inert === null) node.removeAttribute("inert"); else node.setAttribute("inert", inert);
    if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
  });
  document.title = session.title;
  if (restoreFocus) {
    session.scroll.forEach(({ node, top, left }) => { if (node.isConnected) node.scrollTo({ top, left, behavior: "instant" }); });
    syncShellMenuAvailability();
    const focus = session.focus?.isConnected && !session.focus.closest("[inert]") && !session.focus.disabled
      ? session.focus : (!portfolioRightEmitter?.disabled ? portfolioRightEmitter : null);
    focus?.focus({ preventScroll: true });
    // A cold overlay deliberately skips Portfolio's entry story; show its settled identity when revealed.
    if (session.fallback) showPortfolioBranding();
  }
}

function animateTrajectory(opening) {
  const previous = trajectoryAnimation;
  const style = previous ? getComputedStyle(trajectoryFrame) : null;
  const from = style ? { opacity: style.opacity, transform: style.transform }
    : { opacity: opening ? 0 : 1, transform: opening ? "scale(.88)" : "scale(1)" };
  previous?.cancel();
  trajectoryAnimation = null;
  trajectoryOverlay.dataset.state = opening ? "opening" : "closing";
  if (reducedMotion.matches || typeof trajectoryFrame.animate !== "function") {
    if (opening) trajectoryOverlay.dataset.state = "open"; else finishTrajectoryClose();
    return;
  }
  const animation = trajectoryFrame.animate([from, { opacity: opening ? 1 : 0, transform: opening ? "scale(1)" : "scale(.88)" }], {
    duration: opening ? 420 : 280, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both",
  });
  trajectoryAnimation = animation;
  animation.finished.then(() => {
    if (trajectoryAnimation !== animation || !trajectorySession) return;
    if (opening) { trajectoryAnimation = null; trajectoryOverlay.dataset.state = "open"; animation.cancel(); }
    else finishTrajectoryClose();
  }).catch(() => {});
}

function getTrajectoryHistorySource() {
  const state = history.state;
  if (typeof state?.__v3TrajectorySourceEntry !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(state.__v3TrajectorySourceEntry) ||
    typeof state.__v3ShellPreviousRoute !== "string" || state.__v3ShellPreviousRoute.length > 2048) return null;
  try {
    const url = new URL(state.__v3ShellPreviousRoute, location.origin);
    const route = getRouteFromUrl(url.href);
    if (url.origin === location.origin && !url.username && !url.password && !route.isUnknown && !["home", "upcoming"].includes(route.name)) {
      return { route, entry: state.__v3TrajectorySourceEntry };
    }
  } catch { /* Invalid or stale metadata uses the safe Portfolio fallback. */ }
  return null;
}

function showTrajectoryOverlay({ fromHistory = false, forceFallback = false } = {}) {
  if (!trajectoryOverlay || !trajectoryFrame) return false;
  if (trajectorySession) { trajectorySession.closeRequested = false; animateTrajectory(true); return true; }
  const historySource = getTrajectoryHistorySource();
  const sourceStillMounted = historySource && historySource.entry === v3RouteContext.entry && historySource.route.canonicalUrl === shellRenderedRoute?.canonicalUrl;
  const canReturnWithHistory = Boolean(historySource && (sourceStillMounted || fromHistory));
  const fallback = forceFallback || !shellRenderedRoute || shellRenderedRoute.name === "home" || shellRenderedRoute.isUnknown ||
    (fromHistory && !sourceStillMounted);
  if (fallback) {
    syncRoute(getRouteFromUrl(routePaths.portfolio), { shouldCanonicalize: false });
    applyPortfolioShellRouteContext();
    schedulePortfolioEngineReadyGate();
  }
  const source = shellRenderedRoute;
  const focus = shellMenuPanel?.contains(document.activeElement) ? portfolioRightEmitter : document.activeElement;
  resetShellMenu();
  trajectorySession = {
    source, title: document.title, focus, fallback,
    sourceEntry: v3RouteContext.entry, canReturnWithHistory,
    scroll: [...getV3ResumeScrollers(source).values()].filter(Boolean).map(node => ({ node, top: node.scrollTop, left: node.scrollLeft })),
    surfaces: [...shell.children].filter(node => node !== trajectoryOverlay).map(node => ({ node, inert: node.getAttribute("inert"), ariaHidden: node.getAttribute("aria-hidden") })),
  };
  trajectorySession.surfaces.forEach(({ node }) => { node.inert = true; node.setAttribute("aria-hidden", "true"); });
  for (const type of ["wheel", "touchmove"]) document.addEventListener(type, blockTrajectoryBackgroundScroll, { capture: true, passive: false });
  shell.addEventListener("portfolio:engine-ready", scheduleTrajectoryViewport);
  measureTrajectoryViewport();
  trajectoryOverlay.hidden = false;
  trajectoryOverlay.inert = false;
  trajectoryOverlay.setAttribute("aria-hidden", "false");
  if (typeof trajectoryOverlay.showModal === "function" && !trajectoryOverlay.open) trajectoryOverlay.showModal();
  shell.setAttribute("data-trajectory-open", "");
  document.title = "The Trajectory - Voodoo Media V3.0.01";
  if (typeof ResizeObserver === "function" && portfolioEngine) {
    trajectoryEngineObserver = new ResizeObserver(scheduleTrajectoryViewport);
    trajectoryEngineObserver.observe(portfolioEngine);
  }
  animateTrajectory(true);
  trajectoryClose?.focus({ preventScroll: true });
  return true;
}

function syncTrajectoryRoute(route) {
  if (route.name === "upcoming") return showTrajectoryOverlay();
  if (!trajectorySession) return false;
  if (route.canonicalUrl === trajectorySession.source.canonicalUrl) {
    if (trajectorySession.sourceEntry !== history.state?.v3EntryId && route.name === "portfolio") {
      beginV3RouteContext(trajectorySession.source, { navigationCause: "back-forward" });
    }
    animateTrajectory(false);
    return true;
  }
  finishTrajectoryClose(false);
  return false;
}

function navigateTrajectoryRoute(route, options) {
  if (route.name === "upcoming") {
    if (trajectorySession && getRouteFromUrl().name === "upcoming") return true;
    if (!canOpenTrajectory()) return true;
    pushRouteUrl(route.canonicalUrl, { __v3TrajectorySourceEntry: v3RouteContext.entry });
    syncTrajectoryRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (trajectorySession && route.canonicalUrl === trajectorySession.source.canonicalUrl) {
    pushRouteUrl(route.canonicalUrl, options.historyState || {});
    syncTrajectoryRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (trajectorySession) finishTrajectoryClose(false);
  return false;
}

function handleTrajectoryHistory(event) {
  const route = getRouteFromUrlWithPrototypePrecedence();
  if (route.name !== "upcoming" && !trajectorySession) return false;
  if (route.name !== "upcoming" && route.canonicalUrl !== trajectorySession.source.canonicalUrl) {
    finishTrajectoryClose(false);
    return false;
  }
  shellHistoryIndex = getShellHistoryIndex(event.state);
  if (route.name === "upcoming") {
    // Match the existing history cancellation boundary; a stale sweep must never commit behind the HUD.
    cancelShellBackSweep();
    cancelBandRecordOpening();
    cancelZhentoRhythmEntry();
    cancelAdminStationTravel();
    showTrajectoryOverlay({ fromHistory: true, forceFallback: !trajectorySession && !canOpenTrajectory() });
  } else syncTrajectoryRoute(route);
  notifyV3AnalyticsView(route);
  return true;
}

function closeTrajectoryOverlay() {
  const session = trajectorySession;
  if (!session || session.closeRequested || trajectoryOverlay.dataset.state === "closing" || getRouteFromUrl().name !== "upcoming") return;
  session.closeRequested = true;
  if (session.canReturnWithHistory) history.back();
  else {
    replaceRouteUrl(session.source.canonicalUrl);
    syncTrajectoryRoute(session.source);
    notifyV3AnalyticsView(session.source);
  }
}

function handleShellMenuTrajectory(event) {
  if (!isShellMenuAvailable() || !shellMenuOpen || shellMenuPanel.inert || event.defaultPrevented) { event.preventDefault(); return; }
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  dismissShellMenu();
  navigateToRoute(routePaths.upcoming);
}

trajectoryClose?.addEventListener("click", closeTrajectoryOverlay);
trajectoryOverlay?.addEventListener("cancel", event => { event.preventDefault(); closeTrajectoryOverlay(); });
document.addEventListener("keydown", event => {
  if (!trajectorySession) return;
  if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); closeTrajectoryOverlay(); }
}, true);
document.addEventListener("focusin", event => {
  if (trajectorySession && !trajectoryOverlay.contains(event.target)) trajectoryClose?.focus({ preventScroll: true });
});
function blockTrajectoryBackgroundScroll(event) {
  if (trajectorySession && !trajectoryOverlay.contains(event.target)) event.preventDefault();
}
window.addEventListener("resize", scheduleTrajectoryViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleTrajectoryViewport, { passive: true });
window.visualViewport?.addEventListener("scroll", scheduleTrajectoryViewport, { passive: true });
const settleTrajectoryMotion = () => { if (reducedMotion.matches) trajectoryAnimation?.finish(); };
if (typeof reducedMotion.addEventListener === "function") reducedMotion.addEventListener("change", settleTrajectoryMotion);
else reducedMotion.addListener(settleTrajectoryMotion);


// CAL-14: independent Calendar overlay, reusing the approved Trajectory presentation and motion.
const calendarOverlay = document.querySelector("[data-calendar-overlay]");
const calendarFrame = calendarOverlay?.querySelector("[data-calendar-frame]");
const calendarClose = calendarOverlay?.querySelector("[data-calendar-close]");
let calendarSession = null;
let calendarAnimation = null;
let calendarViewportFrame = 0;
let calendarEngineObserver = null;

function canOpenCalendar() {
  return Boolean(calendarOverlay && calendarFrame && canOpenTrajectory() && !trajectorySession &&
    !document.querySelector("dialog[open]"));
}

function measureCalendarViewport() {
  if (!calendarSession || !calendarOverlay) return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const bounds = portfolioEngine?.getBoundingClientRect();
  const engineStyle = portfolioEngine && getComputedStyle(portfolioEngine);
  const settledTop = engineStyle ? window.innerHeight - (parseFloat(engineStyle.bottom) || 0) - portfolioEngine.offsetHeight : bottom;
  const engineTop = bounds?.height ? Math.min(bounds.top, settledTop) : bottom;
  calendarOverlay.style.setProperty("--trajectory-top", top + "px");
  calendarOverlay.style.setProperty("--trajectory-height", Math.max(0, Math.min(bottom, engineTop) - top) + "px");
}

function scheduleCalendarViewport() {
  if (!calendarSession || calendarViewportFrame) return;
  calendarViewportFrame = requestAnimationFrame(() => { calendarViewportFrame = 0; measureCalendarViewport(); });
}

function finishCalendarClose(restoreFocus = true) {
  const session = calendarSession;
  if (!session) return;
  calendarSession = null;
  calendarAnimation?.cancel();
  calendarAnimation = null;
  calendarEngineObserver?.disconnect();
  calendarEngineObserver = null;
  for (const type of ["wheel", "touchmove"]) document.removeEventListener(type, blockCalendarBackgroundScroll, true);
  shell.removeEventListener("portfolio:engine-ready", scheduleCalendarViewport);
  cancelAnimationFrame(calendarViewportFrame);
  calendarViewportFrame = 0;
  if (calendarOverlay.open && typeof calendarOverlay.close === "function") calendarOverlay.close();
  calendarOverlay.hidden = true;
  calendarOverlay.inert = true;
  calendarOverlay.setAttribute("aria-hidden", "true");
  delete calendarOverlay.dataset.state;
  shell.removeAttribute("data-calendar-open");
  session.surfaces.forEach(({ node, inert, ariaHidden }) => {
    if (inert === null) node.removeAttribute("inert"); else node.setAttribute("inert", inert);
    if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
  });
  document.title = session.title;
  if (restoreFocus) {
    session.scroll.forEach(({ node, top, left }) => { if (node.isConnected) node.scrollTo({ top, left, behavior: "instant" }); });
    syncShellMenuAvailability();
    const focus = session.focus?.isConnected && session.focus !== document.body &&
      !session.focus.closest('[inert], [hidden], [aria-hidden="true"]') && !session.focus.disabled && session.focus.getClientRects().length
      ? session.focus : (!portfolioRightEmitter?.disabled ? portfolioRightEmitter : null);
    focus?.focus({ preventScroll: true });
    // A cold overlay deliberately skips Portfolio's entry story; show its settled identity when revealed.
    if (session.fallback) showPortfolioBranding();
  }
}

function animateCalendar(opening) {
  const previous = calendarAnimation;
  const style = previous ? getComputedStyle(calendarFrame) : null;
  const from = style ? { opacity: style.opacity, transform: style.transform }
    : { opacity: opening ? 0 : 1, transform: opening ? "scale(.88)" : "scale(1)" };
  previous?.cancel();
  calendarAnimation = null;
  calendarOverlay.dataset.state = opening ? "opening" : "closing";
  if (reducedMotion.matches || typeof calendarFrame.animate !== "function") {
    if (opening) calendarOverlay.dataset.state = "open"; else finishCalendarClose();
    return;
  }
  const animation = calendarFrame.animate([from, { opacity: opening ? 1 : 0, transform: opening ? "scale(1)" : "scale(.88)" }], {
    duration: opening ? 420 : 280, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both",
  });
  calendarAnimation = animation;
  animation.finished.then(() => {
    if (calendarAnimation !== animation || !calendarSession) return;
    if (opening) { calendarAnimation = null; calendarOverlay.dataset.state = "open"; animation.cancel(); }
    else finishCalendarClose();
  }).catch(() => {});
}

function getCalendarHistorySource() {
  const state = history.state;
  if (typeof state?.__v3CalendarSourceEntry !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(state.__v3CalendarSourceEntry) ||
    typeof state.__v3ShellPreviousRoute !== "string" || state.__v3ShellPreviousRoute.length > 2048) return null;
  try {
    const url = new URL(state.__v3ShellPreviousRoute, location.origin);
    const route = getRouteFromUrl(url.href);
    if (url.origin === location.origin && !url.username && !url.password && !route.isUnknown && !["home", "upcoming", "calendar"].includes(route.name)) {
      return { route, entry: state.__v3CalendarSourceEntry };
    }
  } catch { /* Invalid or stale metadata uses the safe Portfolio fallback. */ }
  return null;
}

function showCalendarOverlay({ fromHistory = false, forceFallback = false } = {}) {
  if (!calendarOverlay || !calendarFrame) return false;
  if (trajectorySession) finishTrajectoryClose(false);
  if (calendarSession) { calendarSession.closeRequested = false; animateCalendar(true); return true; }
  const historySource = getCalendarHistorySource();
  const sourceStillMounted = historySource && historySource.entry === v3RouteContext.entry && historySource.route.canonicalUrl === shellRenderedRoute?.canonicalUrl;
  const canReturnWithHistory = Boolean(historySource && (sourceStillMounted || fromHistory));
  const fallback = forceFallback || !shellRenderedRoute || shellRenderedRoute.name === "home" || shellRenderedRoute.isUnknown ||
    (fromHistory && !sourceStillMounted);
  if (fallback) {
    syncRoute(getRouteFromUrl(routePaths.portfolio), { shouldCanonicalize: false });
    applyPortfolioShellRouteContext();
    schedulePortfolioEngineReadyGate();
  }
  const source = shellRenderedRoute;
  const focus = shellMenuPanel?.contains(document.activeElement) ? portfolioRightEmitter : document.activeElement;
  resetShellMenu();
  calendarSession = {
    source, title: document.title, focus, fallback,
    sourceEntry: v3RouteContext.entry, canReturnWithHistory,
    scroll: [...getV3ResumeScrollers(source).values()].filter(Boolean).map(node => ({ node, top: node.scrollTop, left: node.scrollLeft })),
    surfaces: [...shell.children].filter(node => node !== calendarOverlay).map(node => ({ node, inert: node.getAttribute("inert"), ariaHidden: node.getAttribute("aria-hidden") })),
  };
  calendarSession.surfaces.forEach(({ node }) => { node.inert = true; node.setAttribute("aria-hidden", "true"); });
  for (const type of ["wheel", "touchmove"]) document.addEventListener(type, blockCalendarBackgroundScroll, { capture: true, passive: false });
  shell.addEventListener("portfolio:engine-ready", scheduleCalendarViewport);
  measureCalendarViewport();
  calendarOverlay.hidden = false;
  calendarOverlay.inert = false;
  calendarOverlay.setAttribute("aria-hidden", "false");
  if (typeof calendarOverlay.showModal === "function" && !calendarOverlay.open) calendarOverlay.showModal();
  shell.setAttribute("data-calendar-open", "");
  document.title = "Upcoming Gigs - Voodoo Media V3.0.01";
  if (typeof ResizeObserver === "function" && portfolioEngine) {
    calendarEngineObserver = new ResizeObserver(scheduleCalendarViewport);
    calendarEngineObserver.observe(portfolioEngine);
  }
  calendarOverlay.querySelector("[data-calendar-scroll]")?.scrollTo(0, 0);
  animateCalendar(true);
  calendarClose?.focus({ preventScroll: true });
  return true;
}

function syncCalendarRoute(route) {
  if (route.name === "calendar") return showCalendarOverlay();
  if (!calendarSession) return false;
  if (route.canonicalUrl === calendarSession.source.canonicalUrl) {
    if (calendarSession.sourceEntry !== history.state?.v3EntryId && route.name === "portfolio") {
      beginV3RouteContext(calendarSession.source, { navigationCause: "back-forward" });
    }
    animateCalendar(false);
    return true;
  }
  finishCalendarClose(false);
  return false;
}

function navigateCalendarRoute(route, options) {
  if (route.name === "calendar") {
    if (calendarSession && getRouteFromUrl().name === "calendar") return true;
    if (!canOpenCalendar()) return true;
    pushRouteUrl(route.canonicalUrl, { __v3CalendarSourceEntry: v3RouteContext.entry });
    syncCalendarRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (calendarSession && route.canonicalUrl === calendarSession.source.canonicalUrl) {
    pushRouteUrl(route.canonicalUrl, options.historyState || {});
    syncCalendarRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (calendarSession) finishCalendarClose(false);
  return false;
}

function handleCalendarHistory(event) {
  const route = getRouteFromUrlWithPrototypePrecedence();
  if (route.name !== "calendar" && !calendarSession) return false;
  if (route.name !== "calendar" && route.canonicalUrl !== calendarSession.source.canonicalUrl) {
    finishCalendarClose(false);
    return false;
  }
  shellHistoryIndex = getShellHistoryIndex(event.state);
  if (route.name === "calendar") {
    // Match the existing history cancellation boundary; a stale sweep must never commit behind the HUD.
    cancelShellBackSweep();
    cancelBandRecordOpening();
    cancelZhentoRhythmEntry();
    cancelAdminStationTravel();
    showCalendarOverlay({ fromHistory: true, forceFallback: !calendarSession && !canOpenCalendar() });
  } else syncCalendarRoute(route);
  notifyV3AnalyticsView(route);
  return true;
}

function closeCalendarOverlay() {
  const session = calendarSession;
  if (!session || session.closeRequested || calendarOverlay.dataset.state === "closing" || getRouteFromUrl().name !== "calendar") return;
  session.closeRequested = true;
  if (session.canReturnWithHistory) history.back();
  else {
    replaceRouteUrl(session.source.canonicalUrl);
    syncCalendarRoute(session.source);
    notifyV3AnalyticsView(session.source);
  }
}

calendarClose?.addEventListener("click", closeCalendarOverlay);
calendarOverlay?.addEventListener("cancel", event => { event.preventDefault(); closeCalendarOverlay(); });
document.addEventListener("keydown", event => {
  if (!calendarSession) return;
  if (event.key === "Tab") {
    const controls = [...calendarOverlay.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(node => !node.disabled && !node.closest('[inert], [hidden]') && node.getClientRects().length);
    const first = controls[0] || calendarClose, last = controls.at(-1) || first;
    if (!calendarOverlay.contains(document.activeElement) ||
        event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus({ preventScroll: true });
    }
  }
  if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); closeCalendarOverlay(); }
}, true);
document.addEventListener("focusin", event => {
  if (calendarSession && !calendarOverlay.contains(event.target)) calendarClose?.focus({ preventScroll: true });
});
function blockCalendarBackgroundScroll(event) {
  if (calendarSession && !calendarOverlay.contains(event.target)) event.preventDefault();
}
window.addEventListener("resize", scheduleCalendarViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleCalendarViewport, { passive: true });
window.visualViewport?.addEventListener("scroll", scheduleCalendarViewport, { passive: true });
const settleCalendarMotion = () => { if (reducedMotion.matches) calendarAnimation?.finish(); };
if (typeof reducedMotion.addEventListener === "function") reducedMotion.addEventListener("change", settleCalendarMotion);
else reducedMotion.addListener(settleCalendarMotion);


// CON-02: Shell-owned Contact overlay. Only the terminal and the existing Engine Back remain interactive.
const contactOverlay = document.querySelector("[data-contact-overlay]");
const contactFrame = contactOverlay?.querySelector("[data-contact-frame]");
const contactClose = contactOverlay?.querySelector("[data-contact-close]");
let contactSession = null;
let contactAnimation = null;
let contactViewportFrame = 0;
let contactEngineObserver = null;
let contactIsolationObserver = null;

function settleContactConnection() {
  contactOverlay.dataset.state = "open";
  contactOverlay.querySelector("[data-contact-status]").textContent = "Terminal open";
}

function syncContactBackControl() {
  if (!contactSession || !prototypeEngineReturnControl) return;
  prototypeEngineReturnControl.hidden = false;
  prototypeEngineReturnControl.disabled = false;
  prototypeEngineReturnControl.tabIndex = 0;
  prototypeEngineReturnControl.setAttribute("aria-label", "Close Communications Relay and return");
}

function isolateContactWorld() {
  // Preserve every background branch, including UI mounted outside the Shell.
  // Inert removes controls from the accessibility tree without changing the
  // world's aria-hidden-driven visual presentation. Engine Back stays in place.
  const isolated = new Set(), ancestors = new Set();
  const walk = parent => {
    for (const node of parent.children) {
      if (node === contactOverlay || node === prototypeEngineReturnControl) continue;
      if (node.contains(prototypeEngineReturnControl) || node.contains(contactOverlay)) {
        if (!ancestors.has(node)) {
          ancestors.add(node);
          contactSession.backAncestors.push({ node, ariaHidden: node.getAttribute("aria-hidden") });
          node.removeAttribute("aria-hidden");
          contactIsolationObserver?.observe(node, { childList: true });
        }
        walk(node);
      } else {
        if (!isolated.has(node)) {
          isolated.add(node);
          contactSession.surfaces.push({ node, inert: node.getAttribute("inert") });
          contactIsolationObserver?.observe(node, { attributes: true, attributeFilter: ["inert"] });
        }
        if (!node.inert) node.inert = true;
      }
    }
  };
  // Late UI and delayed world renders cannot reactivate the background.
  contactIsolationObserver = new MutationObserver(() => { if (contactSession) walk(document.body); });
  contactIsolationObserver.observe(document.body, { childList: true });
  walk(document.body);
  syncContactBackControl();
}

function canOpenContact() {
  return Boolean(contactOverlay && contactFrame && canOpenTrajectory() && !trajectorySession && !calendarSession &&
    !document.querySelector("dialog[open]"));
}

function measureContactViewport() {
  if (!contactSession || !contactOverlay) return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const bounds = portfolioEngine?.getBoundingClientRect();
  const engineStyle = portfolioEngine && getComputedStyle(portfolioEngine);
  const settledTop = engineStyle ? window.innerHeight - (parseFloat(engineStyle.bottom) || 0) - portfolioEngine.offsetHeight : bottom;
  const engineTop = bounds?.height ? Math.min(bounds.top, settledTop) : bottom;
  contactOverlay.style.setProperty("--trajectory-top", top + "px");
  contactOverlay.style.setProperty("--trajectory-height", Math.max(0, Math.min(bottom, engineTop) - top) + "px");
}

function scheduleContactViewport() {
  if (!contactSession || contactViewportFrame) return;
  contactViewportFrame = requestAnimationFrame(() => { contactViewportFrame = 0; measureContactViewport(); });
}

function finishContactClose(restoreFocus = true) {
  const session = contactSession;
  if (!session) return;
  contactSession = null;
  contactAnimation?.cancel();
  contactAnimation = null;
  contactEngineObserver?.disconnect();
  contactEngineObserver = null;
  for (const type of ["wheel", "touchmove"]) document.removeEventListener(type, blockContactBackgroundScroll, true);
  shell.removeEventListener("portfolio:engine-ready", scheduleContactViewport);
  cancelAnimationFrame(contactViewportFrame);
  contactViewportFrame = 0;
  contactOverlay.hidden = true;
  contactOverlay.inert = true;
  contactOverlay.setAttribute("aria-hidden", "true");
  delete contactOverlay.dataset.state;
  shell.removeAttribute("data-contact-open");
  contactIsolationObserver?.disconnect();
  contactIsolationObserver = null;
  session.surfaces.forEach(({ node, inert }) => {
    if (inert === null) node.removeAttribute("inert"); else node.setAttribute("inert", inert);
  });
  session.backAncestors.forEach(({ node, ariaHidden }) => {
    if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
  });
  updatePrototypeEngineReturnEmitter(session.source);
  document.title = session.title;
  if (restoreFocus) {
    session.scroll.forEach(({ node, top, left }) => { if (node.isConnected) node.scrollTo({ top, left, behavior: "instant" }); });
    syncShellMenuAvailability();
    const focus = session.focus?.isConnected && session.focus !== document.body &&
      !session.focus.closest('[inert], [hidden], [aria-hidden="true"]') && !session.focus.disabled && session.focus.getClientRects().length
      ? session.focus : (!portfolioRightEmitter?.disabled ? portfolioRightEmitter : null);
    focus?.focus({ preventScroll: true });
    // A cold overlay deliberately skips Portfolio's entry story; show its settled identity when revealed.
    if (session.fallback) showPortfolioBranding();
  }
}

function animateContact(opening) {
  const previous = contactAnimation;
  const style = previous ? getComputedStyle(contactFrame) : null;
  const from = style ? { opacity: style.opacity, transform: style.transform }
    : { opacity: opening ? 0 : 1, transform: opening ? "scale(.88)" : "scale(1)" };
  previous?.cancel();
  contactAnimation = null;
  contactOverlay.dataset.state = opening ? "opening" : "closing";
  if (opening) contactOverlay.querySelector("[data-contact-status]").textContent = "Opening terminal…";
  if (reducedMotion.matches || typeof contactFrame.animate !== "function") {
    if (opening) settleContactConnection(); else finishContactClose();
    return;
  }
  const animation = contactFrame.animate([from, { opacity: opening ? 1 : 0, transform: opening ? "scale(1)" : "scale(.88)" }], {
    duration: opening ? 420 : 280, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both",
  });
  contactAnimation = animation;
  animation.finished.then(() => {
    if (contactAnimation !== animation || !contactSession) return;
    if (opening) { contactAnimation = null; settleContactConnection(); animation.cancel(); }
    else finishContactClose();
  }).catch(() => {});
}

function getContactHistorySource() {
  const state = history.state;
  if (typeof state?.__v3ContactSourceEntry !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(state.__v3ContactSourceEntry) ||
    typeof state.__v3ShellPreviousRoute !== "string" || state.__v3ShellPreviousRoute.length > 2048) return null;
  try {
    const url = new URL(state.__v3ShellPreviousRoute, location.origin);
    const route = getRouteFromUrl(url.href);
    if (url.origin === location.origin && !url.username && !url.password && !route.isUnknown && !["home", "upcoming", "calendar", "contact"].includes(route.name)) {
      return { route, entry: state.__v3ContactSourceEntry };
    }
  } catch { /* Invalid or stale metadata uses the safe Portfolio fallback. */ }
  return null;
}

function showContactOverlay({ fromHistory = false, forceFallback = false } = {}) {
  if (!contactOverlay || !contactFrame) return false;
  if (trajectorySession) finishTrajectoryClose(false);
  if (calendarSession) finishCalendarClose(false);
  if (contactSession) { contactSession.closeRequested = false; animateContact(true); return true; }
  const historySource = getContactHistorySource();
  const sourceStillMounted = historySource && historySource.entry === v3RouteContext.entry && historySource.route.canonicalUrl === shellRenderedRoute?.canonicalUrl;
  const canReturnWithHistory = Boolean(historySource && (sourceStillMounted || fromHistory));
  const fallback = forceFallback || !shellRenderedRoute || shellRenderedRoute.name === "home" || shellRenderedRoute.isUnknown ||
    (fromHistory && !sourceStillMounted);
  if (fallback) {
    syncRoute(getRouteFromUrl(routePaths.portfolio), { shouldCanonicalize: false });
    applyPortfolioShellRouteContext();
    schedulePortfolioEngineReadyGate();
  }
  const source = shellRenderedRoute;
  const focus = shellMenuPanel?.contains(document.activeElement) ? portfolioRightEmitter : document.activeElement;
  resetShellMenu();
  contactSession = {
    source, title: document.title, focus, fallback,
    sourceEntry: v3RouteContext.entry, canReturnWithHistory,
    scroll: [...getV3ResumeScrollers(source).values()].filter(Boolean).map(node => ({ node, top: node.scrollTop, left: node.scrollLeft })),
    surfaces: [], backAncestors: [],
  };
  isolateContactWorld();
  for (const type of ["wheel", "touchmove"]) document.addEventListener(type, blockContactBackgroundScroll, { capture: true, passive: false });
  shell.addEventListener("portfolio:engine-ready", scheduleContactViewport);
  measureContactViewport();
  contactOverlay.hidden = false;
  contactOverlay.inert = false;
  contactOverlay.setAttribute("aria-hidden", "false");
  shell.setAttribute("data-contact-open", "");
  document.title = "Communications Relay - Voodoo Media V3.0.01";
  if (typeof ResizeObserver === "function" && portfolioEngine) {
    contactEngineObserver = new ResizeObserver(scheduleContactViewport);
    contactEngineObserver.observe(portfolioEngine);
  }
  contactOverlay.querySelector("[data-contact-scroll]")?.scrollTo(0, 0);
  animateContact(true);
  contactClose?.focus({ preventScroll: true });
  return true;
}

function syncContactRoute(route) {
  if (route.name === "contact") return showContactOverlay();
  if (!contactSession) return false;
  if (route.canonicalUrl === contactSession.source.canonicalUrl) {
    if (contactSession.sourceEntry !== history.state?.v3EntryId && route.name === "portfolio") {
      beginV3RouteContext(contactSession.source, { navigationCause: "back-forward" });
    }
    animateContact(false);
    return true;
  }
  finishContactClose(false);
  return false;
}

function navigateContactRoute(route, options) {
  if (route.name === "contact") {
    if (contactSession && getRouteFromUrl().name === "contact") return true;
    if (!canOpenContact()) return true;
    pushRouteUrl(route.canonicalUrl, { __v3ContactSourceEntry: v3RouteContext.entry });
    syncContactRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (contactSession && route.canonicalUrl === contactSession.source.canonicalUrl) {
    pushRouteUrl(route.canonicalUrl, options.historyState || {});
    syncContactRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (contactSession) finishContactClose(false);
  return false;
}

function handleContactHistory(event) {
  const route = getRouteFromUrlWithPrototypePrecedence();
  if (route.name !== "contact" && !contactSession) return false;
  if (route.name !== "contact" && route.canonicalUrl !== contactSession.source.canonicalUrl) {
    finishContactClose(false);
    return false;
  }
  shellHistoryIndex = getShellHistoryIndex(event.state);
  if (route.name === "contact") {
    // Match the existing history cancellation boundary; a stale sweep must never commit behind the HUD.
    cancelShellBackSweep();
    cancelBandRecordOpening();
    cancelZhentoRhythmEntry();
    cancelAdminStationTravel();
    showContactOverlay({ fromHistory: true, forceFallback: !contactSession && !canOpenContact() });
  } else syncContactRoute(route);
  notifyV3AnalyticsView(route);
  return true;
}

function closeContactOverlay() {
  const session = contactSession;
  if (!session || session.closeRequested || contactOverlay.dataset.state === "closing" || getRouteFromUrl().name !== "contact") return;
  session.closeRequested = true;
  if (session.canReturnWithHistory) history.back();
  else {
    replaceRouteUrl(session.source.canonicalUrl);
    syncContactRoute(session.source);
    notifyV3AnalyticsView(session.source);
  }
}

contactClose?.addEventListener("click", closeContactOverlay);
document.addEventListener("keydown", event => {
  if (!contactSession) return;
  if (event.key === "Tab") {
    const controls = [...contactOverlay.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), prototypeEngineReturnControl]
      .filter(node => node && !node.disabled && !node.closest('[inert], [hidden]') && node.getClientRects().length);
    const index = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus({ preventScroll: true });
  }
  // Engine Back stays actionable, but must not scroll the preserved world.
  if (!contactOverlay.contains(event.target) && ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"].includes(event.key)) event.preventDefault();
  if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); closeContactOverlay(); }
}, true);
document.addEventListener("focusin", event => {
  if (contactSession && !contactOverlay.contains(event.target) && !prototypeEngineReturnControl?.contains(event.target)) contactClose?.focus({ preventScroll: true });
});
function blockContactBackgroundScroll(event) {
  if (contactSession && !contactOverlay.contains(event.target)) event.preventDefault();
}
window.addEventListener("resize", scheduleContactViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleContactViewport, { passive: true });
window.visualViewport?.addEventListener("scroll", scheduleContactViewport, { passive: true });
const settleContactMotion = () => { if (reducedMotion.matches) contactAnimation?.finish(); };
if (typeof reducedMotion.addEventListener === "function") reducedMotion.addEventListener("change", settleContactMotion);
else reducedMotion.addListener(settleContactMotion);


// BUG-03: Shell-owned incident terminal; follows the approved controlled-overlay lifecycle. Only the terminal and the existing Engine Back remain interactive.
const incidentOverlay = document.querySelector("[data-incident-overlay]");
const incidentFrame = incidentOverlay?.querySelector("[data-incident-frame]");
const incidentClose = incidentOverlay?.querySelector("[data-incident-close]");
let incidentSession = null;
let incidentAnimation = null;
let incidentViewportFrame = 0;
let incidentEngineObserver = null;
let incidentIsolationObserver = null;

function settleIncidentConnection() {
  incidentOverlay.dataset.state = "open";
  incidentOverlay.querySelector("[data-incident-status]").textContent = "Terminal open";
}

function syncIncidentBackControl() {
  if (!incidentSession || !prototypeEngineReturnControl) return;
  prototypeEngineReturnControl.hidden = false;
  prototypeEngineReturnControl.disabled = false;
  prototypeEngineReturnControl.tabIndex = 0;
  prototypeEngineReturnControl.setAttribute("aria-label", "Close Report an Issue and return");
}

function isolateIncidentWorld() {
  // Preserve every background branch, including UI mounted outside the Shell.
  // Inert removes controls from the accessibility tree without changing the
  // world's aria-hidden-driven visual presentation. Engine Back stays in place.
  const isolated = new Set(), ancestors = new Set();
  const walk = parent => {
    for (const node of parent.children) {
      if (node === incidentOverlay || node === prototypeEngineReturnControl) continue;
      if (node.contains(prototypeEngineReturnControl) || node.contains(incidentOverlay)) {
        if (!ancestors.has(node)) {
          ancestors.add(node);
          incidentSession.backAncestors.push({ node, ariaHidden: node.getAttribute("aria-hidden") });
          node.removeAttribute("aria-hidden");
          incidentIsolationObserver?.observe(node, { childList: true });
        }
        walk(node);
      } else {
        if (!isolated.has(node)) {
          isolated.add(node);
          incidentSession.surfaces.push({ node, inert: node.getAttribute("inert") });
          incidentIsolationObserver?.observe(node, { attributes: true, attributeFilter: ["inert"] });
        }
        if (!node.inert) node.inert = true;
      }
    }
  };
  // Late UI and delayed world renders cannot reactivate the background.
  incidentIsolationObserver = new MutationObserver(() => { if (incidentSession) walk(document.body); });
  incidentIsolationObserver.observe(document.body, { childList: true });
  walk(document.body);
  syncIncidentBackControl();
}

function canOpenIncident() {
  return Boolean(incidentOverlay && incidentFrame && canOpenTrajectory() && !trajectorySession && !calendarSession && !contactSession &&
    !document.querySelector("dialog[open]"));
}

function measureIncidentViewport() {
  if (!incidentSession || !incidentOverlay) return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const bounds = portfolioEngine?.getBoundingClientRect();
  const engineStyle = portfolioEngine && getComputedStyle(portfolioEngine);
  const settledTop = engineStyle ? window.innerHeight - (parseFloat(engineStyle.bottom) || 0) - portfolioEngine.offsetHeight : bottom;
  const engineTop = bounds?.height ? Math.min(bounds.top, settledTop) : bottom;
  incidentOverlay.style.setProperty("--trajectory-top", top + "px");
  incidentOverlay.style.setProperty("--trajectory-height", Math.max(0, Math.min(bottom, engineTop) - top) + "px");
}

function scheduleIncidentViewport() {
  if (!incidentSession || incidentViewportFrame) return;
  incidentViewportFrame = requestAnimationFrame(() => { incidentViewportFrame = 0; measureIncidentViewport(); });
}

function finishIncidentClose(restoreFocus = true) {
  const session = incidentSession;
  if (!session) return;
  incidentSession = null;
  incidentAnimation?.cancel();
  incidentAnimation = null;
  incidentEngineObserver?.disconnect();
  incidentEngineObserver = null;
  for (const type of ["wheel", "touchmove"]) document.removeEventListener(type, blockIncidentBackgroundScroll, true);
  shell.removeEventListener("portfolio:engine-ready", scheduleIncidentViewport);
  cancelAnimationFrame(incidentViewportFrame);
  incidentViewportFrame = 0;
  incidentOverlay.hidden = true;
  incidentOverlay.inert = true;
  incidentOverlay.setAttribute("aria-hidden", "true");
  delete incidentOverlay.dataset.state;
  shell.removeAttribute("data-incident-open");
  incidentIsolationObserver?.disconnect();
  incidentIsolationObserver = null;
  session.surfaces.forEach(({ node, inert }) => {
    if (inert === null) node.removeAttribute("inert"); else node.setAttribute("inert", inert);
  });
  session.backAncestors.forEach(({ node, ariaHidden }) => {
    if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
  });
  updatePrototypeEngineReturnEmitter(session.source);
  document.title = session.title;
  if (restoreFocus) {
    session.scroll.forEach(({ node, top, left }) => { if (node.isConnected) node.scrollTo({ top, left, behavior: "instant" }); });
    syncShellMenuAvailability();
    const focus = session.focus?.isConnected && session.focus !== document.body &&
      !session.focus.closest('[inert], [hidden], [aria-hidden="true"]') && !session.focus.disabled && session.focus.getClientRects().length
      ? session.focus : (!portfolioRightEmitter?.disabled ? portfolioRightEmitter : null);
    focus?.focus({ preventScroll: true });
    // A cold overlay deliberately skips Portfolio's entry story; show its settled identity when revealed.
    if (session.fallback) showPortfolioBranding();
  }
}

function animateIncident(opening) {
  const previous = incidentAnimation;
  const style = previous ? getComputedStyle(incidentFrame) : null;
  const from = style ? { opacity: style.opacity, transform: style.transform }
    : { opacity: opening ? 0 : 1, transform: opening ? "scale(.88)" : "scale(1)" };
  previous?.cancel();
  incidentAnimation = null;
  incidentOverlay.dataset.state = opening ? "opening" : "closing";
  if (opening) incidentOverlay.querySelector("[data-incident-status]").textContent = "Opening terminal…";
  if (reducedMotion.matches || typeof incidentFrame.animate !== "function") {
    if (opening) settleIncidentConnection(); else finishIncidentClose();
    return;
  }
  const animation = incidentFrame.animate([from, { opacity: opening ? 1 : 0, transform: opening ? "scale(1)" : "scale(.88)" }], {
    duration: opening ? 420 : 280, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both",
  });
  incidentAnimation = animation;
  animation.finished.then(() => {
    if (incidentAnimation !== animation || !incidentSession) return;
    if (opening) { incidentAnimation = null; settleIncidentConnection(); animation.cancel(); }
    else finishIncidentClose();
  }).catch(() => {});
}

function getIncidentHistorySource() {
  const state = history.state;
  if (typeof state?.__v3IncidentSourceEntry !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(state.__v3IncidentSourceEntry) ||
    typeof state.__v3ShellPreviousRoute !== "string" || state.__v3ShellPreviousRoute.length > 2048) return null;
  try {
    const url = new URL(state.__v3ShellPreviousRoute, location.origin);
    const route = getRouteFromUrl(url.href);
    if (url.origin === location.origin && !url.username && !url.password && !route.isUnknown && !["home", "upcoming", "calendar", "contact", "report-issue"].includes(route.name)) {
      return { route, entry: state.__v3IncidentSourceEntry };
    }
  } catch { /* Invalid or stale metadata uses the safe Portfolio fallback. */ }
  return null;
}

function showIncidentOverlay({ fromHistory = false, forceFallback = false } = {}) {
  if (!incidentOverlay || !incidentFrame) return false;
  if (trajectorySession) finishTrajectoryClose(false);
  if (calendarSession) finishCalendarClose(false);
  if (contactSession) finishContactClose(false);
  if (incidentSession) { incidentSession.closeRequested = false; animateIncident(true); return true; }
  const historySource = getIncidentHistorySource();
  const sourceStillMounted = historySource && historySource.entry === v3RouteContext.entry && historySource.route.canonicalUrl === shellRenderedRoute?.canonicalUrl;
  const canReturnWithHistory = Boolean(historySource && (sourceStillMounted || fromHistory));
  const fallback = forceFallback || !shellRenderedRoute || shellRenderedRoute.name === "home" || shellRenderedRoute.isUnknown ||
    (fromHistory && !sourceStillMounted);
  if (fallback) {
    syncRoute(getRouteFromUrl(routePaths.portfolio), { shouldCanonicalize: false });
    applyPortfolioShellRouteContext();
    schedulePortfolioEngineReadyGate();
  }
  const source = shellRenderedRoute;
  const focus = shellMenuPanel?.contains(document.activeElement) ? portfolioRightEmitter : document.activeElement;
  resetShellMenu();
  incidentSession = {
    source, title: document.title, focus, fallback,
    sourceEntry: v3RouteContext.entry, canReturnWithHistory,
    scroll: [...getV3ResumeScrollers(source).values()].filter(Boolean).map(node => ({ node, top: node.scrollTop, left: node.scrollLeft })),
    surfaces: [], backAncestors: [],
  };
  isolateIncidentWorld();
  for (const type of ["wheel", "touchmove"]) document.addEventListener(type, blockIncidentBackgroundScroll, { capture: true, passive: false });
  shell.addEventListener("portfolio:engine-ready", scheduleIncidentViewport);
  measureIncidentViewport();
  incidentOverlay.hidden = false;
  incidentOverlay.inert = false;
  incidentOverlay.setAttribute("aria-hidden", "false");
  shell.setAttribute("data-incident-open", "");
  document.title = "Report an Issue - Voodoo Media V3.0.01";
  if (typeof ResizeObserver === "function" && portfolioEngine) {
    incidentEngineObserver = new ResizeObserver(scheduleIncidentViewport);
    incidentEngineObserver.observe(portfolioEngine);
  }
  incidentOverlay.querySelector("[data-incident-scroll]")?.scrollTo(0, 0);
  animateIncident(true);
  incidentClose?.focus({ preventScroll: true });
  return true;
}

function syncIncidentRoute(route) {
  if (route.name === "report-issue") return showIncidentOverlay();
  if (!incidentSession) return false;
  if (route.canonicalUrl === incidentSession.source.canonicalUrl) {
    if (incidentSession.sourceEntry !== history.state?.v3EntryId && route.name === "portfolio") {
      beginV3RouteContext(incidentSession.source, { navigationCause: "back-forward" });
    }
    animateIncident(false);
    return true;
  }
  finishIncidentClose(false);
  return false;
}

function navigateIncidentRoute(route, options) {
  if (route.name === "report-issue") {
    if (incidentSession && getRouteFromUrl().name === "report-issue") return true;
    if (!canOpenIncident()) return true;
    pushRouteUrl(route.canonicalUrl, { __v3IncidentSourceEntry: v3RouteContext.entry });
    syncIncidentRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (incidentSession && route.canonicalUrl === incidentSession.source.canonicalUrl) {
    pushRouteUrl(route.canonicalUrl, options.historyState || {});
    syncIncidentRoute(route);
    notifyV3AnalyticsView(route);
    return true;
  }
  if (incidentSession) finishIncidentClose(false);
  return false;
}

function handleIncidentHistory(event) {
  const route = getRouteFromUrlWithPrototypePrecedence();
  if (route.name !== "report-issue" && !incidentSession) return false;
  if (route.name !== "report-issue" && route.canonicalUrl !== incidentSession.source.canonicalUrl) {
    finishIncidentClose(false);
    return false;
  }
  shellHistoryIndex = getShellHistoryIndex(event.state);
  if (route.name === "report-issue") {
    // Match the existing history cancellation boundary; a stale sweep must never commit behind the HUD.
    cancelShellBackSweep();
    cancelBandRecordOpening();
    cancelZhentoRhythmEntry();
    cancelAdminStationTravel();
    showIncidentOverlay({ fromHistory: true, forceFallback: !incidentSession && !canOpenIncident() });
  } else syncIncidentRoute(route);
  notifyV3AnalyticsView(route);
  return true;
}

function closeIncidentOverlay() {
  const session = incidentSession;
  if (!session || session.closeRequested || incidentOverlay.dataset.state === "closing" || getRouteFromUrl().name !== "report-issue") return;
  session.closeRequested = true;
  if (session.canReturnWithHistory) history.back();
  else {
    replaceRouteUrl(session.source.canonicalUrl);
    syncIncidentRoute(session.source);
    notifyV3AnalyticsView(session.source);
  }
}

incidentClose?.addEventListener("click", closeIncidentOverlay);
document.addEventListener("keydown", event => {
  if (!incidentSession) return;
  if (event.key === "Tab") {
    const controls = [...incidentOverlay.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), prototypeEngineReturnControl]
      .filter(node => node && !node.disabled && !node.closest('[inert], [hidden]') && node.getClientRects().length);
    const index = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus({ preventScroll: true });
  }
  // Engine Back stays actionable, but must not scroll the preserved world.
  if (!incidentOverlay.contains(event.target) && ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"].includes(event.key)) event.preventDefault();
  if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); closeIncidentOverlay(); }
}, true);
document.addEventListener("focusin", event => {
  if (incidentSession && !incidentOverlay.contains(event.target) && !prototypeEngineReturnControl?.contains(event.target)) incidentClose?.focus({ preventScroll: true });
});
function blockIncidentBackgroundScroll(event) {
  if (incidentSession && !incidentOverlay.contains(event.target)) event.preventDefault();
}
window.addEventListener("resize", scheduleIncidentViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleIncidentViewport, { passive: true });
window.visualViewport?.addEventListener("scroll", scheduleIncidentViewport, { passive: true });
const settleIncidentMotion = () => { if (reducedMotion.matches) incidentAnimation?.finish(); };
if (typeof reducedMotion.addEventListener === "function") reducedMotion.addEventListener("change", settleIncidentMotion);
else reducedMotion.addListener(settleIncidentMotion);


incidentOverlay?.addEventListener("focusin", event => {
  const viewport = incidentOverlay.querySelector("[data-incident-scroll]");
  if (!viewport?.contains(event.target) || event.target === viewport) return;
  const bounds = viewport.getBoundingClientRect(), target = event.target.getBoundingClientRect();
  if (target.top < bounds.top + 8) viewport.scrollTop += target.top - bounds.top - 8;
  else if (target.bottom > bounds.bottom - 8) viewport.scrollTop += target.bottom - bounds.bottom + 8;
});

function initShellMenu() {
  if (!portfolioRightEmitter || !shellMenuPanel || portfolioRightEmitter.dataset.shellMenuBound === "true") return;
  portfolioRightEmitter.dataset.shellMenuBound = "true";
  portfolioRightEmitter.addEventListener("click", handleShellMenuToggle);
  shellMenuPanel.querySelectorAll("[data-shell-menu-route]").forEach(link => link.addEventListener("click", handleShellMenuDestination));
  shellMenuPanel.querySelector("[data-shell-menu-trajectory]")?.addEventListener("click", handleShellMenuTrajectory);
  shellMenuPanel.addEventListener("keydown", isolateShellMenuKeys);
  shellMenuPanel.addEventListener("transitionend", settleShellMenuRetraction);
  shellMenuPanel.addEventListener("transitioncancel", settleShellMenuRetraction);
  // Cold-entry CSS can settle without another route/ownership mutation.
  const settleEngineMenu = event => { if (event.target === portfolioEngine) syncShellMenuAvailability(); };
  portfolioEngine.addEventListener("transitionend", settleEngineMenu);
  portfolioEngine.addEventListener("transitioncancel", settleEngineMenu);
  portfolioEngine.addEventListener("animationend", settleEngineMenu);
  window.addEventListener("keydown", handleShellMenuEscape, true);
  document.addEventListener("pointerdown", handleShellMenuOutside, true);
  document.addEventListener("focusin", handleShellMenuFocus);
  // Observe only ownership roots, not photo tiles or per-frame animation styles.
  const ownershipObserver = new MutationObserver(records => {
    if (records.some(record => record.type === 'childList')) observeOwnership();
    if (records.some(record => record.type === 'childList' || record.oldValue !== record.target.getAttribute(record.attributeName))) {
      syncShellMenuAvailability();
    }
  });
  const observeOwner = element => {
    if (element) ownershipObserver.observe(element, { attributes: true, attributeOldValue: true,
      attributeFilter: ['class', 'hidden', 'inert', 'open', 'aria-hidden', 'data-portfolio-engine-ready',
        'data-world-landing-phase', 'data-portfolio-gateway-state'], childList: element === shell });
  };
  const observeOwnership = () => {
    // Person Event Archive and preferences mount lazily. Track their visibility
    // wrappers as well, releasing detached owners when the Shell mounts change.
    ownershipObserver.disconnect();
    const owners = new Set([shell, portfolioEngine, musicNexusShell, globalMenuDrawer, trajectoryOverlay]);
    document.querySelectorAll('dialog, [aria-modal="true"], #v3-privacy-preferences').forEach(modal => {
      for (let owner = modal; owner && owner !== shell && owner !== document.body; owner = owner.parentElement) owners.add(owner);
    });
    owners.forEach(observeOwner);
    ownershipObserver.observe(document.body, { childList: true });
  };
  observeOwnership();
  window.addEventListener("resize", scheduleShellMenuPosition, { passive: true });
  window.addEventListener("orientationchange", scheduleShellMenuPosition, { passive: true });
  window.visualViewport?.addEventListener("resize", scheduleShellMenuPosition, { passive: true });
  window.visualViewport?.addEventListener("scroll", scheduleShellMenuPosition, { passive: true });
  window.addEventListener("pagehide", () => {
    resetShellMenu();
    shellMenuPreviewPending = false;
    portfolioRightEmitter.disabled = true;
    portfolioRightEmitter.tabIndex = -1;
    portfolioRightEmitter.setAttribute("aria-hidden", "true");
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) syncShellMenuAvailability(); });
  if (typeof reducedMotion.addEventListener === "function") reducedMotion.addEventListener("change", syncShellMenuMotion);
  else reducedMotion.addListener(syncShellMenuMotion);
}

// Shell tracks arrival and coordinates its native landing clock; transport and Router retain ownership.
const worldLandingProfiles = Object.freeze({
  battleground: Object.freeze({ world: "daiion", route: routePaths.wrestling,
    landing: "route-adopted", selector: "[data-daiion-information-selector]",
    completionAnimation: "daiionArchiveStatsPanelProject" }),
  soundtrack: Object.freeze({ world: "zhento", route: routePaths.music,
    landing: "route-adopted", selector: "[data-music-landing-stats]",
    completionAnimation: "zhentoStatsPanelProject" }),
});
const worldLandingNextPhase = Object.freeze({
  departure: "preparing", preparing: "transport", transport: "landing", landing: "ready",
});
let worldLandingGeneration = 0;
let activeWorldLanding = null;
let lastWorldLanding = null;

// Presentation is a projection of the coordinator, never an independent arrival state.
function syncWorldLandingPresentation() {
  if (!shell) return;
  if (activeWorldLanding) {
    shell.dataset.worldLandingWorld = activeWorldLanding.profile.world;
    shell.dataset.worldLandingPhase = activeWorldLanding.phase;
  } else {
    delete shell.dataset.worldLandingWorld;
    delete shell.dataset.worldLandingPhase;
  }
}

function getWorldLandingInteractionRoot(instance = activeWorldLanding) {
  return instance?.profile.world === "daiion" ? portfolioWorldGateway
    : instance?.profile.world === "zhento" ? musicNexusShell : null;
}

function isWorldLandingInteractionBlocked(world) {
  return Boolean(activeWorldLanding && activeWorldLanding.profile.world === world);
}

function blockWorldLandingActivation(event) {
  if (!activeWorldLanding || !getWorldLandingInteractionRoot()?.contains(event.target)
    || (event.type === "keydown" && event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
shell?.addEventListener("click", blockWorldLandingActivation, true);
shell?.addEventListener("keydown", blockWorldLandingActivation, true);

function advanceWorldLanding(instance, phase) {
  if (!instance || activeWorldLanding !== instance || instance.token !== worldLandingGeneration
    || (phase === "ready" && !instance.completionAccepted)
    || (phase !== "cancelled" && worldLandingNextPhase[instance.phase] !== phase)) return false;
  instance.phase = phase;
  instance.history.push({ phase, at: performance.now() });
  if (phase === "ready" || phase === "cancelled") {
    instance.cancelCompletion?.();
    if (phase === "ready") getWorldLandingInteractionRoot(instance).inert = false;
    activeWorldLanding = null;
    lastWorldLanding = instance;
  }
  syncWorldLandingPresentation();
  return true;
}

function beginWorldLanding(worldName) {
  advanceWorldLanding(activeWorldLanding, "cancelled");
  const profile = worldLandingProfiles[worldName];
  if (!profile) return null;
  const instance = { token: ++worldLandingGeneration, gatewayGeneration: portfolioGatewayGeneration, profile, phase: "departure",
    history: [{ phase: "departure", at: performance.now() }], landingEpoch: null };
  activeWorldLanding = instance;
  getWorldLandingInteractionRoot(instance).inert = true;
  syncWorldLandingPresentation();
  return instance;
}

function trackWorldLandingMilestone(instance, milestone) {
  if (!instance) return;
  const phase = milestone === "preparation-start" ? "preparing"
    : milestone === "transport-start" ? "transport"
    : milestone === instance.profile.landing ? "landing" : null;
  if (phase && advanceWorldLanding(instance, phase) && phase === "landing" && instance.profile.world === "zhento"
    && !isPortfolioEngineReducedMotion()) {
    // Start the arrival clock at adoption, while transport still keeps the retained interface hidden.
    shell.dataset.musicTransportEntry = "arriving";
  }
}

function completeWorldLanding(instance, source) {
  if (!instance || activeWorldLanding !== instance || instance.token !== worldLandingGeneration
    || instance.gatewayGeneration !== portfolioGatewayGeneration || instance.phase !== "landing" || location.pathname !== instance.profile.route
    || (!instance.completionVerified && !(source === "reduced-motion" && isPortfolioEngineReducedMotion()))) return false;
  instance.completionAccepted = true;
  instance.completionSource = source;
  return advanceWorldLanding(instance, "ready");
}

function synchronizeWorldLandingClock(instance, interfaceAnimation) {
  if (activeWorldLanding !== instance || instance.token !== worldLandingGeneration
    || instance.gatewayGeneration !== portfolioGatewayGeneration || instance.phase !== "landing"
    || isPortfolioEngineReducedMotion()) return;
  // The reference interface's native start is the epoch, including work already elapsed under transport.
  instance.landingEpoch ??= interfaceAnimation?.startTime ?? document.timeline.currentTime;
  if (instance.profile.world !== "zhento") return; // Da�ion's established native schedule remains untouched.
  const names = new Set(["zhentoTransportIdentityProject", "zhentoIdentityResolve", "zhentoHudReveal",
    "zhentoStatsPanelProject", "daiionArchiveStatsProjectionLine", "daiionArchiveStatsContentResolve",
    "daiionArchiveStatsLabelResolve"]);
  getWorldLandingInteractionRoot(instance).getAnimations({ subtree: true }).forEach((animation) => {
    if (names.has(animation.animationName) && animation.startTime !== instance.landingEpoch) {
      animation.startTime = instance.landingEpoch;
    }
  });
}

function waitForWorldLandingCompletion(instance) {
  if (instance.completionPromise) return instance.completionPromise;
  const panel = getWorldLandingInteractionRoot(instance)?.querySelector(instance.profile.selector);
  if (!panel) {
    instance.completionVerified = true;
    return Promise.resolve(completeWorldLanding(instance, "no-interface"));
  }
  instance.completionPromise = new Promise((resolve) => {
    let settled = false, animation = null, timer = 0, frame = 0, fallbackDuration = 0;
    const dispose = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      panel.removeEventListener("animationend", onEnd);
      instance.cancelCompletion = null;
      resolve(instance.phase === "ready");
    };
    const finish = (source) => {
      if (settled || activeWorldLanding !== instance || instance.token !== worldLandingGeneration
        || instance.gatewayGeneration !== portfolioGatewayGeneration || instance.phase !== "landing" || location.pathname !== instance.profile.route) return;
      if (!isPortfolioEngineReducedMotion()) {
        animation ||= panel.getAnimations().find((item) => item.animationName === instance.profile.completionAnimation);
        if (animation) {
          const end = animation.effect.getComputedTiming().endTime;
          if (animation.playState !== "finished" && !(animation.playState === "running" && animation.currentTime >= end)) return;
        } else {
          const started = instance.history.find((item) => item.phase === "landing").at;
          const style = getComputedStyle(panel);
          if (performance.now() - started < fallbackDuration || style.visibility !== "visible" || Number(style.opacity) < .99) return;
        }
      }
      instance.completionVerified = true;
      completeWorldLanding(instance, source);
    };
    const onEnd = (event) => {
      if (event.target === panel && event.animationName === instance.profile.completionAnimation) finish("animationend");
    };
    instance.cancelCompletion = dispose;
    panel.addEventListener("animationend", onEnd);
    // Derive the watchdog from the existing CSS clock; it never shortens the authored reveal.
    frame = requestAnimationFrame(() => {
      if (settled) return;
      animation = panel.getAnimations().find((item) => item.animationName === instance.profile.completionAnimation);
      synchronizeWorldLandingClock(instance, animation);
      let remaining;
      if (animation) {
        remaining = Math.max(0, animation.effect.getComputedTiming().endTime - (animation.currentTime || 0));
        animation.finished.then(() => finish("animation-finished")).catch(() => {});
      } else {
        const style = getComputedStyle(panel), index = style.animationName.split(",").map((name) => name.trim()).indexOf(instance.profile.completionAnimation);
        const milliseconds = (value) => parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000) || 0;
        const times = (value) => value.split(",").map(milliseconds);
        const durations = times(style.animationDuration), delays = times(style.animationDelay);
        fallbackDuration = index < 0 ? 0 : durations[index % durations.length] + delays[index % delays.length];
        const started = instance.history.find((item) => item.phase === "landing").at;
        remaining = Math.max(0, fallbackDuration - (performance.now() - started));
      }
      timer = window.setTimeout(() => finish("fallback"), remaining + 50);
    });
  });
  return instance.completionPromise;
}

let daiionGatewayTransition = null;
const daiionGatewayArtworkReady = new Map();
function prepareDaiionGatewayArtwork(worldName = "battleground") {
  if (!daiionGatewayArtworkReady.has(worldName)) {
    const image = new Image();
    const request = { image, ready: false, promise: null };
    image.src = new URL(getPortfolioGatewayBackgroundSrc(worldName), location.origin + "/").href;
    request.promise = image.decode().then(() => { request.ready = true; return true; }, () => {
      if (daiionGatewayArtworkReady.get(worldName) === request) daiionGatewayArtworkReady.delete(worldName);
      return false;
    });
    daiionGatewayArtworkReady.set(worldName, request);
  }
  return daiionGatewayArtworkReady.get(worldName).promise;
}
function releaseDaiionGatewayPassage(entry) {
  entry?.animations.forEach((animation) => animation.cancel());
  if (entry) entry.animations.length = 0;
  entry?.layer?.remove();
  entry?.blendStyles?.forEach(({ element, opacity, opacityPriority, willChange, willChangePriority }) => {
    element.style.setProperty("opacity", opacity, opacityPriority);
    element.style.setProperty("will-change", willChange, willChangePriority);
  });
  entry?.revealStyles?.forEach(({ element, properties }) => {
    properties.forEach(([name, value, priority]) => element.style.setProperty(name, value, priority));
  });
  const aperture = entry?.revealWrapper;
  if (aperture) {
    if (aperture.artwork.parentNode === aperture.node) aperture.parent.insertBefore(aperture.artwork,
      aperture.next?.parentNode === aperture.parent ? aperture.next : null);
    aperture.node.remove();
  }
  if (entry) { entry.layer = null; entry.blendStyles = null; entry.revealStyles = null; entry.revealWrapper = null; }
  if (shell) { delete shell.dataset.daiionEntryStage; delete shell.dataset.daiionWorldExchange; }
  if (entry?.worldName === "battleground") syncAmbientMotion();
}

function resolveMusicTransportArrival(entry) {
  trackWorldLandingMilestone(entry.landing, "landing-frame-start");
  // The wave retires at 940ms; this same generation owns the retained landing until its frame resolves.
  releaseDaiionGatewayPassage(entry);
  const completion = waitForWorldLandingCompletion(entry.landing);
  shell.dataset.musicTransportEntry = "resolving";
  return completion;
}

function cancelDaiionGatewayTransition() {
  const entry = daiionGatewayTransition;
  advanceWorldLanding(entry?.landing, "cancelled");
  daiionGatewayTransition = null;
  entry?.cancelArrival?.();
  clearTimeout(entry?.readyTimer);
  entry?.cancelReady?.();
  if (entry && portfolioZhentoIdentification?.dataset.identificationWorld === entry.worldName) setPortfolioZhentoIdentification(false);
  releaseDaiionGatewayPassage(entry);
  if (entry && portfolioWorldGateway) portfolioWorldGateway.inert = entry.wasInert;
  if (entry?.worldName === "soundtrack") {
    if (entry.promoted && getRouteFromUrl().name === "music") {
      shell.dataset.musicTransportEntry = "settled";
      musicNexusShell.inert = false;
      clearPortfolioGatewayState({ transitionAlreadyCancelled: true });
    } else {
      delete shell.dataset.musicTransportEntry;
      musicNexusShell.setAttribute("aria-hidden", "true");
      musicNexusShell.inert = true;
    }
  }
}

function startDaiionGatewayTransition(worldName = "battleground") {
  cancelDaiionGatewayTransition();
  const entry = { worldName, generation: portfolioGatewayGeneration, animations: [], layer: null, promoted: false, wasInert: portfolioWorldGateway.inert };
  entry.landing = beginWorldLanding(worldName);
  daiionGatewayTransition = entry;
  portfolioWorldGateway.inert = true;
  const current = () => daiionGatewayTransition === entry && entry.generation === portfolioGatewayGeneration;
  const promote = ({ settleLegacyProperties = true, confirmationDelay = 320 } = {}) => {
    if (!current() || entry.promoted || window.location.pathname !== routePaths.portfolio) return;
    // Read visualViewport before presentation writes: its width getter otherwise forces their layout.
    const measured = entry.viewportMetrics;
    entry.viewportUnchanged = Boolean(measured
      && measured.width === window.innerWidth && measured.height === window.innerHeight
      && measured.visualWidth === window.visualViewport?.width
      && measured.visualHeight === window.visualViewport?.height);
    entry.promoted = true;
    shell.dataset.daiionEntryStage = "covered";
    shell.dataset.portfolioGatewayState = "filling-screen";
    // Decoded destination art replaces the world beneath the continuing transparent wave.
    applyPortfolioGatewaySettledFrame({ commitLayout: !entry.viewportMetrics, settleLegacyProperties });
    shell.classList.add("is-portfolio-world-arrived");
    if (worldName === "battleground") setPortfolioEngineHudCurrentView("Outskirts of Daiion");
    handoffPortfolioGatewayRoute(worldName, { confirmationDelay });
    trackWorldLandingMilestone(entry.landing, "route-adopted");
    syncPortfolioGatewayTriggerState();
  };
  entry.finishImmediately = () => {
    if (!current()) return;
    trackWorldLandingMilestone(entry.landing, "transport-start");
    entry.animations.forEach((animation) => animation.cancel());
    promote();
    if (entry.promoted && shell.dataset.portfolioGatewayHandoff !== "complete") {
      clearPortfolioGatewayRouteHandoffTimer();
      confirmPortfolioGatewayRouteHandoff(worldName, entry.generation);
    }
    if (entry.promoted) {
      trackWorldLandingMilestone(entry.landing, entry.landing.profile.landing);
      completeWorldLanding(entry.landing, "reduced-motion");
    }
    cancelDaiionGatewayTransition();
  };
  trackWorldLandingMilestone(entry.landing, "preparation-start");
  if (worldName === "soundtrack") {
    shell.dataset.musicTransportEntry = "prepared";
    showMusicNexusLanding({ shouldScroll: false });
    // Prepare the destination's own scroller before motion; adoption need not reset it again.
    resetShellScroller(musicNexusShell);
    entry.destinationScroller = musicNexusShell;
    entry.destinationScrollerWasAtOrigin = musicNexusShell.scrollTop === 0 && musicNexusShell.scrollLeft === 0;
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.inert = true;
  }
  if (isPortfolioEngineReducedMotion()) {
    entry.finishImmediately();
    return;
  }
  const artworkReady = prepareDaiionGatewayArtwork(worldName);
  entry.scroller = getActiveShellScroller({ name: "portfolio" });
  entry.scrollerWasAtOrigin = Boolean(entry.scroller && entry.scroller.scrollTop === 0 && entry.scroller.scrollLeft === 0);
  // Measure the persistent Shell before motion, not twice during the 140ms world exchange.
  updateViewportMetrics();
  entry.viewportMetrics = {
    width: window.innerWidth, height: window.innerHeight,
    visualWidth: window.visualViewport?.width, visualHeight: window.visualViewport?.height,
  };
  const viewport = portfolioWorldGateway.getBoundingClientRect();
  // Inspect the departure tracks after hidden destination preparation and geometry reads.
  // This batches their style flush; the native timeline epoch and 800ms gate are unchanged.
  const identificationDeparture = !portfolioZhentoIdentification?.hidden &&
    portfolioZhentoIdentification?.dataset.identificationWorld === worldName
    ? reversePortfolioZhentoIdentification(entry) : null;
  const width = viewport.width, height = viewport.height;
  const center = { x: width / 2, y: height * .42 };
  const radius = Math.min(width * .29, height * .26, 320);
  const farthestCorner = Math.hypot(Math.max(center.x, width - center.x), Math.max(center.y, height - center.y));
  // Primary CSS ellipse: transparent to 86%, shortest radius 98%, center shifted 2%.
  // Its conservative clear interior must exceed every corner plus the feather safety margin.
  const clearInteriorRatio = .86 * .98 - .02;
  const exitMargin = 24;
  const exitTime = 560;
  const clearScale = (farthestCorner + exitMargin + 1) / (clearInteriorRatio * radius);
  entry.ringExitGate = { farthestCorner, radius, clearInteriorRatio, exitMargin, exitTime, clearScale };
  const layer = document.createElement("div");
  layer.className = "daiion-gateway-passage";
  layer.setAttribute("aria-hidden", "true");
  layer.style.setProperty("--daiion-portal-x", `${center.x}px`);
  layer.style.setProperty("--daiion-portal-y", `${center.y}px`);
  layer.style.setProperty("--daiion-portal-size", `${radius * 2}px`);
  layer.style.setProperty("--daiion-world-width", `${width}px`);
  layer.style.setProperty("--daiion-world-height", `${height}px`);
  layer.style.setProperty("--daiion-world-x", `${radius - center.x}px`);
  layer.style.setProperty("--daiion-world-y", `${radius - center.y}px`);
  const emitterPoints = [];
  const feeds = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  feeds.classList.add("daiion-gateway-feeds");
  feeds.setAttribute("viewBox", `0 0 ${width} ${height}`);
  for (const [index, emitter] of [portfolioEngineScanAnchor, portfolioRightEmitter].entries()) {
    const rect = emitter?.getBoundingClientRect();
    if (!rect) continue;
    const x = rect.left + rect.width / 2 - viewport.left;
    const y = rect.top + rect.height / 2 - viewport.top;
    emitterPoints.push({ x, y });
    const endX = center.x + (index ? radius : -radius) * .72;
    const endY = center.y + radius * .7;
    const path = document.createElementNS(feeds.namespaceURI, "path");
    path.setAttribute("d", `M ${x} ${y} Q ${x} ${center.y + radius * 1.6} ${endX} ${endY}`);
    path.setAttribute("pathLength", "1");
    feeds.append(path);
    const wisp = path.cloneNode();
    wisp.classList.add("daiion-gateway-feed-wisp");
    wisp.setAttribute("d", `M ${x} ${y} Q ${x + (index ? -24 : 24)} ${center.y + radius * 1.35} ${endX} ${endY}`);
    feeds.append(wisp);
  }
  if (emitterPoints.length === 2) {
    const charge = document.createElementNS(feeds.namespaceURI, "path");
    charge.classList.add("daiion-gateway-feed-charge");
    charge.setAttribute("d", `M ${emitterPoints[0].x} ${emitterPoints[0].y} L ${emitterPoints[1].x} ${emitterPoints[1].y}`);
    charge.setAttribute("pathLength", "1");
    feeds.prepend(charge);
  }
  const portal = document.createElement("div");
  portal.className = "daiion-gateway-portal";
  const depth = document.createElement("div");
  depth.className = "daiion-gateway-portal__depth";
  const rim = document.createElement("div");
  rim.className = "daiion-gateway-portal__rim";
  portal.append(depth, rim);
  // Reference world entry: 580ms portal, 560ms outward transport, 380ms dissipation.
  // Worlds share geometry, material and timing; only artwork, palette and arrival adapter differ.
  const transport = document.createElement("div");
  transport.className = "daiion-gateway-transport";
  const rings = Array.from({ length: 2 }, (_, index) => {
    const ring = document.createElement("div");
    ring.className = `daiion-gateway-wave daiion-gateway-wave--${index + 1}`;
    transport.append(ring);
    return ring;
  });
  const streaks = document.createElementNS(feeds.namespaceURI, "svg");
  streaks.classList.add("daiion-gateway-transport-streaks");
  streaks.setAttribute("viewBox", "-140 -140 280 280");
  for (let index = 0; index < 18; index += 1) {
    const angle = index * 2.39996;
    const inner = 83 + (index % 4) * 4;
    const outer = inner + 9 + (index % 3) * 8;
    const path = document.createElementNS(feeds.namespaceURI, "path");
    path.setAttribute("d", `M ${Math.cos(angle) * inner} ${Math.sin(angle) * inner} Q ${Math.cos(angle + .018) * (inner + 9)} ${Math.sin(angle + .018) * (inner + 9)} ${Math.cos(angle + .026) * outer} ${Math.sin(angle + .026) * outer}`);
    streaks.append(path);
  }
  transport.append(streaks);
  layer.append(feeds, portal, transport);
  portfolioWorldGateway.append(layer);
  entry.layer = layer;
  shell.dataset.daiionEntryStage = "preparing";
  const createAnimation = (node, frames, options) => {
    const animation = node.animate(frames, { easing: "cubic-bezier(.2,.74,.24,1)", fill: "both", ...options });
    entry.animations.push(animation);
    return animation;
  };
  const animate = (node, frames, options) => createAnimation(node, frames, options).finished.catch(() => {});
  void (async () => {
    const worldArtwork = portfolioWorldGateway.querySelector(".portfolio-world-gateway-background");
    const prepareWorldExchange = () => {
      const backdropCandidates = [...shell.querySelectorAll(".portfolio-observatory-layer, .cinema-fire-bg, .ambient-void-stars, .nebula-stage")];
      const sourceBackdrops = backdropCandidates.filter((element) => !backdropCandidates.some((parent) => parent !== element && parent.contains(element)));
      entry.blendStyles = [];
      if (worldArtwork) {
        // Prepare the decoded destination without exposing it before the rim releases.
        shell.dataset.daiionWorldExchange = "active";
        [worldArtwork, ...sourceBackdrops].forEach((element) => {
          entry.blendStyles.push({
            element, opacity: element.style.opacity, opacityPriority: element.style.getPropertyPriority("opacity"),
            willChange: element.style.willChange, willChangePriority: element.style.getPropertyPriority("will-change"),
          });
          element.style.opacity = element === worldArtwork ? "0" : "1";
          element.style.willChange = "opacity";
        });
      }
    };
    if (identificationDeparture) prepareWorldExchange();
    // Start the visible 580ms clock only after decode: geometry must not advance behind late artwork.
    const ready = await Promise.race([artworkReady, new Promise((resolve) => { entry.cancelReady = resolve; entry.readyTimer = setTimeout(() => resolve(false), 5000); })]);
    clearTimeout(entry.readyTimer);
    entry.cancelReady = null;
    // Decode and reverse identification run concurrently in the existing preparation phase.
    // Native animation completion, not an added transport timer, releases the portal.
    if (identificationDeparture) await identificationDeparture;
    if (!current()) return;
    if (!ready) { clearPortfolioGatewayState(); syncPortfolioGatewayTriggerState(); return; }
    if (!entry.blendStyles) prepareWorldExchange();
    const ringCurve = [.16, .45, .55, .85];
    const ringEasing = `cubic-bezier(${ringCurve.join(",")})`;
    const apertureRadius = radius * .98 * .94;
    const apertureShift = -.02 * radius;
    const apertureTransform = (scale, angle = 0) =>
      `translate(-50%, -50%) rotate(${angle}deg) scale(${scale}) translateX(${apertureShift}px)`;
    if (worldArtwork) {
      // A cached feathered aperture transforms with the primary. Its existing artwork is inverse-transformed.
      // Precompute compensation before visible motion, never from an animation-frame callback.
      const aperture = document.createElement("div");
      aperture.className = "daiion-gateway-aperture";
      aperture.style.cssText = `left:${center.x}px;top:${center.y}px;width:${apertureRadius * 2}px;height:${apertureRadius * 2}px;--daiion-aperture-feather:${8 / clearScale}px`;
      aperture.style.transform = apertureTransform(1.035);
      entry.revealWrapper = { node: aperture, artwork: worldArtwork, parent: worldArtwork.parentNode, next: worldArtwork.nextSibling };
      const properties = ["width", "height", "top", "right", "bottom", "left", "transform", "transform-origin"];
      entry.revealStyles = [{ element: worldArtwork, properties: properties.map((name) =>
        [name, worldArtwork.style.getPropertyValue(name), worldArtwork.style.getPropertyPriority(name)]) }];
      worldArtwork.parentNode.insertBefore(aperture, worldArtwork);
      aperture.append(worldArtwork);
      worldArtwork.style.width = `${width}px`;
      worldArtwork.style.height = `${height}px`;
      worldArtwork.style.inset = "0 auto auto 0";
      worldArtwork.style.transformOrigin = "0 0";
      worldArtwork.style.willChange = "transform";
      const bezier = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
      const progress = (time) => {
        let low = 0, high = 1;
        for (let n = 0; n < 22; n += 1) {
          const mid = (low + high) / 2;
          if (bezier(mid, ringCurve[0], ringCurve[2]) < time) low = mid; else high = mid;
        }
        return bezier((low + high) / 2, ringCurve[1], ringCurve[3]);
      };
      const pose = (time) => {
        const p = time <= exitTime ? progress(time / exitTime) : (time - exitTime) / (940 - exitTime);
        return time <= exitTime
          ? { scale: 1.035 + (clearScale - 1.035) * p, angle: -6 * p }
          : { scale: clearScale + (clearScale / .8 * 1.27 - clearScale) * p, angle: -6 - 4 * p };
      };
      const compensate = ({ scale, angle }) =>
        `translate3d(${apertureRadius - apertureShift}px,${apertureRadius}px,0) scale3d(${1 / scale},${1 / scale},1) rotate(${-angle}deg) translate3d(${-center.x}px,${-center.y}px,0)`;
      const samples = [{ time: 0, ...pose(0) }];
      let maxError = 0;
      const subdivide = (start, end) => {
        const a = pose(start), b = pose(end);
        let error = 0;
        for (const fraction of [.25, .5, .75]) {
          const exact = pose(start + (end - start) * fraction);
          const inverse = (1 - fraction) / a.scale + fraction / b.scale;
          const angleError = Math.abs(exact.angle - (a.angle + (b.angle - a.angle) * fraction)) * Math.PI / 180;
          error = Math.max(error, farthestCorner * (Math.abs(exact.scale * inverse - 1) + angleError));
        }
        if (error > .12 && end - start > .25) { const mid = (start + end) / 2; subdivide(start, mid); subdivide(mid, end); }
        else { maxError = Math.max(maxError, error); samples.push({ time: end, ...b }); }
      };
      for (let time = 0; time < 940; time += 4) subdivide(time, Math.min(time + 4, 940));
      entry.revealCompensation = { maxError, keyframes: samples.map((sample) =>
        ({ offset: sample.time / 940, transform: compensate(sample), easing: "linear" })) };
      worldArtwork.style.transform = compensate(pose(0));
    }
    shell.dataset.daiionEntryStage = "portal";
    trackWorldLandingMilestone(entry.landing, "transport-start");
    await Promise.all([
      // Explicit WAAPI from-state is paint-safe; the audited jump came from .72 scale and front-loaded easing.
      animate(portal, [{ opacity: .55, transform: "translate(-50%, -50%) scale(.06)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1.035)" }], { duration: 580, easing: "linear" }),
      animate(rim, [{ transform: "rotate(-24deg) scale(.98)", opacity: .2 }, { transform: "rotate(4deg) scale(.99)", opacity: .72, offset: .74 }, { transform: "rotate(8deg) scale(1.06)", opacity: 1 }], { duration: 580 }),
      animate(depth, [{ transform: "scale(1.08) skewY(-2deg)" }, { transform: "scale(.99) skewY(1.5deg)", offset: .82 }, { transform: "scale(1.04) skewY(-.8deg)" }], { duration: 580 }),
      animate(rings[0], [{ opacity: 0, transform: "translate(-50%, -50%) scale(.8333)" }, { opacity: .62, transform: "translate(-50%, -50%) scale(1.035)" }], { delay: 460, duration: 120, easing: "linear" }),
      ...[...feeds.children].map((path) => animate(path, [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0, opacity: .9, offset: .66 }, { strokeDashoffset: -.25, opacity: 0 }], { duration: 580 })),
    ]);
    if (!current()) return;
    shell.dataset.daiionEntryStage = "transport";
    const peak = clearScale / .8;
    const waveTransform = (scale, angle = 0) => `translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`;
    const transportAnimationIndex = entry.animations.length;
    const boundary = exitTime / 940;
    const waveAnimations = rings.map((ring, index) => createAnimation(ring, [
      { transform: waveTransform(index ? 1 : 1.035, index * -9), easing: ringEasing },
      { transform: waveTransform(peak * (index ? .61 : .8), index ? 8 : -6), offset: boundary, easing: "linear" },
      { transform: waveTransform(peak * (index ? 1.12 : 1.27), index ? 16 : -10) },
    ], { duration: 940, easing: "linear" }));
    entry.primaryWave = waveAnimations[0];
    let exchange = Promise.resolve();
    if (worldArtwork) {
      entry.worldReveal = createAnimation(entry.revealWrapper.node, [
        { transform: apertureTransform(1.035), easing: ringEasing },
        { transform: apertureTransform(peak * .8, -6), offset: boundary, easing: "linear" },
        { transform: apertureTransform(peak * 1.27, -10) },
      ], { duration: 940, easing: "linear" });
      entry.worldCompensation = createAnimation(worldArtwork, entry.revealCompensation.keyframes,
        { duration: 940, easing: "linear" });
      // Preserve the safe adoption clock, but remove the old late whole-world cross-fade.
      // Backwards fill exposes only the already-installed aperture from the first transport frame.
      exchange = animate(worldArtwork, [{ opacity: 1 }, { opacity: 1 }], { delay: exitTime, duration: 140, easing: "linear" });
    }
    const waveMotion = Promise.all([
      ...waveAnimations.map((animation) => animation.finished.catch(() => {})),
      animate(streaks, [
        { transform: waveTransform(.92) },
        { transform: waveTransform(peak * .83, 4), offset: boundary },
        { transform: waveTransform(peak * 1.36, 7) },
      ], { duration: 940, easing: "linear" }),
      ...rings.map((ring, index) => animate(ring, [{ opacity: index ? .32 : .78 }, { opacity: 0 }], { delay: exitTime, duration: 380, easing: "linear", fill: "forwards" })),
      animate(streaks, [{ opacity: .56 }, { opacity: 0 }], { delay: exitTime, duration: 380, easing: "linear", fill: "forwards" }),
      animate(portal, [{ opacity: 1 }, { opacity: 0 }], { delay: 0, duration: 100, fill: "forwards" }),
    ]);
    const expansion = Promise.all([
      ...rings.map((ring, index) => animate(ring, [{ opacity: index ? 0 : .62 }, { opacity: index ? .3 : .8, offset: .18 }, { opacity: index ? .32 : .78 }], { duration: 560, easing: "cubic-bezier(.16,.45,.55,.85)", fill: "none" })),
      animate(streaks, [{ opacity: 0 }, { opacity: .8, offset: .2 }, { opacity: .56 }], { duration: 560, easing: "linear", fill: "none" }),
      animate(rim, [{ opacity: 1, transform: "rotate(8deg) scale(1.06)" }, { opacity: .35, transform: "rotate(74deg) scale(1.06)" }], { duration: 560 }),
      // Absorb the formed breach at its terminal footprint; only the released ring expands.
      animate(portal, [{ transform: "translate(-50%, -50%) scale(1.035)" }, { transform: "translate(-50%, -50%) scale(1.035)" }], { duration: 260 }),
    ]);
    // Ring, reveal mask, and adoption checkpoint share one native clock; no independent reveal timer.
    const transportStart = document.timeline.currentTime;
    entry.animations.slice(transportAnimationIndex).forEach((animation) => { animation.startTime = transportStart; });
    await expansion;
    if (!current()) return;
    transport.dataset.revealing = "true";
    await exchange;
    if (!current()) return;
    // The rim has fully revealed the world before adoption; preserve the existing 880ms HUD budget.
    promote({ settleLegacyProperties: false, confirmationDelay: Math.max(0, 880 - entry.primaryWave.currentTime) });
    if (!current()) return;
    delete shell.dataset.daiionWorldExchange;
    await waveMotion;
    if (!current()) return;
    if (worldName === "soundtrack") await resolveMusicTransportArrival(entry);
    else {
      // Retire transport at its unchanged beat, retaining only the interaction lock.
      releaseDaiionGatewayPassage(entry);
      await waitForWorldLandingCompletion(entry.landing);
    }
    if (current() && entry.landing.phase === "ready") cancelDaiionGatewayTransition();
  })();
}

function syncDaiionGatewayMotion() {
  if (isPortfolioEngineReducedMotion()) daiionGatewayTransition?.finishImmediately();
}

function startPortfolioWorldGateway() {
  if (!shell || window.location.pathname !== routePaths.portfolio || isPortfolioGatewayActive()) {
    return false;
  }

  const activeWorld = getPortfolioGatewayActiveWorld();
  const route = getPortfolioGatewayRoute(activeWorld);
  if (
    shell.dataset.portfolioEngineReady !== "true" ||
    shell.dataset.portfolioStarFeedState !== "ready" ||
    shell.dataset.portfolioStarFeedSource !== activeWorld ||
    !isPortfolioGatewayWorldRouteable(activeWorld) ||
    !route
  ) {
    return false;
  }

  // Clear focus while the selected scene is still clean, before presentation writes.
  if (document.activeElement === portfolioGatewayTrigger) portfolioGatewayTrigger.blur();

  // Reset the hidden Music selection before transport attributes invalidate its layout.
  if (activeWorld === "soundtrack") resetZhentoLandingSelection();

  if ((activeWorld === "soundtrack" || activeWorld === "battleground") &&
    !isPortfolioEngineReducedMotion() && !portfolioZhentoIdentification?.hidden) {
    stopPortfolioZhentoIdentificationIdle(true);
    portfolioZhentoIdentification.classList.add("is-departing");
  } else setPortfolioZhentoIdentification(false);
  clearPortfolioBranding({ reset: true });
  cancelPortfolioDestinationIntro({ immediate: true });
  portfolioGatewayGeneration += 1;
  if (activeWorld === "battleground") resetDaiionArchivePresentation();
  clearPortfolioGatewayPhaseTimer();
  clearPortfolioGatewayRouteHandoffTimer();
  clearPortfolioGatewaySettledFrame();
  delete shell.dataset.portfolioGatewayHandoff;
  shell.classList.remove("is-portfolio-world-arrived");
  applyPortfolioGatewayWorldBackground(activeWorld);
  shell.dataset.portfolioGatewayWorld = activeWorld;
  shell.dataset.portfolioGatewayRoute = route;
  shell.dataset.portfolioGatewayState = "focusing-star";
  shell.classList.add("is-portfolio-world-gateway-active");
  clearPortfolioEngineScan();
  clearPortfolioStarEmitterChargeState();
  stopPortfolioEngineLightning();
  fadePortfolioEngineProjectionForGateway();
  if (activeWorld === "battleground" || activeWorld === "soundtrack") startDaiionGatewayTransition(activeWorld);
  else queuePortfolioGatewayPullingUniverse(activeWorld, route);
  syncPortfolioGatewayTriggerState();
  return true;
}

function handlePortfolioGatewayTriggerClick(event) {
  event.preventDefault();
  if (portfolioGatewayTrigger?.disabled) {
    syncPortfolioGatewayTriggerState();
    return;
  }

  startPortfolioWorldGateway();
}

function setPortfolioEngineHudCurrentViewDetail(detailText = "") {
  if (!portfolioEngineCurrentView) {
    return;
  }
  const panel = portfolioEngineCurrentView.closest("[data-portfolio-engine-panel='current-view']");
  if (!panel) {
    return;
  }
  const text = typeof detailText === "string" ? detailText.trim() : "";
  let detail = panel.querySelector("[data-portfolio-engine-current-view-detail]");
  if (!text) {
    if (detail) {
      detail.remove();
    }
    delete panel.dataset.portfolioEngineDetail;
    return;
  }
  if (!detail) {
    detail = document.createElement("span");
    detail.className = "portfolio-engine-value portfolio-engine-value--detail";
    detail.dataset.portfolioEngineCurrentViewDetail = "";
    panel.append(detail);
  }
  detail.textContent = text;
  panel.dataset.portfolioEngineDetail = "true";
}

function getBandDetailEngineTitle(bandId) {
  const band = findBandById(bandId);
  return band && !band.isUnknownArchiveRecord
    ? `Band Dossier - ${getBandDetailName(band)}`
    : "Band Dossier";
}

function setPortfolioEngineHudCurrentView(viewName, options = {}) {
  if (typeof getRouteFromUrl === "function" && ["music-people", "person-detail"].includes(getRouteFromUrl().name)) viewName = getRouteFromUrl().name === "person-detail" ? "The Note" : "Pillar of Melody";
  if (portfolioEngineCurrentView) {
    portfolioEngineCurrentView.textContent = viewName;
  }
  if (!options.preserveDetail) {
    setPortfolioEngineHudCurrentViewDetail("");
  }
}

const HARMONY_ENGINE_TITLES = ["Harbor of Harmony", "Music Venues"];
const HARMONY_ENGINE_HOLD_MS = 1500;
const HARMONY_ENGINE_FADE_MS = 110;
let harmonyEngineTitle = null;

function syncHarmonyEngineTitle(isActive) {
  if (!isActive) {
    if (!harmonyEngineTitle) return;
    clearTimeout(harmonyEngineTitle.timer);
    harmonyEngineTitle.fade?.cancel();
    harmonyEngineTitle = null;
    return;
  }
  if (harmonyEngineTitle || !portfolioEngineCurrentView) return;

  const started = performance.now();
  const cycle = { slot: 0, timer: 0, fade: null };
  harmonyEngineTitle = cycle;
  setPortfolioEngineHudCurrentView(HARMONY_ENGINE_TITLES[0]);
  const tick = () => {
    if (harmonyEngineTitle !== cycle) return;
    const elapsed = performance.now() - started;
    const slot = Math.floor(elapsed / HARMONY_ENGINE_HOLD_MS);
    const remaining = (slot + 1) * HARMONY_ENGINE_HOLD_MS - elapsed;
    const canFade = !reducedMotion.matches && typeof portfolioEngineCurrentView.animate === "function";
    if (slot !== cycle.slot) {
      cycle.fade?.cancel();
      setPortfolioEngineHudCurrentView(HARMONY_ENGINE_TITLES[slot % HARMONY_ENGINE_TITLES.length]);
      cycle.slot = slot;
      cycle.fade = canFade && remaining > HARMONY_ENGINE_FADE_MS
        ? portfolioEngineCurrentView.animate([{ opacity: 0 }, { opacity: 1 }], { duration: HARMONY_ENGINE_FADE_MS, easing: "ease-out" })
        : null;
    }
    if (canFade && remaining <= HARMONY_ENGINE_FADE_MS + 1) {
      cycle.fade?.cancel();
      cycle.fade = portfolioEngineCurrentView.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: remaining,
        easing: "ease-in",
        fill: "forwards",
      });
    }
    const delay = canFade && remaining > HARMONY_ENGINE_FADE_MS + 1
      ? remaining - HARMONY_ENGINE_FADE_MS
      : remaining;
    cycle.timer = window.setTimeout(tick, Math.ceil(delay));
  };
  tick();
}

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) harmonyEngineTitle?.fade?.cancel();
});

const HALL_ENGINE_TITLE_PRIMARY = "Daiion - Hall of Crusades";
const HALL_ENGINE_TITLE_ALTERNATE = "(Wrestling Show Archive)";
const HALL_ENGINE_SHOW_DETAIL_TITLE_ALTERNATE = "(Campaign Record)";
const HALL_ENGINE_TITLE_HOLD_MS = 1500;
const HALL_ENGINE_TITLE_MORPH_MS = 430;
const HALL_ENGINE_TITLE_REST_MS = 2300;
let hallEngineTitleMorphTimer = 0;
let hallEngineTitleMorphCycle = 0;
const adoptedDossierEngineTitles = new WeakMap();

function getHallEngineTitlePanel() {
  return portfolioEngineCurrentView?.closest("[data-portfolio-engine-panel='current-view']") || null;
}

function clearHallEngineTitleMorph() {
  hallEngineTitleMorphCycle += 1;
  if (hallEngineTitleMorphTimer) {
    window.clearTimeout(hallEngineTitleMorphTimer);
    hallEngineTitleMorphTimer = 0;
  }
  getHallEngineTitlePanel()?.classList.remove("has-hall-engine-title-morph", "is-hall-engine-title-morphing");
  if (portfolioEngineCurrentView) {
    portfolioEngineCurrentView.classList.remove("is-hall-engine-title-morphing");
    delete portfolioEngineCurrentView.dataset.hallEngineTitleState;
  }
}

function isHallEngineShowsRouteActive() {
  return Boolean(
    shell?.dataset.shellRoute === "wrestling-shows" &&
    shell.classList.contains("is-wrestling-shows-view") &&
    wrestlingShowsShell?.dataset.wrestlingShowsVariant === "hall-of-crusades"
  );
}

function isHallEngineShowDetailRouteActive() {
  return Boolean(
    shell?.dataset.shellRoute === "wrestling-show-detail" &&
    shell.classList.contains("is-wrestling-show-detail-view") &&
    wrestlingShowDetailShell?.dataset.wrestlingShowDetailPresentation === "hall"
  );
}

function isHallEngineMatchRouteActive() {
  // Match-photo routes share the match Shell context.
  return shell?.dataset.shellRoute === "wrestling-match-detail";
}

function isHallEngineTitleMorphRouteActive() {
  return isHallEngineShowsRouteActive() || isHallEngineShowDetailRouteActive() || isHallEngineMatchRouteActive();
}

function getHallEngineTitleAlternate() {
  return isHallEngineShowDetailRouteActive() || isHallEngineMatchRouteActive()
    ? HALL_ENGINE_SHOW_DETAIL_TITLE_ALTERNATE
    : HALL_ENGINE_TITLE_ALTERNATE;
}
function queueHallEngineTitleMorphStep(cycle, delay, callback) {
  hallEngineTitleMorphTimer = window.setTimeout(() => {
    hallEngineTitleMorphTimer = 0;
    if (cycle !== hallEngineTitleMorphCycle || !isHallEngineTitleMorphRouteActive()) {
      clearHallEngineTitleMorph();
      return;
    }
    callback();
  }, delay);
}

function morphHallEngineTitle(cycle, nextTitle, nextState, nextDelay, nextStep) {
  const panel = getHallEngineTitlePanel();
  if (!panel || !portfolioEngineCurrentView || !isHallEngineTitleMorphRouteActive() || isPortfolioEngineReducedMotion()) {
    clearHallEngineTitleMorph();
    return;
  }
  panel.classList.add("is-hall-engine-title-morphing");
  portfolioEngineCurrentView.classList.add("is-hall-engine-title-morphing");
  queueHallEngineTitleMorphStep(cycle, Math.round(HALL_ENGINE_TITLE_MORPH_MS * 0.48), () => {
    setPortfolioEngineHudCurrentView(nextTitle);
    portfolioEngineCurrentView.dataset.hallEngineTitleState = nextState;
    queueHallEngineTitleMorphStep(cycle, Math.round(HALL_ENGINE_TITLE_MORPH_MS * 0.52), () => {
      panel.classList.remove("is-hall-engine-title-morphing");
      portfolioEngineCurrentView.classList.remove("is-hall-engine-title-morphing");
      queueHallEngineTitleMorphStep(cycle, nextDelay, nextStep);
    });
  });
}

function startHallEngineTitleMorph() {
  clearHallEngineTitleMorph();
  if (!isHallEngineTitleMorphRouteActive() || !portfolioEngineCurrentView) {
    return;
  }
  setPortfolioEngineHudCurrentView(HALL_ENGINE_TITLE_PRIMARY);
  portfolioEngineCurrentView.dataset.hallEngineTitleState = "lore";
  getHallEngineTitlePanel()?.classList.add("has-hall-engine-title-morph");
  if (isPortfolioEngineReducedMotion()) {
    return;
  }
  const cycle = hallEngineTitleMorphCycle + 1;
  hallEngineTitleMorphCycle = cycle;
  const alternateTitle = getHallEngineTitleAlternate();
  const alternateState = isHallEngineShowDetailRouteActive() || isHallEngineMatchRouteActive() ? "record" : "archive";
  const showArchiveTitle = () => morphHallEngineTitle(cycle, alternateTitle, alternateState, HALL_ENGINE_TITLE_HOLD_MS, showLoreTitle);
  const showLoreTitle = () => morphHallEngineTitle(cycle, HALL_ENGINE_TITLE_PRIMARY, "lore", HALL_ENGINE_TITLE_REST_MS, showArchiveTitle);
  queueHallEngineTitleMorphStep(cycle, HALL_ENGINE_TITLE_HOLD_MS, showArchiveTitle);
}

function isPortfolioEngineReducedMotion() {
  return Boolean(window.matchMedia?.(PORTFOLIO_ENGINE_REDUCED_MOTION_QUERY).matches);
}

function getPortfolioEngineLightningRandom(min, max) {
  return min + Math.random() * (max - min);
}

function getPortfolioEngineLightningDelay() {
  return Math.round(getPortfolioEngineLightningRandom(ENGINE_LIGHTNING_MIN_DELAY_MS, ENGINE_LIGHTNING_MAX_DELAY_MS));
}

function clampPortfolioEngineLightningY(value, min = 5.1, max = 18.9) {
  return Math.min(max, Math.max(min, value));
}

function formatPortfolioEngineLightningCoord(value) {
  return Number(value.toFixed(2)).toString();
}

function formatPortfolioEngineLightningPath(points) {
  return points.map((point, index) => {
    const command = index === 0 ? "M" : "L";
    return `${command}${formatPortfolioEngineLightningCoord(point.x)} ${formatPortfolioEngineLightningCoord(point.y)}`;
  }).join(" ");
}

function formatPortfolioStarFeedCoord(value) {
  return Number(value.toFixed(1)).toString();
}

function createPortfolioStarFeedStrandPath(sourceX, sourceY, targetX, targetY, strandIndex = 0) {
  const deltaX = targetX - sourceX;
  const deltaY = targetY - sourceY;
  const distance = Math.max(1, Math.hypot(deltaX, deltaY));
  const normalX = -deltaY / distance;
  const normalY = deltaX / distance;
  const strandOffsets = [-0.86, 0.42, 1.08, -1.18];
  const strandOffset = strandOffsets[strandIndex] || 0;
  const amplitude = Math.min(38, Math.max(11, distance * 0.044)) * (0.72 + strandIndex * 0.1);
  const seed = ((window.performance?.now?.() || Date.now()) % 997) * 0.013 + strandIndex * 1.87;
  const points = [];

  for (let segment = 0; segment <= 7; segment += 1) {
    const t = segment / 7;
    const edgeFade = Math.sin(Math.PI * t);
    const splitOffset = strandOffset * amplitude * 0.34 * edgeFade;
    const wander = Math.sin(seed + t * Math.PI * (2.8 + strandIndex * 0.26)) * amplitude * 0.44 * edgeFade;
    const kink = (segment % 2 ? 1 : -1) * amplitude * 0.12 * edgeFade;
    const offset = splitOffset + wander + kink;
    const x = sourceX + deltaX * t + normalX * offset;
    const y = sourceY + deltaY * t + normalY * offset;
    points.push({ x, y });
  }

  points[0] = { x: sourceX, y: sourceY };
  points[points.length - 1] = { x: targetX, y: targetY };
  return points.map((point, index) => {
    const command = index === 0 ? "M" : "L";
    return `${command}${formatPortfolioStarFeedCoord(point.x)} ${formatPortfolioStarFeedCoord(point.y)}`;
  }).join(" ");
}

function updatePortfolioStarFeedPaths(target) {
  if (!portfolioStarFeedOverlay || !portfolioStarFeedStrands.length || !portfolioRightEmitter || !target) {
    return false;
  }

  const sourceBounds = target.getBoundingClientRect();
  const emitterBounds = portfolioRightEmitter.getBoundingClientRect();
  if (!sourceBounds.width || !sourceBounds.height || !emitterBounds.width || !emitterBounds.height) {
    return false;
  }

  const viewportWidth = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
  const viewportHeight = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
  const sourceX = sourceBounds.left + sourceBounds.width / 2;
  const sourceY = sourceBounds.top + sourceBounds.height / 2;
  const targetX = emitterBounds.left + emitterBounds.width / 2;
  const targetY = emitterBounds.top + emitterBounds.height / 2;

  portfolioStarFeedOverlay.setAttribute("viewBox", `0 0 ${formatPortfolioStarFeedCoord(viewportWidth)} ${formatPortfolioStarFeedCoord(viewportHeight)}`);
  portfolioStarFeedStrands.forEach((path, index) => {
    path.setAttribute("d", createPortfolioStarFeedStrandPath(sourceX, sourceY, targetX, targetY, index));
  });
  return true;
}

function clearPortfolioStarFeedAnimation() {
  portfolioStarFeedStrands.forEach((path) => {
    path.style.animation = "";
  });
}

function restartPortfolioStarFeedAnimation() {
  if (!shell) {
    return;
  }

  portfolioStarFeedAnimationCycle = (portfolioStarFeedAnimationCycle + 1) % 2;
  const animationName = portfolioStarFeedAnimationCycle === 0 ? "portfolioStarFeedStrand" : "portfolioStarFeedStrandAlt";
  shell.classList.toggle("is-portfolio-star-feed-cycle-a", portfolioStarFeedAnimationCycle === 0);
  shell.classList.toggle("is-portfolio-star-feed-cycle-b", portfolioStarFeedAnimationCycle === 1);
  portfolioStarFeedStrands.forEach((path) => {
    path.style.animation = "none";
  });
  if (portfolioStarFeedOverlay) {
    portfolioStarFeedOverlay.getBoundingClientRect();
  }
  portfolioStarFeedStrands.forEach((path) => {
    const delay = getComputedStyle(path).getPropertyValue("--portfolio-feed-delay").trim() || "0ms";
    path.style.animation = `${animationName} 162ms cubic-bezier(0.16, 0.82, 0.18, 1) ${delay} both`;
  });
}

function createPortfolioEngineLightningMainPoints(boltIndex = ENGINE_LIGHTNING_CENTER_BOLT_INDEX) {
  const points = [{ x: 0, y: ENGINE_LIGHTNING_BASE_Y }];
  const boltConfig = ENGINE_LIGHTNING_PRIMARY_BOLTS[boltIndex] || ENGINE_LIGHTNING_PRIMARY_BOLTS[ENGINE_LIGHTNING_CENTER_BOLT_INDEX];
  let direction = (Math.random() + boltIndex * 0.33) % 1 > 0.5 ? 1 : -1;

  for (let segment = 1; segment < ENGINE_LIGHTNING_MAIN_SEGMENT_COUNT; segment += 1) {
    const x = (100 / ENGINE_LIGHTNING_MAIN_SEGMENT_COUNT) * segment;
    direction *= -1;
    const edgeScale = Math.min(1, Math.min(x, 100 - x) / 14);
    const laneScale = Math.min(1, Math.min(x, 100 - x) / 18);
    const lowerChannelBias = x > 10 && x < 80 ? 0.38 : 0;
    const amplitude = getPortfolioEngineLightningRandom(0.54, 1.82) * edgeScale * boltConfig.amplitudeScale;
    const harmonic = Math.sin((x / 100) * Math.PI * 3.4 + boltConfig.harmonicOffset + portfolioEngineLightningBranchPolarity * 0.31) * 0.24 * boltConfig.amplitudeScale;
    const noise = getPortfolioEngineLightningRandom(-0.2, 0.2) * boltConfig.amplitudeScale;
    const laneOffset = boltConfig.yOffset * laneScale;
    points.push({
      x,
      y: clampPortfolioEngineLightningY(ENGINE_LIGHTNING_BASE_Y + laneOffset + lowerChannelBias + direction * amplitude + harmonic + noise, 5.6, 18.4),
    });
  }

  points.push({ x: 100, y: ENGINE_LIGHTNING_BASE_Y });
  return points;
}

function blendPortfolioEngineLightningPoints(previousPoints, nextPoints, nextWeight = 0.58) {
  if (!previousPoints || previousPoints.length !== nextPoints.length) {
    return nextPoints;
  }

  return nextPoints.map((point, index) => {
    if (index === 0 || index === nextPoints.length - 1) {
      return point;
    }

    const previousPoint = previousPoints[index];
    return {
      x: previousPoint.x + (point.x - previousPoint.x) * nextWeight,
      y: previousPoint.y + (point.y - previousPoint.y) * nextWeight,
    };
  });
}

function getPortfolioEngineLightningFrameWeight(deltaMs, easeMs) {
  const normalizedDelta = Math.min(48, Math.max(8, deltaMs));
  return Math.min(0.42, Math.max(0.08, normalizedDelta / easeMs));
}

function getPortfolioEngineLightningMainYAt(points, x) {
  for (let index = 1; index < points.length; index += 1) {
    const previousPoint = points[index - 1];
    const nextPoint = points[index];
    if (nextPoint.x < x) {
      continue;
    }

    const span = Math.max(0.001, nextPoint.x - previousPoint.x);
    const progress = (x - previousPoint.x) / span;
    return previousPoint.y + (nextPoint.y - previousPoint.y) * progress;
  }

  return ENGINE_LIGHTNING_BASE_Y;
}

function getPortfolioEngineLightningActiveBranchSlots(branchCapacity, branchCount) {
  if (branchCount >= branchCapacity) {
    return Array.from({ length: branchCapacity }, (_, index) => index);
  }

  if (branchCount <= 1) {
    return [0];
  }

  return Array.from({ length: branchCount }, (_, index) => (
    Math.round(((branchCapacity - 1) * index) / (branchCount - 1))
  ));
}

function createPortfolioEngineLightningBranchPoints(mainPoints, slotIndex, slotCount, direction) {
  const slotSpan = 84 / Math.max(1, slotCount - 1);
  const slotCenter = 8 + slotSpan * slotIndex;
  const startX = Math.min(92, Math.max(7, slotCenter + getPortfolioEngineLightningRandom(-2.35, 2.35)));
  const branchLength = getPortfolioEngineLightningRandom(4.4, 10.2);
  const endX = Math.min(97, startX + branchLength);
  const startY = getPortfolioEngineLightningMainYAt(mainPoints, startX);
  const endY = getPortfolioEngineLightningMainYAt(mainPoints, endX);
  const midPull = getPortfolioEngineLightningRandom(0.08, 0.58);

  return [
    { x: startX, y: startY },
    {
      x: startX + branchLength * getPortfolioEngineLightningRandom(0.18, 0.34),
      y: clampPortfolioEngineLightningY(startY + direction * getPortfolioEngineLightningRandom(1.9, 3.9), 5, 19),
    },
    {
      x: startX + branchLength * getPortfolioEngineLightningRandom(0.48, 0.68),
      y: clampPortfolioEngineLightningY(startY + (endY - startY) * midPull + direction * getPortfolioEngineLightningRandom(2.4, 5.2), 5, 19),
    },
    {
      x: startX + branchLength * getPortfolioEngineLightningRandom(0.72, 0.88),
      y: clampPortfolioEngineLightningY(endY + direction * getPortfolioEngineLightningRandom(1.1, 2.8), 5, 19),
    },
    {
      x: endX,
      y: clampPortfolioEngineLightningY(endY + direction * getPortfolioEngineLightningRandom(0.08, 0.56), 5, 19),
    },
  ];
}

function retargetPortfolioEngineLightning(timestamp = window.performance.now()) {
  portfolioEngineLightningMainTargetPointSets = portfolioEngineLightningMainPaths.map((path, index) => {
    const targetPoints = createPortfolioEngineLightningMainPoints(index);
    if (!portfolioEngineLightningMainPointSets[index]) {
      portfolioEngineLightningMainPointSets[index] = targetPoints;
      path.setAttribute("d", formatPortfolioEngineLightningPath(targetPoints));
    }
    return targetPoints;
  });
  const centerMainTargetPoints = portfolioEngineLightningMainTargetPointSets[ENGINE_LIGHTNING_CENTER_BOLT_INDEX] || portfolioEngineLightningMainTargetPointSets[0];

  const branchCapacity = Math.min(ENGINE_LIGHTNING_BRANCH_MAX_COUNT, portfolioEngineLightningBranchPaths.length);
  portfolioEngineLightningBranchPaths.forEach((path, index) => {
    if (index >= branchCapacity) {
      portfolioEngineLightningBranchTargetPointSets[index] = null;
      portfolioEngineLightningBranchTargetOpacityValues[index] = 0;
      return;
    }

    const branchDirection = index % 2 === 0 ? -1 : 1;
    const targetPoints = createPortfolioEngineLightningBranchPoints(
      centerMainTargetPoints,
      index,
      branchCapacity,
      branchDirection
    );
    portfolioEngineLightningBranchTargetPointSets[index] = targetPoints;
    if (!portfolioEngineLightningBranchPointSets[index]) {
      portfolioEngineLightningBranchPointSets[index] = targetPoints;
      path.setAttribute("d", formatPortfolioEngineLightningPath(targetPoints));
    }
    portfolioEngineLightningBranchDirections[index] = branchDirection;
    portfolioEngineLightningBranchTargetOpacityValues[index] = getPortfolioEngineLightningRandom(0.32, 0.88);
    if (!Number.isFinite(portfolioEngineLightningBranchOpacityValues[index])) {
      portfolioEngineLightningBranchOpacityValues[index] = portfolioEngineLightningBranchTargetOpacityValues[index];
      path.style.strokeOpacity = formatPortfolioEngineLightningCoord(portfolioEngineLightningBranchOpacityValues[index]);
    }
    path.style.setProperty("--engine-lightning-branch-order", String(index));
  });

  portfolioEngineLightningBranchPolarity = (portfolioEngineLightningBranchPolarity + 1) % 8;
  portfolioEngineLightningNextTargetAt = timestamp + getPortfolioEngineLightningDelay();
}

function renderPortfolioEngineLightningPaths(deltaMs = 16) {
  if (!portfolioEngineLightningMainPath || !portfolioEngineLightningMainTargetPointSets.length) {
    return;
  }

  const mainWeight = getPortfolioEngineLightningFrameWeight(deltaMs, ENGINE_LIGHTNING_MAIN_EASE_MS);
  portfolioEngineLightningMainPaths.forEach((path, index) => {
    const targetPoints = portfolioEngineLightningMainTargetPointSets[index];
    if (!targetPoints) {
      return;
    }
    const mainPoints = blendPortfolioEngineLightningPoints(
      portfolioEngineLightningMainPointSets[index],
      targetPoints,
      mainWeight
    );
    portfolioEngineLightningMainPointSets[index] = mainPoints;
    path.setAttribute("d", formatPortfolioEngineLightningPath(mainPoints));
  });

  const branchWeight = getPortfolioEngineLightningFrameWeight(deltaMs, ENGINE_LIGHTNING_BRANCH_EASE_MS);
  portfolioEngineLightningBranchPaths.forEach((path, index) => {
    const targetOpacity = portfolioEngineLightningBranchTargetOpacityValues[index];
    if (Number.isFinite(targetOpacity)) {
      const previousOpacity = Number.isFinite(portfolioEngineLightningBranchOpacityValues[index])
        ? portfolioEngineLightningBranchOpacityValues[index]
        : targetOpacity;
      const nextOpacity = previousOpacity + (targetOpacity - previousOpacity) * branchWeight;
      portfolioEngineLightningBranchOpacityValues[index] = nextOpacity;
      path.style.strokeOpacity = formatPortfolioEngineLightningCoord(nextOpacity);
    }

    const targetPoints = portfolioEngineLightningBranchTargetPointSets[index];
    if (!targetPoints) {
      return;
    }

    const branchPoints = blendPortfolioEngineLightningPoints(
      portfolioEngineLightningBranchPointSets[index],
      targetPoints,
      branchWeight
    );
    portfolioEngineLightningBranchPointSets[index] = branchPoints;
    path.setAttribute("d", formatPortfolioEngineLightningPath(branchPoints));
  });
}

function shouldRunPortfolioEngineLightning() {
  return Boolean(
    portfolioEngine?.isConnected &&
    portfolioEngineLightningOverlay?.isConnected &&
    portfolioEngineLightningMainPath &&
    portfolioEngineLightningMainPaths.length >= ENGINE_LIGHTNING_PRIMARY_BOLTS.length &&
    !isPortfolioEngineReducedMotion() &&
    !isPortfolioGatewayActive() &&
    shell?.dataset.portfolioEngineReady === "true"
  );
}

function stopPortfolioEngineLightning() {
  window.clearTimeout(portfolioEngineLightningTimer);
  portfolioEngineLightningTimer = 0;
  if (portfolioEngineLightningFrame) {
    window.cancelAnimationFrame(portfolioEngineLightningFrame);
    portfolioEngineLightningFrame = 0;
  }
  portfolioEngineLightningLastFrameAt = 0;
  portfolioEngineLightningNextTargetAt = 0;
  portfolioEngineLightningBranchOpacityValues = [];
  portfolioEngineLightningBranchTargetOpacityValues = [];
  portfolioEngineLightningBranchPaths.forEach((path) => {
    path.style.strokeOpacity = "";
  });
  portfolioEngineLightningOverlay?.removeAttribute("data-engine-lightning-state");
}

function stepPortfolioEngineLightning(timestamp) {
  portfolioEngineLightningFrame = 0;
  if (!shouldRunPortfolioEngineLightning()) {
    stopPortfolioEngineLightning();
    return;
  }

  const deltaMs = portfolioEngineLightningLastFrameAt
    ? timestamp - portfolioEngineLightningLastFrameAt
    : 16;
  portfolioEngineLightningLastFrameAt = timestamp;

  if (!portfolioEngineLightningMainTargetPointSets.length || timestamp >= portfolioEngineLightningNextTargetAt) {
    retargetPortfolioEngineLightning(timestamp);
  }

  renderPortfolioEngineLightningPaths(deltaMs);
  portfolioEngineLightningFrame = window.requestAnimationFrame(stepPortfolioEngineLightning);
}

function queuePortfolioEngineLightningTick() {
  if (!shouldRunPortfolioEngineLightning() || portfolioEngineLightningFrame) {
    return;
  }

  portfolioEngineLightningFrame = window.requestAnimationFrame(stepPortfolioEngineLightning);
}

function startPortfolioEngineLightning() {
  if (!shouldRunPortfolioEngineLightning()) {
    stopPortfolioEngineLightning();
    return;
  }

  portfolioEngineLightningOverlay?.setAttribute("data-engine-lightning-state", "live");
  if (!portfolioEngineLightningMainTargetPointSets.length) {
    retargetPortfolioEngineLightning(window.performance.now());
  }
  queuePortfolioEngineLightningTick();
}

function syncPortfolioEngineLightningMotion() {
  if (shouldRunPortfolioEngineLightning()) {
    startPortfolioEngineLightning();
    return;
  }

  stopPortfolioEngineLightning();
}

function initPortfolioEngineLightning() {
  if (!portfolioEngineLightningMainPath) {
    return;
  }

  syncPortfolioEngineLightningMotion();
}

function setPortfolioBeaconHotspotsEnabled(isEnabled) {
  portfolioBeaconHotspots.forEach((button) => {
    button.disabled = !isEnabled;
    button.setAttribute("aria-disabled", String(!isEnabled));
  });
}

function clearPortfolioStarEmitterChargeState() {
  clearPortfolioStarFeedAnimation();
  window.clearTimeout(portfolioStarFeedingTimer);
  window.clearTimeout(portfolioRightEmitterChargingTimer);
  window.clearTimeout(portfolioRightEmitterReadyTimer);
  portfolioStarFeedingTimer = 0;
  portfolioRightEmitterChargingTimer = 0;
  portfolioRightEmitterReadyTimer = 0;

  if (!shell) {
    return;
  }

  shell.classList.remove(
    "is-portfolio-star-feeding",
    "is-portfolio-right-emitter-charging",
    "is-portfolio-right-emitter-ready",
    "is-portfolio-star-feed-cycle-a",
    "is-portfolio-star-feed-cycle-b"
  );
  delete shell.dataset.portfolioStarFeedState;
  delete shell.dataset.portfolioStarFeedSource;
  syncPortfolioGatewayTriggerState();
}

function setPortfolioStarEmitterChargeState(state, sourceWorld) {
  if (!shell) {
    return;
  }

  shell.dataset.portfolioStarFeedState = state;
  shell.dataset.portfolioStarFeedSource = sourceWorld;
  shell.classList.toggle("is-portfolio-star-feeding", state === "feeding");
  shell.classList.toggle("is-portfolio-right-emitter-charging", state === "feeding" || state === "charging");
  shell.classList.toggle("is-portfolio-right-emitter-ready", state === "ready");
  if (state !== "feeding") {
    clearPortfolioStarFeedAnimation();
  }
  syncPortfolioGatewayTriggerState();
}

function triggerPortfolioStarEmitterCharge(target) {
  const worldName = target?.dataset.portfolioStar || "portfolio";
  const config = getPortfolioWorldSelectionConfig(worldName);
  if (
    !shell ||
    !target?.classList.contains("portfolio-beacon--world") ||
    config.id === "portfolio" ||
    window.location.pathname !== routePaths.portfolio ||
    shell.dataset.portfolioEngineReady !== "true"
  ) {
    clearPortfolioStarEmitterChargeState();
    return;
  }

  clearPortfolioStarEmitterChargeState();
  if (!updatePortfolioStarFeedPaths(target)) {
    return;
  }
  restartPortfolioStarFeedAnimation();
  setPortfolioStarEmitterChargeState("feeding", config.id);
  portfolioStarFeedingTimer = window.setTimeout(() => {
    portfolioStarFeedingTimer = 0;
    setPortfolioStarEmitterChargeState("charging", config.id);
  }, PORTFOLIO_STAR_FEEDING_DURATION_MS);
  portfolioRightEmitterChargingTimer = window.setTimeout(() => {
    portfolioRightEmitterChargingTimer = 0;
    setPortfolioStarEmitterChargeState("ready", config.id);
  }, PORTFOLIO_RIGHT_EMITTER_CHARGING_DURATION_MS);
  if (PORTFOLIO_RIGHT_EMITTER_READY_DURATION_MS > 0) {
    portfolioRightEmitterReadyTimer = window.setTimeout(() => {
      clearPortfolioStarEmitterChargeState();
    }, PORTFOLIO_RIGHT_EMITTER_READY_DURATION_MS);
  }
}

function clearPortfolioEngineScan() {
  window.clearTimeout(portfolioEngineScanTimer);
  portfolioEngineScanTimer = 0;
  if (portfolioEngineScanFrame) {
    window.cancelAnimationFrame(portfolioEngineScanFrame);
    portfolioEngineScanFrame = 0;
  }
  portfolioEngineScanTarget = null;
  if (shell) {
    shell.classList.remove("is-portfolio-scan-active");
  }
}

function clearPortfolioEngineProjectionGatewayFadeStyles() {
  if (!portfolioEngineProjection) {
    return;
  }

  portfolioEngineProjection.style.removeProperty("visibility");
  portfolioEngineProjection.style.removeProperty("opacity");
  portfolioEngineProjection.style.removeProperty("filter");
  portfolioEngineProjection.style.removeProperty("transform");
  portfolioEngineProjection.style.removeProperty("transition");
}

function clearPortfolioEngineProjectionGatewayFade() {
  if (!portfolioEngineProjectionGatewayFade) {
    return false;
  }

  window.clearTimeout(portfolioEngineProjectionGatewayFade.startTimer);
  window.clearTimeout(portfolioEngineProjectionGatewayFade.finishTimer);
  portfolioEngineProjectionGatewayFade = null;
  clearPortfolioEngineProjectionGatewayFadeStyles();
  return true;
}

function finishPortfolioEngineProjectionGatewayFade(fade) {
  if (portfolioEngineProjectionGatewayFade !== fade || !portfolioEngineProjection) {
    return;
  }

  portfolioEngineProjection.style.visibility = "hidden";
  portfolioEngineProjection.style.opacity = "0";
  portfolioEngineProjection.style.filter = "blur(0.8px)";
  portfolioEngineProjection.style.transform = "translate3d(0, 0.42rem, 0) scale3d(0.986, 0.968, 1)";
  portfolioEngineProjection.style.transition = "";
  fade.startTimer = 0;
  fade.finishTimer = 0;
}

function fadePortfolioEngineProjectionForGateway() {
  const hadGatewayProjectionFade = clearPortfolioEngineProjectionGatewayFade();
  window.clearTimeout(portfolioEngineProjectionTimer);
  portfolioEngineProjectionTimer = 0;
  window.clearTimeout(portfolioEngineProjectionRetractTimer);
  portfolioEngineProjectionRetractTimer = 0;

  if (!shell || !portfolioEngineProjection) {
    return;
  }

  if (shell.dataset.activeWorld === "soundtrack" || shell.dataset.activeWorld === "battleground") {
    if (!portfolioZhentoBriefing?.hidden) {
      portfolioZhentoBriefing.classList.remove("is-revealing");
      portfolioZhentoBriefing.classList.add("is-departing");
    }
    portfolioEngineProjection.setAttribute("aria-hidden", "true");
    return; // The existing identification reverse owns both panels' departure.
  }

  const projectionStyle = window.getComputedStyle(portfolioEngineProjection);
  const startOpacity = Number.parseFloat(projectionStyle.opacity) || 0;
  const startVisibility = projectionStyle.visibility;
  const startFilter = projectionStyle.filter;
  const startTransform = projectionStyle.transform;

  shell.classList.remove("is-portfolio-projection-active", "is-portfolio-projection-retracting");
  portfolioEngineProjection.setAttribute("aria-hidden", "true");

  if (
    hadGatewayProjectionFade ||
    isPortfolioEngineReducedMotion() ||
    startVisibility === "hidden" ||
    startOpacity <= 0.01
  ) {
    return;
  }

  const projectionFade = {
    startTimer: 0,
    finishTimer: 0,
  };
  const projectionFadeStyle = portfolioEngineProjection.style;

  projectionFadeStyle.transition = "none";
  projectionFadeStyle.visibility = "visible";
  projectionFadeStyle.opacity = String(startOpacity);
  projectionFadeStyle.filter = startFilter === "none" ? "blur(0)" : startFilter;
  projectionFadeStyle.transform = startTransform === "none"
    ? "translate3d(0, 0, 0) scale3d(1, 1, 1)"
    : startTransform;
  void portfolioEngineProjection.offsetWidth;

  portfolioEngineProjectionGatewayFade = projectionFade;
  projectionFadeStyle.transition = `opacity ${PORTFOLIO_ENGINE_GATEWAY_PROJECTION_FADE_MS}ms cubic-bezier(0.34, 0, 0.2, 1), filter ${PORTFOLIO_ENGINE_GATEWAY_PROJECTION_FADE_MS}ms cubic-bezier(0.34, 0, 0.2, 1), transform ${PORTFOLIO_ENGINE_GATEWAY_PROJECTION_FADE_MS}ms cubic-bezier(0.34, 0, 0.2, 1)`;
  projectionFadeStyle.opacity = "0";
  projectionFadeStyle.filter = "blur(0.7px)";
  projectionFadeStyle.transform = "translate3d(0, 0.38rem, 0) scale3d(0.988, 0.972, 1)";

  projectionFade.finishTimer = window.setTimeout(() => {
    finishPortfolioEngineProjectionGatewayFade(projectionFade);
  }, PORTFOLIO_ENGINE_GATEWAY_PROJECTION_FADE_MS + 24);
}

function resetPortfolioZhentoBriefing() {
  if (!portfolioZhentoBriefing) return;
  portfolioZhentoBriefing.hidden = true;
  portfolioZhentoBriefing.setAttribute("aria-hidden", "true");
  portfolioZhentoBriefing.classList.remove("is-revealing", "is-departing");
}

function revealPortfolioZhentoBriefing() {
  const panel = portfolioZhentoBriefing;
  if (!panel || !panel.hidden) return;
  const generation = portfolioZhentoIdentificationGeneration;
  panel.hidden = false;
  const description = panel.querySelector(".portfolio-zhento-briefing__description");
  if (description) description.scrollTop = 0;
  panel.setAttribute("aria-hidden", "false");
  if (isPortfolioEngineReducedMotion()) return;
  panel.classList.add("is-revealing");
  const settle = () => {
    if (generation !== portfolioZhentoIdentificationGeneration || panel.hidden || panel.classList.contains("is-departing")) return;
    // Drop the finite tracks; the resolved HUD has no idle animations or retained animation layers.
    panel.classList.remove("is-revealing");
  };
  Promise.all(panel.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(settle).catch(() => {
    if (isPortfolioEngineReducedMotion()) settle();
  });
}

function hidePortfolioEngineProjection({ immediate = false } = {}) {
  resetPortfolioZhentoBriefing();
  const hadGatewayProjectionFade = clearPortfolioEngineProjectionGatewayFade();
  window.clearTimeout(portfolioEngineProjectionTimer);
  portfolioEngineProjectionTimer = 0;
  window.clearTimeout(portfolioEngineProjectionRetractTimer);
  portfolioEngineProjectionRetractTimer = 0;

  if (!shell || !portfolioEngineProjection) {
    return;
  }

  shell.classList.remove("is-portfolio-projection-active");
  portfolioEngineProjection.setAttribute("aria-hidden", "true");

  if (hadGatewayProjectionFade || immediate || isPortfolioEngineReducedMotion()) {
    shell.classList.remove("is-portfolio-projection-retracting");
    return;
  }

  shell.classList.add("is-portfolio-projection-retracting");
  portfolioEngineProjectionRetractTimer = window.setTimeout(() => {
    if (shell) {
      shell.classList.remove("is-portfolio-projection-retracting");
    }
    portfolioEngineProjectionRetractTimer = 0;
  }, PORTFOLIO_ENGINE_PROJECTION_RETRACT_MS);
}

function setPortfolioEngineProjectionContent(worldName) {
  const config = getPortfolioWorldSelectionConfig(worldName);
  if (config.id !== "soundtrack" && config.id !== "battleground") resetPortfolioZhentoBriefing();
  if (config.id === "soundtrack" || config.id === "battleground") {
    const description = portfolioZhentoBriefing?.querySelector(".portfolio-zhento-briefing__description");
    if (description) description.textContent = config.id === "battleground"
      ? config.description : portfolioZhentoBriefingDescription;
  }
  if (portfolioEngineProjection) {
    portfolioEngineProjection.dataset.archiveStatus = config.statusType;
    portfolioEngineProjection.dataset.world = config.id;
    const eyebrow = portfolioEngineProjection.querySelector(".portfolio-engine-projection-kicker");
    const worldIdentifier = portfolioEngineProjection.querySelector(".portfolio-engine-projection-status-label");
    if (eyebrow) eyebrow.textContent = config.eyebrow || "Archive Analysis";
    if (worldIdentifier) worldIdentifier.textContent = config.worldIdentifier || "Status";
  }
  if (portfolioEngineProjectionTitle) {
    portfolioEngineProjectionTitle.textContent = config.label;
  }
  if (portfolioEngineProjectionDescription) {
    portfolioEngineProjectionDescription.textContent = config.description;
  }
  if (portfolioEngineProjectionStatus) {
    portfolioEngineProjectionStatus.textContent = config.status;
    if (config.id === "battleground") {
      portfolioEngineProjectionStatus.setAttribute("aria-label", "Coordinates Locked. Ready for Traverse.");
      portfolioEngineProjectionStatus.setAttribute("aria-live", "off");
      portfolioEngineProjectionStatus.replaceChildren(...[config.status, "Ready for Traverse"].map((text) => {
        const phrase = document.createElement("span");
        phrase.className = "portfolio-engine-projection-status-phrase";
        phrase.setAttribute("aria-hidden", "true");
        phrase.textContent = text;
        return phrase;
      }));
    } else {
      portfolioEngineProjectionStatus.removeAttribute("aria-label");
      portfolioEngineProjectionStatus.removeAttribute("aria-live");
    }
  }
}

function showPortfolioEngineProjection(worldName) {
  if (
    !shell ||
    !portfolioEngineProjection ||
    window.location.pathname !== routePaths.portfolio ||
    shell.dataset.portfolioEngineReady !== "true" ||
    isPortfolioGatewayActive()
  ) {
    return;
  }

  clearPortfolioEngineProjectionGatewayFade();
  setPortfolioEngineProjectionContent(worldName);
  shell.classList.remove("is-portfolio-projection-retracting");
  portfolioEngineProjection.setAttribute("aria-hidden", "false");
  shell.classList.add("is-portfolio-projection-active");
  if (worldName === "soundtrack" || worldName === "battleground") revealPortfolioZhentoBriefing();
}

function queuePortfolioEngineProjection(worldName) {
  hidePortfolioEngineProjection({ immediate: worldName === "soundtrack" || worldName === "battleground" });
  if (worldName === "soundtrack" || worldName === "battleground") {
    setPortfolioEngineProjectionContent(worldName);
    const generation = portfolioZhentoIdentificationGeneration;
    portfolioZhentoIdentificationIgnition.then((ready) => {
      if (!ready || generation !== portfolioZhentoIdentificationGeneration || shell?.dataset.activeWorld !== worldName) return;
      showPortfolioEngineProjection(worldName);
    });
    return;
  }
  window.clearTimeout(portfolioEngineProjectionTimer);
  portfolioEngineProjectionTimer = window.setTimeout(
    () => {
      portfolioEngineProjectionTimer = 0;
      showPortfolioEngineProjection(worldName);
    },
    isPortfolioEngineReducedMotion() ? 80 : PORTFOLIO_ENGINE_PROJECTION_DELAY_MS
  );
}

function updatePortfolioEngineScanCoordinates(target) {
  if (!portfolioEngineScanLine || !portfolioEngineScanAnchor || !target) {
    return false;
  }

  const anchorBounds = portfolioEngineScanAnchor.getBoundingClientRect();
  const targetBounds = target.getBoundingClientRect();
  if (!anchorBounds.width || !anchorBounds.height || !targetBounds.width || !targetBounds.height) {
    return false;
  }

  const anchorX = anchorBounds.left + anchorBounds.width / 2;
  const anchorY = anchorBounds.top + anchorBounds.height / 2;
  const targetX = targetBounds.left + targetBounds.width / 2;
  const targetY = targetBounds.top + targetBounds.height / 2;
  const deltaX = targetX - anchorX;
  const deltaY = targetY - anchorY;
  const distance = Math.hypot(deltaX, deltaY);

  portfolioEngineScanLine.style.setProperty("--portfolio-scan-x", `${anchorX}px`);
  portfolioEngineScanLine.style.setProperty("--portfolio-scan-y", `${anchorY}px`);
  portfolioEngineScanLine.style.setProperty("--portfolio-scan-length", `${distance}px`);
  portfolioEngineScanLine.style.setProperty("--portfolio-scan-angle", `${Math.atan2(deltaY, deltaX)}rad`);
  return true;
}

function triggerPortfolioEngineScan(target) {
  if (
    !shell ||
    !portfolioEngineScanLine ||
    !target ||
    window.location.pathname !== routePaths.portfolio ||
    shell.dataset.portfolioEngineReady !== "true" ||
    isPortfolioGatewayActive()
  ) {
    return;
  }

  portfolioEngineScanTarget = target;
  window.clearTimeout(portfolioEngineScanTimer);
  if (portfolioEngineScanFrame) {
    window.cancelAnimationFrame(portfolioEngineScanFrame);
    portfolioEngineScanFrame = 0;
  }

  if (!updatePortfolioEngineScanCoordinates(target)) {
    return;
  }

  queuePortfolioEngineProjection(target.dataset.portfolioStar || "portfolio");
  shell.classList.remove("is-portfolio-scan-active");
  portfolioEngineScanFrame = window.requestAnimationFrame(() => {
    portfolioEngineScanFrame = 0;
    if (!updatePortfolioEngineScanCoordinates(target)) {
      return;
    }
    shell.classList.add("is-portfolio-scan-active");
    portfolioEngineScanTimer = window.setTimeout(() => {
      if (shell) {
        shell.classList.remove("is-portfolio-scan-active");
      }
      portfolioEngineScanTimer = 0;
    }, PORTFOLIO_ENGINE_SCAN_DURATION_MS);
  });
}

function refreshPortfolioEngineScan() {
  if (!shell || !shell.classList.contains("is-portfolio-scan-active") || !portfolioEngineScanTarget) {
    return;
  }

  updatePortfolioEngineScanCoordinates(portfolioEngineScanTarget);
}

function stopPortfolioZhentoIdentificationIdle(preserveOrientation = false) {
  const panel = portfolioZhentoIdentification;
  portfolioZhentoIdentificationGeneration += 1;
  if (!panel) return;
  const rings = panel.querySelectorAll(".portfolio-zhento-identification__orbital > g:first-of-type > :is(circle:nth-of-type(1), circle:nth-of-type(2), ellipse:nth-of-type(1), ellipse:nth-of-type(2))");
  // Capture the compositor planes once; return their current pose to the donor SVG.
  const angles = preserveOrientation && panel.classList.contains("is-living")
    ? Array.from(rings, (ring) => parseFloat(getComputedStyle(ring).getPropertyValue("--orbital-rest-angle")) || 0)
    : null;
  if (angles) panel.querySelectorAll("[data-portfolio-orbital-ring]").forEach((plane) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(plane).transform);
    angles[Number(plane.dataset.portfolioOrbitalRing)] += Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
  });
  rings.forEach((ring, index) => {
    if (angles) ring.style.setProperty("--orbital-rest-angle", `${angles[index]}deg`);
    else if (!preserveOrientation) ring.style.removeProperty("--orbital-rest-angle");
  });
  panel.classList.remove("is-living");
}

// The existing identification surface has two approved records; animation ownership is unchanged.
function setPortfolioZhentoIdentification(isVisible = false, worldName = "soundtrack") {
  const panel = portfolioZhentoIdentification;
  if (!panel) return;
  const record = worldName === "battleground"
    ? { title: "DA\u00cfION", designation: "The Battleground", classification: "The Wrestling Archive" }
    : { title: "ZHENTO", designation: "The Soundtrack", classification: "The Music Archive" };
  const switchingWorld = isVisible && panel.dataset.identificationWorld !== worldName;
  if (switchingWorld) {
    setPortfolioZhentoIdentification(false);
    // Resolve the hidden style once so the previous record's native tracks retire before reuse.
    panel.getAnimations({ subtree: true });
    panel.dataset.identificationWorld = worldName;
    panel.querySelector(".portfolio-zhento-identification__title").firstChild.nodeValue = `${record.title}\n            `;
    const values = panel.querySelectorAll(".portfolio-zhento-identification__metadata dd");
    values[0].textContent = record.designation;
    values[1].textContent = record.classification;
  }
  if (isVisible && !panel.hidden) return;
  stopPortfolioZhentoIdentificationIdle();
  panel.classList.remove("is-departing");
  panel.hidden = !isVisible;
  panel.setAttribute("aria-hidden", String(!isVisible));
  portfolioZhentoIdentificationIgnition = Promise.resolve(isVisible);
  if (!isVisible) {
    resetPortfolioZhentoBriefing();
    if (portfolioEngineProjection?.dataset.world === "soundtrack" || portfolioEngineProjection?.dataset.world === "battleground") hidePortfolioEngineProjection({ immediate: true });
  }
  if (!isVisible || isPortfolioEngineReducedMotion()) return;
  const generation = portfolioZhentoIdentificationGeneration;
  // Completion of the existing CRT tracks owns idle activation; no new timer.
  const ignition = panel.getAnimations({ subtree: true });
  if (!ignition.length) return;
  const current = () => generation === portfolioZhentoIdentificationGeneration && !panel.hidden &&
    !panel.classList.contains("is-departing") && !isPortfolioGatewayActive() &&
    window.location.pathname === routePaths.portfolio && shell?.dataset.activeWorld === worldName &&
    panel.dataset.identificationWorld === worldName;
  portfolioZhentoIdentificationIgnition = Promise.all(ignition.map((animation) => animation.finished)).then(() => {
    if (!current()) return false;
    if (!isPortfolioEngineReducedMotion()) panel.classList.add("is-living");
    return true;
  }).catch(() => current() && isPortfolioEngineReducedMotion());
}

function reversePortfolioZhentoIdentification(entry) {
  const panel = portfolioZhentoIdentification;
  if (!panel || panel.hidden || isPortfolioEngineReducedMotion()) {
    setPortfolioZhentoIdentification(false);
    return Promise.resolve();
  }
  const animations = [...panel.getAnimations({ subtree: true }),
    ...(portfolioZhentoBriefing?.getAnimations({ subtree: true }) || [])];
  const epoch = document.timeline.currentTime;
  const duration = Math.max(0, ...animations.map((animation) => animation.effect.getComputedTiming().endTime));
  // Every CSS track includes its holds in the same 800ms timeline.
  // Reverse from the resolved record, including unusually fast accepted entries.
  animations.forEach((animation) => {
    animation.pause();
    animation.currentTime = duration;
    animation.playbackRate = -1;
    animation.play();
    animation.startTime = epoch + duration;
  });
  return Promise.all(animations.map((animation) => animation.finished.catch(() => {}))).then(() => {
    if (daiionGatewayTransition !== entry || entry.generation !== portfolioGatewayGeneration) return;
    setPortfolioZhentoIdentification(false);
  });
}

function setPortfolioActiveWorld(worldName = "portfolio") {
  const config = getPortfolioWorldSelectionConfig(worldName);
  if (config.id !== "portfolio") cancelPortfolioDestinationIntro();
  const previousWorld = shell?.dataset.activeWorld || "portfolio";
  const didChangeActiveWorld = previousWorld !== config.id;
  if (config.id === "portfolio") {
    clearPortfolioStarEmitterChargeState();
  }
  if (shell) {
    shell.dataset.activeWorld = config.id;
  }
  if (didChangeActiveWorld) {
    clearPortfolioGatewayFocusState();
  }
  const isPortfolioSelection = window.location.pathname === routePaths.portfolio && !isPortfolioGatewayActive();
  syncPortfolioBrandingSelection(config.id);
  setPortfolioZhentoIdentification(isPortfolioSelection &&
    (config.id === "soundtrack" || config.id === "battleground"), config.id);
  if (shell?.dataset.shellRoute !== "music-venues") {
    setPortfolioEngineHudCurrentView(isPortfolioSelection
      ? PORTFOLIO_WORLD_SELECTION_CONFIG.portfolio.label
      : (config.id === "battleground" ? "Outskirts of Daiion" : config.label));
  }
  portfolioBeaconHotspots.forEach((button) => {
    const isSelected = config.id !== "portfolio" && button.dataset.portfolioStar === config.id;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  syncPortfolioGatewayTriggerState();
}

function handlePortfolioBeaconHotspotClick(event) {
  const button = event.currentTarget;
  if (!button || !button.hasAttribute("data-portfolio-star") || button.disabled || window.location.pathname !== routePaths.portfolio) {
    return;
  }

  event.preventDefault();
  const worldName = button.dataset.portfolioStar || "portfolio";
  setPortfolioActiveWorld(worldName);
  triggerPortfolioEngineScan(button);
  triggerPortfolioStarEmitterCharge(button);
}

function handlePortfolioBeaconHotspotKeydown(event) {
  if (event.key !== "Enter" && event.key !== " " && event.code !== "Space") {
    return;
  }

  const button = event.currentTarget;
  if (!button || !button.hasAttribute("data-portfolio-star") || button.disabled || window.location.pathname !== routePaths.portfolio) {
    return;
  }

  event.preventDefault();
  const worldName = button.dataset.portfolioStar || "portfolio";
  setPortfolioActiveWorld(worldName);
  triggerPortfolioEngineScan(button);
  triggerPortfolioStarEmitterCharge(button);
}

function initPortfolioBeaconHotspots() {
  const brandingVersion = document.querySelector("[data-portfolio-branding-version]");
  const archiveBuild = document.querySelector("[data-archive-build]") ||
    document.querySelector('[data-portfolio-engine-panel="archive-build"] .portfolio-engine-value');
  if (brandingVersion && archiveBuild) {
    const build = archiveBuild.textContent.trim();
    const separator = build.indexOf(".");
    const major = brandingVersion.querySelector("[data-portfolio-branding-major]");
    const suffix = brandingVersion.querySelector("[data-portfolio-branding-suffix]");
    if (major && suffix) {
      major.textContent = separator < 0 ? build : build.slice(0, separator);
      suffix.textContent = separator < 0 ? "" : build.slice(separator);
    }
  }
  setPortfolioActiveWorld("portfolio");
  setPortfolioBeaconHotspotsEnabled(Boolean(shell?.dataset.portfolioEngineReady === "true"));
  portfolioGatewayTrigger?.addEventListener("click", handlePortfolioGatewayTriggerClick);
  syncPortfolioGatewayTriggerState();
  portfolioBeaconHotspots.forEach((button) => {
    if (!button.querySelector(".portfolio-star-energy")) {
      const energy = document.createElement("span");
      energy.className = "portfolio-star-energy";
      energy.setAttribute("aria-hidden", "true");
      button.append(energy);
    }
    button.addEventListener("click", handlePortfolioBeaconHotspotClick);
    button.addEventListener("keydown", handlePortfolioBeaconHotspotKeydown);
  });
  window.addEventListener("resize", refreshPortfolioEngineScan, { passive: true });
  window.addEventListener("orientationchange", refreshPortfolioEngineScan, { passive: true });
}

function getShellNavModuleContext(targetName) {
  const routeMeta = getShellRouteMeta(targetName);
  if (!routeMeta) {
    return "shell";
  }

  if (["music", "wrestling", "site", "future"].includes(routeMeta.drawerGroup)) {
    return routeMeta.drawerGroup;
  }

  return routeMeta.moduleType === "future-module" ? "future" : "shell";
}

const siteModuleStaticSurfaces = new WeakMap();

function getSiteModuleIntegrationMeta(scope) {
  if (typeof siteModuleIntegrationPlaceholders === "undefined") {
    return null;
  }

  return siteModuleIntegrationPlaceholders[scope] || null;
}

function captureSiteModuleStaticSurface(surface) {
  if (!surface || siteModuleStaticSurfaces.has(surface)) {
    return;
  }

  siteModuleStaticSurfaces.set(surface, surface.innerHTML);
}

function markSiteModuleDataState(surface, scope, stateName) {
  if (!surface || !stateName) {
    return;
  }

  const meta = getSiteModuleIntegrationMeta(scope);
  surface.dataset.siteModuleState = stateName;
  surface.dataset.siteModuleScope = scope;
  if (meta?.source) {
    surface.dataset.siteModuleSource = meta.source;
  }
}

function restoreSiteModuleStaticSurface(surface) {
  if (!surface) {
    return;
  }

  if (surface.dataset.siteModuleState && siteModuleStaticSurfaces.has(surface)) {
    surface.innerHTML = siteModuleStaticSurfaces.get(surface);
  }

  delete surface.dataset.siteModuleState;
  delete surface.dataset.siteModuleScope;
  delete surface.dataset.siteModuleSource;
}

function appendSiteModulePartialState(surface, scope, renderOptions = {}) {
  if (!surface) {
    return null;
  }

  const existingState = surface.querySelector(`[data-mock-state='partial'][data-mock-scope='${scope}']`);
  if (existingState) {
    return existingState;
  }

  const stateCard = createMockStateCard("partial", scope);
  const wrapperTag = renderOptions.itemTag || "";
  if (!wrapperTag) {
    surface.append(stateCard);
    return stateCard;
  }

  const wrapper = document.createElement(wrapperTag);
  wrapper.className = renderOptions.itemClass || "mock-state-item";
  wrapper.append(stateCard);
  surface.append(wrapper);
  return wrapper;
}

function renderSiteModuleMockState(surface, scope, stateName, renderOptions = {}) {
  if (!surface) {
    return null;
  }

  captureSiteModuleStaticSurface(surface);
  if (!stateName) {
    restoreSiteModuleStaticSurface(surface);
    return null;
  }

  restoreSiteModuleStaticSurface(surface);
  markSiteModuleDataState(surface, scope, stateName);
  if (stateName === "partial" && renderOptions.partialMode === "append") {
    return appendSiteModulePartialState(surface, scope, renderOptions);
  }

  return renderMockState(surface, stateName, scope, renderOptions);
}

const MUSIC_NEXUS_STATS_API_BASE_URL = "https://vmpix-data.onrender.com";
const MUSIC_NEXUS_STATS_TIMEOUT_MS = 8000;
const MUSIC_NEXUS_LIVE_STAT_CONFIG = [
  { key: "bands", route: "/api/music/bands/stats", field: "bandsTotal" },
  { key: "shows", route: "/api/music/shows/stats", field: "showsTotal" },
  { key: "people", route: "/api/music/people/stats", field: "peopleTotal" },
  { key: "venues", route: "/api/music/venues/stats", field: "venuesTotal" },
  { key: "photos", route: "/api/music/bands/stats", field: "photosTotal" },
];

let musicLandingStatsRequest = null;
let musicLandingStatsLoaded = false;
let ringArchiveStatsRequest = null;
let ringArchiveStatsLoaded = false;
const ringArchiveApiPayloadRequests = new Map();

function formatMusicLandingStatValue(value, fallbackValue = "") {
  const numericValue = Number(value);
  if (Number.isFinite(numericValue)) {
    return numericValue.toLocaleString();
  }

  return String(fallbackValue || value || "");
}

function getMusicLandingStatValueElement(key) {
  return document.querySelector(`[data-music-stat-value='${key}']`);
}

function setMusicLandingStatsState(stateName) {
  const statsSurface = document.querySelector("[data-music-landing-stats]");
  if (!statsSurface) {
    return;
  }

  statsSurface.dataset.statsState = stateName;
  statsSurface.setAttribute("aria-busy", String(stateName === "loading"));
}

function getFallbackMusicLandingStatValue(key) {
  if (getRouteFromUrl().name === "music") return "—";
  const valueElement = getMusicLandingStatValueElement(key);
  if (!valueElement) {
    return "";
  }

  return formatMusicLandingStatValue(valueElement.dataset.fallbackValue || valueElement.textContent);
}

function setMusicLandingStatValue(key, value, sourceName) {
  const valueElement = getMusicLandingStatValueElement(key);
  if (!valueElement) {
    return;
  }

  const fallbackValue = getFallbackMusicLandingStatValue(key);
  valueElement.textContent = formatMusicLandingStatValue(value, fallbackValue);
  valueElement.dataset.statSource = sourceName;
}

function restoreMusicLandingStatFallback(key) {
  setMusicLandingStatValue(key, getFallbackMusicLandingStatValue(key), "fallback");
}

function readMusicLandingStatField(payload, fieldName) {
  const candidates = [
    payload,
    payload?.stats,
    payload?.meta,
    payload?.meta?.stats,
    payload?.data,
    payload?.data?.stats,
  ];

  for (const candidate of candidates) {
    if (
      candidate &&
      typeof candidate === "object" &&
      !Array.isArray(candidate) &&
      Object.prototype.hasOwnProperty.call(candidate, fieldName)
    ) {
      return candidate[fieldName];
    }
  }

  if (fieldName.endsWith("Total")) {
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(candidate, "count")) {
        return candidate.count;
      }
      if (Object.prototype.hasOwnProperty.call(candidate, "total")) {
        return candidate.total;
      }
    }
  }

  return undefined;
}

async function fetchMusicLandingStat(statConfig, session) {
  const controller = new AbortController();
  session.controllers.add(controller);
  const timeout = setTimeout(() => controller.abort(), MUSIC_NEXUS_STATS_TIMEOUT_MS);
  try {
    const response = await fetch(new URL(statConfig.route, MUSIC_NEXUS_STATS_API_BASE_URL).href, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error("Music statistics unavailable");
    const payload = await response.json();
    if (payload?.ok === false) throw new Error("Music statistics unavailable");
    return payload;
  } finally {
    clearTimeout(timeout);
    session.controllers.delete(controller);
  }
}

let zhentoStatsSession = null;
function cancelZhentoLandingStats() {
  const session = zhentoStatsSession;
  if (!session) return;
  cancelZhentoTelemetry();
  zhentoTelemetryPayload = null;
  zhentoStatsSession = null;
  cancelAnimationFrame(session.frame);
  session.controllers.forEach((controller) => controller?.abort());
}
const ZHENTO_TOTAL_SHOTS = 64731;
function renderZhentoPhotoProgress(element, value) {
  const available = Number.isSafeInteger(value) && value >= 0;
  const percentage = available ? value / ZHENTO_TOTAL_SHOTS * 100 : 0;
  element.querySelector('[data-zhento-photo-count]').textContent =
    (available ? value.toLocaleString('en-US') : '—') + ' / ' + ZHENTO_TOTAL_SHOTS.toLocaleString('en-US');
  element.querySelector('[data-zhento-photo-percent]').textContent =
    '· ' + (available ? percentage.toFixed(2) : '—') + '%';
  element.closest('[data-zhento-stat="photos"]').style.setProperty('--zhento-photo-progress', String(Math.min(100, Math.max(0, percentage)) / 100));
}

function requestMusicLandingStats() {
  if (zhentoStatsSession) return zhentoStatsSession.request;
  const session = { controllers: new Set(), frame: 0, counts: new Map(), versions: new Map(), values: new Map(), liveValues: new Map(), aggregateValidKeys: new Set(), owners: new Map(), targets: new Map(), telemetryAuthoritative: false };
  zhentoStatsSession = session;
  const current = () => zhentoStatsSession === session && getRouteFromUrl().name === "music";
  const order = ["photos", "bands", "shows", "people", "venues"];
  order.forEach((key) => {
    const element = getMusicLandingStatValueElement(key);
    if (key === "photos") renderZhentoPhotoProgress(element, null);
    else element.textContent = "—";
    element.dataset.statSource = "pending";
  });
  setMusicLandingStatsState("loading");
  const tick = (now) => {
    session.frame = 0;
    if (!current()) return;
    for (const [key, count] of session.counts) {
      if (now < count.start && !reducedMotion.matches) continue;
      if (!count.begun) { count.start = now; count.begun = true; }
      const progress = reducedMotion.matches ? 1 : Math.min(1, (now - count.start) / 900);
      const value = count.total === 0 ? 0 : Math.round(count.from + (count.total - count.from) * (1 - Math.pow(1 - progress, 3)));
      session.values.set(key, value);
      const element = getMusicLandingStatValueElement(key);
      if (key === "photos") renderZhentoPhotoProgress(element, value);
      else element.textContent = value.toLocaleString();
      if (progress === 1) { element.dataset.statSource = "live"; session.counts.delete(key); }
    }
    syncZhentoPillarStat();
    if (session.counts.size) session.frame = requestAnimationFrame(tick);
  };
  const resolveCount = (key, raw, owner = "boot", immediate = false) => {
    if (!current()) return;
    const numeric = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
    if (Number.isSafeInteger(numeric) && numeric >= 0 && (owner !== "boot" || !session.aggregateValidKeys.has(key))) {
      session.liveValues.set(key, numeric);
      if (owner === "telemetry") session.aggregateValidKeys.add(key);
    }
    if (owner === "boot" && session.telemetryAuthoritative && (zhentoInformationContext?.key === "planet-stats" || session.aggregateValidKeys.has(key))) return;
    const version = (session.versions.get(key) || 0) + 1;
    session.versions.set(key, version);
    session.owners.set(key, owner);
    session.targets.set(key, raw);
    session.counts.delete(key);
    const total = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
    const element = getMusicLandingStatValueElement(key);
    if (!Number.isSafeInteger(total) || total < 0) {
      if (key === "photos") renderZhentoPhotoProgress(element, null);
      else element.textContent = "—";
      element.dataset.statSource = "unavailable";
      session.values.delete(key);
      syncZhentoPillarStat();
      return;
    }
    if (immediate || reducedMotion.matches || v3RouteContext.skipEntryAnimation || total === 0 || session.values.get(key) === total) {
      session.values.set(key, total);
      if (key === "photos") renderZhentoPhotoProgress(element, total);
      else element.textContent = total.toLocaleString();
      element.dataset.statSource = "live";
      syncZhentoPillarStat();
      return;
    }
    element.dataset.statSource = "counting";
    Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => {}))).then(() => {
      if (!current() || session.versions.get(key) !== version) return;
      session.counts.set(key, { total, from: session.values.get(key) ?? 1, start: performance.now() });
      if (!session.frame) session.frame = requestAnimationFrame(tick);
    });
  };
  session.resolveCount = resolveCount;
  const routes = [...new Set(MUSIC_NEXUS_LIVE_STAT_CONFIG.map((config) => config.route))];
  session.request = Promise.all(routes.map((route) => {
    const configs = MUSIC_NEXUS_LIVE_STAT_CONFIG.filter((config) => config.route === route);
    return fetchMusicLandingStat(configs[0], session).then((payload) => {
      configs.forEach((config) => {
        const totals = config.key === "photos" ? payload?.photoTotals : config.key === "bands" ? payload?.bandTotals : payload?.totals;
        const value = totals?.[config.field];
        resolveCount(config.key, value);
      });
    }).catch(() => configs.forEach((config) => resolveCount(config.key, undefined)));
  })).then(() => {
    if (!current()) return false;
    const failed = order.filter((key) => getMusicLandingStatValueElement(key).dataset.statSource === "unavailable").length;
    setMusicLandingStatsState(failed ? "partial" : "live");
    return failed < order.length;
  });
  return session.request;
}

let zhentoTelemetryRequest = null;
let zhentoTelemetryPayload = null;

function cancelZhentoTelemetry(abortRequest = true) {
  if (abortRequest) {
    const request = zhentoTelemetryRequest;
    zhentoTelemetryRequest = null;
    request?.controller.abort();
    clearTimeout(request?.timeout);
  }
  const session = zhentoStatsSession;
  // Finish only aggregate-owned counts; ordinary landing/Pulse work keeps its lifecycle.
  session?.owners.forEach((owner, key) => {
    if (owner === "telemetry") session.resolveCount(key, session.targets.get(key), "telemetry", true);
  });
  if (abortRequest) session?.liveValues.forEach((value, key) => session.resolveCount(key, value, "retained", true));
  if (session && !session.counts.size) { cancelAnimationFrame(session.frame); session.frame = 0; }
}

function applyZhentoTelemetryCounts(payload, immediate = false) {
  const session = zhentoStatsSession;
  if (!session) return;
  session.telemetryAuthoritative = true;
  ["photos", "bands", "shows", "people", "venues"].forEach((key) => {
    session.resolveCount(key, key === "photos" ? payload?.photoTotals?.photosTotal : payload?.totals?.[key], "telemetry", immediate);
  });
}

function renderZhentoTelemetry(payload) {
  const surface = document.querySelector(".zhento-telemetry");
  if (!surface) return;
  const number = (raw) => typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0 ? raw : null;
  const format = (raw) => number(raw) === null ? "—" : raw.toLocaleString("en-US");
  surface.querySelectorAll("[data-zhento-archive]").forEach((element) => {
    element.textContent = format(payload?.archive?.[element.dataset.zhentoArchive]);
  });
  const archived = number(payload?.archive?.archivedSets);
  const total = number(payload?.archive?.totalSets);
  const percentage = archived !== null && total > 0 ? archived / total * 100 : null;
  surface.querySelector("[data-zhento-sets-progress]").textContent = `${format(archived)} / ${format(total)} · ${percentage === null ? "—" : percentage.toFixed(2)}%`;
  surface.querySelector("[data-zhento-bands-progress]").textContent = `${format(payload?.archive?.fullyArchived)} / ${format(payload?.totals?.bands)}`;
  surface.style.setProperty("--zhento-sets-progress", String(percentage === null ? 0 : Math.min(1, Math.max(0, percentage / 100))));
  const first = number(payload?.span?.firstYear);
  const last = number(payload?.span?.lastYear);
  surface.querySelector("[data-zhento-archive-span]").textContent = `ARCHIVE SPAN // ${first || "—"} — ${last || "—"}`;
  const status = ["live", "partial"].includes(payload?.status) ? payload.status : "unavailable";
  surface.dataset.telemetryState = status;
  surface.setAttribute("aria-busy", "false");
  surface.querySelector("[data-zhento-telemetry-status]").textContent = status === "live" ? "Live archive data" : status === "partial" ? "Some archive data is unavailable" : "Archive data unavailable";
}

function requestZhentoTelemetry(context) {
  if (zhentoTelemetryRequest) return zhentoTelemetryRequest.promise;
  const controller = new AbortController();
  const request = { controller, timeout: 0, promise: null };
  zhentoTelemetryRequest = request;
  const current = () => zhentoTelemetryRequest === request && zhentoInformationContext === context && getRouteFromUrl().name === "music";
  const surface = context.landing.querySelector(".zhento-telemetry");
  surface.dataset.telemetryState = "loading";
  surface.setAttribute("aria-busy", "true");
  surface.querySelector("[data-zhento-telemetry-status]").textContent = "Synchronizing Archive...";
  request.timeout = setTimeout(() => controller.abort(), MUSIC_NEXUS_STATS_TIMEOUT_MS);
  const apply = (payload) => {
    if (!current()) return;
    zhentoTelemetryPayload = payload;
    renderZhentoTelemetry(payload);
    applyZhentoTelemetryCounts(payload);
  };
  request.promise = fetch(new URL("/api/music/telemetry", MUSIC_NEXUS_STATS_API_BASE_URL).href, { cache: "no-store", signal: controller.signal })
    .then(async (response) => {
      if (!response.ok) throw new Error("Archive telemetry unavailable");
      const payload = await response.json();
      if (payload?.ok !== true) throw new Error("Archive telemetry unavailable");
      apply(payload);
    }).catch(() => { if (current()) apply({ status: "unavailable" }); })
    .finally(() => {
      clearTimeout(request.timeout);
      if (zhentoTelemetryRequest === request) zhentoTelemetryRequest = null;
    });
  return request.promise;
}

const RING_ARCHIVE_STATS_API_BASE_URL = MUSIC_NEXUS_STATS_API_BASE_URL;
const RING_ARCHIVE_STATS_TIMEOUT_MS = 8000;
const RING_ARCHIVE_STAT_CONFIG = [
  {
    key: "shows",
    statsRoute: "/api/wrestling/shows/stats",
    dbRoute: "/api/wrestling/shows/db",
    fields: ["showsTotal", "totalShows", "shows_total", "total_shows", "showCount", "show_count", "showsCount", "shows_count", "eventsTotal", "totalEvents", "events_total", "total_events", "total", "count"],
    deriveFromDb: getRingArchiveShowCount,
    emptyValue: 0,
  },
  {
    key: "matches",
    statsRoute: "/api/wrestling/shows/stats",
    dbRoute: "/api/wrestling/shows/db",
    fields: ["matchesTotal", "totalMatches", "matches_total", "total_matches", "matchCount", "match_count", "matchesCount", "matches_count"],
    deriveFromDb: getRingArchiveMatchCount,
    emptyValue: 0,
  },
  {
    key: "people",
    statsRoute: "/api/wrestling/people/stats",
    dbRoute: "/api/wrestling/people/db",
    fields: ["peopleTotal", "totalPeople", "people_total", "total_people", "personCount", "person_count", "peopleCount", "people_count", "total", "count"],
    deriveFromDb: getRingArchiveRowCount,
    emptyValue: 0,
  },
  {
    key: "venues",
    statsRoute: "",
    dbRoute: "/api/wrestling/venues/db",
    fields: ["venuesTotal", "totalVenues", "venues_total", "total_venues", "venueCount", "venue_count", "venuesCount", "venues_count", "total", "count"],
    deriveFromDb: getRingArchiveRowCount,
    emptyValue: 0,
  },
  {
    key: "promotions",
    statsRoute: "/api/wrestling/shows/stats",
    dbRoute: "/api/wrestling/shows/db",
    fields: ["promotionsTotal", "totalPromotions", "promotions_total", "total_promotions", "promotionCount", "promotion_count", "promotionsCount", "promotions_count", "uniquePromotions", "uniquePromotionsTotal", "unique_promotions", "unique_promotions_total", "byPromotion", "by_promotion"],
    deriveFromDb: getRingArchivePromotionCount,
    emptyValue: "N/A",
  },
];

function getRingArchiveStatValueElement(key) {
  return document.querySelector(`[data-ring-archive-stat-value='${key}']`);
}

function setRingArchiveStatsState(stateName) {
  const statsSurface = document.querySelector("[data-ring-archive-stats]");
  if (!statsSurface) {
    return;
  }

  statsSurface.dataset.statsState = stateName;
  statsSurface.setAttribute("aria-busy", String(stateName === "loading"));
}

function formatRingArchiveStatValue(value, fallbackValue = "N/A") {
  const fallbackText = String(fallbackValue ?? "N/A").trim() || "N/A";
  const textValue = String(value ?? "").trim();
  if (!textValue) {
    return fallbackText;
  }

  const numericValue = Number(textValue.replace(/,/g, ""));
  if (Number.isFinite(numericValue)) {
    return numericValue.toLocaleString();
  }

  if (/^(undefined|null|nan)$/i.test(textValue)) {
    return fallbackText;
  }

  return textValue;
}

function setRingArchiveStatValue(key, value, sourceName) {
  const valueElement = getRingArchiveStatValueElement(key);
  if (!valueElement) {
    return;
  }

  valueElement.textContent = formatRingArchiveStatValue(value, valueElement.dataset.emptyValue || "N/A");
  valueElement.dataset.statSource = sourceName;
}

function setRingArchiveStatLoading(key) {
  const valueElement = getRingArchiveStatValueElement(key);
  if (!valueElement) {
    return;
  }

  valueElement.textContent = "...";
  valueElement.dataset.statSource = "loading";
}

function readRingArchiveStatField(payload, fieldNames = []) {
  const candidates = [
    payload,
    payload?.totals,
    payload?.summary,
    payload?.stats,
    payload?.meta,
    payload?.meta?.totals,
    payload?.meta?.stats,
    payload?.data,
    payload?.data?.totals,
    payload?.data?.stats,
    payload?.source,
    payload?.source?.stats,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      continue;
    }

    for (const fieldName of fieldNames) {
      if (Object.prototype.hasOwnProperty.call(candidate, fieldName)) {
        return candidate[fieldName];
      }
    }
  }

  return undefined;
}

function getRingArchivePayloadRows(payload) {
  const candidates = [
    payload?.data,
    payload?.rows,
    payload?.items,
    payload?.results,
    payload?.shows,
    payload?.people,
    payload?.venues,
    payload?.source?.data,
    payload?.source?.rows,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((row) => row && typeof row === "object");
    }
    if (candidate && typeof candidate === "object") {
      const nestedRows = [
        candidate.data,
        candidate.rows,
        candidate.items,
        candidate.results,
        candidate.shows,
        candidate.people,
        candidate.venues,
      ].find(Array.isArray);
      if (nestedRows) {
        return nestedRows.filter((row) => row && typeof row === "object");
      }
    }
  }

  return [];
}

function getRingArchiveNumericValue(value) {
  if (Array.isArray(value)) {
    return value.length;
  }
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const numericValue = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(numericValue) ? numericValue : undefined;
}

function getRingArchiveDirectStatValue(payload, fields = []) {
  return getRingArchiveNumericValue(readRingArchiveStatField(payload, fields));
}

function getRingArchiveRowCount(payload) {
  const directCount = getRingArchiveDirectStatValue(payload, ["total", "count"]);
  if (directCount !== undefined) {
    return directCount;
  }

  return getRingArchivePayloadRows(payload).length;
}

function getRingArchiveShowCount(payload) {
  const directCount = getRingArchiveDirectStatValue(payload, ["showsTotal", "totalShows", "shows_total", "total_shows", "showCount", "show_count", "showsCount", "shows_count", "eventsTotal", "totalEvents", "events_total", "total_events", "total", "count"]);
  if (directCount !== undefined) {
    return directCount;
  }

  return getRingArchivePayloadRows(payload).length;
}

function getRingArchiveMatchCount(payload) {
  const directCount = getRingArchiveDirectStatValue(payload, ["matchesTotal", "totalMatches", "matches_total", "total_matches", "matchCount", "match_count", "matchesCount", "matches_count"]);
  if (directCount !== undefined) {
    return directCount;
  }

  const rows = getRingArchivePayloadRows(payload);
  if (rows.length === 0) {
    return undefined;
  }

  return rows.reduce((total, row) => {
    const rowCount = getRingArchiveNumericValue(
      row?.stats?.matchCount ??
      row?.stats?.matchesTotal ??
      row?.matchCount ??
      row?.match_count ??
      row?.matchesCount ??
      row?.matches_count
    );
    if (rowCount !== undefined) {
      return total + rowCount;
    }

    if (Array.isArray(row?.matches)) {
      return total + row.matches.length;
    }
    if (Array.isArray(row?.matchIds)) {
      return total + row.matchIds.length;
    }
    if (Array.isArray(row?.match_ids)) {
      return total + row.match_ids.length;
    }

    return total;
  }, 0);
}

function getRingArchivePromotionValues(row) {
  const directValues = [
    row?.promotion,
    row?.promotionName,
    row?.promotion_name,
    row?.promoter,
    row?.company,
    row?.organization,
    row?.general?.promotion,
  ];
  const arrayValues = [
    row?.promotions,
    row?.promotion_names,
  ].flatMap((value) => Array.isArray(value) ? value : []);

  return [...directValues, ...arrayValues]
    .map((value) => String(value ?? "").trim())
    .filter((value) => value && !/^(n\/a|unknown|undefined|null)$/i.test(value));
}

function getRingArchivePromotionCount(payload) {
  const directCount = getRingArchiveDirectStatValue(payload, ["promotionsTotal", "totalPromotions", "promotions_total", "total_promotions", "promotionCount", "promotion_count", "promotionsCount", "promotions_count", "uniquePromotions", "uniquePromotionsTotal", "unique_promotions", "unique_promotions_total", "byPromotion", "by_promotion"]);
  if (directCount !== undefined) {
    return directCount;
  }

  const promotions = new Set();
  getRingArchivePayloadRows(payload).forEach((row) => {
    getRingArchivePromotionValues(row).forEach((promotion) => {
      promotions.add(promotion.toLowerCase());
    });
  });

  return promotions.size > 0 ? promotions.size : undefined;
}

async function fetchRingArchiveJson(route) {
  if (ringArchiveApiPayloadRequests.has(route)) {
    return ringArchiveApiPayloadRequests.get(route);
  }

  const apiUrl = new URL(route, RING_ARCHIVE_STATS_API_BASE_URL);
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), RING_ARCHIVE_STATS_TIMEOUT_MS)
    : 0;

  const request = fetch(apiUrl.href, {
    cache: "no-store",
    signal: controller?.signal,
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Ring Archive stat request failed: ${route} (${response.status})`);
      }

      return response.json();
    })
    .catch((error) => {
      ringArchiveApiPayloadRequests.delete(route);
      throw error;
    })
    .finally(() => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    });

  ringArchiveApiPayloadRequests.set(route, request);
  return request;
}

async function fetchRingArchiveStat(statConfig) {
  let statsPayload = null;
  let hadRequestError = false;

  if (statConfig.statsRoute) {
    try {
      statsPayload = await fetchRingArchiveJson(statConfig.statsRoute);
      const directValue = getRingArchiveDirectStatValue(statsPayload, statConfig.fields);
      if (directValue !== undefined) {
        return { value: directValue, source: "stats" };
      }
    } catch {
      hadRequestError = true;
    }
  }

  try {
    const dbPayload = await fetchRingArchiveJson(statConfig.dbRoute);
    const derivedValue = statConfig.deriveFromDb(dbPayload);
    if (derivedValue !== undefined) {
      return { value: derivedValue, source: "db" };
    }

    return { value: statConfig.emptyValue, source: "missing" };
  } catch {
    if (statsPayload) {
      return { value: statConfig.emptyValue, source: "missing" };
    }
    hadRequestError = true;
  }

  if (hadRequestError) {
    return { value: "N/A", source: "error" };
  }

  return { value: statConfig.emptyValue, source: "missing" };
}

function requestRingArchiveStats() {
  const statsSurface = document.querySelector("[data-ring-archive-stats]");
  if (!statsSurface || typeof fetch !== "function") {
    RING_ARCHIVE_STAT_CONFIG.forEach((statConfig) => {
      setRingArchiveStatValue(statConfig.key, "N/A", "error");
    });
    setRingArchiveStatsState("error");
    return Promise.resolve(false);
  }

  if (ringArchiveStatsLoaded) {
    return Promise.resolve(true);
  }
  if (ringArchiveStatsRequest) {
    return ringArchiveStatsRequest;
  }

  setRingArchiveStatsState("loading");
  RING_ARCHIVE_STAT_CONFIG.forEach((statConfig) => setRingArchiveStatLoading(statConfig.key));

  ringArchiveStatsRequest = Promise.all(
    RING_ARCHIVE_STAT_CONFIG.map((statConfig) => (
      fetchRingArchiveStat(statConfig)
        .then((result) => {
          setRingArchiveStatValue(statConfig.key, result.value, result.source);
          return result.source !== "error";
        })
        .catch(() => {
          setRingArchiveStatValue(statConfig.key, "N/A", "error");
          return false;
        })
    ))
  ).then((results) => {
    const resolvedCount = results.filter(Boolean).length;
    ringArchiveStatsLoaded = resolvedCount === RING_ARCHIVE_STAT_CONFIG.length;
    setRingArchiveStatsState(
      ringArchiveStatsLoaded ? "live" : resolvedCount > 0 ? "partial" : "error"
    );
    ringArchiveStatsRequest = null;
    return resolvedCount > 0;
  }).catch(() => {
    RING_ARCHIVE_STAT_CONFIG.forEach((statConfig) => {
      setRingArchiveStatValue(statConfig.key, "N/A", "error");
    });
    setRingArchiveStatsState("error");
    ringArchiveStatsRequest = null;
    return false;
  });

  return ringArchiveStatsRequest;
}

// Engine coverage is independent of presentation mounting and route restoration.
function usesLegacyEngineCoverage(route = getRouteFromUrl()) {
  return ['music-people','person-detail','music-venues','music-venue-detail','music-venue-events','show-detail','sets-archive',
    'about','contact','calendar','connect'].includes(route?.name);
}

function isPrototypeEngineReturnRoute(route = getRouteFromUrl()) {
  if (usesLegacyEngineCoverage(route) || ['portfolio','wrestling-venues','wrestling-venue-detail','privacy','admin'].includes(route?.name)) return true;
  if (route?.name === "admin" && ["api", "database", "imports", "system"].includes(route.adminStation)) return true;
  return route?.name === "music" || route?.name === "music-bands" || route?.name === "band-detail" || route?.name === "set-detail" || route?.name === "music-shows" || route?.name === "wrestling-people-prototype" || route?.name === "wrestling-people" ||
    route?.name === "wrestling-person-detail" || route?.name === "wrestling" || route?.name === "wrestling-shows" || route?.name === "wrestling-show-detail" ||
    route?.name === "wrestling-match-detail" || route?.name === "wrestling-match-detail-photo";
}

function getPrototypeEngineReturnRoute(route = getRouteFromUrl()) {
  const origin = getShellHistoryOrigin(route);
  if (origin) return origin;
  if (usesLegacyEngineCoverage(route) || ['portfolio','wrestling-venues','wrestling-venue-detail','privacy','admin'].includes(route?.name)) return getShellBackTarget(route);
  if (route?.name === "admin" && ["api", "database", "imports", "system"].includes(route.adminStation)) return routePaths.admin;
  if (route?.name === "music" || route?.name === "music-bands" || route?.name === "band-detail" || route?.name === "set-detail" || route?.name === "music-shows") return getShellBackTarget(route);
  if (route?.name === "wrestling-people-prototype" || route?.name === "wrestling-people") return routePaths.wrestling;
  if (route?.name === "wrestling-person-detail") return routePaths.wrestlingPeople;
  if (route?.name === "wrestling") return getShellBackTarget(route);
  if (route?.name === "wrestling-shows") return routePaths.wrestling;
  if (route?.name === "wrestling-show-detail") return routePaths.wrestlingShows;

  const routeShowId = String(route?.dateKey || route?.showId || "").trim();
  const routeMatchId = String(route?.matchRef || route?.matchId || "").trim();
  const prototypeShowId = routeShowId || (
    typeof WRESTLING_MATCH_DETAIL_SHOW_ID === "string" ? WRESTLING_MATCH_DETAIL_SHOW_ID : "062026"
  );
  const prototypeMatchId = routeMatchId || (
    typeof WRESTLING_MATCH_DETAIL_MATCH_ID === "string" ? WRESTLING_MATCH_DETAIL_MATCH_ID : "match-1"
  );

  if (route?.name === "wrestling-match-detail-photo") {
    return `${routePaths.wrestlingShows}/${prototypeShowId}/${prototypeMatchId}`;
  }

  return `${routePaths.wrestlingShows}/${prototypeShowId}`;
}

function handlePrototypeEngineReturnEmitter(event) {
  if (incidentSession) { event.preventDefault(); event.stopPropagation(); closeIncidentOverlay(); return; }
  if (contactSession) { event.preventDefault(); event.stopPropagation(); closeContactOverlay(); return; }
  const route = getRouteFromUrl();
  if (bandRecordOpening) { event.preventDefault(); return; }
  if (!isPrototypeEngineReturnRoute(route)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  performShellBack();
}

function initPrototypeEngineReturnEmitter() {
  if (!prototypeEngineReturnEmitter) {
    return;
  }

  prototypeEngineReturnControl = prototypeEngineReturnEmitter.querySelector("[data-prototype-engine-return]");
  if (prototypeEngineReturnControl) {
    return;
  }

  prototypeEngineReturnControl = document.createElement("button");
  prototypeEngineReturnControl.type = "button";
  prototypeEngineReturnControl.className = "prototype-engine-return-control";
  prototypeEngineReturnControl.dataset.prototypeEngineReturn = "true";
  prototypeEngineReturnControl.setAttribute("aria-label", "Return");
  prototypeEngineReturnControl.hidden = true;
  prototypeEngineReturnControl.disabled = true;
  prototypeEngineReturnControl.innerHTML = `
    <span class="prototype-engine-return-control__arrow" aria-hidden="true">◀</span>
    <span class="prototype-engine-return-control__text" aria-hidden="true">RETURN</span>
  `;
  prototypeEngineReturnControl.addEventListener("click", handlePrototypeEngineReturnEmitter);
  prototypeEngineReturnEmitter.appendChild(prototypeEngineReturnControl);
}

function updatePrototypeEngineReturnEmitter(route = getRouteFromUrl()) {
  if (incidentSession) { syncIncidentBackControl(); return; }
  if (contactSession) { syncContactBackControl(); return; }
  if (!prototypeEngineReturnEmitter) {
    return;
  }

  initPrototypeEngineReturnEmitter();

  const isActive = isPrototypeEngineReturnRoute(route);
  const coveredBackLabel = usesLegacyEngineCoverage(route) || ['portfolio','wrestling-venues','wrestling-venue-detail','privacy','admin'].includes(route?.name)
    ? 'Back to ' + getShellBackLabel(getShellBackTarget(route)) : '';
  const backLabel = route?.name === "admin" && ["api", "database", "imports", "system"].includes(route.adminStation) ? "Back to Core Control Deck" : {
    "music": "Back to Portfolio",
    "music-bands": "Back to Zhento",
    "music-shows": "Back to Zhento",
    "music-venue-events": "Back to Venue Dossier",
    "band-detail": "Back to Bands",
    "set-detail": "Back to Archive",
    "wrestling-people-prototype": "Back to Wrestling",
    "wrestling-people": "Back to Wrestling",
    "wrestling-person-detail": "Back to Hall of Champions",
    "wrestling": "Back to Portfolio",
    "wrestling-match-detail": "Back to Campaign Record",
    "wrestling-show-detail": "Back to Shows",
    "wrestling-shows": "Back to Wrestling",
  }[route?.name] || coveredBackLabel;
  const isArchiveBack = Boolean(backLabel);
  // Photo routes retain their existing control, without the new BACK treatment.
  shell?.toggleAttribute("data-match-dossier-back", isArchiveBack);
  if (isArchiveBack) prototypeEngineReturnEmitter.removeAttribute("aria-hidden");
  else prototypeEngineReturnEmitter.setAttribute("aria-hidden", "true");
  prototypeEngineReturnEmitter.classList.toggle("is-prototype-return-control", isActive);
  prototypeEngineReturnEmitter.toggleAttribute("data-prototype-engine-return-active", isActive);
  prototypeEngineReturnEmitter.dataset.prototypeEngineReturnState =
    isActive && route?.name === "wrestling-match-detail-photo" ? "photo" : "detail";

  if (!prototypeEngineReturnControl) {
    return;
  }

  prototypeEngineReturnControl.setAttribute("aria-label", backLabel || "Return");
  prototypeEngineReturnControl.querySelector(".prototype-engine-return-control__text").textContent = route.name === "music" ? "Back" : isArchiveBack ? "BACK" : "RETURN";
  prototypeEngineReturnControl.hidden = !isActive;
  prototypeEngineReturnControl.disabled = !isActive || Boolean(zhentoRhythmEntry) || Boolean(bandRecordOpening) || isDaiionDestinationDepartureActive();
  prototypeEngineReturnControl.tabIndex = isActive && !zhentoRhythmEntry && !bandRecordOpening && !isDaiionDestinationDepartureActive() ? 0 : -1;
}

function updateShellRouteContext(route = getRouteFromUrl(), targetName = "") {
  if (!shell || !route) {
    return;
  }

  const portalRoute = daiionPortalEntry?.crossHall && !daiionPortalEntry.mounted && !daiionPortalEntry.promoting
    ? daiionPortalEntry.sourceUrl : daiionPortalEntry?.route;
  if (daiionPortalEntry && route.canonicalUrl !== portalRoute && route.name !== "wrestling") {
    resetDaiionCrusadesConvergencePrototype();
  }
  const activeMusicTransport = route.name === "music" && daiionGatewayTransition?.worldName === "soundtrack"
    && daiionGatewayTransition.promoted && daiionGatewayTransition.generation === portfolioGatewayGeneration;
  if (route.name !== "music") {
    delete shell.dataset.musicTransportEntry;
    cancelZhentoLandingStats();
    cancelZhentoSelectorMorph();
    cancelZhentoInformationContext();
  }
  const activeTarget = targetName || routeNameToGlobalNavTarget[route.name] || "home";
  const moduleContext = getShellNavModuleContext(activeTarget);
  const isHomeRoute = route.name === "home";
  const shellRouteName = route.name === "wrestling-match-detail-photo"
    ? "wrestling-match-detail"
    : route.name;
  const legacyEngine = usesLegacyEngineCoverage(route);
  shell.toggleAttribute("data-shell-engine-legacy", legacyEngine);
  const shouldHideBottomRail = legacyEngine || route.name === "privacy" || isHomeRoute || shellRouteName === "admin" || shellRouteName === "portfolio" || route.name === "music" || route.name === "music-bands" || route.name === "band-detail" || route.name === "set-detail" || route.name === "music-shows";
  shell.dataset.shellRoute = shellRouteName;
  syncShellMenuRoute(route);
  shell.dataset.shellActiveTarget = activeTarget;
  if (route.name === "wrestling-shows") {
    shell.dataset.wrestlingShowsRouteHandoff = "active";
  } else {
    delete shell.dataset.wrestlingShowsRouteHandoff;
  }
  if (route.name !== "portfolio" && !activeMusicTransport) {
    shell.classList.remove("has-portfolio-entry-constellation");
    clearPortfolioEngineReadyState({ preserveWorld: route.name === "wrestling-show-detail" || shellRouteName === "wrestling-match-detail" });
  }
  if (route.name !== "portfolio" && route.name !== "wrestling" && !activeMusicTransport) {
    clearPortfolioGatewayState();
  }
  if (route.name === "music" || route.name === "music-bands" || route.name === "band-detail") {
    setPortfolioEngineHudCurrentView(route.name === "band-detail" ? getBandDetailEngineTitle(route.bandId) : route.name === "music-bands" ? "Pillar of Rhythm" : "Outskirts of Zhento");
  }
  if (route.name === "wrestling-venues") setPortfolioEngineHudCurrentView("Fields of Conflict");
  if (route.name === "music-shows") setPortfolioEngineHudCurrentView("Pillar of Synchronicity");
  if (route.name === "music-venues" && zhentoRhythmEntry?.routeName === "music-venues") setPortfolioEngineHudCurrentView(HARMONY_ENGINE_TITLES[0]);
  syncHarmonyEngineTitle(route.name === "music-venues" && zhentoRhythmEntry?.routeName !== "music-venues");
  if (legacyEngine && route.name !== "music-venues") setPortfolioEngineHudCurrentView(currentView?.textContent || getShellBackLabel(route.canonicalUrl));
  shell.dataset.shellModule = moduleContext;
  shell.classList.toggle("is-home-route", isHomeRoute);
  if (!isHomeRoute) clearHomeEngageReadiness();
  if (bottomRail) {
    bottomRail.dataset.shellRoute = shellRouteName;
    bottomRail.dataset.shellActiveTarget = activeTarget;
    bottomRail.dataset.shellModule = moduleContext;
    bottomRail.hidden = shouldHideBottomRail;
    bottomRail.setAttribute("aria-hidden", String(shouldHideBottomRail));
    if (shouldHideBottomRail) {
      bottomRail.setAttribute("inert", "");
    } else {
      bottomRail.removeAttribute("inert");
    }
  }

  updatePrototypeEngineReturnEmitter(route);
}

function getRouteDrilldownBreadcrumbLabel(route) {
  const fallbackLabel = routeNameToDrilldownBreadcrumb[route.name] || "";

  if (route.name === "band-detail" && typeof findBandById === "function") {
    return findBandById(route.bandId)?.name || fallbackLabel;
  }
  if (route.name === "person-detail" && typeof findMusicPersonById === "function") {
    return findMusicPersonById(route.personId)?.name || fallbackLabel;
  }
  if (route.name === "show-detail" && typeof findCanonicalMusicShowById === "function") {
    return findCanonicalMusicShowById(route.showId)?.title || fallbackLabel;
  }
  if (route.name === "music-venue-detail" && typeof venueSlugToVenue === "function" && typeof getMusicVenueName === "function") {
    const venue = venueSlugToVenue(route.venueSlug);
    return venue ? getMusicVenueName(venue) : fallbackLabel;
  }
  if (route.name === "wrestling-person-detail" && typeof findWrestlingPersonById === "function") {
    return findWrestlingPersonById(route.personId, { allowFallback: false, includeStatic: false })?.name || fallbackLabel;
  }
  if (route.name === "wrestling-venue-detail" && typeof findWrestlingVenueById === "function") {
    return findWrestlingVenueById(route.venueId, { allowFallback: false })?.name || fallbackLabel;
  }
  if (route.name === "wrestling-show-detail" && typeof getWrestlingDefaultShowRelationship === "function") {
    return getWrestlingDefaultShowRelationship(route.showId)?.eventName || fallbackLabel;
  }
  if (route.name === "wrestling-match-gallery" && typeof getWrestlingDefaultMatchRelationship === "function") {
    return getWrestlingDefaultMatchRelationship(route.matchId, route.showId)?.matchName || fallbackLabel;
  }

  return fallbackLabel;
}

function updateShellBreadcrumb(route) {
  if (!shellBreadcrumb || !shellBreadcrumbList || !route) {
    return;
  }

  const breadcrumbLabels = (routeNameToBreadcrumbTrail[route.name] || ["home"])
    .map((routeId) => getShellRouteMeta(routeId)?.breadcrumbLabel)
    .filter(Boolean);
  const drilldownLabel = getRouteDrilldownBreadcrumbLabel(route);
  if (drilldownLabel) {
    breadcrumbLabels.push(drilldownLabel);
  }

  shellBreadcrumbList.replaceChildren();
  breadcrumbLabels.forEach((label, index) => {
    const item = document.createElement("li");
    const labelElement = document.createElement("span");
    item.className = "shell-breadcrumb-item";
    labelElement.className = "shell-breadcrumb-label";
    labelElement.textContent = label;
    if (index === breadcrumbLabels.length - 1) {
      item.setAttribute("aria-current", "page");
    }
    item.append(labelElement);
    shellBreadcrumbList.append(item);
  });

  shellBreadcrumb.hidden = breadcrumbLabels.length === 0;
  shellBreadcrumb.dataset.breadcrumbDepth = String(breadcrumbLabels.length);
  shellBreadcrumb.setAttribute("aria-label", `Current location: ${breadcrumbLabels.join(" > ")}`);
}

// Only the router's current-entry predecessor establishes an in-app journey.
// Relationship flags/URLs alone do not prove that the browser can traverse back.
function getShellHistoryOrigin(route = getRouteFromUrl(), historyState = window.history.state || {}) {
  if (!route || route.name === "home" || window.history.length <= 1 ||
      getShellHistoryIndex(historyState) <= 0 || getShellHistoryIndex(historyState) === null ||
      !/^[a-zA-Z0-9-]{8,80}$/.test(historyState.v3EntryId || "") ||
      historyState.v3EntryId !== window.history.state?.v3EntryId ||
      typeof historyState.route !== "string") return "";
  const previous = historyState.__v3ShellPreviousRoute;
  if (typeof previous !== "string" || previous.length > 2048 || !previous.startsWith("/") || previous.startsWith("//")) return "";
  try {
    const current = getRouteFromUrl();
    const recorded = new URL(historyState.route, location.origin);
    const origin = new URL(previous, location.origin);
    const target = getRouteFromUrl(origin.href);
    if (recorded.origin !== location.origin || recorded.username || recorded.password ||
        getRouteFromUrl(recorded.href).canonicalUrl !== current.canonicalUrl || route.canonicalUrl !== current.canonicalUrl ||
        origin.origin !== location.origin || origin.username || origin.password || target.isUnknown ||
        target.canonicalUrl === current.canonicalUrl) return "";
    if (route.name === "music-venue-events" && target.canonicalUrl !== getMusicVenueRouteUrl(route.venueSlug)) return "";
    if (route.name === "wrestling" && target.canonicalUrl !== routePaths.portfolio) return "";
    return target.canonicalUrl;
  } catch { return ""; }
}

function getShellBackTarget(route = getRouteFromUrl(), historyState = window.history.state || {}) {
  if (!route || route.name === "home") {
    return "";
  }

  const origin = getShellHistoryOrigin(route, historyState);
  if (origin) return origin;
  if (route.name === "privacy") return routePaths.portfolio;
  if (route.name === "music-venue-events") return getMusicVenueRouteUrl(route.venueSlug);
  if (route.name === "admin" && ["api", "database", "imports", "system"].includes(route.adminStation)) return routePaths.admin;
  if (route.name === "wrestling-people-prototype") return routePaths.wrestling;

  if (route.name === "band-detail") {
    try { return normalizeBandsReturnUrl(historyState.returnUrl || bandsIndexReturnUrl || routeNameToShellBackTarget[route.name]); }
    catch { return normalizeBandsReturnUrl(); }
  }
  if (route.name === "sets-archive") {
    return getBandRouteUrl(route.bandId);
  }
  if (route.name === "set-detail") {
    // A missing origin falls back only within this band's logical hierarchy.
    try {
      const parent = historyState.fromSetsArchive && getRouteFromUrl(historyState.setsArchiveUrl || "");
      if (parent?.name === "sets-archive" && parent.bandId === route.bandId) return parent.canonicalUrl;
    } catch { /* Invalid legacy context cannot redirect Back. */ }
    return getBandRouteUrl(route.bandId);
  }
  if (route.name === "wrestling-match-gallery") {
    if (typeof getWrestlingShowRouteUrl === "function") {
      return getWrestlingShowRouteUrl(route.dateKey || route.showId || "warzone-26");
    }
    return `${routePaths.wrestlingShows}/${encodeURIComponent(route.dateKey || route.showId || "warzone-26")}`;
  }
  if (route.name === "wrestling-lightbox") {
    const showId = route.dateKey || route.showId || "warzone-26";
    const matchRef = route.matchRef || route.matchId || "1";
    if (typeof getWrestlingMatchRouteUrlByIds === "function") {
      return getWrestlingMatchRouteUrlByIds(showId, matchRef);
    }
    return `${routePaths.wrestlingShows}/${encodeURIComponent(showId)}/match-${encodeURIComponent(matchRef)}`;
  }

  return routeNameToShellBackTarget[route.name] || routePaths.portfolio;
}

function shouldShellBackUseHistory(route = getRouteFromUrl(), historyState = window.history.state || {}) {
  return Boolean(getShellHistoryOrigin(route, historyState));
}

function getShellBackLabel(targetUrl) {
  if (!targetUrl) {
    return "";
  }

  const targetRoute = getRouteFromUrl(targetUrl);
  const targetId = routeNameToGlobalNavTarget[targetRoute.name];
  const targetMeta = targetId ? getShellRouteMeta(targetId) : null;
  return targetMeta?.breadcrumbLabel || targetMeta?.label || "Previous";
}

function updateShellBackState(route = getRouteFromUrl()) {
  if (!shellBackButton) {
    return;
  }

  const targetUrl = getShellBackTarget(route);
  const isDisabled = !targetUrl;
  shellBackButton.disabled = isDisabled;
  shellBackButton.setAttribute("aria-disabled", String(isDisabled));
  shellBackButton.dataset.shellBackTarget = targetUrl;
  shellBackButton.setAttribute("aria-label", isDisabled ? "Back unavailable" : `Back to ${getShellBackLabel(targetUrl)}`);
}

// Two native 300 ms phases meet at full coverage; restore synchronously between them.
let shellBackSweep = null;

// DATA-03 decorates DATA-02's one-use passage; other Shell transitions stay independent.
// Intent freshness stays independent of the cinematic passage duration.
const SHELL_DATA_CONDUIT_WINDOW_MS = 650;
const SHELL_DATA_CONDUIT_TIMING = Object.freeze({
  duration: 1240, extraction: 280, commit: 210,
  transmissionStart: 140, transmissionLift: 280, transmissionTurn: 520, transmissionEnd: 820,
  environmentStart: 300, environmentPeak: 610, environmentEnd: 950,
  reconstructionStart: 780, reconstructionEnd: 1120, controlsStart: 1040,
});
const shellDataConduitIntents = new WeakSet();
let shellPassageGeneration = 0;

function createShellDataConduitIntent(event, source, destination, albumId = "") {
  const route = getRouteFromUrl(), target = getRouteFromUrl(destination);
  const band = route.name === "band-detail" ? getBandCapturedSetConduitSource(source, target, String(albumId || "").trim()) : null;
  const viewport = band?.viewport || source?.closest("[data-synchronicity-viewport]");
  if (!event?.isTrusted || event.type !== "click" || event.currentTarget !== source ||
      (!["music-shows", "show-detail"].includes(route.name) && !band) || shellRenderedRoute?.canonicalUrl !== route.canonicalUrl ||
      !source?.isConnected || !viewport || viewport.hidden || viewport.inert ||
      (!band && !source.matches(".synchronicity-bill .show-set-card")) ||
      target.name !== "set-detail" || !history.state?.v3EntryId) return null;
  const bounds = (band?.art || source).getBoundingClientRect();
  if (!bounds.width || !bounds.height || (band && (bounds.right <= 0 || bounds.left >= innerWidth || bounds.bottom <= 0 || bounds.top >= innerHeight))) return null;
  const intent = Object.freeze({
    sourceElement: source, sourceContext: v3RouteContext, sourceEntry: history.state.v3EntryId, sourceUrl: route.canonicalUrl,
    destination: target.canonicalUrl, albumId: band?.albumId || String(albumId || "").trim(),
    sourceContent: band?.content || viewport, bandEnvironment: band?.viewport || null,
    sourceBounds: Object.freeze({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }),
    generation: shellPassageGeneration, createdAt: performance.now(),
  });
  shellDataConduitIntents.add(intent);
  return intent;
}

function consumeShellDataConduitIntent(intent, target, isBack) {
  if (!intent || !shellDataConduitIntents.delete(intent)) return null;
  const source = getRouteFromUrl();
  const band = source.name === "band-detail" && intent.bandEnvironment
    ? getBandCapturedSetConduitSource(intent.sourceElement, target, intent.albumId) : null;
  if (isBack || (!["music-shows", "show-detail"].includes(source.name) && !band) || target.name !== "set-detail" ||
      intent.sourceContext !== v3RouteContext || intent.sourceEntry !== history.state?.v3EntryId ||
      intent.sourceUrl !== source.canonicalUrl || intent.destination !== target.canonicalUrl ||
      intent.generation !== shellPassageGeneration || performance.now() - intent.createdAt > SHELL_DATA_CONDUIT_WINDOW_MS) return null;
  return intent;
}

function finishShellDataConduit(passage, status, reason, photoKey = "", albumId = "") {
  if (shellBackSweep !== passage || passage.kind !== "data-conduit") return;
  clearTimeout(passage.timer);
  clearTimeout(passage.commitTimer);
  cancelAnimationFrame(passage.frame);
  passage.controller.abort();
  passage.animations?.forEach(animation => animation.cancel());
  passage.element?.remove();
  passage.environment?.remove();
  shell?.removeAttribute("data-data-conduit");
  passage.result = { status, reason, photoKey, albumId, elapsedMs: performance.now() - passage.started };
  passage.phase = status === "cancelled" ? "cancelled" : "complete";
  shellBackSweep = null;
}

function isRepeatedShellDataConduitIntent(intent) {
  const passage = shellBackSweep;
  if (passage?.kind !== "data-conduit" || !shellDataConduitIntents.has(intent) ||
      intent.sourceContext !== passage.intent.sourceContext || intent.destination !== passage.intent.destination) return false;
  shellDataConduitIntents.delete(intent);
  return true;
}

function cancelShellDataConduit(reason = "navigation") {
  if (shellBackSweep?.kind === "data-conduit" && !shellBackSweep.committing) {
    const passage = shellBackSweep;
    // Geometry/motion interruptions still honor an accepted navigation; newer navigation owns its own commit.
    if (!passage.restored && ["resize", "scroll", "reduced-motion-change"].includes(reason)) passage.commit();
    finishShellDataConduit(passage, "cancelled", reason);
  }
}

// Only the existing Music hero commit and terminal gallery states report here.
function reportShellDataConduitReadiness(context, albumId, status, photoKey = "") {
  const veil = zhentoRhythmEntry;
  if (veil?.crossPillar && veil.routeName === "set-detail" && context === v3RouteContext
      && context !== veil.sourceContext && getRouteFromUrl().canonicalUrl === veil.url
      && ["ready", "empty", "error", "unavailable"].includes(status)
      && (status !== "ready" || (albumId && photoKey))) veil.contentReady = true;
  const passage = shellBackSweep;
  if (passage?.kind !== "data-conduit" || !passage.restored ||
      passage.generation !== shellPassageGeneration || context !== v3RouteContext ||
      context === passage.intent.sourceContext || context.url !== passage.intent.destination ||
      getRouteFromUrl().canonicalUrl !== passage.intent.destination || context.entry !== history.state?.v3EntryId ||
      (passage.context && passage.context !== context) || !["ready", "empty", "error", "unavailable"].includes(status)) return;
  passage.context = context;
  if (performance.now() >= passage.deadline) {
    finishShellDataConduit(passage, "fallback", "deadline"); return;
  }
  if (status === "ready" && (!albumId || !photoKey)) return;
  const mismatch = passage.intent.albumId && albumId && passage.intent.albumId !== albumId;
  if (passage.readiness) return;
  passage.readiness = { status: status === "ready" && !mismatch ? "ready" : "fallback",
    reason: mismatch ? "album-mismatch" : status, photoKey, albumId };
  if (passage.readiness.status === "ready") reconstructShellDataConduit(passage);
}

// A fixed twelve-fragment field; geometry is sampled only at extraction and destination mount.
function animateShellDataConduit(passage, element, frames, start, duration, easing = "linear") {
  const animation = element.animate(frames, { duration, easing, fill: "forwards" });
  animation.startTime = passage.timeline + start;
  passage.animations.push(animation);
  return animation;
}

// DATA-03.3: bounded, inert paint copies of on-screen information, never the Nexus artwork.
// All geometry/style reads precede writes. No source DOM, image cache or restoration state is changed.
function captureShellDataConduitContent(passage) {
  const viewport = passage.intent.sourceContent || passage.intent.sourceElement.closest("[data-synchronicity-viewport]");
  const bounds = viewport.getBoundingClientRect();
  const clip = { left: Math.max(0, bounds.left), right: Math.min(innerWidth, bounds.right),
    top: Math.max(passage.top, bounds.top), bottom: Math.min(passage.bottom, bounds.bottom) };
  const paints = [], roots = [], properties = ["background", "border", "borderRadius", "padding",
    "color", "font", "letterSpacing", "textAlign", "textTransform", "textShadow", "whiteSpace",
    "overflowWrap", "wordBreak", "objectFit", "objectPosition", "clipPath"];
  let visited = 0;
  const intersect = (a, b) => ({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right),
    top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) });
  const visit = (element, clipping, opacity) => {
    if (++visited > 192) throw new Error("Conduit visible-content budget");
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility !== "visible" || Number(style.opacity) === 0) return;
    const rect = element.getBoundingClientRect(), visible = intersect(rect, clipping);
    if (visible.right <= visible.left || visible.bottom <= visible.top) return;
    opacity *= Number(style.opacity);
    const text = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join("");
    const image = element instanceof HTMLImageElement && element.complete && element.naturalWidth ? element.currentSrc : "";
    if (text.trim() || image || style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
        [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].some(width => parseFloat(width) > 0)) {
      const paint = { rect, visible, text, image, opacity, style: {} };
      properties.forEach(property => { paint.style[property] = style[property]; });
      paints.push(paint);
    }
    const childClip = { ...clipping };
    if (style.overflowX !== "visible") { childClip.left = visible.left; childClip.right = visible.right; }
    if (style.overflowY !== "visible") { childClip.top = visible.top; childClip.bottom = visible.bottom; }
    for (const child of element.children) visit(child, childClip, opacity);
  };
  for (const root of viewport.children) { visit(root, clip, 1); roots.push(root); }
  if (!paints.length) return;
  const area = { left: Math.min(...paints.map(p => p.visible.left)), right: Math.max(...paints.map(p => p.visible.right)),
    top: Math.min(...paints.map(p => p.visible.top)), bottom: Math.max(...paints.map(p => p.visible.bottom)) };
  const width = (area.right - area.left) / 4, height = (area.bottom - area.top) / 3;
  const holder = document.createElement("div");
  holder.className = "shell-data-conduit__content";
  holder.inert = true;
  passage.element.prepend(holder);
  passage.fragments.forEach((fragment, i) => {
    const x = area.left + i % 4 * width, y = area.top + Math.floor(i / 4) * height;
    const cell = { left: x, right: x + width, top: y, bottom: y + height };
    const tile = document.createElement("div");
    tile.className = "shell-data-conduit__slice";
    Object.assign(tile.style, { left: x + "px", top: y - passage.top + "px", width: width + "px", height: height + "px" });
    for (const paint of paints) {
      const visible = intersect(cell, paint.visible);
      if (visible.right <= visible.left || visible.bottom <= visible.top) continue;
      const copy = document.createElement(paint.image ? "img" : "div"), rect = paint.rect;
      if (paint.image) { copy.src = paint.image; copy.alt = ""; copy.draggable = false; }
      else copy.textContent = paint.text;
      Object.assign(copy.style, paint.style, { position: "absolute", boxSizing: "border-box", margin: "0",
        left: rect.left - x + "px", top: rect.top - y + "px", width: rect.width + "px", height: rect.height + "px",
        opacity: paint.opacity, pointerEvents: "none", overflow: "hidden" });
      // Preserve clipping by carousel/viewport ancestors without copying off-screen siblings.
      copy.style.clip = "rect(" + (paint.visible.top - rect.top) + "px," + (paint.visible.right - rect.left) +
        "px," + (paint.visible.bottom - rect.top) + "px," + (paint.visible.left - rect.left) + "px)";
      tile.append(copy);
    }
    holder.append(tile);
    const source = passage.intent.sourceBounds;
    const selected = cell.bottom > source.y && cell.top < source.y + source.height;
    const delay = selected ? 0 : 12 + (i % 3) * 4;
    const dx = fragment.originX + 9.5 - x - width / 2, dy = fragment.originY + 5 - y - height / 2;
    const end = "translate3d(" + dx + "px," + dy + "px,0) scale(" + 19 / width + "," + 10 / height + ")";
    const full = "polygon(0 0,100% 0,100% 22%,100% 22%,100% 38%,100% 38%,100% 58%,100% 58%,100% 76%,100% 76%,100% 100%,0 100%,0 76%,0 76%,0 58%,0 58%,0 38%,0 38%,0 22%,0 22%)";
    const broken = "polygon(8% 0,92% 0,92% 22%,70% 22%,70% 38%,100% 38%,100% 58%,76% 58%,76% 76%,88% 76%,88% 100%,12% 100%,12% 76%,30% 76%,30% 58%,0 58%,0 38%,24% 38%,24% 22%,8% 22%)";
    animateShellDataConduit(passage, tile, [
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1, clipPath: full },
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1, clipPath: full, offset: delay * 2 / SHELL_DATA_CONDUIT_TIMING.extraction },
      { transform: "translate3d(" + dx * .12 + "px," + Math.max(4, dy * .12) + "px,0) scale(.86,.82)", opacity: 1, clipPath: broken, offset: .42 },
      { transform: end, opacity: .85, clipPath: broken, offset: .86 },
      { transform: end, opacity: 0, clipPath: broken },
    ], 0, SHELL_DATA_CONDUIT_TIMING.extraction, "cubic-bezier(.35,0,.65,1)");
  });
  // Copies replace their originals in the same paint; cancelling restores the untouched source.
  roots.forEach(root => animateShellDataConduit(passage, root, [{ opacity: 0 }, { opacity: 0 }], 0, SHELL_DATA_CONDUIT_TIMING.duration));
}

function extractShellDataConduit(passage) {
  const viewport = window.visualViewport, top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || innerHeight), engine = portfolioEngine?.getBoundingClientRect();
  passage.top = top;
  passage.bottom = engine?.height && engine.top > top ? Math.min(bottom, engine.top) : bottom;
  const layer = document.createElement("div");
  layer.className = "shell-data-conduit";
  layer.setAttribute("aria-hidden", "true");
  layer.style.top = top + "px";
  layer.style.height = passage.bottom - top + "px";
  passage.element = layer;
  passage.fragments = [];
  const bounds = passage.intent.sourceBounds;
  for (let i = 0; i < 12; i++) {
    const fragment = document.createElement("span");
    fragment.className = "shell-data-conduit__fragment";
    fragment.textContent = ["01", "◇", "10", ":"][i % 4];
    const x = bounds.x + bounds.width * (.14 + (i % 4) * .24);
    const y = Math.max(top + 8, Math.min(passage.bottom - 14, bounds.y + bounds.height * (.2 + Math.floor(i / 4) * .3)));
    const from = "translate3d(" + x + "px," + (y - top) + "px,0)";
    // Hold the exact 19x10 slice endpoint until its collapse hands over to this streak.
    const lifted = from;
    layer.append(fragment);
    const mx = x * .65 + innerWidth / 2 * .35;
    const my = y * .65 + (top + (passage.bottom - top) * .37) * .35;
    const angle = Math.atan2(my - y, mx - x) * 180 / Math.PI;
    const middle = "translate3d(" + mx + "px," + (my - top) + "px,0) rotate(" + angle + "deg) scale(4.2,1.65)";
    passage.fragments.push({ element: fragment, x: mx, y: my, middle, originX: x, originY: y });
    animateShellDataConduit(passage, fragment, [
      { transform: from + " scale(.3)", opacity: 0 },
      { transform: from + " scale(.75)", opacity: .45, offset: .16 },
      { transform: lifted + " scale(1)", opacity: .85, offset: (SHELL_DATA_CONDUIT_TIMING.transmissionLift - SHELL_DATA_CONDUIT_TIMING.transmissionStart) / (SHELL_DATA_CONDUIT_TIMING.transmissionTurn - SHELL_DATA_CONDUIT_TIMING.transmissionStart), easing: "cubic-bezier(.2,.6,.4,.7)" },
      { transform: middle, opacity: .94 },
    ], SHELL_DATA_CONDUIT_TIMING.transmissionStart, SHELL_DATA_CONDUIT_TIMING.transmissionTurn - SHELL_DATA_CONDUIT_TIMING.transmissionStart);
  }
  shell.append(layer);
  shell.setAttribute("data-data-conduit", "");
  captureShellDataConduitContent(passage);
}

function clipShellDataConduit(passage) {
  const engine = portfolioEngine?.getBoundingClientRect();
  if (engine?.height && engine.top > passage.top) passage.bottom = Math.min(passage.bottom, engine.top);
  const readout = document.querySelector(".set-archive-readout:not([hidden])")?.getBoundingClientRect();
  if (readout?.height && readout.top > passage.top) {
    passage.bottom = Math.min(passage.bottom, readout.top);
  }
  passage.element.style.height = passage.bottom - passage.top + "px";
}

function transmitShellDataConduit(passage) {
  const hero = document.querySelector("[data-set-featured-open]"), bounds = hero?.getBoundingClientRect();
  const x = bounds?.width ? bounds.x + bounds.width / 2 : innerWidth / 2;
  const y = bounds?.height ? bounds.y + bounds.height / 2 : (passage.top + passage.bottom) / 2;
  passage.arrival = { x, y };
  passage.fragments.forEach((fragment, i) => {
    // Transforms position the top-left; center the existing 19x10 element on the mask seed.
    const tx = x - 9.5, ty = y - 5;
    const angle = Math.atan2(y - fragment.y - 5, x - fragment.x - 9.5) * 180 / Math.PI;
    // Ordered approach lanes open a small gap, then meet the unchanged Hero seed.
    const dx = tx - fragment.x, dy = ty - fragment.y;
    const distance = Math.hypot(dx, dy) || 1;
    const lane = ((i % 4) - 1.5) * Math.min(8, (bounds?.width || 240) * .018);
    const progress = .62 - (Math.floor(i / 4) - 1) * .065;
    const ax = fragment.x + dx * progress - dy / distance * lane;
    const ay = fragment.y + dy * progress + dx / distance * lane;
    const approach = "translate3d(" + ax + "px," + (ay - passage.top) + "px,0) rotate(" + angle + "deg) scale(2.6,1.35)";
    const end = "translate3d(" + tx + "px," + (ty - passage.top) + "px,0)";
    const duration = SHELL_DATA_CONDUIT_TIMING.transmissionEnd - SHELL_DATA_CONDUIT_TIMING.transmissionTurn + i * 3;
    const arrival = (SHELL_DATA_CONDUIT_TIMING.reconstructionStart - SHELL_DATA_CONDUIT_TIMING.transmissionTurn) / duration;
    animateShellDataConduit(passage, fragment.element, [
      { transform: fragment.middle, opacity: .94, easing: "cubic-bezier(.3,.1,.7,.7)" },
      { transform: approach, opacity: .94, offset: arrival * .65, easing: "cubic-bezier(.3,.3,.7,1)" },
      { transform: end + " rotate(" + angle + "deg) scale(.9,.9)", opacity: .94, offset: arrival, easing: "ease-out" },
      { transform: end + " rotate(" + angle + "deg) scale(.15)", opacity: 0 },
    ], SHELL_DATA_CONDUIT_TIMING.transmissionTurn, duration);
  });
}

function reconstructShellDataConduit(passage) {
  const image = document.querySelector("[data-set-featured-open] .set-featured-photo-image");
  if (!passage.element || !image || !image.complete || !image.naturalWidth || passage.reconstruction) return;
  const start = Math.max(SHELL_DATA_CONDUIT_TIMING.reconstructionStart, performance.now() - passage.started);
  // After data arrival, late photography uses normal rendering, never a compressed last-frame reveal.
  if (start > SHELL_DATA_CONDUIT_TIMING.transmissionEnd) return;
  passage.reconstruction = true;
  const bounds = image.getBoundingClientRect();
  // The existing streaks' measured landing point seeds one mask on the real photograph.
  const cx = Math.max(0, Math.min(100, ((passage.arrival?.x ?? bounds.x + bounds.width / 2) - bounds.x) / bounds.width * 100));
  const cy = Math.max(0, Math.min(100, ((passage.arrival?.y ?? bounds.y + bounds.height / 2) - bounds.y) / bounds.height * 100));
  const edge = (rx, ry) => {
    const left = [], right = [];
    for (let i = 0; i <= 24; i++) {
      const y = Math.max(0, Math.min(100, Math.max(cy - ry, Math.min(cy + ry, i * 100 / 24))));
      // One slanted scan front grows from the seed; alternating fine edges resolve continuously.
      const axis = cx + (cy - y) * .55 * Math.max(0, 1 - rx / 110);
      const step = Math.min(2, rx * .08);
      const leftReach = rx - step * (i % 4) / 3;
      const rightReach = rx - step * ((i + 2) % 4) / 3;
      left.push(Math.max(0, axis - leftReach) + "% " + y + "%");
      right.push(Math.min(100, axis + rightReach) + "% " + y + "%");
    }
    return "polygon(" + left.concat(right.reverse()).join(",") + ")";
  };
  animateShellDataConduit(passage, image, [
    { opacity: 0, clipPath: edge(2, 3) },
    { opacity: .88, clipPath: edge(13, 70), offset: .30 },
    { opacity: 1, clipPath: edge(60, 120), offset: .70 },
    { opacity: 1, clipPath: edge(160, 160), offset: .96 },
    { opacity: 1, clipPath: edge(160, 160) },
  ], start, SHELL_DATA_CONDUIT_TIMING.reconstructionEnd - SHELL_DATA_CONDUIT_TIMING.reconstructionStart);
}

// Visibility only: preserve layout, disabled opacity, bindings and the Readout's local animation.
function prepareShellDataConduitControls(passage) {
  const controls = setDossierViewport.querySelectorAll(
    ".set-gallery-highlights > :not(.set-featured-photo), .set-featured-photo > :not([data-set-featured-open]), .set-gallery-screen > :not(.set-gallery-highlights), .set-archive-readout");
  for (const control of controls) {
    animateShellDataConduit(passage, control, [
      { opacity: 0, visibility: "visible" },
      { opacity: getComputedStyle(control).opacity, visibility: "visible" },
    ], SHELL_DATA_CONDUIT_TIMING.controlsStart, SHELL_DATA_CONDUIT_TIMING.duration - SHELL_DATA_CONDUIT_TIMING.controlsStart, "ease-out");
  }
}

// DATA-03.4: retain the actual Shell source surface behind the real destination content.
// Full Shell dimensions preserve its cover crop; only the content area above Engine is painted.
function captureBandDataConduitEnvironment(viewport) {
  if (!viewport) return null;
  const bounds = viewport.getBoundingClientRect(), background = getComputedStyle(viewport).background;
  const atmosphere = viewport.querySelector("[data-band-detail-atmosphere]");
  let painted = null;
  if (atmosphere) {
    const style = getComputedStyle(atmosphere);
    if (style.display !== "none" && style.visibility === "visible" && Number(style.opacity) > 0) {
      painted = atmosphere.cloneNode(false); painted.removeAttribute("id");
      Object.assign(painted.style, { opacity: style.opacity, transition: "none", pointerEvents: "none" });
      for (const image of atmosphere.querySelectorAll("img")) {
        const imageStyle = getComputedStyle(image);
        if (!image.complete || !image.naturalWidth || imageStyle.display === "none" || imageStyle.visibility !== "visible" || Number(imageStyle.opacity) <= 0) continue;
        const copy = image.cloneNode(false); copy.removeAttribute("id");
        for (const property of ["position","inset","width","height","maxWidth","objectFit","objectPosition","filter","opacity"]) copy.style[property] = imageStyle[property];
        copy.style.transition = "none"; painted.append(copy);
      }
    }
  }
  return { bounds, background, atmosphere: painted };
}

function bridgeShellDataConduitEnvironment(passage) {
  const bandPaint = captureBandDataConduitEnvironment(passage.intent.bandEnvironment);
  const bounds = shell.getBoundingClientRect();
  const background = getComputedStyle(shell, "::before").background;
  const environment = document.createElement("div");
  environment.className = "shell-data-conduit__environment";
  environment.setAttribute("aria-hidden", "true");
  environment.inert = true;
  Object.assign(environment.style, { left: bounds.left + "px", top: bounds.top + "px",
    width: bounds.width + "px", height: bounds.height + "px",
    clipPath: "inset(" + Math.max(0, passage.top - bounds.top) + "px 0 " + Math.max(0, bounds.bottom - passage.bottom) + "px 0)" });
  const source = document.createElement("div"), violet = document.createElement("div");
  source.className = "shell-data-conduit__atmosphere";
  source.style.background = background;
  if (bandPaint) {
    const bounds = bandPaint.bounds;
    Object.assign(environment.style, { left: bounds.left + "px", top: bounds.top + "px", width: bounds.width + "px", height: bounds.height + "px",
      clipPath: "inset(" + Math.max(0, passage.top - bounds.top) + "px 0 " + Math.max(0, bounds.bottom - passage.bottom) + "px 0)" });
    source.style.background = bandPaint.background;
    if (bandPaint.atmosphere) source.append(bandPaint.atmosphere);
  }
  violet.className = "shell-data-conduit__violet";
  environment.append(source, violet);
  passage.environment = environment;
  // This owner is hidden until normal route mounting. Its own blue background is never replaced.
  setDossierViewport.prepend(environment);
  animateShellDataConduit(passage, source, [
    { opacity: 1 }, { opacity: 1, offset: SHELL_DATA_CONDUIT_TIMING.environmentStart / SHELL_DATA_CONDUIT_TIMING.environmentEnd, easing: "cubic-bezier(.4,0,.2,1)" }, { opacity: 0 },
  ], 0, SHELL_DATA_CONDUIT_TIMING.environmentEnd);
  animateShellDataConduit(passage, violet, [
    { opacity: 0 }, { opacity: 0, offset: SHELL_DATA_CONDUIT_TIMING.environmentStart / SHELL_DATA_CONDUIT_TIMING.environmentEnd },
    { opacity: 1, offset: SHELL_DATA_CONDUIT_TIMING.environmentPeak / SHELL_DATA_CONDUIT_TIMING.environmentEnd }, { opacity: 0 },
  ], 0, SHELL_DATA_CONDUIT_TIMING.environmentEnd, "ease-in-out");
}

function commitShellDataConduit(intent, restore, generation) {
  const started = performance.now();
  const passage = { kind: "data-conduit", intent, generation, started,
    deadline: started + SHELL_DATA_CONDUIT_TIMING.duration, phase: "extraction", context: null,
    restored: false, committing: false, timer: 0, commitTimer: 0, frame: 0,
    animations: [], controller: new AbortController(), timeline: started };
  shellBackSweep = passage;
  passage.commit = () => {
    if (shellBackSweep !== passage || passage.restored) return;
    passage.committing = true;
    passage.restored = true;
    try {
      restore(); // The ordinary router commit, once, at the transmission boundary.
      passage.context = v3RouteContext;
      if (passage.element) {
        clipShellDataConduit(passage);
        prepareShellDataConduitControls(passage);
      }
      passage.phase = "transmission";
      passage.frame = requestAnimationFrame(() => {
        if (shellBackSweep === passage && passage.element) transmitShellDataConduit(passage);
      });
    } catch (error) {
      finishShellDataConduit(passage, "cancelled", "route-error");
      throw error;
    } finally { passage.committing = false; }
  };
  const signal = passage.controller.signal;
  const cancel = event => cancelShellDataConduit(event.type);
  window.addEventListener("resize", cancel, { signal });
  window.visualViewport?.addEventListener("resize", cancel, { signal });
  window.visualViewport?.addEventListener("scroll", cancel, { signal });
  window.addEventListener("pagehide", cancel, { signal });
  const interact = event => {
    if (passage.restored && event.target.closest?.("[data-set-gallery]")) cancelShellDataConduit("interaction");
  };
  shell?.addEventListener("pointerdown", interact, { capture: true, signal });
  shell?.addEventListener("keydown", interact, { capture: true, signal });
  passage.timer = setTimeout(() => {
    passage.commit();
    const result = passage.readiness || { status: "fallback", reason: "deadline" };
    finishShellDataConduit(passage, result.status, result.reason, result.photoKey, result.albumId);
  }, SHELL_DATA_CONDUIT_TIMING.duration);
  if (reducedMotion.matches || !shell || typeof Element.prototype.animate !== "function") {
    passage.commit();
    finishShellDataConduit(passage, "fallback", "reduced-motion");
    return;
  }
  try {
    extractShellDataConduit(passage);
    bridgeShellDataConduitEnvironment(passage);
    passage.commitTimer = setTimeout(passage.commit, SHELL_DATA_CONDUIT_TIMING.commit);
  } catch {
    passage.commit();
    finishShellDataConduit(passage, "fallback", "visual-unavailable");
  }
}

function cancelShellBackSweep(restorePending = false) {
  const sweep = shellBackSweep;
  if (!sweep || sweep.committing) return;
  if (sweep.kind === "data-conduit") { finishShellDataConduit(sweep, "cancelled", "navigation"); return; }
  shellBackSweep = null;
  sweep.animation?.cancel();
  sweep.element.remove();
  if (restorePending && !sweep.restored) sweep.restore();
}

function runShellBackSweep(targetRoute, restore, isBack, conduitIntent = null) {
  const intent = consumeShellDataConduitIntent(conduitIntent, targetRoute, isBack);
  cancelShellBackSweep();
  const generation = ++shellPassageGeneration;
  if (intent) { commitShellDataConduit(intent, restore, generation); return; }
  const sourceRoute = shellRenderedRoute;
  const host = shell;
  if (sourceRoute?.name === "admin" && targetRoute?.name === "admin") { restore(); return; }
  if (!isBack || !sourceRoute || sourceRoute.name === "home" || targetRoute.name === "home" ||
      reducedMotion.matches || !host || typeof Element === "undefined" || typeof Element.prototype.animate !== "function") {
    restore();
    return;
  }
  const element = document.createElement("div");
  element.className = "shell-back-sweep";
  element.setAttribute("aria-hidden", "true");
  element.dataset.world = sourceRoute.name.startsWith("wrestling") ? "wrestling" : "archive";
  const veil = document.createElement("div");
  veil.className = "shell-back-sweep__veil";
  element.append(veil);
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const engineBounds = portfolioEngine?.getBoundingClientRect();
  const engineTop = engineBounds && engineBounds.height > 0 && engineBounds.top > top ? engineBounds.top : bottom;
  const height = Math.max(0, Math.min(bottom, engineTop) - top);
  const overscan = Math.ceil(height * Math.tan(1.25 * Math.PI / 180) / 2) + 2;
  element.style.top = `${top}px`;
  element.style.height = `${height}px`;
  element.style.setProperty("--shell-back-sweep-overscan", `${overscan}px`);
  host.append(element);
  const sweep = { element, restore, animation: null, restored: false, committing: false };
  shellBackSweep = sweep;
  const coveredTransform = "translate3d(0, 0, 0) skewX(-1.25deg)";
  const play = async () => {
    const entry = veil.animate([
      { transform: "translate3d(-100%, 0, 0) skewX(-1.25deg)" },
      { transform: coveredTransform },
    ], { duration: 300, easing: "cubic-bezier(.42, 0, .75, .5)", fill: "forwards" });
    sweep.animation = entry;
    await entry.finished;
    if (shellBackSweep !== sweep) return;
    sweep.restored = true;
    sweep.committing = true;
    try {
      restore();
    } finally {
      sweep.committing = false;
    }
    if (shellBackSweep !== sweep) return;
    // No timer or hold: the exit starts at the entry's exact covered transform.
    const exit = veil.animate([
      { transform: coveredTransform },
      { transform: "translate3d(100%, 0, 0) skewX(-1.25deg)" },
    ], { duration: 300, easing: "cubic-bezier(.25, .5, .58, 1)", fill: "forwards" });
    sweep.animation = exit;
    // Join the same document timeline instead of waiting for a new start frame.
    if (Number.isFinite(entry.startTime)) exit.startTime = entry.startTime + 300;
    entry.cancel();
    await exit.finished;
    if (shellBackSweep === sweep) cancelShellBackSweep();
  };
  play().catch((error) => {
    // Cancellation belongs to the newer navigation; never revive its old callback.
    if (shellBackSweep !== sweep) return;
    cancelShellBackSweep(true);
    if (sweep.restored) console.error("Shell Back sweep could not finish:", error);
  });
}

function syncShellBackSweepMotion() {
  cancelShellDataConduit("reduced-motion-change");
  if (reducedMotion.matches) cancelShellBackSweep(true);
}

let shellBackPendingEntry = null;
function performShellBack() {
  if (incidentSession) { closeIncidentOverlay(); return; }
  if (contactSession) { closeContactOverlay(); return; }
  if (shellMenuOpen) { dismissShellMenu(); return; }
  cancelShellDataConduit("engine-back");
  const route = getRouteFromUrl();
  if (bandRecordOpening || route.name === "home") return;
  // S13F remains the first and unchanged local Back owner.
  if (route.name === "set-detail" && backSetDossierMode()) return;
  if (backShellLocalDrilldown()) return;
  if (harmonyVenueReturn) return;
  const entry = window.history.state?.v3EntryId;
  if (entry && shellBackPendingEntry === entry) return;
  if (shouldShellBackUseHistory(route)) {
    shellBackPendingEntry = entry;
    window.history.back();
    return;
  }
  const targetUrl = isPrototypeEngineReturnRoute(route) ? getPrototypeEngineReturnRoute(route) : getShellBackTarget(route);
  if (targetUrl) {
    navigateToRoute(targetUrl, { replaceHistory: true, shouldFocusBandsView: route.name === "band-detail", navigationDirection: "back",
      navigationCause: route.name === "music-venue-events" ? "back-forward" : undefined });
  }
}

function getShellRouteMeta(routeId) {
  return shellRouteRegistryById.get(routeId) || null;
}

function createGlobalMenuButton(routeMeta) {
  const button = document.createElement("button");
  const buttonClasses = ["v3-card", "v3-card--mini", "global-menu-button"];

  if (!routeMeta.futurePlaceholder && routeMeta.route) {
    buttonClasses.push("v3-card--interactive");
  }
  if (routeMeta.drawerVariant) {
    buttonClasses.push(`global-menu-button--${routeMeta.drawerVariant}`);
  }

  button.className = buttonClasses.join(" ");
  button.type = "button";
  button.dataset.globalNavTarget = routeMeta.id;
  button.dataset.globalNavModuleType = routeMeta.moduleType;
  button.dataset.globalNavParent = routeMeta.parentSection;
  button.dataset.globalNavBreadcrumb = routeMeta.breadcrumbLabel;
  button.dataset.globalNavBottomRail = String(Boolean(routeMeta.bottomRailEligible));
  if (routeMeta.route) {
    button.dataset.globalNavRoute = routeMeta.route;
  }
  if (routeMeta.futurePlaceholder || !routeMeta.route) {
    button.setAttribute("aria-disabled", "true");
  }
  button.textContent = routeMeta.label;

  return button;
}

function renderGlobalMenu() {
  if (!globalMenuActions) {
    return;
  }

  globalMenuActions.replaceChildren();
  const visibleRoutes = globalDrawerRouteIds
    .map((routeId) => getShellRouteMeta(routeId))
    .filter(Boolean);

  const list = document.createElement("div");
  list.className = "global-menu-list";
  visibleRoutes.forEach((routeMeta) => {
    list.append(createGlobalMenuButton(routeMeta));
  });

  globalMenuActions.append(list);
  globalNavButtons = document.querySelectorAll("[data-global-nav-target]");
}

function setShellLogoFallback(isFallback) {
  if (bottomRail) {
    bottomRail.classList.toggle("is-logo-fallback", isFallback);
  }
}

function initShellRailLogo() {
  const logoVideo = queryRetainedMusicElement("[data-shell-logo-video]");
  const logoFallback = queryRetainedMusicElement("[data-shell-logo-fallback]");
  if (!logoVideo || !logoFallback) {
    return;
  }

  const updateLogoMode = () => {
    const shouldUseFallback = reducedMotion.matches || logoVideo.error;
    setShellLogoFallback(Boolean(shouldUseFallback));
    if (shouldUseFallback) {
      logoVideo.pause();
      return;
    }

    const playResult = logoVideo.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch(() => setShellLogoFallback(true));
    }
  };

  logoVideo.addEventListener("error", () => setShellLogoFallback(true));
  logoVideo.addEventListener("canplay", updateLogoMode, { once: true });
  if (typeof reducedMotion.addEventListener === "function") {
    reducedMotion.addEventListener("change", updateLogoMode);
  }
  updateLogoMode();
}

function setActiveGlobalNav(targetName, options = {}) {
  if (!options.preservePresentation) updateShellRouteContext(getRouteFromUrl(), targetName);
  globalNavButtons.forEach((button) => {
    const isCurrent = button.dataset.globalNavTarget === targetName;
    if (isCurrent) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

let daiionAccessibleHeading = null;
function setActiveGlobalNavForRoute(routeName, options = {}) {
  const heading = document.getElementById("portfolio-title");
  if (routeName === "wrestling" && heading) {
    // The stable heading also labels the shared region; animated lettering stays decorative.
    if (!daiionAccessibleHeading) {
      const replacement = document.createElement("h1");
      replacement.id = heading.id;
      replacement.className = heading.className;
      replacement.textContent = "Planet Daïion — The Wrestling Archive";
      heading.replaceWith(replacement);
      daiionAccessibleHeading = { original: heading, replacement };
    }
  } else if (daiionAccessibleHeading) {
    daiionAccessibleHeading.replacement.replaceWith(daiionAccessibleHeading.original);
    daiionAccessibleHeading = null;
  }
  setActiveGlobalNav(routeNameToGlobalNavTarget[routeName] || "home", options);
}

function setSpotlight(moduleName) {
  if (!spotlightCopy || !spotlightTags) {
    return;
  }

  const content = spotlightContent[moduleName] || spotlightContent.future;
  spotlightCopy.textContent = content.copy;
  spotlightTags.replaceChildren();
  content.tags.forEach((tagText) => {
    const tag = document.createElement("span");
    tag.className = "v3-card v3-card--state spotlight-tag";
    tag.textContent = tagText;
    spotlightTags.append(tag);
  });
}

function centerCardInScroller(card, scroller) {
  if (!card || !scroller) {
    return;
  }

  const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  const targetLeft = card.offsetLeft - (scroller.clientWidth - card.offsetWidth) / 2;
  scroller.scrollTo({
    left: Math.max(0, Math.min(targetLeft, maxLeft)),
    behavior: reducedMotion.matches ? "auto" : "smooth",
  });
}

function getCenteredHubCard() {
  if (!hubCarousel) {
    return null;
  }

  const cards = Array.from(hubCarousel.querySelectorAll("[data-module-card]")).filter((card) => (
    !card.closest("[inert]") && card.getClientRects().length > 0
  ));
  if (cards.length === 0) {
    return null;
  }

  const carouselRect = hubCarousel.getBoundingClientRect();
  const carouselCenter = carouselRect.left + carouselRect.width / 2;
  let nearestCard = cards[0];
  let nearestDistance = Number.POSITIVE_INFINITY;

  cards.forEach((card) => {
    const cardRect = card.getBoundingClientRect();
    const cardCenter = cardRect.left + cardRect.width / 2;
    const distance = Math.abs(carouselCenter - cardCenter);
    if (distance < nearestDistance) {
      nearestCard = card;
      nearestDistance = distance;
    }
  });

  return nearestCard;
}

function syncSpotlightFromCarousel() {
  const nearestCard = getCenteredHubCard();
  if (!nearestCard) {
    return;
  }

  setSpotlight(nearestCard.dataset.moduleState === "active" ? nearestCard.dataset.moduleCard : "future");
}

function scheduleSpotlightSync() {
  if (spotlightFrame) {
    return;
  }

  spotlightFrame = window.requestAnimationFrame(() => {
    spotlightFrame = 0;
    syncSpotlightFromCarousel();
  });
}

function syncAmbientMotion() {
  if (!fireVideo) {
    return;
  }

  const concealedByDaiion = shell?.dataset.portfolioGatewayWorld === "battleground"
    && shell.classList.contains("is-portfolio-world-arrived") && !shell.hasAttribute("data-daiion-world-exchange");
  if (reducedMotion.matches || concealedByDaiion) {
    fireVideo.pause();
    return;
  }

  const playback = fireVideo.play();
  if (playback && typeof playback.catch === "function") {
    playback.catch(() => {});
  }
}

function setHubChromeHidden(isHidden) {
  [hubCarousel, hubContext].forEach((element) => {
    if (!element) {
      return;
    }

    element.setAttribute("aria-hidden", String(isHidden));
    if (isHidden) {
      element.setAttribute("inert", "");
    } else {
      element.removeAttribute("inert");
    }
  });
}

function setWrestlingShowsHidden(isHidden) {
  if (!wrestlingShowsShell) {
    return;
  }

  wrestlingShowsShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingShowsShell.setAttribute("inert", "");
    wrestlingShowsShell.removeAttribute("data-wrestling-shows-variant");
  } else {
    wrestlingShowsShell.removeAttribute("inert");
  }
}

function setWrestlingPeopleHidden(isHidden) {
  if (!wrestlingPeopleShell) {
    return;
  }

  wrestlingPeopleShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingPeopleShell.setAttribute("inert", "");
  } else {
    wrestlingPeopleShell.removeAttribute("inert");
  }
}

function setWrestlingPersonDetailHidden(isHidden) {
  if (!wrestlingPersonDetailShell) {
    return;
  }

  wrestlingPersonDetailShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingPersonDetailShell.setAttribute("inert", "");
  } else {
    wrestlingPersonDetailShell.removeAttribute("inert");
  }
}

function setWrestlingVenuesHidden(isHidden) {
  if (!wrestlingVenuesShell) {
    return;
  }

  if (shell && isHidden) {
    shell.classList.remove("is-wrestling-venues-view");
  }
  setWrestlingVenueDetailHidden(true);
  wrestlingVenuesShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingVenuesShell.setAttribute("inert", "");
  } else {
    wrestlingVenuesShell.removeAttribute("inert");
  }
}

function setWrestlingVenueDetailHidden(isHidden) {
  if (!wrestlingVenueDetailShell) {
    return;
  }

  if (shell && isHidden) {
    shell.classList.remove("is-wrestling-venue-detail-view");
  } else if (shell) {
    shell.classList.add("is-wrestling-venue-detail-view");
  }
  wrestlingVenueDetailShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingVenueDetailShell.setAttribute("inert", "");
  } else {
    wrestlingVenueDetailShell.removeAttribute("inert");
  }
}

function setWrestlingShowDetailHidden(isHidden) {
  if (!wrestlingShowDetailShell) {
    return;
  }

  wrestlingShowDetailShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingShowDetailShell.setAttribute("inert", "");
  } else {
    wrestlingShowDetailShell.removeAttribute("inert");
  }
}

function setWrestlingMatchGalleryHidden(isHidden) {
  if (!wrestlingMatchGalleryShell) {
    return;
  }

  wrestlingMatchGalleryShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingMatchGalleryShell.setAttribute("inert", "");
  } else {
    wrestlingMatchGalleryShell.removeAttribute("inert");
  }
}

function setWrestlingLightboxHidden(isHidden) {
  if (!wrestlingLightboxShell) {
    return;
  }

  wrestlingLightboxShell.setAttribute("aria-hidden", String(isHidden));
  if (isHidden) {
    wrestlingLightboxShell.setAttribute("inert", "");
  } else {
    wrestlingLightboxShell.removeAttribute("inert");
  }
}

function showPortfolioHubView() {
  if (!shell) {
    return;
  }

  clearPortfolioGatewayState();
  shell.classList.remove("is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(false);
  setCurrentView(ROUTE_TITLE_LABELS.portfolio);
  setDocumentTitle(ROUTE_TITLE_LABELS.portfolio);
  setPortfolioActiveWorld("portfolio");
  setActiveGlobalNav("portfolio");
}

const ZHENTO_PILLAR_DESCRIPTIONS = {
  bands: "Where the Pulse begins. The bands whose sound, energy, and identity shaped Zhento are preserved within the Pillar of Rhythm.",
  people: "The voices within the Pulse. The Chorus preserves the people who shaped the scene, carried its stories, and gave its music a human presence.",
  venues: "The places where the Pulse found form. These spaces brought artists, audiences, and sound together, becoming the architecture of Zhento’s musical history.",
  shows: "Where everything converges. Shows preserve the moments when bands, people, places, and the Pulse aligned in a single shared experience.",
};

const ZHENTO_PILLAR_STAT_LABELS = {
  bands: "Sources of the Pulse",
  people: "Voices in the Chorus",
  venues: "Places of Resonance",
  shows: "Recorded Convergences",
};

// One local identity cycle; the Individual Set Archive Readout remains independent.
const ZHENTO_PILLAR_IDENTITIES = {
  bands: ["The Bands Archive", "Pillar of Rhythm"],
  people: ["The People Archive", "Pillar of Melody"],
  venues: ["The Venues Archive", "Pillar of Harmony"],
  shows: ["The Shows Archive", "Pillar of Synchronicity"],
};
let zhentoPillarIdentity = null;

function settleZhentoPillarIdentity(session, commit = false) {
  const transition = session.transition;
  session.transition = null;
  clearTimeout(transition?.deadline);
  if (commit && transition) session.index = transition.nextIndex;
  transition?.animations.forEach(animation => animation.cancel());
  session.text.removeAttribute("data-pixel-transition");
  session.text.textContent = session.labels[session.index];
}

function cancelZhentoPillarIdentity() {
  const session = zhentoPillarIdentity;
  if (!session) return;
  zhentoPillarIdentity = null;
  clearTimeout(session.timer);
  settleZhentoPillarIdentity(session);
  session.events.abort();
}

async function advanceZhentoPillarIdentity(session) {
  if (!session.active()) return;
  const transition = { animations: [], deadline: 0, nextIndex: 1 - session.index };
  session.transition = transition;
  const finish = () => {
    if (session.transition !== transition) return;
    settleZhentoPillarIdentity(session, true);
    session.schedule();
  };
  if (!session.pixels[0]?.animate) { finish(); return; }
  transition.deadline = setTimeout(finish, 400);
  // The approved readout's 12x4 clipping cells, scoped to this title alone.
  const phase = async entering => {
    session.text.dataset.pixelTransition = entering ? "in" : "out";
    transition.animations = session.pixels.map((pixel, index) => pixel.animate([
      { transform: entering ? "scale(0)" : "scale(1)" },
      { transform: entering ? "scale(1)" : "scale(0)" }
    ], { duration: 70, delay: ((index * 17) % 6) * 5, easing: "steps(4, end)", fill: "both" }));
    await Promise.all(transition.animations.map(animation => animation.finished));
  };
  try {
    await phase(false);
    if (session.transition !== transition) return;
    const outgoing = transition.animations;
    session.index = transition.nextIndex;
    session.text.textContent = session.labels[session.index];
    const incoming = phase(true);
    outgoing.forEach(animation => animation.cancel());
    await incoming;
    finish();
  } catch {
    if (session.transition === transition) finish();
  }
}

function startZhentoPillarIdentity(landing, key) {
  cancelZhentoPillarIdentity();
  const labels = ZHENTO_PILLAR_IDENTITIES[key];
  if (!labels) return;
  const heading = landing.querySelector("#zhento-pillar-title");
  const text = heading.querySelector(".zhento-pillar-identity");
  const mask = landing.querySelector("#zhento-pillar-title-pixels");
  heading.setAttribute("aria-label", labels.join(" / "));
  text.textContent = labels[0];
  if (!mask.childElementCount) {
    for (let index = 0; index < 48; index += 1) {
      const pixel = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      pixel.setAttribute("x", String((index % 12) / 12));
      pixel.setAttribute("y", String(Math.floor(index / 12) / 4));
      pixel.setAttribute("width", String(1 / 12));
      pixel.setAttribute("height", String(1 / 4));
      mask.append(pixel);
    }
  }
  const session = { labels, text, index: 0, timer: 0, transition: null,
    pixels: [...mask.children], events: new AbortController() };
  zhentoPillarIdentity = session;
  session.active = () => zhentoPillarIdentity === session && getRouteFromUrl().name === "music"
    && zhentoInformationContext?.key === "pulse" && landing.dataset.selectedDestination === key
    && !document.hidden && !reducedMotion.matches && !isWorldLandingInteractionBlocked("zhento");
  session.schedule = () => {
    clearTimeout(session.timer); session.timer = 0;
    if (session.active()) session.timer = setTimeout(() => {
      session.timer = 0;
      void advanceZhentoPillarIdentity(session);
    }, 3000);
  };
  session.pause = () => {
    clearTimeout(session.timer); session.timer = 0;
    if (reducedMotion.matches) session.index = 0;
    settleZhentoPillarIdentity(session);
  };
  const sync = () => { session.pause(); session.schedule(); };
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal: session.events.signal });
  listen(document, "visibilitychange", sync);
  listen(reducedMotion, "change", sync);
  listen(window, "pagehide", session.pause);
  listen(window, "pageshow", sync);
  session.schedule();
}

function syncZhentoPillarStat() {
  const landing = document.querySelector("[data-zhento-landing]");
  const key = landing?.dataset.selectedDestination;
  const stat = landing?.querySelector(".zhento-detail__stat");
  if (!stat || !ZHENTO_PILLAR_STAT_LABELS[key]) return;
  const source = getMusicLandingStatValueElement(key);
  const value = ["live", "counting"].includes(source?.dataset.statSource) ? source.textContent : "—";
  const text = `${value} ${ZHENTO_PILLAR_STAT_LABELS[key]}`;
  if (stat.textContent !== text) stat.textContent = text;
}

// One Shell-owned Veil from Zhento; destination modules retain their arrival identity.
const ZHENTO_VEIL_TIMING = Object.freeze({
  recognition: 120, manifestation: 580, illumination: 1100, settlement: 200, dissipation: 1000,
  deadline: 8000, layoutDeadline: 1200,
});
const ZHENTO_VEIL_PROFILES = Object.freeze({
  bands: Object.freeze({ origin: "142 108 255", destination: "137 167 255",
    artwork: "/assets/media/background/zhento-rhythm.png", surface: "[data-rhythm-viewport]" }),
  people: Object.freeze({ origin: "142 108 255", destination: "216 109 202", arrival: "145 112 235",
    artwork: "/assets/media/background/zhento-melody.png", surface: "[data-music-people-index]" }),
  shows: Object.freeze({ origin: "142 108 255", destination: "241 184 100",
    artwork: "/assets/media/background/zhento-syncronity.png", surface: "[data-synchronicity-viewport]" }),
  venues: Object.freeze({ origin: "142 108 255", destination: "91 216 204",
    artwork: "/assets/media/background/zhento-harmony.png", surface: "[data-harmony-arrival]" }),
});

// Ownership follows content routes, not the control that opened them. Gallery-local routes are excluded.
const ZHENTO_PILLAR_ROUTES = Object.freeze({
  "music-bands": ["bands", "[data-rhythm-viewport]", "[data-music-bands-index]"],
  "band-detail": ["bands", "[data-band-detail-viewport]", "[data-band-detail-content]"],
  "sets-archive": ["bands", "[data-sets-archive]"],
  "set-detail": ["bands", "[data-set-dossier-viewport]", "[data-set-gallery]"],
  "music-people": ["people", "[data-music-people-index]"],
  "person-detail": ["people", "[data-person-detail]"],
  "music-venues": ["venues", "[data-harmony-arrival]", "[data-harmony-arrival], [data-music-venues-index], [data-harmony-sigil]"],
  "music-venue-detail": ["venues", "[data-venue-detail]"],
  "music-venue-events": ["venues", ".venue-events-screen"],
  "music-shows": ["shows", "[data-synchronicity-viewport]", ".synchronicity-memories, .synchronicity-drawer-dock"],
  "show-detail": ["shows", "[data-show-detail]"],
});

// Route ownership includes dossiers; photo/local archive navigation keeps its own lifecycle.
const DAIION_HALL_ROUTES = Object.freeze({
  "wrestling-shows": ["campaigns", "[data-wrestling-shows-shell]"],
  "wrestling-show-detail": ["campaigns", "[data-wrestling-show-detail-shell]", ".wrestling-show-prototype-surface"],
  "wrestling-match-detail": ["campaigns", "[data-wrestling-match-detail-prototype-shell]"],
  "wrestling-people-prototype": ["combatants", "[data-wrestling-people-prototype-shell]"],
  "wrestling-person-detail": ["combatants", "[data-wrestling-person-dossier-prototype-shell]", ".wrestling-person-dossier-prototype-framework"],
  "wrestling-venues": ["arenas", "[data-wrestling-venues-prototype-shell]"],
  "wrestling-venue-detail": ["arenas", "[data-wrestling-venues-prototype-shell]", "[data-fields-of-conflict-dossier]"],
});
function startDaiionHallTraversal(url, options = {}) {
  if (daiionPortalEntry?.promoting || reducedMotion.matches || options.navigationDirection === "back"
      || options.navigationCause === "back-forward" || options.replaceHistory) return false;
  const source = getRouteFromUrl(), target = getRouteFromUrlWithPrototypePrecedence(url);
  const from = DAIION_HALL_ROUTES[source.name], to = DAIION_HALL_ROUTES[target.name];
  if (!from || !to || from[0] === to[0] || target.isUnknown) return false;
  if (daiionPortalEntry?.crossHall && daiionPortalEntry.route === target.canonicalUrl) return true;
  if (daiionPortalEntry?.crossHall) resetDaiionCrusadesConvergencePrototype();
  if (daiionCrusadesConvergenceInProgress || shellBackSweep || shell.inert || isWorldLandingInteractionBlocked("daiion")) return false;
  void startDaiionCrusadesConvergencePrototype(to[0], { source, target, from, to, options });
  return Boolean(daiionPortalEntry?.crossHall);
}
function isDaiionHallContentReady(entry) {
  const surface = entry.surface;
  if (!surface || surface.hidden || surface.getAttribute("aria-hidden") === "true") return false;
  switch (entry.routeName) {
    case "wrestling-shows": return !["idle", "loading"].includes(wrestlingShowsDataState);
    case "wrestling-show-detail":
      return !["idle", "loading"].includes(wrestlingShowsDataState)
        && Boolean(surface.querySelector('.wrestling-show-prototype-surface, [data-wrestling-shows-state="empty"], [data-wrestling-shows-state="error"]'));
    case "wrestling-match-detail": return !["idle", "loading"].includes(wrestlingShowsDataState)
      && (Boolean(surface.querySelector('[data-record-info-state="visible"]')) || wrestlingShowsDataState === "error");
    case "wrestling-people-prototype": return !["idle", "loading"].includes(hallOfChampionsPeopleArchiveState);
    case "wrestling-person-detail":
      return ["loaded", "empty", "error"].includes(surface.querySelector('[data-wrestling-person-dossier-prototype-workspace]')?.dataset.wrestlingPersonDossierPrototypeState)
        && ["loaded", "empty", "error"].includes(surface.querySelector('[data-wrestling-person-dossier-prototype-portrait]')?.dataset.portraitState);
    case "wrestling-venue-detail": return fieldsOfConflictDetailHydratedRouteKeys.has(getFieldsOfConflictDetailHydrationRouteKey(getRouteFromUrl()));
    case "wrestling-venues": return surface.dataset.fieldsOfConflictActive === "true";
    default: return false;
  }
}
function waitDaiionHallDestination(entry) {
  const decoded = new Map();
  return new Promise(resolve => {
    let finished = false;
    const finish = ready => {
      if (finished) return;
      finished = true;
      clearTimeout(entry.readyTimer);
      entry.cancelReady = null;
      resolve(ready);
    };
    entry.cancelReady = () => finish(false);
    const check = () => {
      if (daiionPortalEntry !== entry || getRouteFromUrl().canonicalUrl !== entry.route) { finish(false); return; }
      if (isDaiionHallContentReady(entry)) {
        const images = [...entry.surface.querySelectorAll('img')].filter(image => !image.hidden
          && image.getAttribute('src') && image.getClientRects().length && image.loading !== 'lazy');
        const ready = images.every(image => {
          const src = image.currentSrc || image.src;
          if (!decoded.has(src)) {
            decoded.set(src, false);
            Promise.resolve().then(() => image.decode()).then(() => decoded.set(src, true), () => {
              // Existing destination renderers own missing-artwork fallback presentation.
              decoded.set(src, image.complete);
            });
          }
          return decoded.get(src);
        });
        const rect = ready && entry.surface.getBoundingClientRect();
        if (rect?.width > 0 && rect.height > 0) { finish(true); return; }
      }
      entry.readyTimer = setTimeout(check, 80);
    };
    // Let the mount and its scheduled identity/layout writes settle before examining it.
    entry.readyTimer = setTimeout(check, 32);
  });
}
function failDaiionHallTraversal(entry) {
  if (daiionPortalEntry !== entry || entry.rollingBack) return;
  if (getRouteFromUrl().canonicalUrl === entry.route) {
    entry.rollingBack = true;
    window.history.back(); // Return to the existing source entry under coverage.
  } else resetDaiionCrusadesConvergencePrototype();
}

function startZhentoPillarTraversal(url, options = {}) {
  if (zhentoRhythmEntry?.promoting || reducedMotion.matches || options.navigationDirection === "back"
      || options.navigationCause === "back-forward" || options.replaceHistory) return false;
  const source = getRouteFromUrl(), target = getRouteFromUrlWithPrototypePrecedence(url);
  const from = ZHENTO_PILLAR_ROUTES[source.name], to = ZHENTO_PILLAR_ROUTES[target.name];
  if (!from || !to || from[0] === to[0] || target.isUnknown) return false;
  if (zhentoRhythmEntry?.url === target.canonicalUrl) return true;
  if (zhentoRhythmEntry) cancelZhentoRhythmEntry();
  if (shellBackSweep || bandRecordOpening || shell.inert) return false;
  return startZhentoRhythmEntry({ kind: "pillar", source, target, from, to, options });
}

function isZhentoVeilContentReady(entry, surface) {
  if (!entry.crossPillar || ["music-bands", "music-people", "music-venues", "music-shows"].includes(entry.routeName)) return true;
  if (entry.routeName === "set-detail") return Boolean(entry.contentReady);
  if (entry.routeName === "band-detail") return !["idle", "loading"].includes(musicBandsIndex.dataset.bandsDataState);
  // Optional relationships may keep loading; the destination identity must reach a settled state.
  return !surface.querySelector('[data-person-detail-state="loading"], [data-person-detail-state="preparing"], [data-music-venue-detail-state="loading"], [data-music-shows-state="loading"]');
}

function startZhentoEtherealVeil(entry, profile, promote) {
  const timing = ZHENTO_VEIL_TIMING;
  const current = () => zhentoRhythmEntry === entry
    && getRouteFromUrl().name === (entry.promoted ? entry.routeName : entry.sourceRouteName || "music");
  const stage = name => { shell.dataset.zhentoRhythmEntry = `veil-${name}`; };
  const layer = document.createElement("div");
  layer.className = "zhento-ethereal-veil";
  layer.setAttribute("aria-hidden", "true");
  layer.style.setProperty("--veil-origin", profile.origin);
  layer.style.setProperty("--veil-destination", profile.destination);
  // Open curves leave the same crossing point in different directions and at different depths.
  const strands = [
    "M452 444 C392 402 453 328 306 258 S15 182 -180 -120",
    "M478 438 C528 346 632 370 736 238 S1012 126 1180 -80",
    "M459 471 C365 484 396 614 245 706 S76 962 -160 1150",
    "M492 466 C594 500 556 670 760 765 S970 966 1160 1160",
    "M443 454 C340 382 298 526 180 442 S-27 409 -160 620",
    "M508 448 C630 386 679 486 806 402 S1040 437 1190 280",
    "M468 438 C411 334 490 247 399 138 S278 -45 326 -190",
    "M486 441 C563 408 561 280 691 215 S884 16 924 -180",
    "M452 460 C364 528 268 472 141 582 S-7 742 -190 750",
    "M479 475 C540 577 437 677 541 808 S641 1059 680 1190",
    "M449 448 C353 419 311 313 155 328 S-55 80 -180 155",
    "M499 464 C620 438 676 592 842 626 S1061 684 1190 810",
    "M457 442 C373 364 404 246 242 153 S88 -8 -92 -186",
    "M491 439 C584 350 524 201 626 93 S784 -84 730 -190",
    "M460 474 C420 559 482 651 360 803 S244 1025 132 1190",
    "M505 459 C599 530 746 471 883 536 S1087 501 1190 557",
  ];
  // Keep the three approved perspective flights; strand transport stays inside each depth.
  const planes = [
    { name: "far", paths: [0, 1, 2, 3, 4, 6, 7, 9, 10, 12, 14, 15], opacity: .46, width: 1.2, pace: 1.18,
      from: "translate3d(0, 0, -1080px) rotate(-5deg)",
      exit: "translate3d(-1%, 1%, 260px) rotate(1deg)" },
    { name: "middle", paths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], opacity: .72, width: 1.7, pace: 1,
      from: "translate3d(-1%, 1%, -720px) rotate(4deg)",
      exit: "translate3d(2%, -1%, 520px) rotate(-2deg)" },
    { name: "near", paths: [0, 2, 3, 5, 6, 8, 9, 11, 12, 13, 14, 15], opacity: .86, width: 2.2, pace: .88,
      from: "translate3d(1%, 1%, -360px) rotate(-6deg)",
      exit: "translate3d(-2%, -2%, 650px) rotate(3deg)" },
  ];

  // Shape and cache each stream once. Animation never updates paths, strokes or layout.
  const splitCurve = (points, t) => {
    const mix = (a, b) => a.map((value, axis) => value + (b[axis] - value) * t);
    const a = mix(points[0], points[1]), b = mix(points[1], points[2]), c = mix(points[2], points[3]);
    const d = mix(a, b), e = mix(b, c), f = mix(d, e);
    return [[points[0], a, d, f], [f, e, c, points[3]]];
  };
  const organicStream = (points, signature, stroke) => {
    const phase = signature * 2.3999632297;
    const frequency = 1.2 + (signature * 7 % 11) * .07;
    const amplitude = Math.min(8, Math.hypot(points[3][0] - points[0][0],
      points[3][1] - points[0][1]) * (.016 + signature % 7 * .0015));
    const anchors = Array.from({ length: 13 }, (_, index) => {
      const t = index / 12, u = 1 - t;
      const position = [0, 1].map(axis => u ** 3 * points[0][axis]
        + 3 * u * u * t * points[1][axis] + 3 * u * t * t * points[2][axis] + t ** 3 * points[3][axis]);
      const tangent = [0, 1].map(axis => 3 * u * u * (points[1][axis] - points[0][axis])
        + 6 * u * t * (points[2][axis] - points[1][axis]) + 3 * t * t * (points[3][axis] - points[2][axis]));
      const magnitude = Math.hypot(...tangent) || 1;
      // An uneven, smooth bend within the original arc; the crossing and exit stay fixed.
      const bend = amplitude * Math.sin(Math.PI * t) ** 1.4
        * (.78 * Math.sin(t * Math.PI * 2 * frequency + phase)
          + .22 * Math.sin(t * Math.PI * 2 * (frequency * 2.3) - phase * .7));
      return [position[0] - tangent[1] / magnitude * bend,
        position[1] + tangent[0] / magnitude * bend];
    });
    const edges = [-1, 1].map(side => anchors.map((position, index) => {
      const before = anchors[Math.max(0, index - 1)], after = anchors[Math.min(12, index + 1)];
      const dx = after[0] - before[0], dy = after[1] - before[1], magnitude = Math.hypot(dx, dy) || 1;
      const t = index / 12;
      const radius = stroke * .58 * Math.sin(Math.PI * t) ** (.55 + signature % 5 * .09)
        * (.9 + .1 * Math.sin(t * Math.PI * 3 + phase));
      return [position[0] - side * dy / magnitude * radius, position[1] + side * dx / magnitude * radius];
    }));
    // Shared tangent handles keep the secondary bends soft, including the tapered silhouette.
    const hull = [];
    const point = value => value.map(coordinate => coordinate.toFixed(3)).join(" ");
    const spline = values => values.slice(1).map((end, index) => {
      const start = values[index], before = values[Math.max(0, index - 1)];
      const after = values[Math.min(values.length - 1, index + 2)];
      const a = start.map((value, axis) => value + (end[axis] - before[axis]) / 6);
      const b = end.map((value, axis) => value - (after[axis] - start[axis]) / 6);
      hull.push(start, a, b, end);
      return "C" + point(a) + " " + point(b) + " " + point(end);
    }).join(" ");
    const d = "M" + point(anchors[0]) + " " + spline(anchors);
    const returnEdge = edges[1].slice().reverse();
    const core = "M" + point(edges[0][0]) + " " + spline(edges[0]) + " L" + point(returnEdge[0]) + " " + spline(returnEdge) + " Z";
    return { d, core, hull };
  };
  const planeWidth = window.innerWidth * 1.24, planeHeight = window.innerHeight * 1.24;
  const planeMarkup = planes.map((plane, planeIndex) => {
    plane.streams = plane.paths.map((path, order) => {
      const length = [.38, .52, .66, .44, .6, .72][(path + planeIndex * 2) % 6];
      const values = strands[path].match(/-?\d+/g).map(Number);
      const cubic = Array.from({ length: 4 }, (_, index) => values.slice(index * 2, index * 2 + 2));
      const points = splitCurve(splitCurve(cubic, .08)[1], (.62 + length * .5 - .08) / .92)[0];
      const ribbon = plane.name === "far" ? 0 : 11 + (path * 5 + planeIndex * 3) % 20;
      const signature = planeIndex * 16 + order;
      const stroke = Number((plane.width * [.74, 1.1, .9, 1.22, .82][(order + planeIndex) % 5]).toFixed(2));
      const geometry = organicStream(points, signature, stroke);
      const pad = Math.max(4, ribbon / 2 + 2);
      const x = Math.min(...geometry.hull.map(point => point[0])) - pad;
      const y = Math.min(...geometry.hull.map(point => point[1])) - pad;
      const width = Math.max(...geometry.hull.map(point => point[0])) + pad - x;
      const height = Math.max(...geometry.hull.map(point => point[1])) + pad - y;
      const rayX = (points[3][0] - 470) * planeWidth / 1000;
      const rayY = (points[3][1] - 450) * planeHeight / 1000;
      const rayLength = Math.hypot(rayX, rayY);
      const unitX = rayX / rayLength, unitY = rayY / rayLength;
      const edge = Math.min(window.innerWidth * .7 / Math.max(.001, Math.abs(unitX)),
        window.innerHeight * .7 / Math.max(.001, Math.abs(unitY)));
      // Even the far plane at its smallest projection clears the viewport before fading.
      const projection = [800 / 1880, 800 / 1520, 800 / 1160][planeIndex];
      // Keep the approved escape distance even when the sampled hull trims unused canvas space.
      const travelWidth = Math.max(width, Math.max(...points.map(point => point[0])) - Math.min(...points.map(point => point[0])) + pad * 2);
      const travelHeight = Math.max(height, Math.max(...points.map(point => point[1])) - Math.min(...points.map(point => point[1])) + pad * 2);
      const escape = (edge + Math.hypot(travelWidth * planeWidth, travelHeight * planeHeight) / 1000 * 1.5) / projection;
      return {
        path, x, y, width, height, ribbon,
        d: geometry.d, core: geometry.core,
        first: points[0], last: points[3],
        acceleration: 2.86 + (signature * .61803398875 % 1) * .28,
        endX: unitX * escape, endY: unitY * escape,
        departure: (order * 151 + planeIndex * 103 + (path % 3) * 41) % 1440,
        period: Math.round([1820, 2130, 1970, 2280, 1640, 2070][(order + planeIndex * 2) % 6] * plane.pace),
      };
    });
    return `<div class="zhento-ethereal-veil__plane">
      ${plane.streams.map(stream => {
        // Paint each existing curve once per palette. These bounded canvases are static layers,
        // not a rendering loop; opacity crossfades need no encoding, decoding or SVG repainting.
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.ceil(stream.width * planeWidth / 1000 * ratio));
        const height = Math.max(1, Math.ceil(stream.height * planeHeight / 1000 * ratio));
        const path = new Path2D(stream.d), core = new Path2D(stream.core);
        // Melody alone caches a third palette off-DOM, then reuses the invisible origin slot.
        // There are still only two composited inks per strand and no per-frame painting.
        stream.inks = [profile.origin, profile.destination, ...(profile.arrival ? [profile.arrival] : [])].map((hue, index) => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.className = "zhento-ethereal-veil__ink" + (index ? " zhento-ethereal-veil__ink--arrival" : "");
          const context = canvas.getContext("2d");
          const sx = width / stream.width, sy = height / stream.height;
          context.setTransform(sx, 0, 0, sy, -stream.x * sx, -stream.y * sy);
          const gradient = context.createLinearGradient(...stream.first, ...stream.last);
          for (const [at, alpha] of [[0, .08], [.28, .65], [.53, .85], [.78, .65], [1, .05]]) {
            gradient.addColorStop(at, `rgb(${at === .53 ? "235 247 255" : hue} / ${alpha})`);
          }
          context.strokeStyle = gradient;
          context.lineCap = "round";
          if (stream.ribbon) {
            context.globalAlpha = .055;
            context.lineWidth = stream.ribbon;
            context.stroke(path);
          }
          context.globalAlpha = 1;
          context.fillStyle = gradient;
          context.fill(core);
          return canvas;
        });
        return `<span class="zhento-ethereal-veil__strand" style="left:${stream.x / 10}%;top:${stream.y / 10}%;width:${stream.width / 10}%;height:${stream.height / 10}%;transform-origin:${(470 - stream.x) / stream.width * 100}% ${(450 - stream.y) / stream.height * 100}%"></span>`;
      }).join("")}
    </div>`;
  }).join("");

  const crossingSpan = Math.ceil(2 * Math.hypot(window.innerWidth * .53, window.innerHeight * .55));
  layer.style.setProperty("--veil-crossing-span", `${crossingSpan}px`);
  layer.innerHTML = '<span class="zhento-ethereal-veil__cover"><span class="zhento-ethereal-veil__curtain"><span class="zhento-ethereal-veil__body"></span></span><span class="zhento-ethereal-veil__curtain"><span class="zhento-ethereal-veil__body"></span></span></span><span class="zhento-ethereal-veil__destination"></span><span class="zhento-ethereal-veil__light"></span>'
    + `<div class="zhento-ethereal-veil__depth">${planeMarkup}</div>`;
  const [cover, destination, light, depth] = layer.children;
  planes.forEach((plane, index) => {
    plane.streams.forEach((stream, order) => depth.children[index].children[order].append(...stream.inks.slice(0, 2)));
  });
  // The overlapping curved edges are rasterized once; reveal only translates their panels.
  const curtains = [...cover.children];
  entry.layer = layer;
  shell.dataset.zhentoVeil = "true";
  shell.append(layer);
  stage("recognition");
  const play = (node, frames, duration, options = {}) => {
    const animation = node.animate(frames, { duration, easing: "cubic-bezier(.4,0,.2,1)", fill: "both", ...options });
    entry.retirements.push(animation);
    animation.finished.catch(() => {});
    return animation;
  };

  // Match the destination CSS background, not an API/data loading clock.
  const artwork = new Image();
  artwork.src = profile.artwork;
  let releaseArtwork;
  const artworkReady = Promise.race([
    artwork.decode().then(() => artwork.naturalWidth > 0, () => false),
    new Promise(resolve => { releaseArtwork = resolve; }),
  ]);
  entry.veilCleanup = () => {
    releaseArtwork(false);
    planes.forEach(plane => plane.streams.forEach(stream => stream.inks.forEach(ink => { ink.width = ink.height = 1; })));
    delete shell.dataset.zhentoVeil;
  };
  const fail = () => {
    if (!current()) return;
    if (entry.crossPillar && entry.promoted) {
      // Restore the existing source history entry under coverage; never push/replace a duplicate.
      entry.rollingBack = true;
      window.history.back();
      return;
    }
    try {
      // A failed mounted surface must never be exposed by the timeout.
      if (entry.promoted) {
        entry.promoting = true;
        navigateToRoute(routePaths.music, { replaceHistory: true });
      }
    } finally { entry.promoting = false; cancelZhentoRhythmEntry(); }
  };
  entry.timers.push(setTimeout(fail, timing.deadline));
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const run = async () => {
    const ingress = timing.recognition + timing.manifestation + timing.illumination;
    // Visual tracks share one native epoch; phase labels never restart them.
    // Strand travel spans the handoff and reveal, settling naturally if readiness takes longer.
    const epoch = document.timeline.currentTime;
    const fly = (node, frames, options) => {
      const animation = play(node, frames, ingress, options);
      animation.startTime = epoch;
      return animation;
    };
    const flightDuration = ingress + timing.settlement + timing.dissipation;
    const paletteDuration = profile.arrival ? ingress : flightDuration;
    // Shared, one-way frequency progression; phase changes and slow readiness never reset it.
    const palette = [
      { opacity: 0 }, { opacity: .03, offset: .14 }, { opacity: .36, offset: .42 },
      { opacity: .78, offset: .68 }, { opacity: 1, offset: .9 }, { opacity: 1 },
    ];
    const bodies = curtains.map(curtain => curtain.firstElementChild);
    for (const node of [...bodies, light, destination]) {
      fly(node, palette, { duration: paletteDuration, easing: "ease-in-out", pseudoElement: "::after" });
      // Every colored layer is translucent; the existing curtains own opaque concealment.
      fly(node, palette.map(key => ({ ...key, opacity: 1 - key.opacity })),
        { duration: paletteDuration, easing: "ease-in-out", pseudoElement: "::before" });
    }
    for (const strand of depth.querySelectorAll(".zhento-ethereal-veil__strand")) {
      fly(strand.firstElementChild, palette.map(key => ({ ...key, opacity: 1 - key.opacity })),
        { duration: paletteDuration, easing: "ease-in-out" });
      fly(strand.lastElementChild, palette, { duration: paletteDuration, easing: "ease-in-out" });
    }
    // Precompute a closed drift: no per-frame geometry or pause at alternating endpoints.
    // Independent depths orbit the same crossing without moving the opaque reveal panels.
    const fieldMotion = (x, y, turn, stretch, scale) => Array.from({ length: 17 }, (_, index) => {
      const angle = (index % 16) / 16 * Math.PI * 2;
      const flow = Math.sin(angle), swell = Math.cos(angle);
      return { transform: "translate3d(" + (x * flow).toFixed(4) + "%, " + (y * swell).toFixed(4)
        + "%, 0) rotate(" + (turn * flow).toFixed(4) + "deg) scale(" + (scale + stretch * flow).toFixed(4)
        + ", " + (scale + stretch * swell).toFixed(4) + ")" };
    });
    // Distant pockets stay anchored; the existing wisps, crossing and strands provide parallax.
    for (const [node, motion, duration] of [
      [light, fieldMotion(.5, .35, 11, .12, 1.04), 3600],
      [destination, fieldMotion(1.2, .8, 0, 0, 1), 4700],
    ]) {
      // Palette partners move together; opacity still belongs to the shared color progression.
      // These inner tracks continue through readiness and the existing outer release transforms.
      for (const pseudoElement of ["::before", "::after"]) {
        fly(node, motion, { duration, iterations: Infinity, easing: "linear", pseudoElement });
      }
    }
    const strandOffsets = [...new Set([.02, .12, .86, .97,
      ...Array.from({ length: 17 }, (_, index) => index / 16)])].sort((a, b) => a - b);
    const planeAppearances = [];
    planes.forEach((plane, index) => {
      const node = depth.children[index];
      // Preserve the three depth flights. Cached strands travel inside them without repainting.
      fly(node, [
        { transform: plane.from },
        { transform: plane.exit },
      ], { duration: flightDuration * plane.pace, easing: "cubic-bezier(.24,.06,.62,1)" });
      // Linear time keeps manifestation in the same first frames as the 150ms source departure.
      planeAppearances.push(fly(node, [
        { opacity: .025 },
        { opacity: plane.opacity * .3, offset: .04 },
        { opacity: plane.opacity * .8, offset: .32 },
        { opacity: plane.opacity, offset: .68 },
        { opacity: plane.opacity },
      ], { duration: flightDuration, easing: "linear" }));
    });
    planes.forEach((plane, index) => {
      const streams = depth.children[index].querySelectorAll(".zhento-ethereal-veil__strand");
      // Expand near the crossing, then accelerate beyond the viewport with hidden resets.
      plane.streams.forEach((stream, streamIndex) => {
        const flight = fly(streams[streamIndex], strandOffsets.map(offset => {
          const travel = offset ** stream.acceleration;
          const opacity = offset < .12 ? Math.max(0, (offset - .02) / .1)
            : offset > .86 ? Math.max(0, (.97 - offset) / .11) : 1;
          return { offset, opacity,
            transform: `translate3d(${stream.endX * travel}px, ${stream.endY * travel}px, 0) scale(${.12 + 3.38 * offset})` };
        }), {
          duration: stream.period, delay: stream.departure, iterations: Infinity,
          easing: "cubic-bezier(.3,.04,.6,1)",
        });
        flight.startTime = epoch;
      });
    });
    // Energy gathers on the existing ingress clock; transport continues alongside the strands.
    const illumination = fly(light, [
      { opacity: .025 }, { opacity: .14, offset: .075 },
      { opacity: .42, offset: .4 }, { opacity: .72, offset: .76 }, { opacity: .84 },
    ], { easing: "linear" });
    // Precomputed perspective expansion opens the narrow crossing toward the Listener.
    // No new surface or per-frame work; the inner drift also stays alive during slow readiness.
    const crossingFlight = fly(light, Array.from({ length: 17 }, (_, index) => {
      const progress = index / 16;
      return { transform: "translate(-50%, -50%) scale(" + (.055 + 1.665 * progress ** 1.65).toFixed(4)
        + ", " + (.12 + 1.14 * progress ** 1.45).toFixed(4) + ")" };
    }), { duration: flightDuration, easing: "linear" });
    // The existing middle layer opens faster than the distant pockets; its inner drift stays continuous.
    const destinationTint = fly(destination, [
      { opacity: 0, transform: "translate3d(2.5%, 1.5%, 0) scale(.84, .9)" },
      { opacity: .12, offset: .2 }, { opacity: .32, offset: .55 },
      { opacity: .62, transform: "translate3d(-2.5%, -1%, 0) scale(1.26, 1.12)" },
    ]);
    const coverage = fly(cover, [
      { opacity: 0 }, { opacity: .025, offset: .2 },
      { opacity: .2, offset: .45 }, { opacity: .66, offset: .74 }, { opacity: 1 },
    ], { easing: "cubic-bezier(.4,0,.6,1)" });

    for (const [at, name] of [[timing.recognition, "manifestation"], [timing.recognition + timing.manifestation, "illumination"]]) {
      entry.timers.push(setTimeout(() => { if (current()) stage(name); }, at));
    }
    await coverage.finished;
    if (!current()) return;

    // A fully opaque, inset-zero layer is painted before any routing work.
    stage("covered");
    cover.style.opacity = "1";
    coverage.cancel();
    if (profile.arrival) {
      // Origin partners are now fully transparent. Swap only those cached inks, beneath coverage.
      // The visible traversal palette and every strand's motion remain uninterrupted.
      layer.style.setProperty("--veil-origin", profile.arrival);
      planes.forEach(plane => plane.streams.forEach(stream => {
        stream.inks[0].replaceWith(stream.inks[2]);
        stream.inks[0].width = stream.inks[0].height = 1;
      }));
    }
    const ready = await artworkReady;
    if (!current()) return;
    if (!ready) { fail(); return; }
    await frame();
    if (!current()) return;
    promote();
    if (!current()) return;
    const layoutDeadline = performance.now() + (entry.crossPillar ? timing.deadline : timing.layoutDeadline);
    let settled = false;
    do {
      // Preserve the existing two-frame destination layout settlement.
      await frame(); await frame();
      if (!current()) return;
      const surface = document.querySelector(profile.surface);
      if (surface && !isZhentoVeilContentReady(entry, surface)) continue;
      const rect = surface?.getBoundingClientRect();
      const host = surface?.closest(".music-nexus-shell") || surface;
      settled = Boolean(surface && !surface.hidden && rect?.width > 0 && rect.height > 0
        && surface.getAttribute("aria-hidden") !== "true" && host.getAttribute("aria-hidden") !== "true");
    } while (!settled && performance.now() < layoutDeadline);
    if (!settled) { fail(); return; }
    // Keep the existing covered settlement without another opacity effect on the backing.
    await new Promise(resolve => {
      const cleanup = entry.veilCleanup;
      entry.veilCleanup = () => { cleanup(); resolve(); };
      entry.timers.push(setTimeout(resolve, timing.settlement));
    });
    if (!current()) return;
    // Keep the original perspective flight running; only its opacity yields to arrival.
    // Read current opacity once so even a delayed handoff cannot restart or flash the strands.
    // Transfer the completed appearance tracks to inline values before their release tracks.
    // Each property has one owner; perspective and strand travel continue uninterrupted.
    const planeOpacities = [...depth.children].map((node, index) => {
      const appearance = getComputedStyle(node);
      const opacity = appearance.opacity;
      node.style.opacity = opacity;
      planeAppearances[index].cancel();
      return opacity;
    });
    // Carry the actual crossing pose into emergence, including a delayed destination.
    const lightAppearance = getComputedStyle(light);
    const lightOpacity = lightAppearance.opacity, lightTransform = lightAppearance.transform;
    light.style.opacity = lightOpacity;
    light.style.transform = lightTransform;
    destination.style.opacity = ".62";
    destination.style.transform = "translate3d(-2.5%, -1%, 0) scale(1.26, 1.12)";
    illumination.cancel();
    crossingFlight.cancel();
    destinationTint.cancel();
    const releases = [];
    const release = (node, frames, options) => {
      const animation = play(node, frames, timing.dissipation, options);
      // Prepare every reveal track at its covered frame before releasing the destination.
      animation.pause();
      animation.currentTime = 0;
      releases.push(animation);
      return animation;
    };
    if (profile.arrival) {
      // Reuse the same two palette partners for Melody's rose-to-purple emergence.
      for (const node of [...bodies, light, destination]) {
        release(node, [{ opacity: 0 }, { opacity: 1 }], { easing: "ease-in-out", pseudoElement: "::before" });
        release(node, [{ opacity: 1 }, { opacity: 0 }], { easing: "ease-in-out", pseudoElement: "::after" });
      }
      for (const strand of depth.querySelectorAll(".zhento-ethereal-veil__strand")) {
        release(strand.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { easing: "ease-in-out" });
        release(strand.lastElementChild, [{ opacity: 1 }, { opacity: 0 }], { easing: "ease-in-out" });
      }
    }
    planes.forEach((plane, index) => release(depth.children[index], [
      { opacity: planeOpacities[index] },
      { opacity: Number(planeOpacities[index]) * .7, offset: .35 },
      { opacity: 0 },
    ], { easing: "cubic-bezier(.42,0,.2,1)" }));
    // Open the same luminous crossing with cached curved edges, not a repainted mask.
    // Let the aperture part before the backing becomes translucent, so Harmony emerges through it.
    // This opacity-only hold is about 174ms with the existing easing; geometry and duration stay unchanged.
    curtains.forEach((curtain, index) => release(curtain, [
      { opacity: 1, transform: "translate3d(0, 0, 0)" },
      { opacity: 1, offset: .12 },
      { opacity: .5, offset: .35 },
      { opacity: 0, transform: `translate3d(${index ? 78 : -78}%, 0, 0)`, offset: .88 },
      { opacity: 0, transform: `translate3d(${index ? 78 : -78}%, 0, 0)` },
    ], { easing: "cubic-bezier(.3,0,.4,1)" }));
    release(destination, [
      { opacity: .62, transform: "translate3d(-2.5%, -1%, 0) scale(1.26, 1.12)" },
      { opacity: .22, offset: .5 },
      { opacity: 0, transform: "translate3d(-7%, -4%, 0) scale(2.6, 1.85)" },
    ], { easing: "cubic-bezier(.3,.16,.55,1)" });
    release(light, [
      { opacity: lightOpacity, transform: lightTransform },
      { opacity: Number(lightOpacity) * .62, offset: .36 },
      { opacity: Number(lightOpacity) * .14, offset: .76 },
      { opacity: 0, transform: "translate(-50%, -50%) scale(2.85, 2.1)" },
    ], { easing: "cubic-bezier(.3,.12,.55,1)" });
    await Promise.all(releases.map(animation => animation.ready));
    if (!current()) return;
    // One ready epoch parts the existing panels and releases Harmony; energy never pauses.
    const releaseEpoch = document.timeline.currentTime;
    stage("revealing");
    releases.forEach(animation => { animation.play(); animation.startTime = releaseEpoch; });
    await Promise.all(releases.map(animation => animation.finished));

    if (current()) cancelZhentoRhythmEntry();
  };
  void run().catch(() => { if (current()) fail(); });
}

// Music Pillars share one entry lifecycle; each route owns its destination DOM.
let zhentoRhythmEntry = null;
function cancelZhentoRhythmEntry() {
  const entry = zhentoRhythmEntry;
  if (!entry) return;
  zhentoRhythmEntry = null;
  entry.timers.forEach(window.clearTimeout);
  entry.retirements.forEach((animation) => animation.cancel());
  entry.layer?.remove();
  entry.veilCleanup?.();
  shell.removeAttribute("data-zhento-rhythm-entry");
  shell.inert = entry.wasInert;
  for (const key of ["impact-x", "impact-y", "left-x", "left-y", "right-x", "right-y"]) {
    shell.style.removeProperty(`--zhento-entry-${key}`);
  }
  updatePrototypeEngineReturnEmitter(getRouteFromUrl());
  if (getRouteFromUrl().name === "music-bands") startRhythmArrival();
  if (getRouteFromUrl().name === "music-people") syncMusicPeopleSignatureMotion();
  if (getRouteFromUrl().name === "music-venues") syncHarmonyEngineTitle(true);
}
function startZhentoRhythmEntry(traversal = null) {
  const crossPillar = traversal?.kind === "pillar";
  const landing = crossPillar ? null : document.querySelector("[data-zhento-landing]");
  const destination = crossPillar ? traversal.to[0] : landing?.dataset.selectedDestination;
  if (isWorldLandingInteractionBlocked("zhento") || zhentoRhythmEntry || (!crossPillar && getRouteFromUrl().name !== "music") || !["bands", "shows", "venues", "people"].includes(destination)) return false;
  const engine = document.querySelector("[data-portfolio-engine]");
  const left = engine?.querySelector(".portfolio-engine-left-core");
  const right = engine?.querySelector(".portfolio-engine-reactor");
  if (!left || !right) return;
  const entry = { timers: [], retirements: [], layer: null, wasInert: shell.inert, promoting: false, promoted: false,
    url: destination === "shows" ? routePaths.musicShows : destination === "people" ? routePaths.musicPeople : destination === "venues" ? routePaths.musicVenues : routePaths.musicBands,
    routeName: destination === "shows" ? "music-shows" : destination === "people" ? "music-people" : destination === "venues" ? "music-venues" : "music-bands" };
  if (crossPillar) Object.assign(entry, { crossPillar: true, sourceRouteName: traversal.source.name,
    sourceContext: v3RouteContext, sourceUrl: traversal.source.canonicalUrl,
    url: traversal.target.canonicalUrl, routeName: traversal.target.name, options: traversal.options });
  zhentoRhythmEntry = entry;
  shell.dataset.zhentoRhythmEntry = "accepted";
  shell.inert = true;
  // Retire only the source interface. Its artwork/atmosphere and entrance transforms stay intact.
  const departing = crossPillar ? document.querySelectorAll(traversal.from[2] || traversal.from[1]) : landing.children;
  for (const node of departing) {
    if (node.classList.contains("zhento-landing__artwork") || node.hidden) continue;
    const opacity = getComputedStyle(node).opacity;
    entry.retirements.push(node.animate([{ opacity }, { opacity: 0 }], {
      duration: reducedMotion.matches ? 0 : 150, easing: "ease-out", fill: "forwards",
    }));
  }
  prototypeEngineReturnControl.disabled = true;
  prototypeEngineReturnControl.tabIndex = -1;
  const promote = () => {
    if (zhentoRhythmEntry !== entry) return;
    entry.promoting = true;
    try {
      navigateToRoute(entry.url, entry.options || {});
      entry.promoted = true;
    } finally {
      entry.promoting = false;
    }
  };
  // Reuse each destination's existing request/cache without waiting on its response.
  if (destination === "shows") requestMusicShowsIndexData();
  else if (destination === "people") requestMusicPeopleIndexData();
  else if (destination === "bands") requestMusicBandsIndexData();
  if (reducedMotion.matches) {
    try { promote(); } finally { cancelZhentoRhythmEntry(); }
    return;
  }
  const destinationProfile = ZHENTO_VEIL_PROFILES[destination];
  const sourceProfile = crossPillar ? ZHENTO_VEIL_PROFILES[traversal.from[0]] : null;
  const veilProfile = crossPillar ? { ...destinationProfile,
    origin: sourceProfile.arrival || sourceProfile.destination, surface: traversal.to[1] } : destinationProfile;
  if (veilProfile) {
    startZhentoEtherealVeil(entry, veilProfile, promote);
    return true;
  }
  const engineRect = engine.getBoundingClientRect();
  const x = engineRect.left + engineRect.width / 2;
  const y = engineRect.top + engineRect.height / 2;
  shell.style.setProperty("--zhento-entry-impact-x", `${x}px`);
  shell.style.setProperty("--zhento-entry-impact-y", `${y}px`);
  for (const [side, node] of [["left", left], ["right", right]]) {
    const rect = node.getBoundingClientRect();
    shell.style.setProperty(`--zhento-entry-${side}-x`, `${x - rect.left - rect.width / 2}px`);
    shell.style.setProperty(`--zhento-entry-${side}-y`, `${y - rect.top - rect.height / 2}px`);
  }
  const layer = document.createElement("div");
  layer.className = "zhento-rhythm-entry";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<span class="zhento-rhythm-entry__impact"></span><span class="zhento-rhythm-entry__cover"></span><span class="zhento-rhythm-entry__portal"></span>';
  // Reuse only the proven radial SVG paths, never the Hall surface or its route state.
  const streaks = document.querySelector(".daiion-crusades-warp-layer__streak-field")?.cloneNode(true);
  if (streaks) {
    for (const node of [streaks, ...streaks.querySelectorAll("[class]")]) {
      node.setAttribute("class", node.getAttribute("class").replaceAll("daiion-crusades-warp", "zhento-rhythm-warp"));
    }
    layer.append(streaks);
  }
  entry.layer = layer;
  shell.append(layer);
  const later = (ms, action) => entry.timers.push(window.setTimeout(() => {
    if (zhentoRhythmEntry !== entry) return;
    const expected = entry.promoted ? entry.routeName : "music";
    if (getRouteFromUrl().name !== expected) { cancelZhentoRhythmEntry(); return; }
    action();
  }, ms));
  later(180, () => { shell.dataset.zhentoRhythmEntry = "converging"; });
  later(1150, () => { shell.dataset.zhentoRhythmEntry = "impact"; });
  later(1570, () => { shell.dataset.zhentoRhythmEntry = "warp"; });
  // Promotion is tied to the cover's actual completion, not network readiness or a timer race.
  layer.addEventListener("animationend", (event) => {
    if (event.animationName !== "zhentoRhythmCover" || zhentoRhythmEntry !== entry || entry.promoted) return;
    try {
      promote();
      shell.dataset.zhentoRhythmEntry = "covered";
      // The destination viewport is active now. Two rendering frames resolve its measured layout.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (zhentoRhythmEntry !== entry) return;
        later(360, () => { shell.dataset.zhentoRhythmEntry = "reveal"; });
      }));
    } catch (error) {
      cancelZhentoRhythmEntry();
      throw error;
    }
  });
  layer.addEventListener("animationend", (event) => {
    if (event.animationName === "zhentoRhythmReveal" && zhentoRhythmEntry === entry) cancelZhentoRhythmEntry();
  });
}

function clearZhentoBodyScroll(surface) {
  const body = surface?.querySelector(".zhento-lower-third__body");
  if (!body) return;
  body.scrollTop = 0;
  body.style.removeProperty("max-block-size");
  body.removeAttribute("data-description-scroll");
  body.removeAttribute("tabindex");
  body.removeAttribute("role");
  body.removeAttribute("aria-label");
}

function fitZhentoLowerThirdBody() {
  const landing = document.querySelector("[data-zhento-landing]");
  const surface = landing?.querySelector(".zhento-lower-third");
  if (!surface || surface.hidden || !["origins", "reimaging"].includes(landing.dataset.informationContext)) return;
  const body = surface.querySelector(".zhento-lower-third__body");
  if (!body) return;
  const scrollTop = body.scrollTop;
  clearZhentoBodyScroll(surface);
  // One natural-layout measurement; the frame/header remain outside the scroll region.
  const panelRect = surface.getBoundingClientRect();
  const bodyRect = body.getBoundingClientRect();
  const blockers = [...landing.querySelectorAll("[data-music-landing-stats], .zhento-identity, .zhento-identity__subtitle")]
    .map((element) => element.getBoundingClientRect());
  let safeTop = (window.visualViewport?.offsetTop || 0) + 12;
  blockers.forEach((rect) => {
    if (rect.width && rect.height && rect.left < panelRect.right && rect.right > panelRect.left) {
      safeTop = Math.max(safeTop, rect.bottom + 12);
    }
  });
  const chromeHeight = panelRect.height - bodyRect.height;
  const availableBody = Math.max(1, Math.floor(panelRect.bottom - safeTop - chromeHeight));
  if (bodyRect.height <= availableBody + 1) return;
  body.style.maxBlockSize = `${availableBody}px`;
  body.dataset.descriptionScroll = "true";
  body.tabIndex = 0;
  body.setAttribute("role", "region");
  body.setAttribute("aria-label", landing.dataset.informationContext === "origins" ? "Origins story" : "Reimaging Project description");
  body.scrollTop = scrollTop;
}

function setZhentoPulseView(landing, selected) {
  const pulse = landing.querySelector(".zhento-pulse");
  pulse.dataset.pulseView = selected ? "selected" : "overview";
  const info = pulse.querySelector(".zhento-pulse__detail");
  info.hidden = !selected;
  info.inert = !selected;
  info.setAttribute("aria-hidden", String(!selected));
  landing.querySelector(".zhento-lower-third").setAttribute("aria-labelledby", "zhento-pulse-title");
}

function selectZhentoPillar(landing, key) {
  if (key && isWorldLandingInteractionBlocked("zhento")) return;
  const selected = Boolean(ZHENTO_PILLAR_DESCRIPTIONS[key]);
  if (selected) landing.dataset.selectedDestination = key;
  else delete landing.dataset.selectedDestination;
  const pulse = landing.querySelector(".zhento-pulse");
  pulse.querySelectorAll("[data-zhento-destination]").forEach((tile) => tile.setAttribute("aria-pressed", String(selected && tile.dataset.zhentoDestination === key)));
  landing.querySelectorAll("[data-zhento-stat]").forEach((row) => row.setAttribute("aria-current", String(selected && row.dataset.zhentoStat === key)));
  const enter = pulse.querySelector(".zhento-enter");
  enter.disabled = !selected || !["bands", "shows", "venues", "people"].includes(key);
  enter.setAttribute("aria-label", enter.disabled ? "Enter the Archive - not available yet" : "Enter the Archive");
  if (selected) {
    startZhentoPillarIdentity(landing, key);
    pulse.querySelector(".zhento-detail__copy").textContent = ZHENTO_PILLAR_DESCRIPTIONS[key];
    syncZhentoPillarStat();
  }
  pulse.querySelector(".zhento-detail__copy").scrollTop = 0;
  setZhentoPulseView(landing, selected);
  if (!selected) cancelZhentoPillarIdentity();
}

function clearZhentoPillarSelection(landing) {
  selectZhentoPillar(landing, "");
}

function cancelZhentoPulseMorph(context) {
  const morph = context?.pulseMorph;
  if (!morph) return;
  context.pulseMorph = null;
  morph.animations.forEach((animation) => animation.cancel());
  delete morph.pulse.dataset.pulseMoving;
  morph.settle();
}

async function morphZhentoPulse(landing, key) {
  if (isWorldLandingInteractionBlocked("zhento")) return;
  const context = zhentoInformationContext;
  const pulse = landing.querySelector(".zhento-pulse");
  const box = pulse.querySelector(".zhento-pulse__info-box");
  const startHeight = box.getBoundingClientRect().height;
  cancelZhentoPulseMorph(context);
  selectZhentoPillar(landing, key);
  if (context?.key !== "pulse" || reducedMotion.matches) return;
  const endHeight = box.getBoundingClientRect().height;
  const content = pulse.querySelector(landing.dataset.selectedDestination ? ".zhento-pulse__detail" : ".zhento-pulse__placeholder");
  const morph = { pulse, animations: [], settle: () => setZhentoPulseView(landing, Boolean(landing.dataset.selectedDestination)) };
  context.pulseMorph = morph;
  pulse.dataset.pulseMoving = "true";
  // Only the upper box resizes; the lower selector always remains interactive.
  morph.animations.push(box.animate([{ height: `${startHeight}px` }, { height: `${endHeight}px` }], {
    duration: 240, easing: "cubic-bezier(.2,.74,.24,1)", fill: "both",
  }));
  morph.animations.push(content.animate([{ opacity: .2 }, { opacity: 1 }], {
    duration: 240, easing: "ease-out", fill: "both",
  }));
  await Promise.all(morph.animations.map((animation) => animation.finished.catch(() => {})));
  if (zhentoInformationContext === context && context.pulseMorph === morph) cancelZhentoPulseMorph(context);
}

function setZhentoLowerThirdContent(surface, key) {
  const copy = surface.querySelector(`[data-zhento-lower-third-copy="${key}"]`);
  if (!copy) return;
  clearZhentoBodyScroll(surface);
  surface.dataset.lowerThirdContent = key;
  surface.setAttribute("aria-labelledby", "zhento-lore-title");
  surface.querySelector(".zhento-lower-third__reading-zone").replaceChildren(copy.content.cloneNode(true));
}
let zhentoInformationContext = null;

function cancelZhentoInformationContext(hide = true) {
  if (hide) cancelZhentoPillarIdentity();
  else zhentoPillarIdentity?.pause();
  const context = zhentoInformationContext;
  zhentoInformationContext = null;
  context?.animations.forEach((animation) => animation.cancel());
  if (context?.key === "planet-stats") cancelZhentoTelemetry(hide);
  if (!hide) context?.pulseMorph?.settle();
  cancelZhentoPulseMorph(context);
  if (!hide) {
    if (context) context.animations = [];
    zhentoInformationContext = context;
    return;
  }
  const landing = context?.landing || document.querySelector("[data-zhento-landing]");
  if (!landing) return;
  delete landing.dataset.informationContext;
  clearZhentoBodyScroll(landing.querySelector(".zhento-lower-third"));
  landing.querySelectorAll(".zhento-lower-third").forEach((surface) => {
    surface.hidden = true;
    surface.inert = true;
  });
}

function showZhentoInformationContext(landing, key) {
  if (key && isWorldLandingInteractionBlocked("zhento")) return;
  if (zhentoInformationContext?.landing === landing && zhentoInformationContext.key === key) return;
  cancelZhentoInformationContext();
  if (key !== "planet-stats" && key !== "pulse" && key !== "lore" && key !== "origins" && key !== "reimaging") return;
  const surface = landing.querySelector(".zhento-lower-third");
  if (!surface) return;
  const pulse = surface.querySelector(".zhento-pulse");
  const reading = surface.querySelector(".zhento-lower-third__reading-zone");
  pulse.hidden = key !== "pulse";
  pulse.inert = key !== "pulse";
  const telemetry = surface.querySelector(".zhento-telemetry");
  telemetry.hidden = key !== "planet-stats";
  telemetry.inert = key !== "planet-stats";
  reading.hidden = key === "pulse" || key === "planet-stats";
  reading.inert = reading.hidden;
  if (key !== "pulse" && key !== "planet-stats") setZhentoLowerThirdContent(surface, key);
  else surface.dataset.lowerThirdContent = key;
  const context = { landing, key, animations: [] };
  zhentoInformationContext = context;
  landing.dataset.informationContext = key;
  surface.hidden = false;
  surface.inert = false;
  if (key === "pulse") {
    setZhentoPulseView(landing, Boolean(landing.dataset.selectedDestination));
    startZhentoPillarIdentity(landing, landing.dataset.selectedDestination);
    syncZhentoPillarStat();
  }
  if (key === "planet-stats") {
    surface.setAttribute("aria-labelledby", "zhento-telemetry-title");
    telemetry.querySelector(".zhento-telemetry__body").scrollTop = 0;
    if (zhentoTelemetryPayload) {
      renderZhentoTelemetry(zhentoTelemetryPayload);
      applyZhentoTelemetryCounts(zhentoTelemetryPayload, true);
    }
    void requestZhentoTelemetry(context);
  }
  if (key === "origins" || key === "reimaging") {
    fitZhentoLowerThirdBody();
    document.fonts?.ready.then(() => {
      if (zhentoInformationContext === context) fitZhentoLowerThirdBody();
    });
  }
  if (reducedMotion.matches) return;
  const animate = (element, frames, timing) => {
    if (!element) return;
    const animation = element.animate(frames, { easing: "cubic-bezier(.2,.74,.24,1)", fill: "both", ...timing });
    context.animations.push(animation);
    animation.finished.then(() => {
      animation.cancel();
      if (zhentoInformationContext === context) context.animations = context.animations.filter((item) => item !== animation);
    }).catch(() => {});
  };
  if (key === "planet-stats") {
    animate(surface, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 480 });
    surface.querySelectorAll(":scope > .zhento-lower-third__leading, :scope > .zhento-lower-third__frame, :scope > .zhento-lower-third__signal").forEach((line) => animate(line, [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 320 }));
    ["header", "photos", "world", "archive", "footer"].forEach((part, index) => animate(telemetry.querySelector(`.zhento-telemetry__${part}`), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 80 + index * 50, duration: 200 }));
  } else if (key === "lore" || key === "origins" || key === "reimaging") {
    animate(surface, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 400 });
    animate(surface.querySelector(".zhento-lower-third__leading"), [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 270 });
    animate(surface.querySelector(".zhento-lower-third__frame--upper"), [{ opacity: 0, transform: "scaleX(0)" }, { opacity: .75, transform: "scaleX(1)" }], { delay: 20, duration: 260 });
    animate(surface.querySelector(".zhento-lower-third__frame--lower"), [{ opacity: 0, transform: "scaleX(0)" }, { opacity: .75, transform: "scaleX(1)" }], { delay: 55, duration: 290 });
    animate(surface.querySelector(".zhento-lower-third__signal"), [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .9, transform: "scaleX(1)", offset: .6 }, { opacity: .6, transform: "scaleX(1)" }], { duration: 400 });
    animate(surface.querySelector(".zhento-lower-third__header"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 110, duration: 170 });
    animate(surface.querySelector(".zhento-lower-third__body"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 210, duration: 190 });
  } else {
    animate(surface, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 320 });
    pulse.querySelectorAll(".zhento-lower-third__leading").forEach((line) => animate(line, [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 230 }));
    pulse.querySelectorAll(".zhento-lower-third__frame").forEach((line) => animate(line, [{ opacity: 0, transform: "scaleX(0)" }, { opacity: .75, transform: "scaleX(1)" }], { duration: 260 }));
    pulse.querySelectorAll(".zhento-lower-third__signal").forEach((line) => animate(line, [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .9, transform: "scaleX(1)", offset: .6 }, { opacity: .6, transform: "scaleX(1)" }], { duration: 320 }));
    animate(pulse.querySelector(".zhento-pulse__info-box"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 80, duration: 200 });
    animate(pulse.querySelector(".zhento-pulse__grid"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 130, duration: 190 });
  }
}
let daiionLoreContext = null;
let daiionVerifiedPhotoSnapshot = null;

function getDaiionTelemetryNumber(raw) {
  const value = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function isDaiionTelemetryCurrent(context) {
  return daiionLoreContext === context && context.key === "planet-stats" && getRouteFromUrl().name === "wrestling";
}

function paintDaiionTelemetryCounts(context, progress = 1) {
  context.telemetryNodes ||= [...context.surface.querySelectorAll("[data-daiion-telemetry-value]")];
  context.telemetryNodes.forEach((element) => {
    const total = context.telemetryValues[element.dataset.daiionTelemetryValue];
    const text = total === null ? "—" : Math.round(total * progress).toLocaleString("en-US");
    if (element.textContent !== text) element.textContent = text;
  });
}

function resolveDaiionTelemetryCounts(context) {
  cancelAnimationFrame(context.countFrame);
  const start = () => {
    if (!isDaiionTelemetryCurrent(context)) return;
    if (reducedMotion.matches) { paintDaiionTelemetryCounts(context); return; }
    const started = performance.now();
    const tick = (now) => {
      if (!isDaiionTelemetryCurrent(context)) return;
      const progress = Math.min(1, (now - started) / 900);
      paintDaiionTelemetryCounts(context, 1 - Math.pow(1 - progress, 3));
      context.countFrame = progress < 1 ? requestAnimationFrame(tick) : 0;
    };
    context.countFrame = requestAnimationFrame(tick);
  };
  // Numerical arrival follows the same visible Photos/world tiers as the donor.
  const tiers = context.surface.querySelectorAll(".zhento-telemetry__photos, .zhento-telemetry__world");
  Promise.all([...tiers].flatMap((element) => element.getAnimations().map((animation) => animation.finished.catch(() => {})))).then(start);
}

function renderDaiionTelemetry(context, payloads) {
  if (!isDaiionTelemetryCurrent(context)) return;
  const [shows, people, venues] = payloads;
  const photo = shows?.photoTotals;
  const reportedPhotos = getDaiionTelemetryNumber(photo?.photosTotal);
  const verified = reportedPhotos !== null && photo?.status === "complete" && photo?.complete === true;
  const stale = reportedPhotos !== null && photo?.status === "stale";
  if (verified || stale) daiionVerifiedPhotoSnapshot = { total: reportedPhotos, calculatedAt: photo.calculatedAt };
  const photos = verified || stale ? reportedPhotos : daiionVerifiedPhotoSnapshot?.total ?? null;
  const photoStale = photos !== null && !verified;
  context.telemetryValues = {
    photos,
    shows: getDaiionTelemetryNumber(shows?.totals?.showsTotal),
    matches: getDaiionTelemetryNumber(shows?.totals?.matchesTotal),
    people: getDaiionTelemetryNumber(people?.totalPeople),
    venues: getDaiionTelemetryNumber(venues?.total_venues),
  };
  const years = Array.isArray(shows?.byYear) ? shows.byYear.map((entry) => getDaiionTelemetryNumber(entry?.year)).filter((year) => year >= 1000 && year <= 9999) : [];
  context.surface.querySelector("[data-daiion-archive-span]").textContent = years.length ? `ARCHIVE SPAN // ${Math.min(...years)} — ${Math.max(...years)}` : "ARCHIVE SPAN // — — —";
  const available = Object.values(context.telemetryValues).filter((value) => value !== null).length;
  const state = !available ? "unavailable" : available < 5 || !years.length ? "partial" : photoStale ? "stale" : "live";
  const telemetry = context.surface.querySelector(".daiion-telemetry");
  telemetry.dataset.telemetryState = state;
  telemetry.setAttribute("aria-busy", "false");
  context.surface.querySelector("[data-daiion-telemetry-status]").textContent = state === "live" ? "Live archive data" : state === "stale" ? "Live archive data · photo snapshot stale" : state === "partial" ? "Some archive data is unavailable" : "Archive data unavailable";
  const photoStatus = context.surface.querySelector("[data-daiion-photo-status]");
  photoStatus.textContent = verified ? "Verified photo snapshot" : photoStale ? "Verified photo snapshot · stale" : photo?.complete === false ? "Photo total unavailable · incomplete snapshot" : "Photo total unavailable";
  photoStatus.dataset.photoState = verified ? "complete" : photoStale ? "stale" : "unavailable";
  resolveDaiionTelemetryCounts(context);
}

function requestDaiionTelemetry(context) {
  if (context.telemetryRequest) return context.telemetryRequest.promise;
  const controller = new AbortController();
  const request = { controller, promise: null };
  context.telemetryRequest = request;
  request.promise = Promise.allSettled(Object.values(daiionArchiveStatsEndpoints).map(endpoint =>
    fetchDaiionArchiveStats(endpoint, { signal: controller.signal })
  )).then(results => {
    if (!controller.signal.aborted) renderDaiionTelemetry(context, results.map(result => result.status === "fulfilled" ? result.value : null));
  }).finally(() => { if (context.telemetryRequest === request) context.telemetryRequest = null; });
  return request.promise;
}

function fitDaiionLoreBody() {
  const surface = portfolioWorldGateway?.querySelector(".daiion-lore");
  if (!surface || surface.hidden || !["lore", "origins", "planet-stats"].includes(surface.dataset.contextOwner)) return;
  const telemetry = surface.dataset.contextOwner === "planet-stats";
  const body = surface.querySelector(telemetry ? ".zhento-telemetry__body" : ".zhento-lower-third__body");
  const scrollTop = body.scrollTop;
  clearZhentoBodyScroll(surface);
  // Measure natural content once; all identity descendants count toward the reserved region.
  const panelRect = surface.getBoundingClientRect();
  const bodyRect = body.getBoundingClientRect();
  const blockers = [...portfolioWorldGateway.querySelectorAll("[data-daiion-information-selector], .daiion-title-reveal, .daiion-title-reveal__subtitle, .daiion-title-reveal__secondary, .daiion-title-reveal__lore")]
    .map((element) => element.getBoundingClientRect());
  let safeTop = (window.visualViewport?.offsetTop || 0) + 12;
  blockers.forEach((rect) => {
    if (rect.width && rect.height && rect.left < panelRect.right && rect.right > panelRect.left) safeTop = Math.max(safeTop, rect.bottom + 12);
  });
  if (telemetry) {
    surface.style.setProperty("--daiion-telemetry-max-height", `${Math.max(1, Math.floor(Math.min(576, panelRect.bottom - safeTop)))}px`);
    body.scrollTop = scrollTop;
    return;
  }
  const availableBody = Math.max(1, Math.floor(panelRect.bottom - safeTop - (panelRect.height - bodyRect.height)));
  if (bodyRect.height <= availableBody + 1) return;
  body.style.maxBlockSize = `${availableBody}px`;
  body.dataset.descriptionScroll = "true";
  body.tabIndex = 0;
  body.setAttribute("role", "region");
  body.setAttribute("aria-label", surface.dataset.contextOwner === "origins" ? "Origins of Wrestling description" : "Lore of Daiion story");
  body.scrollTop = scrollTop;
}

function cancelDaiionLoreContext(hide = true) {
  const context = daiionLoreContext;
  context?.animations.forEach((animation) => animation.cancel());
  if (context) {
    context.animations = [];
    cancelAnimationFrame(context.countFrame);
    context.countFrame = 0;
    if (!hide && context.telemetryValues) paintDaiionTelemetryCounts(context);
  }
  if (!hide) return;
  context?.telemetryRequest?.controller.abort();
  daiionLoreContext = null;
  const surface = context?.surface || portfolioWorldGateway?.querySelector(".daiion-lore");
  if (!surface) return;
  surface.hidden = true;
  surface.inert = true;
  surface.setAttribute("aria-hidden", "true");
  clearZhentoBodyScroll(surface);
  surface.querySelector(".zhento-lower-third__reading-zone").replaceChildren();
  delete surface.dataset.lowerThirdContent;
  surface.style.removeProperty("--daiion-telemetry-max-height");
}

function showDaiionLoreContext(surface) {
  const key = surface.dataset.contextOwner;
  if (daiionLoreContext?.surface === surface && daiionLoreContext.key === key) return;
  cancelDaiionLoreContext();
  const template = surface.querySelector(`[data-daiion-context-copy="${key}"]`);
  if (!template) return;
  surface.querySelector(".zhento-lower-third__reading-zone").replaceChildren(template.content.cloneNode(true));
  surface.dataset.lowerThirdContent = key;
  const context = { surface, key, animations: [] };
  daiionLoreContext = context;
  surface.hidden = false;
  surface.inert = false;
  surface.setAttribute("aria-hidden", "false");
  surface.setAttribute("aria-labelledby", key === "planet-stats" ? "daiion-telemetry-title" : "daiion-lore-title");
  if (key === "planet-stats") {
    const body = surface.querySelector(".zhento-telemetry__body");
    body.scrollTop = 0;
    void requestDaiionTelemetry(context);
  }
  fitDaiionLoreBody();
  document.fonts?.ready.then(() => { if (daiionLoreContext === context) fitDaiionLoreBody(); });
  if (reducedMotion.matches) return;
  const animate = (element, frames, timing) => {
    const animation = element.animate(frames, { easing: "cubic-bezier(.2,.74,.24,1)", fill: "both", ...timing });
    context.animations.push(animation);
    animation.finished.then(() => {
      animation.cancel();
      if (daiionLoreContext === context) context.animations = context.animations.filter((item) => item !== animation);
    }).catch(() => {});
  };
  if (key === "planet-stats") {
    animate(surface, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 480 });
    surface.querySelectorAll(":scope > .zhento-lower-third__leading, :scope > .zhento-lower-third__frame, :scope > .zhento-lower-third__signal").forEach((line) => animate(line, [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 320 }));
    ["header", "photos", "world", "archive", "footer"].forEach((part, index) => animate(surface.querySelector(`.zhento-telemetry__${part}`), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 80 + index * 50, duration: 200 }));
    return;
  }
    animate(surface, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 400 });
    animate(surface.querySelector(".zhento-lower-third__leading"), [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 270 });
    animate(surface.querySelector(".zhento-lower-third__frame--upper"), [{ opacity: 0, transform: "scaleX(0)" }, { opacity: .75, transform: "scaleX(1)" }], { delay: 20, duration: 260 });
    animate(surface.querySelector(".zhento-lower-third__frame--lower"), [{ opacity: 0, transform: "scaleX(0)" }, { opacity: .75, transform: "scaleX(1)" }], { delay: 55, duration: 290 });
    animate(surface.querySelector(".zhento-lower-third__signal"), [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .9, transform: "scaleX(1)", offset: .6 }, { opacity: .6, transform: "scaleX(1)" }], { duration: 400 });
    animate(surface.querySelector(".zhento-lower-third__header"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 110, duration: 170 });
    animate(surface.querySelector(".zhento-lower-third__body"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 210, duration: 190 });
}

let daiionSelectorMorph = null;

// Draegin owns presentation only; existing destination handlers still select and enter.
// Match Rhythm's 150ms BACK retirement / 180ms release without owning the clash.
let daiionDestinationDeparture = null;
function isDaiionDestinationDepartureActive() { return Boolean(daiionDestinationDeparture); }
function cancelDaiionDestinationDeparture(immediate = false) {
  const entry = daiionDestinationDeparture;
  if (!entry) return;
  entry.cancelled = true;
  window.clearTimeout(entry.timer);
  entry.frames.forEach(window.cancelAnimationFrame);
  shell.dataset.daiionDestinationDeparture = "settling";
  const finish = () => {
    if (daiionDestinationDeparture !== entry) return;
    daiionDestinationDeparture = null;
    shell.removeAttribute("data-daiion-destination-departure");
    if (!entry.gallery.hidden) entry.gallery.inert = entry.wasInert;
    updatePrototypeEngineReturnEmitter(getRouteFromUrl());
  };
  // Hold the cleared BACK through route/reset writes, then restore the correct route state.
  if (immediate) finish();
  else entry.frames.push(requestAnimationFrame(() => {
    entry.frames.push(requestAnimationFrame(finish));
  }));
}
function runDaiionDestinationDeparture(enter) {
  if (isWorldLandingInteractionBlocked("daiion") || daiionDestinationDeparture || getRouteFromUrl().name !== "wrestling") return;
  const gallery = portfolioWorldGateway?.querySelector(".daiion-gallery");
  if (!gallery || gallery.hidden) return;
  const entry = { gallery, wasInert: gallery.inert, frames: [], timer: 0, cancelled: false };
  daiionDestinationDeparture = entry;
  gallery.inert = true;
  shell.dataset.daiionDestinationDeparture = "accepted";
  updatePrototypeEngineReturnEmitter(getRouteFromUrl());
  const fades = prototypeEngineReturnControl?.querySelector(".prototype-engine-return-control__text")?.getAnimations()
    .filter((animation) => animation.animationName === "zhentoRhythmBackOut") || [];
  const release = async () => {
    await Promise.all(fades.map((animation) => animation.finished.catch(() => {})));
    if (daiionDestinationDeparture !== entry || entry.cancelled) return;
    if (getRouteFromUrl().name !== "wrestling") { cancelDaiionDestinationDeparture(); return; }
    try {
      // Let the protected convergence read its geometry before changing Shell styles.
      enter();
      if (daiionDestinationDeparture === entry && !entry.cancelled) shell.dataset.daiionDestinationDeparture = "released";
    } catch (error) { cancelDaiionDestinationDeparture(); throw error; }
  };
  if (reducedMotion.matches) {
    shell.dataset.daiionDestinationDeparture = "released";
    try { enter(); } catch (error) { cancelDaiionDestinationDeparture(true); throw error; }
  } else entry.timer = window.setTimeout(() => { void release(); }, 180);
}

let daiionGalleryAnimations = [];
function cancelDaiionGalleryReveal() {
  daiionGalleryAnimations.forEach((animation) => animation.cancel());
  daiionGalleryAnimations = [];
}
function animateDaiionGallery(element, frames, timing) {
  if (!element || reducedMotion.matches) return;
  const animation = element.animate(frames, { easing: "cubic-bezier(.2,.74,.24,1)", fill: "both", ...timing });
  daiionGalleryAnimations.push(animation);
  animation.finished.then(() => {
    animation.cancel();
    daiionGalleryAnimations = daiionGalleryAnimations.filter((item) => item !== animation);
  }).catch(() => {});
}
function prepareDaiionGallery(gallery) {
  gallery.querySelectorAll(".daiion-gallery__art").forEach((image) => {
    if (image.dataset.galleryPrepared) return;
    image.dataset.galleryPrepared = "true";
    const tile = image.closest(".daiion-gallery__tile");
    tile.dataset.artworkState = "pending";
    const settle = () => { tile.dataset.artworkState = image.naturalWidth > 0 ? "ready" : "unavailable"; };
    if (typeof image.decode === "function") image.decode().then(settle).catch(() => { tile.dataset.artworkState = "unavailable"; });
    else if (image.complete) settle();
    else {
      image.addEventListener("load", settle, { once: true });
      image.addEventListener("error", settle, { once: true });
    }
  });
  if (gallery.dataset.galleryBound) return;
  gallery.dataset.galleryBound = "true";
  gallery.addEventListener("click", (event) => {
    if (!event.target.closest(".daiion-gallery__tile") || gallery.hidden) return;
    // Selection has already been handled on the native button by state.js.
    cancelDaiionGalleryReveal();
    animateDaiionGallery(gallery.querySelector("[data-daiion-archive-focus]"), [{ opacity: .2 }, { opacity: 1 }], { duration: 240 });
  });
}
function revealDaiionGallery(gallery) {
  cancelDaiionGalleryReveal();
  animateDaiionGallery(gallery, [{ opacity: 0, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 320 });
  gallery.querySelectorAll(".zhento-lower-third__leading, .zhento-lower-third__frame, .zhento-lower-third__signal").forEach((line) => {
    animateDaiionGallery(line, [{ opacity: 0, transform: "scaleX(.04)" }, { opacity: .8, transform: "scaleX(1)" }], { duration: 260 });
  });
  animateDaiionGallery(gallery.querySelector(".daiion-gallery__info"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 80, duration: 200 });
  animateDaiionGallery(gallery.querySelector(".daiion-gallery__grid"), [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { delay: 130, duration: 190 });
}

function setDaiionInformationContext(key = "") {
  if (key && isWorldLandingInteractionBlocked("daiion")) return;
  const panel = portfolioWorldGateway?.querySelector("[data-daiion-information-selector]");
  if (!panel) return;
  const controls = [...panel.querySelectorAll("[data-daiion-information]")];
  const active = controls.some((control) => control.dataset.daiionInformation === key) ? key : "";
  panel.dataset.selectedInformation = active;
  panel.dataset.selectorMode = active ? "selected" : "fresh";
  controls.forEach((control) => {
    const selected = control.dataset.daiionInformation === active;
    control.hidden = Boolean(active) && !selected;
    control.inert = control.hidden;
    control.setAttribute("aria-pressed", String(selected));
    if (selected) control.setAttribute("aria-label", `${control.firstElementChild.textContent} — return to information menu`);
    else control.removeAttribute("aria-label");
  });
  const showDestinations = active === "draegin";
  const destination = portfolioWorldGateway.querySelector("[data-daiion-context-panel]");
  if (destination) {
    const wasHidden = destination.hidden;
    prepareDaiionGallery(destination);
    destination.hidden = !showDestinations;
    destination.inert = !showDestinations;
    destination.setAttribute("aria-hidden", String(!showDestinations));
    if (!showDestinations) {
      cancelDaiionGalleryReveal();
      const promotingCrusades = daiionPortalEntry?.promoting || (getRouteFromUrl().name === "wrestling-shows" &&
        typeof isDaiionCrusadesRoutePromotionReady === "function" && isDaiionCrusadesRoutePromotionReady(shell));
      if (isDaiionDestinationDepartureActive() && shell.classList.contains("is-daiion-crusades-converging") &&
          !promotingCrusades && typeof resetDaiionCrusadesConvergencePrototype === "function") {
        resetDaiionCrusadesConvergencePrototype();
      } else cancelDaiionDestinationDeparture();
    }
    else if (wasHidden) revealDaiionGallery(destination);
  }
  const detail = portfolioWorldGateway.querySelector("[data-daiion-context-detail]");
  if (detail) {
    detail.hidden = !showDestinations;
    detail.inert = !showDestinations;
  }
  const cue = portfolioWorldGateway.querySelector("[data-daiion-context-cue]");
  if (cue) cue.dataset.contextActive = String(showDestinations);
  const host = portfolioWorldGateway.querySelector("[data-daiion-context-host]");
  if (host) {
    host.dataset.contextOwner = active;
    if (active === "lore" || active === "origins" || active === "planet-stats") showDaiionLoreContext(host);
    else cancelDaiionLoreContext();
  }
}

function cancelDaiionSelectorMorph() {
  const morph = daiionSelectorMorph;
  if (!morph) return;
  daiionSelectorMorph = null;
  morph.animations.forEach((animation) => animation.cancel());
  morph.panel.inert = false;
  delete morph.panel.dataset.selectorMoving;
}

async function changeDaiionInformationContext(control) {
  if (isWorldLandingInteractionBlocked("daiion") || getRouteFromUrl().name !== "wrestling" || daiionSelectorMorph) return;
  const panel = control.closest("[data-daiion-information-selector]");
  const selected = panel.dataset.selectedInformation;
  if (selected && selected !== control.dataset.daiionInformation) return;
  const key = selected ? "" : control.dataset.daiionInformation;
  const startHeight = panel.getBoundingClientRect().height;
  const startTop = control.getBoundingClientRect().top;
  setDaiionInformationContext(key);
  if (reducedMotion.matches) return;
  const endHeight = panel.getBoundingClientRect().height;
  const endTop = control.getBoundingClientRect().top;
  const timing = { duration: 220, easing: "cubic-bezier(.2,.74,.24,1)", fill: "both" };
  const morph = { panel, animations: [
    panel.animate([{ height: `${startHeight}px` }, { height: `${endHeight}px` }], timing),
    control.animate([{ transform: `translateY(${startTop - endTop}px)` }, { transform: "translateY(0)" }], timing),
  ] };
  daiionSelectorMorph = morph;
  panel.inert = true;
  panel.dataset.selectorMoving = "true";
  await Promise.all(morph.animations.map((animation) => animation.finished.catch(() => {})));
  if (daiionSelectorMorph !== morph) return;
  cancelDaiionSelectorMorph();
  if (getRouteFromUrl().name === "wrestling") control.focus({ preventScroll: true });
}

function resetDaiionInformationSelector() {
  cancelDaiionSelectorMorph();
  if (getRouteFromUrl().name === "wrestling") portfolioWorldGateway?.setAttribute("aria-hidden", "false");
  const panel = portfolioWorldGateway?.querySelector("[data-daiion-information-selector]");
  if (!panel) return;
  if (!panel.dataset.informationBound) {
    panel.dataset.informationBound = "true";
    panel.querySelectorAll("[data-daiion-information]").forEach((control) => {
      control.addEventListener("click", () => { void changeDaiionInformationContext(control); });
    });
  }
  setDaiionInformationContext();
}

let zhentoSelectorMorph = null;

function cancelZhentoSelectorMorph(complete = false) {
  const morph = zhentoSelectorMorph;
  if (!morph) return;
  zhentoSelectorMorph = null;
  morph.animations.forEach((animation) => animation.cancel());
  morph.setMode(complete ? morph.key : "");
  morph.panel.inert = false;
  delete morph.panel.dataset.selectorMoving;
  if (complete && getRouteFromUrl().name === "music") {
    morph.control.focus({ preventScroll: true });
    showZhentoInformationContext(morph.landing, morph.key);
  }
}

function resetZhentoInformationSelector(landing) {
  const panel = landing.querySelector("[data-music-landing-stats]");
  const toggle = landing.querySelector("[data-zhento-stats-toggle]");
  const body = landing.querySelector("#zhento-stats-body");
  if (!panel || !toggle || !body) return;
  const controls = [...panel.querySelectorAll("[data-zhento-information]")];
  const rowFor = (control) => control.closest(".zhento-stats__title") || control;
  const setMode = (key) => {
    panel.dataset.selectedInformation = key;
    panel.dataset.selectorMode = key ? "selected" : "fresh";
    controls.forEach((control) => {
      const selected = control.dataset.zhentoInformation === key;
      const hidden = Boolean(key) && !selected;
      rowFor(control).hidden = hidden;
      control.inert = hidden;
      control.setAttribute("aria-pressed", String(selected));
      if (selected) {
        const label = (control.querySelector(".zhento-info-label")?.textContent || "Planet Stats").trim();
        control.setAttribute("aria-label", `${label} — return to information menu`);
      } else {
        control.removeAttribute("aria-label");
      }
    });
    const expanded = key === "planet-stats";
    toggle.setAttribute("aria-expanded", String(expanded));

  };
  const changeMode = async (control, key) => {
    panel.dataset.selectorUsed = "true";
    cancelZhentoInformationContext();
    if (!key) clearZhentoPillarSelection(landing);
    if (reducedMotion.matches) {
      setMode(key);
      showZhentoInformationContext(landing, key);
      return;
    }
    const startHeight = panel.getBoundingClientRect().height;
    const startRow = control.getBoundingClientRect();
    const morph = { landing, panel, control, key, setMode, animations: [] };
    zhentoSelectorMorph = morph;
    panel.dataset.selectorMoving = "true";
    panel.inert = true;
    const animate = (element, frames, timing) => {
      const animation = element.animate(frames, { duration: 220, easing: "cubic-bezier(.2,.74,.24,1)", fill: "both", ...timing });
      morph.animations.push(animation);
      return animation.finished.catch(() => {});
    };
    if (key) {
      control.setAttribute("aria-pressed", "true");
      await Promise.all(controls.filter((item) => item !== control).map((item) => animate(item, [{ opacity: 1, transform: "scaleY(1)" }, { opacity: 0, transform: "scaleY(.92)" }], { duration: 60 })));
      if (zhentoSelectorMorph !== morph) return;
    }
    setMode(key);
    const endHeight = panel.getBoundingClientRect().height;
    const endRow = control.getBoundingClientRect();
    const duration = key ? 140 : 220;
    const settles = [
      animate(panel, [{ height: `${startHeight}px` }, { height: `${endHeight}px` }], { duration }),
      animate(control, [{ transform: `translateY(${startRow.top - endRow.top}px)` }, { transform: "translateY(0)" }], { duration }),
    ];
    if (!key) {
      controls.filter((item) => item !== control).forEach((item) => {
        settles.push(animate(item, [{ opacity: 0 }, { opacity: 1 }], { delay: 60, duration: 160 }));
      });
    }
    await Promise.all(settles);
    if (zhentoSelectorMorph === morph) cancelZhentoSelectorMorph(true);
  };
  controls.forEach((control) => {
    if (control.dataset.bound) return;
    control.dataset.bound = "true";
    control.addEventListener("click", () => {
      if (isWorldLandingInteractionBlocked("zhento") || getRouteFromUrl().name !== "music" || zhentoRhythmEntry || zhentoSelectorMorph) return;
      const selected = panel.dataset.selectedInformation;
      if (selected && selected !== control.dataset.zhentoInformation) return;
      void changeMode(control, selected ? "" : control.dataset.zhentoInformation);
    });
  });
  cancelZhentoSelectorMorph();
  cancelZhentoInformationContext();
  delete panel.dataset.selectorUsed;
  setMode("");
}
// Prepare each existing image once, independently of whether the Pulse view is open.
function prepareZhentoPillarArtwork(landing) {
  landing.querySelectorAll(".zhento-pillar-tile__art").forEach((image) => {
    if (image.dataset.pillarPrepared) return;
    image.dataset.pillarPrepared = "true";
    const tile = image.closest(".zhento-pillar-tile");
    tile.dataset.artworkState = "pending";
    const settle = (ready) => { tile.dataset.artworkState = ready ? "ready" : "unavailable"; };
    if (typeof image.decode === "function") {
      image.decode().then(() => settle(image.naturalWidth > 0)).catch(() => settle(false));
    } else if (image.complete) {
      settle(image.naturalWidth > 0);
    } else {
      image.addEventListener("load", () => settle(true), { once: true });
      image.addEventListener("error", () => settle(false), { once: true });
    }
  });
}

function resetZhentoLandingSelection() {
  const landing = document.querySelector("[data-zhento-landing]");
  if (!landing) return;
  prepareZhentoPillarArtwork(landing);
  resetZhentoInformationSelector(landing);
  const artwork = landing.querySelector(".zhento-landing__artwork");
  if (artwork && !artwork.querySelector(".zhento-atmosphere")) {
    const atmosphere = document.createElement("div");
    atmosphere.className = "zhento-atmosphere";
    atmosphere.setAttribute("aria-hidden", "true");
    atmosphere.innerHTML = '<div class="zhento-atmosphere__heartbeat"></div><div class="zhento-atmosphere__wake"></div>'
      + Array.from({ length: 10 }, () => '<i class="zhento-atmosphere__mote"></i>').join("");
    artwork.append(atmosphere);
  }
  clearZhentoPillarSelection(landing);
  const enter = landing.querySelector(".zhento-pulse .zhento-enter");
  enter.disabled = true;
  enter.setAttribute("aria-label", "Enter the Archive - not available yet");
  if (!enter.dataset.zhentoEntryBound) {
    enter.dataset.zhentoEntryBound = "true";
    enter.addEventListener("click", startZhentoRhythmEntry);
  }
  landing.querySelectorAll("[data-zhento-destination]").forEach((button) => {
    if (button.dataset.zhentoBound) return;
    button.dataset.zhentoBound = "true";
    button.addEventListener("click", () => {
      if (isWorldLandingInteractionBlocked("zhento") || getRouteFromUrl().name !== "music" || zhentoRhythmEntry) return;
      const key = button.dataset.zhentoDestination;
      // Hidden activation remains the shared-resume adapter; visible activation toggles.
      if (landing.dataset.informationContext === "pulse") {
        void morphZhentoPulse(landing, landing.dataset.selectedDestination === key ? "" : key);
      } else {
        selectZhentoPillar(landing, key);
      }
    });
  });
}

// A same-world record opening. Shell owns the lifecycle; Music only supplies the selected row.
let bandRecordOpening = null;

function cancelBandRecordOpening({ preserveIdentity = false } = {}) {
  const opening = bandRecordOpening;
  if (!opening) return;
  bandRecordOpening = null;
  opening.timers.forEach(clearTimeout);
  opening.animations.forEach(animation => animation.cancel());
  opening.shared.forEach(node => node.remove());
  if (!preserveIdentity) {
    opening.hud?.removeAttribute('data-band-identity-transfer');
    opening.hud?.style.removeProperty('transform');
  }
  opening.source.removeAttribute('data-record-anchor');
  shell.removeAttribute('data-band-record-opening');
  bandDetailViewport.removeAttribute('data-band-record-stage');
  bandDetailViewport.removeAttribute('data-band-record-shared');
  const route = getRouteFromUrl();
  const detail = route.name === 'band-detail';
  bandDetailViewport.hidden = !detail;
  bandDetailViewport.inert = !detail;
  rhythmViewport.inert = route.name !== 'music-bands';
  musicBandsIndex.inert = route.name !== 'music-bands';
  bandDetail.inert = !detail;
  bandDetail.setAttribute('aria-hidden', String(!detail));
  updatePrototypeEngineReturnEmitter(route);
}

function finishBandRecordOpeningImmediately() {
  const opening = bandRecordOpening;
  if (!opening) return;
  try {
    if (!opening.promoted) promoteBandRecordOpening(opening);
  } finally {
    cancelBandRecordOpening();
  }
}

function promoteBandRecordOpening(opening) {
  if (bandRecordOpening !== opening || opening.promoted) return;
  opening.promoting = true;
  try {
    navigateToRoute(getBandRouteUrl(opening.bandId), { ...opening.options, shouldResetScroll: false });
    opening.promoted = true;
  } finally {
    opening.promoting = false;
  }
}

function beginBandRecordOpening(band, source, options) {
  if (bandRecordOpening) return true;
  if (reducedMotion.matches || getRouteFromUrl().name !== 'music-bands' || !source?.isConnected ||
      typeof source.animate !== 'function') return false;
  const sourceRect = source.getBoundingClientRect();
  if (!sourceRect.width || !sourceRect.height) return false;
  finishRhythmArrival();
  const opening = { bandId: getBandId(band), source, options, animations: [], shared: [], timers: [], prepared: false, promoted: false, promoting: false };
  bandRecordOpening = opening;
  const play = (node, frames, timing) => {
    const animation = node.animate(frames, { easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'both', ...timing });
    opening.animations.push(animation);
    return animation;
  };
  const run = async () => {
    source.setAttribute('data-record-anchor', '');
    shell.dataset.bandRecordOpening = 'lock';
    rhythmViewport.inert = true;
    musicBandsIndex.inert = true;
    updatePrototypeEngineReturnEmitter();
    // Prepare once from the already loaded Band, without changing route or index ownership.
    bandDetailViewport.dataset.bandRecordStage = 'prepared';
    showBandDetail(band, { prepareRecordOpening: true });
    bandDetail.setAttribute('aria-hidden', 'false');
    bandDetailViewport.hidden = false;
    bandDetailViewport.inert = true;
    bandDetailContent.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const title = source.querySelector('.rhythm-source-title');
    const hud = bandDetailName.closest('.band-identity-hud');
    if (!title || !hud) throw new Error('Band identity unavailable');
    opening.hud = hud;
    opening.prepared = true;
    const lock = play(source, [{ outlineColor: 'rgba(190,150,255,0)' }, { outlineColor: 'rgba(211,185,255,.9)', offset: .5 }, { outlineColor: 'rgba(190,150,255,.25)' }], { duration: 260 });
    await lock.finished;
    if (bandRecordOpening !== opening) return;
    const paintedTitle = node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    };
    const start = paintedTitle(title), placement = measureBandIdentityPlacement(hud);
    if (!placement || placement.scale < 1 || !start.width || !start.height) throw new Error('Band identity geometry unavailable');
    hud.style.transform = placement.transform;
    hud.dataset.bandIdentityTransfer = 'moving';
    const end = paintedTitle(bandDetailName);
    if (!end.width || !end.height) throw new Error('Band title geometry unavailable');
    const scale = Math.min(start.width / end.width, start.height / end.height);
    const dx = (start.left + start.width / 2 - end.left - end.width / 2) / placement.scale;
    const dy = (start.top + start.height / 2 - end.top - end.height / 2) / placement.scale;
    bandDetailViewport.dataset.bandRecordStage = 'morph';
    shell.dataset.bandRecordOpening = 'morph';
    // Transfer the permanent title itself. No cloned names, artwork, or selection labels.
    const morph = play(bandDetailName, [
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      { transform: 'none' },
    ], { duration: 560 });
    play(rhythmViewport.querySelector('.rhythm-pillar'), [{ opacity: 1 }, { opacity: 0 }], { duration: 560 });
    const sonic = document.createElement('div');
    sonic.className = 'shell-band-record-sonic';
    sonic.setAttribute('aria-hidden', 'true');
    const width = Math.min(end.width + 48, placement.rect.width * placement.scale);
    Object.assign(sonic.style, { left: `${end.left + end.width / 2 - width / 2}px`, top: `${end.bottom + 10}px`, width: `${width}px` });
    shell.append(sonic);
    opening.shared.push(sonic);
    play(sonic, [
      { opacity: 0, transform: `translate(${dx * placement.scale}px, ${dy * placement.scale}px) scaleX(.2)` },
      { opacity: .65, offset: .3 },
      { opacity: .35, offset: .78 },
      { opacity: 0, transform: 'none' },
    ], { duration: 560 });
    opening.timers.push(setTimeout(() => promoteBandRecordOpening(opening), 490));
    await morph.finished;
    if (bandRecordOpening !== opening) return;
    promoteBandRecordOpening(opening);
    // Keep the arriving name readable while the unchanged B3 frame assembles around it.
    hud.dataset.bandIdentityTransfer = 'arrived';
    cancelBandRecordOpening({ preserveIdentity: true });
    bandDetailName.setAttribute('tabindex', '-1');
    bandDetailName.focus({ preventScroll: true });
    bandDetailName.removeAttribute('tabindex');
  };
  run().catch(() => {
    if (bandRecordOpening === opening) finishBandRecordOpeningImmediately();
  });
  return true;
}
window.addEventListener('resize', finishBandRecordOpeningImmediately);
window.addEventListener('pagehide', cancelBandRecordOpening);
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) finishBandRecordOpeningImmediately(); });

// Shows reuses its existing archive node; the Shell owns its mounted location.
const synchronicityViewport = document.querySelector('[data-synchronicity-viewport]');
const synchronicityArchiveContent = synchronicityViewport.querySelector('[data-synchronicity-archive-content]');
const musicActivityHome = document.createComment('Music activity return position');
musicActivityPanel.before(musicActivityHome);
const musicShowDetailHome = document.createComment('Show detail return position');
showDetail.before(musicShowDetailHome);

function syncRhythmPresentationOwnership(route, options = {}) {
  const active = route.name === 'music-bands';
  const detail = route.name === 'band-detail';
  const setDossier = route.name === 'set-detail';
  // Presentation ownership only: Individual Sets retain their existing route/restoration policy.
  const currentFoundation = isCurrentV3Route(route) || setDossier;
  if (!setDossier && musicNexusShell.parentElement === setDossierViewport) {
    document.getElementById('music-presentation-template').content.append(musicNexusShell);
  }
  const shows = route.name === 'music-shows', showPage = route.name === 'show-detail';
  if (showPage) {
    synchronicityViewport.dataset.canonicalShow = "";
    synchronicityArchiveDrawer?.releaseSelection();
    if (showDetail.parentElement !== synchronicityViewport) synchronicityViewport.append(showDetail);
    synchronicityMemoriesSession?.setPaused(true);
  } else {
    clearCanonicalMusicShowDetail(); delete synchronicityViewport.dataset.canonicalShow;
    if (showDetail.parentElement === synchronicityViewport) musicShowDetailHome.before(showDetail);
    if (shows) {
      synchronicityArchiveDrawer?.releaseSelection();
      if (synchronicityArchiveDrawer) synchronicityArchiveDrawer.canonicalOrigin = null;
      synchronicityMemoriesSession?.setPaused(false);
    }
  }
  if (shows) {
    if (musicActivityPanel.parentElement !== synchronicityArchiveContent) synchronicityArchiveContent.append(musicActivityPanel);
  } else {
    clearTimeout(musicShowsSearchRenderTimer);
    if (synchronicityViewport.contains(musicActivityPanel)) musicActivityHome.before(musicActivityPanel);
  }
  synchronicityViewport.hidden = !(shows || showPage);
  synchronicityViewport.inert = !(shows || showPage);
  const entering = active && (rhythmViewport.hidden || !rhythmViewport.hasAttribute('data-rhythm-arrival'));
  if (!active) finishRhythmArrival();
  else if (entering) prepareRhythmArrival(Boolean(options.historyState || options.navigationDirection === 'back'));
  for (const [id, node] of [['home-presentation-template', homeFrame], ['music-presentation-template', musicNexusShell], ['shell-rail-template', bottomRail]]) {
    const template = document.getElementById(id);
    const parked = currentFoundation && !(id === 'music-presentation-template' && ['music','set-detail','wrestling-match-detail-photo'].includes(route.name));
    if (parked && node?.isConnected) template.content.append(node);
    else if (!parked && template.content.childElementCount) template.before(template.content);
  }
  // Retain the existing content, state panels and shared lightbox with their bound handlers.
  if (setDossier && musicNexusShell.parentElement !== setDossierViewport) setDossierViewport.append(musicNexusShell);
  setDossierViewport.hidden = !setDossier;
  setDossierViewport.inert = !setDossier;
  rhythmViewport.hidden = !active;
  rhythmViewport.inert = !active;
  bandDetailViewport.hidden = !detail;
  bandDetailViewport.inert = !detail || Boolean(bandRecordOpening);
  if (!active) { musicBandsIndex.setAttribute('aria-hidden','true'); }
}
function showRhythmPillar({ detail = false } = {}) {
  clearPortfolioArrivalState(); clearPortfolioOrientationState(); clearPortfolioDirectArrivalState();
  shell.classList.remove('is-placeholder-view','is-music-nexus-view','is-ring-archive-view','is-wrestling-people-view','is-wrestling-person-detail-view','is-wrestling-shows-view','is-wrestling-show-detail-view','is-wrestling-match-gallery-view','is-wrestling-lightbox-view','is-about-view','is-calendar-view','is-contact-view');
  shell.classList.add('has-entered-hub','is-module-view');
  homeFrame?.setAttribute('aria-hidden','true');
  portfolioHub.setAttribute('aria-hidden','false'); portfolioHub.removeAttribute('inert');
  for (const host of [modulePlaceholder,ringArchiveShell,aboutShell,calendarShell,contactShell]) { host?.setAttribute('aria-hidden','true'); host?.setAttribute('inert',''); }
  setWrestlingShowsHidden(true); setWrestlingPeopleHidden(true); setWrestlingPersonDetailHidden(true); setWrestlingVenuesHidden(true); setWrestlingShowDetailHidden(true); setWrestlingMatchGalleryHidden(true); setWrestlingLightboxHidden(true);
  musicBandsIndex.setAttribute('aria-hidden', String(detail)); musicBandsIndex.inert = detail;
  setHubChromeHidden(true); setActiveGlobalNav('music');
  if (detail) {
    setPortfolioEngineHudCurrentView(getBandDetailEngineTitle(getRouteFromUrl().bandId));
    return;
  }
  setPortfolioEngineHudCurrentView('Pillar of Rhythm');
  syncBandsIndex(); requestMusicBandsIndexData();
  // The warp owns visibility until cleanup. Direct entries begin after this mount resolves.
  requestAnimationFrame(() => startRhythmArrival());
}

function showMusicShowsViewport({ detail = false } = {}) {
  clearPortfolioArrivalState(); clearPortfolioOrientationState(); clearPortfolioDirectArrivalState();
  shell.classList.remove('is-placeholder-view','is-music-nexus-view','is-ring-archive-view','is-wrestling-people-view','is-wrestling-person-detail-view','is-wrestling-shows-view','is-wrestling-show-detail-view','is-wrestling-match-gallery-view','is-wrestling-lightbox-view','is-about-view','is-calendar-view','is-contact-view');
  shell.classList.add('has-entered-hub','is-module-view');
  homeFrame?.setAttribute('aria-hidden','true');
  portfolioHub.setAttribute('aria-hidden','false'); portfolioHub.removeAttribute('inert');
  for (const host of [modulePlaceholder,musicNexusShell,ringArchiveShell,aboutShell,calendarShell,contactShell]) { host?.setAttribute('aria-hidden','true'); host?.setAttribute('inert',''); }
  setWrestlingShowsHidden(true); setWrestlingPeopleHidden(true); setWrestlingPersonDetailHidden(true); setWrestlingVenuesHidden(true); setWrestlingShowDetailHidden(true); setWrestlingMatchGalleryHidden(true); setWrestlingLightboxHidden(true);
  if (!detail) setMusicNexusContext('shows', false, false);
  setHubChromeHidden(true); setActiveGlobalNav('music');
  setPortfolioEngineHudCurrentView('Pillar of Synchronicity');
}

function showMusicNexus(options = {}) {
  if (!options.fromPortfolioTransport) {
    if (daiionGatewayTransition?.worldName === "soundtrack") clearPortfolioGatewayState();
    // Clear after owned cleanup so a normal mount cannot inherit this entry's settled-intro marker.
    delete shell?.dataset.musicTransportEntry;
  }
  if (!shell || !portfolioHub || !musicNexusShell) {
    return;
  }
  if (!options.fromPortfolioTransport) clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  clearPortfolioDirectArrivalState();
  shell.classList.remove("is-placeholder-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-music-nexus-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  musicNexusShell.setAttribute("aria-hidden", "false");
  musicNexusShell.removeAttribute("inert");
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  const initialSection = options.initialSection || "landing";
  if (initialSection === "landing") setDocumentTitle("Zhento/Music Archive - Voodoo Media");
  if (initialSection === "landing" && typeof showMusicNexusLanding === "function") {
    if (!options.fromPortfolioTransport) {
      resetZhentoLandingSelection();
      showMusicNexusLanding({ shouldScroll: false });
    }
    requestMusicLandingStats();
    setPortfolioEngineHudCurrentView("Outskirts of Zhento");
  } else {
    setMusicNexusContext(initialSection, false, false);
    if (initialSection === "bands") {
      showBandsIndexView({ shouldScroll: false, shouldUpdateRail: false });
    }
  }
  setCurrentView(options.currentView || (initialSection === "landing" ? "Zhento" : "Music Nexus"));
  setActiveGlobalNav(options.globalNavTarget || "music", { preservePresentation: Boolean(options.fromPortfolioTransport) });
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

const DAIION_LANDING_ARTWORK_TIMEOUT_MS = 10000;
let daiionLandingArtwork = null;
let interruptedDaiionLandingArtwork = false;

function releaseDaiionLandingBootMask(entry) {
  if (!entry?.bootMasked) return;
  entry.bootMasked = false;
  document.documentElement.removeAttribute("data-v3-daiion-boot");
  document.documentElement.removeAttribute("data-v3-booting");
  document.body.inert = entry.wasBodyInert;
}

function cancelDaiionLandingArtwork() {
  const entry = daiionLandingArtwork;
  if (!entry) return;
  daiionLandingArtwork = null;
  clearTimeout(entry.timer);
  releaseDaiionLandingBootMask(entry);
  entry.surface.remove();
  portfolioWorldGateway.inert = entry.wasInert;
  if (entry.wasHidden === null) portfolioWorldGateway.removeAttribute("aria-hidden");
  else portfolioWorldGateway.setAttribute("aria-hidden", entry.wasHidden);
  delete shell.dataset.daiionArtwork;
}

function prepareDaiionLandingReveal() {
  cancelDaiionLandingArtwork();
  const surface = document.createElement("section");
  surface.className = "daiion-artwork-recovery";
  surface.hidden = true;
  surface.setAttribute("aria-labelledby", "daiion-artwork-title");
  surface.innerHTML = `<div class="daiion-artwork-recovery__panel">
    <h1 id="daiion-artwork-title">Daïion</h1>
    <p role="status" aria-live="polite"></p>
    <button type="button" hidden>Retry</button>
  </div>`;
  const entry = { surface, context: v3RouteContext, timer: 0, failed: false,
    bootMasked: true, wasBodyInert: document.body.inert,
    wasInert: portfolioWorldGateway.inert, wasHidden: portfolioWorldGateway.getAttribute("aria-hidden") };
  daiionLandingArtwork = entry;
  // Retain the existing boot mask until decode, including Retry and uncached returns.
  document.documentElement.setAttribute("data-v3-daiion-boot", "");
  document.documentElement.setAttribute("data-v3-booting", "");
  document.body.inert = true;
  shell.dataset.daiionArtwork = "loading";
  portfolioWorldGateway.inert = true;
  portfolioWorldGateway.setAttribute("aria-hidden", "true");
  shell.append(surface);
  const current = () => daiionLandingArtwork === entry && v3RouteContext === entry.context
    && getRouteFromUrl().name === "wrestling";
  const retry = surface.querySelector("button");
  const fail = () => {
    if (!current() || entry.failed) return;
    entry.failed = true;
    clearTimeout(entry.timer);
    // Retire this stalled request so Retry cannot inherit its unresolved decode.
    if (!entry.artwork.ready && daiionGatewayArtworkReady.get("battleground") === entry.artwork) {
      daiionGatewayArtworkReady.delete("battleground");
      entry.artwork.image.removeAttribute("src");
    }
    shell.dataset.daiionArtwork = "failed";
    surface.querySelector("p").textContent = "The environment couldn’t load. Please try again, or use Back to return to Portfolio.";
    surface.hidden = false;
    retry.hidden = false;
    releaseDaiionLandingBootMask(entry);
    if (document.activeElement === document.body || surface.contains(document.activeElement)) retry.focus();
  };
  retry.addEventListener("click", () => {
    if (!current() || !entry.failed) return;
    retry.disabled = true;
    prepareDaiionLandingReveal();
  });
  // A deadline offers recovery only; it never grants artwork readiness.
  entry.timer = setTimeout(fail, DAIION_LANDING_ARTWORK_TIMEOUT_MS);
  const artworkReady = prepareDaiionGatewayArtwork("battleground");
  entry.artwork = daiionGatewayArtworkReady.get("battleground");
  artworkReady.then((ready) => {
    if (!current() || entry.failed) return;
    if (!ready) { fail(); return; }
    const restoreFocus = surface.contains(document.activeElement);
    // Already-decoded promises settle before paint on warm returns; no extra hold.
    applyPortfolioGatewayWorldBackground("battleground");
    cancelDaiionLandingArtwork();
    shell.classList.add("is-portfolio-world-arrived");
    syncAmbientMotion();
    if (typeof initDaiionArchiveStatsPanel === "function") {
      initDaiionArchiveStatsPanel({ animationStartedAt: performance.now() });
    }
    if (restoreFocus) prototypeEngineReturnControl?.focus({ preventScroll: true });
  });
}

function showBattlegroundGatewayArrivalSurface() {
  if (!shell || !portfolioWorldGateway) {
    showPortfolioHubView();
    return;
  }

  cancelDaiionGatewayTransition();
  resetDaiionArchivePresentation();
  shell.classList.remove("is-portfolio-world-arrived");
  clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  clearPortfolioDirectArrivalState();
  clearPortfolioGatewayPhaseTimer();
  clearPortfolioGatewayRouteHandoffTimer();
  clearPortfolioGatewayWorldBackground();
  applyPortfolioGatewaySettledFrame();
  applyPortfolioShellRouteContext();
  updatePrototypeEngineReturnEmitter(getRouteFromUrl());
  shell.classList.remove("is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "has-portfolio-entry-constellation", "is-portfolio-world-gateway-active");
  shell.dataset.portfolioGatewayWorld = "battleground";
  shell.dataset.portfolioGatewayRoute = getPortfolioGatewayRoute("battleground");
  shell.dataset.portfolioGatewayState = "filling-screen";
  shell.dataset.portfolioGatewayHandoff = "complete";
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  if (portfolioHub) {
    portfolioHub.setAttribute("aria-hidden", "false");
    portfolioHub.removeAttribute("inert");
  }
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (typeof resetDaiionDestinationSelection === "function") {
    resetDaiionDestinationSelection();
  }
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  setPortfolioActiveWorld("battleground");
  setCurrentView("Outskirts of Daiion");
  setPortfolioEngineHudCurrentView("Outskirts of Daiion");
  setDocumentTitle("The Battleground - Voodoo Media V3.0.01");
  resetDaiionInformationSelector();
  syncPortfolioGatewayTriggerState();
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
  prepareDaiionLandingReveal();
}

function showRingArchive() {
  if (!shell || !portfolioHub || !ringArchiveShell) {
    return;
  }
  clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  clearPortfolioDirectArrivalState();
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-ring-archive-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  ringArchiveShell.setAttribute("aria-hidden", "false");
  ringArchiveShell.removeAttribute("inert");
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  setCurrentView("Ring Archive");
  setActiveGlobalNav("wrestling");
  requestRingArchiveStats();
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingPeopleIndex() {
  if (!shell || !portfolioHub || !wrestlingPeopleShell) {
    return;
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-people-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(false);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof renderWrestlingPeopleIndex === "function") {
    renderWrestlingPeopleIndex();
  }
  if (typeof wrestlingPeopleShell.scrollTo === "function") {
    wrestlingPeopleShell.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  setCurrentView("Wrestling People");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingPersonDetail(personId) {
  if (!shell || !portfolioHub || !wrestlingPersonDetailShell) {
    return;
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-person-detail-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(false);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof renderWrestlingPersonDetailRoute === "function") {
    renderWrestlingPersonDetailRoute(personId);
  }
  if (typeof wrestlingPersonDetailShell.scrollTo === "function") {
    wrestlingPersonDetailShell.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  setCurrentView("Person Detail");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingVenuesIndex() {
  if (!shell || !portfolioHub || !wrestlingVenuesShell) {
    return;
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-venues-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(false);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof renderWrestlingVenuesIndex === "function") {
    renderWrestlingVenuesIndex();
  }
  if (typeof wrestlingVenuesShell.scrollTo === "function") {
    wrestlingVenuesShell.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  setCurrentView("Wrestling Venues");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingVenueDetail(venueId) {
  if (!shell || !portfolioHub || !wrestlingVenueDetailShell) {
    return;
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-venues-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-venue-detail-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingVenueDetailHidden(false);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof renderWrestlingVenueDetailRoute === "function") {
    renderWrestlingVenueDetailRoute(venueId);
  }
  if (typeof wrestlingVenueDetailShell.scrollTo === "function") {
    wrestlingVenueDetailShell.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  setCurrentView("Venue Detail");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingShowsIndex(options = {}) {
  if (!shell || !portfolioHub || !wrestlingShowsShell) {
    return;
  }
  primeWrestlingShowsRouteSurface();
  const isHallOfCrusadesVariant = options.showsVariant === "hall-of-crusades";
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-shows-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(false);
  if (isHallOfCrusadesVariant) {
    wrestlingShowsShell.dataset.wrestlingShowsVariant = "hall-of-crusades";
  } else {
    wrestlingShowsShell.removeAttribute("data-wrestling-shows-variant");
  }
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (typeof renderWrestlingShowsArchive === "function") {
    renderWrestlingShowsArchive();
  }
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  setDocumentTitle("The Campaign Archive - Voodoo Media V3.0.01");
  if (isHallOfCrusadesVariant) {
    setPortfolioActiveWorld("battleground");
    setCurrentView(HALL_ENGINE_TITLE_PRIMARY);
    setPortfolioEngineHudCurrentView(HALL_ENGINE_TITLE_PRIMARY);
    window.requestAnimationFrame(startHallEngineTitleMorph);
  } else {
    clearHallEngineTitleMorph();
    setCurrentView("Event Archive");
  }
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function getWrestlingShowDetailCampaignName(showId = "") {
  const resolvedTitle = typeof getWrestlingShowDetailEngineTitle === "function"
    ? getWrestlingShowDetailEngineTitle(showId)
    : "";
  const renderedTitle = document.querySelector("#wrestling-show-detail-title")?.textContent?.trim() || "";
  return (resolvedTitle && resolvedTitle !== showId ? resolvedTitle : "") || renderedTitle;
}

function setWrestlingShowDetailDocumentTitle(showId = "") {
  const showTitle = getWrestlingShowDetailCampaignName(showId);
  const campaignTitle = showTitle ? `Campaign - ${showTitle}` : "Campaign Detail";
  setDocumentTitle(`${campaignTitle} - Voodoo Media V3.0.01`);
}

function setWrestlingShowDetailEngineView(showId = "") {
  const showTitle = getWrestlingShowDetailCampaignName(showId);
  setPortfolioEngineHudCurrentView(showTitle ? `The Campaign - ${showTitle}` : "The Campaign");
}

function showWrestlingShowDetail(showId = "warzone-26", options = {}) {
  if (!shell || !portfolioHub || !wrestlingShowDetailShell) {
    return;
  }
  const activeShowDetailRoute = typeof getRouteFromUrl === "function" ? getRouteFromUrl() : null;
  const isHallShowDetailPath = window.location?.pathname?.startsWith("/wrestling/shows/") === true;
  let isHallPrototypeShowDetail = options?.showDetailVariant === "hall-prototype" || activeShowDetailRoute?.showDetailVariant === "hall-prototype" || isHallShowDetailPath;
  setWrestlingShowDetailDocumentTitle(showId);
  if (isHallPrototypeShowDetail) {
    setPortfolioEngineHudCurrentView(HALL_ENGINE_TITLE_PRIMARY);
    setPortfolioEngineHudCurrentViewDetail("");
  } else {
    setWrestlingShowDetailEngineView(showId);
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-show-detail-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  if (typeof renderWrestlingShowDetailRoute === "function") {
    renderWrestlingShowDetailRoute(showId, options);
  }
  setWrestlingShowDetailHidden(false);
  isHallPrototypeShowDetail = isHallPrototypeShowDetail || wrestlingShowDetailShell.dataset.wrestlingShowDetailPresentation === "hall";
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof renderWrestlingShowDetailRoute !== "function" && typeof updateWrestlingShowDetailRelationshipHooks === "function") {
    updateWrestlingShowDetailRelationshipHooks(showId);
  }
  if (isHallPrototypeShowDetail) {
    setPortfolioActiveWorld("battleground");
    setCurrentView(HALL_ENGINE_TITLE_PRIMARY);
    setPortfolioEngineHudCurrentView(HALL_ENGINE_TITLE_PRIMARY);
    setPortfolioEngineHudCurrentViewDetail("");
  } else {
    setCurrentView("Show Detail");
    setWrestlingShowDetailEngineView(showId);
  }
  setActiveGlobalNav("wrestling");
  window.requestAnimationFrame(() => {
    setWrestlingShowDetailDocumentTitle(showId);
    if (isHallPrototypeShowDetail) {
      setPortfolioEngineHudCurrentView(HALL_ENGINE_TITLE_PRIMARY);
      setPortfolioEngineHudCurrentViewDetail("");
      startHallEngineTitleMorph();
    } else {
      setWrestlingShowDetailEngineView(showId);
    }
  });
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingMatchDetailPrototype(route = getRouteFromUrl()) {
  if (typeof isWrestlingMatchDetailRoute === "function" && !isWrestlingMatchDetailRoute(route)) {
    return;
  }
  if (!shell || !portfolioHub) {
    return;
  }

  if (typeof setLightboxVisible === "function") {
    setLightboxVisible(false);
  }
  if (typeof setWrestlingMatchLightboxRouteSyncActive === "function") {
    setWrestlingMatchLightboxRouteSyncActive(false);
  }

  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-venues-view", "is-wrestling-venue-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingVenueDetailHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (wrestlingMatchDetailPrototypeShell) {
    wrestlingMatchDetailPrototypeShell.classList.remove("is-lightbox-hidden");
    wrestlingMatchDetailPrototypeShell.setAttribute("aria-hidden", "false");
    wrestlingMatchDetailPrototypeShell.removeAttribute("inert");
  }
  if (typeof renderWrestlingMatchDetailPrototypeRoute === "function") {
    renderWrestlingMatchDetailPrototypeRoute(route);
  }
  setActiveGlobalNav("wrestling");
  if (shell.dataset.activeWorld !== "battleground") {
    setPortfolioActiveWorld("battleground");
  }
  // A photo keeps its ordinary title treatment; only the still-live adopted
  // session can restore its arriving Campaign title when the dossier returns.
  const adoptedSession = shell.dataset.encounterDossierAdopted === "true" &&
    typeof wrestlingMatchDossierPreparedRecord !== "undefined" ? wrestlingMatchDossierPreparedRecord : null;
  if (adoptedSession) {
    let title = adoptedDossierEngineTitles.get(adoptedSession);
    if (route.name === "wrestling-match-detail") {
      if (!title) {
        title = {
          text: portfolioEngineCurrentView?.textContent || "",
          detail: getHallEngineTitlePanel()?.querySelector("[data-portfolio-engine-current-view-detail]")?.textContent || "",
          morph: getHallEngineTitlePanel()?.classList.contains("has-hall-engine-title-morph"),
          returningFromPhoto: false,
        };
        adoptedDossierEngineTitles.set(adoptedSession, title);
      } else if (title.returningFromPhoto) {
        clearHallEngineTitleMorph();
        if (title.morph) startHallEngineTitleMorph();
        setPortfolioEngineHudCurrentView(title.text);
        setPortfolioEngineHudCurrentViewDetail(title.detail);
        title.returningFromPhoto = false;
      }
    } else if (title && isWrestlingMatchDetailPhotoRoute(route)) {
      title.returningFromPhoto = true;
    }
  }
  if (
    !(route.name === "wrestling-match-detail" && shell.dataset.encounterDossierAdopted === "true") &&
    (!getHallEngineTitlePanel()?.classList.contains("has-hall-engine-title-morph") ||
      ![HALL_ENGINE_TITLE_PRIMARY, HALL_ENGINE_SHOW_DETAIL_TITLE_ALTERNATE].includes(portfolioEngineCurrentView?.textContent))
  ) {
    startHallEngineTitleMorph();
  }
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function showWrestlingMatchDetailPrototypePhoto(route = getRouteFromUrl()) {
  if (
    typeof isWrestlingMatchDetailPhotoRoute === "function" &&
    !isWrestlingMatchDetailPhotoRoute(route)
  ) {
    return;
  }

  showWrestlingMatchDetailPrototype(route);
  if (typeof openWrestlingMatchDetailPrototypePhotoRoute === "function") {
    openWrestlingMatchDetailPrototypePhotoRoute(route);
  }
}

function showWrestlingMatchGallery(showId = "warzone-26", matchId = "daron-richardson-vs-bear-bronson") {
  if (!shell || !portfolioHub || !wrestlingMatchGalleryShell) {
    return;
  }

  if (typeof setLightboxVisible === "function") {
    setLightboxVisible(false);
  }
  if (typeof setWrestlingMatchLightboxRouteSyncActive === "function") {
    setWrestlingMatchLightboxRouteSyncActive(false);
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-match-gallery-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(false);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (typeof updateWrestlingMatchGalleryRelationshipHooks === "function") {
    updateWrestlingMatchGalleryRelationshipHooks(showId, matchId);
  }
  setCurrentView("Match Gallery");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function getWrestlingPhotoIdFromNumber(photoNumber) {
  return String(Math.min(Math.max(photoNumber, 1), 48)).padStart(3, "0");
}

function getWrestlingPhotoNumber(photoId) {
  const photoNumber = Number.parseInt(photoId, 10);
  if (Number.isNaN(photoNumber)) {
    return 12;
  }

  return Math.min(Math.max(photoNumber, 1), 48);
}

function navigateToWrestlingPhoto(photoNumber) {
  const showRoute = wrestlingLightboxShell?.dataset.wrestlingShowRoute ||
    wrestlingMatchGalleryShell?.dataset.wrestlingShowRoute ||
    "";
  const fallbackShowId = wrestlingLightboxShell?.dataset.wrestlingShowId ||
    wrestlingLightboxShell?.dataset.showId ||
    wrestlingMatchGalleryShell?.dataset.wrestlingShowId ||
    "warzone-26";
  const showId = showRoute
    ? showRoute.replace(/\/$/, "")
    : `${routePaths.wrestlingShows}/${encodeURIComponent(fallbackShowId)}`;
  const matchRef = wrestlingLightboxShell?.dataset.wrestlingMatchRef ||
    wrestlingMatchGalleryShell?.dataset.wrestlingMatchRef ||
    wrestlingLightboxShell?.dataset.wrestlingMatchId ||
    wrestlingLightboxShell?.dataset.matchId ||
    wrestlingMatchGalleryShell?.dataset.wrestlingMatchId ||
    "1";

  const matchRoute = typeof getWrestlingMatchRouteUrlByIds === "function"
    ? getWrestlingMatchRouteUrlByIds(showId.replace(`${routePaths.wrestlingShows}/`, ""), matchRef)
    : `${showId}/match-${encodeURIComponent(matchRef)}`;
  navigateToRoute(`${matchRoute}/photo/${getWrestlingPhotoIdFromNumber(photoNumber)}`);
}

function showWrestlingLightbox(showId, matchId, photoId) {
  if (!shell || !portfolioHub || !wrestlingLightboxShell) {
    return;
  }

  const activeShowId = showId || "warzone-26";
  const activeMatchId = matchId || "daron-richardson-vs-bear-bronson";
  if (
    typeof openWrestlingMatchPhotoRouteLightbox === "function" &&
    openWrestlingMatchPhotoRouteLightbox(activeShowId, activeMatchId, photoId || "001")
  ) {
    return;
  }

  const photoNumber = getWrestlingPhotoNumber(photoId);
  const activePhotoId = getWrestlingPhotoIdFromNumber(photoNumber);
  wrestlingLightboxShell.dataset.showId = activeShowId;
  wrestlingLightboxShell.dataset.matchId = activeMatchId;
  wrestlingLightboxShell.dataset.wrestlingShowId = activeShowId;
  wrestlingLightboxShell.dataset.wrestlingMatchId = activeMatchId;
  wrestlingLightboxShell.dataset.wrestlingPhotoId = activePhotoId;
  wrestlingLightboxShell.dataset.photoNumber = String(photoNumber);
  if (wrestlingLightboxCounter) {
    wrestlingLightboxCounter.textContent = `${photoNumber} / 48`;
  }
  if (wrestlingLightboxPhotoNumber) {
    wrestlingLightboxPhotoNumber.textContent = activePhotoId;
  }
  if (typeof updateWrestlingLightboxRelationshipHooks === "function") {
    updateWrestlingLightboxRelationshipHooks(activeShowId, activeMatchId, activePhotoId);
  }
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-wrestling-lightbox-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(false);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  setCurrentView("Photo");
  setActiveGlobalNav("wrestling");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}


let adminStationTravel = null;
function cancelAdminStationTravel() {
  adminStationTravel?.();
  adminStationTravel = null;
}
function trackAdminStation(element, name, complete, classOwner = element, holdForRoute = false) {
  cancelAdminStationTravel();
  let settled = false;
  const cleanup = () => {
    settled = true;
    element.removeEventListener("animationend", finish);
    element.removeEventListener("animationcancel", finish);
    classOwner.classList.remove("is-admin-conduit-active", "is-admin-station-departing", "is-admin-station-arriving");
    if (adminStationTravel === cleanup) adminStationTravel = null;
  };
  const finish = (event) => {
    if (settled || event && (event.target !== element || event.animationName !== name)) return;
    if (holdForRoute) {
      settled = true;
      element.removeEventListener("animationend", finish);
      element.removeEventListener("animationcancel", finish);
      // Keep the outgoing state until the route commit, including asynchronous popstate.
      let handedOff = false;
      try { handedOff = complete() === true; }
      finally { if (!handedOff) cleanup(); }
    } else { cleanup(); complete(); }
  };
  adminStationTravel = cleanup;
  element.addEventListener("animationend", finish);
  element.addEventListener("animationcancel", finish);
  const animation = element.getAnimations?.({ subtree: true }).find(item => item.animationName === name && item.effect?.target === element);
  if (!animation) finish();
  else animation.finished.then(() => finish(), () => finish());
}
function handleAdminStationNavigation(event, station) {
  if (!["api", "database", "imports", "system", "deck"].includes(station)) return;
  const entering = station !== "deck";
  const route = getRouteFromUrl();
  if (route.name !== "admin" || !adminShell || adminShell.hidden || adminShell.hasAttribute("inert")) return;
  const source = adminShell.querySelector(entering ? "[data-admin-console]" : route.adminStation === "database" ? "[data-admin-database-station]" : route.adminStation === "imports" ? "[data-admin-imports-station]" : route.adminStation === "system" ? "[data-admin-system-station]" : "[data-admin-api-station]");
  if (!source || source.hidden || source.hasAttribute("inert") || adminStationTravel) return;
  if (entering && !window.V3AdminModule?.prepareStationEntry()) return;
  event.preventDefault();
  const destination = entering ? `${routePaths.admin}?station=${station}` : routePaths.admin;
  const handoff = () => {
    if (getRouteFromUrl().canonicalUrl !== route.canonicalUrl || adminShell.hidden || adminShell.hasAttribute("inert")) return false;
    if (source.hidden || source.hasAttribute("inert")) return false;
    if (entering && !window.V3AdminModule?.prepareStationEntry()) return false;
    if (station === "deck" && shouldShellBackUseHistory(route)) window.history.back();
    else navigateToRoute(destination, { navigationDirection: entering ? "forward" : "back" });
    return true;
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { handoff(); return; }
  const depart = () => {
    if (getRouteFromUrl().canonicalUrl !== route.canonicalUrl || adminShell.hidden || adminShell.hasAttribute("inert")) return;
    if (source.hidden || source.hasAttribute("inert") || entering && !window.V3AdminModule?.prepareStationEntry()) return;
    source.classList.add("is-admin-station-departing");
    trackAdminStation(source, "adminStationDepart", handoff, source, true);
  };
  if (entering) {
    source.classList.add("is-admin-conduit-active");
    trackAdminStation(source.querySelector(".admin-console__stations"), "adminApiConduit", depart, source);
  } else depart();
}
function hideAdminShell() {
  cancelAdminStationTravel();
  window.V3AdminModule?.deactivate();
  if (adminShell) {
    adminShell.hidden = true;
    adminShell.setAttribute("aria-hidden", "true");
    adminShell.setAttribute("inert", "");
  }
  shell?.classList.remove("is-admin-view");
}

function showAdminShell(route = getRouteFromUrl()) {
  if (!shell || !adminShell) return;
  const wasActive = !adminShell.hidden && !adminShell.hasAttribute("inert");
  const previousStation = adminShell.querySelector("[data-admin-stage]")?.dataset.adminView;
  const station = ["api", "database", "imports", "system"].includes(route.adminStation) ? route.adminStation : "deck";
  shell.classList.remove("is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-venues-view", "is-wrestling-venue-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view", "is-connect-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-admin-view");
  homeFrame?.setAttribute("aria-hidden", "true");
  [portfolioHub, modulePlaceholder, musicNexusShell, ringArchiveShell, aboutShell, calendarShell, contactShell, connectShell].forEach((surface) => {
    surface?.setAttribute("aria-hidden", "true");
    surface?.setAttribute("inert", "");
  });
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  setHubChromeHidden(true);
  adminShell.hidden = false;
  adminShell.setAttribute("aria-hidden", "false");
  adminShell.removeAttribute("inert");
  if (wasActive) window.V3AdminModule?.setStation(station);
  else window.V3AdminModule?.activate({ station });
  const currentView = station === "api" ? "API" : station === "database" ? "Database" : station === "imports" ? "Imports" : station === "system" ? "System" : "Admin Access";
  setCurrentView(currentView);
  setDocumentTitle(`${station === "api" ? "API Station" : station === "database" ? "Database Station" : station === "imports" ? "Imports Station" : station === "system" ? "System Station" : "Admin Access"} - Voodoo Media V3.0.01`);
  setActiveGlobalNav("admin");
  setPortfolioEngineHudCurrentView(currentView);
  if (!wasActive) adminShell.querySelector(".admin-login:not([hidden]) h1")?.focus({ preventScroll: true });
  if (wasActive && previousStation !== station && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const arrival = adminShell.querySelector(station === "api" ? "[data-admin-api-station]" : station === "database" ? "[data-admin-database-station]" : station === "imports" ? "[data-admin-imports-station]" : station === "system" ? "[data-admin-system-station]" : "[data-admin-console]");
    if (arrival && !arrival.hidden && !arrival.hasAttribute("inert")) {
      arrival.classList.add("is-admin-station-arriving");
      trackAdminStation(arrival, "adminStationArrive", () => {});
    }
  }
}

function handleAdminReturn(event) {
  if (getRouteFromUrl().name !== "admin" || !adminShell || adminShell.hidden || adminShell.hasAttribute("inert")) {
    event.preventDefault();
    return;
  }
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigateToRoute(routePaths.portfolio);
}

let privacyPreviousTitle = "";
const PRIVACY_DOCUMENT_TITLE = "Your Privacy Matters - Voodoo Media V3.0.01";

function hidePrivacyShell() {
  if (privacyShell) {
    if (privacyShell.contains(document.activeElement)) document.activeElement.blur();
    privacyShell.hidden = true;
    privacyShell.setAttribute("aria-hidden", "true");
    privacyShell.setAttribute("inert", "");
  }
  shell?.classList.remove("is-privacy-view");
  if (document.title === PRIVACY_DOCUMENT_TITLE) setDocumentTitle(privacyPreviousTitle);
  privacyPreviousTitle = "";
}

function showPrivacyShell() {
  if (!shell || !privacyShell) return;
  const wasActive = !privacyShell.hidden;
  if (!wasActive) privacyPreviousTitle = document.title;
  shell.classList.remove("is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-venues-view", "is-wrestling-venue-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view", "is-connect-view");
  shell.classList.add("has-entered-hub", "is-privacy-view");
  homeFrame?.setAttribute("aria-hidden", "true");
  [portfolioHub, modulePlaceholder, musicNexusShell, ringArchiveShell, aboutShell, calendarShell, contactShell, connectShell].forEach(surface => {
    surface?.setAttribute("aria-hidden", "true");
    surface?.setAttribute("inert", "");
  });
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  setHubChromeHidden(true);
  privacyShell.hidden = false;
  privacyShell.setAttribute("aria-hidden", "false");
  privacyShell.removeAttribute("inert");
  setCurrentView("Privacy");
  setActiveGlobalNav("privacy");
  setPortfolioEngineHudCurrentView("Privacy");
  const back = privacyShell.querySelector("[data-privacy-back]");
  if (back) back.href = getShellBackTarget(getRouteFromUrl());
  setDocumentTitle(PRIVACY_DOCUMENT_TITLE);
  if (startButton) { startButton.disabled = true; startButton.setAttribute("aria-busy", "false"); }
  if (!wasActive) privacyShell.querySelector("h1")?.focus({ preventScroll: true });
}

// Only the authored policy anchor is adopted by the Shell; modified clicks stay native.
function handlePrivacyPolicyNavigation(event) {
  const link = event.target instanceof Element ? event.target.closest("a[data-v3-privacy-policy]") : null;
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.getAttribute("href") !== routePaths.privacy) return;
  event.preventDefault();
  try { window.__v3AnalyticsBoot?.closePreferences(false); } catch { /* Consent UI is optional. */ }
  if (getRouteFromUrl().name === "privacy" && !privacyShell?.hidden) {
    privacyShell?.querySelector("h1")?.focus({ preventScroll: true });
    return;
  }
  navigateToRoute(routePaths.privacy);
}

function handlePrivacyPreferences() {
  if (getRouteFromUrl().name !== "privacy" || privacyShell?.hidden || privacyShell?.hasAttribute("inert")) return;
  try { window.V3Analytics?.preferences(); } catch { /* A delayed adapter keeps this request queued. */ }
}

function handlePrivacyBack(event) {
  if (getRouteFromUrl().name !== "privacy" || privacyShell?.hidden || privacyShell?.hasAttribute("inert")) { event.preventDefault(); return; }
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const route = getRouteFromUrl();
  if (shouldShellBackUseHistory(route)) window.history.back();
  else navigateToRoute(getShellBackTarget(route), { navigationDirection: "back" });
}

// Story shares Trajectory's reading frame, while retaining normal routed Engine Back.
let storyViewportFrame = 0;
function measureStoryViewport() {
  if (aboutShell?.getAttribute("aria-hidden") !== "false") return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop || 0;
  const bottom = top + (viewport?.height || window.innerHeight);
  const bounds = portfolioEngine?.getBoundingClientRect();
  const engineStyle = portfolioEngine && getComputedStyle(portfolioEngine);
  const settledTop = engineStyle ? window.innerHeight - (parseFloat(engineStyle.bottom) || 0) - portfolioEngine.offsetHeight : bottom;
  const engineTop = bounds?.height ? Math.min(bounds.top, settledTop) : bottom;
  aboutShell.style.setProperty("--trajectory-top", top + "px");
  aboutShell.style.setProperty("--trajectory-height", Math.max(0, Math.min(bottom, engineTop) - top) + "px");
}
function scheduleStoryViewport() {
  if (aboutShell?.getAttribute("aria-hidden") !== "false" || storyViewportFrame) return;
  storyViewportFrame = requestAnimationFrame(() => { storyViewportFrame = 0; measureStoryViewport(); });
}
window.addEventListener("resize", scheduleStoryViewport, { passive: true });
window.visualViewport?.addEventListener("resize", scheduleStoryViewport, { passive: true });
window.visualViewport?.addEventListener("scroll", scheduleStoryViewport, { passive: true });
shell?.addEventListener("portfolio:engine-ready", scheduleStoryViewport);
if (typeof ResizeObserver === "function" && portfolioEngine) new ResizeObserver(scheduleStoryViewport).observe(portfolioEngine);
aboutShell?.querySelector("[data-story-close]")?.addEventListener("click", event => {
  if (getRouteFromUrl().name !== "about" || aboutShell.inert) return;
  event.preventDefault();
  performShellBack();
});

function showAboutShell() {
  if (!shell || !aboutShell) {
    return;
  }
  shell.classList.remove("is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-about-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  if (portfolioHub) {
    portfolioHub.setAttribute("aria-hidden", "true");
    portfolioHub.setAttribute("inert", "");
  }
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  aboutShell.setAttribute("aria-hidden", "false");
  aboutShell.removeAttribute("inert");
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  applyAboutMockState();
  setCurrentView("The Story");
  setDocumentTitle("The Story - Voodoo Media V3.0.01");
  setActiveGlobalNav("about");
  measureStoryViewport();
  aboutShell.querySelector("#about-title")?.focus({ preventScroll: true });
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function applyAboutMockState() {
  const forcedState = getForcedMockState("about");
  const stateSurface = aboutShell?.querySelector("[data-about-state-surface]");
  if (!stateSurface) {
    return;
  }

  stateSurface.hidden = true;
  stateSurface.replaceChildren();
  delete stateSurface.dataset.siteModuleState;
  delete stateSurface.dataset.siteModuleScope;
  delete stateSurface.dataset.siteModuleSource;

  if (!forcedState) {
    return;
  }

  stateSurface.hidden = false;
  renderMockState(stateSurface, forcedState, "about");
  markSiteModuleDataState(stateSurface, "about", forcedState);
}

function showCalendarShell() {
  if (!shell || !calendarShell) {
    return;
  }
  shell.classList.remove("is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-calendar-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  if (portfolioHub) {
    portfolioHub.setAttribute("aria-hidden", "true");
    portfolioHub.setAttribute("inert", "");
  }
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  calendarShell.setAttribute("aria-hidden", "false");
  calendarShell.removeAttribute("inert");
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  applyCalendarMockState();
  setCurrentView("Calendar");
  setActiveGlobalNav("calendar");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function applyCalendarMockState() {
  const forcedState = getForcedMockState("calendar");
  const eventList = calendarShell?.querySelector("[data-calendar-event-list]") || calendarShell?.querySelector(".calendar-event-list");
  if (!eventList) {
    return;
  }

  renderSiteModuleMockState(eventList, "calendar", forcedState, {
    itemTag: "li",
    itemClass: "v3-card v3-card--event calendar-event-card",
    partialMode: "append",
  });
}

function showModulePlaceholder(moduleName) {
  const content = modulePlaceholderContent[moduleName];
  if (!content || !shell || !portfolioHub || !modulePlaceholder) {
    return;
  }

  resetRouteNotFoundPlaceholder();
  shell.classList.remove("is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-placeholder-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  modulePlaceholder.setAttribute("aria-hidden", "false");
  modulePlaceholder.removeAttribute("inert");
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  if (modulePlaceholderKicker) {
    modulePlaceholderKicker.textContent = content.kicker;
  }
  if (modulePlaceholderTitle) {
    modulePlaceholderTitle.textContent = content.title;
  }
  if (modulePlaceholderCopy) {
    modulePlaceholderCopy.textContent = content.copy;
  }
  setCurrentView(content.rail);
  setActiveGlobalNav("portfolio");
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

const routeNotFoundConfigs = {
  "route-not-found": {
    rail: "Route Not Found",
    scope: "routeNotFound",
    title: "Archive Route Not Found",
    text: "No matching archive route could be found.",
    activeNav: "portfolio",
    actions: [
      { label: "Back to Portfolio", route: routePaths.portfolio },
      { label: "Back to Home", route: routePaths.home },
    ],
  },
  "music-route-not-found": {
    rail: "Music Route Not Found",
    scope: "musicRouteNotFound",
    title: "Music Route Not Found",
    text: "No matching Music archive route could be found.",
    activeNav: "music",
    actions: [
      { label: "Back to Music", route: routePaths.music },
      { label: "Back to Portfolio", route: routePaths.portfolio },
    ],
  },
  "wrestling-route-not-found": {
    rail: "Ring Archive Route Not Found",
    scope: "wrestlingRouteNotFound",
    title: "Ring Archive Route Not Found",
    text: "No matching Wrestling archive route could be found.",
    activeNav: "wrestling",
    actions: [
      { label: "Back to Wrestling", route: routePaths.wrestling },
      { label: "Back to Portfolio", route: routePaths.portfolio },
    ],
  },
};

function resetRouteNotFoundPlaceholder() {
  if (!modulePlaceholder) {
    return;
  }

  modulePlaceholder.querySelectorAll("[data-route-not-found-state]").forEach((state) => state.remove());
  const placeholderContent = modulePlaceholder.querySelector(".module-placeholder-content");
  if (placeholderContent) {
    placeholderContent.hidden = false;
  }
  if (moduleBack) {
    moduleBack.hidden = false;
  }
  modulePlaceholder.setAttribute("aria-labelledby", "module-placeholder-title");
  modulePlaceholder.removeAttribute("aria-label");
}

function getRouteNotFoundConfig(route = {}) {
  return routeNotFoundConfigs[route.name] || routeNotFoundConfigs["route-not-found"];
}

function appendRouteNotFoundAction(actions, action = {}) {
  if (!actions || !action.label || !action.route) {
    return;
  }

  const button = document.createElement("button");
  button.className = "v3-state-action";
  button.type = "button";
  button.textContent = action.label;
  button.addEventListener("click", () => navigateToRoute(action.route));
  actions.append(button);
}

function createRouteNotFoundCard(route = {}) {
  const config = getRouteNotFoundConfig(route);
  const card = typeof createV3EmptyState === "function"
    ? createV3EmptyState({
      scope: config.scope,
      title: config.title,
      text: config.text,
      detail: route.path ? `Route: ${route.path}` : "",
    })
    : createV3StateCard("empty", {
      scope: config.scope,
      title: config.title,
      text: config.text,
      detail: route.path ? `Route: ${route.path}` : "",
    });
  card.dataset.routeNotFoundCard = "";

  const body = card.querySelector(".v3-state-copy") || card;
  const actions = document.createElement("span");
  actions.className = "v3-state-actions";
  config.actions.forEach((action) => appendRouteNotFoundAction(actions, action));
  body.append(actions);
  return card;
}

function showRouteNotFound(route = {}) {
  if (!shell || !portfolioHub || !modulePlaceholder) {
    return;
  }

  const config = getRouteNotFoundConfig(route);
  shell.classList.remove("is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub", "is-module-view", "is-placeholder-view");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  portfolioHub.setAttribute("aria-hidden", "false");
  portfolioHub.removeAttribute("inert");
  modulePlaceholder.setAttribute("aria-hidden", "false");
  modulePlaceholder.removeAttribute("inert");
  modulePlaceholder.setAttribute("aria-label", config.rail);
  modulePlaceholder.removeAttribute("aria-labelledby");
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(true);
  resetRouteNotFoundPlaceholder();
  modulePlaceholder.setAttribute("aria-label", config.rail);
  modulePlaceholder.removeAttribute("aria-labelledby");

  const placeholderContent = modulePlaceholder.querySelector(".module-placeholder-content");
  if (placeholderContent) {
    placeholderContent.hidden = true;
  }
  if (moduleBack) {
    moduleBack.hidden = true;
  }

  const statePanel = document.createElement("section");
  statePanel.className = "route-not-found-state";
  statePanel.dataset.routeNotFoundState = route.name || "route-not-found";
  statePanel.append(createRouteNotFoundCard(route));
  modulePlaceholder.append(statePanel);

  setCurrentView(config.rail);
  setActiveGlobalNav(config.activeNav);
  if (startButton) {
    startButton.disabled = true;
    startButton.setAttribute("aria-busy", "false");
  }
}

function updateViewportMetrics() {
  const viewportHeight = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight;
  if (viewportHeight) {
    document.documentElement.style.setProperty("--app-viewport-height", `${Math.round(viewportHeight)}px`);
  }
  syncRailHeight();
}

function setShellDrawerLock(isLocked) {
  document.body.classList.toggle("is-shell-drawer-open", isLocked);
}

function getActiveShellScroller(route = getRouteFromUrl()) {
  const routeScrollerMap = {
    home: homeFrame?.parentElement || document.querySelector(".public-home"),
    portfolio: document.querySelector(".public-home"),
    "route-not-found": modulePlaceholder,
    music: musicNexusShell,
    "music-route-not-found": modulePlaceholder,
    "music-bands": rhythmViewport,
    "band-detail": bandDetailContent,
    "sets-archive": musicNexusShell,
    "set-detail": musicNexusShell,
    "music-people": musicNexusShell,
    "person-detail": musicNexusShell,
    "music-shows": synchronicityViewport,
    "show-detail": synchronicityViewport,
    "music-venues": musicNexusShell,
    "music-venue-detail": musicNexusShell,
    "music-venue-events": musicNexusShell,
    wrestling: document.querySelector(".public-home"),
    "wrestling-route-not-found": modulePlaceholder,
    "wrestling-people": wrestlingPeopleShell,
    "wrestling-person-detail": wrestlingPersonDetailShell,
    "wrestling-venues": wrestlingVenuesShell,
    "wrestling-venue-detail": wrestlingVenueDetailShell,
    "wrestling-shows": wrestlingShowsShell,
    "wrestling-show-detail": wrestlingShowDetailShell,
    "wrestling-match-detail": wrestlingMatchDetailPrototypeShell,
    "wrestling-match-detail-photo": wrestlingMatchDetailPrototypeShell,
    "wrestling-match-gallery": wrestlingMatchGalleryShell,
    "wrestling-lightbox": wrestlingLightboxShell,
    calendar: calendarShell,
    about: aboutShell?.querySelector("[data-about-content-surface]"),
    privacy: privacyShell,
    contact: contactShell,
    connect: connectShell,
    admin: adminShell,
  };

  return routeScrollerMap[route.name] || document.querySelector(".public-home");
}

function resetShellScroller(scroller) {
  if (!scroller || typeof scroller.scrollTo !== "function") {
    return;
  }

  scroller.scrollTo({ top: 0, left: 0, behavior: "auto" });
}

function stabilizeShellViewport(route = getRouteFromUrl(), options = {}) {
  // Entry restoration owns saved positions, including data-delayed reloads.
  if (v3RouteContext.snapshot && (route.name === "music-shows" ||
      (isScopedRouteResume(route) && v3RouteContext.route === route))) return;
  const entry = daiionGatewayTransition;
  const persistentViewportUnchanged = (route.name === "wrestling" || (route.name === "music" && entry?.worldName === "soundtrack")) && entry?.promoted
    && entry.generation === portfolioGatewayGeneration && entry.viewportUnchanged;
  // Keep normal route/scroll ownership; only the already-measured persistent entry avoids a second flush.
  if (!persistentViewportUnchanged) updateViewportMetrics();
  if (options.shouldResetScroll === false || v3RouteContext.pending) {
    return;
  }
  // Portfolio and the persistent destination share this already-zero scroller; scrollTo would force layout.
  if (persistentViewportUnchanged && entry.scrollerWasAtOrigin && entry.scroller === getActiveShellScroller(route)) return;
  if (persistentViewportUnchanged && route.name === "music" && entry.destinationScrollerWasAtOrigin
    && entry.destinationScroller === getActiveShellScroller(route)) return;

  window.requestAnimationFrame(() => {
    if (!v3RouteContext.pending && v3RouteContext.route === route) resetShellScroller(getActiveShellScroller(route));
  });
}

function syncRailHeight() {
  if (!bottomRail) {
    return;
  }

  const railHeight = Math.ceil(bottomRail.getBoundingClientRect().height);
  document.documentElement.style.setProperty("--rail-height", `${railHeight}px`);
  document.documentElement.style.setProperty("--rail-total-height", `${railHeight + 10}px`);
}

function openGlobalMenu() {
  if (!shell || !railMenuTrigger || !globalMenuDrawer || !globalMenuBackdrop) {
    return;
  }

  window.clearTimeout(drawerCloseTimer);
  syncRailHeight();
  globalMenuDrawer.hidden = false;
  globalMenuBackdrop.hidden = false;
  setShellDrawerLock(true);
  globalMenuDrawer.setAttribute("aria-hidden", "false");
  railMenuTrigger.setAttribute("aria-expanded", "true");
  window.requestAnimationFrame(() => {
    if (
      globalMenuDrawer.hidden ||
      globalMenuDrawer.getAttribute("aria-hidden") !== "false" ||
      railMenuTrigger.getAttribute("aria-expanded") !== "true"
    ) {
      return;
    }
    shell.classList.add("is-global-menu-open");
    if (globalMenuClose) {
      globalMenuClose.focus({ preventScroll: true });
    }
  });
}

function finishGlobalMenuClose() {
  if (!globalMenuDrawer || !globalMenuBackdrop) {
    return;
  }

  globalMenuDrawer.hidden = true;
  globalMenuBackdrop.hidden = true;
}

function closeGlobalMenu(options = {}) {
  if (!shell || !railMenuTrigger || !globalMenuDrawer || !globalMenuBackdrop) {
    return;
  }

  shell.classList.remove("is-global-menu-open");
  globalMenuDrawer.setAttribute("aria-hidden", "true");
  railMenuTrigger.setAttribute("aria-expanded", "false");
  if (options.shouldRestoreFocus !== false) {
    railMenuTrigger.focus({ preventScroll: true });
  }
  setShellDrawerLock(false);
  window.clearTimeout(drawerCloseTimer);
  if (reducedMotion.matches) {
    finishGlobalMenuClose();
    return;
  }

  drawerCloseTimer = window.setTimeout(finishGlobalMenuClose, 320);
}

function showHomepage() {
  if (!shell || !startButton) {
    return;
  }
  clearHomePortfolioTransitionState();
  clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  clearPortfolioDirectArrivalState();
  clearPortfolioEngineReadyState();
  closeGlobalMenu({ shouldRestoreFocus: false });
  shell.classList.remove("is-home-transitioning", "is-engage-activated", "has-entered-hub", "is-module-view", "is-placeholder-view", "is-music-nexus-view", "is-ring-archive-view", "is-wrestling-people-view", "is-wrestling-person-detail-view", "is-wrestling-shows-view", "is-wrestling-show-detail-view", "is-wrestling-match-gallery-view", "is-wrestling-lightbox-view", "is-about-view", "is-calendar-view", "is-contact-view");
  clearHomeEngageReadiness();
  startButton.setAttribute("aria-busy", "false");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "false");
  }
  if (portfolioHub) {
    portfolioHub.setAttribute("aria-hidden", "true");
    portfolioHub.setAttribute("inert", "");
  }
  if (modulePlaceholder) {
    modulePlaceholder.setAttribute("aria-hidden", "true");
    modulePlaceholder.setAttribute("inert", "");
  }
  if (musicNexusShell) {
    musicNexusShell.setAttribute("aria-hidden", "true");
    musicNexusShell.setAttribute("inert", "");
  }
  if (ringArchiveShell) {
    ringArchiveShell.setAttribute("aria-hidden", "true");
    ringArchiveShell.setAttribute("inert", "");
  }
  setWrestlingShowsHidden(true);
  setWrestlingPeopleHidden(true);
  setWrestlingPersonDetailHidden(true);
  setWrestlingVenuesHidden(true);
  setWrestlingShowDetailHidden(true);
  setWrestlingMatchGalleryHidden(true);
  setWrestlingLightboxHidden(true);
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  setHubChromeHidden(false);
  setCurrentView(ROUTE_TITLE_LABELS.home);
  setDocumentTitle(ROUTE_TITLE_LABELS.home);
  setActiveGlobalNav("home");
  syncHomeEngageReadiness();
}

function handleGlobalMenuAction(event) {
  const button = event.currentTarget;
  const routeMeta = getShellRouteMeta(button.dataset.globalNavTarget);
  const navRoute = routeMeta?.route || button.dataset.globalNavRoute;

  if (button.getAttribute("aria-disabled") === "true" || routeMeta?.futurePlaceholder) {
    return;
  }

  closeGlobalMenu({ shouldRestoreFocus: false });
  if (navRoute) {
    window.requestAnimationFrame(() => navigateToRoute(navRoute));
  }
}

function revealHub(options = {}) {
  const shouldPreserveHomeDispatch = Boolean(options.shouldPlayPortfolioArrival);
  const wasHomePortfolioEntrySequence = Boolean(
    shell?.classList.contains("is-portfolio-entry-sequence") &&
    shell.classList.contains("is-home-transitioning") &&
    shell.classList.contains("is-engage-activated")
  );
  if (shouldPreserveHomeDispatch) {
    window.clearTimeout(homePortfolioTransitionTimer);
    homePortfolioTransitionTimer = 0;
  } else {
    clearHomePortfolioTransitionState();
  }
  clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  clearPortfolioDirectArrivalState();
  shell.classList.remove("is-about-view", "is-calendar-view", "is-contact-view");
  shell.classList.add("has-entered-hub");
  if (homeFrame) {
    homeFrame.setAttribute("aria-hidden", "true");
  }
  if (portfolioHub) {
    portfolioHub.setAttribute("aria-hidden", "false");
    portfolioHub.removeAttribute("inert");
  }
  if (calendarShell) {
    calendarShell.setAttribute("aria-hidden", "true");
    calendarShell.setAttribute("inert", "");
  }
  if (aboutShell) {
    aboutShell.setAttribute("aria-hidden", "true");
    aboutShell.setAttribute("inert", "");
  }
  if (contactShell) {
    contactShell.setAttribute("aria-hidden", "true");
    contactShell.setAttribute("inert", "");
  }
  showPortfolioHubView();
  syncSpotlightFromCarousel();
  if (startButton) {
    startButton.disabled = true;
  }
  startButton.setAttribute("aria-busy", "false");
  setActiveGlobalNav("portfolio");
  if (options.shouldUsePortfolioShellRouteContext) {
    applyPortfolioShellRouteContext();
  }
  if (options.shouldPlayPortfolioArrival) {
    startPortfolioArrival();
    if (wasHomePortfolioEntrySequence) {
      shell.classList.add("is-portfolio-entry-sequence", "is-home-transitioning", "is-engage-activated");
    }
  } else if (options.shouldPlayDirectPortfolioEntrySequence) {
    startPortfolioDirectEntrySequenceForQA();
  } else if (options.shouldPlayDirectPortfolioArrival) {
    startPortfolioDirectArrival();
  } else {
    shell.classList.add("has-portfolio-entry-constellation");
    schedulePortfolioEngineReadyGate();
  }
}

const PORTFOLIO_ARRIVAL_DURATION_MS = 860;
const PORTFOLIO_ARRIVAL_REDUCED_MOTION_DURATION_MS = 70;
const PORTFOLIO_ORIENTATION_START_OFFSET_MS = 820;
const PORTFOLIO_ORIENTATION_REDUCED_MOTION_START_OFFSET_MS = 28;
const PORTFOLIO_ORIENTATION_DURATION_MS = 620;
const PORTFOLIO_ORIENTATION_REDUCED_MOTION_DURATION_MS = 70;
const PORTFOLIO_FIRST_TRANSFER_DURATION_MS = 760;
const PORTFOLIO_FIRST_TRANSFER_REDUCED_MOTION_DURATION_MS = 80;
const PORTFOLIO_COORDINATE_SELECTOR = ".portfolio-beacon--world, .portfolio-beacon--system";
const PORTFOLIO_COORDINATE_ONLINE_TOTAL = 8;
const PORTFOLIO_ENGINE_READY_RETRY_MS = 80;
const PORTFOLIO_ENGINE_READY_MAX_WAIT_MS = 1600;
let portfolioArrivalTimer = 0;
let portfolioOrientationStartTimer = 0;
let portfolioOrientationTimer = 0;
let portfolioOrientationFocusCard = null;
let portfolioFirstTransferTimer = 0;
let portfolioFirstTransferTargetCard = null;
// Temporary Experience Build QA flag: direct /portfolio starts at Chapter 2 entry.
const PORTFOLIO_DIRECT_ENTRY_SEQUENCE_FOR_QA = true;
const PORTFOLIO_DIRECT_ENTRY_SEQUENCE_QA_CLEANUP_MS = 2360;
const PORTFOLIO_DIRECT_ARRIVAL_DURATION_MS = 720;
const PORTFOLIO_DIRECT_ARRIVAL_REDUCED_MOTION_DURATION_MS = 80;
let portfolioDirectArrivalTimer = 0;
let portfolioEngineReadyTimer = 0;
let portfolioEngineReadyFrame = 0;
let portfolioEngineReadyGateStartedAt = 0;
let portfolioDestinationIntroGeneration = 0;
let portfolioDestinationIntroPlayed = false;
let isHomePortfolioRouteHandoffPending = false;

function getPortfolioRouteContext() {
  return getRouteFromUrl(routePaths.portfolio);
}

function isPortfolioExperienceActive() {
  return window.location.pathname === routePaths.portfolio || shell?.dataset.shellRoute === "portfolio";
}

function applyPortfolioShellRouteContext() {
  if (!shell) {
    return;
  }

  updateShellRouteContext(getPortfolioRouteContext(), "portfolio");
}
function cancelPortfolioEngineReadyGate() {
  window.clearTimeout(portfolioEngineReadyTimer);
  portfolioEngineReadyTimer = 0;
  if (portfolioEngineReadyFrame) {
    window.cancelAnimationFrame(portfolioEngineReadyFrame);
    portfolioEngineReadyFrame = 0;
  }
  portfolioEngineReadyGateStartedAt = 0;
}

function clearPortfolioBranding({ reset = false } = {}) {
  portfolioBrandingGeneration += 1;
  if (!portfolioBranding) return;
  // Already-inactive Portfolio decoration has no tracks to retire during the covered Veil handoff.
  // getAnimations() would otherwise flush the partially mounted Harmony layout on every cleanup.
  const idleVeilHandoff = shell?.dataset.zhentoVeil === "true" && zhentoRhythmEntry?.promoting
    && portfolioBranding.hidden && !portfolioBranding.classList.contains("is-revealing")
    && !portfolioBranding.classList.contains("is-concealed");
  portfolioBranding.hidden = true;
  portfolioBranding.setAttribute("aria-hidden", "true");
  portfolioBranding.classList.remove("is-revealing", "is-concealed");
  if (!idleVeilHandoff) portfolioBranding.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  if (reset) delete portfolioBranding.dataset.established;
}

function showPortfolioBranding() {
  const header = portfolioBranding;
  if (!header || header.dataset.established || window.location.pathname !== routePaths.portfolio ||
    shell?.dataset.portfolioEngineReady !== "true" || shell.dataset.activeWorld !== "portfolio" || isPortfolioGatewayActive()) return;
  header.dataset.established = "true";
  header.hidden = false;
  header.setAttribute("aria-hidden", "false");
  if (isPortfolioEngineReducedMotion()) { showPortfolioDestinationIntro(); return; }
  const generation = ++portfolioBrandingGeneration;
  header.classList.add("is-revealing");
  Promise.all(header.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => {
    if (generation !== portfolioBrandingGeneration || header.hidden) return;
    header.classList.remove("is-revealing");
    showPortfolioDestinationIntro();
  }).catch(() => {});
}

function syncPortfolioBrandingSelection(worldName = shell?.dataset.activeWorld) {
  const header = portfolioBranding;
  if (!header) return;
  if (window.location.pathname !== routePaths.portfolio || shell?.dataset.portfolioEngineReady !== "true" || isPortfolioGatewayActive()) {
    clearPortfolioBranding({ reset: true });
    return;
  }
  if (!header.dataset.established) return;
  const restoring = worldName === "portfolio";
  if (isPortfolioEngineReducedMotion()) {
    clearPortfolioBranding();
    header.hidden = !restoring;
    header.setAttribute("aria-hidden", String(!restoring));
    return;
  }
  if (restoring && !header.hidden && !header.classList.contains("is-concealed")) return;
  if (!restoring && (header.hidden || header.classList.contains("is-concealed"))) return;
  // Read the current fade once. Interrupted ignition restores from dark, never a full-logo flash.
  const fromOpacity = header.hidden || (restoring && header.classList.contains("is-revealing"))
    ? 0 : Number(getComputedStyle(header).opacity);
  const generation = ++portfolioBrandingGeneration;
  header.getAnimations().forEach((animation) => animation.cancel());
  if (restoring) header.classList.remove("is-revealing", "is-concealed");
  else {
    header.classList.add("is-concealed");
    header.getAnimations({ subtree: true }).forEach((animation) => animation.pause());
  }
  header.hidden = false;
  header.setAttribute("aria-hidden", String(!restoring));
  const fade = header.animate([{ opacity: fromOpacity }, { opacity: restoring ? 1 : 0 }], {
    duration: 180, easing: "ease-out", fill: "forwards",
  });
  fade.id = restoring ? "portfolio-branding-restore" : "portfolio-branding-selection-fade";
  fade.finished.then(() => {
    if (generation !== portfolioBrandingGeneration) return;
    if (restoring) fade.cancel();
    else clearPortfolioBranding();
  }).catch(() => {});
}

function syncPortfolioBrandingMotion() {
  if (!isPortfolioEngineReducedMotion()) return;
  syncPortfolioBrandingSelection();
  if (portfolioDestinationIntro && !portfolioDestinationIntro.hidden) {
    const generation = ++portfolioDestinationIntroGeneration;
    portfolioDestinationIntro.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    if (portfolioDestinationIntro.classList.contains("is-cancelling")) clearPortfolioDestinationIntro();
    else completePortfolioDestinationIntro(generation);
  } else showPortfolioDestinationIntro();
}

function clearPortfolioDestinationIntro() {
  portfolioDestinationIntroGeneration += 1;
  if (!portfolioDestinationIntro) return;
  // Match branding: keep active cleanup, but avoid forcing layout for an idle, hidden prompt.
  const idleVeilHandoff = shell?.dataset.zhentoVeil === "true" && zhentoRhythmEntry?.promoting
    && portfolioDestinationIntro.hidden && !portfolioDestinationIntro.classList.contains("is-playing")
    && !portfolioDestinationIntro.classList.contains("is-cancelling");
  portfolioDestinationIntro.hidden = true;
  portfolioDestinationIntro.setAttribute("aria-hidden", "true");
  portfolioDestinationIntro.classList.remove("is-playing", "is-cancelling");
  if (!idleVeilHandoff) portfolioDestinationIntro.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
}

function cancelPortfolioDestinationIntro({ immediate = false } = {}) {
  const prompt = portfolioDestinationIntro;
  // Consume this arrival even when selection cancels the invitation before branding settles.
  portfolioDestinationIntroPlayed = true;
  if (!prompt || prompt.hidden) { clearPortfolioDestinationIntro(); return; }
  if (immediate || isPortfolioEngineReducedMotion()) {
    clearPortfolioDestinationIntro();
    return;
  }
  if (prompt.classList.contains("is-cancelling")) return;
  const generation = ++portfolioDestinationIntroGeneration;
  // Freeze the current reveal, suppress fragments, and fade without delaying selection.
  prompt.classList.add("is-cancelling");
  const fade = prompt.getAnimations().find((animation) => animation.animationName === "portfolioDestinationIntroCancel");
  if (!fade) { clearPortfolioDestinationIntro(); return; }
  fade.finished.then(() => {
    if (generation === portfolioDestinationIntroGeneration) clearPortfolioDestinationIntro();
  }).catch(() => {});
}

function completePortfolioDestinationIntro(generation) {
  // The shared reduced-motion CSS suppresses all CSS animations; a static native hold still owns cleanup.
  if (isPortfolioEngineReducedMotion()) {
    const hold = portfolioDestinationIntro.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1000 });
    hold.id = "portfolio-destination-intro-hold";
  }
  const animations = portfolioDestinationIntro.getAnimations({ subtree: true });
  Promise.all(animations.map((animation) => animation.finished)).then(() => {
    if (generation === portfolioDestinationIntroGeneration) clearPortfolioDestinationIntro();
  }).catch(() => {});
}

function showPortfolioDestinationIntro() {
  if (!portfolioDestinationIntro || portfolioDestinationIntroPlayed ||
    window.location.pathname !== routePaths.portfolio || shell?.dataset.portfolioEngineReady !== "true" ||
    shell.dataset.activeWorld !== "portfolio" || isPortfolioGatewayActive()) return;
  portfolioDestinationIntroPlayed = true;
  clearPortfolioDestinationIntro();
  const generation = portfolioDestinationIntroGeneration;
  portfolioDestinationIntro.hidden = false;
  portfolioDestinationIntro.setAttribute("aria-hidden", "false");
  portfolioDestinationIntro.classList.add("is-playing");
  completePortfolioDestinationIntro(generation);
}

function clearPortfolioEngineReadyState(options = {}) {
  clearPortfolioBranding({ reset: true });
  clearPortfolioDestinationIntro();
  portfolioDestinationIntroPlayed = false;
  setPortfolioZhentoIdentification(false);
  cancelPortfolioEngineReadyGate();
  clearPortfolioEngineScan();
  stopPortfolioEngineLightning();
  hidePortfolioEngineProjection({ immediate: true });
  setPortfolioBeaconHotspotsEnabled(false);
  if (!options.preserveWorld) {
    setPortfolioActiveWorld("portfolio");
  }
  if (!shell) {
    return;
  }

  shell.classList.remove("has-portfolio-coordinates-online", "is-portfolio-engine-ready");
  delete shell.dataset.portfolioCoordinatesOnline;
  delete shell.dataset.portfolioEngineReady;
  syncPortfolioGatewayTriggerState();
}

function getPortfolioCoordinateElements() {
  return Array.from(document.querySelectorAll(PORTFOLIO_COORDINATE_SELECTOR));
}

function isPortfolioCoordinateOnline(coordinate) {
  if (!coordinate) {
    return false;
  }

  const styles = window.getComputedStyle(coordinate);
  if (styles.display === "none" || styles.visibility === "hidden" || Number(styles.opacity) <= 0.1) {
    return false;
  }

  const bounds = coordinate.getBoundingClientRect();
  return bounds.width > 0 && bounds.height > 0;
}

function arePortfolioCoordinatesOnline() {
  if (
    !shell ||
    !isPortfolioExperienceActive() ||
    !shell.classList.contains("has-entered-hub") ||
    !shell.classList.contains("has-portfolio-entry-constellation") ||
    shell.classList.contains("is-module-view")
  ) {
    return false;
  }

  const coordinates = getPortfolioCoordinateElements();
  return coordinates.length === PORTFOLIO_COORDINATE_ONLINE_TOTAL && coordinates.every(isPortfolioCoordinateOnline);
}

function markPortfolioEngineReady() {
  if (!arePortfolioCoordinatesOnline()) {
    return false;
  }

  cancelPortfolioEngineReadyGate();
  shell.classList.add("has-portfolio-coordinates-online", "is-portfolio-engine-ready");
  shell.dataset.portfolioCoordinatesOnline = String(PORTFOLIO_COORDINATE_ONLINE_TOTAL);
  shell.dataset.portfolioEngineReady = "true";
  setPortfolioBeaconHotspotsEnabled(true);
  syncPortfolioGatewayTriggerState();
  startPortfolioEngineLightning();
  completeHomePortfolioRouteHandoff();
  showPortfolioBranding();
  shell.dispatchEvent(new CustomEvent("portfolio:engine-ready", {
    detail: { coordinateCount: PORTFOLIO_COORDINATE_ONLINE_TOTAL },
  }));
  return true;
}

function resolvePortfolioEngineReadyGate() {
  portfolioEngineReadyFrame = 0;
  if (markPortfolioEngineReady()) {
    return;
  }

  if (
    portfolioEngineReadyGateStartedAt &&
    window.performance.now() - portfolioEngineReadyGateStartedAt >= PORTFOLIO_ENGINE_READY_MAX_WAIT_MS
  ) {
    cancelPortfolioEngineReadyGate();
    return;
  }

  portfolioEngineReadyTimer = window.setTimeout(() => {
    portfolioEngineReadyTimer = 0;
    portfolioEngineReadyFrame = window.requestAnimationFrame(resolvePortfolioEngineReadyGate);
  }, PORTFOLIO_ENGINE_READY_RETRY_MS);
}

function schedulePortfolioEngineReadyGate() {
  clearPortfolioEngineReadyState();
  if (!shell || !isPortfolioExperienceActive() || !shell.classList.contains("has-entered-hub")) {
    return;
  }

  portfolioEngineReadyGateStartedAt = window.performance.now();
  portfolioEngineReadyFrame = window.requestAnimationFrame(resolvePortfolioEngineReadyGate);
}

function clearPortfolioDirectArrivalState() {
  window.clearTimeout(portfolioDirectArrivalTimer);
  portfolioDirectArrivalTimer = 0;
  if (shell) {
    shell.classList.remove("is-portfolio-direct-arriving");
  }
}

function clearPortfolioFirstTransferState() {
  window.clearTimeout(portfolioFirstTransferTimer);
  portfolioFirstTransferTimer = 0;
  if (portfolioFirstTransferTargetCard) {
    portfolioFirstTransferTargetCard.classList.remove("is-first-transfer-target");
    portfolioFirstTransferTargetCard = null;
  }
  if (shell) {
    shell.classList.remove("is-portfolio-transferring");
    [
      "--portfolio-transfer-source-x",
      "--portfolio-transfer-source-y",
      "--portfolio-transfer-target-x",
      "--portfolio-transfer-target-y",
      "--portfolio-transfer-impact-x",
      "--portfolio-transfer-impact-y",
      "--portfolio-transfer-distance",
      "--portfolio-transfer-angle",
    ].forEach((propertyName) => shell.style.removeProperty(propertyName));
  }
}

function getPortfolioFirstTransferTarget() {
  if (!portfolioHub) {
    return null;
  }

  return portfolioEntryTarget || getCenteredHubCard();
}

function startPortfolioFirstTransfer() {
  if (!shell || !portfolioHub || !shell.classList.contains("has-entered-hub")) {
    return;
  }

  clearPortfolioFirstTransferState();
  portfolioFirstTransferTargetCard = getPortfolioFirstTransferTarget();
  if (!portfolioFirstTransferTargetCard) {
    return;
  }

  const cardRect = portfolioFirstTransferTargetCard.getBoundingClientRect();
  const sourceX = window.innerWidth * 0.5;
  const sourceY = window.innerHeight * 0.5;
  const targetImpactX = 0.5;
  const targetImpactY = 0.38;
  const targetX = cardRect.left + cardRect.width * targetImpactX;
  const targetY = cardRect.top + cardRect.height * targetImpactY;
  const deltaX = targetX - sourceX;
  const deltaY = targetY - sourceY;
  const distance = Math.hypot(deltaX, deltaY);
  const angle = Math.atan2(deltaY, deltaX);

  shell.style.setProperty("--portfolio-transfer-source-x", `${sourceX}px`);
  shell.style.setProperty("--portfolio-transfer-source-y", `${sourceY}px`);
  shell.style.setProperty("--portfolio-transfer-target-x", `${targetX}px`);
  shell.style.setProperty("--portfolio-transfer-target-y", `${targetY}px`);
  shell.style.setProperty("--portfolio-transfer-impact-x", `${targetImpactX * 100}%`);
  shell.style.setProperty("--portfolio-transfer-impact-y", `${targetImpactY * 100}%`);
  shell.style.setProperty("--portfolio-transfer-distance", `${distance}px`);
  shell.style.setProperty("--portfolio-transfer-angle", `${angle}rad`);
  portfolioFirstTransferTargetCard.classList.add("is-first-transfer-target");
  shell.classList.add("is-portfolio-transferring");

  const transferDuration = reducedMotion.matches
    ? PORTFOLIO_FIRST_TRANSFER_REDUCED_MOTION_DURATION_MS
    : PORTFOLIO_FIRST_TRANSFER_DURATION_MS;
  portfolioFirstTransferTimer = window.setTimeout(clearPortfolioFirstTransferState, transferDuration);
}

function startPortfolioDirectArrival() {
  if (
    !shell ||
    !portfolioHub ||
    !shell.classList.contains("has-entered-hub") ||
    shell.classList.contains("is-module-view") ||
    shell.classList.contains("is-portfolio-arriving") ||
    shell.classList.contains("is-portfolio-orienting") ||
    window.location.pathname !== routePaths.portfolio
  ) {
    return;
  }

  clearPortfolioDirectArrivalState();
  shell.classList.add("is-portfolio-direct-arriving");
  const directArrivalDuration = reducedMotion.matches
    ? PORTFOLIO_DIRECT_ARRIVAL_REDUCED_MOTION_DURATION_MS
    : PORTFOLIO_DIRECT_ARRIVAL_DURATION_MS;
  portfolioDirectArrivalTimer = window.setTimeout(clearPortfolioDirectArrivalState, directArrivalDuration);
}

function clearPortfolioArrivalState() {
  window.clearTimeout(portfolioArrivalTimer);
  window.clearTimeout(portfolioOrientationStartTimer);
  clearPortfolioFirstTransferState();
  portfolioArrivalTimer = 0;
  portfolioOrientationStartTimer = 0;
  if (shell) {
    shell.classList.remove("is-portfolio-arriving");
    if (!isPortfolioExperienceActive()) {
      clearPortfolioEngineReadyState();
    }
  }
}

function clearPortfolioOrientationState() {
  window.clearTimeout(portfolioOrientationTimer);
  portfolioOrientationTimer = 0;
  if (portfolioOrientationFocusCard) {
    portfolioOrientationFocusCard.classList.remove("is-world-focus-target");
    portfolioOrientationFocusCard = null;
  }
  if (shell) {
    shell.classList.remove("is-portfolio-orienting");
  }
}

function startPortfolioOrientation() {
  portfolioOrientationStartTimer = 0;
  if (
    !shell ||
    !portfolioHub ||
    !shell.classList.contains("has-entered-hub") ||
    shell.classList.contains("is-module-view") ||
    !isPortfolioExperienceActive()
  ) {
    return;
  }

  clearPortfolioOrientationState();
  portfolioOrientationFocusCard = getCenteredHubCard();
  if (!portfolioOrientationFocusCard) {
    return;
  }
  portfolioOrientationFocusCard.classList.add("is-world-focus-target");
  shell.classList.add("is-portfolio-orienting");

  const orientationDuration = reducedMotion.matches
    ? PORTFOLIO_ORIENTATION_REDUCED_MOTION_DURATION_MS
    : PORTFOLIO_ORIENTATION_DURATION_MS;
  portfolioOrientationTimer = window.setTimeout(clearPortfolioOrientationState, orientationDuration);
}

function startPortfolioArrival() {
  if (!shell || !portfolioHub) {
    return;
  }

  clearPortfolioArrivalState();
  clearPortfolioOrientationState();
  // Portfolio Entry Sequence receives the post-click energy under /portfolio ownership.
  shell.classList.add("is-portfolio-arriving");
  startPortfolioFirstTransfer();
  const arrivalDuration = reducedMotion.matches
    ? PORTFOLIO_ARRIVAL_REDUCED_MOTION_DURATION_MS
    : PORTFOLIO_ARRIVAL_DURATION_MS;
  const orientationStartOffset = reducedMotion.matches
    ? PORTFOLIO_ORIENTATION_REDUCED_MOTION_START_OFFSET_MS
    : PORTFOLIO_ORIENTATION_START_OFFSET_MS;
  portfolioOrientationStartTimer = window.setTimeout(startPortfolioOrientation, orientationStartOffset);
  portfolioArrivalTimer = window.setTimeout(clearPortfolioArrivalState, arrivalDuration);
}

const HOME_PORTFOLIO_TRANSITION_CLEANUP_MS = 2360;
const HOME_PORTFOLIO_REDUCED_MOTION_CLEANUP_MS = 40;
let homePortfolioTransitionTimer = 0;
let homeEngageReadinessGeneration = 0;
let isHomeEngageReady = false;

function clearHomeEngageReadiness() {
  homeEngageReadinessGeneration += 1;
  isHomeEngageReady = false;
  if (startButton) startButton.disabled = true;
}

function isHomeEngagePresentationActive() {
  return Boolean(shell && startButton &&
    !document.documentElement.hasAttribute("data-v3-booting") &&
    !document.documentElement.hasAttribute("data-v3-home-boot-failed") &&
    window.isV3HomeStylesheetReady?.() &&
    getRouteFromUrl().name === "home" &&
    shell.classList.contains("is-home-route") &&
    !shell.classList.contains("has-entered-hub") &&
    !shell.classList.contains("is-home-transitioning") &&
    homeFrame?.getAttribute("aria-hidden") === "false");
}

function syncHomeEngageReadiness() {
  clearHomeEngageReadiness();
  if (!isHomeEngagePresentationActive()) return;

  const generation = homeEngageReadinessGeneration;
  const releaseInteraction = () => {
    if (generation !== homeEngageReadinessGeneration || !isHomeEngagePresentationActive()) return;
    isHomeEngageReady = true;
    startButton.disabled = false;
  };
  if (reducedMotion.matches) {
    releaseInteraction();
    return;
  }

  // Follow the existing CSS reveal, including a reveal completed before Shell boot.
  // Cancellation rejects finished; a new Home arrival/motion setting invalidates this generation.
  const reveal = document.querySelector(".home-identity-text--engage")?.getAnimations()
    .find((animation) => animation.animationName === "archiveEngageCommandForm");
  if (reveal?.playState === "finished") releaseInteraction();
  else if (reveal) reveal.finished.then(releaseInteraction, () => {
    // CSS can settle reduced motion before the media-query change event is delivered.
    if (reducedMotion.matches) releaseInteraction();
  });
}

function clearHomePortfolioTransitionState() {
  window.clearTimeout(homePortfolioTransitionTimer);
  homePortfolioTransitionTimer = 0;
  if (shell) {
    const shouldRevealFirstConstellation = shell.classList.contains("is-portfolio-entry-sequence") &&
      isPortfolioExperienceActive() &&
      shell.classList.contains("has-entered-hub");
    shell.classList.remove("is-portfolio-entry-sequence", "is-home-transitioning", "is-engage-activated");
    shell.classList.toggle("has-portfolio-entry-constellation", shouldRevealFirstConstellation);
    if (shouldRevealFirstConstellation) {
      schedulePortfolioEngineReadyGate();
    } else {
      clearPortfolioEngineReadyState();
    }
  }
  if (startButton) {
    startButton.setAttribute("aria-busy", "false");
  }
}

function activatePortfolioEntrySequenceState() {
  if (!shell) {
    return;
  }

  window.clearTimeout(homePortfolioTransitionTimer);
  homePortfolioTransitionTimer = 0;
  clearPortfolioEngineReadyState();
  shell.classList.remove("has-portfolio-entry-constellation");
  shell.classList.add("is-portfolio-entry-sequence", "is-home-transitioning", "is-engage-activated");
  if (startButton) {
    startButton.setAttribute("aria-busy", "true");
  }
}

function schedulePortfolioEntrySequenceCleanup(cleanupDelayOverride) {
  const transitionCleanupDelay = Number.isFinite(cleanupDelayOverride)
    ? cleanupDelayOverride
    : reducedMotion.matches
      ? HOME_PORTFOLIO_REDUCED_MOTION_CLEANUP_MS
      : HOME_PORTFOLIO_TRANSITION_CLEANUP_MS;

  if (transitionCleanupDelay <= 0) {
    clearHomePortfolioTransitionState();
    return;
  }

  homePortfolioTransitionTimer = window.setTimeout(clearHomePortfolioTransitionState, transitionCleanupDelay);
}

function startPortfolioDirectEntrySequenceForQA() {
  if (!PORTFOLIO_DIRECT_ENTRY_SEQUENCE_FOR_QA || !shell || window.location.pathname !== routePaths.portfolio) {
    return;
  }

  const directEntryStartDelay = reducedMotion.matches ? 0 : 60;
  window.setTimeout(() => {
    if (!shell || window.location.pathname !== routePaths.portfolio || shell.classList.contains("is-portfolio-entry-sequence")) {
      return;
    }

    activatePortfolioEntrySequenceState();
    startPortfolioArrival();
    schedulePortfolioEntrySequenceCleanup(
      reducedMotion.matches ? HOME_PORTFOLIO_REDUCED_MOTION_CLEANUP_MS : PORTFOLIO_DIRECT_ENTRY_SEQUENCE_QA_CLEANUP_MS
    );
  }, directEntryStartDelay);
}

// ENGAGE keeps browser history on /home until the Portfolio Engine is visibly live.
function completeHomePortfolioRouteHandoff() {
  if (!isHomePortfolioRouteHandoffPending) {
    return;
  }

  isHomePortfolioRouteHandoffPending = false;
  homePortfolioTransitionTimer = 0;
  const portfolioRoute = getPortfolioRouteContext();
  if (window.location.pathname !== routePaths.portfolio) {
    pushRouteUrl(routePaths.portfolio, { fromHomeEngage: true });
  }
  applyPortfolioShellRouteContext();
  updateShellBreadcrumb(portfolioRoute);
  updateShellBackState(portfolioRoute);
  stabilizeShellViewport(portfolioRoute, { historyState: { fromHomeEngage: true } });
  shellRenderedRoute = portfolioRoute;
  try { window.__v3AnalyticsBoot?.commit(portfolioRoute); } catch { /* Analytics is optional. */ }
}

function beginHomePortfolioTransition() {
  if (
    !shell ||
    !startButton ||
    !isHomeEngageReady ||
    !isHomeEngagePresentationActive() ||
    startButton.disabled ||
    shell.classList.contains("is-portfolio-entry-sequence") ||
    shell.classList.contains("is-home-transitioning") ||
    shell.classList.contains("is-engage-activated") ||
    shell.classList.contains("has-entered-hub")
  ) {
    return;
  }

  clearHomeEngageReadiness();
  isHomePortfolioRouteHandoffPending = true;
  activatePortfolioEntrySequenceState();
  revealHub({
    shouldPlayPortfolioArrival: true,
    shouldUsePortfolioShellRouteContext: true,
  });
  schedulePortfolioEntrySequenceCleanup();
}

if (shell && startButton && (window.v3HomeBoot?.beginInitialization() ?? true)) {
  renderGlobalMenu();
  initShellRailLogo();
  initShellMenu();
  document.addEventListener("click", handlePrivacyPolicyNavigation);
  privacyShell?.querySelector("[data-privacy-open-preferences]")?.addEventListener("click", handlePrivacyPreferences);
  privacyShell?.querySelector("[data-privacy-back]")?.addEventListener("click", handlePrivacyBack);
  adminShell?.querySelector("[data-admin-return]")?.addEventListener("click", handleAdminReturn);
  window.addEventListener("pagehide", cancelAdminStationTravel);
  adminShell?.querySelector("[data-admin-open-api]")?.addEventListener("click", event => handleAdminStationNavigation(event, "api"));
  adminShell?.querySelector("[data-admin-api-back]")?.addEventListener("click", event => handleAdminStationNavigation(event, "deck"));
  adminShell?.querySelector("[data-admin-open-database]")?.addEventListener("click", event => handleAdminStationNavigation(event, "database"));
  adminShell?.querySelector("[data-admin-database-back]")?.addEventListener("click", event => handleAdminStationNavigation(event, "deck"));
  adminShell?.querySelector("[data-admin-open-imports]")?.addEventListener("click", event => handleAdminStationNavigation(event, "imports"));
  adminShell?.querySelector("[data-admin-imports-back]")?.addEventListener("click", event => handleAdminStationNavigation(event, "deck"));
  adminShell?.querySelector("[data-admin-open-system]")?.addEventListener("click", event => handleAdminStationNavigation(event, "system"));
  adminShell?.querySelector("[data-admin-system-back]")?.addEventListener("click", event => handleAdminStationNavigation(event, "deck"));
  initPortfolioBeaconHotspots();
  initPortfolioEngineLightning();
  initPrototypeEngineReturnEmitter();
  startButton.setAttribute("aria-busy", "false");
  setActiveGlobalNav("home");
  startButton.addEventListener("click", beginHomePortfolioTransition);
  updateViewportMetrics();
  if (railMenuTrigger) {
    railMenuTrigger.addEventListener("click", openGlobalMenu);
  }
  if (shellBackButton) {
    shellBackButton.addEventListener("click", performShellBack);
  }
  if (globalMenuBackdrop) {
    globalMenuBackdrop.addEventListener("click", closeGlobalMenu);
  }
  if (globalMenuClose) {
    globalMenuClose.addEventListener("click", closeGlobalMenu);
  }
  globalNavButtons.forEach((button) => {
    button.addEventListener("click", handleGlobalMenuAction);
  });
  moduleCards.forEach((card) => {
    card.addEventListener("click", () => {
      if (card.dataset.moduleCard === "music") {
        navigateToRoute(routePaths.music);
        return;
      }
      if (card.dataset.moduleCard === "wrestling") {
        navigateToRoute(routePaths.wrestling);
        return;
      }

      showModulePlaceholder(card.dataset.moduleCard);
    });
  });
  if (moduleBack) {
    moduleBack.addEventListener("click", () => {
      const targetRoute = getRouteFromUrl(routePaths.portfolio);
      runShellBackSweep(targetRoute, () => {
        revealHub();
        shellRenderedRoute = targetRoute;
      }, true);
    });
  }
  if (ringArchiveBack) {
    ringArchiveBack.addEventListener("click", () => {
      const targetRoute = getRouteFromUrl(routePaths.portfolio);
      runShellBackSweep(targetRoute, () => {
        revealHub();
        shellRenderedRoute = targetRoute;
      }, true);
    });
  }
  if (ringArchiveShows) {
    ringArchiveShows.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestlingShows);
    });
  }
  if (ringArchivePeople) {
    ringArchivePeople.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestlingPeople);
    });
  }
  if (ringArchiveVenues) {
    ringArchiveVenues.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestlingVenues);
    });
  }
  if (wrestlingPeopleBack) {
    wrestlingPeopleBack.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestling, { navigationDirection: "back" });
    });
  }
  if (wrestlingVenuesBack) {
    wrestlingVenuesBack.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestling, { navigationDirection: "back" });
    });
  }
  wrestlingShowEntries.forEach((entry) => {
    const showId = entry.dataset.wrestlingShowId;
    const showTitle = entry.querySelector(".wrestling-show-title")?.textContent?.trim();
    entry.setAttribute("role", "link");
    entry.tabIndex = 0;
    if (showTitle) {
      entry.setAttribute("aria-label", `Open ${showTitle}`);
    }
    entry.addEventListener("click", () => {
      if (showId) {
        navigateToRoute(`${routePaths.wrestlingShows}/${encodeURIComponent(showId)}`);
      }
    });
    entry.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        entry.click();
      }
    });
  });
  if (wrestlingShowDetailBack) {
    wrestlingShowDetailBack.addEventListener("click", () => {
      navigateToRoute(routePaths.wrestlingShows, { navigationDirection: "back" });
    });
  }
  if (wrestlingMatchGalleryBack) {
    wrestlingMatchGalleryBack.addEventListener("click", () => {
      const showRoute = wrestlingMatchGalleryShell?.dataset.wrestlingShowRoute;
      if (showRoute) {
        navigateToRoute(showRoute, { navigationDirection: "back" });
        return;
      }
      const showId = wrestlingMatchGalleryShell?.dataset.wrestlingShowId ||
        wrestlingMatchGalleryShell?.dataset.showId ||
        "warzone-26";
      navigateToRoute(`${routePaths.wrestlingShows}/${encodeURIComponent(showId)}`, { navigationDirection: "back" });
    });
  }
  wrestlingPhotoTiles.forEach((tile) => {
    const photoId = tile.dataset.wrestlingPhotoId;
    tile.addEventListener("click", () => {
      if (photoId) {
        if (tile.dataset.wrestlingLightboxRoute) {
          navigateToRoute(tile.dataset.wrestlingLightboxRoute);
          return;
        }
        const showId = tile.dataset.wrestlingShowId ||
          wrestlingMatchGalleryShell?.dataset.wrestlingShowId ||
          "warzone-26";
        const matchId = tile.dataset.wrestlingMatchRef ||
          wrestlingMatchGalleryShell?.dataset.wrestlingMatchRef ||
          tile.dataset.wrestlingMatchId ||
          wrestlingMatchGalleryShell?.dataset.wrestlingMatchId ||
          "1";
        const matchRoute = typeof getWrestlingMatchRouteUrlByIds === "function"
          ? getWrestlingMatchRouteUrlByIds(showId, matchId)
          : `${routePaths.wrestlingShows}/${encodeURIComponent(showId)}/match-${encodeURIComponent(matchId)}`;
        navigateToRoute(`${matchRoute}/photo/${encodeURIComponent(photoId)}`);
      }
    });
    tile.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        tile.click();
      }
    });
  });
  if (wrestlingLightboxPrev) {
    wrestlingLightboxPrev.addEventListener("click", () => {
      navigateToWrestlingPhoto(getWrestlingPhotoNumber(wrestlingLightboxShell?.dataset.photoNumber) - 1);
    });
  }
  if (wrestlingLightboxNext) {
    wrestlingLightboxNext.addEventListener("click", () => {
      navigateToWrestlingPhoto(getWrestlingPhotoNumber(wrestlingLightboxShell?.dataset.photoNumber) + 1);
    });
  }
  if (wrestlingLightboxShell) {
    let lightboxTouchStartX = 0;
    let lightboxTouchStartY = 0;
    wrestlingLightboxShell.addEventListener("touchstart", (event) => {
      const touch = event.changedTouches[0];
      lightboxTouchStartX = touch.clientX;
      lightboxTouchStartY = touch.clientY;
    }, { passive: true });
    wrestlingLightboxShell.addEventListener("touchend", (event) => {
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - lightboxTouchStartX;
      const deltaY = touch.clientY - lightboxTouchStartY;
      if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
        const currentPhoto = getWrestlingPhotoNumber(wrestlingLightboxShell.dataset.photoNumber);
        navigateToWrestlingPhoto(deltaX < 0 ? currentPhoto + 1 : currentPhoto - 1);
      }
    }, { passive: true });
  }
  if (typeof initMusicModule === "function") {
    initMusicModule();
  }
  if (typeof initWrestlingPeopleModule === "function") {
    initWrestlingPeopleModule();
  }
  seedShellHistoryIndex();
  const initialRoute = getRouteFromUrl();
  syncRouteFromLocation({
    historyState: window.history.state,
    shouldPlayDirectPortfolioArrival: false,
    shouldPlayDirectPortfolioEntrySequence: PORTFOLIO_DIRECT_ENTRY_SEQUENCE_FOR_QA && initialRoute.name === "portfolio",
  });
  // Home owns its initialization milestone; Daïion additionally awaits decoded artwork.
  if (!document.documentElement.hasAttribute("data-v3-home-boot") && !document.documentElement.hasAttribute("data-v3-daiion-boot")) {
    document.documentElement.removeAttribute("data-v3-booting");
    syncHomeEngageReadiness();
  }
  window.addEventListener("pagehide", clearHomeEngageReadiness);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) syncHomeEngageReadiness();
  });
  let interruptedHarmonyEntry = null;
  const rememberUnfinishedHarmony = () => {
    if (shell.dataset.harmonyVenuePassage === "handoff") interruptedHarmonyEntry = v3RouteContext.entry;
  };
  // Capture the forward ownership before its local listeners clean up the temporary title.
  window.addEventListener("popstate", rememberUnfinishedHarmony, { capture: true });
  window.addEventListener("click", event => {
    if (event.target?.closest?.("[data-prototype-engine-return], [data-shell-back], [data-venue-detail-back]")) rememberUnfinishedHarmony();
  }, { capture: true });
  window.addEventListener("popstate", (event) => {
    const failedVeil = Boolean(zhentoRhythmEntry?.rollingBack);
    const failedHall = Boolean(daiionPortalEntry?.crossHall && daiionPortalEntry.rollingBack);
    if (daiionPortalEntry?.crossHall) resetDaiionCrusadesConvergencePrototype();
    const interruptedHarmony = interruptedHarmonyEntry === v3RouteContext.entry;
    interruptedHarmonyEntry = null;
    resetShellMenu(); // Also clear before same-route local-history handlers return.
    cancelShellDataConduit("history");
    shellBackPendingEntry = null;
    if (handleIncidentHistory(event)) return;
    if (handleContactHistory(event)) return;
    if (handleCalendarHistory(event)) return;
    if (handleTrajectoryHistory(event)) return;
    try { window.__v3AnalyticsBoot?.protectAdmin(); } catch { /* Exclude arriving Admin before any mount or sweep. */ }
    checkpointV3Resume(true); // DOM still belongs to the departing context, although the URL has changed.
    if (handleSetDossierHistory(event)) return;
    if (handleShellLocalDrilldownHistory(event)) return;
    cancelBandRecordOpening();
    cancelZhentoRhythmEntry();
    const targetRoute = getRouteFromUrlWithPrototypePrecedence();
    const historyState = event.state;
    const targetIndex = getShellHistoryIndex(historyState);
    const isBack = targetIndex !== null && shellHistoryIndex !== null && targetIndex < shellHistoryIndex;
    const isAdjacentBack = isBack && targetIndex === shellHistoryIndex - 1;
    shellHistoryIndex = targetIndex;
    const restore = () => {
      syncRoute(targetRoute, { historyState, navigationCause: 'back-forward' });
      if (typeof stabilizeShellViewport === "function") stabilizeShellViewport(targetRoute, { historyState });
      try { window.__v3AnalyticsBoot?.commit(targetRoute); } catch { /* Analytics is optional. */ }
    };
    if (failedVeil || failedHall) { cancelShellBackSweep(); restore(); return; }
    if (isAdjacentBack && interruptedHarmony && shellRenderedRoute?.name === "music-venue-detail" && targetRoute.name === "music-venues") {
      cancelShellBackSweep();
      restore();
      return;
    }
    if (isAdjacentBack && startMusicPersonNoteReturn(shellRenderedRoute, targetRoute, historyState, restore)) {
      cancelShellBackSweep();
      return;
    }
    if (isAdjacentBack && startHarmonyVenueReturn(shellRenderedRoute, targetRoute, historyState, restore)) {
      cancelShellBackSweep();
      return;
    }
    runShellBackSweep(targetRoute, restore, isBack);
  });
  if (hubCarousel) {
    hubCarousel.addEventListener("scroll", scheduleSpotlightSync, { passive: true });
    syncSpotlightFromCarousel();
  }
  syncAmbientMotion();
  if (typeof reducedMotion.addEventListener === "function") {
    reducedMotion.addEventListener("change", syncHomeEngageReadiness);
    reducedMotion.addEventListener("change", syncShellBackSweepMotion);
    reducedMotion.addEventListener("change", syncAmbientMotion);
    reducedMotion.addEventListener("change", syncPortfolioEngineLightningMotion);
    reducedMotion.addEventListener("change", syncPortfolioBrandingMotion);
    reducedMotion.addEventListener("change", syncDaiionGatewayMotion);
  } else if (typeof reducedMotion.addListener === "function") {
    reducedMotion.addListener(syncHomeEngageReadiness);
    reducedMotion.addListener(syncShellBackSweepMotion);
    reducedMotion.addListener(syncAmbientMotion);
    reducedMotion.addListener(syncPortfolioEngineLightningMotion);
    reducedMotion.addListener(syncPortfolioBrandingMotion);
    reducedMotion.addListener(syncDaiionGatewayMotion);
  }
  window.addEventListener("resize", () => { cancelZhentoRhythmEntry(); updateViewportMetrics(); fitZhentoLowerThirdBody(); });
  window.addEventListener("pagehide", cancelZhentoRhythmEntry);
  window.addEventListener("pagehide", () => { if (daiionPortalEntry?.crossHall) resetDaiionCrusadesConvergencePrototype(); });
  window.addEventListener("pagehide", () => { cancelDaiionSelectorMorph(); setDaiionInformationContext(); });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) { cancelDaiionSelectorMorph(); cancelDaiionLoreContext(false); }
  });
  window.addEventListener("resize", fitDaiionLoreBody);
  window.visualViewport?.addEventListener("resize", fitDaiionLoreBody);
  window.addEventListener("pagehide", () => {
    cancelZhentoSelectorMorph();
    cancelZhentoInformationContext(false);
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      cancelZhentoInformationContext(false);
      cancelZhentoSelectorMorph(true);
    }
  });
  reducedMotion.addEventListener("change", () => {
    if (!zhentoRhythmEntry || !reducedMotion.matches) return;
    const shouldEnter = !zhentoRhythmEntry.promoted && getRouteFromUrl().name === (zhentoRhythmEntry.sourceRouteName || "music");
    const targetUrl = zhentoRhythmEntry.url, options = zhentoRhythmEntry.options || {};
    cancelZhentoRhythmEntry();
    if (shouldEnter) navigateToRoute(targetUrl, options);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => { updateViewportMetrics(); fitZhentoLowerThirdBody(); });
    window.visualViewport.addEventListener("scroll", updateViewportMetrics);
  }
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && globalMenuDrawer && !globalMenuDrawer.hidden) {
      closeGlobalMenu();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      cancelV3ResumeRestore();
      v3RouteContext = { ...v3RouteContext, navigationCause: 'bfcache', skipEntryAnimation: true, isResume: true, pending: false };
      if (interruptedDaiionLandingArtwork && getRouteFromUrl().name === "wrestling") showBattlegroundGatewayArrivalSurface();
      interruptedDaiionLandingArtwork = false;
      if (getRouteFromUrl().name === "set-detail" && setDossierVisit) {
        setDossierVisit.context = v3RouteContext;
        if (setFeaturedPhotoLoad) setFeaturedPhotoLoad.context = v3RouteContext;
        setSetArchiveReadoutVisible(true);
        beginSetDossierLocalRestore(history.state?.setDossier?.ui || {});
      }
      updateViewportMetrics(); updateShellBackState(getRouteFromUrl()); syncAmbientMotion(); syncPortfolioEngineLightningMotion();
    }
  });
  window.addEventListener("pagehide", () => {
    interruptedDaiionLandingArtwork = Boolean(daiionLandingArtwork);
    cancelDaiionLandingArtwork();
    if (daiionGatewayTransition) {
      if (daiionGatewayTransition.promoted) daiionGatewayTransition.finishImmediately();
      else clearPortfolioGatewayState();
    }
    cancelDaiionDestinationDeparture(true);
    cancelShellBackSweep();
    setShellDrawerLock(false);
    window.clearTimeout(portfolioArrivalTimer);
    window.clearTimeout(portfolioOrientationStartTimer);
    window.clearTimeout(portfolioDirectArrivalTimer);
    window.clearTimeout(portfolioOrientationTimer);
    window.clearTimeout(portfolioFirstTransferTimer);
    clearPortfolioBranding({ reset: true });
    clearPortfolioDestinationIntro();
    cancelPortfolioEngineReadyGate();
    stopPortfolioEngineLightning();
    window.clearTimeout(drawerCloseTimer);
    if (spotlightFrame) {
      window.cancelAnimationFrame(spotlightFrame);
    }
  });
  // One Home presentation milestone releases visibility and the paused CSS story together.
  // Asset/API loading continues independently; route returns never re-arm the boot mask.
  if (document.documentElement.hasAttribute("data-v3-home-boot")) {
    window.v3HomeBoot?.complete(syncHomeEngageReadiness);
  }
  try { window.__v3AnalyticsBoot?.activate(); } catch { /* Readiness/consent remain independent of the Shell. */ }
}
