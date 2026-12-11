/* Admin owns its local login state; the bearer exists only in this document's memory. */
(function () {
  "use strict";
  // Display only: transport timestamps and authentication deadlines keep their original values.
  let adminEasternFormatter = null;
  function parseAdminTimestamp(value) {
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
    if (typeof value !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const days = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || Number(match[4]) > 23 || Number(match[5]) > 59 || Number(match[6]) > 59 ||
        match[7] !== "Z" && (Number(match[7].slice(1, 3)) > 23 || Number(match[7].slice(4, 6)) > 59)) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : null;
  }
  function formatAdminDateTime(value, fallback = "—") {
    const date = parseAdminTimestamp(value);
    if (!date) return fallback;
    try {
      adminEasternFormatter ||= new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZoneName: "short" });
      const parts = Object.fromEntries(adminEasternFormatter.formatToParts(date).map(part => [part.type, part.value]));
      return `${parts.month} ${parts.day}, ${parts.year} · ${parts.hour}:${parts.minute} ${parts.dayPeriod} ${parts.timeZoneName}`;
    } catch { return fallback; }
  }

  const API = "https://vmpix-data.onrender.com/api/v3/admin/auth";
  const host = document.querySelector("[data-admin-shell]");
  const password = host?.querySelector("[data-admin-password]");
  const toggle = host?.querySelector("[data-admin-password-toggle]");
  const connect = host?.querySelector("[data-admin-connect]");
  const feedback = host?.querySelector("[data-admin-feedback]");
  const stage = host?.querySelector("[data-admin-stage]");
  const loginPanel = host?.querySelector(".admin-login");
  const loginTitle = host?.querySelector("#admin-access-title");
  const deck = host?.querySelector("[data-admin-console]");
  const deckTitle = host?.querySelector("#admin-console-title");
  const deckFeedback = host?.querySelector("[data-admin-console-feedback]");
  const deckLogout = host?.querySelector("[data-admin-console-logout]");
  const deckReturn = host?.querySelector("[data-admin-console-return]");
  const returnLink = host?.querySelector("[data-admin-return]");
  const apiOpen = host?.querySelector("[data-admin-open-api]");
  const apiPanel = host?.querySelector("[data-admin-api-station]");
  const apiTitle = host?.querySelector("#admin-api-title");
  const apiLogout = host?.querySelector("[data-admin-api-logout]");
  const apiFeedback = host?.querySelector("[data-admin-api-feedback]");
  const apiCheck = host?.querySelector("[data-admin-api-check]");
  const apiStatus = host?.querySelector("[data-admin-api-status]");
  const apiDetail = host?.querySelector("[data-admin-api-detail]");
  const apiConnection = host?.querySelector("[data-admin-api-connection]");
  const apiResponse = host?.querySelector("[data-admin-api-response]");
  const apiVerified = host?.querySelector("[data-admin-api-verified]");
  const databaseOpen = host?.querySelector("[data-admin-open-database]");
  const databasePanel = host?.querySelector("[data-admin-database-station]");
  const databaseTitle = host?.querySelector("#admin-database-title");
  const databaseLogout = host?.querySelector("[data-admin-database-logout]");
  const databaseFeedback = host?.querySelector("[data-admin-database-feedback]");
  const importsOpen = host?.querySelector("[data-admin-open-imports]");
  const importsPanel = host?.querySelector("[data-admin-imports-station]");
  const importsTitle = host?.querySelector("#admin-imports-title");
  const importsLogout = host?.querySelector("[data-admin-imports-logout]");
  const importsFeedback = host?.querySelector("[data-admin-imports-feedback]");
  const systemOpen = host?.querySelector("[data-admin-open-system]");
  const systemPanel = host?.querySelector("[data-admin-system-station]");
  const systemTitle = host?.querySelector("#admin-system-title");
  const systemLogout = host?.querySelector("[data-admin-system-logout]");
  const systemFeedback = host?.querySelector("[data-admin-system-feedback]");
  if (!host || !password || !toggle || !connect || !feedback || !stage || !loginPanel ||
      !loginTitle || !deck || !deckTitle || !deckFeedback || !deckLogout || !deckReturn || !returnLink ||
      !apiOpen || !apiPanel || !apiTitle || !apiLogout || !apiFeedback || !apiCheck ||
      !apiStatus || !apiDetail || !apiConnection || !apiResponse || !apiVerified) return;
  let active = false;
  let bearer = null;
  let expiresAt = 0;
  let state = "idle";
  let generation = 0;
  let controller = null;
  let requestedStation = "deck";
  let censusRun = null, censusReady = false;

  let visualGeneration = 0;
  let visualCleanup = null;
  let visualPhase = "login";
  const returnHome = returnLink.parentElement;
  const lastStationBody = deck.querySelector(".admin-console__station:last-of-type .admin-console__station-body");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  function surface(element, visible) {
    if (!visible && element.contains(document.activeElement)) document.activeElement.blur();
    element.hidden = !visible;
    element.toggleAttribute("inert", !visible);
    element.setAttribute("aria-hidden", String(!visible));
  }
  function cancelVisuals() {
    visualGeneration += 1;
    visualCleanup?.();
    visualCleanup = null;
    loginPanel.classList.remove("is-admin-collapsing");
    deck.classList.remove("is-admin-assembling", "is-admin-arriving");
  }
  function phase(value) { visualPhase = value; stage.dataset.adminPhase = value; }
  function focusTitle(title) { if (available()) title.focus({ preventScroll: true }); }
  function resetPresentation(shouldFocus = false) {
    const changed = visualPhase !== "login";
    resetSignal();
    surface(apiPanel, false);
    if (databasePanel) surface(databasePanel, false);
    if (importsPanel) surface(importsPanel, false);
    if (systemPanel) surface(systemPanel, false);
    stage.dataset.adminView = "deck";
    cancelVisuals();
    surface(deck, false);
    if (returnLink.parentElement !== returnHome) returnHome.appendChild(returnLink);
    surface(loginPanel, true);
    host.setAttribute("aria-labelledby", "admin-access-title");
    phase("login");
    if (changed && shouldFocus) focusTitle(loginTitle);
  }
  function visualTrack(element, animationName, onComplete) {
    const routeGeneration = generation;
    const ownVisual = visualGeneration;
    let completed = false;
    const complete = (event) => {
      if (event && (event.target !== element || event.animationName !== animationName)) return;
      if (completed) return;
      completed = true;
      cleanup();
      if (visualCleanup === cleanup) visualCleanup = null;
      if (ownVisual !== visualGeneration || routeGeneration !== generation || !available() || !bearer) return;
      onComplete();
    };
    const cleanup = () => {
      element.removeEventListener("animationend", complete);
      element.removeEventListener("animationcancel", complete);
    };
    visualCleanup = cleanup;
    element.addEventListener("animationend", complete);
    element.addEventListener("animationcancel", complete);
    // Missing/disabled presentation CSS must never leave a confirmed session behind an inert panel.
    const animations = typeof stage.getAnimations === "function" ? stage.getAnimations({ subtree: true }) : [];
    const animation = animations.find((item) => item.animationName === animationName && item.effect?.target === element);
    if (!animation) complete();
    else if (animation.finished) animation.finished.then(() => complete(), () => complete());
  }
  function revealDeck(shouldFocus = true) {
    surface(loginPanel, false);
    deckReturn.appendChild(returnLink);
    surface(deck, true);
    host.setAttribute("aria-labelledby", "admin-console-title");
    if (shouldFocus && !(["api", "database", "imports", "system"].includes(requestedStation) && visualPhase === "ready")) focusTitle(deckTitle);
  }
  function showDeck(shouldFocus = true) {
    cancelVisuals();
    phase("ready");
    revealDeck(shouldFocus);
    updateStationPresentation(shouldFocus);
  }
  function renderPresentation(animateArrival) {
    const deckState = state === "authenticated" || state === "logout-uncertain" ||
      state === "logging-out" && visualPhase !== "login";
    if (!deckState) { resetPresentation(available()); return; }
    if (visualPhase === "ready") { updateStationPresentation(); return; }
    if (visualPhase === "collapsing" || visualPhase === "assembling") {
      if (state !== "authenticated") showDeck(false);
      return;
    }
    if (!animateArrival || motionPreference.matches) {
      showDeck(); return;
    }
    cancelVisuals();
    if (loginPanel.contains(document.activeElement)) document.activeElement.blur();
    loginPanel.setAttribute("inert", "");
    loginPanel.setAttribute("aria-hidden", "true");
    // Both visual tracks start together; CSS owns the visible 200ms handoff.
    deck.hidden = false;
    deck.setAttribute("inert", "");
    deck.setAttribute("aria-hidden", "true");
    phase("collapsing");
    deck.classList.add("is-admin-arriving", "is-admin-assembling");
    loginPanel.classList.add("is-admin-collapsing");
    visualTrack(loginPanel, "adminLoginCollapse", () => {
      phase("assembling");
      revealDeck();
      visualTrack(lastStationBody, "adminConsoleBuild", () => {
        cancelVisuals();
        phase("ready");
        updateStationPresentation();
      });
    });
  }
  const settleReducedMotion = (event) => {
    if (event.matches && available() && bearer && ["collapsing", "assembling"].includes(visualPhase) &&
        ["authenticated", "logging-out", "logout-uncertain"].includes(state)) showDeck();
  };
  if (typeof motionPreference.addEventListener === "function") motionPreference.addEventListener("change", settleReducedMotion);
  else motionPreference.addListener?.(settleReducedMotion);

  function clearPassword() {
    password.value = "";
    password.type = "password";
    password.removeAttribute("aria-invalid");
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", "Show password");
    toggle.textContent = "SHOW";
  }
  function available() {
    return active && !host.hidden && !host.hasAttribute("inert") && host.getAttribute("aria-hidden") === "false";
  }
  function busy() { return ["connecting", "checking", "logging-out"].includes(state); }
  function present(next, message, animateArrival = false) {
    state = next;
    password.disabled = busy() || bearer !== null;
    toggle.disabled = password.disabled;
    connect.disabled = busy();
    connect.setAttribute("aria-busy", String(busy()));
    connect.textContent = state === "connecting" ? "CONNECTING…" : state === "checking" ? "CHECKING…" :
      state === "logging-out" ? "LOGGING OUT…" : state === "authenticated" || state === "logout-uncertain" ?
        "LOGOUT" : bearer ? "RETRY" : "CONNECT";
    feedback.textContent = message;
    deckFeedback.textContent = message;
    deckLogout.disabled = busy();
    deckLogout.setAttribute("aria-busy", String(busy()));
    deckLogout.textContent = state === "logging-out" ? "LOGGING OUT…" : "LOGOUT";
    apiLogout.disabled = busy();
    apiLogout.textContent = deckLogout.textContent;
    apiFeedback.textContent = message;
    if (databaseLogout) { databaseLogout.disabled = busy(); databaseLogout.textContent = deckLogout.textContent; }
    if (databaseFeedback) databaseFeedback.textContent = message;
    if (importsLogout) { importsLogout.disabled = busy(); importsLogout.setAttribute("aria-busy", String(busy())); importsLogout.textContent = deckLogout.textContent; }
    if (importsFeedback) importsFeedback.textContent = message;
    if (systemLogout) { systemLogout.disabled = busy(); systemLogout.setAttribute("aria-busy", String(busy())); systemLogout.textContent = deckLogout.textContent; }
    if (systemFeedback) systemFeedback.textContent = message;
    renderPresentation(animateArrival);
    updateStationControl();
  }
  function clearSession() { bearer = null; expiresAt = 0; resetDiagnosticReports(); resetMusicStatus(); resetQueryExplorer(); resetDatabaseOverview(); resetRecordsExplorer(); resetRelationships(); resetIntegrity(); resetImportOverview(); resetManualImports(); resetHistory(); resetConflicts(); resetProtection(); resetCensus(); }
  function cancelRequest() {
    generation += 1;
    controller?.abort();
    controller = null;
  }
  function expiry(value) {
    if (typeof value !== "string") return 0;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString() === value ? date.getTime() : 0;
  }
  function validPassword(value) {
    if (typeof value !== "string" || !value.length || value.length > 1024) return false;
    try { encodeURIComponent(value); return new TextEncoder().encode(value).length <= 1024; }
    catch { return false; }
  }
  async function request(pathname, method, body, token) {
    const ownController = new AbortController();
    controller = ownController;
    const timer = setTimeout(() => ownController.abort(), 15000);
    const headers = { Accept: "application/json", "X-V3-Admin-Request": "1" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const response = await fetch(`${API}/${pathname}`, {
        method, headers, body, signal: ownController.signal, mode: "cors", credentials: "omit",
        cache: "no-store", redirect: "error", referrerPolicy: "no-referrer"
      });
      const data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Unavailable");
      return { status: response.status, data };
    } finally {
      clearTimeout(timer);
      if (controller === ownController) controller = null;
    }
  }
  function current(at) { return at === generation && available(); }
  function unavailable() { return "Authentication is unavailable. Please try again."; }

  async function login() {
    if (!available() || busy()) return;
    if (!validPassword(password.value)) {
      password.setAttribute("aria-invalid", "true");
      feedback.textContent = password.value.length === 0 ? "Enter a password to continue." : "Enter a valid password of at most 1024 UTF-8 bytes.";
      password.focus();
      return;
    }
    const body = JSON.stringify({ password: password.value });
    clearPassword();
    const at = ++generation;
    present("connecting", "Connecting securely…");
    try {
      const result = await request("login", "POST", body);
      if (!current(at)) return;
      const deadline = expiry(result.data.expiresAt);
      if (result.status === 200 && result.data.ok === true && result.data.authenticated === true &&
          typeof result.data.token === "string" && /^[0-9a-f]{64}$/.test(result.data.token) && deadline > Date.now()) {
        bearer = result.data.token; expiresAt = deadline;
        present("authenticated", "Authenticated. Your session is active.", true);
      } else if (result.status === 401 && result.data.error === "invalid_credentials") {
        present("idle", "Incorrect password. Please try again.");
        password.setAttribute("aria-invalid", "true");
        password.focus();
      } else if (result.status === 429) {
        present("idle", "Too many attempts. Please wait before trying again.");
      } else present("idle", unavailable());
    } catch {
      if (current(at)) present("idle", "Connection failed. Please try again.");
    }
  }
  async function checkSession() {
    if (!available() || busy() || !bearer) return;
    if (expiresAt <= Date.now()) {
      clearSession(); present("idle", "Your session has expired. Connect again."); return;
    }
    const at = ++generation;
    present("checking", "Checking your session…");
    try {
      const result = await request("session", "GET", undefined, bearer);
      if (!current(at)) return;
      const deadline = expiry(result.data.expiresAt);
      if (result.status === 200 && result.data.ok === true && result.data.authenticated === true && deadline > Date.now()) {
        expiresAt = deadline; present("authenticated", "Authenticated. Your session is active.");
      } else if (result.status === 401) {
        clearSession(); present("idle", "Your session has expired or ended. Connect again.");
      } else present("unverified", "Session verification is unavailable. Retry before continuing.");
    } catch {
      if (current(at)) present("unverified", "Session verification failed. Please retry.");
    }
  }
  async function logout() {
    if (!available() || busy() || !bearer) return;
    cancelManualImports("Logout interrupted the request.");
    cancelCensus("Logout interrupted the census request.");
    resetSignal();
    const at = ++generation;
    present("logging-out", "Ending your session…");
    try {
      const result = await request("logout", "POST", undefined, bearer);
      if (!current(at)) return;
      if (result.status === 200 && result.data.ok === true && result.data.authenticated === false) {
        clearSession(); clearPassword(); present("idle", "Logged out. Connect again when ready.");
      } else present("logout-uncertain", "Logout could not be confirmed. Please retry LOGOUT.");
    } catch {
      if (current(at)) present("logout-uncertain", "Logout could not be confirmed. Please retry LOGOUT.");
    }
  }
  function prepareStationEntry() {
    if (available() && bearer && expiresAt <= Date.now()) {
      clearSession(); present("idle", "Your session has expired. Connect again."); return false;
    }
    return canEnterStation();
  }
  function canEnterStation() {
    return available() && state === "authenticated" && bearer !== null && expiresAt > Date.now() && visualPhase === "ready";
  }
  function updateStationControl() {
    updateCalendarControl();
    updateFacebookControl();
    apiOpen.disabled = !canEnterStation();
    apiOpen.setAttribute("aria-disabled", String(apiOpen.disabled));
    if (databaseOpen) { databaseOpen.disabled = !canEnterStation(); databaseOpen.setAttribute("aria-disabled", String(databaseOpen.disabled)); }
    if (importsOpen) { importsOpen.disabled = !canEnterStation(); importsOpen.setAttribute("aria-disabled", String(importsOpen.disabled)); }
    if (systemOpen) { systemOpen.disabled = !canEnterStation(); systemOpen.setAttribute("aria-disabled", String(systemOpen.disabled)); }
    updateImportOverviewControl();
    updateCensusControls();
    updateManualImportControls();
    updateHistoryControls();
    updateConflictsControls();
    updateProtectionControls();
    updateDatabaseControl();
    updateRecordsControl();
    updateRelationshipsControl();
    updateIntegrityControl();
    if (!signalBusy) apiCheck.disabled = !signalAllowed() || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null;
    updateMonitorControls();
  }
  function updateStationPresentation(shouldFocus = true) {
    if (available() && state === "authenticated" && bearer && expiresAt <= Date.now()) {
      clearSession(); present("idle", "Your session has expired. Connect again."); return;
    }
    const wasApi = stage.dataset.adminView === "api";
    const wasDatabase = stage.dataset.adminView === "database";
    const wasImports = stage.dataset.adminView === "imports";
    const wasSystem = stage.dataset.adminView === "system";
    const systemSelected = requestedStation === "system" && systemPanel && systemTitle && visualPhase === "ready" && bearer &&
      (state === "authenticated" && expiresAt > Date.now() || wasSystem && ["logging-out", "logout-uncertain"].includes(state));
    if (systemSelected) {
      if (wasApi) resetSignal();
      if (wasDatabase) { cancelDatabaseOverview(); cancelRecordsExplorer(); cancelRelationships(); cancelIntegrity(); }
      if (wasImports) { cancelImportOverview(); cancelHistory(); cancelConflicts(); cancelShowResolver("You left Imports."); cancelCensus("You left Imports."); }
      surface(loginPanel, false); surface(deck, false); surface(apiPanel, false);
      if (databasePanel) surface(databasePanel, false);
      if (importsPanel) surface(importsPanel, false);
      surface(systemPanel, true);
      stage.dataset.adminView = "system"; host.setAttribute("aria-labelledby", "admin-system-title");
      if (!wasSystem && shouldFocus) focusTitle(systemTitle);
      updateStationControl();
      if (!wasSystem && calendarPanel?.open && calendarAllowed()) calendarRequest();
      if (!wasSystem && facebookPanel?.open && facebookAllowed()) facebookRequest();
      return;
    }
    if (systemPanel) surface(systemPanel, false);
    const importsSelected = requestedStation === "imports" && importsPanel && importsTitle && visualPhase === "ready" && bearer &&
      (state === "authenticated" && expiresAt > Date.now() || wasImports && ["logging-out", "logout-uncertain"].includes(state));
    if (importsSelected) {
      if (wasApi) resetSignal();
      if (wasDatabase) { cancelDatabaseOverview(); cancelRecordsExplorer(); cancelRelationships(); cancelIntegrity(); }
      surface(loginPanel, false); surface(deck, false); surface(apiPanel, false); if (databasePanel) surface(databasePanel, false); surface(importsPanel, true);
      stage.dataset.adminView = "imports"; host.setAttribute("aria-labelledby", "admin-imports-title");
      if (!wasImports && shouldFocus) focusTitle(importsTitle);
      updateStationControl(); return;
    }
    if (wasImports) { cancelImportOverview(); cancelHistory(); cancelConflicts(); cancelShowResolver("You left Imports."); cancelCensus("You left Imports."); }
    if (importsPanel) surface(importsPanel, false);
    const databaseSelected = requestedStation === "database" && databasePanel && databaseTitle && visualPhase === "ready" && bearer &&
      (state === "authenticated" && expiresAt > Date.now() || wasDatabase && ["logging-out", "logout-uncertain"].includes(state));
    if (databaseSelected) {
      if (wasApi) resetSignal();
      surface(loginPanel, false); surface(deck, false); surface(apiPanel, false); surface(databasePanel, true);
      stage.dataset.adminView = "database";
      host.setAttribute("aria-labelledby", "admin-database-title");
      if (!wasDatabase && shouldFocus) focusTitle(databaseTitle);
      updateStationControl(); return;
    }
    if (wasDatabase) { cancelDatabaseOverview(); cancelRecordsExplorer(); cancelRelationships(); cancelIntegrity(); }
    if (databasePanel) surface(databasePanel, false);
    const allowed = requestedStation === "api" && visualPhase === "ready" && bearer &&
      (state === "authenticated" && expiresAt > Date.now() || wasApi && ["logging-out", "logout-uncertain"].includes(state));
    if (allowed) {
      surface(loginPanel, false); surface(deck, false); surface(apiPanel, true);
      stage.dataset.adminView = "api";
      host.setAttribute("aria-labelledby", "admin-api-title");
      if (!wasApi && shouldFocus) focusTitle(apiTitle);
    } else {
      if (wasApi) resetSignal();
      surface(apiPanel, false);
      stage.dataset.adminView = "deck";
      if (visualPhase === "ready") {
        surface(deck, true);
        host.setAttribute("aria-labelledby", "admin-console-title");
        if ((wasApi || wasDatabase || wasImports || wasSystem) && shouldFocus) focusTitle(deckTitle);
      }
    }
    updateStationControl();
  }
  // Calendar uses the existing in-memory Admin session. OAuth state stays in the link only.
  const calendarPanel = host.querySelector("[data-admin-calendar]");
  const calendarStatus = host.querySelector("[data-admin-calendar-status]");
  const calendarFeedback = host.querySelector("[data-admin-calendar-feedback]");
  const calendarCounts = host.querySelector("[data-admin-calendar-counts]");
  const calendarConfirmed = host.querySelector("[data-admin-calendar-confirmed]");
  const calendarInterested = host.querySelector("[data-admin-calendar-interested]");
  const calendarSnapshot = host.querySelector("[data-admin-calendar-snapshot]");
  const calendarCheck = host.querySelector("[data-admin-calendar-check]");
  const calendarConnect = host.querySelector("[data-admin-calendar-connect]");
  const calendarLink = host.querySelector("[data-admin-calendar-authorize]");
  let calendarRun = null;
  let calendarConfiguration = null;
  let calendarLinkDeadline = 0;
  let calendarExpiryTimer = null;
  function calendarAllowed() {
    return canEnterStation() && stage.dataset.adminView === "system" && systemPanel && !systemPanel.hidden && !systemPanel.hasAttribute("inert");
  }
  function clearCalendarLink() {
    clearTimeout(calendarExpiryTimer);
    calendarExpiryTimer = null;
    calendarLinkDeadline = 0;
    if (calendarLink) { calendarLink.hidden = true; calendarLink.removeAttribute("href"); }
  }
  function resetCalendar() {
    calendarRun?.abort(); calendarRun = null;
    calendarConfiguration = null;
    clearCalendarLink();
    if (calendarStatus) calendarStatus.textContent = "Connection not checked.";
    if (calendarFeedback) calendarFeedback.textContent = "";
    if (calendarCounts) calendarCounts.hidden = true;
    if (calendarSnapshot) calendarSnapshot.hidden = true;
  }
  function updateCalendarControl() {
    if (!calendarPanel) return;
    const allowed = calendarAllowed() && calendarPanel.open;
    if (!allowed) resetCalendar();
    calendarCheck.disabled = !allowed || !!calendarRun;
    calendarConnect.disabled = !allowed || !!calendarRun || !calendarConfiguration;
    calendarCheck.textContent = calendarRun ? "Please wait…" : "Check status";
    calendarPanel.setAttribute("aria-busy", String(!!calendarRun));
  }
  function validCalendarAuthorization(data) {
    if (!data || typeof data.authorization_url !== "string" || data.authorization_url.length > 4096) return null;
    const deadline = expiry(data.expires_at);
    const now = Date.now();
    // Server time can put a valid expiry more than ten minutes ahead of a slow browser.
    if (deadline <= now) return null;
    try {
      const url = new URL(data.authorization_url);
      if (url.origin !== "https://app.todoist.com" || url.pathname !== "/oauth/authorize" ||
          url.username || url.password || url.hash || url.href !== data.authorization_url) return null;
      const expected = ["client_id", "scope", "state", "response_type", "redirect_uri", "code_challenge_method", "code_challenge"];
      if ([...url.searchParams.keys()].length !== expected.length || expected.some(key => url.searchParams.getAll(key).length !== 1)) return null;
      if (!url.searchParams.get("client_id") || url.searchParams.get("scope") !== "data:read" ||
          url.searchParams.get("response_type") !== "code" || url.searchParams.get("code_challenge_method") !== "S256" ||
          !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get("state")) ||
          !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get("code_challenge"))) return null;
      const callback = new URL(url.searchParams.get("redirect_uri"));
      if (callback.origin !== new URL(API).origin || callback.pathname !== "/api/calendar/oauth/callback" ||
          callback.username || callback.password || callback.search || callback.hash) return null;
      // Cap local display; the backend still enforces the one-use state expiry.
      return { href: url.href, deadline: Math.min(deadline, now + 600000) };
    } catch { return null; }
  }
  function displayCalendarStatus(data) {
    if (!data || ["integration_enabled", "public_enabled", "configured", "authorized"].some(key => typeof data[key] !== "boolean")) return false;
    calendarConfiguration = data.integration_enabled && data.configured;
    calendarStatus.textContent = !data.integration_enabled ? "Calendar integration is disabled." :
      !data.configured ? "Calendar setup is incomplete. Connection is unavailable." :
      data.authorized ? "Todoist connected." : "Todoist is not connected. Authorization is required.";
    if (data.public_enabled) {
      calendarStatus.textContent += " Public visibility is enabled.";
    } else calendarStatus.textContent += " Public visibility is disabled.";
    if (calendarCounts && calendarConfirmed && calendarInterested && calendarSnapshot) {
      const counts = data.published_status_counts;
      const validCounts = counts && [counts.confirmed, counts.interested].every(value => Number.isInteger(value) && value >= 0 && value <= 1000) &&
        counts.confirmed + counts.interested === data.published_event_count && !!parseAdminTimestamp(data.last_successful_refresh);
      calendarConfirmed.textContent = `Confirmed: ${validCounts ? counts.confirmed : "—"}`;
      calendarInterested.textContent = `Interested: ${validCounts ? counts.interested : "—"}`;
      calendarSnapshot.textContent = validCounts ? `Stored snapshot · Last sync: ${formatAdminDateTime(data.last_successful_refresh)}` : "Stored snapshot counts unavailable.";
      calendarCounts.hidden = false;
      calendarSnapshot.hidden = false;
    }
    return true;
  }
  async function calendarRequest(startAuthorization = false) {
    if (!prepareStationEntry() || !calendarAllowed() || !calendarPanel.open || calendarRun ||
        startAuthorization && !calendarConfiguration) return;
    clearCalendarLink();
    const ownController = new AbortController();
    const at = generation;
    calendarRun = ownController;
    calendarFeedback.textContent = startAuthorization ? "Preparing your authorization link…" : "Checking connection…";
    if (!startAuthorization) {
      calendarConfiguration = null; calendarStatus.textContent = "Checking connection…";
      if (calendarCounts) calendarCounts.hidden = true;
      if (calendarSnapshot) calendarSnapshot.hidden = true;
    }
    updateCalendarControl();
    const timer = setTimeout(() => ownController.abort(), 15000);
    const isCurrent = () => calendarRun === ownController && at === generation && calendarAllowed() && calendarPanel.open;
    try {
      const response = await fetch(`https://vmpix-data.onrender.com/api/admin/calendar/${startAuthorization ? "oauth/start" : "status"}`, {
        method: startAuthorization ? "POST" : "GET",
        headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      if (calendarRun === ownController && at === generation && bearer && expiresAt <= Date.now()) {
        clearSession(); present("idle", "Your session has expired. Connect again."); return;
      }
      if (!isCurrent()) return;
      if (response.status === 401) {
        clearSession(); present("idle", "Your session has expired or ended. Connect again."); return;
      }
      if (!response.ok) {
        calendarFeedback.textContent = response.status === 403 ? "Access denied. Calendar requires an authorized Admin session." :
          response.status === 409 ? "Another authorization is in progress. Wait, then try again." :
          response.status === 429 ? "Too many requests. Wait before trying again." :
          "Calendar is unavailable. Check status and try again. If this continues, review the backend setup.";
        if (!startAuthorization) calendarStatus.textContent = "Connection status unavailable.";
        return;
      }
      const data = await response.json();
      if (!isCurrent()) return;
      if (startAuthorization) {
        const authorization = validCalendarAuthorization(data);
        if (!authorization) throw new Error("Invalid authorization response");
        calendarLink.href = authorization.href;
        calendarLinkDeadline = Math.min(authorization.deadline, expiresAt);
        calendarLink.hidden = false;
        calendarFeedback.textContent = "Authorization link ready. Continue to Todoist, then return and select Check status to confirm the connection.";
        calendarExpiryTimer = setTimeout(() => {
          clearCalendarLink();
          calendarFeedback.textContent = "The authorization link expired. Select Connect Todoist to request a new link.";
        }, Math.max(0, calendarLinkDeadline - Date.now()));
        calendarLink.focus({ preventScroll: true });
      } else {
        if (!displayCalendarStatus(data)) throw new Error("Invalid status response");
        calendarFeedback.textContent = data.authorized && data.configured ? "Connection confirmed by the backend." : "Status checked.";
      }
    } catch {
      if (isCurrent()) {
        clearCalendarLink();
        calendarFeedback.textContent = startAuthorization ? "Could not prepare a safe authorization link. Check status, then try again." : "Could not check Calendar. Please try again.";
        if (!startAuthorization) calendarStatus.textContent = "Connection status unavailable.";
      }
    } finally {
      clearTimeout(timer);
      if (calendarRun === ownController) { calendarRun = null; updateCalendarControl(); }
    }
  }
  calendarPanel?.addEventListener("toggle", () => {
    updateCalendarControl();
    if (calendarPanel.open && calendarAllowed()) calendarRequest();
  });
  calendarCheck?.addEventListener("click", () => calendarRequest());
  calendarConnect?.addEventListener("click", () => calendarRequest(true));
  calendarLink?.addEventListener("click", event => {
    if (!prepareStationEntry() || !calendarAllowed() || calendarLinkDeadline <= Date.now()) {
      event.preventDefault(); clearCalendarLink();
      calendarFeedback.textContent = "The authorization link is no longer available. Check status, then connect again.";
      return;
    }
    // Leave navigation user-activated; never open a window from the asynchronous POST.
    calendarFeedback.textContent = "After finishing in Todoist, return and select Check status.";
  });


  // Facebook uses the existing in-memory Admin session; provider credentials stay on the backend.
  const facebookPanel = host.querySelector("[data-admin-facebook]");
  const facebookStatus = host.querySelector("[data-admin-facebook-status]");
  const facebookDetail = host.querySelector("[data-admin-facebook-detail]");
  const facebookFeedback = host.querySelector("[data-admin-facebook-feedback]");
  const facebookCheck = host.querySelector("[data-admin-facebook-check]");
  const facebookConnect = host.querySelector("[data-admin-facebook-connect]");
  const facebookLink = host.querySelector("[data-admin-facebook-authorize]");
  const facebookRequired = Object.freeze(["META_APP_ID", "META_APP_SECRET", "META_GRAPH_VERSION", "META_REDIRECT_URI", "FACEBOOK_PAGE_ID_TARGET", "FACEBOOK_TOKEN_ENCRYPTION_KEY", "DATABASE_URL"]);
  const facebookErrors = Object.freeze({
    AUTH_STATE: "The authorization link expired or was already used. Connect Facebook again.",
    AUTH_DENIED: "Facebook authorization was canceled or declined. Your existing connection was not replaced.",
    AUTH_SESSION: "The Admin session ended before authorization finished. Sign in and connect again.",
    AUTH_CONFIG: "Facebook configuration is incomplete or invalid. Review the backend settings.",
    AUTH_EXCHANGE: "Facebook could not complete authorization. Connect again to request a new link.",
    AUTH_PERMISSION: "Facebook did not grant the required Page permissions. Reconnect and allow the requested access.",
    AUTH_TARGET: "The configured Facebook Page was not available with permission to create content. Reconnect with the correct Page access.",
    AUTH_TOKEN: "The Facebook connection could not be verified. Reconnect Facebook.",
    AUTH_PROVIDER: "Facebook is temporarily unavailable. Try checking status again shortly.",
    AUTH_STORAGE: "Secure connection storage is unavailable. Try again after the backend is ready.",
    AUTH_CONFLICT: "Another authorization is already in progress. Finish it, then check status."
  });
  const facebookReturn = location.pathname === "/admin" && location.search.includes("station=system")
    ? /^#facebook=(connected|AUTH_[A-Z_]+)$/.exec(location.hash)?.[1] : null;
  let facebookNotice = Object.hasOwn(facebookErrors, facebookReturn) ? facebookReturn : null;
  let facebookRun = null, facebookConfigured = false, facebookConnected = false;
  let facebookLinkDeadline = 0, facebookExpiryTimer = null;
  function facebookAllowed() {
    return canEnterStation() && stage.dataset.adminView === "system" && systemPanel && !systemPanel.hidden && !systemPanel.hasAttribute("inert");
  }
  function clearFacebookLink() {
    clearTimeout(facebookExpiryTimer); facebookExpiryTimer = null; facebookLinkDeadline = 0;
    if (facebookLink) { facebookLink.hidden = true; facebookLink.removeAttribute("href"); }
  }
  function resetFacebook() {
    facebookRun?.abort(); facebookRun = null; facebookConfigured = false; facebookConnected = false;
    clearFacebookLink();
    if (facebookStatus) facebookStatus.textContent = "Connection not checked.";
    if (facebookDetail) facebookDetail.textContent = "Open this panel to check Facebook configuration.";
    if (facebookFeedback) facebookFeedback.textContent = "";
  }
  function updateFacebookControl() {
    if (!facebookPanel || !facebookCheck || !facebookConnect) return;
    const allowed = facebookAllowed() && facebookPanel.open;
    if (!allowed) resetFacebook();
    facebookCheck.disabled = !allowed || !!facebookRun;
    facebookCheck.textContent = facebookRun ? "Please wait…" : "Check status";
    facebookConnect.disabled = !allowed || !!facebookRun || !facebookConfigured;
    facebookConnect.setAttribute("aria-disabled", String(facebookConnect.disabled));
    facebookConnect.textContent = facebookConnected ? "Reconnect Facebook" : "Connect Facebook";
    facebookPanel.setAttribute("aria-busy", String(!!facebookRun));
  }
  function displayFacebookStatus(data) {
    if (!data || data.ok !== true || data.provider !== "facebook" || typeof data.configured !== "boolean" ||
        typeof data.connected !== "boolean" || data.capabilities?.oauth !== data.configured || data.capabilities?.publishing !== false) return false;
    const config = data.configuration;
    if (!config || !Array.isArray(config.required) || config.required.length !== facebookRequired.length ||
        !facebookRequired.every((key, index) => config.required[index] === key && typeof config.present?.[key] === "boolean") ||
        !Array.isArray(config.missing) || typeof config.valid !== "boolean" || config.valid !== data.configured) return false;
    const missing = facebookRequired.filter(key => !config.present[key]);
    if (config.missing.length !== missing.length || !missing.every((key, index) => config.missing[index] === key) ||
        data.configured && missing.length || ![null, "invalid_configuration"].includes(config.error_code) ||
        data.error_code !== null && !Object.hasOwn(facebookErrors, data.error_code)) return false;
    const connection = data.connection;
    if (!connection || data.status !== (data.connected ? "connected" : data.configured ? "not_connected" : "not_configured")) return false;
    if (data.connected) {
      const verified = parseAdminTimestamp(connection.validated_at), deadline = connection.expires_at === null ? null : parseAdminTimestamp(connection.expires_at);
      if (!data.configured || connection.evidence !== "meta_validated" || !/^\d{1,32}$/.test(connection.page?.id) ||
          typeof connection.page?.name !== "string" || !connection.page.name.trim() || connection.page.name.length > 200 ||
          !verified || verified.getTime() > Date.now() + 60000 || connection.expires_at !== null && (!deadline || deadline.getTime() <= Date.now())) return false;
    } else if (connection.evidence !== "none" || connection.page !== null) return false;
    facebookConfigured = data.configured; facebookConnected = data.connected;
    facebookStatus.textContent = data.connected ? "Connected" : data.configured ? "Not Connected" : "Not Configured";
    facebookDetail.textContent = data.connected
      ? `${connection.page.name} · Page ${connection.page.id}. Verified ${formatAdminDateTime(connection.validated_at)}.`
      : missing.length ? "Missing settings: " + missing.join(", ") + "."
      : data.configured ? "Connect Facebook to authorize the configured Page. Publishing is not enabled."
      : "Facebook settings are present but invalid. Review the backend configuration.";
    facebookFeedback.textContent = facebookErrors[data.error_code || facebookNotice] || (data.connected ? "Facebook Page connection verified. Publishing is not enabled." : "");
    return true;
  }
  function validFacebookAuthorization(data) {
    try {
      const deadline = parseAdminTimestamp(data?.expires_at)?.getTime();
      const url = new URL(data?.authorization_url);
      if (data?.ok !== true || !deadline || deadline <= Date.now() || url.origin !== "https://vmpix-data.onrender.com" ||
          url.pathname !== "/api/facebook/oauth/authorize" || url.username || url.password || url.hash ||
          [...url.searchParams].length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get("request") || "")) return null;
      return { href: url.href, deadline: Math.min(deadline, Date.now() + 300000, expiresAt) };
    } catch { return null; }
  }
  async function facebookRequest(startAuthorization = false) {
    if (!prepareStationEntry() || !facebookAllowed() || !facebookPanel?.open || facebookRun || startAuthorization && !facebookConfigured) return;
    clearFacebookLink();
    const ownController = new AbortController(), at = generation;
    facebookRun = ownController;
    if (startAuthorization) { facebookNotice = null; facebookFeedback.textContent = "Preparing a secure authorization link…"; }
    else { facebookConfigured = false; facebookConnected = false; facebookStatus.textContent = "Checking connection…"; facebookDetail.textContent = ""; facebookFeedback.textContent = ""; }
    updateFacebookControl();
    const timer = setTimeout(() => ownController.abort(), 15000);
    const isCurrent = () => facebookRun === ownController && at === generation && facebookAllowed() && facebookPanel.open;
    try {
      const response = await fetch(`https://vmpix-data.onrender.com/api/admin/facebook/${startAuthorization ? "oauth/start" : "status"}`, {
        method: startAuthorization ? "POST" : "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      if (facebookRun === ownController && at === generation && bearer && expiresAt <= Date.now()) {
        clearSession(); present("idle", "Your session has expired. Connect again."); return;
      }
      if (!isCurrent()) return;
      if (response.status === 401) { clearSession(); present("idle", "Your session has expired or ended. Connect again."); return; }
      const data = await response.json();
      if (!isCurrent()) return;
      if (!response.ok) {
        if (!startAuthorization) facebookStatus.textContent = "Status unavailable";
        facebookFeedback.textContent = (Object.hasOwn(facebookErrors, data?.error_code) ? facebookErrors[data.error_code] : "") || (response.status === 403 ? "Access denied. An authorized Admin session is required." : "Could not check Facebook. Please try again.");
        return;
      }
      if (startAuthorization) {
        const authorization = validFacebookAuthorization(data);
        if (!authorization) throw new Error("Invalid Facebook authorization");
        facebookLink.href = authorization.href; facebookLinkDeadline = authorization.deadline; facebookLink.hidden = false;
        facebookFeedback.textContent = "Continue to Facebook in a new tab. Select the configured Page and allow the requested permissions.";
        facebookExpiryTimer = setTimeout(() => {
          clearFacebookLink(); facebookFeedback.textContent = "The authorization link expired. Select Connect Facebook again.";
        }, Math.max(0, facebookLinkDeadline - Date.now()));
        facebookLink.focus({ preventScroll: true });
      } else if (!displayFacebookStatus(data)) throw new Error("Invalid Facebook status");
    } catch {
      if (isCurrent()) {
        clearFacebookLink();
        if (!startAuthorization) { facebookConfigured = false; facebookConnected = false; facebookStatus.textContent = "Status unavailable"; }
        facebookFeedback.textContent = startAuthorization ? "Could not prepare a safe authorization link. Check status and try again." : "Could not verify Facebook connection. Please try again.";
      }
    } finally {
      clearTimeout(timer);
      if (facebookRun === ownController) { facebookRun = null; updateFacebookControl(); }
    }
  }
  facebookPanel?.addEventListener("toggle", () => {
    updateFacebookControl();
    if (facebookPanel.open && facebookAllowed()) facebookRequest();
  });
  facebookCheck?.addEventListener("click", () => facebookRequest());
  facebookConnect?.addEventListener("click", () => facebookRequest(true));
  facebookLink?.addEventListener("click", event => {
    if (!prepareStationEntry() || !facebookAllowed() || facebookLinkDeadline <= Date.now()) {
      event.preventDefault(); clearFacebookLink();
      facebookFeedback.textContent = "The authorization link is no longer available. Check status and connect again.";
      return;
    }
    facebookFeedback.textContent = "Complete authorization in the new tab. Afterward, return here and select Check status.";
    // Clear the one-use link after its user-activated navigation has started.
    setTimeout(clearFacebookLink, 0);
  });
  // The callback fragment is only a display hint; Connected always requires backend evidence.
  if (facebookReturn && facebookPanel) facebookPanel.open = true;

  // Public liveness only: this controller never receives the private Admin bearer.
  let signalGeneration = 0;
  let signalController = null;
  let signalBusy = false;
  function signalAllowed() {
    return canEnterStation() && stage.dataset.adminView === "api" && !apiPanel.hidden && !apiPanel.hasAttribute("inert");
  }
  function resetSignal() {
    signalGeneration += 1;
    signalController?.abort();
    signalController = null;
    signalBusy = false;
    cancelMonitor();
    cancelDiagnostics();
    cancelMusicStatus();
    cancelQuery();
    cancelDatabaseOverview();
    cancelRecordsExplorer();
    cancelRelationships();
    cancelIntegrity();
    cancelImportOverview();
    cancelHistory();
    cancelConflicts();
    apiStatus.textContent = "Awaiting Signal";
    apiDetail.textContent = "Backend connection not yet checked.";
    apiConnection.textContent = "—";
    apiResponse.textContent = "—";
    apiVerified.textContent = "—";
    apiVerified.removeAttribute("datetime");
    apiVerified.removeAttribute("title");
    apiCheck.disabled = !signalAllowed();
    apiCheck.setAttribute("aria-busy", "false");
  }
  async function checkSignal() {
    if (available() && bearer && expiresAt <= Date.now()) {
      clearSession(); present("idle", "Your session has expired. Connect again."); return;
    }
    if (!signalAllowed() || signalBusy || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null) return;
    const at = ++signalGeneration;
    const ownController = new AbortController();
    signalController = ownController;
    signalBusy = true;
    updateMonitorControls();
    apiCheck.disabled = true;
    apiCheck.setAttribute("aria-busy", "true");
    apiStatus.textContent = "Acquiring Signal";
    apiDetail.textContent = "Checking the public API health endpoint…";
    apiConnection.textContent = "CHECKING";
    apiResponse.textContent = "—";
    const started = performance.now();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000);
    let outcome = "error";
    let elapsed = null;
    try {
      const response = await fetch("https://vmpix-data.onrender.com/health", {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors",
        cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      if (!response.ok) {
        elapsed = performance.now() - started;
        outcome = "unavailable";
        await response.body?.cancel();
      } else {
        const data = await response.json();
        const valid = data && typeof data === "object" && !Array.isArray(data) &&
          typeof data.ok === "boolean" && (data.service === undefined || data.service === "vmpix-v3-data");
        if (valid) {
          elapsed = performance.now() - started;
          outcome = data.ok === true ? "connected" : "unavailable";
        }
      }
    } catch { /* Failure is rendered locally without exposing response or credential data. */ }
    finally {
      clearTimeout(timer);
      if (signalController === ownController) signalController = null;
    }
    if (at !== signalGeneration) return;
    if (available() && bearer && expiresAt <= Date.now()) {
      clearSession(); present("idle", "Your session has expired. Connect again."); return;
    }
    if (!signalAllowed()) return;
    signalBusy = false;
    apiCheck.disabled = false;
    apiCheck.setAttribute("aria-busy", "false");
    updateMonitorControls();
    const completed = new Date();
    apiVerified.dateTime = completed.toISOString();
    apiVerified.textContent = formatAdminDateTime(completed);
    apiVerified.title = `Most recent completed check: ${formatAdminDateTime(completed)}`;
    apiResponse.textContent = elapsed === null ? "—" : `${Math.round(elapsed)} ms`;
    apiConnection.textContent = outcome === "connected" ? "CONNECTED" : outcome === "unavailable" ? "UNAVAILABLE" : "ERROR";
    apiStatus.textContent = outcome === "connected" ? "Signal Verified" : outcome === "unavailable" ? "Signal Unavailable" : "Check Failed";
    apiDetail.textContent = outcome === "connected" ? "Primary API connection verified." :
      outcome === "unavailable" ? "The endpoint responded without confirming API liveness." :
      timedOut ? "The health request timed out. API liveness was not confirmed." : "The health check could not be completed. Please retry.";
  }
  apiCheck.addEventListener("click", checkSignal);
  // Fixed public GET catalog only. No Admin credential is passed to this controller.
  const endpointCatalog = Object.freeze([{"id":"core-health","group":"core","name":"API Health","path":"/health","contract":"health"},{"id":"core-database","group":"core","name":"Database Health","path":"/health/db","contract":"database"},{"id":"core-tables","group":"core","name":"Table Endpoint","path":"/health/tables","contract":"tables"},{"id":"music-bands","group":"music","name":"Bands","path":"/api/music/bands/db?limit=1&page=1","contract":"data"},{"id":"music-shows","group":"music","name":"Shows","path":"/api/music/shows/db?limit=1&page=1","contract":"data"},{"id":"music-people","group":"music","name":"People","path":"/api/music/people/db?limit=1&page=1","contract":"data"},{"id":"music-venues","group":"music","name":"Venues","path":"/api/music/venues/db?limit=1&page=1","contract":"data"},{"id":"wrestling-shows","group":"wrestling","name":"Shows","path":"/api/wrestling/shows/db?limit=1&page=1","contract":"data"},{"id":"wrestling-people","group":"wrestling","name":"People","path":"/api/wrestling/people/db?limit=1&page=1","contract":"data"},{"id":"wrestling-venues","group":"wrestling","name":"Venues","path":"/api/wrestling/venues/db?limit=1&page=1","contract":"items"}].map(item => Object.freeze(item)));
  const monitorPanel = host.querySelector("[data-admin-endpoint-monitor]");
  const monitorAll = monitorPanel?.querySelector("[data-admin-monitor-all]");
  const monitorProgress = monitorPanel?.querySelector("[data-admin-monitor-progress]");
  const monitorTotals = monitorPanel?.querySelector("[data-admin-monitor-totals]");
  const monitorIssue = monitorPanel?.querySelector("[data-admin-monitor-issue]");
  const monitorCompleted = monitorPanel?.querySelector("[data-admin-monitor-completed]");
  const endpointRows = new Map(endpointCatalog.map(item => [item.id, monitorPanel?.querySelector(`[data-admin-endpoint="${item.id}"]`)]));
  const endpointResults = new Map(endpointCatalog.map(item => [item.id, uncheckedEndpoint()]));
  let monitorGeneration = 0;
  let monitorRun = null;
  const RESPONSE_LIMIT = 128 * 1024;
  function uncheckedEndpoint(reason = "No check has run.") {
    return { state: "Not Checked", http: null, elapsed: null, reason };
  }
  function monitorAllowed() {
    return signalAllowed() && monitorPanel && monitorAll && monitorProgress && monitorTotals && monitorCompleted &&
      endpointRows.size === 10 && [...endpointRows.values()].every(Boolean);
  }
  function updateMonitorControls() {
    const disabled = !monitorAllowed() || signalBusy || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null;
    if (monitorAll) { monitorAll.disabled = disabled; monitorAll.setAttribute("aria-busy", String(monitorRun !== null)); }
    endpointRows.forEach(row => { const button = row?.querySelector("[data-admin-endpoint-check]"); if (button) button.disabled = disabled; });
    updateDiagnosticControls();
  }
  function renderEndpoint(id) {
    const row = endpointRows.get(id), result = endpointResults.get(id);
    if (!row || !result) return;
    row.dataset.endpointState = result.state;
    row.querySelector("[data-endpoint-state]").textContent = result.state;
    row.querySelector("[data-endpoint-http]").textContent = result.http === null ? "HTTP —" : `HTTP ${result.http}`;
    row.querySelector("[data-endpoint-time]").textContent = result.elapsed === null ? "Time —" : `Time ${Math.round(result.elapsed)} ms`;
    row.querySelector("[data-endpoint-reason]").textContent = result.reason;
  }
  function renderMonitorTotals() {
    let successful = 0, failed = 0, unavailable = 0;
    endpointResults.forEach(result => {
      if (result.state === "Connected" || result.state === "Slow") successful += 1;
      else if (result.state === "Failed") failed += 1;
      else if (result.state === "Unavailable") unavailable += 1;
    });
    if (monitorTotals) monitorTotals.textContent = `${successful} successful · ${failed} failed · ${unavailable} unavailable`;
    if (monitorIssue) {
      const issue = endpointCatalog.find(spec => ["Failed", "Unavailable"].includes(endpointResults.get(spec.id)?.state));
      const group = issue && ({ core: "", music: "Music ", wrestling: "Wrestling " })[issue.group];
      monitorIssue.textContent = issue ? `First issue: ${group}${issue.name}. ${endpointResults.get(issue.id).reason}` :
        "No failed or unavailable checks.";
    }
  }
  function cancelMonitor() {
    monitorGeneration += 1;
    const run = monitorRun;
    monitorRun = null;
    if (run) {
      run.timers.forEach(clearTimeout);
      run.controllers.forEach(controller => controller.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      endpointResults.forEach((result, id) => {
        if (result.state === "Checking") { endpointResults.set(id, uncheckedEndpoint("Check canceled before verification.")); renderEndpoint(id); }
      });
      if (monitorProgress) monitorProgress.textContent = `Canceled: ${run.completed} / ${run.ids.length} checked`;
      renderMonitorTotals();
    }
    updateMonitorControls();
  }
  function monitorCurrent(run) {
    if (monitorRun !== run || run.generation !== monitorGeneration) return false;
    if (!signalAllowed()) { cancelMonitor(); prepareStationEntry(); return false; }
    return true;
  }
  function validEndpointPayload(spec, data) {
    if (!data || typeof data !== "object" || Array.isArray(data) || data.ok !== true) return false;
    if (spec.contract === "health") return data.service === "vmpix-v3-data" && typeof data.time === "string" && Number.isFinite(Date.parse(data.time));
    if (spec.contract === "database") return data.database === "connected" && typeof data.time === "string" && Number.isFinite(Date.parse(data.time));
    if (spec.contract === "tables") return Array.isArray(data.tables) && data.tables.every(name => typeof name === "string");
    const items = data[spec.contract];
    return Array.isArray(items) && items.length <= 1 && items.every(item => item && typeof item === "object" && !Array.isArray(item)) &&
      Number.isSafeInteger(data.total) && data.total >= items.length && data.count === items.length &&
      data.page === 1 && data.limit === 1 && Number.isSafeInteger(data.totalPages) && data.totalPages >= 0;
  }
  async function boundedEndpointJson(response, run, controller) {
    const length = response.headers.get("content-length");
    if (length && /^\d+$/.test(length) && Number(length) > RESPONSE_LIMIT) {
      try { await response.body?.cancel(); } catch { /* Cancellation is best effort; the limit outcome stays explicit. */ }
      controller.abort(); return { unavailable: true };
    }
    if (!/^(application\/json|application\/[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(response.headers.get("content-type") || "")) return { invalid: true };
    if (!response.body || typeof response.body.getReader !== "function") return { unsupported: true };
    const reader = response.body.getReader();
    run.readers.add(reader);
    const chunks = []; let size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > RESPONSE_LIMIT) {
          try { await reader.cancel(); } catch { /* Preserve the known byte-limit outcome. */ }
          controller.abort(); return { unavailable: true };
        }
        chunks.push(chunk.value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      chunks.forEach(chunk => { bytes.set(chunk, offset); offset += chunk.byteLength; });
      return { data: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
    } finally {
      run.readers.delete(reader);
      reader.releaseLock();
    }
  }
  async function checkEndpoint(spec, run) {
    const controller = new AbortController();
    run.controllers.add(controller);
    let timedOut = false;
    const started = performance.now();
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
    run.timers.add(timer);
    let http = null;
    let state = "Unavailable", reason = "The request could not be verified.";
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${spec.path}`, {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors",
        cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal
      });
      http = response.status;
      if (!response.ok) {
        state = "Failed"; reason = `HTTP ${http} did not confirm this endpoint.`;
        await response.body?.cancel();
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) reason = "Response exceeds the 128 KiB safety limit.";
        else if (parsed.unsupported) { reason = "This browser cannot safely read a bounded response."; controller.abort(); }
        else if (parsed.invalid || !validEndpointPayload(spec, parsed.data)) {
          state = "Failed"; reason = "The expected public response was not verified."; controller.abort();
        } else {
          state = performance.now() - started > 2000 ? "Slow" : "Connected";
          reason = state === "Slow" ? "Verified response exceeded 2 seconds." : "Expected public response verified.";
        }
      }
    } catch {
      if (timedOut) reason = "The request exceeded 15 seconds.";
      else if (!controller.signal.aborted && http !== null) { state = "Failed"; reason = "The response did not match the expected format."; }
    } finally {
      clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller);
    }
    return { state, http, elapsed: performance.now() - started, reason };
  }
  async function runEndpointChecks(ids) {
    if (signalBusy || monitorRun || diagnosticsRun || musicStatusRun || queryRun) return;
    if (!prepareStationEntry() || !monitorAllowed()) return;
    if (ids.length === endpointCatalog.length) endpointCatalog.forEach(spec => { endpointResults.set(spec.id, uncheckedEndpoint()); renderEndpoint(spec.id); });
    const run = { generation: ++monitorGeneration, ids, cursor: 0, completed: 0, controllers: new Set(), readers: new Set(), timers: new Set() };
    monitorRun = run;
    updateStationControl(); updateMonitorControls(); renderMonitorTotals();
    if (monitorProgress) monitorProgress.textContent = `0 / ${ids.length} checked`;
    async function worker() {
      while (run.cursor < ids.length && monitorCurrent(run)) {
        const id = ids[run.cursor++], spec = endpointCatalog.find(item => item.id === id);
        endpointResults.set(id, { state: "Checking", http: null, elapsed: null, reason: "Waiting for a verified response." });
        renderEndpoint(id); renderMonitorTotals();
        const result = await checkEndpoint(spec, run);
        if (!monitorCurrent(run)) return;
        endpointResults.set(id, result); renderEndpoint(id);
        run.completed += 1;
        if (monitorProgress) monitorProgress.textContent = `${run.completed} / ${ids.length} checked`;
        renderMonitorTotals();
      }
    }
    await Promise.all(Array.from({ length: Math.min(2, ids.length) }, worker));
    if (!monitorCurrent(run)) return;
    monitorRun = null;
    const completed = new Date();
    monitorCompleted.dateTime = completed.toISOString();
    monitorCompleted.textContent = formatAdminDateTime(completed);
    monitorCompleted.title = formatAdminDateTime(completed);
    monitorProgress.textContent = `Complete: ${run.completed} / ${ids.length} checked`;
    updateStationControl(); updateMonitorControls();
  }
  monitorAll?.addEventListener("click", () => runEndpointChecks(endpointCatalog.map(spec => spec.id)));
  endpointCatalog.forEach(spec => endpointRows.get(spec.id)?.querySelector("[data-admin-endpoint-check]")?.addEventListener("click", () => runEndpointChecks([spec.id])));

  // Fixed read-only diagnostics share the authenticated session, never legacy credentials.
  const diagnosticCatalog = Object.freeze([{"id":"global-overview","group":"global","name":"Overall Backend","path":"/api/admin/diagnostics","section":"global","category":null,"supported":true},{"id":"music-overview","group":"music","name":"Overall Music","path":"/api/admin/diagnostics/music","section":"music","category":null,"supported":true},{"id":"music-bands","group":"music","name":"Bands","path":"/api/admin/diagnostics/music/bands","section":"music","category":"bands","supported":true},{"id":"music-shows","group":"music","name":"Shows","path":"/api/admin/diagnostics/music/shows","section":"music","category":"shows","supported":true},{"id":"music-people","group":"music","name":"People","path":"/api/admin/diagnostics/music/people","section":"music","category":"people","supported":true},{"id":"music-venues","group":"music","name":"Venues","path":"/api/admin/diagnostics/music/venues","section":"music","category":"venues","supported":true},{"id":"wrestling-overview","group":"wrestling","name":"Overall Wrestling","path":"/api/admin/diagnostics/wrestling","section":"wrestling","category":null,"supported":true},{"id":"wrestling-shows","group":"wrestling","name":"Shows","path":"/api/admin/diagnostics/wrestling/shows","section":"wrestling","category":"shows","supported":false},{"id":"wrestling-people","group":"wrestling","name":"People","path":"/api/admin/diagnostics/wrestling/people","section":"wrestling","category":"people","supported":false},{"id":"wrestling-venues","group":"wrestling","name":"Venues","path":"/api/admin/diagnostics/wrestling/venues","section":"wrestling","category":"venues","supported":false},{"id":"smug-config","group":"smug","name":"Configuration","path":"/api/admin/smug/music/config","section":"smug","category":"config","supported":true},{"id":"smug-snapshots","group":"smug","name":"Music snapshots","path":"/api/admin/smug/music/diagnostics","section":"smug","category":"snapshots","supported":true}].map(spec => Object.freeze(spec)));
  const diagnosticsPanel = host.querySelector("[data-admin-diagnostics]");
  const diagnosticsAll = diagnosticsPanel?.querySelector("[data-admin-diagnostic-all]");
  const diagnosticsProgress = diagnosticsPanel?.querySelector("[data-admin-diagnostic-progress]");
  const diagnosticsTotals = diagnosticsPanel?.querySelector("[data-admin-diagnostic-totals]");
  const diagnosticsCompleted = diagnosticsPanel?.querySelector("[data-admin-diagnostic-completed]");
  const diagnosticRows = new Map(diagnosticCatalog.map(spec => [spec.id, diagnosticsPanel?.querySelector(`[data-admin-diagnostic="${spec.id}"]`)]));
  const diagnosticResults = new Map(diagnosticCatalog.map(spec => [spec.id, uncheckedDiagnostic(spec)]));
  let diagnosticsGeneration = 0;
  let diagnosticsRun = null;
  const diagnosticMetrics = Object.freeze({
    music: {
      bands: { total: "total_bands", issues: ["bands_missing_id", "duplicate_band_ids", "bands_missing_name", "duplicate_band_names", "bands_missing_status", "bands_missing_region"] },
      shows: { total: "total_shows", issues: ["shows_missing_show_name", "shows_missing_date", "shows_missing_venue", "duplicate_show_keys"] },
      people: { total: "total_people", issues: ["people_missing_id", "duplicate_person_ids", "people_missing_name", "duplicate_person_names", "people_missing_category"] },
      venues: { total: "total_venues", issues: ["venues_missing_id", "duplicate_venue_ids", "venues_missing_name", "duplicate_venue_names", "venues_missing_city", "venues_missing_state", "venues_missing_gps", "venues_pending_geocode_enrichment", "bad_column_mapping_detected"], information: ["music_shows_total", "music_shows_with_venue_id", "matching_show_venue_relationships", "venues_with_show_count", "venues_with_gps", "venues_with_formatted_address"] }
    },
    wrestling: {
      shows: { total: "total_records", issues: ["records_missing_show_name", "records_missing_date", "records_missing_venue_id", "duplicate_show_keys", "records_with_invalid_venue_id"] },
      people: { total: "total_people", issues: ["people_missing_name", "people_missing_category", "duplicate_person_ids"] },
      venues: { total: "total_venues", issues: ["venues_missing_gps", "venues_missing_name", "duplicate_venue_ids"], information: ["venues_with_gps"] },
      matches: { total: "total_matches", issues: ["matches_missing_participants", "matches_missing_winner", "matches_missing_match_type", "matches_missing_match_order"], information: ["total_records"] }
    }
  });
  function diagnosticObject(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
  function diagnosticCount(value) { return Number.isSafeInteger(value) && value >= 0; }
  function diagnosticLabel(key) { const words = key.replace(/_/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); }
  function uncheckedDiagnostic(spec, reason = "Run this diagnostic to inspect its report.") {
    return { state: spec.supported ? "Not Checked" : "Unavailable", http: null, elapsed: null,
      reason: spec.supported ? reason : "Not implemented by the current API.", facts: [], details: [], technical: null, issues: null, checkedAt: null };
  }
  function diagnosticsAllowed() {
    return signalAllowed() && diagnosticsPanel && diagnosticsAll && diagnosticsProgress && diagnosticsTotals && diagnosticsCompleted &&
      diagnosticRows.size === 12 && [...diagnosticRows.values()].every(Boolean);
  }
  function updateDiagnosticControls() {
    const disabled = !diagnosticsAllowed() || signalBusy || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null;
    diagnosticsPanel?.querySelectorAll("[data-admin-diagnostic-run], [data-admin-diagnostic-category], [data-admin-diagnostic-all]").forEach(button => {
      const spec = diagnosticCatalog.find(item => item.id === button.dataset.adminDiagnosticRun);
      button.disabled = disabled || Boolean(spec && !spec.supported);
      button.setAttribute("aria-busy", String(diagnosticsRun !== null));
    });
    updateMusicStatusControl();
  }
  function renderDiagnostic(id) {
    const row = diagnosticRows.get(id), result = diagnosticResults.get(id);
    if (!row || !result) return;
    const technical = row.querySelector(".admin-diagnostic__technical"), checking = result.state === "Checking";
    if (checking && technical.contains(document.activeElement)) document.activeElement.blur();
    technical.toggleAttribute("inert", checking);
    ["aria-disabled", "aria-busy"].forEach(attribute => {
      if (checking) technical.setAttribute(attribute, "true"); else technical.removeAttribute(attribute);
    });
    technical.querySelectorAll("summary").forEach(summary => {
      if (checking) { summary.setAttribute("aria-disabled", "true"); summary.setAttribute("tabindex", "-1"); }
      else { summary.removeAttribute("aria-disabled"); summary.removeAttribute("tabindex"); }
    });
    row.dataset.diagnosticState = result.state;
    row.querySelector("[data-diagnostic-state]").textContent = result.state;
    row.querySelector("[data-diagnostic-http]").textContent = result.http === null ? "HTTP —" : `HTTP ${result.http}`;
    row.querySelector("[data-diagnostic-time]").textContent = result.elapsed === null ? "Time —" : `Time ${Math.round(result.elapsed)} ms`;
    row.querySelector("[data-diagnostic-reason]").textContent = result.reason;
    row.querySelector("[data-diagnostic-issues]").textContent = result.issues === null ? "Reported issues: —" : result.issues;
    const checked = row.querySelector("[data-diagnostic-checked]");
    checked.textContent = result.checkedAt === null ? "—" : formatAdminDateTime(result.checkedAt);
    if (result.checkedAt === null) { checked.removeAttribute("datetime"); checked.removeAttribute("title"); }
    else { checked.dateTime = result.checkedAt; checked.title = formatAdminDateTime(result.checkedAt); }
    const facts = row.querySelector("[data-diagnostic-facts]");
    facts.replaceChildren();
    result.facts.forEach(([label, value]) => {
      const term = document.createElement("dt"), detail = document.createElement("dd");
      term.textContent = label; detail.textContent = String(value); facts.append(term, detail);
    });
    facts.hidden = result.facts.length === 0;
    const details = row.querySelector("[data-diagnostic-details]"); details.replaceChildren();
    result.details.forEach(text => { const item = document.createElement("li"); item.textContent = text; details.appendChild(item); });
    row.querySelector("[data-diagnostic-json]").textContent = result.technical === null ? "No report available." : result.technical;
  }
  function renderDiagnosticTotals() {
    let healthy = 0, findings = 0, failed = 0, unavailable = 0;
    diagnosticCatalog.filter(spec => spec.supported).forEach(spec => {
      const state = diagnosticResults.get(spec.id).state;
      if (state === "Healthy") healthy += 1;
      else if (state === "Warning") findings += 1;
      else if (state === "Error") failed += 1;
      else if (state === "Unavailable") unavailable += 1;
    });
    if (diagnosticsTotals) diagnosticsTotals.textContent = `${healthy} healthy · ${findings} warnings · ${failed} errors · ${unavailable} unavailable. 3 diagnostics are not implemented.`;
  }
  function cancelDiagnostics() {
    diagnosticsGeneration += 1;
    const run = diagnosticsRun; diagnosticsRun = null;
    if (run) {
      run.timers.forEach(clearTimeout);
      run.controllers.forEach(item => item.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      diagnosticCatalog.forEach(spec => {
        if (diagnosticResults.get(spec.id).state === "Checking") {
          diagnosticResults.set(spec.id, uncheckedDiagnostic(spec, "Check canceled before verification.")); renderDiagnostic(spec.id);
        }
      });
      if (diagnosticsProgress) diagnosticsProgress.textContent = `Canceled: ${run.completed} / ${run.ids.length} checked`;
      renderDiagnosticTotals();
    }
    updateStationControl();
  }
  function resetDiagnosticReports() {
    cancelDiagnostics();
    diagnosticCatalog.forEach(spec => { diagnosticResults.set(spec.id, uncheckedDiagnostic(spec)); renderDiagnostic(spec.id); });
    if (diagnosticsProgress) diagnosticsProgress.textContent = "0 / 9 supported diagnostics checked";
    if (diagnosticsCompleted) { diagnosticsCompleted.textContent = "—"; diagnosticsCompleted.removeAttribute("datetime"); diagnosticsCompleted.removeAttribute("title"); }
    renderDiagnosticTotals();
  }
  function diagnosticCurrent(run) {
    if (diagnosticsRun !== run || run.generation !== diagnosticsGeneration) return false;
    if (!signalAllowed()) { cancelDiagnostics(); prepareStationEntry(); return false; }
    return true;
  }
  function sanitizeDiagnosticResponse(input, privateToken) {
    let nodes = 0, characters = 0, omitted = false, unverified = false;
    const sensitiveKey = key => /auth|cookie|token|session|password|passwd|pwd|passphrase|secret|hash|apikey|credential|privatekey|bearer|signingkey|connectionstring|connectionurl|databaseurl|dburl|dsn|stack|trace/.test(key.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const redactString = (input, keyName = false) => {
      let value = input.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
      const context = value.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!keyName && /password|passwd|passphrase|apikey|secret|accesstoken|accesskey|sessiontoken|refreshtoken|authorization|bearer|cookie|credential|privatekey/.test(context)) return "[REDACTED: credential context]";
      if (privateToken) value = value.split(privateToken).join("[REDACTED]");
      value = value.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[REDACTED PRIVATE KEY]")
        .replace(/scrypt\$v1\$[0-9a-f]{32}\$[0-9a-f]{64}/gi, "[REDACTED PASSWORD HASH]")
        .replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, "[REDACTED PASSWORD HASH]")
        .replace(/\$argon2(?:id|i|d)\$(?:v=\d+\$)?[^\s$]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+/g, "[REDACTED PASSWORD HASH]")
        .replace(/\b(?:Bearer|Basic)\s+[^\s<>"']+/gi, "[REDACTED AUTHORIZATION]")
        .replace(/\b[0-9a-f]{64}\b/gi, "[REDACTED TOKEN]")
        .replace(/\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED JWT]")
        .replace(/\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?):\/\/[^\s<>"']+/gi, "[REDACTED CONNECTION URL]")
        .replace(/\b[a-z0-9_-]*(?:password|passwd|pwd|passphrase|api[_-]?key|token|session|secret|credential|hash|connection[_-]?(?:string|url)|database[_-]?url|db[_-]?url)[a-z0-9_-]*\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, "[REDACTED CREDENTIAL]")
        .replace(/https?:\/\/[^\s<>"']+/gi, text => {
          try { const url = new URL(text); return url.username || url.password || [...url.searchParams.keys()].some(sensitiveKey) ? "[REDACTED URL]" : text; }
          catch { return "[OMITTED URL]"; }
        });
      if (value.length > 1024) { omitted = true; value = value.slice(0, 1024) + " [OMITTED: string limit]"; }
      characters += value.length;
      return value;
    };
    const visit = (value, depth) => {
      if (++nodes > 2500 || characters > 36000 || depth > 8) { omitted = true; return "[OMITTED: safety limit]"; }
      if (value === null || typeof value === "boolean") return value;
      if (typeof value === "number") { if (Number.isFinite(value)) return value; omitted = true; return "[OMITTED: invalid number]"; }
      if (typeof value === "string") return redactString(value);
      if (Array.isArray(value)) {
        const result = value.slice(0, 100).map(item => visit(item, depth + 1));
        if (value.length > 100) { omitted = true; result.push("[OMITTED: item limit]"); }
        return result;
      }
      if (!diagnosticObject(value)) { omitted = true; return "[OMITTED: unsupported value]"; }
      const result = Object.create(null), keys = Object.keys(value);
      keys.slice(0, 100).forEach(key => {
        const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (["proto", "prototype", "constructor"].includes(normalized)) { omitted = true; unverified = true; return; }
        const cleanedKey = redactString(key, true), safeKey = cleanedKey.slice(0, 128);
        // Rewriting an incoming key must never manufacture a valid contract field.
        if (safeKey !== key || Object.prototype.hasOwnProperty.call(result, safeKey)) { omitted = true; unverified = true; return; }
        result[safeKey] = sensitiveKey(key) ? "[REDACTED]" : visit(value[key], depth + 1);
      });
      if (keys.length > 100) { omitted = true; result.omitted_fields = "[OMITTED: field limit]"; }
      return result;
    };
    const data = visit(input, 0), text = JSON.stringify(data, null, 2);
    if (new TextEncoder().encode(text).length > 65536) return { data: null, omitted: true, unverified: true, text: '{"omitted":"Sanitized response exceeded the 64 KiB display limit."}' };
    return { data, text, omitted, unverified };
  }
  function diagnosticDetails(data, spec) {
    if (spec.section === "smug") return smugReportDetails(data);
    const details = [], sampleFields = ["id", "band_id", "band", "show_id", "show_name", "date", "person_id", "name", "category", "venue_id", "venue_name", "venue", "city", "state", "count"];
    let bounded = false;
    const describe = value => ["string", "number"].includes(typeof value) ? String(value) : diagnosticObject(value) ? ["code", "type", "message", "description", "reason", "error"].filter(key => ["string", "number"].includes(typeof value[key])).map(key => `${key}: ${value[key]}`).join(" · ") : "";
    const append = (label, value) => { const text = describe(value); if (text && details.length < 60) details.push(`${label}: ${text}`); };
    const inspect = (value, label, category) => {
      if (!diagnosticObject(value)) return;
      ["code", "error", "message", "description", "reason"].forEach(key => append(`${label} · ${diagnosticLabel(key)}`, value[key]));
      [value.warnings, value.summary?.warnings, value.importHealth?.staleWarnings].forEach(warnings => {
        if (Array.isArray(warnings)) { if (warnings.length > 10) bounded = true; warnings.slice(0, 10).forEach(item => append(`${label} · Warning`, item)); }
      });
      const dates = [["Generated", value.generatedAt], ["Latest successful import", value.importHealth?.lastSuccessfulImportAt],
        ["Latest failed import", value.importHealth?.lastFailedImportAt], ["Statistics last rebuilt", value.statsHealth?.lastRebuiltAt]];
      dates.forEach(([name, timestamp]) => { if (timestamp !== undefined) append(`${label} · ${name}`, formatAdminDateTime(timestamp, "Not recorded")); });
      if (typeof value.importHealth?.latestFailureReason === "string") append(`${label} · Import failure`, value.importHealth.latestFailureReason);
      if (Array.isArray(value.importHealth?.latestImports)) {
        if (value.importHealth.latestImports.length > 10) bounded = true;
        value.importHealth.latestImports.slice(0, 10).forEach(item => {
          if (!diagnosticObject(item)) return;
          if (typeof item.status === "string") append(`${label} · Import status`, item.status);
          if (typeof item.sync_health === "string") append(`${label} · Import health`, item.sync_health);
          if (typeof item.error_message === "string") append(`${label} · Import message`, item.error_message);
        });
      }
      if (typeof value.shows?.refresh_hint === "string") append(`${label} · Backend hint`, value.shows.refresh_hint);
      if (typeof value.relationships?.refresh_hint === "string") append(`${label} · Backend hint`, value.relationships.refresh_hint);
      const groups = category ? [category] : Object.keys(diagnosticMetrics[label === "Wrestling" ? "wrestling" : "music"] || {});
      groups.forEach(name => {
        const samples = value[name]?.samples;
        if (!diagnosticObject(samples)) return;
        if (Object.keys(samples).length > 20) bounded = true;
        Object.entries(samples).slice(0, 20).forEach(([issue, records]) => {
          if (!Array.isArray(records)) return;
          if (records.length > 5) bounded = true;
          records.slice(0, 5).forEach(record => {
            if (!diagnosticObject(record)) return;
            const fields = sampleFields.filter(key => ["string", "number", "boolean"].includes(typeof record[key])).map(key => `${diagnosticLabel(key)}: ${key === "date" && parseAdminTimestamp(record[key]) ? formatAdminDateTime(record[key]) : String(record[key])}`);
            if (fields.length && details.length < 60) details.push(`${label} · ${diagnosticLabel(name)} · ${diagnosticLabel(issue)}: ${fields.join(" · ")}`);
          });
        });
      });
      if (diagnosticObject(value.relationships)) {
        if (Object.keys(value.relationships).length > 20) bounded = true;
        Object.entries(value.relationships).slice(0, 20).forEach(([key, field]) => {
        if (diagnosticCount(field)) append(`${label} · Relationship`, `${diagnosticLabel(key)}: ${field}`);
        else if (Array.isArray(field)) {
          if (field.length > 10) bounded = true;
          field.slice(0, 10).forEach(item => { if (["string", "number"].includes(typeof item)) append(`${label} · ${diagnosticLabel(key)}`, String(item)); });
        }
        });
      }
    };
    if (spec.section === "global") { inspect(data, "Global", null); inspect(data?.music, "Music", null); inspect(data?.wrestling, "Wrestling", null); }
    else inspect(data, spec.section === "music" ? "Music" : "Wrestling", spec.category);
    if (bounded || details.length === 60) details.push("Some structured details are omitted by display limits. Technical Response may also be bounded.");
    return details;
  }
  function diagnosticDomain(data, domain, category = null) {
    if (diagnosticObject(data) && data.ok === false) return { unavailable: false, error: true, findings: false, findingCounters: null, facts: [["Report verified", "No"]] };
    if (!diagnosticObject(data) || data.ok !== true || !diagnosticObject(data.summary)) throw new Error("Invalid report");
    const summary = data.summary, names = domain === "music" ? ["bands", "shows", "people", "venues"] : ["shows", "people", "venues"];
    if (typeof summary.database_connected !== "boolean" || !diagnosticObject(summary.tables) || !diagnosticCount(summary.warning_count) ||
        names.some(name => typeof summary.tables[`${domain}_${name}`] !== "boolean")) throw new Error("Invalid context");
    const facts = [["Database connected", summary.database_connected ? "Yes" : "No"], ["Reported warnings", summary.warning_count]];
    const clean = { ok: true, summary: { database_connected: summary.database_connected, tables: {}, warning_count: summary.warning_count } };
    names.forEach(name => { clean.summary.tables[`${domain}_${name}`] = summary.tables[`${domain}_${name}`]; });
    let unavailable = !summary.database_connected || (category ? !summary.tables[`${domain}_${category}`] : names.some(name => !summary.tables[`${domain}_${name}`]));
    if (unavailable) return { unavailable: true, error: false, findings: false, findingCounters: null, facts };
    let findingCounters = 0, unknownHealth = false, error = false, importUnverified = false;
    const selected = category ? [category] : Object.keys(diagnosticMetrics[domain]);
    selected.forEach(name => {
      const definition = diagnosticMetrics[domain][name], values = data[name];
      if (!diagnosticObject(values) || !diagnosticCount(values[definition.total])) {
        if (!unavailable) throw new Error("Missing metrics");
        return;
      }
      const output = {}; clean[name] = output;
      output[definition.total] = values[definition.total]; facts.push([`${diagnosticLabel(name)} · Total`, values[definition.total]]);
      definition.issues.forEach(key => {
        if (!diagnosticCount(values[key])) throw new Error("Invalid metric");
        output[key] = values[key];
        facts.push([diagnosticLabel(key), values[key]]);
        if (values[key] > 0) findingCounters += 1;
      });
      (definition.information || []).forEach(key => { if (diagnosticCount(values[key])) output[key] = values[key]; });
    });
    if (category) {
      const imports = data.importHealth;
      if (!diagnosticObject(imports) || typeof imports.ok !== "boolean" || !Array.isArray(imports.latestImports)) throw new Error("Invalid category import context");
      importUnverified = imports.ok !== true || imports.latestImports.length === 0;
      facts.push(["Recent import records", imports.latestImports.length]);
      imports.latestImports.forEach((item, index) => {
        if (!diagnosticObject(item) || !diagnosticCount(item.errors_count) || !diagnosticCount(item.warnings_count)) throw new Error("Invalid import metrics");
        const failed = item.status === "failed" || item.status === "error" || item.sync_health === "failed" || item.errors_count > 0;
        const warning = item.status === "warning" || item.sync_health === "warning" || item.warnings_count > 0;
        const known = ["success", "warning", "failed", "error"].includes(item.status) && ["healthy", "warning", "failed"].includes(item.sync_health);
        if (failed) error = true;
        if (failed || warning) findingCounters += 1;
        if (!known) importUnverified = true;
        if (index < 10) facts.push([`Import ${index + 1} · Errors`, item.errors_count], [`Import ${index + 1} · Warnings`, item.warnings_count]);
      });
      facts.push(["Import history context", importUnverified ? "Unverified" : "Observed history"]);
    } else {
      const relationship = data.relationshipHealth, stats = data.statsHealth, imports = data.importHealth, locks = data.lockHealth;
      if (!diagnosticObject(relationship) || !["unknown", "failed", "warning", "healthy"].includes(relationship.overallHealth) ||
          ![relationship.errors, relationship.warnings, relationship.info].every(diagnosticCount) ||
          !diagnosticObject(stats) || !["unknown", "healthy"].includes(stats.overallHealth) || !diagnosticCount(stats.snapshots) ||
          !diagnosticObject(imports) || !diagnosticCount(imports.failingImportsLast24h) || !diagnosticCount(imports.warningImportsLast24h) || !Array.isArray(imports.staleWarnings) ||
          !diagnosticObject(locks) || !diagnosticCount(locks.activeLocks) || !diagnosticCount(locks.staleLocks)) throw new Error("Invalid health context");
      clean.relationshipHealth = { overallHealth: relationship.overallHealth, errors: relationship.errors, warnings: relationship.warnings, info: relationship.info };
      clean.statsHealth = { overallHealth: stats.overallHealth, snapshots: stats.snapshots };
      clean.importHealth = { failingImportsLast24h: imports.failingImportsLast24h, warningImportsLast24h: imports.warningImportsLast24h, stale_warning_count: imports.staleWarnings.length };
      clean.lockHealth = { activeLocks: locks.activeLocks, staleLocks: locks.staleLocks };
      facts.push(["Relationship errors", relationship.errors], ["Relationship warnings", relationship.warnings], ["Statistics snapshots", stats.snapshots],
        ["Failed imports · 24h", imports.failingImportsLast24h], ["Import warnings · 24h", imports.warningImportsLast24h], ["Stale locks", locks.staleLocks]);
      findingCounters += [relationship.errors, relationship.warnings, imports.failingImportsLast24h, imports.warningImportsLast24h, imports.staleWarnings.length, locks.staleLocks].filter(value => value > 0).length;
      unknownHealth = relationship.overallHealth === "unknown" || stats.overallHealth === "unknown" || stats.snapshots === 0 ||
        relationship.ok !== true || stats.ok !== true || imports.ok !== true || locks.ok !== true;
      if (relationship.overallHealth === "failed" || relationship.overallHealth === "warning") findingCounters += 1;
      error = relationship.overallHealth === "failed" || relationship.errors > 0 || imports.failingImportsLast24h > 0;
    }
    facts.push(["Counters with findings", findingCounters]);
    const returnedWarnings = [data.warnings, summary.warnings].some(value => Array.isArray(value) && value.length > 0);
    return { unavailable, error, findings: findingCounters > 0 || summary.warning_count > 0 || unknownHealth || returnedWarnings || importUnverified, importUnverified, findingCounters, facts };
  }
  // SmugMug reports use a strict limited projection before the unchanged general redactor.
  function projectSmugReport(spec, input) {
    if (!diagnosticObject(input) || typeof input.ok !== "boolean") throw new Error("Invalid SmugMug envelope");
    let omitted = false;
    const text = value => {
      if (typeof value !== "string") throw new Error("Invalid text");
      if (/oauth|consumerkey|consumersecret|signature|accesskey/.test(value.toLowerCase().replace(/[^a-z0-9]/g, ""))) return "[REDACTED: SmugMug credential context]";
      value = value.replace(/https?:\/\/[^\s<>"']+/gi, "[OMITTED URL]");
      if (value.length > 1024) { omitted = true; return value.slice(0, 1024); } return value;
    };
    const bool = value => { if (typeof value !== "boolean") throw new Error("Invalid readiness"); return value; };
    const count = value => { if (!diagnosticCount(value)) throw new Error("Invalid count"); return value; };
    const timestamp = value => { if (value === null) return null; if (!parseAdminTimestamp(value)) throw new Error("Invalid timestamp"); return value; };
    const warnings = value => { if (!Array.isArray(value) || value.some(item => typeof item !== "string")) throw new Error("Invalid warnings"); if (value.length > 50) omitted = true; return value.slice(0, 50).map(text); };
    const output = { projection: "Limited redacted SmugMug projection; private/provider fields and URLs are omitted.", kind: spec.category, ok: input.ok };
    if (input.generatedAt !== undefined) output.generatedAt = timestamp(input.generatedAt);
    if (input.ok === false) {
      ["error", "code", "message"].forEach(key => { if (typeof input[key] === "string") output[key] = text(input[key]); });
      return { data: output, omitted };
    }
    const expected = spec.category === "config" ? "smug_config" : "smug_diagnostics";
    if (input.type !== expected || input.section !== "music" || input.route !== `/admin/smug/music/${spec.category === "config" ? "config" : "diagnostics"}` || !output.generatedAt) throw new Error("Unexpected SmugMug report");
    output.warnings = warnings(input.warnings);
    output.warningCount = count(input.warnings.length);
    const sourceSnapshot = input.snapshotFields;
    if (!diagnosticObject(sourceSnapshot) || !Array.isArray(sourceSnapshot.missing) || sourceSnapshot.missing.some(item => typeof item !== "string") || !diagnosticObject(sourceSnapshot.tables)) throw new Error("Invalid snapshot context");
    const fields = ["gallery_id", "album_id", "cover_image_url", "photo_count", "smug_last_synced_at", "smug_sync_status", "smug_sync_error"];
    output.snapshot = { present: bool(sourceSnapshot.present), missingCount: sourceSnapshot.missing.length, tables: {} };
    ["music_bands", "music_shows"].forEach(name => {
      const table = sourceSnapshot.tables[name];
      if (table === undefined && !sourceSnapshot.present) return;
      if (!diagnosticObject(table) || !diagnosticObject(table.fields)) throw new Error("Invalid snapshot table");
      const target = { tablePresent: bool(table.tablePresent), fields: {} };
      fields.forEach(field => { target.fields[field] = bool(table.fields[field]); }); output.snapshot.tables[name] = target;
    });
    if (!diagnosticObject(input.summary)) throw new Error("Missing summary");
    if (spec.category === "config") {
      const config = input.config, helper = input.helper;
      if (!diagnosticObject(config) || !diagnosticObject(helper) || !Array.isArray(config.missing) || !Array.isArray(input.summary.missingRequirements)) throw new Error("Invalid configuration");
      output.configuration = { apiReady: bool(config.smugApiKeyConfigured), nicknameReady: bool(config.smugNicknameConfigured), configured: bool(config.configured), userAgentReady: bool(config.userAgentConfigured), missingCount: config.missing.length };
      output.helper = { available: bool(helper.available), requestReady: bool(helper.requestHelperAvailable), urlReady: bool(helper.urlHelperAvailable), retrySupported: bool(helper.rateLimitRetrySupported), concurrency: count(helper.lowConcurrencyDefault) };
      output.readiness = { diagnosticsCapable: bool(input.summary.readyForDiagnostics), syncReady: bool(input.summary.readyForSync), missingCount: input.summary.missingRequirements.length };
      return { data: output, omitted };
    }
    const summary = input.summary;
    output.summary = { databaseReady: bool(summary.databaseConnected), snapshotReady: bool(summary.snapshotFieldsPresent), heavyScan: bool(summary.heavyScan), providerCalls: count(summary.smugApiCalls) };
    if (summary.heavyScan !== false || summary.smugApiCalls !== 0) throw new Error("Unexpected diagnostic work");
    if (!summary.databaseConnected) return { data: output, omitted };
    const samples = source => {
      if (!Array.isArray(source)) throw new Error("Invalid samples");
      if (source.length > 10) omitted = true;
      return source.slice(0, 10).map(item => {
        if (!diagnosticObject(item)) throw new Error("Invalid sample");
        const target = {};
        ["band_id", "band", "show_id", "name", "smug_sync_status", "smug_sync_error"].forEach(key => { if (["string", "number"].includes(typeof item[key])) target[key] = typeof item[key] === "string" ? text(item[key]) : item[key]; });
        ["date", "smug_last_synced_at"].forEach(key => {
          if (item[key] === undefined) return;
          if (item[key] === null) target[key] = null;
          else if (parseAdminTimestamp(item[key]) || typeof item[key] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item[key]) && parseAdminTimestamp(item[key] + "T00:00:00Z")) target[key] = item[key];
          else omitted = true;
        });
        return target;
      });
    };
    const finding = source => { if (!diagnosticObject(source)) throw new Error("Invalid finding"); const target = { count: count(source.count), samples: source.samples === undefined ? [] : samples(source.samples) }; if (typeof source.meaning === "string") target.meaning = text(source.meaning); return target; };
    const age = source => {
      if (source === null) return null;
      if (!diagnosticObject(source)) throw new Error("Invalid age");
      const target = { latest_synced_at: timestamp(source.latest_synced_at), oldest_synced_at: timestamp(source.oldest_synced_at) };
      ["synced_rows", "never_synced_rows", "stale_7d_rows", "stale_30d_rows"].forEach(key => { target[key] = count(source[key]); }); return target;
    };
    ["bands", "shows"].forEach(name => {
      const source = input[name];
      if (!diagnosticObject(source)) throw new Error("Invalid archive context");
      const target = { tablePresent: bool(source.tablePresent) }; output[name] = target;
      if (!source.tablePresent) return;
      const findingKeys = name === "bands" ? ["missingSmugFolder", "missingSyncData"] : ["missingPosterOrShowUrl", "missingSyncData"];
      findingKeys.forEach(key => { target[key] = finding(source[key]); });
      if (!Array.isArray(source.syncStatus)) throw new Error("Invalid sync distribution");
      if (source.syncStatus.length > 50) omitted = true;
      target.syncStatus = source.syncStatus.slice(0, 50).map(item => { if (!diagnosticObject(item)) throw new Error("Invalid sync state"); return { status: text(item.status), count: count(item.count) }; });
      target.snapshotAge = age(source.snapshotAge);
      if (name === "shows") {
        target.showUrlColumnPresent = bool(source.showUrlColumnPresent);
        if (source.rawSheetColumnPresent !== undefined) target.rawSheetColumnPresent = bool(source.rawSheetColumnPresent);
        if (source.coverage !== undefined) {
          target.coverage = source.coverage === null ? null : {};
          if (target.coverage !== null) { if (!diagnosticObject(source.coverage)) throw new Error("Invalid coverage"); ["total_shows", "resolved_shows", "unresolved_shows", "skipped_logo_sources", "skipped_venue_logo_sources", "missing_image_key", "missing_album_key", "missing_cover_image", "never_synced", "stale_syncs_30d"].forEach(key => { target.coverage[key] = count(source.coverage[key]); }); }
        }
        ["unresolved", "missingCoverImage", "posterFallbackUsage"].forEach(key => { if (source[key] !== undefined) target[key] = finding(source[key]); });
      }
    });
    return { data: output, omitted };
  }
  function interpretSmugReport(spec, data) {
    if (data.ok !== true) return { state: "Error", reason: "SmugMug returned an error.", issues: null, facts: [] };
    const tablesReady = ["music_bands", "music_shows"].every(name => data.snapshot.tables[name]?.tablePresent === true && Object.values(data.snapshot.tables[name].fields).every(value => value === true));
    let unavailable = !data.snapshot.present || data.snapshot.missingCount > 0 || !tablesReady, warning = data.warningCount > 0, error = false, checks = 0;
    const facts = [["Snapshot fields ready", data.snapshot.present ? "Yes" : "No"], ["Missing snapshot fields", data.snapshot.missingCount], ["Reported warnings", data.warningCount]];
    if (spec.category === "config") {
      const config = data.configuration, helper = data.helper;
      unavailable ||= !config.apiReady || !config.nicknameReady || !config.configured || !helper.available || !helper.requestReady || !helper.urlReady || !data.readiness.diagnosticsCapable;
      warning ||= !config.userAgentReady || !data.readiness.syncReady || config.missingCount > 0 || data.readiness.missingCount > 0;
      facts.push(["API configuration present", config.apiReady ? "Yes" : "No"], ["Nickname configuration present", config.nicknameReady ? "Yes" : "No"], ["Configured", config.configured ? "Yes" : "No"], ["User agent present", config.userAgentReady ? "Yes" : "No"], ["Helper available", helper.available ? "Yes" : "No"], ["Ready for sync", data.readiness.syncReady ? "Yes" : "No"], ["Missing requirements", data.readiness.missingCount]);
    } else {
      unavailable ||= !data.summary.databaseReady;
      warning ||= data.summary.snapshotReady !== data.snapshot.present;
      facts.push(["Database connected", data.summary.databaseReady ? "Yes" : "No"], ["SmugMug API calls", data.summary.providerCalls]);
      ["bands", "shows"].forEach(name => {
        const source = data[name];
        if (!source) return;
        unavailable ||= !source.tablePresent;
        Object.entries(source).forEach(([key, finding]) => {
          if (diagnosticObject(finding) && diagnosticCount(finding.count)) {
            const label = key === "missingPosterOrShowUrl" ? "Source findings" : key.replace(/([A-Z])/g, " $1");
            facts.push([`${diagnosticLabel(name)} · ${label}`, finding.count]); if (finding.count > 0) checks += 1;
          }
        });
        source.syncStatus?.forEach(item => { facts.push([`${diagnosticLabel(name)} · Sync ${item.status}`, item.count]); if (item.count > 0 && !["resolved", "synced"].includes(item.status)) checks += 1; if (item.count > 0 && ["error", "failed"].includes(item.status)) error = true; });
        if (source.snapshotAge) Object.entries(source.snapshotAge).forEach(([key, value]) => {
          facts.push([`${diagnosticLabel(name)} · ${diagnosticLabel(key)}`, key.endsWith("_at") ? formatAdminDateTime(value, "Not recorded") : value]);
          if (["never_synced_rows", "stale_7d_rows", "stale_30d_rows"].includes(key) && value > 0) checks += 1;
        });
        else if (source.tablePresent) warning = true;
        if (source.coverage) Object.entries(source.coverage).forEach(([key, value]) => { facts.push([`Shows · ${diagnosticLabel(key)}`, value]); if (!["total_shows", "resolved_shows"].includes(key) && value > 0) checks += 1; });
      });
      warning ||= checks > 0;
    }
    facts.push(["Report generated", formatAdminDateTime(data.generatedAt)]);
    return { state: error ? "Error" : unavailable ? "Unavailable" : warning ? "Warning" : "Healthy", reason: error ? "Snapshot errors require review." : unavailable ? "SmugMug prerequisites are unavailable." : warning ? "SmugMug findings require review." : spec.category === "config" ? "Configuration prerequisites are present." : "Snapshot checks report no findings.", issues: `Checks with findings: ${checks}`, facts };
  }
  function smugReportDetails(data) {
    const details = ["Limited redacted projection: private/provider fields and URLs are omitted."];
    ["error", "code", "message"].forEach(key => { if (typeof data[key] === "string") details.push(`Backend ${key}: ${data[key]}`); });
    data.warnings?.slice(0, 20).forEach(warning => details.push(`Backend warning: ${warning}`));
    ["bands", "shows"].forEach(name => {
      const source = data[name]; if (!source) return;
      Object.entries(source).forEach(([key, finding]) => {
        if (!diagnosticObject(finding) || !Array.isArray(finding.samples)) return;
        if (finding.meaning) details.push(`${diagnosticLabel(name)} · Source meaning: ${finding.meaning}`);
        finding.samples.slice(0, 5).forEach(sample => details.push(`${diagnosticLabel(name)} · ${key}: ${Object.entries(sample).map(([field, value]) => `${diagnosticLabel(field)}: ${field.endsWith("_at") || field === "date" && parseAdminTimestamp(value) ? formatAdminDateTime(value, "Not recorded") : String(value)}`).join(" · ")}`));
        if (finding.samples.length > 5) details.push("Further projected samples are omitted from these details. See Technical Response.");
      });
    });
    return details;
  }

  function interpretDiagnostic(spec, data) {
    if (spec.section === "smug") return interpretSmugReport(spec, data);
    let report;
    if (spec.section === "global") {
      if (!diagnosticObject(data) || data.ok !== true || !diagnosticObject(data.summary) || !diagnosticObject(data.database)) throw new Error("Invalid overview");
      const summary = data.summary;
      if (![summary.total_music_issues, summary.total_wrestling_issues, summary.total_warnings].every(diagnosticCount) ||
          ![summary.overall_status, summary.music_status, summary.wrestling_status].every(status => ["ok", "warnings", "issues"].includes(status)) ||
          typeof data.database.database_connected !== "boolean" || !Array.isArray(data.database.missing_tables) ||
          !data.database.missing_tables.every(table => typeof table === "string")) throw new Error("Invalid overview context");
      const music = diagnosticDomain(data.music, "music"), wrestling = diagnosticDomain(data.wrestling, "wrestling");
      report = { unavailable: !data.database.database_connected || data.database.missing_tables.length > 0 || music.unavailable || wrestling.unavailable,
        error: [summary.overall_status, summary.music_status, summary.wrestling_status].includes("issues") || summary.total_music_issues > 0 || summary.total_wrestling_issues > 0 || music.error || wrestling.error,
        findings: [summary.overall_status, summary.music_status, summary.wrestling_status].includes("warnings") || summary.total_music_issues > 0 || summary.total_wrestling_issues > 0 || summary.total_warnings > 0 || music.findings || wrestling.findings || Array.isArray(data.warnings) && data.warnings.length > 0,
        findingCounters: null, issueCount: summary.total_music_issues + summary.total_wrestling_issues,
        facts: [["Music issues", summary.total_music_issues], ["Wrestling issues", summary.total_wrestling_issues], ["Reported warnings", summary.total_warnings],
          ["Music status", summary.music_status], ["Wrestling status", summary.wrestling_status], ["Missing tables", data.database.missing_tables.length],
          ...music.facts.map(([label, value]) => [`Music · ${label}`, value]), ...wrestling.facts.map(([label, value]) => [`Wrestling · ${label}`, value])] };
    } else report = diagnosticDomain(data, spec.section, spec.category);
    return { state: report.error ? "Error" : report.unavailable ? "Unavailable" : report.findings ? "Warning" : "Healthy",
      reason: report.error ? "Errors require review." : report.unavailable ? "Required context is unavailable." : report.importUnverified ? "Import history is unverified." : report.findings ? "Warnings require review." : "No findings reported in verified checks.",
      issues: diagnosticCount(report.issueCount) ? `Reported issues: ${report.issueCount}` : diagnosticCount(report.findingCounters) ? `Checks with findings: ${report.findingCounters}` : null,
      facts: report.facts };
  }
  async function checkDiagnostic(spec, run) {
    const ownController = new AbortController(); run.controllers.add(ownController);
    const started = performance.now(), privateToken = bearer; let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000); run.timers.add(timer);
    let result = { state: "Unavailable", reason: "The diagnostic request could not be verified.", facts: [], details: [], technical: null, issues: null };
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${spec.path}`, {
        method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${privateToken}` },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      http = response.status;
      if (http === 401 || http === 403) {
        if (diagnosticCurrent(run)) {
          cancelDiagnostics(); clearSession(); clearPassword();
          present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue.");
        }
        try { await response.body?.cancel(); } catch { /* No raw error body is displayed. */ }
      } else {
        const parsed = await boundedEndpointJson(response, run, ownController);
        if (!response.ok) result = { ...result, state: "Error", reason: `HTTP ${http}: report unavailable.` };
        if (parsed.unavailable) result.reason = "Response exceeds the 128 KiB safety limit.";
        else if (parsed.unsupported) { result.reason = "This browser cannot safely read a bounded response."; ownController.abort(); }
        else if (parsed.invalid) { result = { ...result, state: "Error", reason: "The diagnostic response was not valid JSON." }; ownController.abort(); }
        else {
          const projection = spec.section === "smug" ? projectSmugReport(spec, parsed.data) : { data: parsed.data, omitted: false };
          const safe = sanitizeDiagnosticResponse(projection.data, privateToken);
          safe.omitted ||= projection.omitted;
          result.technical = safe.text;
          if (safe.data === null) result.reason = "Report exceeds the safe display limit.";
          else {
            result.details = diagnosticDetails(safe.data, spec);
            if (safe.omitted || safe.unverified) result.details.push("Response content was omitted by safety limits; the displayed report is incomplete.");
            if (response.ok) result = { ...result, ...interpretDiagnostic(spec, safe.data) };
            if (safe.omitted || safe.unverified) {
              if (result.state === "Healthy") { result.state = "Warning"; result.reason = "The displayed report is incomplete."; }
            }
          }
        }
      }
    } catch {
      if (timedOut) result.reason = "The request exceeded 15 seconds.";
      else if (!ownController.signal.aborted && http !== null) result = { ...result, state: "Error", reason: "The response did not match this diagnostic contract." };
    } finally {
      clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController);
    }
    return { ...result, http, elapsed: performance.now() - started, checkedAt: new Date().toISOString() };
  }
  async function runDiagnostics(ids) {
    if (diagnosticsRun || signalBusy || monitorRun || musicStatusRun || queryRun) return;
    if (!prepareStationEntry() || !diagnosticsAllowed()) return;
    const supported = ids.filter(id => diagnosticCatalog.some(spec => spec.id === id && spec.supported));
    if (supported.length === 0 || supported.length !== new Set(supported).size) return;
    // Collapse only refreshed technical views within this explicit user action, before async content changes.
    supported.forEach(id => diagnosticRows.get(id)?.querySelectorAll(".admin-diagnostic__technical, .admin-diagnostic__technical details").forEach(view => { view.open = false; }));
    const run = { generation: ++diagnosticsGeneration, ids: supported, cursor: 0, completed: 0, controllers: new Set(), readers: new Set(), timers: new Set() };
    diagnosticsRun = run;
    supported.forEach(id => {
      const spec = diagnosticCatalog.find(item => item.id === id);
      diagnosticResults.set(id, { ...uncheckedDiagnostic(spec), state: "Checking", reason: "Queued for this diagnostic…" });
      renderDiagnostic(id);
    });
    renderDiagnosticTotals();
    updateStationControl();
    diagnosticsProgress.textContent = `0 / ${supported.length} supported diagnostics checked`;
    async function worker() {
      while (run.cursor < supported.length && diagnosticCurrent(run)) {
        const id = supported[run.cursor++], spec = diagnosticCatalog.find(item => item.id === id);
        diagnosticResults.set(id, { ...uncheckedDiagnostic(spec), state: "Checking", reason: "Checking this diagnostic…" });
        renderDiagnostic(id); renderDiagnosticTotals();
        const result = await checkDiagnostic(spec, run);
        if (!diagnosticCurrent(run)) return;
        diagnosticResults.set(id, result); renderDiagnostic(id); run.completed += 1;
        diagnosticsProgress.textContent = `${run.completed} / ${supported.length} supported diagnostics checked`;
        renderDiagnosticTotals();
      }
    }
    await Promise.all(Array.from({ length: Math.min(2, supported.length) }, worker));
    if (!diagnosticCurrent(run)) return;
    diagnosticsRun = null;
    const completed = new Date(); diagnosticsCompleted.dateTime = completed.toISOString();
    diagnosticsCompleted.textContent = formatAdminDateTime(completed);
    diagnosticsCompleted.title = formatAdminDateTime(completed);
    diagnosticsProgress.textContent = `Complete: ${run.completed} / ${supported.length} checked`;
    updateStationControl();
  }
  diagnosticsAll?.addEventListener("click", () => runDiagnostics(diagnosticCatalog.filter(spec => spec.supported).map(spec => spec.id)));
  diagnosticsPanel?.querySelectorAll("[data-admin-diagnostic-category]").forEach(button => button.addEventListener("click", () =>
    runDiagnostics(diagnosticCatalog.filter(spec => spec.supported && spec.group === button.dataset.adminDiagnosticCategory).map(spec => spec.id))));
  diagnosticCatalog.filter(spec => spec.supported).forEach(spec => diagnosticRows.get(spec.id)?.querySelector("[data-admin-diagnostic-run]")?.addEventListener("click", () => runDiagnostics([spec.id])));

  // Public status is a separate manual check; it is never part of diagnostic Run All.
  const musicStatusPanel = host.querySelector("[data-admin-music-status]");
  const musicStatusCheck = musicStatusPanel?.querySelector("[data-admin-music-status-check]");
  const musicStatusRow = musicStatusPanel?.querySelector("[data-admin-music-status-report]");
  let musicStatusGeneration = 0, musicStatusRun = null;
  let musicStatusResult = uncheckedMusicStatus();
  function uncheckedMusicStatus(reason = "No status check has run.") {
    return { state: "Not Checked", http: null, elapsed: null, checkedAt: null, warnings: null, reason, facts: [], details: [], technical: null };
  }
  function musicStatusAllowed() { return signalAllowed() && musicStatusPanel && musicStatusCheck && musicStatusRow; }
  function updateMusicStatusControl() {
    if (!musicStatusCheck) return;
    musicStatusCheck.disabled = !musicStatusAllowed() || signalBusy || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null;
    musicStatusCheck.setAttribute("aria-busy", String(musicStatusRun !== null));
    updateQueryControls();
  }
  function renderMusicStatus() {
    if (!musicStatusRow) return;
    const result = musicStatusResult, technical = musicStatusRow.querySelector(".admin-diagnostic__technical"), checking = result.state === "Checking";
    if (checking && technical.contains(document.activeElement)) document.activeElement.blur();
    technical.toggleAttribute("inert", checking);
    ["aria-disabled", "aria-busy"].forEach(attribute => { if (checking) technical.setAttribute(attribute, "true"); else technical.removeAttribute(attribute); });
    technical.querySelectorAll("summary").forEach(summary => {
      if (checking) { summary.setAttribute("aria-disabled", "true"); summary.setAttribute("tabindex", "-1"); }
      else { summary.removeAttribute("aria-disabled"); summary.removeAttribute("tabindex"); }
    });
    musicStatusRow.dataset.diagnosticState = result.state;
    musicStatusRow.querySelector("[data-diagnostic-state]").textContent = result.state;
    musicStatusRow.querySelector("[data-diagnostic-http]").textContent = result.http === null ? "HTTP —" : `HTTP ${result.http}`;
    musicStatusRow.querySelector("[data-diagnostic-time]").textContent = result.elapsed === null ? "Time —" : `Time ${Math.round(result.elapsed)} ms`;
    musicStatusRow.querySelector("[data-music-status-reason]").textContent = result.reason;
    musicStatusRow.querySelector("[data-music-status-warnings]").textContent = result.warnings === null ? "Reported warnings: —" : `Reported warnings: ${result.warnings}`;
    const checked = musicStatusRow.querySelector("[data-music-status-checked]");
    checked.textContent = result.checkedAt === null ? "—" : formatAdminDateTime(result.checkedAt);
    if (result.checkedAt === null) { checked.removeAttribute("datetime"); checked.removeAttribute("title"); }
    else { checked.dateTime = result.checkedAt; checked.title = formatAdminDateTime(result.checkedAt); }
    const facts = musicStatusRow.querySelector("[data-music-status-facts]"); facts.replaceChildren();
    result.facts.forEach(([label, value]) => { const term = document.createElement("dt"), detail = document.createElement("dd"); term.textContent = label; detail.textContent = String(value); facts.append(term, detail); });
    facts.hidden = result.facts.length === 0;
    const details = musicStatusRow.querySelector("[data-music-status-details]"); details.replaceChildren();
    result.details.forEach(text => { const item = document.createElement("li"); item.textContent = text; details.appendChild(item); });
    musicStatusRow.querySelector("[data-music-status-json]").textContent = result.technical === null ? "No report available." : result.technical;
  }
  function cancelMusicStatus() {
    musicStatusGeneration += 1;
    const run = musicStatusRun; musicStatusRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      if (musicStatusResult.state === "Checking") { musicStatusResult = uncheckedMusicStatus("Check canceled before verification."); renderMusicStatus(); }
    }
    updateStationControl();
  }
  function resetMusicStatus() { cancelMusicStatus(); musicStatusResult = uncheckedMusicStatus(); renderMusicStatus(); }
  function musicStatusCurrent(run) {
    if (musicStatusRun !== run || run.generation !== musicStatusGeneration) return false;
    if (!signalAllowed()) { cancelMusicStatus(); prepareStationEntry(); return false; }
    return true;
  }
  function interpretMusicStatus(data) {
    const categories = ["bands", "shows", "people", "venues"], quality = ["venuesMissingGps", "venuesMissingLogo", "showsMissingPoster", "peopleMissingBands", "bandsMissingStatus"];
    const timestamp = value => typeof value === "string" && (value === "" || expiry(value) !== 0);
    if (!diagnosticObject(data) || data.ok !== true || data.route !== "/api/status/music" || !timestamp(data.generatedAt) || data.generatedAt === "" ||
        !diagnosticObject(data.database) || typeof data.database.connected !== "boolean" || !diagnosticObject(data.tables) ||
        !diagnosticObject(data.counts) || !diagnosticObject(data.imports) || !diagnosticObject(data.dataQuality) ||
        !Array.isArray(data.warnings) || !data.warnings.every(warning => typeof warning === "string") ||
        categories.some(category => typeof data.tables[`music_${category}`] !== "boolean" || !diagnosticCount(data.counts[category]) || !timestamp(data.imports[`${category}LastImport`])) ||
        quality.some(key => !diagnosticCount(data.dataQuality[key]))) throw new Error("Invalid music status");
    const unavailable = !data.database.connected || categories.some(category => !data.tables[`music_${category}`]);
    const findings = data.warnings.length > 0 || quality.some(key => data.dataQuality[key] > 0);
    const facts = [["Database connected", data.database.connected ? "Yes" : "No"]];
    categories.forEach(category => {
      facts.push([`${diagnosticLabel(category)} table`, data.tables[`music_${category}`] ? "Available" : "Unavailable"],
        [`${diagnosticLabel(category)} records`, data.counts[category]], [`${diagnosticLabel(category)} · Latest logged import`, formatAdminDateTime(data.imports[`${category}LastImport`], "Not recorded")]);
    });
    const qualityLabels = { venuesMissingGps: "Venues missing GPS", venuesMissingLogo: "Venues missing logo", showsMissingPoster: "Shows missing poster", peopleMissingBands: "People missing bands", bandsMissingStatus: "Bands missing status" };
    quality.forEach(key => facts.push([qualityLabels[key], data.dataQuality[key]]));
    facts.push(["Backend generated at", formatAdminDateTime(data.generatedAt)]);
    return { state: unavailable ? "Unavailable" : findings ? "Warning" : "Healthy",
      reason: unavailable ? "Required music context is unavailable." : findings ? "Music status has warnings." : "Music status is operational.",
      warnings: data.warnings.length, facts, details: data.warnings.slice(0, 20).map(warning => `Backend warning: ${warning}`) };
  }
  async function checkMusicStatus() {
    if (musicStatusRun || signalBusy || monitorRun || diagnosticsRun || queryRun) return;
    if (!prepareStationEntry() || !musicStatusAllowed()) return;
    musicStatusRow.querySelectorAll(".admin-diagnostic__technical, .admin-diagnostic__technical details").forEach(view => { view.open = false; });
    const run = { generation: ++musicStatusGeneration, controllers: new Set(), readers: new Set(), timers: new Set() };
    const ownController = new AbortController(); run.controllers.add(ownController); musicStatusRun = run;
    musicStatusResult = { ...uncheckedMusicStatus("Checking the public music status…"), state: "Checking" }; renderMusicStatus(); updateStationControl();
    const started = performance.now(); let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000); run.timers.add(timer);
    let result = { ...uncheckedMusicStatus("The status request could not be verified."), state: "Unavailable" };
    try {
      const response = await fetch("https://vmpix-data.onrender.com/api/status/music", {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      http = response.status;
      if (!response.ok) result = { ...result, state: "Error", reason: `HTTP ${http}: music status unavailable.` };
      const parsed = await boundedEndpointJson(response, run, ownController);
      if (parsed.unavailable) result.reason = "Response exceeds the 128 KiB safety limit.";
      else if (parsed.unsupported) { result.reason = "This browser cannot safely read a bounded response."; ownController.abort(); }
      else if (parsed.invalid) { result = { ...result, state: "Error", reason: "The status response was not valid JSON." }; ownController.abort(); }
      else {
        const safe = sanitizeDiagnosticResponse(parsed.data, bearer); result.technical = safe.text;
        if (safe.data === null) result.reason = "Report exceeds the safe display limit.";
        else {
          if (response.ok) result = { ...result, ...interpretMusicStatus(safe.data) };
          else ["code", "error", "message"].forEach(key => { if (typeof safe.data[key] === "string") result.details.push(`Backend ${key}: ${safe.data[key]}`); });
          if (safe.omitted || safe.unverified) {
            result.warnings = null;
            result.details.push("Response content was omitted by safety limits; this report is incomplete.");
            if (result.state === "Healthy") { result.state = "Warning"; result.reason = "The displayed status is incomplete."; }
          }
          if (Array.isArray(safe.data.warnings) && safe.data.warnings.length > 20) result.details.push("Further backend warnings are omitted from these details. See the bounded Technical Response.");
        }
      }
    } catch {
      if (timedOut) result.reason = "The request exceeded 15 seconds.";
      else if (!ownController.signal.aborted && http !== null) result = { ...result, state: "Error", reason: "The music status contract was not verified." };
    } finally {
      clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController);
    }
    if (!musicStatusCurrent(run)) return;
    musicStatusRun = null;
    musicStatusResult = { ...result, http, elapsed: performance.now() - started, checkedAt: new Date().toISOString() };
    renderMusicStatus(); updateStationControl();
  }
  musicStatusCheck?.addEventListener("click", checkMusicStatus);

  // The explorer builds only allowlisted public archive GETs; it never sends the Admin bearer.
  const queryCatalog = Object.freeze([{"id":"music-bands","archive":"music","label":"Bands","path":"/api/music/bands/db","rows":"data","title":"band","filters":["region","status"],"sorts":["band","band_id","region","status","created_at","updated_at"],"tokens":[],"defaultSort":"band","defaultDir":"asc","fields":[["band_id","Band ID"],["region","Region"],["location","Location"],["state","State"],["status","Status"]]},{"id":"music-shows","archive":"music","label":"Shows","path":"/api/music/shows/db","rows":"data","title":"name","filters":["state","city","venue_id","venue","band"],"sorts":["show_id","name","date","venue_id","venue","city","state","created_at","updated_at"],"tokens":[],"defaultSort":"date","defaultDir":"desc","fields":[["show_id","Show ID"],["date","Event date"],["venue_id","Venue ID"],["venue","Venue"],["city","City"],["state","State"],["smug_sync_status","Snapshot status"],["smug_last_synced_at","Snapshot updated","timestamp"]]},{"id":"music-people","archive":"music","label":"People","path":"/api/music/people/db","rows":"data","title":"name","filters":["category","band","instrument","association"],"sorts":["person_id","name","category","created_at","updated_at"],"tokens":[],"defaultSort":"name","defaultDir":"asc","fields":[["person_id","Person ID"],["category","Category"]]},{"id":"music-venues","archive":"music","label":"Venues","path":"/api/music/venues/db","rows":"data","title":"venue","filters":["city","state","country","region","status"],"sorts":["venue_id","venue_key","venue","city","state","country","region","status","created_at","updated_at"],"tokens":[],"defaultSort":"venue","defaultDir":"asc","fields":[["venue_id","Venue ID"],["city","City"],["state","State"],["country","Country"],["region","Region"],["status","Status"],["latitude","Latitude"],["longitude","Longitude"]]},{"id":"wrestling-shows","archive":"wrestling","label":"Shows","path":"/api/wrestling/shows/db","rows":"data","title":"show_name","filters":["promotion","state","city","venue","venue_id","participant","winner","referee","person","tagged_person"],"sorts":["show_id","show_key","promotion","show_name","date","venue_id","venue","city","state","created_at","updated_at"],"tokens":[],"defaultSort":"date","defaultDir":"desc","fields":[["show_id","Show ID"],["show_key","Show key"],["promotion","Promotion"],["date","Event date"],["venue_id","Venue ID"],["venue","Venue"],["city","City"],["state","State"]]},{"id":"wrestling-people","archive":"wrestling","label":"People","path":"/api/wrestling/people/db","rows":"data","title":"name","filters":["category","team"],"sorts":["name_asc","name_desc","newest","oldest"],"tokens":["name_asc","name_desc","newest","oldest"],"defaultSort":"name_asc","defaultDir":"asc","fields":[["id","Person ID"],["slug","Slug"],["category","Category"],["event_count","Events"],["match_count","Matches"],["photo_count","Stored photos"],["photo_count_status","Photo count status"],["photo_count_source","Photo count source"]]},{"id":"wrestling-venues","archive":"wrestling","label":"Venues","path":"/api/wrestling/venues/db","rows":"items","title":"venue_name","filters":["city","state","country","region","venue_type","status"],"sorts":["name_asc","name_desc","city_asc","state_asc","name","venue_name","city","state"],"tokens":["name_asc","name_desc","city_asc","state_asc"],"defaultSort":"name_asc","defaultDir":"asc","fields":[["venue_id","Venue ID"],["city","City"],["state","State"],["country","Country"],["region","Region"],["venue_type","Venue type"],["status","Status"],["latitude","Latitude"],["longitude","Longitude"]]}].map(spec => Object.freeze({ ...spec,
    filters: Object.freeze(spec.filters), sorts: Object.freeze(spec.sorts), tokens: Object.freeze(spec.tokens),
    fields: Object.freeze(spec.fields.map(field => Object.freeze(field))) })));
  const queryPanel = host.querySelector("[data-admin-query-explorer]");
  const queryNodes = Object.fromEntries(["archive", "dataset", "type", "field", "value", "direction", "limit", "page", "run", "previous", "next", "state", "http", "time", "message", "path", "metadata", "checked", "records", "technical", "json"].map(key => [key, queryPanel?.querySelector(`[data-query-${key}]`)]));
  let queryGeneration = 0, queryRun = null;
  let queryResult = uncheckedQuery();
  function uncheckedQuery(message = "Choose a dataset and run a query.") {
    return { state: "Not Run", http: null, elapsed: null, checkedAt: null, message, snapshot: null, pagination: null, records: [], technical: null };
  }
  function queryAllowed() { return signalAllowed() && queryPanel && Object.values(queryNodes).every(Boolean); }
  function querySpec() { return queryCatalog.find(spec => spec.id === queryNodes.dataset?.value && spec.archive === queryNodes.archive?.value); }
  function queryLabel(value) { return ({ name_asc: "Name: ascending", name_desc: "Name: descending", city_asc: "City: ascending", state_asc: "State: ascending", newest: "Newest", oldest: "Oldest" })[value] || diagnosticLabel(value); }
  function queryOptions(select, values, selected) {
    select.replaceChildren();
    values.forEach(value => { const option = document.createElement("option"); option.value = value.value; option.textContent = value.label; select.appendChild(option); });
    select.value = selected;
  }
  function configureQuery(resetDataset = false) {
    if (!queryPanel || !Object.values(queryNodes).every(Boolean)) return;
    if (resetDataset) {
      const specs = queryCatalog.filter(spec => spec.archive === queryNodes.archive.value);
      queryOptions(queryNodes.dataset, specs.map(spec => ({ value: spec.id, label: spec.label })), specs[0]?.id || "");
    }
    const spec = querySpec();
    if (!spec) return;
    const type = queryNodes.type.value, fields = type === "filter" ? spec.filters : type === "sort" ? spec.sorts : [];
    queryOptions(queryNodes.field, fields.map(value => ({ value, label: queryLabel(value) })), type === "sort" ? spec.defaultSort : fields[0] || "");
    queryPanel.querySelector("[data-query-field-wrap]").hidden = !["filter", "sort"].includes(type);
    queryPanel.querySelector("[data-query-value-wrap]").hidden = !["search", "filter"].includes(type);
    queryPanel.querySelector("[data-query-value-wrap]").firstChild.textContent = type === "filter" ? "Filter value" : "Search text";
    queryNodes.direction.value = spec.defaultDir;
    queryNodes.value.value = "";
    queryNodes.page.value = "1";
    queryNodes.value.removeAttribute("aria-invalid");
    updateQueryDirection(); updateQueryControls();
  }
  function updateQueryDirection() {
    const spec = querySpec();
    if (!spec || !queryPanel) return;
    queryPanel.querySelector("[data-query-direction-wrap]").hidden = queryNodes.type.value !== "sort" || spec.tokens.includes(queryNodes.field.value);
  }
  function captureQuery() {
    const spec = querySpec(), type = queryNodes.type.value;
    if (!spec || !["search", "filter", "sort", "pagination"].includes(type)) throw new Error("Choose a supported dataset and test type.");
    const limitText = queryNodes.limit.value, pageText = queryNodes.page.value;
    if (!/^(1|5|10)$/.test(limitText) || !/^[1-9]\d{0,4}$/.test(pageText) || Number(pageText) > 10000) throw new Error("Choose a page size of 1, 5 or 10 and a page from 1 to 10000.");
    const limit = Number(limitText), page = Number(pageText), params = new URLSearchParams({ limit: String(limit), page: String(page) });
    if (type === "search" || type === "filter") {
      const value = queryNodes.value.value.trim();
      if (!value || value.length > 120 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error("Enter 1–120 characters without control characters.");
      if (bearer && value.toLowerCase().includes(bearer.toLowerCase())) throw new Error("Enter valid public query text.");
      try { encodeURIComponent(value); } catch { throw new Error("Enter valid text for this query."); }
      if (type === "filter" && !spec.filters.includes(queryNodes.field.value)) throw new Error("Choose a supported filter field.");
      params.set(type === "search" ? "search" : queryNodes.field.value, value);
    } else if (type === "sort") {
      const field = queryNodes.field.value;
      if (!spec.sorts.includes(field)) throw new Error("Choose a supported sort field.");
      params.set("sort", field);
      if (!spec.tokens.includes(field)) {
        if (!["asc", "desc"].includes(queryNodes.direction.value)) throw new Error("Choose a supported sort direction.");
        params.set("dir", queryNodes.direction.value);
      }
    }
    return Object.freeze({ id: spec.id, archive: spec.archive, label: spec.label, type, page, limit, path: `${spec.path}?${params.toString()}` });
  }
  function queryMatchesSnapshot() {
    try { return queryResult.snapshot?.path === captureQuery().path; } catch { return false; }
  }
  function updateQueryControls() {
    if (!queryPanel || !Object.values(queryNodes).every(Boolean)) return;
    const blocked = !queryAllowed() || signalBusy || monitorRun !== null || diagnosticsRun !== null || musicStatusRun !== null || queryRun !== null;
    ["archive", "dataset", "type", "field", "value", "direction", "limit", "page", "run"].forEach(key => { queryNodes[key].disabled = blocked; });
    queryNodes.run.setAttribute("aria-busy", String(queryRun !== null));
    const paging = queryResult.pagination, matches = queryMatchesSnapshot();
    queryNodes.previous.disabled = blocked || !matches || !paging?.hasPrevPage || paging.page <= 1;
    queryNodes.next.disabled = blocked || !matches || !paging?.hasNextPage || paging.page >= 10000;
  }
  function renderQuery() {
    if (!queryPanel || !Object.values(queryNodes).every(Boolean)) return;
    const result = queryResult, checking = result.state === "Loading";
    queryPanel.dataset.queryState = result.state;
    queryNodes.state.textContent = result.state;
    queryNodes.http.textContent = result.http === null ? "HTTP —" : `HTTP ${result.http}`;
    queryNodes.time.textContent = result.elapsed === null ? "Time —" : `Time ${Math.round(result.elapsed)} ms`;
    queryNodes.message.textContent = result.message;
    queryNodes.path.textContent = result.snapshot?.path || "No query has run.";
    queryNodes.metadata.textContent = result.pagination ? `Returned records: ${result.pagination.count} · Total: ${result.pagination.total} · Page: ${result.pagination.page} / ${result.pagination.totalPages}` : "Returned records: — · Total: — · Page: —";
    queryNodes.checked.textContent = result.checkedAt ? formatAdminDateTime(result.checkedAt) : "—";
    if (result.checkedAt) { queryNodes.checked.dateTime = result.checkedAt; queryNodes.checked.title = formatAdminDateTime(result.checkedAt); }
    else { queryNodes.checked.removeAttribute("datetime"); queryNodes.checked.removeAttribute("title"); }
    if (checking && queryNodes.technical.contains(document.activeElement)) document.activeElement.blur();
    queryNodes.technical.toggleAttribute("inert", checking);
    ["aria-busy", "aria-disabled"].forEach(attribute => { if (checking) queryNodes.technical.setAttribute(attribute, "true"); else queryNodes.technical.removeAttribute(attribute); });
    const summary = queryNodes.technical.querySelector("summary");
    if (checking) { summary.setAttribute("tabindex", "-1"); summary.setAttribute("aria-disabled", "true"); }
    else { summary.removeAttribute("tabindex"); summary.removeAttribute("aria-disabled"); }
    queryNodes.json.textContent = result.technical || "No response available.";
    queryNodes.records.replaceChildren();
    result.records.forEach(record => {
      const article = document.createElement("article"), title = document.createElement("h4"), facts = document.createElement("dl");
      article.className = "admin-query__record"; title.textContent = record.title;
      record.facts.forEach(([label, value]) => { const term = document.createElement("dt"), detail = document.createElement("dd"); term.textContent = label; detail.textContent = value; facts.append(term, detail); });
      article.append(title, facts); queryNodes.records.appendChild(article);
    });
    updateQueryControls();
  }
  function cancelQuery() {
    queryGeneration += 1;
    const run = queryRun; queryRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      queryResult = { ...uncheckedQuery("Query canceled before verification."), state: "Canceled", snapshot: run.snapshot }; renderQuery();
    }
    updateStationControl();
  }
  function resetQueryExplorer() { cancelQuery(); queryResult = uncheckedQuery(); renderQuery(); }
  function queryCurrent(run) {
    if (queryRun !== run || run.generation !== queryGeneration) return false;
    if (!queryAllowed()) { cancelQuery(); prepareStationEntry(); return false; }
    try { if (captureQuery().path !== run.snapshot.path) { cancelQuery(); return false; } }
    catch { cancelQuery(); return false; }
    return true;
  }
  function validateQueryPayload(data, snapshot, spec) {
    const routes = spec.id === "wrestling-people" ? [spec.path, "/api/wrestling/people"] : [spec.path];
    if (!diagnosticObject(data) || data.ok !== true || !routes.includes(data.route) || !Array.isArray(data[spec.rows]) || data[spec.rows].length > snapshot.limit ||
        !data[spec.rows].every(diagnosticObject) || !diagnosticCount(data.count) || data.count !== data[spec.rows].length ||
        !diagnosticCount(data.total) || data.total < data.count || data.page !== snapshot.page || data.limit !== snapshot.limit ||
        !diagnosticCount(data.totalPages) || data.totalPages !== Math.ceil(data.total / data.limit)) return null;
    const paging = data.meta?.pagination;
    if (!diagnosticObject(paging) || ["page", "limit", "count", "total", "totalPages"].some(key => paging[key] !== data[key]) ||
        typeof paging.hasNextPage !== "boolean" || typeof paging.hasPrevPage !== "boolean" ||
        paging.hasNextPage !== (data.page < data.totalPages) || paging.hasPrevPage !== (data.page > 1) ||
        data.hasNextPage !== undefined && data.hasNextPage !== paging.hasNextPage || data.hasPrevPage !== undefined && data.hasPrevPage !== paging.hasPrevPage) return null;
    return { page: data.page, limit: data.limit, count: data.count, total: data.total, totalPages: data.totalPages, hasNextPage: paging.hasNextPage, hasPrevPage: paging.hasPrevPage };
  }
  function queryRecords(spec, rows) {
    return rows.map((record, index) => {
      const titleValue = record[spec.title];
      let unsupported = titleValue !== undefined && titleValue !== null && !["string", "number"].includes(typeof titleValue);
      const title = typeof titleValue === "string" && titleValue.trim() || typeof titleValue === "number" && Number.isFinite(titleValue) ? String(titleValue) : `${spec.label} record ${index + 1}`;
      const facts = [];
      spec.fields.forEach(([field, label, type]) => {
        const value = record[field];
        if (value === undefined) return;
        if (value === null || value === "") facts.push([label, "Not recorded"]);
        else if (type === "timestamp") { const formatted = formatAdminDateTime(value, "Unavailable"); if (formatted === "Unavailable") unsupported = true; facts.push([label, formatted]); }
        else if (typeof value === "string" || typeof value === "number" && Number.isFinite(value)) facts.push([label, String(value)]);
        else { unsupported = true; facts.push([label, "Unsupported value omitted"]); }
      });
      const relationshipText = (items, render) => {
        if (!Array.isArray(items)) { if (items !== undefined && items !== null) unsupported = true; return null; }
        if (items.length === 0) return null;
        const rendered = items.slice(0, 4).map(render); if (rendered.some(value => value === null)) unsupported = true;
        const values = rendered.filter(Boolean);
        return values.length ? values.join(" · ") + (items.length > 4 ? " · Additional relationships not shown" : "") : null;
      };
      if (spec.id === "music-people" || spec.id === "music-shows") {
        const bands = relationshipText(record.bands, item => diagnosticObject(item) && typeof item.band === "string" ?
          item.band + (spec.id === "music-people" && typeof item.instrument === "string" && item.instrument ? ` (${item.instrument})` : "") : null);
        if (bands) facts.push(["Bands", bands]);
      }
      if (spec.id === "music-people") {
        const associations = relationshipText(record.associations, item => typeof item === "string" ? item : null);
        if (associations) facts.push(["Associations", associations]);
      }
      if (spec.id === "wrestling-people") {
        const teams = relationshipText(record.teams, item => typeof item === "string" ? item : null);
        if (teams) facts.push(["Teams", teams]);
      }
      return { title, facts, unsupported };
    });
  }
  function scrubQueryResponse(input) {
    let nodes = 0, characters = 0, omitted = false, redacted = false;
    const credentialKey = key => {
      const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      return normalized === "sig" || /oauth|consumerkey|consumersecret|accesskey|signature|auth|cookie|token|session|password|secret|apikey|credential|privatekey/.test(normalized);
    };
    const text = value => {
      const context = value.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (/oauth|consumerkey|consumersecret|accesskey|signature/.test(context)) { redacted = true; return "[REDACTED: provider credential context]"; }
      value = value.replace(/(?:https?:\/\/|\/\/)[^\s<>"']+|[^\s<>"']*\?[^\s<>"']+/gi, candidate => {
        try {
          const url = new URL(candidate, "https://query.invalid/");
          if (url.username || url.password || [...url.searchParams.keys()].some(credentialKey)) { redacted = true; return "[REDACTED URL]"; }
          return candidate;
        } catch { omitted = true; return "[OMITTED URL]"; }
      });
      // Whole-string omission never leaves a truncated credential fragment for the shared redactor.
      if (value.length > 1024 || characters + value.length > 36000) { omitted = true; return "[OMITTED: string safety limit]"; }
      characters += value.length;
      return value;
    };
    const visit = (value, depth) => {
      if (++nodes > 2500 || depth > 8) { omitted = true; return "[OMITTED: safety limit]"; }
      if (typeof value === "string") return text(value);
      if (value === null || typeof value === "boolean" || typeof value === "number") return value;
      if (Array.isArray(value)) {
        const result = value.slice(0, 100).map(item => visit(item, depth + 1));
        if (value.length > 100) { omitted = true; result.push("[OMITTED: item limit]"); }
        return result;
      }
      if (!diagnosticObject(value)) { omitted = true; return "[OMITTED: unsupported value]"; }
      const result = Object.create(null), keys = Object.keys(value);
      keys.slice(0, 100).forEach(key => {
        if (key.length > 128 || /[\u0000-\u001f\u007f]/.test(key) || ["__proto__", "constructor", "prototype"].includes(key)) { omitted = true; return; }
        if (credentialKey(key)) { result[key] = "[REDACTED]"; redacted = true; }
        else result[key] = visit(value[key], depth + 1);
      });
      if (keys.length > 100) { omitted = true; result["[OMITTED]"] = "Object safety limit"; }
      return result;
    };
    return { data: visit(input, 0), omitted, redacted };
  }
  function safeQueryCards(spec, rows) {
    let partial = false;
    const projections = rows.map(record => {
      const projection = Object.create(null), relationshipKeys = [], more = [];
      const scalar = value => {
        if (value === null || typeof value === "string" || typeof value === "number" && Number.isFinite(value)) return value;
        partial = true; return "[Unsupported value omitted]";
      };
      [spec.title, ...spec.fields.map(field => field[0])].forEach(key => { if (record[key] !== undefined) projection[key] = scalar(record[key]); });
      if (spec.id === "music-people" || spec.id === "music-shows") relationshipKeys.push("bands");
      if (spec.id === "music-people") relationshipKeys.push("associations");
      if (spec.id === "wrestling-people") relationshipKeys.push("teams");
      relationshipKeys.forEach(key => {
        if (record[key] === undefined || record[key] === null) return;
        if (!Array.isArray(record[key])) { partial = true; return; }
        if (record[key].length > 4) more.push(key);
        projection[key] = record[key].slice(0, 4).map(item => {
          if (key !== "bands") return scalar(item);
          if (!diagnosticObject(item)) { partial = true; return null; }
          const band = Object.create(null);
          if (item.band !== undefined) band.band = scalar(item.band);
          if (spec.id === "music-people" && item.instrument !== undefined) band.instrument = scalar(item.instrument);
          return band;
        });
      });
      const scrubbed = scrubQueryResponse(projection), safe = sanitizeDiagnosticResponse(scrubbed.data, bearer);
      partial ||= scrubbed.omitted || scrubbed.redacted || safe.omitted || safe.unverified;
      const data = diagnosticObject(safe.data) ? safe.data : Object.create(null);
      if (!diagnosticObject(safe.data)) partial = true;
      // Only already-scrubbed text can be shortened for a compact card.
      const shorten = value => {
        if (typeof value === "string") {
          if (value.length > 240) { partial = true; return value.slice(0, 240) + " [Preview shortened]"; }
          return value;
        }
        if (Array.isArray(value)) return value.map(shorten);
        if (diagnosticObject(value)) { const result = Object.create(null); Object.keys(value).forEach(key => { result[key] = shorten(value[key]); }); return result; }
        return value;
      };
      return { data: shorten(data), more };
    });
    const records = queryRecords(spec, projections.map(item => item.data));
    records.forEach((record, index) => {
      if (projections[index].more.length) record.facts.push(["Relationships", "Additional supplied relationships not shown."]);
      partial ||= record.unsupported;
    });
    return { records, partial };
  }
  async function runQuery(page = null) {
    if (queryRun || signalBusy || monitorRun || diagnosticsRun || musicStatusRun) return;
    if (!prepareStationEntry() || !queryAllowed()) return;
    if (page !== null) {
      if (!queryMatchesSnapshot() || !queryResult.pagination || !Number.isSafeInteger(page) || page < 1 || page > 10000 ||
          page === queryResult.pagination.page - 1 && !queryResult.pagination.hasPrevPage || page === queryResult.pagination.page + 1 && !queryResult.pagination.hasNextPage || Math.abs(page - queryResult.pagination.page) !== 1) return;
      queryNodes.page.value = String(page);
    }
    let snapshot;
    try { snapshot = captureQuery(); }
    catch (error) { queryResult = { ...uncheckedQuery(error.message), state: "Invalid" }; renderQuery(); return; }
    const spec = queryCatalog.find(item => item.id === snapshot.id);
    queryNodes.technical.open = false;
    const run = { generation: ++queryGeneration, snapshot, controllers: new Set(), readers: new Set(), timers: new Set() };
    const ownController = new AbortController(); run.controllers.add(ownController); queryRun = run;
    queryResult = { ...uncheckedQuery("Loading this public archive query…"), state: "Loading", snapshot }; renderQuery(); updateStationControl();
    const started = performance.now(); let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000); run.timers.add(timer);
    let result = { ...uncheckedQuery("The query could not be verified."), state: "Unavailable", snapshot };
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${snapshot.path}`, {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      http = response.status;
      const parsed = await boundedEndpointJson(response, run, ownController);
      if (parsed.unavailable) result.message = "Response exceeds the 128 KiB safety limit.";
      else if (parsed.unsupported) { result.message = "This browser cannot safely read a bounded response."; ownController.abort(); }
      else if (parsed.invalid) { result.state = "Error"; result.message = response.ok ? "The response was not valid JSON." : `HTTP ${http}: the archive query failed.`; ownController.abort(); }
      else {
        const paging = response.ok ? validateQueryPayload(parsed.data, snapshot, spec) : null;
        const previews = paging ? safeQueryCards(spec, parsed.data[spec.rows]) : null;
        const scrubbed = scrubQueryResponse(parsed.data);
        const safe = sanitizeDiagnosticResponse(scrubbed.data, bearer); result.technical = safe.text;
        safe.omitted ||= scrubbed.omitted;
        if (!response.ok) { result.state = "Error"; result.message = `HTTP ${http}: the archive query failed.`; }
        else if (!paging) { result.state = "Error"; result.message = "The archive response contract was not verified."; }
        else {
          const warnings = Array.isArray(parsed.data.meta?.warnings) && parsed.data.meta.warnings.length > 0 || Array.isArray(parsed.data.warnings) && parsed.data.warnings.length > 0;
          const records = previews.records;
          const limited = safe.omitted || safe.unverified || scrubbed.redacted || previews.partial || warnings;
          result = { ...result, state: limited ? "Partial" : paging.count === 0 ? "Empty" : "Results", pagination: paging,
            records, message: limited ? "Results are limited or include backend warnings. Review the redacted response." : paging.count === 0 ? "No records matched this query." : "Public archive results verified." };
        }
      }
    } catch {
      if (timedOut) result.message = "The query exceeded 15 seconds.";
      else if (!ownController.signal.aborted && http !== null) { result.state = "Error"; result.message = "The response did not match the archive format."; }
    } finally {
      clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController);
    }
    if (!queryCurrent(run)) return;
    queryRun = null;
    queryResult = { ...result, http, elapsed: performance.now() - started, checkedAt: new Date().toISOString() }; renderQuery(); updateStationControl();
  }
  const cancelEditedQuery = () => { if (queryRun) cancelQuery(); };
  queryNodes.archive?.addEventListener("change", () => { cancelEditedQuery(); configureQuery(true); queryResult = uncheckedQuery(); renderQuery(); });
  queryNodes.dataset?.addEventListener("change", () => { cancelEditedQuery(); configureQuery(); queryResult = uncheckedQuery(); renderQuery(); });
  queryNodes.type?.addEventListener("change", () => { cancelEditedQuery(); configureQuery(); });
  queryNodes.field?.addEventListener("change", () => {
    cancelEditedQuery();
    queryNodes.page.value = "1";
    if (queryNodes.type.value === "filter") queryNodes.value.value = "";
    updateQueryDirection(); updateQueryControls();
  });
  ["value", "direction", "limit"].forEach(key => queryNodes[key]?.addEventListener("input", () => { cancelEditedQuery(); queryNodes.page.value = "1"; updateQueryControls(); }));
  queryNodes.page?.addEventListener("input", () => { cancelEditedQuery(); updateQueryControls(); });
  ["value", "page"].forEach(key => queryNodes[key]?.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing || queryNodes[key].disabled || !queryAllowed()) return;
    event.preventDefault(); runQuery();
  }));
  queryNodes.run?.addEventListener("click", () => runQuery());
  queryNodes.previous?.addEventListener("click", () => runQuery(queryResult.pagination?.page - 1));
  queryNodes.next?.addEventListener("click", () => runQuery(queryResult.pagination?.page + 1));
  configureQuery(true); renderQuery();


  // Database Overview uses five fixed public read-only sources; response timestamps are not data updates.
  const databaseMetricCatalog = Object.freeze([
    { id: "music-bands", name: "Bands" }, { id: "music-shows", name: "Shows" },
    { id: "music-people", name: "People" }, { id: "music-venues", name: "Venues" },
    { id: "wrestling-shows", name: "Shows" }, { id: "wrestling-people", name: "People" }, { id: "wrestling-venues", name: "Venues" }
  ].map(item => Object.freeze(item)));
  const databaseSources = Object.freeze([
    { id: "connection", path: "/health/db", metrics: [] },
    { id: "music", path: "/api/music/telemetry", metrics: ["music-bands", "music-shows", "music-people", "music-venues"] },
    { id: "wrestling-shows", path: "/api/wrestling/shows/db?limit=1&page=1", metrics: ["wrestling-shows"] },
    { id: "wrestling-people", path: "/api/wrestling/people/db?limit=1&page=1", metrics: ["wrestling-people"] },
    { id: "wrestling-venues", path: "/api/wrestling/venues/db?limit=1&page=1", metrics: ["wrestling-venues"] }
  ].map(item => Object.freeze({ ...item, metrics: Object.freeze(item.metrics) })));
  const databaseOverview = databasePanel?.querySelector("[data-admin-database-overview]");
  const databaseRefresh = databasePanel?.querySelector("[data-database-refresh]");
  const databaseMessage = databasePanel?.querySelector("[data-database-message]");
  const databaseChecked = databasePanel?.querySelector("[data-database-checked]");
  const databaseConnectionNode = databasePanel?.querySelector("[data-database-connection]");
  const databaseVerified = databasePanel?.querySelector("[data-database-verified]");
  const databaseConnectionNote = databasePanel?.querySelector("[data-database-connection-note]");
  const databaseRows = new Map(databaseMetricCatalog.map(item => [item.id, databasePanel?.querySelector(`[data-database-metric="${item.id}"]`)]));
  const databaseMetrics = new Map(databaseMetricCatalog.map(item => [item.id, emptyDatabaseMetric()]));
  let databaseGeneration = 0, databaseRun = null, databaseAutoAttempted = false;
  let databaseLastChecked = null, databaseLastVerified = null, databaseConnection = "Not Checked";
  let databaseConnectionReason = "No connection check has run.";
  function emptyDatabaseMetric() { return { count: null, state: "Not Checked", reason: "No count check has run.", checkedAt: null }; }
  function databaseAllowed() {
    return canEnterStation() && stage.dataset.adminView === "database" && databasePanel && !databasePanel.hidden && !databasePanel.hasAttribute("inert") &&
      databaseOverview && databaseRefresh && databaseMessage && databaseChecked && databaseConnectionNode && databaseVerified && databaseConnectionNote &&
      [...databaseRows.values()].every(Boolean);
  }
  function updateDatabaseControl() {
    if (databaseRefresh) { databaseRefresh.disabled = !databaseAllowed() || databaseRun !== null; databaseRefresh.setAttribute("aria-busy", String(databaseRun !== null)); }
  }
  function databaseTime(node, value) {
    if (!node) return;
    node.textContent = value ? formatAdminDateTime(value) : "—";
    if (value) { node.dateTime = value; node.title = formatAdminDateTime(value); }
    else { node.removeAttribute("datetime"); node.removeAttribute("title"); }
  }
  function renderDatabaseMetric(id) {
    const row = databaseRows.get(id), result = databaseMetrics.get(id);
    if (!row || !result) return;
    row.dataset.databaseState = result.state;
    row.querySelector("[data-database-count]").textContent = result.count === null ? "—" : String(result.count);
    row.querySelector("[data-database-metric-state]").textContent = result.state;
    row.querySelector("[data-database-metric-note]").textContent = result.reason;
    if (result.checkedAt) row.setAttribute("aria-description", `Last count check: ${formatAdminDateTime(result.checkedAt)}. ${result.reason}`);
    else row.removeAttribute("aria-description");
  }
  function renderDatabaseConnection() {
    if (databaseConnectionNode) databaseConnectionNode.textContent = databaseConnection;
    if (databaseConnectionNote) databaseConnectionNote.textContent = databaseConnectionReason;
    databaseTime(databaseVerified, databaseLastVerified);
  }
  function cancelDatabaseOverview() {
    databaseGeneration += 1;
    const run = databaseRun; databaseRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      databaseMetrics.forEach((result, id) => {
        if (["Checking", "Refreshing"].includes(result.state)) {
          databaseMetrics.set(id, { ...result, state: result.count === null ? "Canceled" : "Stale", reason: result.count === null ? "Count check canceled." : "Previous count; refresh canceled." });
          renderDatabaseMetric(id);
        }
      });
      if (databaseConnection === "Checking") { databaseConnection = "Unavailable"; databaseConnectionReason = "Connection check canceled."; renderDatabaseConnection(); }
      if (databaseMessage) databaseMessage.textContent = "Overview refresh canceled. Refresh to try again.";
    }
    updateDatabaseControl();
  }
  function resetDatabaseOverview() {
    cancelDatabaseOverview(); databaseAutoAttempted = false;
    databaseLastChecked = null; databaseLastVerified = null; databaseConnection = "Not Checked"; databaseConnectionReason = "No connection check has run.";
    databaseMetricCatalog.forEach(item => { databaseMetrics.set(item.id, emptyDatabaseMetric()); renderDatabaseMetric(item.id); });
    if (databaseOverview) databaseOverview.open = false;
    if (databaseMessage) databaseMessage.textContent = "Expand the overview to check its data.";
    databaseTime(databaseChecked, null); renderDatabaseConnection();
  }
  function databaseCurrent(run) {
    if (databaseRun !== run || run.generation !== databaseGeneration) return false;
    if (!databaseAllowed()) { cancelDatabaseOverview(); prepareStationEntry(); return false; }
    return true;
  }
  function interpretDatabaseSource(source, data) {
    if (!diagnosticObject(data) || data.ok !== true) return null;
    if (source.id === "connection") return data.database === "connected" && parseAdminTimestamp(data.time) ? { connected: true, counts: {} } : null;
    if (source.id === "music") {
      if (data.route !== "/api/music/telemetry" || !["live", "partial", "unavailable"].includes(data.status) || !diagnosticObject(data.totals)) return null;
      const counts = Object.create(null);
      source.metrics.forEach(id => { const value = data.totals[id.slice(6)]; counts[id] = diagnosticCount(value) ? value : null; });
      return { counts };
    }
    const spec = queryCatalog.find(item => item.id === source.id);
    const paging = spec && validateQueryPayload(data, { page: 1, limit: 1 }, spec);
    return paging ? { counts: { [source.id]: paging.total } } : null;
  }
  async function checkDatabaseSource(source, run) {
    const ownController = new AbortController(); run.controllers.add(ownController);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000); run.timers.add(timer);
    let result = null, reason = "The source could not be verified.", failureState = "Unavailable", http = null;
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${source.path}`, {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      http = response.status;
      if (!response.ok) { failureState = "Error"; reason = `HTTP ${response.status}: source unavailable.`; try { await response.body?.cancel(); } catch {} }
      else {
        const parsed = await boundedEndpointJson(response, run, ownController);
        if (parsed.unavailable) reason = "Response exceeds the 128 KiB limit.";
        else if (parsed.unsupported) { reason = "Bounded responses are unavailable in this browser."; ownController.abort(); }
        else if (parsed.invalid) { failureState = "Error"; reason = "The source response was not valid JSON."; ownController.abort(); }
        else { result = interpretDatabaseSource(source, parsed.data); if (!result) { failureState = "Error"; reason = "The source contract was not verified."; } }
      }
    } catch {
      if (timedOut) reason = "The source request exceeded 15 seconds.";
      else if (http !== null && !ownController.signal.aborted) { failureState = "Error"; reason = "The source contract was not verified."; }
    }
    finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController); }
    return { result, reason, failureState, checkedAt: new Date().toISOString() };
  }
  function applyDatabaseSource(source, outcome) {
    if (source.id === "connection") {
      databaseConnection = outcome.result?.connected ? "Connected" : outcome.failureState || "Unavailable";
      if (outcome.result?.connected) databaseLastVerified = outcome.checkedAt;
      databaseConnectionReason = outcome.result?.connected ? "Database connection verified." : outcome.reason;
      renderDatabaseConnection();
    }
    source.metrics.forEach(id => {
      const previous = databaseMetrics.get(id), count = outcome.result?.counts[id];
      const verified = diagnosticCount(count);
      databaseMetrics.set(id, { count: verified ? count : previous.count, checkedAt: outcome.checkedAt,
        state: verified ? "Verified" : previous.count === null ? outcome.failureState || "Unavailable" : "Stale",
        reason: verified ? "Stored collection count." : previous.count !== null ? "Previous count; latest check failed." : outcome.result ? "This count is unavailable." : outcome.reason });
      renderDatabaseMetric(id);
    });
  }
  async function refreshDatabaseOverview() {
    if (databaseRun) return;
    if (!prepareStationEntry() || !databaseAllowed()) return;
    databaseAutoAttempted = true;
    const run = { generation: ++databaseGeneration, cursor: 0, completed: 0, controllers: new Set(), readers: new Set(), timers: new Set() };
    databaseRun = run;
    databaseMetrics.forEach((result, id) => { databaseMetrics.set(id, { ...result, state: result.count === null ? "Checking" : "Refreshing", reason: result.count === null ? "Checking stored count…" : "Previous count; refreshing…" }); renderDatabaseMetric(id); });
    databaseConnection = "Checking"; databaseConnectionReason = "Checking database connection…"; renderDatabaseConnection();
    databaseMessage.textContent = "Checking 0 of 5 sources…"; updateDatabaseControl();
    async function worker() {
      while (run.cursor < databaseSources.length && databaseCurrent(run)) {
        const source = databaseSources[run.cursor++], outcome = await checkDatabaseSource(source, run);
        if (!databaseCurrent(run)) return;
        applyDatabaseSource(source, outcome); run.completed += 1;
        databaseMessage.textContent = `Checking ${run.completed} of 5 sources…`;
      }
    }
    await Promise.all(Array.from({ length: 2 }, worker));
    if (!databaseCurrent(run)) return;
    databaseRun = null; databaseLastChecked = new Date().toISOString(); databaseTime(databaseChecked, databaseLastChecked);
    const incomplete = databaseConnection !== "Connected" || [...databaseMetrics.values()].some(result => result.state !== "Verified");
    databaseMessage.textContent = incomplete ? "Overview checked. Some data is unavailable or stale." : "Database overview checked.";
    updateDatabaseControl();
  }
  databaseOverview?.addEventListener("toggle", () => { if (databaseOverview.open && !databaseAutoAttempted) refreshDatabaseOverview(); });
  databaseRefresh?.addEventListener("click", refreshDatabaseOverview);


  // Records use fixed public collections and independent safe per-record detail budgets.
  const recordsCatalog = Object.freeze([{"id":"music-bands","archive":"music","label":"Bands","path":"/api/music/bands/db","rows":"data","route":"/api/music/bands/db","source":"PostgreSQL:music_bands","name":"band","ids":["band_id"],"secondary":["region","location","status"],"relationships":[["personnel.members","People · current members","People"],["personnel.past_members","People · past members","People"]],"timestamps":[]},{"id":"music-shows","archive":"music","label":"Shows","path":"/api/music/shows/db","rows":"data","route":"/api/music/shows/db","source":"PostgreSQL:music_shows","name":"name","ids":["show_id"],"secondary":["date","venue"],"relationships":[["bands","Bands · supplied lineup","Bands"],["venue_id","Venue identifier","Venues"],["venue","Venue name","Venues"],["venue_details","Venue details","Venues"],["smug_albums","Stored album associations","Albums"]],"timestamps":["smug_last_synced_at"]},{"id":"music-people","archive":"music","label":"People","path":"/api/music/people/db","rows":"data","route":"/api/music/people/db","source":{"type":"postgres","table":"music_people"},"name":"name","ids":["person_id"],"secondary":["category"],"relationships":[["bands","Bands · supplied names and instruments","Bands"],["associations","Associations · supplied names","Associations"]],"timestamps":["first_seen","latest_seen","stats.first_seen","stats.latest_seen"]},{"id":"music-venues","archive":"music","label":"Venues","path":"/api/music/venues/db","rows":"data","route":"/api/music/venues/db","source":{"type":"postgres","table":"music_venues"},"name":"venue","ids":["venue_id"],"secondary":["city","state","country"],"relationships":[],"timestamps":[]},{"id":"wrestling-shows","archive":"wrestling","label":"Shows","path":"/api/wrestling/shows/db","rows":"data","route":"/api/wrestling/shows/db","source":"PostgreSQL:wrestling_shows","name":"show_name","ids":["show_key","show_id"],"secondary":["promotion","date","venue"],"relationships":[["matches","Matches · supplied roles and names","Matches"],["venue_id","Venue identifier","Venues"],["venue","Venue name","Venues"],["venue_details","Venue details","Venues"]],"timestamps":[]},{"id":"wrestling-people","archive":"wrestling","label":"People","path":"/api/wrestling/people/db","rows":"data","route":"/api/wrestling/people","source":"db","type":"wrestling_people","name":"name","ids":["id","slug"],"secondary":["category"],"relationships":[["teams","Teams · supplied names","Teams"]],"timestamps":[]},{"id":"wrestling-venues","archive":"wrestling","label":"Venues","path":"/api/wrestling/venues/db","rows":"items","route":"/api/wrestling/venues/db","source":"db","type":"venues","section":"wrestling","name":"venue_name","ids":["venue_id"],"secondary":["city","state","venue_type"],"relationships":[],"timestamps":[]}].map(spec => Object.freeze({ ...spec,
    source: diagnosticObject(spec.source) ? Object.freeze(spec.source) : spec.source,
    ids: Object.freeze(spec.ids), secondary: Object.freeze(spec.secondary),
    relationships: Object.freeze(spec.relationships.map(item => Object.freeze(item))), timestamps: Object.freeze(spec.timestamps) })));
  const recordsExplorer = databasePanel?.querySelector("[data-admin-records-explorer]");
  const recordsNodes = Object.fromEntries(["archive", "collection", "search", "search-run", "clear", "previous", "next", "state", "http", "time", "message", "path", "metadata", "list"].map(key => [key, recordsExplorer?.querySelector(`[data-records-${key}]`)]));
  let recordsGeneration = 0, recordsRun = null, recordsAutoAttempted = false, recordsNeedsLoad = false;
  let recordsResult = emptyRecords();
  function emptyRecords(message = "Expand Records Explorer to load the first page.") {
    return { state: "Not Loaded", message, snapshot: null, pagination: null, http: null, elapsed: null, entries: [] };
  }
  function recordsAllowed() {
    return canEnterStation() && stage.dataset.adminView === "database" && databasePanel && !databasePanel.hidden && !databasePanel.hasAttribute("inert") &&
      recordsExplorer && Object.values(recordsNodes).every(Boolean);
  }
  function selectedRecordsSpec() { return recordsCatalog.find(spec => spec.id === recordsNodes.collection?.value && spec.archive === recordsNodes.archive?.value); }
  function recordsSnapshot(spec, search, page) {
    if (!spec || !recordsCatalog.includes(spec) || typeof search !== "string" || search.length > 120 || /[\u0000-\u001f\u007f]/.test(search) || !Number.isSafeInteger(page) || page < 1 || page > 10000) return null;
    try { encodeURIComponent(search); } catch { return null; }
    if (bearer && search.toLowerCase().includes(bearer.toLowerCase())) return null;
    const params = new URLSearchParams({ limit: "10", page: String(page) });
    if (search) params.set("search", search);
    return Object.freeze({ id: spec.id, search, page, path: `${spec.path}?${params.toString()}` });
  }
  function recordsMatchSnapshot() { return recordsResult.snapshot?.id === selectedRecordsSpec()?.id && recordsResult.snapshot.search === recordsNodes.search?.value.trim(); }
  function updateRecordsControl() {
    if (!recordsExplorer || !Object.values(recordsNodes).every(Boolean)) return;
    const unavailable = !recordsAllowed(), loading = recordsRun !== null;
    recordsNodes.archive.disabled = unavailable;
    recordsNodes.collection.disabled = unavailable;
    ["search", "search-run", "clear"].forEach(key => { recordsNodes[key].disabled = unavailable || loading; });
    recordsNodes["search-run"].setAttribute("aria-busy", String(loading));
    const paging = recordsResult.pagination, matches = recordsMatchSnapshot();
    recordsNodes.previous.disabled = unavailable || loading || !matches || !paging?.hasPrevPage;
    recordsNodes.next.disabled = unavailable || loading || !matches || !paging?.hasNextPage || paging.page >= 10000;
  }
  function configureRecordsCollection() {
    if (!recordsNodes.collection || !recordsNodes.archive) return;
    recordsNodes.collection.replaceChildren();
    recordsCatalog.filter(spec => spec.archive === recordsNodes.archive.value).forEach(spec => { const option = document.createElement("option"); option.value = spec.id; option.textContent = spec.label; recordsNodes.collection.appendChild(option); });
  }
  function recordsScalar(value) {
    if (value === undefined) return "Not present";
    if (value === null) return "NULL";
    if (value === "") return "Empty text";
    if (["string", "number", "boolean"].includes(typeof value)) return String(value);
    return "Structured value";
  }
  function recordsValueNode(value, spec, path) {
    if (value === null || typeof value !== "object") {
      if (typeof value === "string" && spec.timestamps.includes(path) && parseAdminTimestamp(value)) {
        const time = document.createElement("time"); time.dateTime = value; time.textContent = formatAdminDateTime(value); return time;
      }
      const text = document.createElement("span"); text.textContent = recordsScalar(value); return text;
    }
    const array = Array.isArray(value), keys = array ? value : Object.keys(value);
    if (keys.length === 0) { const text = document.createElement("span"); text.textContent = array ? "Empty array" : "Empty object"; return text; }
    const details = document.createElement("details"), summary = document.createElement("summary"), body = document.createElement("div");
    details.className = "admin-records__nested"; body.className = "admin-records__nested-body";
    summary.textContent = array ? "Array values" : "Object fields"; details.append(summary, body);
    let built = false;
    details.addEventListener("toggle", () => {
      if (!details.open || built) return; built = true;
      if (array) {
        const list = document.createElement("ol"); list.className = "admin-records__array";
        value.forEach((item, index) => { const row = document.createElement("li"); row.appendChild(recordsValueNode(item, spec, `${path}.${index}`)); list.appendChild(row); }); body.appendChild(list);
      } else body.appendChild(recordsFieldList(value, spec, path));
    });
    return details;
  }
  function recordsFieldList(data, spec, prefix = "") {
    const list = document.createElement("dl"); list.className = "admin-records__fields";
    Object.keys(data).forEach(key => {
      const field = document.createElement("div"), term = document.createElement("dt"), detail = document.createElement("dd"); field.className = "admin-records__field";
      term.textContent = key; detail.appendChild(recordsValueNode(data[key], spec, prefix ? `${prefix}.${key}` : key)); field.append(term, detail); list.appendChild(field);
    });
    return list;
  }
  function recordsPath(data, path) {
    let value = data;
    for (const key of path.split(".")) { if (!diagnosticObject(value) || !Object.prototype.hasOwnProperty.call(value, key)) return undefined; value = value[key]; }
    return value;
  }
  function recordsDisclosure(label, hook, fill) {
    const view = document.createElement("details"), summary = document.createElement("summary"), body = document.createElement("div");
    view.className = "admin-records__disclosure"; view.setAttribute(hook, ""); summary.textContent = label; view.append(summary, body);
    let built = false;
    view.addEventListener("toggle", () => { if (view.open && !built) { built = true; fill(body); } });
    return view;
  }
  function buildRecordBody(container, entry, spec) {
    if (entry.incomplete) { const notice = document.createElement("p"); notice.className = "admin-records__notice"; notice.textContent = entry.incompleteReason; container.appendChild(notice); }
    if (entry.omitted || entry.redacted) { const notice = document.createElement("p"); notice.className = "admin-records__notice"; notice.textContent = entry.omitted ? "Some fields were omitted by safety limits. Omission markers identify incomplete content; sensitive values are redacted." : "Sensitive values are redacted."; container.appendChild(notice); }
    container.appendChild(recordsDisclosure("Record Information", "data-records-information", body => {
      if (entry.data && Object.keys(entry.data).length) body.appendChild(recordsFieldList(entry.data, spec));
      else if (entry.data) { const message = document.createElement("p"); message.textContent = "No record fields were supplied."; body.appendChild(message); }
      else { const message = document.createElement("p"); message.textContent = "Record fields exceeded the safe display limit. The safe summary remains available."; body.appendChild(message); }
      if (spec.id === "wrestling-people" && entry.data?.photo_count_status === "unavailable") { const message = document.createElement("p"); message.className = "admin-records__notice"; message.textContent = "photo_count is not verified while photo_count_status is unavailable."; body.prepend(message); }
    }));
    container.appendChild(recordsDisclosure("Relationships", "data-records-relationships", body => {
      if (spec.relationships.length === 0) { const message = document.createElement("p"); message.textContent = "Related records are not provided by this response."; body.appendChild(message); return; }
      const groups = new Map();
      spec.relationships.forEach(relationship => { const group = relationship[2]; if (!groups.has(group)) groups.set(group, []); groups.get(group).push(relationship); });
      groups.forEach((relationships, group) => {
        const view = recordsDisclosure(group, "data-records-relationship-group", groupBody => {
          const list = document.createElement("dl"); list.className = "admin-records__fields";
          relationships.forEach(([path, label]) => {
            const field = document.createElement("div"), term = document.createElement("dt"), detail = document.createElement("dd"); field.className = "admin-records__field";
            term.textContent = `${label} · ${path}`;
            const value = entry.data ? recordsPath(entry.data, path) : undefined;
            if (value === undefined) detail.textContent = entry.omitted ? "Not available in the bounded record." : "Not present in this response.";
            else detail.appendChild(recordsValueNode(value, spec, path));
            field.append(term, detail); list.appendChild(field);
          }); groupBody.appendChild(list);
        });
        view.dataset.recordsRelationshipGroup = group; body.appendChild(view);
      });
    }));
  }
  function renderRecordsList() {
    if (!recordsNodes.list) return;
    recordsNodes.list.replaceChildren();
    const spec = recordsCatalog.find(item => item.id === recordsResult.snapshot?.id);
    if (!spec) return;
    recordsResult.entries.forEach(entry => {
      const record = document.createElement("details"), summary = document.createElement("summary"), name = document.createElement("span"), id = document.createElement("span"), secondary = document.createElement("span"), body = document.createElement("div");
      record.className = "admin-records__record"; record.setAttribute("data-records-record", ""); record.name = "admin-database-records";
      name.className = "admin-records__record-name"; name.textContent = entry.name;
      id.className = "admin-records__record-id"; id.textContent = entry.ids;
      secondary.className = "admin-records__record-secondary"; secondary.textContent = entry.secondary;
      body.className = "admin-records__record-body"; summary.append(name, id, secondary); record.append(summary, body);
      let built = false;
      record.addEventListener("toggle", () => {
        if (!record.open || !record.isConnected || record.parentElement !== recordsNodes.list) return;
        recordsNodes.list.querySelectorAll("[data-records-record]").forEach(other => { if (other !== record) other.open = false; });
        if (!built) { built = true; buildRecordBody(body, entry, spec); }
      });
      recordsNodes.list.appendChild(record);
    });
  }
  function renderRecords(renderList = false) {
    if (!recordsExplorer || !Object.values(recordsNodes).every(Boolean)) return;
    recordsExplorer.dataset.recordsState = recordsResult.state;
    recordsNodes.state.textContent = recordsResult.state;
    recordsNodes.http.textContent = recordsResult.http === null ? "HTTP —" : `HTTP ${recordsResult.http}`;
    recordsNodes.time.textContent = recordsResult.elapsed === null ? "Time —" : `Time ${Math.round(recordsResult.elapsed)} ms`;
    recordsNodes.message.textContent = recordsResult.message;
    recordsNodes.path.textContent = recordsResult.snapshot?.path || "No collection has loaded.";
    const paging = recordsResult.pagination;
    recordsNodes.metadata.textContent = paging ? `Records: ${paging.count} · Total: ${paging.total} · Page: ${paging.page} / ${paging.totalPages}` : "Records: — · Total: — · Page: —";
    if (renderList) renderRecordsList();
    updateRecordsControl();
  }
  function cancelRecordsExplorer() {
    recordsGeneration += 1;
    const run = recordsRun; recordsRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      recordsResult = { ...run.previous, state: "Canceled", message: run.previous.entries.length ? "Request canceled. Previous records are retained." : "Record request canceled before verification." }; renderRecords(true);
    }
    updateRecordsControl();
  }
  function resetRecordsExplorer() {
    cancelRecordsExplorer(); recordsAutoAttempted = false; recordsNeedsLoad = false; recordsResult = emptyRecords();
    if (recordsExplorer) recordsExplorer.open = false;
    if (recordsNodes.search) recordsNodes.search.value = "";
    renderRecords(true);
  }
  function recordsCurrent(run) {
    if (recordsRun !== run || run.generation !== recordsGeneration) return false;
    if (!recordsAllowed()) { cancelRecordsExplorer(); prepareStationEntry(); return false; }
    if (selectedRecordsSpec()?.id !== run.snapshot.id || recordsNodes.search.value.trim() !== run.snapshot.search) { cancelRecordsExplorer(); return false; }
    return true;
  }
  function validateRecordsPayload(data, spec, snapshot) {
    const validSource = typeof spec.source === "string" ? data?.source === spec.source : diagnosticObject(data?.source) && Object.keys(spec.source).every(key => data.source[key] === spec.source[key]);
    if (!diagnosticObject(data) || data.ok !== true || data.route !== spec.route || !validSource || spec.type && data.type !== spec.type || spec.section && data.section !== spec.section ||
        !Array.isArray(data[spec.rows]) || data[spec.rows].length > 10 || !data[spec.rows].every(diagnosticObject) || data.count !== data[spec.rows].length ||
        !diagnosticCount(data.total) || data.total < data.count || data.page !== snapshot.page || data.limit !== 10 || !diagnosticCount(data.totalPages) || data.totalPages !== Math.ceil(data.total / 10)) return null;
    const paging = data.meta?.pagination, hasNextPage = data.page < data.totalPages, hasPrevPage = data.page > 1 && data.totalPages > 0;
    if (!diagnosticObject(paging) || ["page", "limit", "count", "total", "totalPages"].some(key => paging[key] !== data[key]) || paging.hasNextPage !== hasNextPage || paging.hasPrevPage !== hasPrevPage ||
        data.hasNextPage !== undefined && data.hasNextPage !== hasNextPage || data.hasPrevPage !== undefined && data.hasPrevPage !== hasPrevPage) return null;
    return { count: data.count, total: data.total, page: data.page, totalPages: data.totalPages, hasNextPage, hasPrevPage };
  }
  function safeRecordsEntry(record, spec) {
    const usableIdentity = value => typeof value === "string" && value.trim().length > 0 || typeof value === "number" && Number.isFinite(value);
    const preview = Object.create(null);
    [spec.name, ...spec.ids, ...spec.secondary].forEach(key => { if (record[key] !== undefined) preview[key] = ["string", "number", "boolean"].includes(typeof record[key]) || record[key] === null ? record[key] : "[Unsupported summary value]"; });
    const previewScrub = scrubQueryResponse(preview), safePreview = sanitizeDiagnosticResponse(previewScrub.data, bearer);
    const scrubbed = scrubQueryResponse(record), safe = sanitizeDiagnosticResponse(scrubbed.data, bearer);
    const summary = diagnosticObject(safePreview.data) ? safePreview.data : Object.create(null);
    const usableSafeIdentity = value => usableIdentity(value) && (typeof value !== "string" || !/\[(?:REDACTED|OMITTED|Unsupported)/i.test(value));
    const hasName = usableIdentity(record[spec.name]) && usableSafeIdentity(summary[spec.name]);
    const hasIdentifier = spec.ids.some(key => usableIdentity(record[key]) && usableSafeIdentity(summary[key]));
    const incomplete = !hasName || !hasIdentifier;
    const data = diagnosticObject(safe.data) ? safe.data : null;
    const secondary = spec.secondary.filter(key => summary[key] !== undefined && summary[key] !== null && summary[key] !== "").map(key => `${key}: ${recordsScalar(summary[key])}`).join(" · ");
    return { name: !hasName || summary[spec.name] === undefined || summary[spec.name] === null || summary[spec.name] === "" ? "Name not supplied" : recordsScalar(summary[spec.name]),
      ids: spec.ids.map(key => `${key}: ${recordsScalar(summary[key])}`).join(" · "), secondary, data,
      incomplete, incompleteReason: !hasName && !hasIdentifier ? "No usable primary name or source identifier was supplied." : !hasName ? "The primary name is missing or invalid." : !hasIdentifier ? "No usable source identifier was supplied." : "",
      omitted: scrubbed.omitted || safe.omitted || safe.unverified || !data || previewScrub.omitted || safePreview.omitted,
      redacted: scrubbed.redacted || previewScrub.redacted };
  }
  async function loadRecords(search = "", page = 1) {
    if (recordsRun || !recordsExplorer?.open) return;
    if (!prepareStationEntry() || !recordsAllowed()) return;
    const spec = selectedRecordsSpec(), snapshot = recordsSnapshot(spec, search, page);
    if (!snapshot) { recordsResult = { ...recordsResult, state: "Invalid", message: "Enter valid search text of at most 120 characters without control characters." }; renderRecords(); return; }
    const run = { generation: ++recordsGeneration, snapshot, previous: recordsResult, controllers: new Set(), readers: new Set(), timers: new Set() };
    const ownController = new AbortController(); run.controllers.add(ownController); recordsRun = run; recordsAutoAttempted = true; recordsNeedsLoad = false;
    recordsResult = { ...emptyRecords("Loading records…"), state: "Loading", snapshot }; renderRecords(true);
    const started = performance.now(); let http = null, timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ownController.abort(); }, 15000); run.timers.add(timer);
    let result = { ...emptyRecords("The records could not be verified."), state: "Unavailable", snapshot };
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${snapshot.path}`, {
        method: "GET", headers: { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal
      });
      http = response.status;
      if (!response.ok) { result.state = "Error"; result.message = `HTTP ${http}: records unavailable.`; try { await response.body?.cancel(); } catch {} }
      else {
        const parsed = await boundedEndpointJson(response, run, ownController);
        if (parsed.unavailable) result.message = "Response exceeds the 128 KiB safety limit.";
        else if (parsed.unsupported) { result.message = "This browser cannot safely read a bounded response."; ownController.abort(); }
        else if (parsed.invalid) { result.state = "Error"; result.message = "The records response was not valid JSON."; ownController.abort(); }
        else {
          const pagination = validateRecordsPayload(parsed.data, spec, snapshot);
          if (!pagination) { result.state = "Error"; result.message = "The collection response contract was not verified."; }
          else {
            const entries = parsed.data[spec.rows].map(record => safeRecordsEntry(record, spec));
            const limited = entries.some(entry => entry.omitted || entry.incomplete) || Array.isArray(parsed.data.meta?.warnings) && parsed.data.meta.warnings.length > 0 || Array.isArray(parsed.data.warnings) && parsed.data.warnings.length > 0;
            result = { ...result, pagination, entries, state: limited ? "Partial" : entries.length ? "Loaded" : "Empty",
              message: limited ? "Some records or source data are incomplete. Review record notices." : entries.length ? "Read-only records loaded. Select one to inspect its fields." : "No records matched this search." };
          }
        }
      }
    } catch {
      if (timedOut) result.message = "The records request exceeded 15 seconds.";
      else if (!ownController.signal.aborted && http !== null) { result.state = "Error"; result.message = "The records response could not be read."; }
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController); }
    if (!recordsCurrent(run)) return;
    recordsRun = null; recordsResult = { ...result, http, elapsed: performance.now() - started }; renderRecords(true);
  }
  function changeRecordsCollection(archiveChanged = false) {
    cancelRecordsExplorer(); if (archiveChanged) configureRecordsCollection();
    recordsNodes.search.value = ""; recordsNeedsLoad = true; recordsResult = emptyRecords("Expand Records Explorer to load this collection."); renderRecords(true);
    if (recordsExplorer.open) loadRecords();
  }
  function searchRecords() {
    if (recordsRun) return;
    const search = recordsNodes.search.value.trim();
    if (!search) { recordsResult = { ...recordsResult, state: "Invalid", message: "Enter search text, or use Clear to browse the collection." }; renderRecords(); return; }
    loadRecords(search, 1);
  }
  recordsExplorer?.addEventListener("toggle", () => { if (recordsExplorer.open && (!recordsAutoAttempted || recordsNeedsLoad)) loadRecords(); });
  recordsNodes.archive?.addEventListener("change", () => changeRecordsCollection(true));
  recordsNodes.collection?.addEventListener("change", () => changeRecordsCollection());
  recordsNodes.search?.addEventListener("input", () => { if (recordsRun) cancelRecordsExplorer(); updateRecordsControl(); });
  recordsNodes.search?.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing && !recordsNodes.search.disabled) { event.preventDefault(); searchRecords(); } });
  recordsNodes["search-run"]?.addEventListener("click", searchRecords);
  recordsNodes.clear?.addEventListener("click", () => { if (!recordsRun) { recordsNodes.search.value = ""; loadRecords(); } });
  recordsNodes.previous?.addEventListener("click", () => { if (recordsMatchSnapshot() && recordsResult.pagination?.hasPrevPage) loadRecords(recordsResult.snapshot.search, recordsResult.pagination.page - 1); });
  recordsNodes.next?.addEventListener("click", () => { if (recordsMatchSnapshot() && recordsResult.pagination?.hasNextPage) loadRecords(recordsResult.snapshot.search, recordsResult.pagination.page + 1); });
  configureRecordsCollection(); renderRecords(true);


  // Relationship audits are manual: these read-only endpoints still perform full server-side scans.
  const relationshipSpecs = Object.freeze([
    Object.freeze({ section: "music", path: "/api/admin/relationships/music", entities: Object.freeze(["bands", "shows", "people", "venues"]) }),
    Object.freeze({ section: "wrestling", path: "/api/admin/relationships/wrestling", entities: Object.freeze(["shows", "matches", "people", "venues"]) })
  ]);
  const relationshipKnownCodes = new Set(["music/shows/MISSING_VENUE_ID","music/shows/INVALID_VENUE_ID","music/venues/MISSING_VENUE_ID","music/venues/DUPLICATE_VENUE_ID","music/venues/ORPHANED_VENUE_NO_SHOWS","music/venues/DUPLICATE_NAME","music/venues/MISSING_CITY_STATE","music/venues/INCOMPLETE_GEO","music/people/DUPLICATE_NAME","music/people/MISSING_PERSON_ID","music/people/MALFORMED_PEOPLE_BANDS_FIELD","music/shows/MALFORMED_SHOW_BANDS_FIELD","music/shows/DUPLICATE_SHOW_BAND_RELATIONSHIP","music/shows/MISSING_BAND_REFERENCE","music/people/MALFORMED_PEOPLE_BAND_ITEM","music/people/MISSING_PERSON_BAND_REFERENCE","music/people/DUPLICATE_PERSON_BAND_RELATIONSHIP","music/bands/ORPHANED_BAND_NO_PEOPLE","music/people/ORPHANED_PERSON_NO_BANDS","wrestling/shows/MISSING_VENUE_ID","wrestling/shows/INVALID_VENUE_ID","wrestling/venues/DUPLICATE_NAME","wrestling/venues/ORPHANED_VENUE_NO_SHOWS","wrestling/venues/MISSING_CITY_STATE","wrestling/venues/INCOMPLETE_GEO","wrestling/people/DUPLICATE_NAME","wrestling/people/MISSING_WRESTLER_ID","wrestling/shows/MALFORMED_MATCHES_FIELD","wrestling/shows/ORPHANED_SHOW_NO_MATCHES","wrestling/shows/MISSING_PROMOTION","wrestling/matches/MISSING_PARTICIPANT_REFERENCE","wrestling/matches/MISSING_WINNER_REFERENCE","wrestling/matches/MISSING_REFEREE_REFERENCE","wrestling/matches/MALFORMED_RELATIONSHIP_FIELD","wrestling/matches/MISSING_WINNER","wrestling/matches/EMPTY_RELATIONSHIP_FIELD","wrestling/matches/MISSING_EXTRA_PEOPLE_REFERENCE","wrestling/matches/MISSING_TAGGED_PEOPLE_REFERENCE","wrestling/matches/MISSING_SIDE_REFERENCE","wrestling/matches/DUPLICATE_MATCH_PEOPLE_RELATIONSHIP"]);
  const relationshipReferenceCodes = new Set(["music/shows/MISSING_VENUE_ID","music/shows/INVALID_VENUE_ID","wrestling/shows/MISSING_VENUE_ID","wrestling/shows/INVALID_VENUE_ID","music/shows/MISSING_BAND_REFERENCE","music/people/MISSING_PERSON_BAND_REFERENCE","wrestling/matches/MISSING_PARTICIPANT_REFERENCE","wrestling/matches/MISSING_WINNER_REFERENCE","wrestling/matches/MISSING_REFEREE_REFERENCE","wrestling/matches/MISSING_EXTRA_PEOPLE_REFERENCE","wrestling/matches/MISSING_TAGGED_PEOPLE_REFERENCE","wrestling/matches/MISSING_SIDE_REFERENCE"]);
  const relationshipTargetKeys = Object.freeze({"MISSING_VENUE_ID":["venue"],"INVALID_VENUE_ID":["venue_id","venue"],"MISSING_BAND_REFERENCE":["band"],"MISSING_PERSON_BAND_REFERENCE":["band"],"MISSING_PARTICIPANT_REFERENCE":["participant"],"MISSING_WINNER_REFERENCE":["winner"],"MISSING_REFEREE_REFERENCE":["referee"],"MISSING_EXTRA_PEOPLE_REFERENCE":["person"],"MISSING_TAGGED_PEOPLE_REFERENCE":["person"],"MISSING_SIDE_REFERENCE":["side"]});
  const relationshipIssueSnapshots = new WeakMap();
  const relationshipsPanel = databasePanel?.querySelector("[data-admin-relationships]");
  const relationshipsRefresh = relationshipsPanel?.querySelector("[data-relationships-refresh]");
  const relationshipsMessage = relationshipsPanel?.querySelector("[data-relationships-message]");
  const relationshipsChecked = relationshipsPanel?.querySelector("[data-relationships-checked]");
  const relationshipArchives = new Map(relationshipSpecs.map(spec => [spec.section, relationshipsPanel?.querySelector(`[data-relationships-archive="${spec.section}"]`)]));
  let relationshipsGeneration = 0, relationshipsRun = null, relationshipsLastChecked = null;
  const relationshipResults = new Map(relationshipSpecs.map(spec => [spec.section, emptyRelationshipResult()]));
  function emptyRelationshipResult() {
    return { state: "Unavailable", reason: "No relationship report has loaded.", report: null, stale: false, checkedAt: null, http: null };
  }
  function relationshipsAllowed() {
    return canEnterStation() && stage.dataset.adminView === "database" && databasePanel && !databasePanel.hidden && !databasePanel.hasAttribute("inert") &&
      relationshipsPanel && relationshipsRefresh && relationshipsMessage && relationshipsChecked && [...relationshipArchives.values()].every(Boolean);
  }
  function updateRelationshipsControl() {
    if (!relationshipsRefresh) return;
    relationshipsRefresh.disabled = !relationshipsAllowed() || relationshipsRun !== null;
    relationshipsRefresh.setAttribute("aria-busy", String(relationshipsRun !== null));
  }
  function relationshipText(value, fallback = "Not provided") {
    return typeof value === "string" && value.trim() ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : fallback;
  }
  function relationshipSafe(input) {
    const scrubbed = scrubQueryResponse(input), safe = sanitizeDiagnosticResponse(scrubbed.data, bearer);
    return { data: safe.data, text: safe.text, limited: scrubbed.omitted || safe.omitted || safe.unverified };
  }
  function validateRelationshipPayload(data, spec) {
    if (!diagnosticObject(data) || data.ok !== true || data.route !== spec.path || !parseAdminTimestamp(data.generatedAt) ||
        data.page !== 1 || data.limit !== 50 || !Array.isArray(data.items) || data.items.length > 50 || data.count !== data.items.length ||
        !diagnosticCount(data.total) || data.count !== Math.min(data.total, 50) || data.totalPages !== Math.ceil(data.total / 50) ||
        data.hasNextPage !== (data.page < data.totalPages) || data.hasPrevPage !== false || !diagnosticObject(data.summary) ||
        !["errors", "warnings", "info"].every(key => diagnosticCount(data.summary[key])) ||
        data.summary.errors + data.summary.warnings + data.summary.info !== data.total ||
        !Array.isArray(data.warnings) || !data.warnings.every(value => typeof value === "string")) return false;
    const paging = data.meta?.pagination;
    if (data.meta?.route !== spec.path || data.meta?.source !== "postgres" || !diagnosticObject(paging) ||
        ["page", "limit", "count", "total", "totalPages", "hasNextPage", "hasPrevPage"].some(key => paging[key] !== data[key])) return false;
    if (!data.items.every(item => diagnosticObject(item) && item.section === spec.section && spec.entities.includes(item.type) &&
        ["error", "warning", "info"].includes(item.severity) && typeof item.code === "string" && item.code.length > 0 &&
        typeof item.message === "string" && typeof item.entity_id === "string" && typeof item.entity_name === "string" && diagnosticObject(item.details))) return false;
    return ["error", "warning", "info"].every((severity, index) => data.items.filter(item => item.severity === severity).length <= data.summary[["errors", "warnings", "info"][index]]);
  }
  function projectRelationshipIssue(item) {
    const key = `${item.section}/${item.type}/${item.code}`, missing = relationshipReferenceCodes.has(key);
    const targets = Object.create(null);
    let targetLimited = false;
    if (missing) (relationshipTargetKeys[item.code] || []).forEach(field => {
      const value = item.details[field];
      if (value === undefined || value === null || value === "") return;
      if (typeof value === "string" || typeof value === "number" && Number.isFinite(value)) targets[field] = value;
      else targetLimited = true;
    });
    // Default summaries and each technical body have separate bounds; one large issue cannot erase other issues.
    const summary = relationshipSafe({ name: item.entity_name, sourceId: item.entity_id, message: item.message, code: item.code, targets });
    const technical = relationshipSafe(item), safe = diagnosticObject(summary.data) ? summary.data : Object.create(null);
    const safeTargets = diagnosticObject(safe.targets) ? Object.entries(safe.targets).map(([field, value]) => `${field}: ${relationshipText(value)}`).join(" · ") : "";
    return { type: item.type, severity: item.severity, category: missing ? "missing" : "warnings",
      name: relationshipText(safe.name, "Source name not provided"), sourceId: relationshipText(safe.sourceId),
      code: relationshipText(safe.code, "Code not available"), message: relationshipText(safe.message, "Explanation not supplied."),
      target: safeTargets || (missing ? "Not provided" : "Not classified as a missing reference"), technical: technical.text,
      limited: summary.limited || technical.limited || targetLimited || !relationshipKnownCodes.has(key) };
  }
  function projectRelationshipReport(data) {
    const warnings = relationshipSafe(data.warnings.slice(0, 20)), safeWarnings = Array.isArray(warnings.data) ? warnings.data.filter(item => typeof item === "string") : [];
    const items = data.items.map(projectRelationshipIssue);
    return { items, summary: { errors: data.summary.errors, warnings: data.summary.warnings, info: data.summary.info },
      count: data.count, total: data.total, more: data.hasNextPage, warnings: safeWarnings, warningCount: data.warnings.length,
      limited: warnings.limited || data.warnings.length > 20 || items.some(item => item.limited) };
  }
  function appendRelationshipText(parent, tag, text, className) {
    const node = document.createElement(tag); if (className) node.className = className; node.textContent = text; parent.append(node); return node;
  }
  function renderRelationshipIssue(item) {
    const article = document.createElement("article"); article.className = "admin-relationships__issue"; article.dataset.relationshipSeverity = item.severity;
    relationshipIssueSnapshots.set(article, JSON.stringify(item));
    appendRelationshipText(article, "h4", item.name);
    const list = document.createElement("dl");
    [["Source entity ID", item.sourceId], ["Relationship type", item.type], ["Source severity", item.severity], ["Finding code", item.code], ["Target", item.target]].forEach(([name, value]) => {
      appendRelationshipText(list, "dt", name); appendRelationshipText(list, "dd", value);
    });
    article.append(list); appendRelationshipText(article, "p", item.message);
    if (item.limited) appendRelationshipText(article, "p", "Some source content is omitted or its classification is unverified.");
    const technical = document.createElement("details"); technical.className = "admin-relationships__technical";
    appendRelationshipText(technical, "summary", "Technical details");
    appendRelationshipText(technical, "pre", item.technical || "Technical content is unavailable."); article.append(technical); return article;
  }
  function replaceRelationshipIssues(list, items) {
    const openBySnapshot = new Map();
    for (const article of list.children) {
      const snapshot = relationshipIssueSnapshots.get(article); if (snapshot === undefined) continue;
      const states = openBySnapshot.get(snapshot) || [];
      states.push(article.querySelector(".admin-relationships__technical")?.open === true); openBySnapshot.set(snapshot, states);
    }
    const articles = items.map(item => {
      const article = renderRelationshipIssue(item), states = openBySnapshot.get(relationshipIssueSnapshots.get(article));
      if (states?.shift() === true) article.querySelector(".admin-relationships__technical").open = true;
      return article;
    });
    list.replaceChildren(...articles);
  }
  function renderRelationshipArchive(spec, renderIssues) {
    const archive = relationshipArchives.get(spec.section); if (!archive) return;
    const result = relationshipResults.get(spec.section), report = result.report;
    archive.dataset.relationshipState = result.state;
    const stateNode = archive.querySelector("[data-relationships-archive-status]");
    if (stateNode) stateNode.textContent = `${result.state}${result.stale ? " · Previous report" : ""}: ${result.reason}`;
    const checked = archive.querySelector("[data-relationships-archive-checked]");
    if (checked) { checked.textContent = formatAdminDateTime(result.checkedAt, "Not available"); if (result.checkedAt) checked.dateTime = result.checkedAt; else checked.removeAttribute("datetime"); }
    const scope = archive.querySelector("[data-relationships-scope]");
    if (scope) scope.textContent = report ? `${report.count} displayed / ${report.total} sampled findings. Reported severities: ${report.summary.errors} error, ${report.summary.warnings} warning, ${report.summary.info} info. Coverage is not verified.${report.more ? " Additional sampled findings are not displayed." : ""}` : "Sample totals and check coverage are not available.";
    spec.entities.forEach(entity => {
      const node = archive.querySelector(`[data-relationships-entity="${entity}"]`);
      if (node) node.textContent = report ? `${report.items.filter(item => item.type === entity).length} in displayed sample` : "Not available";
    });
    for (const category of ["missing", "warnings", "unresolved"]) {
      const panel = archive.querySelector(`[data-relationships-category="${category}"]`); if (!panel) continue;
      const selected = report?.items.filter(item => item.category === category) || [];
      panel.querySelector("[data-relationships-category-total]").textContent = category === "unresolved" || !report ? "Not available" : `${selected.length} in displayed sample · Total not available`;
      if (category === "warnings" && report?.warningCount) panel.querySelector("[data-relationships-category-total]").textContent += ` · ${report.warningCount} operational messages`;
      panel.querySelector("[data-relationships-category-message]").textContent = category === "unresolved" ? "The backend does not return a distinct unresolved-relationship classification or count." :
        !report ? "No verified report is available." : selected.length ? "Source findings below retain their original severity. Counts describe this displayed sample only." : "No findings in this displayed sample; overall check coverage is not verified.";
      if (category === "warnings" && report?.warningCount) panel.querySelector("[data-relationships-category-message]").textContent += " Operational messages are counted separately from sampled findings.";
      if (renderIssues) replaceRelationshipIssues(panel.querySelector("[data-relationships-issues]"), selected);
    }
    if (renderIssues) {
      const warningList = archive.querySelector("[data-relationships-operational-warnings]"); warningList.replaceChildren();
      if (report?.warningCount) {
        appendRelationshipText(warningList, "p", `Operational warnings: ${report.warningCount}. This report is incomplete.`);
        const list = document.createElement("ul"); report.warnings.forEach(warning => appendRelationshipText(list, "li", warning)); warningList.append(list);
        if (report.warningCount > report.warnings.length) appendRelationshipText(warningList, "p", "Additional operational warnings are omitted by the display limit.");
      }
      if (report?.limited) appendRelationshipText(warningList, "p", "Safety limits or unrecognized source codes make the displayed report incomplete.");
    }
  }
  function renderRelationships(renderIssues = false) {
    if (!relationshipsPanel || !relationshipsMessage || !relationshipsChecked) return;
    const results = [...relationshipResults.values()], complete = results.filter(result => result.report).length;
    relationshipsPanel.dataset.relationshipsState = relationshipsRun ? "Checking" : results.some(result => result.stale) ? "Stale" : complete ? "Checked" : "Unavailable";
    relationshipsMessage.textContent = relationshipsRun ? "Checking both archives. Previous reports stay visible." :
      complete ? "Review each archive status; coverage is unverified." : "No report loaded. Refresh to check both archives.";
    relationshipsChecked.textContent = formatAdminDateTime(relationshipsLastChecked, "Not available");
    if (relationshipsLastChecked) relationshipsChecked.dateTime = relationshipsLastChecked; else relationshipsChecked.removeAttribute("datetime");
    relationshipSpecs.forEach(spec => renderRelationshipArchive(spec, renderIssues)); updateRelationshipsControl();
  }
  function cancelRelationships() {
    relationshipsGeneration += 1; const run = relationshipsRun; relationshipsRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      for (const section of run.pending) {
        const previous = relationshipResults.get(section);
        relationshipResults.set(section, { ...previous, state: "Unavailable", stale: Boolean(previous.report), reason: "Request canceled. A canceled scan may still finish on the server." });
      }
    }
    renderRelationships();
  }
  function resetRelationships() {
    cancelRelationships(); relationshipsLastChecked = null;
    relationshipSpecs.forEach(spec => relationshipResults.set(spec.section, emptyRelationshipResult()));
    relationshipsPanel?.querySelectorAll("details").forEach(node => { node.open = false; });
    if (relationshipsPanel) relationshipsPanel.open = false;
    renderRelationships(true);
  }
  function relationshipsCurrent(run) {
    if (relationshipsRun !== run || run.generation !== relationshipsGeneration) return false;
    if (!relationshipsAllowed()) { cancelRelationships(); prepareStationEntry(); return false; }
    return true;
  }
  async function checkRelationshipArchive(spec, run) {
    const controller = new AbortController(); run.controllers.add(controller);
    const privateToken = bearer; let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    let outcome = { state: "Unavailable", reason: "The relationship request could not be verified.", report: null };
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${spec.path}?limit=50&page=1`, {
        method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${privateToken}` },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal
      });
      http = response.status;
      if (http === 401 || http === 403) {
        if (relationshipsCurrent(run)) { cancelRelationships(); clearSession(); clearPassword(); present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue."); }
        try { await response.body?.cancel(); } catch { /* Error bodies cannot authorize or become report content. */ }
      } else if (!response.ok) {
        outcome = { ...outcome, state: "Error", reason: `HTTP ${http}: relationship report unavailable.` };
        try { await response.body?.cancel(); } catch { /* Keep the known HTTP outcome. */ }
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) outcome.reason = "Response exceeds the 128 KiB safety limit.";
        else if (parsed.unsupported) { outcome.reason = "This browser cannot safely read a bounded response."; controller.abort(); }
        else if (parsed.invalid || !validateRelationshipPayload(parsed.data, spec)) { outcome.state = "Error"; outcome.reason = "The relationship response contract was not verified."; controller.abort(); }
        else {
          const report = projectRelationshipReport(parsed.data);
          outcome = { report, state: report.summary.errors ? "Error" : report.summary.warnings ? "Warning" : "Unavailable",
            reason: report.summary.errors ? "The backend reports errors in its sampled findings." : report.summary.warnings ? "The backend reports warnings in its sampled findings." :
              report.warningCount || report.limited ? "The report is incomplete; check coverage is unverified." : report.summary.info ? "Informational findings returned; complete coverage is unverified." : "No findings returned; complete check coverage is unverified." };
        }
      }
    } catch {
      if (timedOut) outcome.reason = "The request exceeded 15 seconds. The server scan may still finish.";
      else if (!controller.signal.aborted && http !== null) { outcome.state = "Error"; outcome.reason = "The relationship response could not be read."; }
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...outcome, http, checkedAt: new Date().toISOString() };
  }
  async function refreshRelationships() {
    if (relationshipsRun || !relationshipsPanel?.open) return;
    if (!prepareStationEntry() || !relationshipsAllowed()) return;
    const run = { generation: ++relationshipsGeneration, pending: new Set(relationshipSpecs.map(spec => spec.section)), controllers: new Set(), readers: new Set(), timers: new Set() };
    relationshipsRun = run;
    relationshipSpecs.forEach(spec => { const previous = relationshipResults.get(spec.section); relationshipResults.set(spec.section, { ...previous, state: "Checking", reason: "Checking the current sampled report…" }); });
    renderRelationships();
    await Promise.all(relationshipSpecs.map(async spec => {
      const result = await checkRelationshipArchive(spec, run);
      if (!relationshipsCurrent(run)) return;
      const previous = relationshipResults.get(spec.section);
      relationshipResults.set(spec.section, { ...result, report: result.report || previous.report, stale: !result.report && Boolean(previous.report), checkedAt: result.report ? result.checkedAt : previous.checkedAt });
      relationshipsLastChecked = result.checkedAt;
      run.pending.delete(spec.section); renderRelationshipArchive(spec, true);
    }));
    if (!relationshipsCurrent(run)) return;
    relationshipsRun = null; renderRelationships();
  }
  relationshipsRefresh?.addEventListener("click", refreshRelationships);
  relationshipsPanel?.addEventListener("toggle", () => {
    if (relationshipsPanel.open && available() && stage.dataset.adminView === "database") { prepareStationEntry(); updateRelationshipsControl(); }
  });
  renderRelationships(true);


  // Only the approved lightweight missing-data sources run here; full archive audits are not dispatched.
  const integrityChecks = Object.freeze([
    Object.freeze({ key: "bandsMissingStatus", entity: "bands", table: "music_bands", label: "Bands with blank status", meaning: "Blank source status only; this does not validate a status enum." }),
    Object.freeze({ key: "showsMissingPoster", entity: "shows", table: "music_shows", label: "Shows with blank poster", meaning: "Blank source poster only; this does not test image URLs or availability." }),
    Object.freeze({ key: "venuesMissingLogo", entity: "venues", table: "music_venues", label: "Venues with blank logo", meaning: "Blank source logo only; this does not test image URLs or availability." }),
    Object.freeze({ key: "venuesMissingGps", entity: "venues", table: "music_venues", label: "Venues with blank GPS text", meaning: "Blank gps_lat or gps_lng text; this is not latitude/longitude numeric or range validation." })
  ]);
  const integrityWarningTemplates = Object.freeze({"venuesMissingGps":"{count} venues missing GPS.","venuesMissingLogo":"{count} venues missing logo.","showsMissingPoster":"{count} shows missing poster.","peopleMissingBands":"{count} people missing bands.","bandsMissingStatus":"{count} bands missing status."});
  const integrityPanel = databasePanel?.querySelector("[data-admin-integrity]");
  const integrityButton = integrityPanel?.querySelector("[data-integrity-run]");
  const integrityPossibleButton = integrityPanel?.querySelector("[data-integrity-possible-run]");
  const integrityProgress = integrityPanel?.querySelector("[data-integrity-progress]");
  const integrityChecked = integrityPanel?.querySelector("[data-integrity-checked]");
  const integrityArchives = new Map(["music", "wrestling"].map(section => [section, integrityPanel?.querySelector(`[data-integrity-archive="${section}"]`)]));
  let integrityGeneration = 0, integrityRun = null, integrityResult = emptyIntegrityResult(), wrestlingIntegrityResult = emptyIntegrityResult(), integrityLastChecked = null;
  const integrityDuplicateResults = new Map(["music", "wrestling"].map(archive => [archive, emptyIntegrityResult()]));
  const integrityDuplicateRendered = new Map();
  const integrityPossibleResults = new Map(["music", "wrestling"].map(archive => [archive, { ...emptyIntegrityResult(), attempted: false }]));
  const integrityPossibleRendered = new Map();
  let integrityLastOperation = null;
  function emptyIntegrityResult() { return { state: "Unavailable", reason: "No integrity report has loaded.", report: null, stale: false, http: null }; }
  function integrityAllowed() {
    return canEnterStation() && stage.dataset.adminView === "database" && databasePanel && !databasePanel.hidden && !databasePanel.hasAttribute("inert") &&
      integrityPanel && integrityButton && integrityProgress && integrityChecked && [...integrityArchives.values()].every(Boolean);
  }
  function updateIntegrityControl() {
    if (!integrityButton) return;
    integrityButton.disabled = !integrityAllowed() || integrityRun !== null;
    integrityButton.setAttribute("aria-busy", String(integrityRun !== null));
    if (integrityPossibleButton) { integrityPossibleButton.disabled = !integrityAllowed() || integrityRun !== null; integrityPossibleButton.setAttribute("aria-busy", String(integrityRun?.kind === "possible")); }
  }
  function safeIntegrityValue(value) {
    const scrub = scrubQueryResponse(value), safe = sanitizeDiagnosticResponse(scrub.data, bearer);
    return { data: safe.data, text: safe.text, limited: scrub.omitted || safe.omitted || safe.unverified };
  }
  function validateIntegrityEnvelope(data) {
    return diagnosticObject(data) && data.ok === true && data.route === "/api/status/music" && parseAdminTimestamp(data.generatedAt) &&
      diagnosticObject(data.database) && typeof data.database.connected === "boolean" && diagnosticObject(data.tables) &&
      ["music_bands", "music_shows", "music_people", "music_venues"].every(table => typeof data.tables[table] === "boolean") &&
      diagnosticObject(data.dataQuality) && Array.isArray(data.warnings) && data.warnings.every(warning => typeof warning === "string");
  }
  function expectedIntegrityWarning(warning, data) {
    if (!["venuesMissingGps", "venuesMissingLogo", "showsMissingPoster", "peopleMissingBands", "bandsMissingStatus"].every(key => diagnosticCount(data.dataQuality[key]))) return false;
    return Object.entries(integrityWarningTemplates).some(([key, template]) => diagnosticCount(data.dataQuality[key]) && data.dataQuality[key] > 0 && warning === template.replace("{count}", String(data.dataQuality[key])));
  }
  function projectIntegrityReport(data) {
    const readableWarnings = data.warnings.filter(warning => !(expectedIntegrityWarning(warning, data) && warning === integrityWarningTemplates.peopleMissingBands.replace("{count}", String(data.dataQuality.peopleMissingBands))));
    const safe = safeIntegrityValue(data), warningSafe = safeIntegrityValue(readableWarnings.slice(0, 20));
    const operationalCount = data.warnings.filter(warning => !expectedIntegrityWarning(warning, data)).length;
    const qualityContextValid = ["venuesMissingGps", "venuesMissingLogo", "showsMissingPoster", "peopleMissingBands", "bandsMissingStatus"].every(key => diagnosticCount(data.dataQuality[key]));
    const checks = integrityChecks.map(spec => {
      const count = data.dataQuality[spec.key], collectionCount = data.counts?.[spec.entity];
      const coherent = diagnosticCount(count) && diagnosticCount(collectionCount) && count <= collectionCount;
      const available = data.database.connected && data.tables[spec.table] && coherent;
      const verified = Boolean(available && qualityContextValid && !operationalCount && !safe.limited);
      return { key: spec.key, entity: spec.entity, label: spec.label, meaning: spec.meaning, count: available ? count : null,
        verified, state: available && count > 0 ? "Warning" : verified ? "Healthy" : "Unavailable",
        reason: !data.database.connected ? "Database connection is unverified." : !data.tables[spec.table] ? "The required source table is unavailable." : !coherent ? "The count or collection total is missing, invalid or inconsistent." :
          !qualityContextValid || operationalCount ? "Source warnings or metric context limit verification." : "Aggregate count only; affected records are not supplied." };
    });
    const limited = safe.limited || warningSafe.limited || readableWarnings.length > 20;
    const positive = checks.some(check => check.count > 0), unknown = checks.some(check => !check.verified) || limited;
    return { checks, warnings: Array.isArray(warningSafe.data) ? warningSafe.data.filter(value => typeof value === "string") : [],
      warningCount: data.warnings.length, readableWarningCount: readableWarnings.length, omittedRelationshipNotices: data.warnings.length - readableWarnings.length,
      operationalCount, limited, technical: safe.text, generatedAt: data.generatedAt, checkedAt: null,
      state: positive ? "Warning" : unknown ? "Unavailable" : "Healthy",
      reason: positive ? "Blank-field findings returned." : unknown ? "Some selected checks are unverified." : "Selected blank-field checks returned zero." };
  }
  const wrestlingIntegrityPath = "/api/admin/diagnostics/wrestling/missing-data";
  const wrestlingIntegrityChecks = Object.freeze([
    { key: "showsMissingIdentity", entity: "shows", label: "Shows with missing identity", fields: ["show_id", "show_key", "show_name"], meaning: "Required source show ID, key and name; whitespace is treated as blank." },
    { key: "showsMissingDate", entity: "shows", label: "Shows with missing source date", fields: ["date"], meaning: "Required source date only; the optional derived show_date is not required." },
    { key: "showsMissingMetadata", entity: "shows", label: "Shows with missing event metadata", fields: ["promotion"], meaning: "Required promotion metadata; optional event attributes are not classified as missing." },
    { key: "peopleMissingIdentity", entity: "people", label: "People with missing identity", fields: ["id", "name"], meaning: "Required source person ID and name; whitespace is treated as blank." },
    { key: "peopleMissingClassification", entity: "people", label: "People with missing classification", fields: ["category"], meaning: "Expected archive category classification; the database permits NULL, so a missing value is a review warning." },
    { key: "venuesMissingIdentity", entity: "venues", label: "Venues with missing identity", fields: ["venue_id", "venue_name"], meaning: "Required source venue ID and name; optional location descriptions are not required." },
    { key: "venuesIncompleteCoordinates", entity: "venues", label: "Venues with incomplete coordinate pairs", fields: ["latitude", "longitude"], meaning: "Exactly one missing coordinate is flagged. Both coordinates are optional together; this does not validate coordinate ranges." }
  ]);
  function validateWrestlingIntegrityEnvelope(data) {
    const nullableCount = value => value === null || diagnosticCount(value);
    const text = value => typeof value === "string" && value.length <= 1024;
    const state = value => ["Healthy", "Warning", "Error", "Unavailable"].includes(value);
    if (!diagnosticObject(data) || data.ok !== true || data.route !== wrestlingIntegrityPath || data.source !== "postgres" || !parseAdminTimestamp(data.generatedAt) ||
      !diagnosticObject(data.database) || typeof data.database.connected !== "boolean" || !state(data.state) || !diagnosticObject(data.counts) ||
      !["shows", "people", "venues", "embeddedEntries"].every(key => nullableCount(data.counts[key])) || !Array.isArray(data.checks) || data.checks.length !== wrestlingIntegrityChecks.length ||
      !Array.isArray(data.warnings) || data.warnings.length > 20 || !data.warnings.every(text) || !diagnosticObject(data.timings) ||
      !["schemaMs", "showsMs", "peopleMs", "venuesMs", "totalMs"].every(key => data.timings[key] === null || typeof data.timings[key] === "number" && Number.isFinite(data.timings[key]) && data.timings[key] >= 0)) return false;
    const seen = new Set();
    for (const check of data.checks) {
      if (!diagnosticObject(check) || seen.has(check.key)) return false;
      const spec = wrestlingIntegrityChecks.find(item => item.key === check.key); if (!spec || check.entity !== spec.entity) return false;
      seen.add(check.key);
      if (!text(check.label) || !text(check.meaning) || !nullableCount(check.count) || !nullableCount(check.totalRecords) || !state(check.state) ||
        check.totalRecords !== null && check.totalRecords !== data.counts[spec.entity] || !Array.isArray(check.examples) || check.examples.length > 10 ||
        check.count === null && (check.examples.length || !["Unavailable", "Error"].includes(check.state)) ||
        check.count !== null && (check.totalRecords === null || check.count > check.totalRecords || check.examples.length > check.count || !data.database.connected || check.state !== (check.count > 0 ? "Warning" : "Healthy"))) return false;
      for (const example of check.examples) {
        if (!diagnosticObject(example) || !(example.id === null || typeof example.id === "string" && example.id.length <= 256 || Number.isSafeInteger(example.id)) ||
          !(example.name === null || text(example.name)) || !Array.isArray(example.missingFields) || !example.missingFields.length ||
          example.missingFields.length > spec.fields.length || new Set(example.missingFields).size !== example.missingFields.length || !example.missingFields.every(field => spec.fields.includes(field))) return false;
      }
    }
    const coverage = data.coverage?.embeddedEntries;
    if (!diagnosticObject(coverage) || coverage.state !== "Unavailable" || !nullableCount(coverage.count) ||
      typeof coverage.complete !== "boolean" || !nullableCount(coverage.unsupportedRows) || !text(coverage.reason) ||
      coverage.complete && (coverage.count !== data.counts.embeddedEntries || coverage.unsupportedRows !== 0) || !coverage.complete && data.counts.embeddedEntries !== null) return false;
    return data.state !== "Healthy" || data.database.connected && data.checks.every(check => check.state === "Healthy");
  }
  function projectWrestlingIntegrityReport(data) {
    const safe = safeIntegrityValue(data), projected = diagnosticObject(safe.data) ? safe.data : {};
    const checks = wrestlingIntegrityChecks.map(spec => {
      const source = data.checks.find(check => check.key === spec.key), readable = Array.isArray(projected.checks) ? projected.checks.find(check => diagnosticObject(check) && check.key === spec.key) : null;
      const verified = Boolean(data.database.connected && source.count !== null && !safe.limited);
      return { ...spec, count: source.count, totalRecords: source.totalRecords, verified,
        state: source.count > 0 ? "Warning" : verified ? "Healthy" : source.state === "Error" ? "Error" : "Unavailable",
        examples: Array.isArray(readable?.examples) ? readable.examples.filter(example => diagnosticObject(example) && Array.isArray(example.missingFields)).slice(0, 10) : [],
        reason: source.count === null ? "The source table or required columns could not be verified; no mutation was attempted." : safe.limited ? "Safety limits prevent complete verification of this response." : "PostgreSQL source count; examples are bounded and may be incomplete." };
    });
    const positive = checks.some(check => check.count > 0), error = checks.some(check => check.state === "Error") || data.state === "Error";
    const unknown = checks.some(check => !check.verified) || safe.limited;
    return { checks, counts: { ...data.counts }, coverage: diagnosticObject(projected.coverage?.embeddedEntries) ? projected.coverage.embeddedEntries : null, timings: { ...data.timings },
      warnings: Array.isArray(projected.warnings) ? projected.warnings.filter(warning => typeof warning === "string").slice(0, 20) : [],
      technical: safe.text, generatedAt: data.generatedAt, checkedAt: null, limited: safe.limited,
      state: error ? "Error" : positive || data.state === "Warning" ? "Warning" : unknown || data.state === "Unavailable" ? "Unavailable" : data.warnings.length ? "Warning" : "Healthy",
      reason: error ? "Some source checks could not be completed." : positive ? "Missing-data findings returned; counts may overlap." : unknown || data.state === "Unavailable" ? "Some source checks are unavailable." : data.warnings.length || data.state === "Warning" ? "Source warnings require review." : "The seven supported missing-data checks returned zero." };
  }
  function renderWrestlingIntegrityChecks(archive, report, stale = false) {
    const list = archive.querySelector('[data-integrity-category="missing"] [data-integrity-findings]');
    list.replaceChildren(...(report?.checks || []).map(check => {
      const article = document.createElement("article"); article.className = "admin-integrity__finding"; article.dataset.integrityCheck = check.key;
      article.dataset.integrityState = stale ? "Stale" : check.state; integrityText(article, "h4", check.label);
      const facts = document.createElement("dl");
      [["Status", integrityHistoricalLabel(check.state, stale), "data-integrity-check-status"], ["Affected source records", check.count === null ? "Not available" : String(check.count)],
        ["Collection records", check.totalRecords === null ? "Not available" : String(check.totalRecords)], ["Verification", integrityHistoricalLabel(check.verified ? "Verified source count" : "Unavailable or limited", stale), "data-integrity-check-verification"]]
        .forEach(([label, value, hook]) => { integrityText(facts, "dt", label); const detail = integrityText(facts, "dd", value); if (hook) detail.setAttribute(hook, ""); });
      article.append(facts); integrityText(article, "p", check.meaning); integrityText(article, "p", check.reason);
      if (check.examples.length) {
        const examples = document.createElement("details"), rows = document.createElement("ul"); examples.className = "admin-integrity__technical";
        integrityText(examples, "summary", `Affected-record examples · ${check.examples.length}${check.count > check.examples.length ? ` of ${check.count}` : ""}`);
        check.examples.forEach(example => integrityText(rows, "li", `${example.name ?? "Name not available"} · ID: ${example.id ?? "Not available"} · Missing: ${example.missingFields.join(", ")}`));
        examples.append(rows); article.append(examples);
      } else integrityText(article, "p", check.count === 0 ? "No affected records reported for this check." : "Affected-record examples are not available.");
      if (check.count > check.examples.length) integrityText(article, "p", `Showing ${check.examples.length} of ${check.count} affected records. Additional records are not available through this bounded report.`);
      return article;
    }));
    const facts = archive.querySelector("[data-integrity-facts]"); facts.replaceChildren();
    if (!report) integrityText(facts, "p", "No Wrestling missing-data report has loaded.");
    else {
      integrityText(facts, "p", `Report timestamp: ${formatAdminDateTime(report.generatedAt, "Not available")}`);
      integrityText(facts, "p", "Read-only PostgreSQL checks. Per-check counts can overlap and must not be added as a unique-record total. No duplicate, relationship or field-consistency audit is run.");
      integrityText(facts, "p", `Embedded entries: ${report.counts.embeddedEntries === null ? "Not available" : report.counts.embeddedEntries}. Participant validation: Unavailable.`);
      if (report.coverage) integrityText(facts, "p", report.coverage.reason);
      if (report.coverage?.complete === false) integrityText(facts, "p", `Embedded-entry count coverage is incomplete${report.coverage.count === null ? "" : `; known-array subtotal: ${report.coverage.count}`}. Unsupported storage rows were not treated as validated matches.`);
      integrityText(facts, "p", `Backend query time: ${report.timings.totalMs === null ? "Not available" : `${report.timings.totalMs} ms`}.`);
      if (report.warnings.length) { const warnings = document.createElement("ul"); report.warnings.forEach(warning => integrityText(warnings, "li", warning)); facts.append(warnings); }
      if (report.limited) integrityText(facts, "p", "Some response content is omitted by safety limits; this display is incomplete.");
    }
    archive.querySelector("[data-integrity-json]").textContent = report?.technical || "No report loaded.";
  }
  const integrityDuplicateSpecs = Object.freeze({
    music: Object.freeze([
      { collection: "bands", label: "Bands", criterion: "band_id", name: "band", fields: ["id", "band_id", "band", "region", "location", "status"] },
      { collection: "shows", label: "Shows", criterion: "show_id", name: "name", fields: ["id", "show_id", "name", "date", "venue_id", "venue", "city", "state"] },
      { collection: "people", label: "People", criterion: "person_id", name: "name", fields: ["id", "person_id", "name", "category"] },
      { collection: "venues", label: "Venues", criterion: "venue_key", name: "venue", fields: ["id", "venue_key", "venue", "city", "state", "country", "latitude", "longitude"] }
    ]),
    wrestling: Object.freeze([
      { collection: "shows", label: "Shows", criterion: "show_key", name: "show_name", fields: ["id", "show_key", "show_name", "date", "promotion", "venue_id", "venue"] },
      { collection: "people", label: "People", criterion: "slug", name: "name", fields: ["id", "slug", "name", "category"] },
      { collection: "venues", label: "Venues", criterion: "venue_id", name: "venue_name", fields: ["id", "venue_id", "venue_name", "city", "state", "country", "latitude", "longitude"] }
    ])
  });
  function integrityDuplicatePath(archive) { return `/api/admin/diagnostics/${archive}/exact-duplicates`; }
  function duplicateComparisonStatus(records, field) {
    if (records.some(record => record.fields[field] === null || !Object.prototype.hasOwnProperty.call(record.fields, field) || record.truncatedFields.includes(field))) return "Unknown";
    return records[0].fields[field] === records[1].fields[field] ? "Matching" : "Different";
  }
  function validateIntegrityDuplicateEnvelope(data, archive) {
    const specs = integrityDuplicateSpecs[archive]; if (!specs) return false;
    const state = value => ["Healthy", "Warning", "Error", "Unavailable"].includes(value);
    const text = (value, limit = 1024) => typeof value === "string" && value.length <= limit;
    const time = value => value === null || typeof value === "number" && Number.isFinite(value) && value >= 0;
    if (!diagnosticObject(data) || data.ok !== true || data.route !== integrityDuplicatePath(archive) || data.archive !== archive || data.source !== "postgres" || !parseAdminTimestamp(data.generatedAt) ||
      !diagnosticObject(data.database) || typeof data.database.connected !== "boolean" || !state(data.state) || !Array.isArray(data.checks) || data.checks.length !== specs.length ||
      !Array.isArray(data.warnings) || data.warnings.length > 20 || !data.warnings.every(value => text(value)) || !diagnosticObject(data.timings) ||
      !time(data.timings.schemaMs) || !time(data.timings.totalMs) || !diagnosticObject(data.timings.collections) || !specs.every(spec => time(data.timings.collections[spec.collection]))) return false;
    if (!data.checks.every((check, index) => diagnosticObject(check) && check.collection === specs[index].collection)) return false;
    let groups = 0; const seen = new Set();
    for (const check of data.checks) {
      if (!diagnosticObject(check) || seen.has(check.collection)) return false;
      const spec = specs.find(spec => spec.collection === check.collection); if (!spec) return false; seen.add(check.collection);
      if (check.criterion !== spec.criterion || !Array.isArray(check.matchingFields) || check.matchingFields.length !== 1 || check.matchingFields[0] !== spec.criterion || !text(check.meaning) || !state(check.state) ||
        !diagnosticObject(check.coverage) || typeof check.coverage.complete !== "boolean" || check.coverage.limit !== 10000 || !text(check.coverage.reason) ||
        !(check.scannedRows === null || diagnosticCount(check.scannedRows) && check.scannedRows <= 10001) || !Array.isArray(check.groups)) return false;
      if (check.coverage.complete) {
        if (!data.database.connected || !diagnosticCount(check.count) || !diagnosticCount(check.affectedRows) || !diagnosticCount(check.scannedRows) || check.scannedRows > 10000 ||
          check.affectedRows < check.count * 2 || check.affectedRows > check.scannedRows || (check.count === 0) !== (check.affectedRows === 0) || check.state !== (check.count > 0 ? "Warning" : "Healthy") || check.groups.length > check.count) return false;
      } else if (check.count !== null || check.affectedRows !== null || check.groups.length || !["Error", "Unavailable"].includes(check.state)) return false;
      if (check.coverage.complete && check.groups.length !== Math.min(10 - groups, check.count)) return false;
      groups += check.groups.length; if (groups > 10) return false;
      const recordIds = new Set(); let previewRecords = 0;
      for (const group of check.groups) {
        if (!diagnosticObject(group) || !text(group.identifier, 160) || (!group.identifier.trim().length && !group.identifierTruncated) || typeof group.identifierTruncated !== "boolean" || !diagnosticCount(group.recordCount) || group.recordCount < 2 || group.recordCount > check.affectedRows ||
          !Array.isArray(group.records) || group.records.length !== 2 || group.previewComplete !== (group.recordCount === 2) || !Array.isArray(group.comparison) || group.comparison.length !== spec.fields.length) return false;
        for (const record of group.records) {
          if (!diagnosticObject(record) || !text(record.id, 160) || !(record.name === null || text(record.name, 160)) || !diagnosticObject(record.fields) ||
            Object.keys(record.fields).length !== spec.fields.length || !spec.fields.every(field => record.fields[field] === null || text(record.fields[field], 160)) ||
            !Array.isArray(record.truncatedFields) || new Set(record.truncatedFields).size !== record.truncatedFields.length || !record.truncatedFields.every(field => spec.fields.includes(field))) return false;
        }
        previewRecords += group.recordCount; if (previewRecords > check.affectedRows) return false;
        for (const record of group.records) {
          if (record.id !== record.fields.id || record.name !== record.fields[spec.name] || recordIds.has(record.id) || record.fields[spec.criterion] !== group.identifier || record.truncatedFields.includes(spec.criterion) !== group.identifierTruncated) return false;
          recordIds.add(record.id);
        }
        const compared = new Set();
        for (const comparison of group.comparison) {
          if (!diagnosticObject(comparison) || !spec.fields.includes(comparison.field) || compared.has(comparison.field) || comparison.status !== duplicateComparisonStatus(group.records, comparison.field)) return false;
          compared.add(comparison.field);
        }
      }
    }
    if (archive === "wrestling" && (!diagnosticObject(data.coverage?.embeddedMatches) || data.coverage.embeddedMatches.state !== "Unavailable" || !text(data.coverage.embeddedMatches.reason))) return false;
    return data.state !== "Healthy" || data.database.connected && data.checks.every(check => check.coverage.complete && check.state === "Healthy");
  }
  function projectIntegrityDuplicateReport(data, archive) {
    const safe = safeIntegrityValue(data), projected = diagnosticObject(safe.data) ? safe.data : {};
    let limited = safe.limited;
    const checks = integrityDuplicateSpecs[archive].map(spec => {
      const source = data.checks.find(check => check.collection === spec.collection), readable = Array.isArray(projected.checks) ? projected.checks.find(check => diagnosticObject(check) && check.collection === spec.collection) : null;
      const groups = [];
      source.groups.forEach((group, index) => {
        const display = Array.isArray(readable?.groups) ? readable.groups[index] : null;
        if (!diagnosticObject(display) || typeof display.identifier !== "string" || !Array.isArray(display.records) || display.records.length !== 2 || display.records.some(record => !diagnosticObject(record) || !diagnosticObject(record.fields))) { limited = true; return; }
        const records = display.records.map(record => ({ id: typeof record.id === "string" ? record.id : null, name: typeof record.name === "string" ? record.name : null,
          fields: Object.fromEntries(spec.fields.map(field => [field, typeof record.fields[field] === "string" || record.fields[field] === null ? record.fields[field] : "[Omitted by safety limits]"])),
          truncatedFields: Array.isArray(record.truncatedFields) ? record.truncatedFields.filter(field => spec.fields.includes(field)) : [] }));
        const comparison = group.comparison.map(item => ({ field: item.field, status: safe.limited || group.records.some((record, i) => records[i].fields[item.field] !== record.fields[item.field]) ? "Unknown" : item.status }));
        groups.push({ identifier: display.identifier, identifierTruncated: group.identifierTruncated, recordCount: group.recordCount, previewComplete: group.previewComplete, records, comparison });
      });
      return { ...spec, count: source.count, affectedRows: source.affectedRows, scannedRows: source.scannedRows, complete: source.coverage.complete, verified: source.coverage.complete && !safe.limited,
        state: source.state, reason: typeof readable?.coverage?.reason === "string" ? readable.coverage.reason : "Source coverage is unavailable or limited.", groups };
    });
    if (limited) checks.forEach(check => { check.verified = false; check.state = check.count > 0 ? "Warning" : check.state === "Error" ? "Error" : "Unavailable"; check.reason = "Source counts are retained, but safety limits prevent complete comparison verification."; });
    const positive = checks.some(check => check.count > 0), unknown = checks.some(check => !check.verified), error = data.state === "Error" || checks.some(check => check.state === "Error");
    const warnings = Array.isArray(projected.warnings) ? projected.warnings.filter(value => typeof value === "string").slice(0, 20) : [];
    return { checks, limited, technical: safe.text, generatedAt: data.generatedAt, checkedAt: null, warnings,
      embeddedReason: archive === "wrestling" && typeof projected.coverage?.embeddedMatches?.reason === "string" ? projected.coverage.embeddedMatches.reason : null,
      state: error ? "Error" : positive || data.state === "Warning" ? "Warning" : unknown || data.state === "Unavailable" ? "Unavailable" : data.warnings.length ? "Warning" : "Healthy",
      reason: positive ? "Exact raw identifier matches require review; no records were changed." : error ? "Some identifier checks could not be completed." : unknown || data.state === "Unavailable" ? "Some identifier checks are unavailable; unknown counts are not zero." : data.warnings.length || data.state === "Warning" ? "Source warnings require review." : "The supported complete identifier checks returned zero duplicate groups." };
  }
  function integrityArchivePresentation(missing, exact, possible) {
    const states = [missing.state, exact.state, ...(possible ? [possible.state] : [])], state = ["Checking", "Error", "Warning", "Unavailable"].find(value => states.includes(value)) || (states.every(value => value === "Healthy") ? "Healthy" : "Unavailable");
    return { state, text: `Missing Data — ${integrityHistoricalLabel(missing.state, missing.stale)}: ${missing.reason} Exact identifiers — ${integrityHistoricalLabel(exact.state, exact.stale)}.${possible ? ` Possible matches — ${possible.attempted || possible.report || possible.state === "Checking" ?  integrityHistoricalLabel(possible.state, possible.stale) : "Not checked (separate manual action)"}.` : ""}` };
  }
  function duplicateDisplayValue(value, field, truncated) {
    const text = value === null ? "NULL" : value === "" ? "Empty string" : typeof value === "string" && !value.trim() ? "Whitespace only" : field === "date" && parseAdminTimestamp(value) ? formatAdminDateTime(value) : String(value);
    return truncated ? `${text} · Truncated preview` : text;
  }
  function renderIntegrityDuplicateReport(list, report) {
    const open = new Set([...list.querySelectorAll("details[open][data-integrity-exact-check]")].map(node => node.dataset.integrityExactCheck));
    const openGroups = new Set([...list.querySelectorAll("details[open][data-integrity-duplicate-group]")].map(node => node.dataset.integrityDuplicateGroup));
    list.replaceChildren(); if (!report) return;
    report.checks.forEach(check => {
      const category = document.createElement("details"); category.className = "admin-integrity__technical"; category.dataset.integrityExactCheck = check.collection; category.open = open.has(check.collection);
      integrityText(category, "summary", `${check.label} · ${check.count === null ? "Unavailable" : `${check.count} identifier groups`}`);
      integrityText(category, "p", `Criterion: exact raw ${check.criterion}. Names alone and records with different identifiers do not qualify.`);
      integrityText(category, "p", `${check.state}: ${check.reason}`).setAttribute("data-integrity-exact-state", "");
      integrityText(category, "p", check.verified ? "Verified bounded source count." : "Source evidence is unavailable or limited; no healthy zero is assumed.").setAttribute("data-integrity-exact-verification", "");
      integrityText(category, "p", `Affected source records: ${check.affectedRows === null ? "Not available" : check.affectedRows}. Source rows checked: ${check.scannedRows === null ? "Not available" : check.scannedRows}${check.complete ? " (complete bounded check)" : " (incomplete)"}.`);
      integrityText(category, "p", `Showing ${check.groups.length} of ${check.count === null ? "an unknown number of" : check.count} identifier groups. Additional groups are unavailable through this bounded preview; no pagination is supported.`);
      check.groups.forEach((group, index) => {
        const entry = document.createElement("details"), key = `${check.collection}:${index}:${group.identifier}`; entry.className = "admin-integrity__technical admin-integrity__finding"; entry.dataset.integrityDuplicateGroup = key; entry.open = openGroups.has(key);
        integrityText(entry, "summary", `Exact identifier match · ${group.identifier.trim() ? group.identifier : "Truncated identifier preview"}${group.identifierTruncated ? " · Truncated identifier" : ""}`);
        integrityText(entry, "p", `${group.recordCount} source records share this identifier. Showing 2${group.previewComplete ? " of 2 records" : ` of ${group.recordCount} records; additional records are unavailable`}. This is a review candidate, not an automatic merge decision.`);
        const comparison = document.createElement("div"); comparison.className = "admin-integrity__comparison"; comparison.setAttribute("data-integrity-comparison", "");
        group.records.forEach((record, recordIndex) => {
          const card = document.createElement("article"); card.className = "admin-integrity__comparison-record"; card.setAttribute("data-integrity-record", "");
          integrityText(card, "h4", `Record ${recordIndex + 1}${record.name === null ? "" : ` · ${record.name}`}`);
          const facts = document.createElement("dl");
          check.fields.forEach(field => {
            const status = group.comparison.find(item => item.field === field)?.status || "Unknown";
            integrityText(facts, "dt", `${field} · ${status}`); const value = integrityText(facts, "dd", duplicateDisplayValue(record.fields[field], field, record.truncatedFields.includes(field)));
            value.dataset.integrityComparisonState = status;
          });
          card.append(facts); comparison.append(card);
        });
        entry.append(comparison); integrityText(entry, "p", "Matching and differing labels compare only the two displayed records. NULL, truncated or redacted fields are Unknown."); category.append(entry);
      });
      list.append(category);
    });
    if (report.embeddedReason) integrityText(list, "p", `Embedded matches: Unavailable. ${report.embeddedReason}`);
    if (report.warnings.length) { const warnings = document.createElement("ul"); report.warnings.forEach(warning => integrityText(warnings, "li", warning)); list.append(warnings); }
    if (report.limited) integrityText(list, "p", "Some response content was omitted or redacted by safety limits. Omitted content is not a verified comparison.");
    const technical = document.createElement("details"); technical.className = "admin-integrity__technical"; integrityText(technical, "summary", "Technical Response");
    integrityText(technical, "p", "Bounded and redacted backend response. This preview does not provide pagination or repair operations."); integrityText(technical, "pre", report.technical); list.append(technical);
  }
  function renderIntegrityDuplicates(archive, section) {
    const result = integrityDuplicateResults.get(section), report = result.report;
    const category = archive.querySelector('[data-integrity-category="duplicates"]'), exact = category.querySelector('[data-integrity-duplicate-kind="exact"]'), possible = category.querySelector('[data-integrity-duplicate-kind="possible"]');
    const known = report?.checks.filter(check => check.count !== null) || [], count = known.reduce((sum, check) => sum + check.count, 0);
    const countLabel = !report || !known.length ? "Group count not available" : known.length === report.checks.length && !report.limited ? `${count} candidate groups` : `${count} known groups · Partial or limited coverage`;
    const summary = report ? `${integrityHistoricalLabel(result.state, result.stale)} · ${countLabel} · ${known.length} / ${report.checks.length} collections with source counts` : `${result.state}: ${result.reason}`;
    category.dataset.integrityState = result.stale ? "Stale" : result.state; category.querySelector("[data-integrity-total]").textContent = summary;
    const checked = category.querySelector("[data-integrity-category-checked]"); checked.textContent = formatAdminDateTime(report?.checkedAt, "Not available");
    if (report?.checkedAt) checked.dateTime = report.checkedAt; else checked.removeAttribute("datetime");
    exact.querySelector("[data-integrity-total]").textContent = summary;
    exact.querySelector("[data-integrity-empty]").textContent = report ? `${result.reason} At most 10 groups per archive and two records per group are available. Comparisons are not full-record or full-group audits.` : "Run Check All Integrity to request the supported exact identifier checks. No checks run when this section opens.";
    renderIntegrityPossible(archive, section);
    if (integrityDuplicateRendered.get(section) !== report) { renderIntegrityDuplicateReport(exact.querySelector("[data-integrity-findings]"), report); integrityDuplicateRendered.set(section, report); }
    for (const check of report?.checks || []) {
      const entry = exact.querySelector(`[data-integrity-exact-check="${check.collection}"]`); if (!entry) continue;
      entry.dataset.integrityState = result.stale ? "Stale" : check.state;
      entry.querySelector("[data-integrity-exact-state]").textContent = `${integrityHistoricalLabel(check.state, result.stale)}: ${check.reason}`;
      entry.querySelector("[data-integrity-exact-verification]").textContent = integrityHistoricalLabel(check.verified ? "Verified bounded source count" : "Source evidence unavailable or limited", result.stale);
    }
  }
  async function checkIntegrityDuplicateSource(archive, run) {
    const controller = new AbortController(); run.controllers.add(controller); const privateToken = bearer;
    let http = null, timedOut = false, next = { state: "Unavailable", reason: "Exact identifier request could not be verified.", report: null };
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${integrityDuplicatePath(archive)}`, { method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${privateToken}` }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal });
      http = response.status;
      if (http === 401 || http === 403) {
        if (integrityCurrent(run)) { cancelIntegrity(); clearSession(); clearPassword(); present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue."); }
        try { await response.body?.cancel(); } catch { /* Authorization errors cannot become report content. */ }
      } else if (!response.ok) {
        next = { ...next, state: "Error", reason: `HTTP ${http}: exact identifier source unavailable.` }; try { await response.body?.cancel(); } catch { /* Preserve the known error outcome. */ }
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) next.reason = "Response exceeds the 128 KiB safety limit.";
        else if (parsed.unsupported) { next.reason = "Bounded reading is unavailable."; controller.abort(); }
        else if (parsed.invalid || !validateIntegrityDuplicateEnvelope(parsed.data, archive)) { next.state = "Error"; next.reason = "The exact identifier response contract is unverified."; controller.abort(); }
        else { const report = projectIntegrityDuplicateReport(parsed.data, archive); next = { state: report.state, reason: report.reason, report }; }
      }
    } catch {
      if (timedOut) next.reason = "Request exceeded 15 seconds.";
      else if (!controller.signal.aborted && http !== null) { next.state = "Error"; next.reason = "The exact identifier response could not be read."; }
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...next, http, checkedAt: new Date().toISOString() };
  }
  const integrityPossibleSpecs = Object.freeze({
    music: Object.freeze([
      { collection: "bands", label: "Bands", rule: "bands_name_location", criterion: "band_id", name: "band", fields: ["id", "band_id", "band", "location", "state", "country", "region", "status"] },
      { collection: "shows", label: "Shows", rule: "shows_name_date_venue", criterion: "show_id", name: "name", fields: ["id", "show_id", "name", "show_date", "venue_id", "venue", "city", "state"] },
      { collection: "people", label: "People", rule: "people_name_category_context", criterion: "person_id", name: "name", fields: ["id", "person_id", "name", "category", "aliases", "bands"] },
      { collection: "venues", label: "Venues", rule: "venues_name_location", criterion: "venue_key", name: "venue", fields: ["id", "venue_key", "venue", "city", "state", "country", "latitude", "longitude"] }
    ]),
    wrestling: Object.freeze([
      { collection: "shows", label: "Shows", rule: "shows_name_date_venue", criterion: "show_key", name: "show_name", fields: ["id", "show_key", "show_name", "show_date", "promotion", "venue_id", "venue", "city"] },
      { collection: "people", label: "People", rule: "people_name_category_context", criterion: "slug", name: "name", fields: ["id", "slug", "name", "category", "aliases", "teams"] },
      { collection: "venues", label: "Venues", rule: "venues_name_location", criterion: "venue_id", name: "venue_name", fields: ["id", "venue_id", "venue_name", "city", "state", "country", "latitude", "longitude"] }
    ])
  });
  const possibleProofKeys = Object.freeze(["canonicalId", "name", "aliases", "contexts", "category", "location", "city", "state", "country", "showDate", "venueId", "promotion"]);
  function integrityPossiblePath(archive) { return `/api/admin/diagnostics/${archive}/possible-duplicates`; }
  function normalizePossibleText(value) { return typeof value === "string" ? value.trim().replace(/\s+/gu, " ").toLowerCase() : ""; }
  function possiblePublicProjection(value) {
    if (value === null) return { value: null, truncated: false };
    let text = "", bytes = 2;
    for (const character of value) {
      const code = character.codePointAt(0), extra = code === 34 || code === 92 || [8, 9, 10, 12, 13].includes(code) ? 2 : code < 32 || code >= 0xd800 && code <= 0xdfff ? 6 : code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
      if (text.length + character.length > 160 || bytes + extra > 160) break;
      text += character; bytes += extra;
    }
    return { value: text, truncated: text !== value };
  }
  function possibleEvidence(records, spec, archive) {
    const [a, b] = records.map(record => record.matchingData), nameA = normalizePossibleText(a.name), nameB = normalizePossibleText(b.name);
    const shared = (left, right) => [...new Set(left.map(normalizePossibleText).filter(Boolean))].filter(value => right.map(normalizePossibleText).includes(value)).sort()[0];
    const primary = nameA && nameA === nameB, name = primary ? nameA : spec.rule === "people_name_category_context" ? shared([a.name, ...a.aliases], [b.name, ...b.aliases]) : null;
    if (!name) return null;
    const evidence = [{ field: "name", kind: primary ? "Normalized name" : "Alias overlap", value: name }];
    const normalized = field => { const value = normalizePossibleText(a[field]); if (!value || value !== normalizePossibleText(b[field])) return false; evidence.push({ field, kind: "Normalized equality", value }); return true; };
    if (spec.rule === "bands_name_location") { if (!["location", "state", "country"].every(normalized)) return null; }
    else if (spec.rule === "venues_name_location") { if (!["city", "state", "country"].every(normalized)) return null; }
    else if (spec.rule === "shows_name_date_venue") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(a.showDate || "") || Number(a.showDate.slice(0, 4)) < 1 || !parseAdminTimestamp(`${a.showDate}T00:00:00Z`) || a.showDate !== b.showDate || !a.venueId?.trim() || a.venueId !== b.venueId) return null;
      evidence.push({ field: "showDate", kind: "Exact equality", value: a.showDate }, { field: "venueId", kind: "Exact equality", value: a.venueId });
      if (archive === "wrestling" && !normalized("promotion")) return null;
    } else if (spec.rule === "people_name_category_context") {
      const context = shared(a.contexts, b.contexts); if (!normalized("category") || !context) return null;
      evidence.push({ field: "context", kind: "Normalized equality", value: context });
    } else return null;
    return evidence;
  }
  function validatePossibleRecord(record, spec, archive) {
    const text = value => typeof value === "string" && value.length <= 160;
    const proofText = value => text(value) && normalizePossibleText(value) !== "" && new TextEncoder().encode(JSON.stringify(value)).byteLength <= 160 && normalizePossibleText(value).length <= 160 && new TextEncoder().encode(JSON.stringify(normalizePossibleText(value))).byteLength <= 160;
    if (!diagnosticObject(record) || Object.keys(record).some(key => !["id", "name", "fields", "truncatedFields", "matchingData"].includes(key)) || !text(record.id) ||
      !(record.name === null || text(record.name)) || !diagnosticObject(record.fields) || Object.keys(record.fields).length !== spec.fields.length || !spec.fields.every(field => record.fields[field] === null || text(record.fields[field])) ||
      record.id !== record.fields.id || !proofText(record.id) || record.name !== record.fields[spec.name] || !Array.isArray(record.truncatedFields) || new Set(record.truncatedFields).size !== record.truncatedFields.length || !record.truncatedFields.every(field => spec.fields.includes(field))) return false;
    const proof = record.matchingData;
    if (!diagnosticObject(proof) || Object.keys(proof).length !== possibleProofKeys.length || !possibleProofKeys.every(key => Object.prototype.hasOwnProperty.call(proof, key)) ||
      !["aliases", "contexts"].every(key => Array.isArray(proof[key]) && proof[key].length <= 5 && proof[key].every(proofText)) ||
      !possibleProofKeys.filter(key => !["aliases", "contexts"].includes(key)).every(key => proof[key] === null || proofText(proof[key])) || !proofText(proof.canonicalId) || !proofText(proof.name)) return false;
    const used = ["canonicalId", "name"], mapped = [["canonicalId", spec.criterion], ["name", spec.name]];
    if (spec.rule === "bands_name_location") { used.push("location", "state", "country"); mapped.push(...["location", "state", "country"].map(key => [key, key])); }
    if (spec.rule === "venues_name_location") { used.push("city", "state", "country"); mapped.push(...["city", "state", "country"].map(key => [key, key])); }
    if (spec.rule === "shows_name_date_venue") { used.push("showDate", "venueId"); mapped.push(["showDate", "show_date"], ["venueId", "venue_id"]); if (archive === "wrestling") { used.push("promotion"); mapped.push(["promotion", "promotion"]); } }
    if (spec.rule === "people_name_category_context") { used.push("category", "aliases", "contexts"); mapped.push(["category", "category"]); }
    if (possibleProofKeys.some(key => !used.includes(key) && (["aliases", "contexts"].includes(key) ? proof[key].length : proof[key] !== null))) return false;
    const agrees = (value, field) => { const projected = possiblePublicProjection(value); return record.fields[field] === projected.value && record.truncatedFields.includes(field) === projected.truncated; };
    if (spec.rule === "people_name_category_context") {
      for (const [key, field] of [["aliases", "aliases"], ["contexts", archive === "music" ? "bands" : "teams"]]) {
        if (record.fields[field] === null ? proof[key].length !== 0 || record.truncatedFields.includes(field) : !agrees(JSON.stringify(proof[key]), field)) return false;
      }
      if (new Set([proof.name, ...proof.aliases].map(normalizePossibleText)).size * new Set(proof.contexts.map(normalizePossibleText)).size > 16) return false;
    }
    return mapped.every(([key, field]) => agrees(proof[key], field));
  }
  function validateIntegrityPossibleEnvelope(data, archive) {
    const specs = integrityPossibleSpecs[archive]; if (!specs) return false;
    const nullableCount = value => value === null || diagnosticCount(value), text = value => typeof value === "string" && value.length <= 1024;
    const time = value => value === null || typeof value === "number" && Number.isFinite(value) && value >= 0;
    if (!diagnosticObject(data) || data.ok !== true || data.route !== integrityPossiblePath(archive) || data.archive !== archive || data.source !== "postgres" || data.mode !== "manual" || !parseAdminTimestamp(data.generatedAt) ||
      !diagnosticObject(data.database) || typeof data.database.connected !== "boolean" || !["Healthy", "Warning", "Error", "Unavailable"].includes(data.state) || !Array.isArray(data.checks) || data.checks.length !== specs.length ||
      !Array.isArray(data.warnings) || data.warnings.length > 20 || !data.warnings.every(text) || !diagnosticObject(data.timings) || !time(data.timings.schemaMs) || !time(data.timings.totalMs) || !diagnosticObject(data.timings.collections) || !specs.every(spec => time(data.timings.collections[spec.collection]))) return false;
    let remaining = 10;
    for (let index = 0; index < specs.length; index++) {
      const spec = specs[index], check = data.checks[index];
      if (!diagnosticObject(check) || check.collection !== spec.collection || check.rule !== spec.rule || !text(check.meaning) || !["Healthy", "Warning", "Error", "Unavailable"].includes(check.state) ||
        !nullableCount(check.count) || !diagnosticCount(check.sampleCount) || check.sampleCount > 5000 || !["scannedRows", "eligibleRows", "unassessedRows"].every(key => nullableCount(check[key]) && (check[key] === null || check[key] <= 2001)) ||
        !diagnosticObject(check.coverage) || typeof check.coverage.complete !== "boolean" || check.coverage.limit !== 2000 || !text(check.coverage.reason) || !Array.isArray(check.groups) || check.groups.length !== Math.min(remaining, check.sampleCount)) return false;
      if (check.scannedRows === null) { if (check.eligibleRows !== null || check.unassessedRows !== null || check.sampleCount || check.coverage.complete) return false; }
      else if (check.eligibleRows === null || check.unassessedRows === null || check.eligibleRows + check.unassessedRows !== check.scannedRows || check.sampleCount > check.eligibleRows * (check.eligibleRows - 1) / 2) return false;
      if (check.coverage.complete) {
        if (!data.database.connected || check.scannedRows === null || check.scannedRows > 2000 || check.unassessedRows !== 0 || check.count !== check.sampleCount || check.state !== (check.sampleCount ? "Warning" : "Healthy")) return false;
      } else if (check.count !== null || check.state === "Healthy" || check.sampleCount && check.state !== "Warning" || !check.sampleCount && !["Error", "Unavailable"].includes(check.state)) return false;
      const pairs = new Set();
      for (const group of check.groups) {
        if (!diagnosticObject(group) || Object.keys(group).some(key => !["classification", "evidence", "records", "comparison"].includes(key)) || group.classification !== "Possible Match" || !Array.isArray(group.records) || group.records.length !== 2 || !group.records.every(record => validatePossibleRecord(record, spec, archive)) ||
          group.records[0].id === group.records[1].id || group.records[0].matchingData.canonicalId === group.records[1].matchingData.canonicalId || !Array.isArray(group.evidence) || !Array.isArray(group.comparison) || group.comparison.length !== spec.fields.length) return false;
        const pair = JSON.stringify(group.records.map(record => record.id).sort()); if (pairs.has(pair)) return false; pairs.add(pair);
        const evidence = possibleEvidence(group.records, spec, archive);
        if (!evidence || group.evidence.length !== evidence.length || !group.evidence.every((item, i) => diagnosticObject(item) && Object.keys(item).length === 3 && item.field === evidence[i].field && item.kind === evidence[i].kind && item.value === evidence[i].value)) return false;
        const compared = new Set();
        for (const comparison of group.comparison) {
          if (!diagnosticObject(comparison) || !spec.fields.includes(comparison.field) || compared.has(comparison.field) || comparison.status !== duplicateComparisonStatus(group.records, comparison.field)) return false;
          compared.add(comparison.field);
        }
      }
      remaining -= check.groups.length;
    }
    if (archive === "wrestling" && (!diagnosticObject(data.coverage?.embeddedMatches) || data.coverage.embeddedMatches.state !== "Unavailable" || !text(data.coverage.embeddedMatches.reason))) return false;
    return data.state !== "Healthy" || data.database.connected && data.checks.every(check => check.coverage.complete && check.state === "Healthy");
  }
  function projectIntegrityPossibleReport(data, archive) {
    const technical = safeIntegrityValue(data);
    const checks = integrityPossibleSpecs[archive].map(spec => {
      const source = data.checks.find(check => check.collection === spec.collection), reason = safeIntegrityValue(source.coverage.reason);
      let limited = reason.limited; const groups = [];
      source.groups.forEach(group => {
        // Display only the validated bounded projection; proof arrays stay in the separately bounded technical response.
        const safe = safeIntegrityValue({ records: group.records.map(record => ({ id: record.id, name: record.name, fields: Object.fromEntries(spec.fields.map(field => [field, record.fields[field]])), truncatedFields: record.truncatedFields })), evidence: group.evidence });
        const display = safe.data;
        if (!diagnosticObject(display) || !Array.isArray(display.records) || display.records.length !== 2 || display.records.some(record => !diagnosticObject(record) || !diagnosticObject(record.fields)) || !Array.isArray(display.evidence)) { limited = true; return; }
        const records = display.records.map(record => ({ id: typeof record.id === "string" ? record.id : null, name: typeof record.name === "string" ? record.name : null,
          fields: Object.fromEntries(spec.fields.map(field => [field, typeof record.fields[field] === "string" || record.fields[field] === null ? record.fields[field] : "[Omitted by safety limits]"])), truncatedFields: Array.isArray(record.truncatedFields) ? record.truncatedFields.filter(field => spec.fields.includes(field)) : [] }));
        const evidence = display.evidence.filter(item => diagnosticObject(item) && typeof item.field === "string" && typeof item.kind === "string" && typeof item.value === "string").map(item => ({ field: item.field, kind: item.kind, value: item.value }));
        if (evidence.length !== group.evidence.length) { limited = true; return; }
        const evidenceLimited = evidence.some((item, i) => item.value !== group.evidence[i].value || item.kind !== group.evidence[i].kind || item.field !== group.evidence[i].field);
        limited ||= safe.limited || evidenceLimited;
        groups.push({ classification: "Possible Match", records, evidence, evidenceLimited, comparison: group.comparison.map(item => ({ field: item.field, status: safe.limited || group.records.some((record, i) => records[i].fields[item.field] !== record.fields[item.field]) ? "Unknown" : item.status })) });
      });
      return { ...spec, count: source.count, sampleCount: source.sampleCount, scannedRows: source.scannedRows, eligibleRows: source.eligibleRows, unassessedRows: source.unassessedRows,
        verified: source.coverage.complete && !limited, state: limited ? source.sampleCount ? "Warning" : source.state === "Error" ? "Error" : "Unavailable" : source.state,
        reason: limited ? "Some displayed evidence is unavailable or redacted; candidate counts are reported source evidence." : typeof reason.data === "string" ? reason.data : "Coverage is unavailable or limited.", groups, limited };
    });
    const limited = checks.some(check => check.limited), positive = checks.some(check => check.sampleCount > 0), unknown = checks.some(check => !check.verified), error = data.state === "Error" || checks.some(check => check.state === "Error");
    const embedded = archive === "wrestling" ? safeIntegrityValue(data.coverage.embeddedMatches.reason).data : null;
    return { checks, limited, technicalLimited: technical.limited, technical: technical.text, generatedAt: data.generatedAt, checkedAt: null,
      warnings: data.warnings.map(value => safeIntegrityValue(value).data).filter(value => typeof value === "string").slice(0, 20), embeddedReason: typeof embedded === "string" ? embedded : null,
      state: error ? "Error" : positive || data.state === "Warning" ? "Warning" : unknown || data.state === "Unavailable" ? "Unavailable" : data.warnings.length ? "Warning" : "Healthy",
      reason: positive ? "Possible match candidates require review; shared evidence does not confirm duplicate identities." : error ? "Some possible-match checks could not be completed." : unknown || data.state === "Unavailable" ? "Coverage is incomplete or unavailable; unassessed records are not a healthy zero." : data.warnings.length || data.state === "Warning" ? "Source warnings require review." : "No candidates were found within the complete supported matching rules." };
  }
  function renderIntegrityPossibleReport(list, report) {
    const open = new Set([...list.querySelectorAll("details[open][data-integrity-possible-check]")].map(node => node.dataset.integrityPossibleCheck));
    const openPairs = new Set([...list.querySelectorAll("details[open][data-integrity-possible-group]")].map(node => node.dataset.integrityPossibleGroup));
    list.replaceChildren(); if (!report) return;
    report.checks.forEach(check => {
      const category = document.createElement("details"); category.className = "admin-integrity__technical"; category.dataset.integrityPossibleCheck = check.collection; category.open = open.has(check.collection);
      integrityText(category, "summary", `${check.label} · ${check.count === null ? `${check.sampleCount} known candidate pairs · Incomplete coverage` : `${check.count} candidate pairs`}`);
      integrityText(category, "p", `${check.state}: ${check.reason}`).setAttribute("data-integrity-possible-state", "");
      integrityText(category, "p", check.verified ? "Verified bounded matching coverage." : "Coverage is unavailable or limited.").setAttribute("data-integrity-possible-verification", "");
      integrityText(category, "p", `Eligible source rows: ${check.eligibleRows === null ? "Not available" : check.eligibleRows}; unassessed rows: ${check.unassessedRows === null ? "Not available" : check.unassessedRows}; rows checked: ${check.scannedRows === null ? "Not available" : check.scannedRows}.`);
      integrityText(category, "p", `Showing ${check.groups.length} of ${check.sampleCount} known candidate pairs. At most 10 pairs per archive are previewed; additional previews and pagination are unavailable.`);
      check.groups.forEach(group => {
        const key = JSON.stringify([check.collection, ...group.records.map(record => record.id).sort()]), entry = document.createElement("details"); entry.className = "admin-integrity__technical admin-integrity__finding"; entry.dataset.integrityPossibleGroup = key; entry.open = openPairs.has(key);
        integrityText(entry, "summary", `Possible Match · ${group.records.map(record => record.name ?? "Name not available").join(" / ")}`);
        integrityText(entry, "p", "Review candidate only. Different stable identifiers share the following supported evidence; this is not a confirmed duplicate.");
        const evidence = document.createElement("dl"); group.evidence.forEach(item => { integrityText(evidence, "dt", `${item.field} · ${item.kind}`); integrityText(evidence, "dd", item.value); }); entry.append(evidence);
        if (group.evidenceLimited) integrityText(entry, "p", "Some matching evidence is redacted or unavailable; review of this candidate is limited.");
        if (check.rule === "people_name_category_context") integrityText(entry, "p", "Shared reported band or team text is corroboration only; it is not a verified affiliation ID or proof that two people are one identity.");
        const comparison = document.createElement("div"); comparison.className = "admin-integrity__comparison"; comparison.setAttribute("data-integrity-possible-comparison", "");
        group.records.forEach((record, i) => {
          const card = document.createElement("article"); card.className = "admin-integrity__comparison-record"; card.setAttribute("data-integrity-possible-record", ""); integrityText(card, "h4", `Record ${i + 1}${record.name === null ? "" : ` · ${record.name}`}`);
          const facts = document.createElement("dl"); check.fields.forEach(field => { const status = group.comparison.find(item => item.field === field)?.status || "Unknown"; integrityText(facts, "dt", `${field} · ${status}`); const value = integrityText(facts, "dd", field === "show_date" ? record.fields[field] === null ? "NULL" : record.fields[field] : duplicateDisplayValue(record.fields[field], field, record.truncatedFields.includes(field))); value.dataset.integrityComparisonState = status; }); card.append(facts); comparison.append(card);
        }); entry.append(comparison); integrityText(entry, "p", "Comparisons describe stored preview values. Normalized evidence can match despite different stored text. Missing, truncated and redacted values are Unknown."); category.append(entry);
      }); list.append(category);
    });
    if (report.embeddedReason) integrityText(list, "p", `Embedded matches: Unavailable. ${report.embeddedReason}`);
    if (report.warnings.length) { const warnings = document.createElement("ul"); report.warnings.forEach(warning => integrityText(warnings, "li", warning)); list.append(warnings); }
    if (report.limited) integrityText(list, "p", "Some displayed evidence is omitted or redacted. Omitted evidence is not verified.");
    if (report.technicalLimited) integrityText(list, "p", "The Technical Response is abbreviated; available record comparisons are displayed separately.");
    const technical = document.createElement("details"); technical.className = "admin-integrity__technical"; integrityText(technical, "summary", "Technical Response"); integrityText(technical, "p", "Bounded and redacted response. No confidence percentage, edit or merge action is supplied."); integrityText(technical, "pre", report.technical); list.append(technical);
  }
  function renderIntegrityPossible(archive, section) {
    const result = integrityPossibleResults.get(section), report = result.report, exactResult = integrityDuplicateResults.get(section);
    const category = archive.querySelector('[data-integrity-category="duplicates"]'), possible = category.querySelector('[data-integrity-duplicate-kind="possible"]');
    const known = report?.checks.reduce((sum, check) => sum + check.sampleCount, 0) || 0, complete = report && report.checks.every(check => check.verified);
    const summary = report ? `${integrityHistoricalLabel(result.state, result.stale)} · ${known} ${complete ? "candidate pairs" : "known candidate pairs · Incomplete or limited coverage"}` : result.state === "Checking" ? "Checking" : result.attempted ? `${result.state}: ${result.reason}` : "Not checked · Separate manual action";
    possible.querySelector("[data-integrity-total]").textContent = summary;
    possible.querySelector("[data-integrity-empty]").textContent = `${report || result.attempted ? result.reason : "Use Check Possible Matches to run these bounded review checks manually."} Last report: ${formatAdminDateTime(report?.checkedAt, "Not available")}. Last attempt: ${formatAdminDateTime(result.checkedAt, "Not available")}. No match is confirmed automatically.`;
    if (integrityPossibleRendered.get(section) !== report) { renderIntegrityPossibleReport(possible.querySelector("[data-integrity-findings]"), report); integrityPossibleRendered.set(section, report); }
    for (const check of report?.checks || []) {
      const entry = possible.querySelector(`[data-integrity-possible-check="${check.collection}"]`); if (!entry) continue;
      entry.dataset.integrityState = result.stale ? "Stale" : check.state; entry.querySelector("[data-integrity-possible-state]").textContent = `${integrityHistoricalLabel(check.state, result.stale)}: ${check.reason}`;
      entry.querySelector("[data-integrity-possible-verification]").textContent = integrityHistoricalLabel(check.verified ? "Verified bounded matching coverage" : "Coverage unavailable or limited", result.stale);
    }
    const state = ["Checking", "Error", "Warning", "Unavailable"].find(value => [exactResult.state, result.state].includes(value)) || "Healthy";
    category.dataset.integrityState = exactResult.stale || result.stale ? "Stale" : state;
    category.querySelector("[data-integrity-total]").textContent = `Exact identifiers — ${integrityHistoricalLabel(exactResult.state, exactResult.stale)}. Possible matches — ${summary}.`;
    const dates = [exactResult.report?.checkedAt, report?.checkedAt].filter(value => parseAdminTimestamp(value)).sort(), checked = category.querySelector("[data-integrity-category-checked]"), latest = dates.at(-1);
    checked.textContent = formatAdminDateTime(latest, "Not available"); if (latest) checked.dateTime = latest; else checked.removeAttribute("datetime");
  }
  async function checkIntegrityPossibleSource(archive, run) {
    const controller = new AbortController(); run.controllers.add(controller); const privateToken = bearer;
    let http = null, timedOut = false, next = { state: "Unavailable", reason: "Possible-match request could not be verified.", report: null };
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${integrityPossiblePath(archive)}`, { method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${privateToken}` }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal }); http = response.status;
      if (http === 401 || http === 403) { if (integrityCurrent(run)) { cancelIntegrity(); clearSession(); clearPassword(); present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue."); } try { await response.body?.cancel(); } catch { /* Authorization errors cannot become report content. */ } }
      else if (!response.ok) { next = { ...next, state: "Error", reason: `HTTP ${http}: possible-match source unavailable.` }; try { await response.body?.cancel(); } catch { /* Preserve the known error outcome. */ } }
      else { const parsed = await boundedEndpointJson(response, run, controller); if (parsed.unavailable) next.reason = "Response exceeds the 128 KiB safety limit."; else if (parsed.unsupported) { next.reason = "Bounded reading is unavailable."; controller.abort(); } else if (parsed.invalid || !validateIntegrityPossibleEnvelope(parsed.data, archive)) { next.state = "Error"; next.reason = "The possible-match response contract is unverified."; controller.abort(); } else { const report = projectIntegrityPossibleReport(parsed.data, archive); next = { state: report.state, reason: report.reason, report }; } }
    } catch { if (timedOut) next.reason = "Request exceeded 15 seconds."; else if (!controller.signal.aborted && http !== null) { next.state = "Error"; next.reason = "The possible-match response could not be read."; } }
    finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...next, http, checkedAt: new Date().toISOString() };
  }
  async function checkPossibleIntegrity() {
    if (integrityRun || !integrityPanel?.open || !integrityPossibleButton || !prepareStationEntry() || !integrityAllowed()) return;
    const run = { generation: ++integrityGeneration, kind: "possible", total: 2, pending: new Set(["music-possible", "wrestling-possible"]), controllers: new Set(), readers: new Set(), timers: new Set() }; integrityRun = run;
    for (const archive of ["music", "wrestling"]) integrityPossibleResults.set(archive, { ...integrityPossibleResults.get(archive), state: "Checking", attempted: true, reason: "Checking bounded possible-match evidence…" }); renderIntegrity();
    await Promise.all(["music", "wrestling"].map(async archive => { if (!integrityCurrent(run)) return; const next = await checkIntegrityPossibleSource(archive, run); if (!integrityCurrent(run)) return; const previous = integrityPossibleResults.get(archive); if (next.report) next.report.checkedAt = next.checkedAt; integrityPossibleResults.set(archive, { ...next, attempted: true, report: next.report || previous.report, stale: !next.report && Boolean(previous.report) }); run.pending.delete(`${archive}-possible`); renderIntegrity(); }));
    if (!integrityCurrent(run)) return; integrityRun = null; integrityLastChecked = new Date().toISOString(); integrityLastOperation = { kind: "possible", total: 2 }; renderIntegrity();
  }
  function integrityHistoricalLabel(label, stale) { return stale ? `${label} · Stale (previous result)` : label; }
  function integrityText(parent, tag, text, className) {
    const node = document.createElement(tag); if (className) node.className = className; node.textContent = text; parent.append(node); return node;
  }
  function renderIntegrityChecks(archive, report, stale = false) {
    const list = archive.querySelector('[data-integrity-category="missing"] [data-integrity-findings]');
    list.replaceChildren(...(report?.checks || []).map(check => {
      const article = document.createElement("article"); article.className = "admin-integrity__finding"; article.dataset.integrityCheck = check.key;
      article.dataset.integrityState = stale ? "Stale" : check.state;
      integrityText(article, "h4", check.label);
      const facts = document.createElement("dl");
      [["Status", integrityHistoricalLabel(check.state, stale), "data-integrity-check-status"], ["Reported count", check.count === null ? "Not available" : String(check.count)], ["Verification", integrityHistoricalLabel(check.verified ? "Verified source count" : "Unavailable or limited", stale), "data-integrity-check-verification"]].forEach(([label, value, hook]) => { integrityText(facts, "dt", label); const detail = integrityText(facts, "dd", value); if (hook) detail.setAttribute(hook, ""); });
      article.append(facts); integrityText(article, "p", check.meaning); integrityText(article, "p", check.reason);
      integrityText(article, "p", "Affected records and comparison pairs are not provided by this aggregate endpoint."); return article;
    }));
    const facts = archive.querySelector("[data-integrity-facts]"); facts.replaceChildren();
    if (!report) integrityText(facts, "p", "No source report is available.");
    else {
      integrityText(facts, "p", `Report timestamp: ${formatAdminDateTime(report.generatedAt, "Not available")}`);
      integrityText(facts, "p", `Backend warnings: ${report.warningCount}. Operational or unknown messages: ${report.operationalCount}.`);
      integrityText(facts, "p", "The relationship-owned peopleMissingBands metric is excluded from these checks. This source does not supply duplicate, field-consistency or affected-record diagnostics.");
      if (report.warnings.length) { const list = document.createElement("ul"); report.warnings.forEach(warning => integrityText(list, "li", warning)); facts.append(list); }
      if (report.omittedRelationshipNotices) integrityText(facts, "p", `${report.omittedRelationshipNotices} relationship-only notices are omitted from this view; they are not Data Integrity findings.`);
      if (report.readableWarningCount > report.warnings.length || report.limited) integrityText(facts, "p", "Some response content is omitted by safety limits; this display is incomplete.");
    }
    archive.querySelector("[data-integrity-json]").textContent = report?.technical || "No report loaded.";
  }
  function updateIntegrityCheckLabels(archive, report, stale) {
    (report?.checks || []).forEach(check => {
      const article = archive.querySelector(`[data-integrity-check="${check.key}"]`); if (!article) return;
      article.dataset.integrityState = stale ? "Stale" : check.state;
      article.querySelector("[data-integrity-check-status]").textContent = integrityHistoricalLabel(check.state, stale);
      article.querySelector("[data-integrity-check-verification]").textContent = integrityHistoricalLabel(check.verified ? "Verified source count" : "Unavailable or limited", stale);
    });
  }
  function renderIntegrity(renderReport = false, progress, changedSource = null) {
    if (!integrityPanel || !integrityProgress || !integrityChecked) return;
    const sources = { music: integrityResult, wrestling: wrestlingIntegrityResult }, total = integrityRun?.total || integrityLastOperation?.total || 4, completed = integrityRun ? total - integrityRun.pending.size : total;
    const states = [...Object.values(sources), ...integrityDuplicateResults.values(), ...integrityPossibleResults.values()].map(result => result.state);
    integrityPanel.dataset.integrityState = integrityRun ? "Checking" : states.includes("Error") ? "Error" : states.includes("Warning") ? "Warning" : states.every(state => state === "Healthy") ? "Healthy" : "Unavailable";
    integrityProgress.textContent = progress || (integrityRun ? integrityRun.kind === "possible" ? `Possible matches: ${completed} / 2 checked.` : `Checking ${completed} / ${total} sources.` : integrityLastChecked ? integrityLastOperation?.kind === "possible" ? `Possible matches: ${total} / 2 checked.` : `Complete: ${total} / ${total} sources checked.` : "No integrity checks have run.");
    integrityChecked.textContent = formatAdminDateTime(integrityLastChecked, "Not available");
    if (integrityLastChecked) integrityChecked.dateTime = integrityLastChecked; else integrityChecked.removeAttribute("datetime");
    for (const section of ["music", "wrestling"]) {
      const archive = integrityArchives.get(section); if (!archive) continue;
      const result = sources[section], report = result.report;
      const archivePresentation = integrityArchivePresentation(result, integrityDuplicateResults.get(section), integrityPossibleResults.get(section));
      archive.dataset.integrityState = archivePresentation.state;
      archive.querySelector("[data-integrity-status]").textContent = archivePresentation.text;
      archive.querySelector("[data-integrity-scope]").textContent = section === "music" ? "Four blank-field aggregates and the separately reported exact identifier checks. Possible matching uses its separate manual control; incomplete coverage remains unassessed. Missing-data counts may overlap." : "Seven required-source-field checks and the separately reported exact identifier checks. Optional fields are not errors. Embedded participant validation and consistency audits remain unavailable; possible matching uses its separate manual control, with incomplete coverage marked unassessed.";
      archive.querySelectorAll("[data-integrity-entity]").forEach(node => {
        const entity = node.dataset.integrityEntity, checks = report?.checks.filter(check => check.entity === entity) || [];
        if (section === "wrestling" && entity === "matches") node.textContent = !report ? "Not available · Participant validation unavailable" : report.counts.embeddedEntries !== null ? `${report.counts.embeddedEntries} embedded entries · Participant validation unavailable` : report.coverage?.count !== null && report.coverage?.count !== undefined ? `${report.coverage.count} known-array entries (partial count) · Participant validation unavailable` : "Not available · Participant validation unavailable";
        else node.textContent = checks.length ? `${checks.filter(check => check.count !== null).length} / ${checks.length} source counts available` : "Not available";
      });
      archive.querySelectorAll("[data-integrity-category]").forEach(category => {
        if (category.dataset.integrityCategory === "duplicates") return;
        const missing = category.dataset.integrityCategory === "missing", checks = missing ? report?.checks || [] : [];
        category.dataset.integrityState = checks.length ? result.stale ? "Stale" : report.state : "Unavailable";
        category.querySelector("[data-integrity-total]").textContent = checks.length ? `${integrityHistoricalLabel(report.state, result.stale)} · ${checks.filter(check => check.count > 0).length} checks with findings · ${checks.filter(check => !check.verified).length} unverified` : "Unavailable";
        const checked = category.querySelector("[data-integrity-category-checked]"), checkedAt = checks.length ? report.checkedAt : null;
        checked.textContent = formatAdminDateTime(checkedAt, "Not available"); if (checkedAt) checked.dateTime = checkedAt; else checked.removeAttribute("datetime");
        const empty = category.querySelector("[data-integrity-empty]");
        if (category.dataset.integrityCategory !== "duplicates") empty.textContent = missing ? report ? section === "music" ? "Each count describes its own source predicate; no record samples are returned." : "Each count describes its own source predicate; up to 10 affected-record examples per check are shown when available." : `Run Check All Integrity to request the supported ${section === "music" ? "Music aggregates" : "Wrestling missing-data checks"}.` : "No approved lightweight source provides these checks.";
      });
      if (renderReport && (!changedSource || changedSource === section)) { if (section === "music") renderIntegrityChecks(archive, report, result.stale); else renderWrestlingIntegrityChecks(archive, report, result.stale); }
      updateIntegrityCheckLabels(archive, report, result.stale);
      renderIntegrityDuplicates(archive, section);
    }
    updateIntegrityControl();
  }
  function cancelIntegrity() {
    integrityGeneration += 1; const run = integrityRun; integrityRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      if (run.pending.has("music")) integrityResult = { ...integrityResult, state: "Unavailable", stale: Boolean(integrityResult.report), reason: "Request canceled; previous data may be stale." };
      if (run.pending.has("wrestling")) wrestlingIntegrityResult = { ...wrestlingIntegrityResult, state: "Unavailable", stale: Boolean(wrestlingIntegrityResult.report), reason: "Request canceled; previous data may be stale." };
      for (const archive of ["music", "wrestling"]) if (run.pending.has(`${archive}-duplicates`)) { const previous = integrityDuplicateResults.get(archive); integrityDuplicateResults.set(archive, { ...previous, state: "Unavailable", stale: Boolean(previous.report), reason: "Request canceled; previous identifier data may be stale." }); }
      for (const archive of ["music", "wrestling"]) if (run.pending.has(`${archive}-possible`)) { const previous = integrityPossibleResults.get(archive); integrityPossibleResults.set(archive, { ...previous, state: "Unavailable", stale: Boolean(previous.report), reason: "Request canceled; previous possible-match data may be stale." }); }
    }
    renderIntegrity(false, run ? `Canceled${run.kind === "possible" ? " possible matches" : ""}: ${(run.total || 4) - run.pending.size} / ${run.total || 4} sources checked.` : undefined);
  }
  function resetIntegrity() {
    cancelIntegrity(); integrityResult = emptyIntegrityResult(); wrestlingIntegrityResult = emptyIntegrityResult(); integrityLastChecked = null;
    for (const archive of ["music", "wrestling"]) { integrityDuplicateResults.set(archive, emptyIntegrityResult()); integrityPossibleResults.set(archive, { ...emptyIntegrityResult(), attempted: false }); } integrityDuplicateRendered.clear(); integrityPossibleRendered.clear(); integrityLastOperation = null;
    if (integrityPanel) { integrityPanel.open = false; integrityPanel.querySelectorAll("details").forEach(node => { node.open = false; }); }
    renderIntegrity(true);
  }
  function integrityCurrent(run) {
    if (integrityRun !== run || run.generation !== integrityGeneration) return false;
    if (!integrityAllowed()) { cancelIntegrity(); prepareStationEntry(); return false; }
    return true;
  }
  async function checkIntegritySource(section, run) {
    const controller = new AbortController(); run.controllers.add(controller);
    const privateToken = bearer, protectedSource = section === "wrestling";
    let http = null, timedOut = false, next = { state: "Unavailable", reason: "Source request could not be verified.", report: null };
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${protectedSource ? wrestlingIntegrityPath : "/api/status/music"}`, {
        method: "GET", headers: protectedSource ? { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${privateToken}` } : { Accept: "application/json" },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal
      });
      http = response.status;
      if (protectedSource && (http === 401 || http === 403)) {
        if (integrityCurrent(run)) { cancelIntegrity(); clearSession(); clearPassword(); present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue."); }
        try { await response.body?.cancel(); } catch { /* Authorization errors cannot become report content. */ }
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (!response.ok) next = { ...next, state: "Error", reason: `HTTP ${http}: source unavailable.` };
        if (parsed.unavailable) next.reason = "Response exceeds the 128 KiB limit.";
        else if (parsed.unsupported) { next.reason = "Bounded reading is unavailable."; controller.abort(); }
        else if (parsed.invalid) { next.state = "Error"; next.reason = "Invalid JSON response."; controller.abort(); }
        else if (response.ok) {
          if (!(protectedSource ? validateWrestlingIntegrityEnvelope(parsed.data) : validateIntegrityEnvelope(parsed.data))) { next.state = "Error"; next.reason = "Response contract is unverified."; }
          else { const report = protectedSource ? projectWrestlingIntegrityReport(parsed.data) : projectIntegrityReport(parsed.data); next = { state: report.state, reason: report.reason, report }; }
        }
      }
    } catch {
      if (timedOut) next.reason = "Request exceeded 15 seconds.";
      else if (!controller.signal.aborted && http !== null) { next.state = "Error"; next.reason = "Response could not be read."; }
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...next, http, checkedAt: new Date().toISOString() };
  }
  async function checkAllIntegrity() {
    if (integrityRun || !integrityPanel?.open) return;
    if (!prepareStationEntry() || !integrityAllowed()) return;
    const sources = ["music", "wrestling", "music-duplicates", "wrestling-duplicates"], queue = [...sources];
    const run = { generation: ++integrityGeneration, kind: "integrity", total: 4, pending: new Set(sources), controllers: new Set(), readers: new Set(), timers: new Set() };
    integrityRun = run;
    integrityResult = { ...integrityResult, state: "Checking", reason: "Checking selected Music aggregates…" };
    wrestlingIntegrityResult = { ...wrestlingIntegrityResult, state: "Checking", reason: "Checking selected Wrestling source fields…" };
    for (const archive of ["music", "wrestling"]) integrityDuplicateResults.set(archive, { ...integrityDuplicateResults.get(archive), state: "Checking", reason: "Checking exact raw identifiers…" }); renderIntegrity();
    const worker = async () => {
      while (queue.length) {
        if (!integrityCurrent(run)) return;
        const source = queue.shift(), duplicate = source.endsWith("-duplicates"), archive = duplicate ? source.slice(0, -11) : source;
        const next = await (duplicate ? checkIntegrityDuplicateSource(archive, run) : checkIntegritySource(archive, run)); if (!integrityCurrent(run)) return;
        const previous = duplicate ? integrityDuplicateResults.get(archive) : archive === "music" ? integrityResult : wrestlingIntegrityResult;
        if (next.report) next.report.checkedAt = next.checkedAt;
        const result = { ...next, report: next.report || previous.report, stale: !next.report && Boolean(previous.report) };
        if (duplicate) integrityDuplicateResults.set(archive, result); else if (archive === "music") integrityResult = result; else wrestlingIntegrityResult = result;
        run.pending.delete(source); renderIntegrity(true, undefined, source);
      }
    };
    await Promise.all([worker(), worker()]);
    if (!integrityCurrent(run)) return;
    integrityRun = null; integrityLastChecked = new Date().toISOString(); integrityLastOperation = { kind: "integrity", total: 4 }; renderIntegrity();
  }
  integrityButton?.addEventListener("click", checkAllIntegrity);
  integrityPossibleButton?.addEventListener("click", checkPossibleIntegrity);
  integrityPanel?.addEventListener("toggle", () => { if (integrityPanel.open && available() && stage.dataset.adminView === "database") { prepareStationEntry(); updateIntegrityControl(); } });
  renderIntegrity(true);


  // Imports reads only the versioned, read-only reporting contract after a safe deployment-capability check.
  const importsOverview = importsPanel?.querySelector("[data-admin-import-overview]");
  const importsRefresh = importsPanel?.querySelector("[data-imports-refresh]");
  const importsMessage = importsPanel?.querySelector("[data-imports-message]");
  const importsChecked = importsPanel?.querySelector("[data-imports-checked]");
  const importsArchives = Object.freeze({ music: Object.freeze(["bands", "shows", "people", "venues"]), wrestling: Object.freeze(["shows", "people", "venues"]) });
  const IMPORT_AUTOMATIC_LOAD_COST_VERIFIED = false; // Owner requires measured PostgreSQL query cost before automatic loading.
  const importsResults = new Map(Object.keys(importsArchives).map(archive => [archive, emptyImportReport()]));
  let importsGeneration = 0, importsRun = null, importsAutoAttempted = false, importsLastChecked = null, importsCapabilityBlocked = false;
  function emptyImportReport(reason = "No report has been checked.") { return { state: "Not Checked", reason, report: null, stale: false, checkedAt: null, http: null }; }
  function importsOverviewAllowed() {
    return canEnterStation() && stage.dataset.adminView === "imports" && importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && importsOverview && importsRefresh && importsMessage && importsChecked;
  }
  function updateImportOverviewControl() {
    if (!importsRefresh) return;
    importsRefresh.disabled = !importsOverviewAllowed() || importsRun !== null;
    importsRefresh.setAttribute("aria-disabled", String(importsRefresh.disabled)); importsRefresh.setAttribute("aria-busy", String(importsRun !== null));
  }
  function importReportTime(node, value) {
    if (!node) return;
    const valid = parseAdminTimestamp(value);
    node.textContent = valid ? formatAdminDateTime(value, "Not available") : "Not available";
    if (valid) { node.dateTime = value; node.title = formatAdminDateTime(value); }
    else { node.removeAttribute("datetime"); node.removeAttribute("title"); }
  }
  function importScalar(value, length = 1024) { return value === null || typeof value === "string" && value.length <= length; }
  function importCount(value) { return value === null || diagnosticCount(value); }
  function validateImportReport(data, archive) {
    if (!Object.prototype.hasOwnProperty.call(importsArchives, archive)) return false;
    if (!diagnosticObject(data) || typeof data.ok !== "boolean" || data.ok === false && data.availability !== "Unavailable" || data.route !== "/api/admin/import-history/latest" || data.source !== "postgres" || data.section !== archive || !parseAdminTimestamp(data.generatedAt) ||
        !diagnosticObject(data.database) || typeof data.database.connected !== "boolean" || !["Available", "Partial", "Unavailable"].includes(data.availability) ||
        !Array.isArray(data.items) || data.items.length > importsArchives[archive].length || !Array.isArray(data.warnings) || data.warnings.length > 10 || !data.warnings.every(value => typeof value === "string" && value.length <= 2048) ||
        !diagnosticObject(data.coverage) || typeof data.coverage.schemaAvailable !== "boolean" || !Array.isArray(data.coverage.datasets) || data.coverage.datasets.length !== importsArchives[archive].length ||
        !diagnosticObject(data.limits) || data.limits.maxItems !== importsArchives[archive].length || data.limits.maxMessages !== 10 || data.limits.queryTimeoutMs !== 2000) return false;
    const seen = new Set(), coverage = new Map();
    for (const item of data.coverage.datasets) {
      if (!diagnosticObject(item) || item.section !== archive || !importsArchives[archive].includes(item.category) || coverage.has(item.category) || !["Available", "Unavailable"].includes(item.state) || !importScalar(item.reason, 2048)) return false;
      coverage.set(item.category, item);
    }
    for (const item of data.items) {
      if (!diagnosticObject(item) || item.section !== archive || item.dataset !== `${archive}.${item.category}` || !importsArchives[archive].includes(item.category) || seen.has(item.category) || coverage.get(item.category)?.state !== "Available" ||
          !(item.id === null || Number.isSafeInteger(item.id) && item.id > 0) || !importScalar(item.status, 320) || !importScalar(item.error_message, 2048) ||
          !["rows_fetched", "rows_imported", "rows_inserted", "rows_updated", "rows_skipped", "total_rows_after_import", "warnings_count", "errors_count"].every(key => importCount(item[key])) || item.rows_failed !== null || !diagnosticObject(item.metric_provenance) || typeof item.details_limited !== "boolean" ||
          !["started_at", "finished_at", "created_at"].every(key => item[key] === null || item[key] === "" || typeof item[key] === "string" && parseAdminTimestamp(item[key])) ||
          !["warnings", "errors"].every(key => item[key] === null || Array.isArray(item[key]) && item[key].length <= 10 && item[key].every(value => typeof value === "string" && value.length <= 2048))) return false;
      if (item.startedAt !== undefined && item.startedAt !== item.started_at || item.finishedAt !== undefined && item.finishedAt !== item.finished_at ||
          item.warnings_count !== null && (item.warnings === null || item.warnings_count < item.warnings.length) || item.errors_count !== null && (item.errors === null || item.errors_count < item.errors.length) ||
          item.warnings_count === null && item.warnings?.length > 0 || item.errors_count === null && item.errors?.length > 0) return false;
      for (const key of ["rows_fetched", "rows_imported", "rows_inserted", "rows_updated", "rows_skipped", "total_rows_after_import"]) {
        const provenance = item.metric_provenance[key], value = item[key];
        if (!["stored_positive", "explicit_zero", "stored_explicit", "unavailable", "conflict"].includes(provenance) ||
            value === null && !["unavailable", "conflict"].includes(provenance) ||
            value === 0 && !["explicit_zero", "stored_explicit"].includes(provenance) ||
            value > 0 && !["stored_positive", "stored_explicit"].includes(provenance) || item.status === "running" && value !== null) return false;
      }
      if ((item.warnings_count > 10 || item.errors_count > 10) && !item.details_limited) return false;
      seen.add(item.category);
    }
    if ([...coverage].some(([category, value]) => value.state === "Available" && !seen.has(category))) return false;
    if ((!data.database.connected || !data.coverage.schemaAvailable) && data.items.length) return false;
    if (data.availability === "Available" && (!data.database.connected || !data.coverage.schemaAvailable || seen.size !== importsArchives[archive].length)) return false;
    if (data.availability === "Partial" && data.items.length === 0 || data.availability === "Unavailable" && data.items.length !== 0) return false;
    return true;
  }
  function projectImportReport(data, archive) {
    const technical = safeIntegrityValue(data), warnings = safeIntegrityValue(data.warnings).data;
    const items = new Map();
    for (const item of data.items) {
      const safe = safeIntegrityValue(item), value = diagnosticObject(safe.data) ? safe.data : Object.create(null);
      const status = typeof value.status === "string" ? value.status.trim().toLowerCase() : "";
      const statusLabel = ({ success: "Success", running: "Running", warning: "Warning", failed: "Failed", error: "Error" })[status] || "Not available";
      const problems = status === "failed" || status === "error" || item.errors_count > 0 || Boolean(item.error_message);
      const inconsistentTime = item.started_at && item.finished_at && Date.parse(item.finished_at) < Date.parse(item.started_at);
      const caution = status === "warning" || item.warnings_count > 0 || item.details_limited || inconsistentTime || !["success", "running", "warning", "failed", "error"].includes(status) || safe.limited;
      items.set(item.category, { ...value, statusLabel, state: problems ? "Error" : caution ? "Warning" : status === "running" ? "Running" : "Available", lastImport: item.started_at || null, inconsistentTime });
    }
    const coverage = new Map(data.coverage.datasets.map(item => [item.category, safeIntegrityValue(item).data]));
    const state = [...items.values()].some(item => item.state === "Error") ? "Error" : data.availability === "Unavailable" ? "Unavailable" :
      data.availability === "Partial" ? "Partial" : data.warnings.length || [...items.values()].some(item => ["Warning", "Running"].includes(item.state)) ? "Warning" : "Available";
    return { state, items, coverage, warnings: Array.isArray(warnings) ? warnings : [], technical: technical.text, technicalLimited: technical.limited };
  }
  function importText(parent, tag, value) { const node = document.createElement(tag); node.textContent = String(value); parent.appendChild(node); return node; }
  function renderImportArchive(archive) {
    const group = importsPanel?.querySelector(`[data-imports-archive="${archive}"]`), result = importsResults.get(archive); if (!group || !result) return;
    group.dataset.importsState = result.stale ? "Stale" : result.state;
    const label = result.stale ? `Stale ${result.state}` : result.state;
    const note = group.querySelector("[data-imports-archive-note]");
    note.textContent = `${label}. ${result.reason}${result.checkedAt ? ` Last checked: ${formatAdminDateTime(result.checkedAt)}.` : ""}`;
    const archiveIssues = group.querySelector("[data-imports-archive-issues]");
    if (archiveIssues && archiveIssues._importReport !== result.report) { archiveIssues._importReport = result.report; archiveIssues.replaceChildren(); (result.report?.warnings || []).forEach(value => importText(archiveIssues, "p", value)); }
    for (const category of importsArchives[archive]) {
      const card = group.querySelector(`[data-imports-collection="${archive}-${category}"]`), item = result.report?.items.get(category), coverage = result.report?.coverage.get(category); if (!card) continue;
      const field = key => card.querySelector(`[data-imports-field="${key}"]`);
      card.dataset.importsState = result.stale ? "Stale" : item?.state || result.state;
      field("status").textContent = item ? `${result.stale ? "Stale — " : ""}${item.statusLabel}` : "Not available";
      importReportTime(field("lastImport"), item?.lastImport || null);
      for (const [key, source] of [["imported", "rows_imported"], ["updated", "rows_updated"], ["skipped", "rows_skipped"], ["failed", "rows_failed"]]) field(key).textContent = item && diagnosticCount(item[source]) ? String(item[source]) : "Not available";
      // Stable nodes and native disclosure state survive refresh failures, cancellation and unrelated source completion.
      if (card._importItem === item && card._importCoverage === coverage && card._importHasReport === Boolean(result.report)) continue;
      card._importItem = item; card._importCoverage = coverage; card._importHasReport = Boolean(result.report);
      const issues = card.querySelector("[data-imports-issues]"), details = card.querySelector("[data-imports-details]"); issues.replaceChildren(); details.replaceChildren();
      const addDetail = (key, value) => { const wrap = document.createElement("div"); importText(wrap, "dt", key); importText(wrap, "dd", value); details.appendChild(wrap); };
      if (!item) { importText(issues, "p", coverage?.reason || "No verified import history is available for this collection. Unknown counts are not zero."); continue; }
      if (item.error_message) importText(issues, "p", item.error_message);
      for (const [key, title] of [["warnings", "Warnings"], ["errors", "Errors"]]) {
        const count = item[key + "_count"];
        importText(issues, "p", count === null ? `${title}: Not available.` : `${title}: ${count} reported message${count === 1 ? "" : "s"}${count > item[key].length ? `; showing the first ${item[key].length}` : ""}.`);
        if (Array.isArray(item[key]) && item[key].length) { const list = document.createElement("ul"); item[key].forEach(value => importText(list, "li", value)); issues.appendChild(list); }
      }
      addDetail("Stored status", item.status === null ? "Not available" : item.status);
      addDetail("Started", formatAdminDateTime(item.started_at, "Not available")); addDetail("Completed", formatAdminDateTime(item.finished_at, "Not available"));
      if (item.inconsistentTime) importText(issues, "p", "The stored completion precedes the start. Import timing is unverified.");
      if (item.details_limited) importText(issues, "p", "The supplied message preview is limited or redacted. Unknown affected-record counts are not zero.");
      for (const [key, title] of [["rows_fetched", "Source rows fetched"], ["rows_inserted", "Inserted records"], ["total_rows_after_import", "Stored total after import"]]) addDetail(title, diagnosticCount(item[key]) ? item[key] : "Not available");
      addDetail("Processed / failed records", "Not available: these record counts are not stored. Message totals are not failed-record counts.");
      addDetail("Zero counts", "Zero is shown only with explicit source provenance; default or conflicting stored zeros remain unavailable.");
      addDetail("Import record ID", item.id === null ? "Not available" : item.id);
    }
    group.querySelector("[data-imports-json]").textContent = result.failureTechnical || result.report?.technical || "No report available.";
  }
  function renderImportOverview() {
    if (!importsOverview || !importsMessage) return;
    const results = [...importsResults.values()];
    const state = importsRun ? "Checking" : results.some(value => value.stale) ? "Stale" : ["Error", "Warning", "Partial", "Unavailable"].find(value => results.some(item => item.state === value)) || (results.every(value => value.state === "Available") ? "Available" : "Not Checked");
    importsOverview.dataset.importsState = state;
    importsMessage.textContent = importsRun ? `Import reports: ${importsRun.completed} / 2 checked.` : importsCapabilityBlocked ? "Reporting unavailable; history not requested." : importsLastChecked ? `Import reports: 2 / 2 checked. ${state}.` : "Use Refresh Overview to check stored import reports. Automatic loading awaits verified query cost.";
    importReportTime(importsChecked, importsLastChecked);
    Object.keys(importsArchives).forEach(renderImportArchive);
    const candidates = results.flatMap(value => value.report ? [...value.report.items.values()].map(item => ({ item, stale: value.stale })) : []);
    const dated = candidates.filter(value => parseAdminTimestamp(value.item.lastImport)).sort((a, b) => Date.parse(b.item.lastImport) - Date.parse(a.item.lastImport) || (b.item.id || 0) - (a.item.id || 0));
    const latest = dated[0], summary = key => importsPanel.querySelector(`[data-imports-summary="${key}"]`);
    importReportTime(summary("latestTime"), latest?.item.lastImport || null);
    if (summary("latestStatus")) summary("latestStatus").textContent = latest ? `${latest.stale ? "Stale — " : ""}${latest.item.statusLabel}` : "Not available";
    // The latest-started attempt owns the summary; message counts never become failed-record counts.
    if (summary("processed")) summary("processed").textContent = "Not available";
    if (summary("issueCount")) summary("issueCount").textContent = latest ? `Warnings: ${diagnosticCount(latest.item.warnings_count) ? latest.item.warnings_count : "Not available"} · Errors: ${diagnosticCount(latest.item.errors_count) ? latest.item.errors_count : "Not available"}` : "Not available";
    const qualifier = importsPanel.querySelector("[data-imports-summary-note]");
    if (qualifier) qualifier.textContent = "Summary describes the latest-started reported attempt, including an import still running. Coverage may be partial or stale; unknown histories cannot establish an archive-wide latest import.";
    updateImportOverviewControl();
  }
  function cancelImportOverview() {
    importsGeneration += 1; const run = importsRun; importsRun = null;
    if (run) {
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      for (const archive of run.pending) { const previous = importsResults.get(archive); importsResults.set(archive, { ...previous, state: "Unavailable", stale: Boolean(previous.report), reason: previous.report ? "Previous report retained; refresh canceled." : "Reporting request canceled before verification." }); }
      renderImportOverview();
    }
    updateImportOverviewControl();
  }
  function resetImportOverview() {
    cancelImportOverview(); importsAutoAttempted = false; importsLastChecked = null; importsCapabilityBlocked = false;
    for (const archive of Object.keys(importsArchives)) importsResults.set(archive, emptyImportReport());
    if (importsOverview) { importsOverview.open = false; importsOverview.querySelectorAll("details").forEach(node => { node.open = false; }); }
    renderImportOverview();
  }
  function importsCurrent(run) {
    if (importsRun !== run || run.generation !== importsGeneration) return false;
    if (!importsOverviewAllowed()) { cancelImportOverview(); prepareStationEntry(); return false; }
    return true;
  }
  function importReportingCapability(data) { return diagnosticObject(data) && data.ok === true && data.service === "vmpix-v3-data" && data.importReportingReadOnly === 1; }
  function applyImportOutcome(previous, next) {
    const retain = Boolean(previous.report?.items.size) && (!next.report || !next.report.items.size && ["Unavailable", "Error"].includes(next.state));
    return { ...next, report: retain ? previous.report : next.report, stale: retain,
      failureTechnical: retain ? next.report?.technical || null : null,
      reason: retain ? `${next.reason} Previous report retained as stale.${next.report?.warnings.length ? " " + next.report.warnings.join(" ") : ""}` : next.reason };
  }
  async function fetchImportSource(archive, run) {
    const controller = new AbortController(); run.controllers.add(controller); let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    let next = emptyImportReport(archive ? "The stored import report is unavailable." : "Read-only reporting capability was not verified."); next.state = "Unavailable";
    try {
      const response = await fetch(archive ? `https://vmpix-data.onrender.com/api/admin/import-history/latest?section=${archive}` : "https://vmpix-data.onrender.com/health", {
        method: "GET", headers: archive ? { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` } : { Accept: "application/json" },
        credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal
      }); http = response.status;
      if (archive && (http === 401 || http === 403)) {
        if (importsCurrent(run)) { cancelImportOverview(); clearSession(); clearPassword(); present("idle", http === 401 ? "Your session has expired or ended. Connect again." : "Access denied. Connect again to continue."); }
        try { await response.body?.cancel(); } catch {}
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) next.reason = "Reporting response exceeds the 128 KiB limit.";
        else if (parsed.unsupported) { next.reason = "Bounded response reading is unavailable."; controller.abort(); }
        else if (parsed.invalid) { next.state = "Error"; next.reason = "Reporting response is not valid JSON."; controller.abort(); }
        else if (!response.ok) { next.state = http >= 500 ? "Unavailable" : "Error"; next.reason = `HTTP ${http}: reporting source unavailable.`; if (archive && parsed.data?.availability === "Unavailable" && validateImportReport(parsed.data, archive)) next.report = projectImportReport(parsed.data, archive); }
        else if (!archive) { if (importReportingCapability(parsed.data)) next = { ...next, capable: true, reason: "Read-only reporting deployment verified." }; else next.reason = "This backend has not advertised the required read-only reporting contract. No import history request was sent."; }
        else if (!validateImportReport(parsed.data, archive)) { next.state = "Error"; next.reason = "The import reporting contract was not verified."; }
        else { const report = projectImportReport(parsed.data, archive); next = { ...next, state: report.state, report, reason: report.state === "Available" ? "Stored import history received. Missing metrics remain unavailable." : "Stored import history is partial or reports issues. Review collection details." }; }
      }
    } catch { if (timedOut) next.reason = "Reporting request exceeded 15 seconds."; else if (!controller.signal.aborted && http !== null) { next.state = "Error"; next.reason = "The reporting response could not be read."; } }
    finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...next, http, checkedAt: new Date().toISOString() };
  }
  async function refreshImportOverview() {
    if (importsRun || !importsOverview?.open || !prepareStationEntry() || !importsOverviewAllowed()) return;
    importsAutoAttempted = true; importsCapabilityBlocked = false;
    const run = { generation: ++importsGeneration, completed: 0, pending: new Set(Object.keys(importsArchives)), controllers: new Set(), readers: new Set(), timers: new Set() }; importsRun = run;
    for (const archive of Object.keys(importsArchives)) { const previous = importsResults.get(archive); importsResults.set(archive, { ...previous, state: "Checking", stale: Boolean(previous.report), reason: previous.report ? "Previous report; checking read-only reporting capability…" : "Checking read-only reporting capability…" }); }
    renderImportOverview();
    const capability = await fetchImportSource(null, run); if (!importsCurrent(run)) return;
    if (!capability.capable) {
      importsCapabilityBlocked = true;
      for (const archive of Object.keys(importsArchives)) { const previous = importsResults.get(archive); importsResults.set(archive, { ...capability, report: previous.report, stale: Boolean(previous.report) }); }
      run.completed = 2; run.pending.clear();
    } else await Promise.all(Object.keys(importsArchives).map(async archive => {
      if (!importsCurrent(run)) return;
      const next = await fetchImportSource(archive, run); if (!importsCurrent(run)) return;
      const previous = importsResults.get(archive); importsResults.set(archive, applyImportOutcome(previous, next));
      run.pending.delete(archive); run.completed += 1; renderImportOverview();
    }));
    if (!importsCurrent(run)) return;
    importsRun = null; importsLastChecked = new Date().toISOString(); renderImportOverview();
  }
  importsOverview?.addEventListener("toggle", () => {
    if (!importsOverview.open) return;
    if (IMPORT_AUTOMATIC_LOAD_COST_VERIFIED && !importsAutoAttempted) refreshImportOverview();
    else { prepareStationEntry(); updateImportOverviewControl(); }
  });
  importsRefresh?.addEventListener("click", refreshImportOverview);
  renderImportOverview();


  // Direct imports are an explicit user action. This controller is local to this Admin document, not a durable job service.
  const manualImportsPanel = importsPanel?.querySelector("[data-admin-manual-imports]");
  const manualImportsAll = manualImportsPanel?.querySelector("[data-manual-import-all]");
  const manualImportsProgress = manualImportsPanel?.querySelector("[data-manual-import-progress]");
  const manualImportsIndicator = deck?.querySelector("[data-manual-import-indicator]");
  const SHOW_RESOLVER_ROUTE = "/admin/smug/music/shows/resolve";
  const showResolverPanel = manualImportsPanel?.querySelector("[data-show-resolver]");
  const showResolverRequest = showResolverPanel?.querySelector("[data-show-resolver-request]");
  const showResolverLimit = showResolverPanel?.querySelector("[data-show-resolver-limit]");
  const showResolverConfirm = showResolverPanel?.querySelector("[data-show-resolver-confirm]");
  const showResolverExecute = showResolverPanel?.querySelector("[data-show-resolver-execute]");
  const showResolverMetrics = [["showsScanned", "Shows scanned"], ["showsResolved", "Shows resolved"], ["showsUnresolved", "Shows unresolved"], ["resolvedBandAlbums", "Album mappings resolved"], ["unresolvedBandAlbums", "Album mappings unresolved"], ["recordsUpdated", "Database records updated"], ["failures", "Failures"]];
  let showResolverRun = null, showResolverConfirmation = null;
  function emptyShowResolver(state = "Not Started", reason = "No resolution has been requested.") { return { state, reason, report: null, technical: null, messages: [], receivedAt: null }; }
  let showResolverResult = emptyShowResolver();
  const MANUAL_IMPORT_TIMEOUT_MS = 180000;
  const manualImportCatalog = Object.freeze([
    ["music-bands", "music", "bands", "Music Bands", "Music-Bands", "music_bands"],
    ["music-shows", "music", "shows", "Music Shows", "Music-Shows", "music_shows"],
    ["music-people", "music", "people", "Music People", "Music-People", "music_people"],
    ["music-venues", "music", "venues", "Music Venues", "Music-Venue", "music_venues"],
    ["wrestling-shows", "wrestling", "shows", "Wrestling Shows", "Wrestling-Matches", "wrestling_shows"],
    ["wrestling-people", "wrestling", "people", "Wrestling People", "Wrestling-People", "wrestling_people"],
    ["wrestling-venues", "wrestling", "venues", "Wrestling Venues", "Wrestling-Venue", "wrestling_venues"]
  ].map(([id, archive, category, label, source, table]) => Object.freeze({ id, archive, category, label, source, table, path: `/admin/import/${archive}/${category}?refresh=1`, route: `/admin/import/${archive}/${category}` })));
  const manualImportRows = new Map(manualImportCatalog.map(spec => [spec.id, manualImportsPanel?.querySelector(`[data-manual-import="${spec.id}"]`)]));
  const manualImportResults = new Map(manualImportCatalog.map(spec => [spec.id, emptyManualImport()]));
  let manualImportGeneration = 0, manualImportRun = null, manualImportLastState = "Idle";
  function emptyManualImport(state = "Not Started", reason = "No import has been requested.") { return { state, reason, metrics: null, technical: null, messages: [], completedAt: null, receivedAt: null, duration: null }; }
  function manualImportSessionReady() { return active && state === "authenticated" && bearer !== null && expiresAt > Date.now() && visualPhase === "ready"; }
  function manualImportCanStart() {
    return !censusRun && manualImportSessionReady() && available() && stage.dataset.adminView === "imports" && importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && manualImportsPanel?.open && manualImportsAll && manualImportsProgress && [...manualImportRows.values()].every(Boolean);
  }
  function updateManualImportControls() {
    updateShowResolverControls();
    updateCensusControls();
    const disabled = !manualImportCanStart() || manualImportRun !== null || showResolverRun !== null || showResolverConfirmation !== null;
    if (manualImportsAll) { manualImportsAll.disabled = disabled; manualImportsAll.setAttribute("aria-busy", String(manualImportRun !== null)); }
    manualImportRows.forEach((row, id) => { const button = row?.querySelector("[data-manual-import-run]"); if (!button) return; button.disabled = disabled; button.setAttribute("aria-busy", String(manualImportRun?.active === id)); button.textContent = manualImportRun?.active === id ? "Importing…" : "Run Import"; });
    if (manualImportsIndicator) {
      manualImportsIndicator.hidden = manualImportLastState === "Idle";
      manualImportsIndicator.textContent = manualImportRun?.active ? `Importing · ${manualImportCatalog.find(spec => spec.id === manualImportRun.active)?.label || "Archive"}` :
        manualImportLastState === "Success" ? "Import Complete" : manualImportLastState === "Warning" ? "Import Complete · Warning" : manualImportLastState === "Failed" ? "Import Failed" : manualImportLastState === "Busy" ? "Import not started" : manualImportLastState === "Unknown" ? "Import status unknown" : "";
    }
  }
  function renderManualImport(id) {
    const row = manualImportRows.get(id), result = manualImportResults.get(id); if (!row || !result) return;
    row.dataset.manualImportState = result.state;
    row.querySelector("[data-manual-import-state]").textContent = result.state;
    row.querySelector("[data-manual-import-reason]").textContent = result.reason;
    const metrics = row.querySelector("[data-manual-import-metrics]"); metrics.replaceChildren();
    const metric = (label, value) => { const wrap = document.createElement("div"); importText(wrap, "dt", label); importText(wrap, "dd", value); metrics.appendChild(wrap); };
    for (const [key, label] of [["written", "Records written (upserts)"], ["updated", "Updated records"], ["skipped", "Skipped records"], ["failed", "Failed records"]]) metric(label, diagnosticCount(result.metrics?.[key]) ? String(result.metrics[key]) : "Not available");
    metric("Execution time", diagnosticCount(result.duration) ? `${result.duration} ms` : "Not available");
    metric("Completed", formatAdminDateTime(result.completedAt, "Not available"));
    metric("Response received", formatAdminDateTime(result.receivedAt, "Not available"));
    const messages = row.querySelector("[data-manual-import-messages]"); messages.replaceChildren(); result.messages.forEach(value => importText(messages, "p", value));
    if (!result.messages.length) importText(messages, "p", result.technical ? "No additional readable warnings or errors were supplied." : "No response available.");
    row.querySelector("[data-manual-import-json]").textContent = result.technical || "No response available.";
    updateManualImportControls();
  }
  function manualImportKnownRoute(spec, value) { return value === spec.route || spec.id === "wrestling-people" && value === "/api/wrestling/people/import"; }
  function safeManualImportValue(input) {
    let nodes = 0;
    const credential = /admin[\s_-]*token|token|secret|password|passwd|hash|cookie|authorization|credential|api[\s_-]*key|bearer|private[\s_-]*key|database[\s_-]*url|postgres(?:ql)?:\/\//i;
    const visit = (value, depth) => {
      if (++nodes > 2500 || depth > 8) return "[Detail omitted: safety limit]";
      if (typeof value === "string") {
        if (credential.test(value)) return "[Sensitive detail redacted]";
        if (value.length > 2048) return "[Long detail omitted]";
        return value.replace(/https?:\/\/[^\s<>"']+/gi, "[URL omitted]");
      }
      if (Array.isArray(value)) return value.slice(0, 100).map(item => visit(item, depth + 1));
      if (diagnosticObject(value)) { const out = Object.create(null); for (const key of Object.keys(value).slice(0, 100)) { if (["__proto__", "prototype", "constructor"].includes(key)) continue; out[key] = credential.test(key) ? "[Sensitive detail redacted]" : visit(value[key], depth + 1); } return out; }
      return value;
    };
    return safeIntegrityValue(visit(input, 0));
  }
  function interpretManualImport(spec, data, http) {
    const unknown = emptyManualImport("Unknown", "Import completion could not be verified. It may still finish on the server. Verify in Import Overview before requesting another import.");
    if (!diagnosticObject(data)) return { ...unknown, stop: true };
    const safe = safeManualImportValue(data); unknown.technical = safe.text;
    if (http === 409 && data.locked === true) return { ...unknown, state: "Not Started", reason: "The backend reported an existing import lock. This request was not started; Run All stops here.", stop: true, busy: true };
    if (!manualImportKnownRoute(spec, data.route) || data.source !== spec.source || typeof data.ok !== "boolean") return { ...unknown, stop: true };
    const historyState = typeof data.importHistory?.status === "string" ? data.importHistory.status.trim().toLowerCase() : "";
    if (data.importHistory !== undefined && (!diagnosticObject(data.importHistory) || !["success", "warning", "failed", "error"].includes(historyState)) || data.ok === false && ["success", "warning"].includes(historyState)) return { ...unknown, stop: true };
    const completedAt = parseAdminTimestamp(data.importLock?.meta?.completedAt) ? data.importLock.meta.completedAt : null;
    const duration = diagnosticCount(data.importHistory?.duration_ms) ? data.importHistory.duration_ms : null;
    if (http >= 500 && data.ok === false && typeof data.error === "string" && data.error.trim()) return { ...emptyManualImport("Failed", "The backend reported failure. This does not establish that no data changed."), completedAt, duration, technical: safe.text, messages: [safeManualImportValue(data.error).data], stop: false };
    if (http !== 200 || data.ok !== true || data.table !== spec.table) return { ...unknown, stop: true };
    const value = diagnosticObject(safe.data) ? safe.data : Object.create(null);
    const messages = [];
    for (const key of ["warnings", "errors"]) if (Array.isArray(value[key])) for (const item of value[key].slice(0, 10)) {
      if (typeof item === "string") messages.push(`${key === "warnings" ? "Warning" : "Error"}: ${item}`);
      else if (diagnosticObject(item)) messages.push(`${key === "warnings" ? "Warning" : "Error"}: ${JSON.stringify(item)}`);
    }
    if (typeof value.error === "string" && value.error) messages.push(value.error);
    const failed = ["failed", "error"].includes(historyState) || Array.isArray(data.errors) && data.errors.length > 0 || Boolean(data.error);
    const warning = historyState === "warning" || Array.isArray(data.warnings) && data.warnings.length > 0 || safe.limited;
    const state = failed ? "Failed" : warning ? "Warning" : "Success";
    const count = key => diagnosticCount(data[key]) ? data[key] : null;
    return { state, reason: failed ? "The backend response reported import errors. Review the result; data may have changed." : warning ? "Import response received with warnings. Review the details." : "The backend confirmed this import response.",
      metrics: { written: count("upserted"), updated: count("rowsUpdated"), skipped: count("skipped"), failed: count("rowsFailed") },
      completedAt, receivedAt: null, duration,
      technical: safe.text, messages, stop: false };
  }
  function cancelManualImports(reason = "The request was interrupted.") {
    cancelShowResolver(reason);
    const run = manualImportRun; if (!run) return;
    manualImportGeneration += 1; manualImportRun = null;
    run.timers.forEach(clearTimeout); run.controllers.forEach(controller => controller.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
    if (run.active) { manualImportResults.set(run.active, emptyManualImport("Unknown", `${reason} The import may still finish on the server. Verify in Import Overview; no automatic retry will occur.`)); renderManualImport(run.active); }
    for (const id of run.pending) { if (id === run.active) continue; manualImportResults.set(id, emptyManualImport("Skipped", "Not started because this browser-controlled run stopped.")); renderManualImport(id); }
    manualImportLastState = "Unknown";
    if (manualImportsProgress) manualImportsProgress.textContent = "Run stopped. Verify in Import Overview.";
    updateManualImportControls();
  }
  function resetManualImports() {
    cancelManualImports("Your Admin session ended."); manualImportLastState = "Idle";
    showResolverResult = emptyShowResolver(); renderShowResolver();
    for (const spec of manualImportCatalog) { manualImportResults.set(spec.id, emptyManualImport()); renderManualImport(spec.id); }
    if (manualImportsPanel) { manualImportsPanel.open = false; manualImportsPanel.querySelectorAll("details").forEach(node => { node.open = false; }); }
    if (manualImportsProgress) manualImportsProgress.textContent = "No import has been requested."; updateManualImportControls();
  }
  function manualImportCurrent(run) {
    if (manualImportRun !== run || run.generation !== manualImportGeneration) return false;
    if (!manualImportSessionReady()) { cancelManualImports("The Admin session is no longer ready."); prepareStationEntry(); return false; }
    return true;
  }
  async function executeManualImport(spec, run) {
    const controller = new AbortController(); run.controllers.add(controller); let timedOut = false, http = null;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, MANUAL_IMPORT_TIMEOUT_MS); run.timers.add(timer);
    let result = { ...emptyManualImport("Unknown", "The connection ended without a verified result. The import may still finish on the server. Verify in Import Overview."), stop: true };
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${spec.path}`, { method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal }); http = response.status;
      if (http === 401 || http === 403) {
        result.reason = "Authorization was rejected. No further imports will be requested. Completion is not established.";
        result.authorization = true; try { await response.body?.cancel(); } catch {}
      } else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) result.reason = "The result exceeded the 128 KiB limit. Completion is unknown; verify in Import Overview.";
        else if (parsed.unsupported || parsed.invalid) { result.reason = "The response could not be verified. Completion is unknown; verify in Import Overview."; controller.abort(); }
        else result = interpretManualImport(spec, parsed.data, http);
      }
    } catch { if (timedOut) result.reason = "No verified result arrived within 180 seconds. The import may still finish on the server. Verify in Import Overview."; }
    finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
    return { ...result, http, receivedAt: http === null ? null : new Date().toISOString() };
  }
  async function startManualImports(id = null) {
    if (manualImportRun || showResolverRun || showResolverConfirmation !== null || !prepareStationEntry() || !manualImportCanStart()) return;
    const selected = id === null ? manualImportCatalog : manualImportCatalog.filter(spec => spec.id === id); if (!selected.length) return;
    const run = { generation: ++manualImportGeneration, all: id === null, active: null, pending: new Set(selected.map(spec => spec.id)), controllers: new Set(), readers: new Set(), timers: new Set() };
    manualImportRun = run; manualImportLastState = "Importing";
    for (const spec of selected) { manualImportResults.set(spec.id, emptyManualImport("Queued", "Waiting for this browser-controlled run.")); renderManualImport(spec.id); }
    const expiryTimer = setTimeout(() => { if (manualImportRun === run) { cancelManualImports("Your Admin session expired."); prepareStationEntry(); } }, Math.max(1, expiresAt - Date.now())); run.timers.add(expiryTimer);
    let stopped = false;
    for (let i = 0; i < selected.length; i += 1) {
      if (!manualImportCurrent(run)) return;
      const spec = selected[i];
      if (run.all && spec.id === "music-venues" && !["Success", "Warning"].includes(manualImportResults.get("music-shows").state)) { manualImportResults.set(spec.id, emptyManualImport("Skipped", "Music Venues uses Music Shows data. It was skipped because Music Shows did not complete successfully.")); run.pending.delete(spec.id); renderManualImport(spec.id); continue; }
      run.active = spec.id; manualImportResults.set(spec.id, emptyManualImport("Importing", "Waiting for the existing backend import command. No automatic retry will occur."));
      manualImportsProgress.textContent = `Import ${i + 1} of ${selected.length} — ${spec.label}`; renderManualImport(spec.id);
      const result = await executeManualImport(spec, run); if (!manualImportCurrent(run)) return;
      manualImportResults.set(spec.id, result); run.pending.delete(spec.id); renderManualImport(spec.id);
      if (result.stop) {
        stopped = true; manualImportLastState = result.busy ? "Busy" : "Unknown";
        for (const remaining of run.pending) { manualImportResults.set(remaining, emptyManualImport("Skipped", "Not started because the previous request did not establish a safe continuation result.")); renderManualImport(remaining); }
        if (result.authorization) { cancelManualImports("Authorization ended."); clearSession(); clearPassword(); present("idle", "Your session has expired or access was denied. Connect again."); return; }
        break;
      }
    }
    if (!manualImportCurrent(run)) return;
    run.timers.forEach(clearTimeout); manualImportRun = null;
    if (!stopped) manualImportLastState = selected.some(spec => manualImportResults.get(spec.id).state === "Failed") ? "Failed" : selected.some(spec => manualImportResults.get(spec.id).state === "Warning") ? "Warning" : "Success";
    manualImportsProgress.textContent = stopped ? "Run stopped. Verify in Import Overview." : "Import requests finished. Review results below.";
    updateManualImportControls();
  }
  manualImportsAll?.addEventListener("click", () => startManualImports());
  manualImportRows.forEach((row, id) => row?.querySelector("[data-manual-import-run]")?.addEventListener("click", () => startManualImports(id)));
  manualImportsPanel?.addEventListener("toggle", () => { if (!manualImportsPanel.open) showResolverConfirmation = null; updateManualImportControls(); });
  for (const spec of manualImportCatalog) renderManualImport(spec.id);


  // Resolver execution is separate from the seven-import catalog and never retries.
  function showResolverAllowed() { return manualImportCanStart() && showResolverPanel?.open && !manualImportRun && !showResolverRun; }
  function updateShowResolverControls() {
    if (!showResolverPanel) return;
    const ready = showResolverAllowed();
    showResolverRequest.disabled = !ready || showResolverConfirmation !== null;
    showResolverLimit.disabled = !ready || showResolverConfirmation !== null;
    showResolverExecute.disabled = !ready || showResolverConfirmation === null;
    showResolverRequest.setAttribute("aria-busy", String(showResolverRun !== null));
    showResolverConfirm.hidden = showResolverConfirmation === null;
    showResolverPanel.dataset.resolverState = showResolverResult.state;
  }
  function renderShowResolver() {
    if (!showResolverPanel) return;
    const result = showResolverResult, report = result.report;
    showResolverPanel.querySelector("[data-show-resolver-state]").textContent = result.state;
    showResolverPanel.querySelector("[data-show-resolver-reason]").textContent = result.reason;
    const metrics = showResolverPanel.querySelector("[data-show-resolver-metrics]"); metrics.replaceChildren();
    const metric = (label, value) => { const wrap = document.createElement("div"); importText(wrap, "dt", label); importText(wrap, "dd", value); metrics.appendChild(wrap); };
    for (const [key, label] of showResolverMetrics) metric(label, diagnosticCount(report?.summary?.[key]) ? String(report.summary[key]) : "Not available");
    metric("Response received", formatAdminDateTime(result.receivedAt, "Not available"));
    const shows = showResolverPanel.querySelector("[data-show-resolver-shows]"); shows.replaceChildren();
    if (!report?.shows.length) importText(shows, "p", report?.summary?.showsScanned === 0 ? "No eligible shows were reported in this batch." : "No processed-show details were supplied.");
    for (const show of report?.shows || []) {
      const card = document.createElement("article"); card.className = "admin-show-resolver__show";
      importText(card, "h4", `${diagnosticCount(show.show_id) ? "Show #" + show.show_id : "Show number unavailable"}${show.name ? " - " + show.name : ""}`);
      importText(card, "p", `Status: ${show.smug_sync_status || show.status || "Not available"}. Photos: ${diagnosticCount(show.photo_count) ? show.photo_count : "Not available"}.`);
      importText(card, "p", `Last synced: ${formatAdminDateTime(show.smug_last_synced_at, "Not available")}`);
      if (show.message || show.smug_sync_error) importText(card, "p", show.message || show.smug_sync_error);
      for (const album of show.smug_albums || []) {
        importText(card, "p", `${album.band || "Band name unavailable"} - ${album.status || "Status unavailable"}. Album: ${album.album_id || "Not available"}. Photos: ${diagnosticCount(album.photo_count) ? album.photo_count : "Not available"}.${album.error ? " " + album.error : ""}`);
      }
      if (!show.smug_albums?.length) importText(card, "p", "Band-level album details were not supplied.");
      shows.appendChild(card);
    }
    const messages = showResolverPanel.querySelector("[data-show-resolver-messages]"); messages.replaceChildren();
    for (const message of result.messages) importText(messages, "p", message);
    if (!result.messages.length) importText(messages, "p", report ? "No additional failure or warning messages were supplied." : "No verified response available.");
    showResolverPanel.querySelector("[data-show-resolver-json]").textContent = result.technical || "No response available.";
    updateManualImportControls();
  }
  function projectShowResolver(data) {
    // Allowlisted projection BEFORE the existing redactor: omit provider URLs, config, locks and arbitrary objects.
    let limited = false, albumBudget = 150;
    const fields = (input, strings, counts = []) => {
      const output = {}; if (!diagnosticObject(input)) return output;
      strings.forEach(key => { if (typeof input[key] === "string") output[key] = input[key]; });
      counts.forEach(key => { if (diagnosticCount(input[key])) output[key] = input[key]; });
      return output;
    };
    const slice = (input, limit) => { if (!Array.isArray(input)) return []; if (input.length > limit) limited = true; return input.slice(0, limit); };
    const show = input => {
      const output = fields(input, ["name", "status", "smug_sync_status", "smug_last_synced_at", "smug_sync_error", "message"], ["show_id", "photo_count"]);
      const albums = slice(input?.smug_albums, Math.min(50, albumBudget)); albumBudget -= albums.length;
      output.smug_albums = albums.map(album => fields(album, ["band", "band_id", "album_id", "status", "error"], ["photo_count"])); return output;
    };
    const shows = slice(data.updatedItems, 25).map(show);
    for (const key of ["failures", "unresolvedShows"]) for (const item of slice(data.diagnostics?.[key], 25)) {
      if (!diagnosticObject(item)) continue;
      if (diagnosticCount(item.show_id) && shows.some(existing => existing.show_id === item.show_id)) continue;
      if (shows.length >= 25) { limited = true; break; } shows.push(show(item));
    }
    const warnings = slice(data.warnings, 20).filter(item => typeof item === "string");
    const failures = slice(data.diagnostics?.failures, 25).map(item => fields(item, ["name", "status", "message"], ["show_id"]));
    const projection = { projection: "Limited resolver report; URLs, credentials and private configuration omitted.", ...fields(data, ["route", "source", "type", "section", "generatedAt", "error", "message"]), ok: data.ok, summary: fields(data.summary, [], showResolverMetrics.map(([key]) => key)), shows, warnings, failures };
    const safe = safeManualImportValue(projection);
    if (diagnosticObject(safe.data)) {
      for (const key of ["shows", "warnings", "failures"]) {
        if (!Array.isArray(safe.data[key])) { safe.data[key] = []; limited = true; }
        safe.data[key] = safe.data[key].filter(item => key === "warnings" ? typeof item === "string" : diagnosticObject(item));
      }
      safe.data.shows.forEach(show => { if (!Array.isArray(show.smug_albums)) { show.smug_albums = []; limited = true; } else show.smug_albums = show.smug_albums.filter(diagnosticObject); });
    }
    return { data: safe.data, technical: safe.text, limited: limited || safe.limited };
  }
  function interpretShowResolver(data, http, limit) {
    const unknown = emptyShowResolver("Unknown", "The result could not be verified. Processing may have continued server-side. Review the stored show data before requesting another batch; no automatic retry will occur.");
    if (!diagnosticObject(data)) return unknown;
    const safe = projectShowResolver(data); unknown.technical = safe.technical;
    if (!diagnosticObject(safe.data)) return unknown;
    if (http === 409) return { ...unknown, state: "Busy", reason: "The backend reported an active lock. This request was not started. No automatic retry will occur." };
    if (data.route !== SHOW_RESOLVER_ROUTE || data.source !== "smugmug" || typeof data.ok !== "boolean") return unknown;
    if (data.ok === false && http >= 400) return { ...unknown, state: "Failed", reason: "The backend reported a resolver failure. This does not establish that no records changed.", messages: [safe.data.error, safe.data.message].filter(Boolean) };
    if (http !== 200 || data.ok !== true || data.type !== "smug_show_album_resolution" || data.section !== "music" || !diagnosticObject(data.summary) || data.refresh !== false || data.limit !== limit) return unknown;
    if (!Array.isArray(data.updatedItems) || data.updatedItems.length > limit || data.updatedItems.some(item => !diagnosticObject(item)) || !Array.isArray(data.warnings) || data.warnings.some(item => typeof item !== "string")) return unknown;
    const summary = data.summary;
    if (diagnosticCount(summary.showsScanned) && ["showsResolved", "showsUnresolved", "failures"].some(key => diagnosticCount(summary[key]) && summary[key] > summary.showsScanned)) return unknown;
    if (["showsScanned", "showsResolved", "showsUnresolved", "failures"].every(key => diagnosticCount(summary[key])) && summary.showsResolved + summary.showsUnresolved + summary.failures > summary.showsScanned) return unknown;
    if (showResolverMetrics.some(([key]) => summary[key] !== undefined && !diagnosticCount(summary[key])) || diagnosticCount(summary.showsScanned) && summary.showsScanned > limit || diagnosticCount(summary.recordsUpdated) && diagnosticCount(summary.showsScanned) && summary.recordsUpdated > summary.showsScanned) return unknown;
    const report = safe.data, missing = showResolverMetrics.some(([key]) => !diagnosticCount(summary[key]));
    const failure = summary.failures > 0;
    const warning = failure || summary.showsUnresolved > 0 || summary.unresolvedBandAlbums > 0 || summary.skippedLogoSource > 0 || summary.skippedVenueLogoSource > 0 || report.warnings.length > 0 || safe.limited || missing;
    const messages = report.warnings.map(text => `Warning: ${text}`);
    report.failures.forEach(item => messages.push(`Failure${diagnosticCount(item.show_id) ? " - Show #" + item.show_id : ""}${item.name ? " " + item.name : ""}: ${item.message || item.status || "No additional explanation supplied."}`));
    if (missing) messages.push("Some metrics were not supplied and remain Not available.");
    if (safe.limited) messages.push("Some supplied details were limited or redacted. Counts are backend totals; the displayed details may be incomplete.");
    messages.push("Resolved shows can still contain unresolved band mappings. Album mapping counts are not unique-band counts.");
    return { ...unknown, state: failure && summary.showsResolved === 0 ? "Failed" : warning ? "Warning" : "Success", reason: summary.showsScanned === 0 ? "The backend reported no eligible shows in this batch." : warning ? "Resolution finished with issues or incomplete information. Review the supplied results." : "The backend confirmed this resolution response.", report, messages, technical: safe.technical };
  }
  function cancelShowResolver(reason) {
    showResolverConfirmation = null;
    const run = showResolverRun; if (!run) { updateShowResolverControls(); return; }
    showResolverRun = null;
    run.timers.forEach(clearTimeout); run.controllers.forEach(controller => controller.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
    showResolverResult = emptyShowResolver("Unknown", `${reason} Processing may have continued server-side. Verify the stored show data before requesting another batch. No automatic retry will occur.`);
    renderShowResolver();
  }
  async function executeShowResolver() {
    const limit = showResolverConfirmation;
    if (![1, 5, 25].includes(limit) || !prepareStationEntry() || !showResolverAllowed()) return;
    showResolverConfirmation = null;
    const run = { controllers: new Set(), readers: new Set(), timers: new Set() }, controller = new AbortController();
    showResolverRun = run; run.controllers.add(controller);
    showResolverResult = emptyShowResolver("Running", `Resolving up to ${limit} eligible show${limit === 1 ? "" : "s"}. Keep Admin open; no automatic retry will occur.`); renderShowResolver();
    let timedOut = false, authorization = false, http = null;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, MANUAL_IMPORT_TIMEOUT_MS); run.timers.add(timer);
    const expiryTimer = setTimeout(() => {
      if (showResolverRun !== run) return;
      cancelShowResolver("Your Admin session expired."); prepareStationEntry();
      present("idle", "Your session expired. Resolver completion is Unknown; processing may have continued server-side. Connect again to verify before retrying.");
    }, Math.max(1, expiresAt - Date.now())); run.timers.add(expiryTimer);
    let result = emptyShowResolver("Unknown", "The connection ended without a verified result. Processing may have continued server-side. Verify stored show data before requesting another batch; no automatic retry will occur.");
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${SHOW_RESOLVER_ROUTE}?limit=${limit}`, { method: "GET", headers: { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal }); http = response.status;
      if (http === 401 || http === 403) { authorization = true; try { await response.body?.cancel(); } catch {} }
      else if (http === 409) { result = emptyShowResolver("Busy", "The backend reported an active lock. This request was not started. No automatic retry will occur."); try { await response.body?.cancel(); } catch {} }
      else {
        const parsed = await boundedEndpointJson(response, run, controller);
        if (parsed.unavailable) result.reason = "The response exceeded the 128 KiB safety limit. Completion is Unknown; processing may have continued server-side. Verify before retrying.";
        else if (parsed.unsupported || parsed.invalid) { controller.abort(); }
        else result = interpretShowResolver(parsed.data, http, limit);
      }
    } catch { if (timedOut) result.reason = "No verified result arrived within 180 seconds. Completion is Unknown; processing may have continued server-side. Verify stored show data before requesting another batch. No automatic retry will occur."; }
    finally { run.timers.forEach(clearTimeout); run.controllers.clear(); }
    if (showResolverRun !== run) return;
    showResolverRun = null;
    if (authorization) { clearSession(); clearPassword(); present("idle", "Resolver authorization was rejected. Your session expired or access was denied. No further requests will be sent; connect again."); return; }
    if (!manualImportSessionReady()) { showResolverResult = emptyShowResolver("Unknown", "The session ended before the result was verified. Processing may have continued server-side."); renderShowResolver(); prepareStationEntry(); return; }
    showResolverResult = { ...result, receivedAt: http === null ? null : new Date().toISOString() }; renderShowResolver();
  }
  showResolverRequest?.addEventListener("click", () => {
    if (!prepareStationEntry() || !showResolverAllowed() || showResolverConfirmation !== null) return;
    const limit = Number(showResolverLimit.value); if (![1, 5, 25].includes(limit)) return;
    showResolverConfirmation = limit;
    showResolverPanel.querySelector("[data-show-resolver-confirm-text]").textContent = `Resolve up to ${limit} eligible show${limit === 1 ? "" : "s"}, newest first? This writes SmugMug resolution results to PostgreSQL. It does not select a specific show and does not force-refresh resolved records.`;
    updateManualImportControls(); showResolverExecute.focus({ preventScroll: true });
  });
  showResolverExecute?.addEventListener("click", executeShowResolver);
  const dismissShowResolverConfirmation = () => { showResolverConfirmation = null; updateManualImportControls(); showResolverRequest?.focus({ preventScroll: true }); };
  showResolverPanel?.querySelector("[data-show-resolver-cancel]").addEventListener("click", dismissShowResolverConfirmation);
  showResolverConfirm?.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); dismissShowResolverConfirmation(); } });
  showResolverPanel?.addEventListener("toggle", () => { if (!showResolverPanel.open) showResolverConfirmation = null; updateManualImportControls(); });
  renderShowResolver();



  // Census controls use only the existing in-memory V3 session and existing routes.
  // Persist only uncertain operation IDs/immutable parameters, never tokens or reports.
  const censusPanel = importsPanel?.querySelector("[data-admin-venue-census]");
  const censusNode = key => censusPanel?.querySelector("[data-census-" + key + "]");
  const CENSUS_ROUTE = "/api/admin/music/venue-photo-census/batches";
  const CENSUS_PENDING_KEY = "v3.admin.venueCensus.pending.v1";
  const censusPending = new Map();
  const censusReasons = new Set(["ambiguous_venue_identity", "invalid_venue_identity", "prior_operation_requires_reconciliation",
    "verified_within_freshness_window", "not_requested", "venue_not_found", "show_missing_stable_venue_id",
    "show_missing_verified_set_mappings", "unverified_album_mapping", "album_path_collision", "lineup_album_unresolved",
    "album_without_verified_mapping", "album_shared_outside_venue", "album_scan_limit_reached", "scan_deadline_reached",
    "provider_album_attribution_mismatch", "pagination_unverifiable", "album_changed_during_scan", "image_page_missing",
    "pagination_incomplete", "missing_stable_image_identity", "repeated_image_across_album_pages", "unknown_media_type",
    "unexpected_next_page", "next_page_missing", "page_scan_limit_reached", "provider_request_failed",
    "venue_relationships_changed_during_scan", "batch_cancelled", "batch_deadline_reached", "cancelled",
    "provider_authorization_failed", "provider_limited", "persistence_requires_reconciliation", "operation_interrupted",
    "batch_stopped", "unavailable_reason"]);
  const censusStates = ["running", "completed", "stopped", "interrupted", "uncertain", "activity_unverified"];
  let censusStorageHealthy = true, censusPreview = null, censusDiscovery = null, censusNames = new Map();
  let censusPlan = null, censusConfirmation = null, censusDetail = null, censusCheckedAt = null;
  let censusMessage = "Use Check Status to read the current census. Nothing loads or runs automatically.";
  function censusId(value) { return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value) ? value : null; }
  function censusOperationId(value) { return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value) ? value : null; }
  function censusSame(a, b) { return Array.isArray(a) && a.length === b.length && new Set(a).size === b.length && b.every(id => a.includes(id)); }
  function censusStamp(value) { return value === null || typeof value === "string" && parseAdminTimestamp(value) ? value : undefined; }
  function censusParameters(value, pending = false) {
    if (!diagnosticObject(value) || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10].includes(value.limit) ||
        !Number.isSafeInteger(value.budgetSeconds) || value.budgetSeconds < 10 || value.budgetSeconds > 300 ||
        !Number.isSafeInteger(value.maxAgeHours) || value.maxAgeHours < 1 || value.maxAgeHours > 8760 ||
        typeof value.forceRefresh !== "boolean" || !Array.isArray(value.venueIds) || value.venueIds.length > 100 ||
        value.venueIds.some(id => !censusId(id)) || new Set(value.venueIds).size !== value.venueIds.length ||
        pending && (value.maxAgeHours !== 24 || value.venueIds.length < 1 || value.venueIds.length !== value.limit)) return null;
    return { limit: value.limit, budgetSeconds: value.budgetSeconds, maxAgeHours: value.maxAgeHours,
      forceRefresh: value.forceRefresh, venueIds: [...value.venueIds] };
  }
  function readCensusPending() {
    try {
      const raw = sessionStorage.getItem(CENSUS_PENDING_KEY);
      if (raw === null) return;
      if (raw.length > 32768) throw Error();
      const values = JSON.parse(raw);
      if (!Array.isArray(values) || values.length > 10) throw Error();
      const restored = new Map();
      for (const item of values) {
        const parameters = censusParameters(item?.parameters, true);
        if (!censusOperationId(item?.operationId) || !parameters || !parseAdminTimestamp(item.attemptedAt) ||
            restored.has(item.operationId)) throw Error();
        restored.set(item.operationId, { operationId: item.operationId, parameters, attemptedAt: item.attemptedAt });
      }
      restored.forEach((item, id) => censusPending.set(id, item));
    } catch { censusStorageHealthy = false; }
  }
  function saveCensusPending() {
    try {
      const values = [...censusPending.values()];
      if (values.length > 10) throw Error();
      const raw = JSON.stringify(values);
      sessionStorage.setItem(CENSUS_PENDING_KEY, raw);
      if (sessionStorage.getItem(CENSUS_PENDING_KEY) !== raw) throw Error();
      censusStorageHealthy = true; return true;
    } catch { censusStorageHealthy = false; return false; }
  }
  function censusAllowed() {
    return censusReady && canEnterStation() && stage.dataset.adminView === "imports" &&
      importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && censusPanel?.open;
  }
  function censusWriteBlocked() {
    return !censusStorageHealthy || censusPending.size > 0 || !censusDiscovery ||
      censusDiscovery.active.length > 0 || censusDiscovery.hasMore.active;
  }
  function updateCensusControls() {
    if (!censusReady) return;
    const readDisabled = !censusAllowed() || censusRun !== null || manualImportRun !== null || showResolverRun !== null;
    const writeDisabled = readDisabled || censusWriteBlocked();
    ["check", "recent-refresh"].forEach(key => { if (censusNode(key)) censusNode(key).disabled = readDisabled; });
    ["missing", "all"].forEach(key => { if (censusNode(key)) censusNode(key).disabled = writeDisabled || !!censusConfirmation; });
    censusNode("limit").disabled = readDisabled || !!censusConfirmation;
    censusNode("next").disabled = writeDisabled || !censusPlan?.remaining.length || !!censusConfirmation;
    censusNode("next").hidden = !censusPlan?.remaining.length;
    censusNode("execute").disabled = writeDisabled || !censusConfirmation;
    censusNode("cancel").disabled = censusRun !== null;
    censusNode("confirm").hidden = !censusConfirmation;
    censusPanel.querySelectorAll("[data-census-operation]").forEach(button => { button.disabled = readDisabled; });
    censusNode("check").setAttribute("aria-busy", String(censusRun !== null));
    censusPanel.setAttribute("aria-busy", String(censusRun !== null));
  }
  function censusText(parent, tag, value) { return importText(parent, tag, value); }
  function censusMetric(parent, label, value, key = null) {
    const pair = document.createElement("div"); if (key) pair.dataset.censusMetric = key; censusText(pair, "dt", label);
    censusText(pair, "dd", value === null || value === undefined ? "Not available" : String(value)); parent.appendChild(pair);
  }

  function censusDiagnosticReason(code) {
    const reasons = {
      invalid_venue_identity: ["identity", "This source record has no usable venue identity."],
      ambiguous_venue_identity: ["identity", "The recorded venue identity is ambiguous."],
      venue_not_found: ["identity", "The requested venue was not found in the recorded source."],
      show_missing_stable_venue_id: ["shows", "A linked show is missing its stable venue ID."],
      show_missing_verified_set_mappings: ["shows", "A linked show has no verified set or album mappings."],
      venue_relationships_changed_during_scan: ["shows", "Venue relationships changed during the census."],
      unverified_album_mapping: ["albums", "An album mapping has not been verified."],
      lineup_album_unresolved: ["albums", "A documented performer has no resolved album mapping."],
      album_without_verified_mapping: ["albums", "An album has no verified set mapping."],
      album_path_collision: ["albums", "An album is recorded with conflicting archive paths."],
      album_shared_outside_venue: ["albums", "An album is also associated with another venue."],
      provider_album_attribution_mismatch: ["albums", "The album source does not match its recorded venue mapping."],
      prior_operation_requires_reconciliation: ["other", "A prior operation needs a read-only status check."],
      album_scan_limit_reached: ["other", "The census reached its album limit before verification finished."],
      scan_deadline_reached: ["other", "Verification did not finish within the processing budget."],
      pagination_unverifiable: ["other", "The source did not provide verifiable photo-page information."],
      album_changed_during_scan: ["other", "An album changed while its photographs were being checked."],
      image_page_missing: ["other", "A required photo page was unavailable."],
      pagination_incomplete: ["other", "The returned photo pages were incomplete."],
      missing_stable_image_identity: ["other", "A photograph is missing its stable source identity."],
      repeated_image_across_album_pages: ["other", "A source photo page repeated an image identity."],
      unknown_media_type: ["other", "The source could not confirm whether an item is a photograph."],
      unexpected_next_page: ["other", "The source reported another page after its stated end."],
      next_page_missing: ["other", "The source did not supply a required next photo page."],
      page_scan_limit_reached: ["other", "The census reached its photo-page limit."],
      provider_request_failed: ["other", "The photograph source could not complete the request."],
      batch_cancelled: ["other", "This census batch was interrupted."],
      batch_deadline_reached: ["other", "The batch processing budget ended before verification finished."],
      cancelled: ["other", "The operation was interrupted."],
      provider_authorization_failed: ["other", "The photograph source rejected authorization."],
      provider_limited: ["other", "The photograph source temporarily limited requests."],
      persistence_requires_reconciliation: ["other", "The stored outcome needs a read-only operation check."],
      operation_interrupted: ["other", "The operation ended before its remaining work was completed."],
      batch_stopped: ["other", "The batch stopped before its remaining work was completed."],
      unavailable_reason: ["other", "Additional census information needs review."]
    };
    if (["verified_within_freshness_window", "not_requested"].includes(code)) return null;
    const value = Object.prototype.hasOwnProperty.call(reasons, code) ? reasons[code] : null;
    return value ? { group: value[0], text: value[1] } : { group: "other", text: "Additional census information needs review." };
  }
  function censusDiagnosticGroups(rows) {
    const groups = new Map([["identity", "Venue Identity"], ["shows", "Show Relationships"],
      ["albums", "Album Relationships"], ["other", "Other Census Issues"], ["recheck", "Recheck Required"]]
      .map(([key, title]) => [key, { key, title, records: new Map() }]));
    rows.forEach((row, index) => {
      const identity = row.venue_id === null ? "source:" + index : "venue:" + row.venue_id;
      const add = (key, code, text) => {
        const records = groups.get(key).records;
        if (!records.has(identity)) records.set(identity, { venue_id: row.venue_id, sourcePosition: index + 1,
          lastVerifiedAt: row.lastVerifiedAt ?? null, reasons: [], codes: [] });
        const record = records.get(identity);
        if (!record.reasons.includes(text)) record.reasons.push(text);
        if (code && !record.codes.includes(code)) record.codes.push(code);
      };
      let issue = false;
      [...new Set(row.reasons)].forEach(code => {
        const reason = censusDiagnosticReason(code);
        if (!reason) return;
        issue = true; add(reason.group, code, reason.text);
      });
      if (!issue && row.category === "unavailable")
        add("other", null, "This census is unavailable; no further reason was recorded.");
      else if (!issue && row.lastVerifiedAt !== null && row.lastVerifiedAt !== undefined &&
          (row.freshnessDue || row.verifiedAt === null))
        add("recheck", null, "A previously verified census needs a fresh check.");
    });
    return [...groups.values()].map(group => ({ key: group.key, title: group.title, records: [...group.records.values()] }));
  }
  function renderCensusDiagnosticGroups(parent, rows, openGroups) {
    censusText(parent, "p", "Counts show affected records within each group. A venue can appear in more than one group; do not add these counts together.");
    censusDiagnosticGroups(rows).forEach(group => {
      if (["other", "recheck"].includes(group.key) && !group.records.length) return;
      const details = document.createElement("details"); details.className = "admin-census__diagnostic-group";
      details.dataset.censusDiagnosticGroup = group.key; details.open = openGroups.has(group.key);
      const summary = document.createElement("summary");
      censusText(summary, "h4", group.title);
      const count = censusText(summary, "span", group.records.length + (group.records.length === 1 ? " affected record" : " affected records"));
      count.className = "admin-census__group-count"; details.appendChild(summary);
      if (!group.records.length) censusText(details, "p", "No affected records were reported in this group.");
      if (group.records.length > 200) censusText(details, "p", "Showing 200 of " + group.records.length + " affected records in this group.");
      group.records.slice(0, 200).forEach(record => {
        const item = document.createElement("article"); item.className = "admin-census__diagnostic-record";
        item.dataset.censusDiagnosticRecord = record.venue_id === null ? "source-" + record.sourcePosition : record.venue_id;
        censusText(item, "h5", record.venue_id === null ? "Source record " + record.sourcePosition + " — identity unavailable" :
          (censusKnownName(record.venue_id) || "Venue name not verified") + " (" + record.venue_id + ")");
        censusText(item, "p", "Last verified: " + formatAdminDateTime(record.lastVerifiedAt, "Not available"));
        const list = document.createElement("ul");
        record.reasons.forEach(text => censusText(list, "li", text)); item.appendChild(list); details.appendChild(item);
      });
      parent.appendChild(details);
    });
  }

  function censusKnownName(id) { return censusNames.get(id) || null; }
  function renderCensusOperation(parent, item, pending = false) {
    const card = document.createElement("article"); card.className = "admin-census__operation";
    censusText(card, "h4", item.operationId);
    censusText(card, "p", pending ? "Outcome unverified. Read this operation before any further census write." :
      item.status + " · " + formatAdminDateTime(item.finishedAt || item.startedAt, "Time not available"));
    if (item.summary) censusText(card, "p", "Successful venues: " + (diagnosticCount(item.summary.successes) ? item.summary.successes : "Not available") +
      " · Incomplete: " + (diagnosticCount(item.summary.incomplete) ? item.summary.incomplete : "Not available"));
    const inspect = document.createElement("button"); inspect.type = "button"; inspect.className = "admin-imports__refresh";
    inspect.dataset.censusOperation = item.operationId; inspect.textContent = "Read Operation Status";
    inspect.addEventListener("click", () => inspectCensusOperation(item.operationId)); card.appendChild(inspect); parent.appendChild(card);
  }
  function renderCensus() {
    if (!censusReady) return;
    const focusedGroup = document.activeElement?.matches("[data-census-diagnostic-group] > summary") ?
      document.activeElement.parentElement.dataset.censusDiagnosticGroup : null;
    censusNode("state").textContent = censusRun ? censusRun.kind === "execute" ? "Census running" : "Reading census" :
      censusPending.size ? "Outcome requires verification" : censusConfirmation ? "Awaiting confirmation" : "Ready";
    censusNode("message").textContent = censusMessage;
    const metrics = censusNode("metrics"), metadata = censusNode("metadata");
    metrics.replaceChildren(); metadata.replaceChildren();
    if (censusPreview) {
      const rows = censusPreview.venues, valid = rows.filter(row => row.venue_id !== null);
      const current = valid.filter(row => row.verifiedAt !== null && !row.freshnessDue).length;
      for (const [key, label, value] of [["canonical", "Canonical Venues", censusPreview.totals.discovered], ["verified", "Verified", current],
        ["eligible", "Eligible", valid.filter(row => row.category === "eligible").length],
        ["recheck", "Recheck Required", valid.filter(row => row.lastVerifiedAt !== null && (row.freshnessDue || row.verifiedAt === null)).length],
        ["unavailable", "Unavailable", valid.filter(row => row.category === "unavailable").length]]) censusMetric(metrics, label, value, key);
      for (const [label, value] of [["Invalid source rows", rows.filter(row => row.venue_id === null).length],
        ["Source rows", censusPreview.totals.sourceRows],
        ["Latest verification", formatAdminDateTime(censusPreview.totals.lastCompletedAt, "Not available")]]) censusMetric(metadata, label, value);
    } else {
      [["canonical", "Canonical Venues"], ["verified", "Verified"], ["eligible", "Eligible"],
        ["recheck", "Recheck Required"], ["unavailable", "Unavailable"]].forEach(([key, label]) => censusMetric(metrics, label, null, key));
    }
    censusMetric(metadata, "Active operations at last check", censusDiscovery ? censusDiscovery.active.length + (censusDiscovery.hasMore.active ? "+" : "") : null);
    censusMetric(metadata, "Last checked", formatAdminDateTime(censusCheckedAt, "Not checked"));
    const pending = censusNode("pending"); pending.replaceChildren();
    if (!censusStorageHealthy) censusText(pending, "p", "Operation recovery storage is unavailable. Census writes are blocked; read-only checks remain available.");
    [...censusPending.values()].forEach(item => renderCensusOperation(pending, item, true));
    const recent = censusNode("recent"); recent.replaceChildren();
    if (censusDiscovery) {
      [...censusDiscovery.active, ...censusDiscovery.recent].forEach(item => renderCensusOperation(recent, item));
      if (!censusDiscovery.active.length && !censusDiscovery.recent.length) censusText(recent, "p", "No operations were returned in this bounded read.");
      if (censusDiscovery.hasMore.active || censusDiscovery.hasMore.recent)
        censusText(recent, "p", "This operation history is limited. Older or additional operations may exist.");
    } else censusText(recent, "p", "Use Check Status or Refresh Operations to read recorded operations.");
    const diagnostics = censusNode("diagnostics");
    const openGroups = new Set([...diagnostics.querySelectorAll("[data-census-diagnostic-group][open]")].map(node => node.dataset.censusDiagnosticGroup));
    diagnostics.replaceChildren();
    if (censusPreview) renderCensusDiagnosticGroups(diagnostics, censusPreview.venues, openGroups);
    if (censusDetail) {
      censusText(diagnostics, "h4", censusDetail.operationId + " · " + censusDetail.status);
      censusText(diagnostics, "p", "Provider requests: " + (censusDetail.providerRequests ?? "Not available") +
        " · Last completed: " + formatAdminDateTime(censusDetail.summary.lastCompletedAt, "Not available"));
      const selected = new Set([...censusDetail.selectedVenueIds, ...censusDetail.parameters.venueIds]);
      censusDetail.results.filter(row => selected.has(row.venue_id)).forEach(row => {
        censusText(diagnostics, "p", (censusKnownName(row.venue_id) || "Venue name not verified") + " (" + row.venue_id + ") · " +
          row.status + " · Photographs: " + (row.total ?? "Not available"));
        row.reasons.forEach(code => { const reason = censusDiagnosticReason(code); if (reason) censusText(diagnostics, "p", reason.text); });
      });
      censusDetail.parameters.venueIds.filter(id => !censusDetail.selectedVenueIds.includes(id)).forEach(id =>
        censusText(diagnostics, "p", (censusKnownName(id) || "Venue name not verified") + " (" + id + ") · Not selected; no execution reported for this requested venue."));
    }
    if (!censusPreview && !censusDetail) censusText(diagnostics, "p", "No verified diagnostic report has been loaded.");
    censusNode("scope").hidden = !censusPlan;
    const scopeList = censusNode("scope-list"); scopeList.replaceChildren();
    if (censusPlan) {
      censusText(scopeList, "p", censusPlan.remaining.length + " venues remain in this plan. Only the separately confirmed batch will execute.");
      censusPlan.remaining.forEach(id => censusText(scopeList, "p", (censusKnownName(id) || "Venue name not verified") + " — " + id));
    }
    const confirmList = censusNode("confirm-list"); confirmList.replaceChildren();
    if (censusConfirmation) {
      censusNode("confirm-title").textContent = (censusConfirmation.parameters.forceRefresh ? "Refresh all qualified venues" : "First census for venues without a verified census") +
        " · " + censusConfirmation.parameters.venueIds.length + " venues · 120-second budget";
      censusText(confirmList, "p", "Operation: " + censusConfirmation.operationId);
      censusConfirmation.parameters.venueIds.forEach(id => censusText(confirmList, "p", censusKnownName(id) + " — " + id));
    }
    updateCensusControls();
    if (focusedGroup && censusAllowed() && document.activeElement === document.body) {
      const equivalent = [...diagnostics.querySelectorAll("[data-census-diagnostic-group]")].find(node =>
        node.dataset.censusDiagnosticGroup === focusedGroup)?.querySelector("summary");
      const summary = equivalent || diagnostics.parentElement?.querySelector("summary");
      if (summary?.getClientRects().length) summary.focus({ preventScroll: true });
    }
  }
  function projectCensusPreview(data) {
    if (!diagnosticObject(data) || data.ok !== true || data.mode !== "dry-run" || data.readOnly !== true ||
        data.databaseMutated !== false || data.maxAgeHours !== 24 || !parseAdminTimestamp(data.asOf) ||
        !diagnosticObject(data.totals) || !Array.isArray(data.venues) || data.venues.length > 2000 ||
        !["discovered", "sourceRows", "duplicateVenueRows", "eligible", "skipped", "unavailable", "selected"].every(key => diagnosticCount(data.totals[key])) ||
        censusStamp(data.totals.lastCompletedAt) === undefined) return null;
    const ids = new Set(), venues = [];
    for (const row of data.venues) {
      if (!diagnosticObject(row) || row.venue_id !== null && (!censusId(row.venue_id) || ids.has(row.venue_id)) ||
          !["eligible", "skipped", "unavailable"].includes(row.category) || typeof row.selected !== "boolean" ||
          !Array.isArray(row.reasons) || row.reasons.length > 50 || row.reasons.some(reason => !censusReasons.has(reason))) return null;
      if (row.venue_id !== null) ids.add(row.venue_id);
      if (row.venue_id === null) {
        if (row.category !== "unavailable" || row.selected || !row.reasons.includes("invalid_venue_identity")) return null;
        venues.push({ venue_id: null, category: "unavailable", selected: false, reasons: [...row.reasons],
          lastVerifiedAt: null, verifiedAt: null, freshnessDue: true }); continue;
      }
      if (!diagnosticCount(row.linkedShows) || !diagnosticCount(row.albums) || typeof row.freshnessDue !== "boolean" ||
          [row.lastVerifiedAt, row.verifiedAt, row.providerAsOf].some(value => censusStamp(value) === undefined) ||
          row.selected && row.category !== "eligible") return null;
      venues.push({ venue_id: row.venue_id, category: row.category, selected: row.selected, reasons: [...row.reasons],
        linkedShows: row.linkedShows, albums: row.albums, lastVerifiedAt: row.lastVerifiedAt,
        verifiedAt: row.verifiedAt, providerAsOf: row.providerAsOf, freshnessDue: row.freshnessDue });
    }
    if (data.totals.discovered !== ids.size || data.totals.selected !== venues.filter(row => row.selected).length ||
        ["eligible", "skipped", "unavailable"].some(key => data.totals[key] !== venues.filter(row => row.category === key).length)) return null;
    return { venues, asOf: data.asOf, totals: Object.fromEntries(["discovered", "sourceRows", "duplicateVenueRows",
      "eligible", "skipped", "unavailable", "selected", "lastCompletedAt"].map(key => [key, data.totals[key]])) };
  }
  function projectCensusOperation(data, summaryOnly = false) {
    if (!diagnosticObject(data) || !censusOperationId(data.operationId) || !censusStates.includes(data.status) ||
        ![data.startedAt, data.finishedAt].every(value => censusStamp(value) !== undefined) ||
        typeof data.requiresReconciliation !== "boolean" || !diagnosticObject(data.summary)) return null;
    const summary = {};
    for (const key of ["successes", "incomplete", "failed", "notProcessed"]) {
      if (data.summary[key] !== null && !diagnosticCount(data.summary[key])) return null;
      summary[key] = data.summary[key];
    }
    if (censusStamp(data.summary.lastCompletedAt) === undefined) return null;
    summary.lastCompletedAt = data.summary.lastCompletedAt;
    const result = { operationId: data.operationId, status: data.status, startedAt: data.startedAt,
      finishedAt: data.finishedAt, requiresReconciliation: data.requiresReconciliation, summary };
    if (summaryOnly) return result;
    const parameters = censusParameters(data.parameters);
    if (data.ok !== true || data.mode !== "execute" || !parameters || !Array.isArray(data.selectedVenueIds) ||
        data.selectedVenueIds.length > parameters.limit || data.selectedVenueIds.some(id => !censusId(id)) ||
        new Set(data.selectedVenueIds).size !== data.selectedVenueIds.length ||
        parameters.venueIds.length > 0 && data.selectedVenueIds.some(id => !parameters.venueIds.includes(id)) ||
        !Array.isArray(data.results) || data.results.length > 2000 || typeof data.replayed !== "boolean" ||
        data.providerRequests !== null && !diagnosticCount(data.providerRequests) ||
        data.inflight !== null && (!diagnosticObject(data.inflight) || !censusId(data.inflight.venue_id))) return null;
    const results = [];
    for (const row of data.results) {
      const verifiedAt = row?.verifiedAt === undefined && row?.status !== "success" ? null : row?.verifiedAt;
      if (!diagnosticObject(row) || row.venue_id !== null && !censusId(row.venue_id) ||
          !["success", "incomplete", "failed", "skipped", "unavailable", "not_processed"].includes(row.status) ||
          row.total !== null && !diagnosticCount(row.total) || censusStamp(verifiedAt) === undefined ||
          !Array.isArray(row.reasons) || row.reasons.some(reason => !censusReasons.has(reason))) return null;
      results.push({ venue_id: row.venue_id, status: row.status, total: row.total, verifiedAt, reasons: [...row.reasons] });
    }
    return { ...result, parameters, selectedVenueIds: [...data.selectedVenueIds], results,
      inflight: data.inflight === null ? null : { venue_id: data.inflight.venue_id }, providerRequests: data.providerRequests };
  }
  function projectCensusDiscovery(data) {
    if (!diagnosticObject(data) || data.ok !== true || data.readOnly !== true || data.databaseMutated !== false ||
        !diagnosticObject(data.hasMore) || typeof data.hasMore.active !== "boolean" || typeof data.hasMore.recent !== "boolean" ||
        data.limits?.active !== 10 || data.limits?.recent !== 20 || !Array.isArray(data.active) || data.active.length > 10 ||
        !Array.isArray(data.recent) || data.recent.length > 20) return null;
    const active = data.active.map(item => projectCensusOperation(item, true)), recent = data.recent.map(item => projectCensusOperation(item, true));
    if ([...active, ...recent].some(item => !item) || new Set([...active, ...recent].map(item => item.operationId)).size !== active.length + recent.length) return null;
    return { active, recent, hasMore: { active: data.hasMore.active, recent: data.hasMore.recent } };
  }
  function censusCurrent(run) { return censusRun === run && run.generation === generation && censusAllowed() && bearer === run.token; }
  function cancelCensus(reason = "You left the census controls.") {
    censusConfirmation = null; censusPlan = null;
    const run = censusRun;
    if (run) {
      censusRun = null; run.cleanupFocus?.();
      run.timers.forEach(clearTimeout); run.controllers.forEach(item => item.abort());
      run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
      censusMessage = run.posted ? reason + " The outcome is unverified. Read the saved operation; never repeat its POST." : reason + " No census write was requested.";
    }
    renderCensus();
  }
  function resetCensus() {
    cancelCensus("The Admin session ended.");
    censusPreview = null; censusDiscovery = null; censusNames.clear(); censusDetail = null; censusCheckedAt = null;
    censusMessage = censusPending.size ? "A saved operation needs a read-only status check before further writes." :
      "Use Check Status to read the current census. Nothing loads or runs automatically.";
    renderCensus();
  }
  async function censusRequest(run, path, { body, timeout = 20000, publicRead = false } = {}) {
    if (!censusCurrent(run)) throw Object.assign(Error(), { kind: "stale" });
    const ownController = new AbortController(); run.controllers.add(ownController);
    const timer = setTimeout(() => ownController.abort(), timeout); run.timers.add(timer);
    try {
      const headers = { Accept: "application/json" };
      if (!publicRead) { headers.Authorization = "Bearer " + run.token; headers["X-V3-Admin-Request"] = "1"; }
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch("https://vmpix-data.onrender.com" + path, { method: body === undefined ? "GET" : "POST",
        headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), credentials: "omit", mode: "cors",
        cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: ownController.signal });
      if ([401, 403].includes(response.status) && !publicRead) {
        await response.body?.cancel(); throw Object.assign(Error(), { kind: "auth" });
      }
      const parsed = await boundedEndpointJson(response, run, ownController);
      if (!censusCurrent(run)) throw Object.assign(Error(), { kind: "stale" });
      if (parsed.invalid || parsed.unavailable || parsed.unsupported || !diagnosticObject(parsed.data))
        throw Object.assign(Error(), { kind: "contract" });
      if (response.status === 404 && parsed.data.error === "batch_not_found") return { missing: true };
      if (!response.ok) throw Object.assign(Error(), { kind: response.status === 409 ? "busy" : "unavailable" });
      return parsed.data;
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(ownController); }
  }
  async function censusLoadNames(run) {
    const names = new Map(), conflicts = new Set(); let total = null, totalPages = null;
    for (let page = 1; page <= 10; page++) {
      const data = await censusRequest(run, "/api/music/venues/db?limit=100&page=" + page, { publicRead: true });
      if (data.ok !== true || data.route !== "/api/music/venues/db" || data.source?.type !== "postgres" ||
          data.source?.table !== "music_venues" || data.page !== page || data.limit !== 100 ||
          !diagnosticCount(data.total) || data.total > 1000 || !Array.isArray(data.data) || data.data.length > 100 ||
          data.count !== data.data.length || data.totalPages !== Math.ceil(data.total / 100) ||
          data.hasNextPage !== (page < data.totalPages) || data.hasPrevPage !== (page > 1 && data.totalPages > 0) ||
          total !== null && (data.total !== total || data.totalPages !== totalPages)) throw Object.assign(Error(), { kind: "names" });
      total = data.total; totalPages = data.totalPages;
      for (const raw of data.data) {
        const id = censusId(raw?.venue_id);
        if (!id || typeof raw.venue !== "string" || !raw.venue.trim() || raw.venue.length > 200 || /[\u0000-\u001f]/.test(raw.venue)) continue;
        const safe = safeManualImportValue({ name: raw.venue.trim() }).data?.name;
        if (typeof safe !== "string" || safe !== raw.venue.trim()) continue;
        if (names.has(id) && names.get(id) !== safe) conflicts.add(id);
        else names.set(id, safe);
      }
      if (!data.hasNextPage) { conflicts.forEach(id => names.delete(id)); return names; }
    }
    throw Object.assign(Error(), { kind: "names" });
  }
  function censusMatches(detail, pending) {
    const a = detail.parameters, b = pending.parameters;
    return detail.operationId === pending.operationId && a.limit === b.limit && a.budgetSeconds === b.budgetSeconds &&
      a.maxAgeHours === b.maxAgeHours && a.forceRefresh === b.forceRefresh && censusSame(a.venueIds, b.venueIds) &&
      detail.selectedVenueIds.every(id => b.venueIds.includes(id)) &&
      !detail.results.some(row => ["success", "incomplete", "failed"].includes(row.status) &&
        (!b.venueIds.includes(row.venue_id) || !detail.selectedVenueIds.includes(row.venue_id))) &&
      (detail.inflight === null || detail.selectedVenueIds.includes(detail.inflight.venue_id));
  }
  function censusTerminal(detail) {
    return ["completed", "stopped", "interrupted"].includes(detail.status) && !detail.requiresReconciliation && detail.inflight === null;
  }
  function censusClean(detail) {
    return detail.status === "completed" && censusTerminal(detail) && detail.parameters.venueIds.length > 0 &&
      censusSame(detail.selectedVenueIds, detail.parameters.venueIds) && detail.selectedVenueIds.every(id => {
      const rows = detail.results.filter(row => row.venue_id === id);
      return rows.length === 1 && rows[0].status === "success" && diagnosticCount(rows[0].total) && parseAdminTimestamp(rows[0].verifiedAt);
    });
  }
  async function censusReadOperation(run, id) {
    const raw = await censusRequest(run, CENSUS_ROUTE + "/" + encodeURIComponent(id));
    if (raw.missing) return null;
    const detail = projectCensusOperation(raw);
    if (!detail || detail.operationId !== id) throw Object.assign(Error(), { kind: "contract" });
    const saved = censusPending.get(id);
    if (saved && censusMatches(detail, saved) && censusTerminal(detail)) {
      censusPending.delete(id); saveCensusPending();
      if (censusPlan) {
        if (censusClean(detail)) censusPlan.remaining = censusPlan.remaining.filter(venueId => !saved.parameters.venueIds.includes(venueId));
        else censusPlan = null;
      }
    }
    censusDetail = detail;
    return detail;
  }
  async function censusReadStatus(run, force = false) {
    const raw = await censusRequest(run, CENSUS_ROUTE + "?limit=10&maxAgeHours=24&forceRefresh=" + String(force));
    const preview = projectCensusPreview(raw);
    if (!preview) throw Object.assign(Error(), { kind: "contract" });
    const discovery = projectCensusDiscovery(await censusRequest(run, CENSUS_ROUTE + "/operations/recent"));
    if (!discovery) throw Object.assign(Error(), { kind: "contract" });
    censusPreview = preview; censusDiscovery = discovery; censusCheckedAt = new Date().toISOString();
    for (const item of [...censusPending.values()]) await censusReadOperation(run, item.operationId);
    try { censusNames = await censusLoadNames(run); }
    catch (error) { if (["auth", "stale"].includes(error.kind)) throw error; censusNames.clear(); }
    return preview;
  }
  async function censusAction(kind, work) {
    if (!prepareStationEntry() || !censusAllowed() || censusRun || manualImportRun || showResolverRun) return;
    const run = { kind, generation, token: bearer, controllers: new Set(), readers: new Set(), timers: new Set(), posted: false,
      focusOperationId: document.activeElement?.getAttribute("data-census-operation"), userMoved: false };
    const moved = event => { if (event.isTrusted) run.userMoved = true; };
    document.addEventListener("pointerdown", moved, true); document.addEventListener("keydown", moved, true);
    run.cleanupFocus = () => { document.removeEventListener("pointerdown", moved, true); document.removeEventListener("keydown", moved, true); };
    censusRun = run; censusMessage = kind === "execute" ? "Sending this confirmed batch once. Keep Admin open." : "Reading the current census.";
    const expiryTimer = setTimeout(() => {
      if (censusRun !== run) return;
      cancelCensus("Your Admin session expired."); clearSession(); present("idle", "Your session expired. Connect again to read any saved census operation.");
    }, Math.max(1, expiresAt - Date.now())); run.timers.add(expiryTimer);
    updateManualImportControls(); renderCensus();
    try { await work(run); }
    catch (error) {
      if (censusRun !== run) return;
      if (error.kind === "auth") {
        cancelCensus("Census authorization ended."); clearSession(); clearPassword();
        present("idle", "Access ended. Connect again to read the saved census operation. No further census requests will be sent."); return;
      }
      censusMessage = run.posted ? "Completion is unverified. Use the saved operation's read-only status. Never repeat this POST or replace it with another operation." :
        error.kind === "busy" ? "Another operation is active. No census write was started here. Check Status before continuing." :
        error.kind === "names" ? "Venue names could not be verified. Confirmation is blocked; no census write was requested." :
        "Census controls are unavailable or the expected backend support is not deployed. No authentication fallback or automatic retry will occur.";
      censusConfirmation = null;
    } finally {
      run.timers.forEach(clearTimeout); run.cleanupFocus?.();
      if (censusRun === run) {
        censusRun = null; updateManualImportControls(); renderCensus();
        if (run.focusOperationId && !run.userMoved && censusAllowed() && document.activeElement === document.body) {
          const equivalent = [...censusPanel.querySelectorAll("[data-census-operation]")].find(button =>
            button.dataset.censusOperation === run.focusOperationId && !button.disabled && button.getClientRects().length);
          (equivalent || censusNode("check")).focus({ preventScroll: true });
        }
      }
    }
  }
  function censusNewOperation() {
    if (typeof crypto.randomUUID !== "function") throw Error();
    return "venue-" + crypto.randomUUID();
  }
  async function prepareCensus(mode, next = false) {
    if (censusWriteBlocked()) return;
    await censusAction("prepare", async run => {
      censusConfirmation = null;
      const force = mode === "all", preview = await censusReadStatus(run, force);
      if (censusWriteBlocked()) { censusMessage = "An active or unresolved operation blocks census writes. Read its status first."; return; }
      const qualified = preview.venues.filter(row => row.venue_id && row.category === "eligible" && (force || row.lastVerifiedAt === null)).map(row => row.venue_id);
      const remaining = next && censusPlan?.mode === mode ? censusPlan.remaining.filter(id => qualified.includes(id)) : qualified;
      const limit = Number(censusNode("limit").value);
      if (![5, 10].includes(limit)) throw Error();
      const ids = remaining.slice(0, limit);
      censusPlan = { mode, remaining };
      if (!ids.length) { censusMessage = force ? "No qualified venues are available for refresh." : "No eligible venue needs its first verified census."; return; }
      if (ids.some(id => !censusKnownName(id))) throw Object.assign(Error(), { kind: "names" });
      censusConfirmation = { operationId: censusNewOperation(), parameters: {
        limit: ids.length, budgetSeconds: 120, maxAgeHours: 24, forceRefresh: force, venueIds: ids } };
      censusMessage = remaining.length + " qualified venues in this plan; this confirmation covers " + ids.length + ". Review the exact names, IDs and operation. Every later batch requires a separate confirmation.";
    });
    if (censusConfirmation && censusAllowed()) censusNode("execute").focus({ preventScroll: true });
  }
  async function executeCensus() {
    const pending = censusConfirmation;
    if (!pending || censusWriteBlocked()) return;
    await censusAction("execute", async run => {
      const prior = await censusRequest(run, CENSUS_ROUTE + "/" + pending.operationId);
      if (!prior.missing) { censusMessage = "This operation already exists. No POST was repeated. Read its status."; censusConfirmation = null; return; }
      // Durable recovery metadata must be retained before the only execute POST.
      const saved = { operationId: pending.operationId, parameters: pending.parameters, attemptedAt: new Date().toISOString() };
      censusPending.set(saved.operationId, saved);
      if (!saveCensusPending()) { censusPending.delete(saved.operationId); throw Error(); }
      censusConfirmation = null; run.posted = true;
      const raw = await censusRequest(run, CENSUS_ROUTE, { body: { mode: "execute", confirm: true,
        operationId: saved.operationId, ...saved.parameters }, timeout: 180000 });
      const detail = projectCensusOperation(raw);
      if (!detail || !censusMatches(detail, saved) || !censusClean(detail)) {
        if (detail) censusDetail = detail;
        censusMessage = "The batch needs review. Read its operation status before any further census write."; return;
      }
      // A separate GET verifies durable completion. A status GET's replayed flag is expected.
      const confirmed = await censusReadOperation(run, saved.operationId);
      if (!confirmed || !censusMatches(confirmed, saved) || !censusClean(confirmed)) {
        censusMessage = "The execute response was not confirmed by a stored status read. Keep this operation paused."; return;
      }
      if (censusPlan) censusPlan.remaining = censusPlan.remaining.filter(id => !saved.parameters.venueIds.includes(id));
      censusPreview = null;
      censusMessage = "This batch is complete and verified by a separate read. Check Status or explicitly prepare the next batch; no later batch starts automatically.";
    });
  }
  async function inspectCensusOperation(id) {
    if (!censusOperationId(id)) return;
    await censusAction("status", async run => {
      const detail = await censusReadOperation(run, id);
      censusMessage = !detail ? "No operation journal was found. That alone does not prove an interrupted POST was never admitted. Keep the saved operation paused." :
        detail.requiresReconciliation || !censusTerminal(detail) ? "This operation is active or unresolved. No POST will be repeated." :
        "Stored operation status read. No census was executed by this check.";
    });
  }
  readCensusPending();
  censusReady = !!censusPanel;
  censusNode("check")?.addEventListener("click", () => censusAction("check", async run => {
    censusConfirmation = null; await censusReadStatus(run);
    censusMessage = censusPending.size ? "Saved operations remain unresolved. Use Read Operation Status; no further census write is permitted." :
      censusNames.size ? "Current census and bounded operation history read. Nothing was refreshed." :
        "Census status read; venue names are unavailable. Batch confirmation is blocked.";
  }));
  censusNode("recent-refresh")?.addEventListener("click", () => censusAction("operations", async run => {
    const discovery = projectCensusDiscovery(await censusRequest(run, CENSUS_ROUTE + "/operations/recent"));
    if (!discovery) throw Error();
    censusDiscovery = discovery; censusMessage = "Bounded operation history read. Select an operation to read its full status.";
  }));
  censusNode("missing")?.addEventListener("click", () => prepareCensus("missing"));
  censusNode("all")?.addEventListener("click", () => prepareCensus("all"));
  censusNode("next")?.addEventListener("click", () => prepareCensus(censusPlan?.mode, true));
  censusNode("execute")?.addEventListener("click", executeCensus);
  censusNode("cancel")?.addEventListener("click", () => { censusConfirmation = null; censusPlan = null; renderCensus(); censusNode("check").focus({ preventScroll: true }); });
  censusNode("confirm")?.addEventListener("keydown", event => {
    if (event.key === "Escape" && !censusRun) { event.preventDefault(); censusConfirmation = null; renderCensus(); censusNode("check").focus({ preventScroll: true }); }
  });
  censusPanel?.addEventListener("toggle", () => { if (!censusPanel.open) cancelCensus("You closed the census controls."); updateCensusControls(); });
  renderCensus();


  // History is reporting only. Each archive supplies bounded, ordered pages; no import command is used here.
  const historyPanel = importsPanel?.querySelector("[data-admin-import-history]");
  const historyFilter = historyPanel?.querySelector("[data-history-filter]");
  const historyRefresh = historyPanel?.querySelector("[data-history-refresh]");
  const historyMore = historyPanel?.querySelector("[data-history-more]");
  const historyMessage = historyPanel?.querySelector("[data-history-message]");
  const historyChecked = historyPanel?.querySelector("[data-history-checked]");
  const historyList = historyPanel?.querySelector("[data-history-list]");
  const HISTORY_AUTOMATIC_LOAD_COST_VERIFIED = false; // Measured PostgreSQL query cost is still awaiting verification.
  const HISTORY_PAGE_SIZE = 5;
  const historyColumns = Object.freeze(["rows_fetched", "rows_imported", "rows_inserted", "rows_updated", "rows_skipped", "total_rows_after_import"]);
  let historyGeneration = 0, historyRun = null, historyState = emptyHistory();
  function emptyHistory(filter = "all") {
    return { filter, records: [], streams: null, loaded: false, stale: false, moreBlocked: false, hasMore: false, checkedAt: null,
      reason: "Use Refresh History to retrieve the latest five entries. Automatic loading awaits query-cost verification." };
  }
  function historyAllowed() {
    return canEnterStation() && stage.dataset.adminView === "imports" && importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && historyPanel && historyFilter && historyRefresh && historyMore && historyMessage && historyList;
  }
  function updateHistoryControls() {
    if (!historyRefresh) return;
    const disabled = !historyAllowed();
    historyRefresh.disabled = disabled || historyRun !== null;
    historyRefresh.setAttribute("aria-busy", String(historyRun !== null && historyRun.kind === "refresh"));
    historyMore.disabled = disabled || historyRun !== null || !historyState.hasMore || historyState.moreBlocked;
    historyMore.setAttribute("aria-busy", String(historyRun?.kind === "more"));
    historyFilter.disabled = disabled;
  }
  function historyOrder(a, b) {
    const at = a.started_at ? Date.parse(a.started_at) : -Infinity, bt = b.started_at ? Date.parse(b.started_at) : -Infinity;
    return at === bt ? b.id - a.id : at > bt ? -1 : 1;
  }
  function validateHistoryPage(data, archive, page) {
    if (!diagnosticObject(data) || data.ok !== true || data.route !== `/api/admin/import-history/${archive}` || data.source !== "postgres" || data.section !== archive || data.availability !== "Available" || !parseAdminTimestamp(data.generatedAt) ||
      !Array.isArray(data.items) || data.items.length > HISTORY_PAGE_SIZE || data.count !== data.items.length || data.page !== page || data.limit !== HISTORY_PAGE_SIZE || !diagnosticCount(data.total) || data.total < data.count ||
      data.totalPages !== Math.ceil(data.total / HISTORY_PAGE_SIZE) || data.hasNextPage !== (page < data.totalPages) || data.hasPrevPage !== (page > 1 && data.totalPages > 0) ||
      !Array.isArray(data.warnings) || data.warnings.length > 10 || !data.warnings.every(value => typeof value === "string" && value.length <= 2048)) return false;
    const ids = new Set();
    for (const item of data.items) {
      if (!diagnosticObject(item) || !Number.isSafeInteger(item.id) || item.id <= 0 || ids.has(item.id) || item.section !== archive || typeof item.category !== "string" || item.category.length > 320 || item.dataset !== `${archive}.${item.category}` ||
        !["status", "source", "source_identifier", "import_type"].every(key => typeof item[key] === "string" && item[key].length <= 320) || !importScalar(item.error_message, 2048) ||
        !["started_at", "finished_at", "created_at"].every(key => item[key] === "" || typeof item[key] === "string" && parseAdminTimestamp(item[key])) ||
        !historyColumns.every(key => importCount(item[key])) || item.rows_failed !== null || !importCount(item.duration_ms) || !diagnosticObject(item.metric_provenance) || typeof item.details_limited !== "boolean" ||
        !["warnings", "errors"].every(key => Array.isArray(item[key]) && item[key].length <= 10 && item[key].every(value => typeof value === "string" && value.length <= 2048) && importCount(item[key + "_count"]) && (item[key + "_count"] !== null || !item[key].length) && (item[key + "_count"] === null || item[key + "_count"] >= item[key].length))) return false;
      for (const key of historyColumns) {
        const value = item[key], provenance = item.metric_provenance[key];
        if (!["stored_positive", "explicit_zero", "stored_explicit", "unavailable", "conflict"].includes(provenance) || value === null && !["unavailable", "conflict"].includes(provenance) ||
          value === 0 && !["explicit_zero", "stored_explicit"].includes(provenance) || value > 0 && !["stored_positive", "stored_explicit"].includes(provenance) || item.status.trim().toLowerCase() === "running" && value !== null) return false;
      }
      if (item.startedAt !== undefined && item.startedAt !== item.started_at || item.finishedAt !== undefined && item.finishedAt !== item.finished_at ||
        (item.warnings_count > 10 || item.errors_count > 10) && !item.details_limited) return false;
      ids.add(item.id);
    }
    return data.items.every((item, i) => i === 0 || historyOrder(data.items[i - 1], item) <= 0);
  }
  function historyRecord(item) {
    const safe = safeManualImportValue(item), value = safe.data;
    const article = document.createElement("article"); article.className = "admin-history__record"; article.dataset.historyRecord = ""; article.dataset.historyId = String(item.id);
    const heading = document.createElement("div"); heading.className = "admin-history__heading"; article.appendChild(heading);
    const archive = item.section === "music" ? "Music" : "Wrestling", collection = ({ bands: "Bands", shows: "Shows", people: "People", venues: "Venues" })[item.category] || "Collection not available";
    importText(heading, "h3", `${archive} · ${collection}`);
    const status = ({ success: "Success", warning: "Warning", failed: "Failed", error: "Error", running: "Running" })[item.status.trim().toLowerCase()] || "Status not available";
    article.dataset.historyStatus = item.error_message || item.errors_count > 0 || ["Failed", "Error"].includes(status) ? "Error" : item.warnings_count > 0 || status === "Warning" ? "Warning" : status;
    importText(heading, "span", `${status}${status === "Success" && (item.error_message || item.errors_count > 0) ? " · Errors reported" : status === "Success" && item.warnings_count > 0 ? " · Warnings" : ""}`);
    const started = importText(heading, "time", formatAdminDateTime(item.started_at, "Import time not available")); if (item.started_at) started.dateTime = item.started_at;
    const metrics = document.createElement("dl"); metrics.className = "admin-imports__metrics"; metrics.dataset.historyMetrics = ""; article.appendChild(metrics);
    const add = (list, label, value) => { const pair = document.createElement("div"); importText(pair, "dt", label); importText(pair, "dd", value); list.appendChild(pair); };
    for (const [key, label] of [["rows_imported", "Imported records"], ["rows_updated", "Updated records"], ["rows_skipped", "Skipped records"], ["rows_failed", "Failed records"]]) add(metrics, label, diagnosticCount(item[key]) ? item[key] : "Not available");
    const details = document.createElement("details"); details.className = "admin-history__details"; importText(details, "summary", "Import Details"); article.appendChild(details);
    const body = document.createElement("div"); body.className = "admin-history__body"; details.appendChild(body);
    const issues = document.createElement("details"); issues.className = "admin-imports__issues"; importText(issues, "summary", "Warnings & Errors"); body.appendChild(issues);
    if (value.error_message) importText(issues, "p", value.error_message);
    for (const key of ["warnings", "errors"]) {
      const count = item[key + "_count"], label = key === "warnings" ? "Warnings" : "Errors";
      importText(issues, "p", count === null ? `${label}: Not available.` : `${label}: ${count} reported message${count === 1 ? "" : "s"}${count > item[key].length ? `; showing ${item[key].length}` : ""}.`);
      (Array.isArray(value[key]) ? value[key] : []).forEach(message => importText(issues, "p", message));
    }
    if (item.details_limited || safe.limited) importText(issues, "p", "Some supplied details are limited or redacted.");
    const extra = document.createElement("details"); extra.className = "admin-imports__technical"; extra.dataset.historyDetails = ""; importText(extra, "summary", "Processing Details"); body.appendChild(extra);
    const facts = document.createElement("dl"); facts.className = "admin-imports__metrics"; extra.appendChild(facts);
    for (const [label, text] of [["Import ID", item.id], ["Archive", archive], ["Stored collection", value.category], ["Source", value.source || "Not available"], ["Source identifier", value.source_identifier || "Not available"], ["Import type", value.import_type || "Not available"], ["Started", formatAdminDateTime(item.started_at, "Not available")], ["Completed", formatAdminDateTime(item.finished_at, "Not available")], ["Execution time", diagnosticCount(item.duration_ms) ? `${item.duration_ms} ms` : "Not available"]]) add(facts, label, text);
    for (const [key, label] of [["rows_fetched", "Source rows fetched"], ["rows_inserted", "Inserted records"], ["total_rows_after_import", "Stored total after import"]]) add(facts, label, diagnosticCount(item[key]) ? item[key] : "Not available");
    importText(extra, "p", "Affected-record details and failed-record counts are not supplied by this history source. Message totals are not record counts.");
    if (item.finished_at && item.started_at && Date.parse(item.finished_at) < Date.parse(item.started_at)) importText(extra, "p", "Stored completion precedes the start; timing is unverified.");
    const technical = document.createElement("details"); technical.className = "admin-imports__technical admin-history__response"; importText(technical, "summary", "Technical Response"); const json = importText(technical, "pre", safe.text); json.dataset.historyJson = ""; body.appendChild(technical);
    article._historyItem = item; return article;
  }
  function renderHistory() {
    if (!historyList) return;
    historyFilter.value = historyState.filter;
    historyMessage.textContent = `${historyState.stale ? "Stale results. " : ""}${historyState.reason}`;
    historyChecked.textContent = `Last checked: ${formatAdminDateTime(historyState.checkedAt, "Not available")}. Displaying ${historyState.records.length} import${historyState.records.length === 1 ? "" : "s"}.`;
    const existing = new Map([...historyList.children].map(node => [Number(node.dataset.historyId), node]));
    const ids = new Set(historyState.records.map(item => item.id));
    existing.forEach((node, id) => { if (!ids.has(id)) node.remove(); });
    historyState.records.forEach((item, index) => { const old = existing.get(item.id), node = old?._historyItem === item ? old : historyRecord(item); if (old && old !== node) old.replaceWith(node); if (historyList.children[index] !== node) historyList.insertBefore(node, historyList.children[index] || null); });
    historyList.setAttribute("aria-busy", String(historyRun !== null)); updateHistoryControls();
  }
  function cancelHistory() {
    const run = historyRun; if (!run) return;
    historyGeneration += 1; historyRun = null;
    run.timers.forEach(clearTimeout); run.controllers.forEach(controller => controller.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
    historyState.stale = historyState.records.length > 0;
    historyState.reason = "History request canceled. Use Refresh History or Show More to retry.";
    renderHistory();
  }
  function resetHistory() {
    cancelHistory(); historyState = emptyHistory(); if (historyPanel) historyPanel.open = false; renderHistory();
  }
  function historyCurrent(run) {
    if (historyRun !== run || run.generation !== historyGeneration || run.filter !== historyState.filter) return false;
    if (!historyAllowed()) { cancelHistory(); prepareStationEntry(); return false; } return true;
  }
  async function fetchHistoryPage(archive, page, run) {
    const controller = new AbortController(); run.controllers.add(controller); let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    const path = archive ? `/api/admin/import-history/${archive}?limit=5&page=${page}` : "/health";
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${path}`, { method: "GET", headers: archive ? { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` } : { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal });
      if (archive && [401, 403].includes(response.status)) {
        try { await response.body?.cancel(); } catch {}
        if (historyCurrent(run)) { cancelHistory(); clearSession(); clearPassword(); present("idle", "Your session has expired or access was denied. Connect again."); }
        throw new Error("Authorization unavailable.");
      }
      const parsed = await boundedEndpointJson(response, run, controller);
      if (parsed.unavailable) throw new Error("History response exceeds the 128 KiB limit.");
      if (parsed.unsupported || parsed.invalid) { controller.abort(); throw new Error("History response could not be read safely."); }
      if (!response.ok) throw new Error(`HTTP ${response.status}: history reporting is unavailable.`);
      if (!archive) { if (!importReportingCapability(parsed.data)) throw new Error("Read-only reporting is not verified on this backend. No history request was sent."); return parsed.data; }
      if (parsed.data?.availability === "Unavailable" && parsed.data?.route === `/api/admin/import-history/${archive}`) throw new Error(`${archive === "music" ? "Music" : "Wrestling"} history is unavailable.`);
      if (!validateHistoryPage(parsed.data, archive, page)) throw new Error("The history response contract or ordering could not be verified.");
      return parsed.data;
    } catch (error) {
      if (timedOut) throw new Error("History request exceeded 15 seconds.");
      if (error instanceof SyntaxError) throw new Error("History response is not valid JSON.");
      if (error instanceof TypeError) throw new Error("History connection is unavailable.");
      throw error;
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
  }
  async function loadHistory(kind = "refresh") {
    if (historyRun || !historyPanel?.open || !prepareStationEntry() || !historyAllowed() || kind === "more" && (!historyState.hasMore || historyState.moreBlocked)) return;
    const archives = historyState.filter === "all" ? ["music", "wrestling"] : [historyState.filter];
    const focused = [historyRefresh, historyMore].includes(document.activeElement) ? document.activeElement : null;
    const run = { generation: ++historyGeneration, filter: historyState.filter, kind, controllers: new Set(), readers: new Set(), timers: new Set(), focused };
    historyRun = run; historyState.stale = historyState.records.length > 0; historyState.reason = kind === "more" ? "Loading the next five older entries…" : "Retrieving the latest five entries…"; renderHistory();
    const streams = Object.fromEntries(archives.map(archive => { const old = kind === "more" ? historyState.streams?.[archive] : null; return [archive, old ? { ...old, buffer: old.buffer.slice() } : { nextPage: 1, buffer: [], ended: false }]; }));
    const prior = kind === "more" ? historyState.records : [], seen = new Set(prior.map(item => item.id));
    let overlaps = false;
    try {
      await fetchHistoryPage(null, 1, run); if (!historyCurrent(run)) return;
      const warnings = [];
      for (const archive of archives) {
        const stream = streams[archive];
        if (stream.buffer.length < HISTORY_PAGE_SIZE && !stream.ended) {
          if (stream.nextPage > 2001) { historyState.moreBlocked = true; throw new Error("The backend history-page limit was reached. Refresh to return to the latest entries."); }
          const data = await fetchHistoryPage(archive, stream.nextPage, run); if (!historyCurrent(run)) return;
          const known = new Set([...seen, ...stream.buffer.map(item => item.id)]);
          for (const item of data.items) { if (known.has(item.id)) { overlaps = true; continue; } known.add(item.id); stream.buffer.push(item); }
          stream.buffer.sort(historyOrder); stream.nextPage += 1; stream.ended = !data.hasNextPage;
          warnings.push(...data.warnings.map(value => safeManualImportValue(value).data));
          if (stream.buffer.length < HISTORY_PAGE_SIZE && !stream.ended) { historyState.moreBlocked = true; throw new Error("History changed while paging. Refresh History to obtain a new ordered view."); }
        }
      }
      const candidates = archives.flatMap(archive => streams[archive].buffer).sort(historyOrder), unique = new Map();
      for (const item of candidates) { if (seen.has(item.id) || unique.has(item.id)) { overlaps = true; continue; } unique.set(item.id, item); }
      const next = [...unique.values()].slice(0, HISTORY_PAGE_SIZE);
      if (prior.length && next.some(item => historyOrder(prior[prior.length - 1], item) > 0)) { historyState.moreBlocked = true; throw new Error("Newer history appeared while paging. Refresh History to restore chronological order."); }
      const consumed = new Set(next.map(item => item.id));
      for (const stream of Object.values(streams)) stream.buffer = stream.buffer.filter(item => !consumed.has(item.id));
      historyState.records = prior.concat(next); historyState.streams = streams; historyState.loaded = true; historyState.stale = false; historyState.moreBlocked = false;
      historyState.hasMore = Object.values(streams).some(stream => stream.buffer.length || !stream.ended);
      historyState.checkedAt = new Date().toISOString();
      historyState.reason = !historyState.records.length ? "No import history was reported for this selection." : `${next.length} ${kind === "more" ? "older" : "latest"} entr${next.length === 1 ? "y" : "ies"} received.${!historyState.hasMore ? " No older entries remain in this response." : ""}${overlaps ? " Overlapping page entries were omitted; refresh for the latest view." : ""}${warnings.length ? " Reporting warnings: " + warnings.join(" ") : ""}`;
    } catch (error) {
      if (!historyCurrent(run)) return;
      historyState.stale = historyState.records.length > 0;
      historyState.reason = `${safeManualImportValue(error?.message || "History is unavailable.").data}${historyState.records.length ? " Previous results retained." : " No verified entries were loaded."}`;
    } finally {
      run.timers.forEach(clearTimeout);
      if (historyRun === run) {
        historyRun = null; renderHistory();
        if (run.focused && document.activeElement === document.body && historyPanel.open && historyAllowed()) (run.focused.disabled ? historyRefresh : run.focused).focus({ preventScroll: true });
      }
    }
  }
  historyPanel?.addEventListener("toggle", () => { if (!historyPanel.open) return; if (HISTORY_AUTOMATIC_LOAD_COST_VERIFIED && !historyState.loaded) loadHistory(); else { prepareStationEntry(); updateHistoryControls(); } });
  historyRefresh?.addEventListener("click", () => loadHistory());
  historyMore?.addEventListener("click", () => loadHistory("more"));
  historyFilter?.addEventListener("change", () => { const selected = historyFilter.value; if (!["all", "music", "wrestling"].includes(selected) || selected === historyState.filter || !historyAllowed()) return; cancelHistory(); historyState = emptyHistory(selected); renderHistory(); loadHistory(); });
  renderHistory();


  // Conflict reporting never executes imports. Only recorded failed/error operations have a complete supported feed.
  const conflictsPanel = importsPanel?.querySelector("[data-admin-conflicts]");
  const conflictsRefresh = conflictsPanel?.querySelector("[data-conflicts-refresh]");
  const conflictsMore = conflictsPanel?.querySelector("[data-conflicts-more]");
  const conflictsMessage = conflictsPanel?.querySelector("[data-conflicts-message]");
  const conflictsChecked = conflictsPanel?.querySelector("[data-conflicts-checked]");
  const conflictsList = conflictsPanel?.querySelector("[data-conflicts-list]");
  const CONFLICTS_AUTOMATIC_LOAD_COST_VERIFIED = false; // Live PostgreSQL query cost remains unverified.
  const conflictSources = Object.freeze(["music", "wrestling"].flatMap(archive => ["failed", "error"].map(status => Object.freeze({ id: `${archive}-${status}`, archive, status }))));
  let conflictsGeneration = 0, conflictsRun = null, conflictsState = emptyConflicts();
  function emptyConflicts() {
    return { records: [], streams: null, loaded: false, stale: false, hasMore: false, moreBlocked: false, checkedAt: null,
      reason: "Use Refresh Conflicts to retrieve recorded failed imports. Automatic loading awaits query-cost verification." };
  }
  function conflictsAllowed() {
    return canEnterStation() && stage.dataset.adminView === "imports" && importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && conflictsPanel && conflictsRefresh && conflictsMore && conflictsMessage && conflictsList;
  }
  function updateConflictsControls() {
    if (!conflictsRefresh) return;
    const disabled = !conflictsAllowed();
    conflictsRefresh.disabled = disabled || conflictsRun !== null;
    conflictsMore.disabled = disabled || conflictsRun !== null || !conflictsState.hasMore || conflictsState.moreBlocked;
    conflictsRefresh.setAttribute("aria-busy", String(conflictsRun?.kind === "refresh"));
    conflictsMore.setAttribute("aria-busy", String(conflictsRun?.kind === "more"));
  }
  function validateConflictPage(data, spec, page) {
    return validateHistoryPage(data, spec.archive, page) && diagnosticObject(data.filters) && data.filters.section === spec.archive && data.filters.status === spec.status &&
      data.items.every(item => item.status.trim().toLowerCase() === spec.status);
  }
  function conflictRecord(item) {
    const node = historyRecord(item), safe = safeManualImportValue(item), value = safe.data;
    delete node.dataset.historyRecord; delete node.dataset.historyId;
    node.dataset.conflictRecord = ""; node.dataset.conflictId = String(item.id); node.classList.add("admin-conflicts__record");
    const heading = node.querySelector(".admin-history__heading"), started = heading.querySelector("time");
    started.textContent = `Started: ${formatAdminDateTime(item.started_at, "Not available")}`;
    const finished = importText(heading, "time", `Completed: ${formatAdminDateTime(item.finished_at, "Not available")}`); if (item.finished_at) finished.dateTime = item.finished_at;
    const explanation = document.createElement("p"); explanation.className = "admin-conflicts__explanation";
    explanation.textContent = value.error_message || value.errors?.[0] || "The backend recorded this import as failed. No error description was supplied.";
    heading.after(explanation); node._conflictItem = item; return node;
  }
  function renderConflicts() {
    if (!conflictsList) return;
    conflictsMessage.textContent = `${conflictsState.stale ? "Stale results. " : ""}${conflictsState.reason}`;
    conflictsChecked.textContent = `Last checked: ${formatAdminDateTime(conflictsState.checkedAt, "Not available")}. Displaying ${conflictsState.records.length} failed import${conflictsState.records.length === 1 ? "" : "s"}.`;
    const existing = new Map([...conflictsList.children].map(node => [Number(node.dataset.conflictId), node])), ids = new Set(conflictsState.records.map(item => item.id));
    existing.forEach((node, id) => { if (!ids.has(id)) node.remove(); });
    conflictsState.records.forEach((item, index) => { const old = existing.get(item.id), node = old?._conflictItem === item ? old : conflictRecord(item); if (old && old !== node) old.replaceWith(node); if (conflictsList.children[index] !== node) conflictsList.insertBefore(node, conflictsList.children[index] || null); });
    conflictsList.setAttribute("aria-busy", String(conflictsRun !== null)); updateConflictsControls();
  }
  function cancelConflicts() {
    const run = conflictsRun; if (!run) return;
    conflictsGeneration += 1; conflictsRun = null;
    run.timers.forEach(clearTimeout); run.controllers.forEach(controller => controller.abort()); run.readers.forEach(reader => { reader.cancel().catch(() => {}); });
    conflictsState.stale = conflictsState.records.length > 0; conflictsState.reason = "Conflict reporting canceled. Use Refresh Conflicts or Show More to retry."; renderConflicts();
  }
  function resetConflicts() {
    cancelConflicts(); conflictsState = emptyConflicts();
    if (conflictsPanel) { conflictsPanel.open = false; conflictsPanel.querySelectorAll("details").forEach(node => { node.open = false; }); }
    renderConflicts();
  }
  function conflictsCurrent(run) {
    if (conflictsRun !== run || run.generation !== conflictsGeneration) return false;
    if (!conflictsAllowed()) { cancelConflicts(); prepareStationEntry(); return false; } return true;
  }
  async function fetchConflictPage(spec, page, run) {
    const controller = new AbortController(); run.controllers.add(controller); let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000); run.timers.add(timer);
    const path = spec ? `/api/admin/import-history/${spec.archive}?limit=5&page=${page}&status=${spec.status}` : "/health";
    try {
      const response = await fetch(`https://vmpix-data.onrender.com${path}`, { method: "GET", headers: spec ? { Accept: "application/json", "X-V3-Admin-Request": "1", Authorization: `Bearer ${bearer}` } : { Accept: "application/json" }, credentials: "omit", mode: "cors", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal });
      if (spec && [401, 403].includes(response.status)) {
        try { await response.body?.cancel(); } catch {}
        if (conflictsCurrent(run)) { cancelConflicts(); clearSession(); clearPassword(); present("idle", "Your session has expired or access was denied. Connect again."); }
        throw new Error("Authorization unavailable.");
      }
      const parsed = await boundedEndpointJson(response, run, controller);
      if (parsed.unavailable) throw new Error("Conflict reporting exceeds the 128 KiB limit.");
      if (parsed.unsupported || parsed.invalid) { controller.abort(); throw new Error("Conflict reporting could not be read safely."); }
      if (!response.ok) throw new Error(`HTTP ${response.status}: conflict reporting is unavailable.`);
      if (!spec) { if (!importReportingCapability(parsed.data)) throw new Error("Read-only reporting is not verified on this backend. No history request was sent."); return parsed.data; }
      if (parsed.data?.availability === "Unavailable" && parsed.data?.route === `/api/admin/import-history/${spec.archive}`) throw new Error(`${spec.archive === "music" ? "Music" : "Wrestling"} failure history is unavailable.`);
      if (!validateConflictPage(parsed.data, spec, page)) throw new Error("The failed-import response contract, filter or ordering could not be verified.");
      return parsed.data;
    } catch (error) {
      if (timedOut) throw new Error("Conflict reporting exceeded 15 seconds.");
      if (error instanceof SyntaxError) throw new Error("Conflict reporting is not valid JSON.");
      if (error instanceof TypeError) throw new Error("Conflict reporting connection is unavailable.");
      throw error;
    } finally { clearTimeout(timer); run.timers.delete(timer); run.controllers.delete(controller); }
  }
  async function loadConflicts(kind = "refresh") {
    if (conflictsRun || !conflictsPanel?.open || !prepareStationEntry() || !conflictsAllowed() || kind === "more" && (!conflictsState.hasMore || conflictsState.moreBlocked)) return;
    const focused = [conflictsRefresh, conflictsMore].includes(document.activeElement) ? document.activeElement : null;
    const run = { generation: ++conflictsGeneration, kind, controllers: new Set(), readers: new Set(), timers: new Set(), focused };
    conflictsRun = run; conflictsState.stale = conflictsState.records.length > 0; conflictsState.reason = kind === "more" ? "Loading the next five older failed imports…" : "Retrieving the latest five failed imports…"; renderConflicts();
    const streams = Object.fromEntries(conflictSources.map(spec => { const old = kind === "more" ? conflictsState.streams?.[spec.id] : null; return [spec.id, old ? { ...old, buffer: old.buffer.slice() } : { nextPage: 1, buffer: [], ended: false }]; }));
    const prior = kind === "more" ? conflictsState.records : [], seen = new Set(prior.map(item => item.id));
    let overlaps = false;
    try {
      await fetchConflictPage(null, 1, run); if (!conflictsCurrent(run)) return;
      const warnings = [], jobs = conflictSources.filter(spec => streams[spec.id].buffer.length < 5 && !streams[spec.id].ended);
      let jobIndex = 0, failure = null;
      const worker = async () => {
        while (!failure && jobIndex < jobs.length && conflictsCurrent(run)) {
          const spec = jobs[jobIndex++], stream = streams[spec.id];
          try {
            if (stream.nextPage > 2001) { conflictsState.moreBlocked = true; throw new Error("The backend history-page limit was reached. Refresh to return to the latest entries."); }
            const data = await fetchConflictPage(spec, stream.nextPage, run); if (!conflictsCurrent(run)) return;
            const known = new Set([...seen, ...stream.buffer.map(item => item.id)]);
            for (const item of data.items) { if (known.has(item.id)) { overlaps = true; continue; } known.add(item.id); stream.buffer.push(item); }
            stream.buffer.sort(historyOrder); stream.nextPage += 1; stream.ended = !data.hasNextPage;
            warnings.push(...data.warnings.map(value => safeManualImportValue(value).data));
            if (stream.buffer.length < 5 && !stream.ended) { conflictsState.moreBlocked = true; throw new Error("Failure history changed while paging. Refresh Conflicts to obtain a new ordered view."); }
          } catch (error) { failure ||= error; }
        }
      };
      await Promise.all([worker(), worker()]); if (!conflictsCurrent(run)) return; if (failure) throw failure;
      const candidates = conflictSources.flatMap(spec => streams[spec.id].buffer).sort(historyOrder), unique = new Map();
      for (const item of candidates) { if (seen.has(item.id) || unique.has(item.id)) { overlaps = true; continue; } unique.set(item.id, item); }
      const next = [...unique.values()].slice(0, 5);
      if (prior.length && next.some(item => historyOrder(prior[prior.length - 1], item) > 0)) { conflictsState.moreBlocked = true; throw new Error("Newer failure history appeared while paging. Refresh Conflicts to restore chronological order."); }
      const consumed = new Set(next.map(item => item.id));
      for (const stream of Object.values(streams)) stream.buffer = stream.buffer.filter(item => !consumed.has(item.id));
      conflictsState.records = prior.concat(next); conflictsState.streams = streams; conflictsState.loaded = true; conflictsState.stale = false; conflictsState.moreBlocked = false;
      conflictsState.hasMore = Object.values(streams).some(stream => stream.buffer.length || !stream.ended); conflictsState.checkedAt = new Date().toISOString();
      conflictsState.reason = !conflictsState.records.length ? "No recorded failed/error import operations were returned." : `${next.length} ${kind === "more" ? "older" : "latest"} failed import${next.length === 1 ? "" : "s"} received.${!conflictsState.hasMore ? " No older entries remain in this response." : ""}${overlaps ? " Overlapping page entries were omitted; refresh for the latest view." : ""}${warnings.length ? " Reporting warnings: " + [...new Set(warnings)].join(" ") : ""}`;
    } catch (error) {
      if (!conflictsCurrent(run)) return;
      conflictsState.stale = conflictsState.records.length > 0;
      conflictsState.reason = `${safeManualImportValue(error?.message || "Conflict reporting is unavailable.").data}${conflictsState.records.length ? " Previous results retained." : " No verified failed imports were loaded."}`;
    } finally {
      run.timers.forEach(clearTimeout);
      if (conflictsRun === run) {
        conflictsRun = null; renderConflicts();
        if (run.focused && document.activeElement === document.body && conflictsPanel.open && conflictsAllowed()) (run.focused.disabled ? conflictsRefresh : run.focused).focus({ preventScroll: true });
      }
    }
  }
  conflictsPanel?.addEventListener("toggle", () => { if (!conflictsPanel.open) return; if (CONFLICTS_AUTOMATIC_LOAD_COST_VERIFIED && !conflictsState.loaded) loadConflicts(); else { prepareStationEntry(); updateConflictsControls(); } });
  conflictsRefresh?.addEventListener("click", () => loadConflicts());
  conflictsMore?.addEventListener("click", () => loadConflicts("more"));
  renderConflicts();


  // No safe read-only lock reporter is available. A local check must never imply a verified lock state.
  const protectionPanel = importsPanel?.querySelector("[data-admin-protection]");
  const protectionCheck = protectionPanel?.querySelector("[data-protection-check]");
  const protectionMessage = protectionPanel?.querySelector("[data-protection-message]");
  const protectionAttempt = protectionPanel?.querySelector("[data-protection-attempt]");
  function protectionAllowed() {
    return canEnterStation() && stage.dataset.adminView === "imports" && importsPanel && !importsPanel.hidden && !importsPanel.hasAttribute("inert") && protectionPanel?.open && protectionCheck && protectionMessage && protectionAttempt;
  }
  function updateProtectionControls() {
    if (!protectionCheck) return;
    protectionCheck.disabled = !protectionAllowed();
    protectionCheck.setAttribute("aria-disabled", String(protectionCheck.disabled));
  }
  function resetProtection() {
    if (!protectionPanel) return;
    protectionPanel.open = false; protectionPanel.querySelectorAll("details").forEach(node => { node.open = false; });
    protectionMessage.textContent = "Live lock reporting is unavailable. All lock states remain Unknown.";
    protectionAttempt.textContent = "Not available"; protectionAttempt.removeAttribute("datetime"); protectionAttempt.removeAttribute("title");
    updateProtectionControls();
  }
  function checkProtection() {
    if (!prepareStationEntry() || !protectionAllowed()) return;
    const attempt = new Date().toISOString();
    protectionMessage.textContent = "No safe live reporting source is available. No request was sent; lock states remain Unknown.";
    protectionAttempt.dateTime = attempt; protectionAttempt.textContent = formatAdminDateTime(attempt, "Not available");
    protectionAttempt.title = "Local check attempt only; no server lock state was verified.";
  }
  protectionPanel?.addEventListener("toggle", updateProtectionControls);
  protectionCheck?.addEventListener("click", checkProtection);
  updateProtectionControls();


  function connectAction() {
    if (!available() || busy() || loginPanel.hidden || loginPanel.hasAttribute("inert")) return;
    if (!bearer) return login();
    if (state === "authenticated" || state === "logout-uncertain") return logout();
    return checkSession();
  }
  toggle.addEventListener("click", () => {
    if (!available() || password.disabled) return;
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    toggle.setAttribute("aria-pressed", String(show));
    toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
    toggle.textContent = show ? "HIDE" : "SHOW";
  });
  connect.addEventListener("click", connectAction);
  deckLogout.addEventListener("click", () => {
    if (!deck.hidden && !deck.hasAttribute("inert")) logout();
  });
  apiLogout.addEventListener("click", () => {
    if (!apiPanel.hidden && !apiPanel.hasAttribute("inert")) logout();
  });
  databaseLogout?.addEventListener("click", () => {
    if (!databasePanel.hidden && !databasePanel.hasAttribute("inert")) logout();
  });
  importsLogout?.addEventListener("click", () => {
    if (!importsPanel.hidden && !importsPanel.hasAttribute("inert")) logout();
  });
  systemLogout?.addEventListener("click", () => {
    if (!systemPanel.hidden && !systemPanel.hasAttribute("inert")) logout();
  });
  password.addEventListener("keydown", (event) => {
    if (!available() || event.key !== "Enter" || event.isComposing || password.disabled) return;
    event.preventDefault(); connectAction();
  });
  window.addEventListener("pagehide", () => {
    cancelRequest(); clearSession(); clearPassword();
    resetPresentation(false);
    present("idle", "Enter your password to connect securely.");
  });
  clearPassword();
  present("idle", "Enter your password to connect securely.");
  window.V3AdminModule = Object.freeze({
    canEnterStation,
    prepareStationEntry,
    setStation(station) {
      requestedStation = ["api", "database", "imports", "system"].includes(station) ? station : "deck";
      updateStationPresentation();
    },
    activate({ station = "deck" } = {}) {
      requestedStation = ["api", "database", "imports", "system"].includes(station) ? station : "deck";
      cancelRequest(); active = true; clearPassword();
      present(bearer ? "unverified" : "idle", bearer ? "Checking your session…" : "Enter your password to connect securely.");
      if (bearer) checkSession();
    },
    deactivate() {
      cancelManualImports("You left Admin.");
      cancelCensus("You left Admin.");
      active = false; cancelRequest();
      if (host.contains(document.activeElement)) document.activeElement.blur();
      clearPassword();
      present(bearer ? "unverified" : "idle", bearer ? "Verify your session on return." : "Enter your password to connect securely.");
    }
  });
})();
