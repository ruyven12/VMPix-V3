'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const music = fs.readFileSync(path.join(__dirname, '../modules/music.js'), 'utf8');
const router = fs.readFileSync(path.join(__dirname, '../js/router.js'), 'utf8');
function load(ctx, name, source = music) {
  source = source.replace(/\r\n/g, "\n");
  const start = source.search(new RegExp('^function ' + name + '\\(', 'm'));
  assert(start >= 0, name);
  const body = source.indexOf('{\n', start); assert(body >= 0, name + ' body');
  let depth = 0, quote = '', line = false, block = false, end = body;
  for (; end < source.length; end++) {
    const char = source[end], next = source[end + 1];
    if (line) { if (char === '\n') line = false; continue; }
    if (block) { if (char === '*' && next === '/') { block = false; end++; } continue; }
    if (quote) { if (char === '\\') { end++; continue; } if (char === quote) quote = ''; continue; }
    if (char === '/' && next === '/') { line = true; end++; continue; }
    if (char === '/' && next === '*') { block = true; end++; continue; }
    if (char === '"' || char === "'" || char === '\x60') { quote = char; continue; }
    if (char === '{') depth++;
    if (char === '}' && --depth === 0) { end++; break; }
  }
  vm.runInContext(source.slice(start, end), ctx);
}
function dom() {
  const document = { visibilityState: 'visible', activeElement: null };
  const camel = text => text.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
  const match = (node, selector) => selector.split(',').some(value => {
    const text = value.trim();
    if (text.startsWith('[')) return node.hasAttribute(text.slice(1, -1).split('=')[0]);
    if (text.startsWith('.')) return text.slice(1).split('.').every(name => node.classList.contains(name));
    return node.tag === text;
  });
  function node(tag) {
    const n = { tag, className: '', children: [], parentElement: null, attributes: {}, dataset: {}, events: {}, hidden: false, inert: false,
      isConnected: true, scrollTop: 123, scrollLeft: 7, clientWidth: 300, offsetWidth: 56, offsetLeft: 0, textContent: '',
      append(...items) { items.forEach(item => { item.remove?.(); item.parentElement = this; this.children.push(item); }); },
      replaceChildren(...items) { this.children.forEach(item => { item.parentElement = null; }); this.children = []; this.append(...items); },
      remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this); this.parentElement = null; },
      setAttribute(key, value) { this.attributes[key] = String(value); if (key.startsWith('data-')) this.dataset[camel(key.slice(5))] = String(value); },
      getAttribute(key) { return key.startsWith('data-') ? this.dataset[camel(key.slice(5))] ?? null : this.attributes[key] ?? null; },
      hasAttribute(key) { return key.startsWith('data-') ? camel(key.slice(5)) in this.dataset : key in this.attributes; },
      removeAttribute(key) { delete this.attributes[key]; if (key === 'src') this.srcRemoved = true; if (key.startsWith('data-')) delete this.dataset[camel(key.slice(5))]; },
      contains(target) { return target === this || this.children.some(child => child.contains?.(target)); },
      closest(selector) { for (let current = this; current; current = current.parentElement) if (match(current, selector)) return current; return null; },
      querySelectorAll(selector) { const found = []; const visit = current => { current.children.forEach(child => { if (match(child, selector)) found.push(child); visit(child); }); }; visit(this); return found; },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
      addEventListener(name, handler, options) { this.events[name] = handler; options?.signal?.addEventListener('abort', () => { if (this.events[name] === handler) delete this.events[name]; }); },
      removeEventListener(name, handler) { if (this.events[name] === handler) delete this.events[name]; },
      focus() { document.activeElement = this; }, scrollTo(value) { if ('top' in value) this.scrollTop = value.top; if ('left' in value) this.scrollLeft = value.left; },
      cloneNode() { const copy = node(this.tag); Object.assign(copy, { complete: this.complete, naturalWidth: this.naturalWidth, src: this.src }); return copy; },
      setPointerCapture() {}
    };
    n.classList = { contains: value => n.className.split(/\s+/).includes(value), add(value) { this.toggle(value, true); }, remove(value) { this.toggle(value, false); },
      toggle(value, enabled) { const list = new Set(n.className.split(/\s+/).filter(Boolean)); if (enabled) list.add(value); else list.delete(value); n.className = [...list].join(' '); } };
    Object.defineProperty(n, 'firstChild', { get: () => n.children[0] || null });
    return n;
  }
  document.createElement = node; document.createElementNS = (_namespace, tag) => node(tag); document.body = node('body'); document.activeElement = document.body;
  return { document, node };
}
function focusFixture(count = 4) {
  const d = dom(), root = d.node('section'), nodes = {}, images = [], selected = [], closes = [];
  for (const name of ['image', 'stage', 'close', 'prev', 'next', 'counter', 'status', 'range']) {
    const node = d.node(['close','prev','next'].includes(name) ? 'button' : 'div'); node.setAttribute('data-set-focus-' + name, ''); nodes[name] = node; root.append(node);
  }
  const scroller = d.node('article'), trigger = d.node('button'), prior = d.node('div'), alreadyInert = d.node('div'); alreadyInert.inert = true;
  scroller.append(prior, alreadyInert, root); trigger.id = 'origin';
  function Image() { const image = d.node('img'); image.complete = true; image.naturalWidth = 800; image.naturalHeight = 1200; image.decode = () => Promise.resolve(); images.push(image); return image; }
  const ctx = vm.createContext({ ...d, setFocusSession: null, musicPhotoFocusSession: null, personPhotoFocusSession: null,
    v3RouteContext: { entry: 'entry01', pending: false }, Image, AbortController, Map, Set, Array, Number, queueMicrotask,
    window: d.node('window'), galleryImageFallbackSrc: 'fallback.svg', checkpointV3Resume() {},
    currentArchiveAnalyticsIntent: () => false, dispatchArchiveAnalytics() {}, protectArchiveImage() {},
    applyMusicGalleryImageLoading: (image, _index, options) => { image.loading = options?.firstVisible ? 'eager' : 'lazy'; image.decoding = 'async'; },
    beginArchiveAnalytics: () => null });
  ['isMusicPhotoFocusCurrent','closeMusicPhotoFocus','selectMusicPhotoFocusPhoto','openMusicPhotoFocus'].forEach(name => load(ctx, name));
  let selectedKey = '';
  const entries = Array.from({ length: count }, (_, index) => ({ key: 'p' + index, tile: d.node('button'), photo: { image_key: 'p' + index }, sources: ['large-' + index, 'small-' + index], alt: 'Actual caption ' + index }));
  const owner = { root, scroller, entries, trigger, siblings: [prior, alreadyInert], range: count + ' loaded', closeLabel: 'Return',
    current: () => true, contains: () => true, selectedKey: () => selectedKey,
    select(entry) { selectedKey = entry.key; selected.push(entry.key); }, opened() {},
    closed(s, restore) { closes.push(restore); if (restore) { s.scroller.scrollTo({ top: s.scrollTop, left: s.scrollLeft }); s.trigger.focus({ preventScroll: true }); } },
    requestClose() { ctx.closeMusicPhotoFocus(); } };
  return { ...d, ctx, root, nodes, images, owner, selected, closes, trigger, scroller, prior, alreadyInert,
    async decodeLatest() { await images.at(-1).onload(); } };
}
test('shared Focus keeps prior decoded image through pending navigation and rejects a late decode from an older selection', async () => {
  const f = focusFixture(); const s = f.ctx.openMusicPhotoFocus(f.owner, 0); await f.decodeLatest();
  const first = s.image.firstChild;
  f.ctx.selectMusicPhotoFocusPhoto(1); let resolve; f.images.at(-1).decode = () => new Promise(done => { resolve = done; });
  const stale = f.images.at(-1).onload(); assert.equal(s.image.firstChild, first);
  f.ctx.selectMusicPhotoFocusPhoto(2); resolve(); await stale; assert.equal(s.image.firstChild, first);
  await f.decodeLatest(); assert.equal(s.image.firstChild.src, 'large-2'); assert.equal(s.counter.textContent, '03 / 04');
  f.ctx.closeMusicPhotoFocus();
});
test('shared decoded cache stays at3 and close aborts pending work while restoring exact inert/focus/scroll ownership', async () => {
  const f = focusFixture(5), s = f.ctx.openMusicPhotoFocus(f.owner, 0);
  for (let index = 0; index < 5; index++) { if (index) f.ctx.selectMusicPhotoFocusPhoto(index); await f.decodeLatest(); }
  assert.equal(s.images.size, 3);
  f.ctx.selectMusicPhotoFocusPhoto(0); const pending = f.images.at(-1), onload = pending.onload;
  f.scroller.scrollTop = 0; f.ctx.closeMusicPhotoFocus();
  assert.equal(pending.onload, null); assert.equal(pending.srcRemoved, true); assert.equal(f.root.hidden, true);
  assert.equal(f.prior.inert, false); assert.equal(f.alreadyInert.inert, true); assert.equal(f.scroller.scrollTop, 123);
  assert.equal(f.document.activeElement, f.trigger); assert.equal(f.root.events.keydown, undefined);
  await onload(); assert.equal(f.nodes.image.children.length, 0);
});
test('shared arrows/keyboard/swipe wrap the immutable collection and respect modified input', () => {
  const f = focusFixture(3), s = f.ctx.openMusicPhotoFocus(f.owner, 0);
  f.nodes.prev.events.click({}); assert.equal(s.index, 2);
  const event = { target: f.root, key: 'ArrowRight', preventDefault() {}, stopPropagation() {} };
  f.root.events.keydown(event); assert.equal(s.index, 0);
  f.root.events.keydown({ ...event, ctrlKey: true }); assert.equal(s.index, 0);
  f.nodes.stage.events.pointerdown({ isPrimary: true, pointerType: 'touch', pointerId: 1, clientX: 200, clientY: 100 });
  f.nodes.stage.events.pointerup({ pointerId: 1, clientX: 130, clientY: 105 }); assert.equal(s.index, 1);
  f.root.events.keydown({ ...event, key: 'Escape' }); assert.equal(f.ctx.musicPhotoFocusSession, null);
});
test('same-context changed entry invalidates a pending image without publishing stale pixels', async () => {
  const f = focusFixture(), s = f.ctx.openMusicPhotoFocus(f.owner, 0), pending = f.images.at(-1);
  f.ctx.v3RouteContext.entry = 'different-entry'; await pending.onload();
  assert.equal(s.image.children.length, 0); assert.equal(f.ctx.isMusicPhotoFocusCurrent(s), false);
  f.ctx.closeMusicPhotoFocus(s, false);
});
test('default Set adapter retains native history, loaded range, selection, controls and Hero return semantics', async () => {
  const f = focusFixture(3), grid = f.node('div'), gallery = f.node('article'), viewport = f.node('div'), hero = f.node('button');
  viewport.className = 'set-dossier-viewport'; gallery.dataset.albumId = 'album-A'; gallery.setAttribute('aria-hidden', 'false'); viewport.append(gallery);
  hero.setAttribute('data-set-featured-open', ''); gallery.append(hero, grid, f.root); f.root.setAttribute('data-set-focus', '');
  const records = new WeakMap(); f.owner.entries.forEach((entry, index) => { entry.tile.setAttribute('data-gallery-photo', ''); grid.append(entry.tile); records.set(entry.tile, { imageKey: entry.key, imageSrc: 'small-' + index, caption: entry.alt }); });
  const calls = [];
  Object.assign(f.ctx, { setGallery: gallery, galleryGrid: grid, setFeaturedPhotoRecords: records, activeSetGalleryPhotoMode: 'preview', activeSetGalleryPhotoTotal: 50,
    setFeaturedPhotoLoad: null, setGalleryBand: { textContent: 'Actual Band' }, getRouteFromUrl: () => ({ name: 'set-detail' }),
    getActiveShellScroller: () => f.scroller, isLightboxOpen: () => false, pushSetDossierMode: (...args) => calls.push(args),
    backSetDossierMode: () => false, getSetGalleryAllModePhotoKey: photo => photo?.imageKey || '',
    getGalleryPhotoLightboxSrc: tile => 'large-' + [...grid.children].indexOf(tile),
    selectGalleryPhoto: tile => { f.ctx.activeGalleryPhoto = tile; }, syncSetFeaturedPhoto: tile => calls.push(['hero', tile]) });
  ['isSetFocusCurrent','closeSetFocus','selectSetFocusPhoto','openSetFocus'].forEach(name => load(f.ctx, name));
  f.ctx.openSetFocus(grid.children[1], { currentTarget: grid.children[1] }); await f.decodeLatest();
  const s = f.ctx.setFocusSession;
  assert.deepEqual(calls[0], ['focus', 'preview']); assert.equal(s.tiles.length, 3);
  assert.equal(f.nodes.range.textContent, '3 loaded / 50 in album'); assert.equal(f.nodes.close.textContent, 'Return to Hero');
  assert.equal(gallery.classList.contains('is-set-focus'), true); assert.equal(s.index, 1);
  f.ctx.closeSetFocus(); assert.equal(f.document.activeElement, hero); assert.equal(f.ctx.setFocusSession, null);
});
test('Person adapter opens its full19-photo collection from four previews with independent thumbnails, metadata and return', async () => {
  const f = focusFixture(), detail = f.scroller, card = f.node('article'), signature = f.node('span'), rail = f.node('nav'), info = f.node('details'), fields = f.node('dl');
  signature.setAttribute('data-person-signature', ''); signature.dataset.signatureId = '1';
  card.className = 'person-show-card'; card.dataset.personShowId = 'S1'; card.dataset.personShowAlbumId = 'A1';
  const group = f.node('section'); group.className = 'person-legacy-show'; group._personLegacyExpansion = { expanded: true };
  detail.append(signature, group); group.append(card); card.append(f.trigger); f.trigger.id = 'person-origin';
  let settlements = 0;
  rail.setAttribute('data-person-focus-thumbs', ''); info.setAttribute('data-person-focus-info', ''); fields.setAttribute('data-person-focus-fields', ''); info.append(f.node('summary'), fields); f.root.append(rail, info);
  const photos = Array.from({ length: 19 }, (_, index) => ({ image_key: 'key-' + index, caption: index ? '' : 'Actual caption', thumb: 'thumb-' + index, large: 'full-' + index }));
  Object.assign(f.ctx, { personDetail: detail, musicPersonTaggedShowHydrationToken: 7, personPhotoFocusSession: null,
    getRouteFromUrl: () => ({ name: 'person-detail' }), getMusicPersonTaggedLightboxPhotos: value => value,
    getMusicPersonPhotoFocusRoot: () => f.root, getMusicPersonTaggedPhotoIdentity: photo => photo.image_key,
    getMusicPersonMatchedPhotoUrl: photo => photo.thumb, getMusicPersonMatchedPhotoLightboxUrl: photo => photo.large,
    getMusicPeopleText: value => typeof value === 'string' ? value : '', getMusicPersonArchiveDateParts: () => null, formatMusicPersonArchiveDateParts: () => '',
    getMusicPersonTaggedShowDateLabel: show => show.date || '', createMusicPersonTaggedLightboxTile: () => f.node('button'),
    settleMusicPersonLegacyExpansion: node => { assert.equal(node, group); assert.equal(detail.classList.contains('is-person-photo-focus'), false); settlements++; node._personLegacyExpansion = null; },
    alignMusicPersonPhotoFocusThumbs() {}, createMusicPersonPhotoReadout: () => ({ update(_key, rows) { fields.rows = rows; }, dispose() { fields.disposed = true; } }),
    v3Number: value => Number(value) || 0, pushShellLocalDrilldown: kind => { assert.equal(kind, 'music-person-focus'); assert.equal(settlements, 1); return true; }, backShellLocalDrilldown: () => false });
  ['getMusicPersonPhotoFocusInfo','closeMusicPersonPhotoFocus','openMusicPersonTaggedPhotoLightbox'].forEach(name => load(f.ctx, name));
  f.ctx.openMusicPersonTaggedPhotoLightbox(photos, 3, f.trigger, { showId: 'S1', albumId: 'A1', title: 'Authored Show', venue: 'Real Venue' });
  assert.equal(settlements, 1); assert.equal(f.ctx.personPhotoFocusSession.scrollTop, 123);
  assert.equal(f.ctx.personPhotoFocusSession.entries.length, 19); assert.equal(f.nodes.counter.textContent, '04 / 19');
  assert.equal(rail.children.length, 19); assert.equal(rail.children[3].getAttribute('aria-current'), 'true');
  assert.equal(f.images.length, 1, 'thumbnail DOM does not start19 decoded full-image loads');
  rail.children[18].events.click({}); assert.equal(f.nodes.counter.textContent, '19 / 19'); assert.equal(rail.children[18].getAttribute('aria-current'), 'true');
  assert(fields.rows.some(row => row[1] === 'Real Venue'));
  f.ctx.closeMusicPersonPhotoFocus(); assert.equal(fields.disposed, true); assert.equal(f.document.activeElement, f.trigger); assert.equal(detail.scrollTop, 123);
  f.ctx.openMusicPersonTaggedPhotoLightbox(photos, 0, f.trigger, { showId: 'S1', albumId: 'A1' }, null, { history: false, restoredFocus: { photo: 'removed-photo' } });
  assert.equal(f.ctx.personPhotoFocusSession, null);
  assert.equal(card.querySelector('[data-person-gallery-status]').textContent, 'The saved photograph is unavailable in this collection.');
});
test('Person Photo Info exposes only real supported metadata and omits sparse/generated placeholders', () => {
  const ctx = vm.createContext({ getMusicPeopleText: String, getMusicPersonTaggedShowDateLabel: () => '', getMusicPersonArchiveDateParts: () => null, formatMusicPersonArchiveDateParts: () => '' });
  load(ctx, 'getMusicPersonPhotoFocusInfo');
  const real = ctx.getMusicPersonPhotoFocusInfo({ caption: 'An authored caption' }, { title: 'Real Show', venue: 'Real Venue', location: 'Town' });
  assert.deepEqual(Array.from(real, row => Array.from(row)), [['Caption','An authored caption'],['Show','Real Show'],['Venue','Real Venue'],['Location','Town']]);
  assert.equal(ctx.getMusicPersonPhotoFocusInfo({ caption: {} }, { title: 'Tagged Show 2', venue: 'Venue Pending', location: 'Location Pending' }).length, 0);
  assert.equal(ctx.getMusicPersonPhotoFocusInfo({}, { title: 'Tagged Archive Photos' }).length, 0);
});
test('existing local router adapter captures Music UI and dispatches Person Back/Forward without touching Set local history', () => {
  const d = dom(), route = { name: 'person-detail', canonicalUrl: '/music/people/1' }, restores = [], adoptions = [], pushed = [];
  const history = { state: { v3EntryId: 'base-entry01', index: 1 }, replaceState(value) { this.state = value; this.base = value; }, pushState(value) { this.state = value; pushed.push(value); }, back() { this.backs = (this.backs || 0) + 1; } };
  const ctx = vm.createContext({ ...d, history, location: { href: route.canonicalUrl }, Map, Set, Number, JSON,
    v3RouteContext: { entry: 'base-entry01', route, url: route.canonicalUrl, pending: false }, shellHistoryIndex: 1,
    SHELL_HISTORY_INDEX_KEY: 'index', getRouteFromUrl: () => route, getShellHistoryIndex: state => state?.index ?? null,
    createV3EntryId: () => 'child-entry02', checkpointV3Resume() {}, v3EntriesRenderedInDocument: new Set(),
    captureMusicResumeState: () => ({ focus: 'person-origin', photoFocus: { photo: 'key-3' } }),
    captureWrestlingResumeState() { throw Error('Wrong source adapter'); }, adoptMusicPersonPhotoFocusEntry: entry => adoptions.push(entry),
    cancelShellBackSweep() {}, cancelV3ResumeRestore() {}, v3ResumeKey: () => 'key',
    sessionStorage: { getItem: () => null }, MutationObserver: class { observe() {} },
    setTimeout: () => 1, restoreMusicPersonPhotoFocusHistory: (open, ui) => { restores.push([open, ui]); return true; } });
  d.document.querySelector = () => d.node('div');
  ['getShellLocalDrilldownKind','getShellLocalDrilldown','captureShellLocalDrilldownUI','rememberShellLocalDrilldownUI',
    'adoptShellLocalDrilldownEntry','pushShellLocalDrilldown','backShellLocalDrilldown','handleShellLocalDrilldownHistory'].forEach(name => load(ctx, name, router));
  assert.equal(ctx.getShellLocalDrilldownKind({ name: 'set-detail' }), '');
  assert.equal(ctx.pushShellLocalDrilldown('music-person-focus'), true); assert.equal(history.state.v3EntryId, 'child-entry02');
  assert.equal(adoptions[0], 'child-entry02'); assert.equal(ctx.backShellLocalDrilldown(), true); assert.equal(history.backs, 1);
  history.state = history.base; assert.equal(ctx.handleShellLocalDrilldownHistory({ state: history.base }), true); assert.equal(restores[0][0], false);
  history.state = pushed[0]; assert.equal(ctx.handleShellLocalDrilldownHistory({ state: pushed[0] }), true); assert.equal(restores[1][0], true);
});


test('local Person Focus entry adoption rebases retained reveal ownership and More state without replaying it', () => {
  const before = JSON.stringify(['base-entry01','1']), after = JSON.stringify(['child-entry02','1']), completed = new Set(['photo:S1|p1']);
  const group = { _personGalleryState: { entry: 'base-entry01', revealed: true }, _personLegacyExpansion: { entry: 'base-entry01' } };
  const motion = { entryKey: before };
  const ctx = vm.createContext({ JSON, Set, Map, getRouteFromUrl: () => ({ name: 'person-detail' }), musicPersonIdentityMotion: motion,
    personDetail: { dataset: { personIdentity: '1' }, querySelector: () => ({ dataset: { signatureId: '1' } }), querySelectorAll: () => [group] },
    musicPersonIdentityRevealVisits: new Set([before]), musicPersonResonanceRevealVisits: new Set([before]), musicPersonLegacyRevealVisits: new Map([[before,completed]]) });
  load(ctx, 'adoptMusicPersonPhotoFocusEntry'); ctx.adoptMusicPersonPhotoFocusEntry('child-entry02');
  assert.equal(motion.entryKey, after); assert.equal(ctx.musicPersonIdentityRevealVisits.has(after), true);
  assert.equal(ctx.musicPersonResonanceRevealVisits.has(after), true); assert.equal(ctx.musicPersonLegacyRevealVisits.get(after), completed);
  assert.equal(group._personGalleryState.entry, 'child-entry02'); assert.equal(group._personGalleryState.revealed, true);
  assert.equal(group._personLegacyExpansion.entry, 'child-entry02');
});
test('Person restore never treats a mismatched local entry as ready and reopens the requested validated collection once', async () => {
  const context = { entry: 'new-entry02' }, trigger = {}, show = { thumbnails: [{ image_key: 'p1' }] }, closed = [], opened = [];
  const card = { _personShowData: show, dataset: { personShowId: 'S1', personShowAlbumId: 'A1', personId: '1', personName: 'Person' },
    contains: node => node === trigger, querySelector: () => trigger };
  const stale = { context, entry: 'old-entry01' };
  const ctx = vm.createContext({ v3RouteContext: context, personPhotoFocusSession: stale, personPhotoFocusRestore: null,
    personDetail: { querySelector: () => ({ dataset: { signatureId: '1' } }), querySelectorAll: () => [card] },
    document: { getElementById: () => trigger }, getMusicPersonTaggedLightboxPhotos: value => value,
    isMusicPhotoFocusCurrent: s => s.entry === context.entry,
    closeMusicPhotoFocus: (s, restore) => { closed.push([s, restore]); ctx.personPhotoFocusSession = null; },
    openMusicPersonTaggedPhotoLightboxFromThumb: async (...args) => {
      opened.push(args); ctx.personPhotoFocusSession = { context, entry: context.entry, personKey: '1', showId: 'S1', albumId: 'A1', entries: [{ key: 'p2' }], index: 0 };
    }, selectMusicPhotoFocusPhoto() {}, v3ResumeWake() {} });
  load(ctx, 'restoreMusicPersonPhotoFocusHistory');
  const ui = { photoFocus: { person: '1', show: 'S1', album: 'A1', photo: 'p2', trigger: 'origin' } };
  assert.equal(ctx.restoreMusicPersonPhotoFocusHistory(true, ui), false);
  assert.equal(closed.length, 1); assert.equal(closed[0][0], stale); assert.equal(closed[0][1], false);
  assert.equal(opened.length, 1); assert.equal(opened[0][4].history, false); assert.equal(opened[0][4].expectedEntry, 'new-entry02');
  await Promise.resolve();
  assert.equal(ctx.restoreMusicPersonPhotoFocusHistory(true, ui), true); assert.equal(opened.length, 1);
});


function geometryFixture(count = 4) {
  const f = focusFixture(), detail = f.node('article'), card = f.node('div'), images = [];
  card.className = 'person-show-card'; card.dataset.personShowId = 'S1'; card.dataset.personShowAlbumId = 'A1'; detail.append(card);
  for (let index = 0; index < count; index++) {
    const thumb = f.node('button'); thumb.className = 'person-show-tagged-thumb'; thumb.dataset.personLegacyPhotoKey = 'id:p' + index;
    const image = f.node('img'); image.src = 'https://photos.example.test/show/album/i-' + index + '/0/hash-' + index + '/XL/photo-' + index + '.jpg';
    image.complete = true; image.naturalWidth = 800; image.naturalHeight = 1200; image.loading = 'lazy'; image.decoding = 'async'; image.style = {};
    thumb.append(image); card.append(thumb); images.push(image);
  }
  Object.assign(f.ctx, { personDetail: detail, V3_RESUME_VERSION: 1,
    v3RouteContext: { entry: 'child-entry02', url: '/music/people/1' }, captureV3Scroll: () => [{ key: '[data-person-detail]', top: 0, left: 0 }],
    personPhotoFocusSession: { sourceGeometryStatus: 'missing' } });
  ['readMusicPersonSourceGeometry','getMusicPersonSourceGeometryTargets','captureMusicPersonSourceGeometry',
    'applyMusicPersonSourceGeometry','fitMusicPersonSourceGeometrySnapshot'].forEach(name => load(f.ctx, name));
  const envelope = ui => ({ version: 1, entry: f.ctx.v3RouteContext.entry, url: f.ctx.v3RouteContext.url, ui, scroll: f.ctx.captureV3Scroll() });
  return { ...f, detail, card, images, envelope,
    pending() { images.forEach(image => { image.complete = false; image.naturalWidth = image.naturalHeight = 0; }); } };
}
test('real source geometry round-trips compact exact assets and reserves intrinsic layout while reload images remain unloaded', () => {
  const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1');
  assert.equal(geometry.status, 'measured'); assert.equal(geometry.g.length, 1); assert.equal(geometry.g[0][3].length, 4);
  const sources = f.images.map(image => image.src); f.pending();
  const result = f.ctx.applyMusicPersonSourceGeometry(geometry, '1');
  assert.equal(result.status, 'matched'); assert.equal(result.applied, 4);
  f.images.forEach((image, index) => {
    assert.equal(image.getAttribute('width'), '800'); assert.equal(image.getAttribute('height'), '1200');
    assert.equal(image.src, sources[index]); assert.equal(image.loading, 'lazy'); assert.equal(image.decoding, 'async');
    assert.deepEqual(image.style, {}); assert.equal(image.naturalWidth, 0);
  });
  const recaptured = f.ctx.captureMusicPersonSourceGeometry('1', geometry);
  assert.equal(JSON.stringify(recaptured), JSON.stringify(geometry), 'a second reload while Focus is open retains previously validated real dimensions');
});
test('malformed or unbounded geometry is rejected atomically before any source attribute is written', () => {
  for (const invalid of [0, -1, 65536, 1.5, '800', NaN]) {
    const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1'); f.pending();
    geometry.g[0][3][1][2] = invalid;
    assert.equal(f.ctx.applyMusicPersonSourceGeometry(geometry, '1').applied, 0);
    assert(f.images.every(image => image.getAttribute('width') === null));
  }
  for (const suffix of [null, [], {}, { toString: null, valueOf: null }]) {
    const sample = geometryFixture(), malformed = sample.ctx.captureMusicPersonSourceGeometry('1'); sample.pending();
    malformed.g[0][3][0][1] = suffix;
    assert.doesNotThrow(() => { assert.equal(sample.ctx.applyMusicPersonSourceGeometry(malformed, '1').applied, 0); });
    assert(sample.images.every(image => image.getAttribute('width') === null));
  }
  const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1'); f.pending();
  geometry.g[0][3].push(geometry.g[0][3][0]);
  assert.equal(f.ctx.applyMusicPersonSourceGeometry(geometry, '1').applied, 0);
});
test('source geometry requires exact canonical Person, Show, album, photo and asset matches', () => {
  for (const mutation of ['person', 'show', 'album', 'photo', 'asset']) {
    const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1'); f.pending();
    if (mutation === 'person') geometry.p = '2';
    if (mutation === 'show') f.card.dataset.personShowId = 'S2';
    if (mutation === 'album') f.card.dataset.personShowAlbumId = 'A2';
    if (mutation === 'photo') f.images[0].parentElement.dataset.personLegacyPhotoKey = 'id:other';
    if (mutation === 'asset') f.images[0].src += '?new-version=1';
    const result = f.ctx.applyMusicPersonSourceGeometry(geometry, '1');
    assert.equal(f.images[0].getAttribute('width'), null);
    assert.equal(result.applied, ['photo','asset'].includes(mutation) ? 3 : 0);
  }
});
test('intrinsic source dimensions retain a real responsive ratio rather than storing viewport heights', () => {
  const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1'); f.pending();
  f.ctx.applyMusicPersonSourceGeometry(geometry, '1');
  const image = f.images[0], ratio = Number(image.getAttribute('height')) / Number(image.getAttribute('width'));
  assert.equal(ratio, 1.5); assert(Math.abs(152.05 * ratio - 228.075) < 1e-9); assert(Math.abs(128.73 * ratio - 193.095) < 1e-9);
  assert.equal(image.getAttribute('style'), null); assert.deepEqual(image.style, {});
});
test('geometry budget uses the exact entire checkpoint envelope at15999/16000 characters and omits only geometry on overflow', () => {
  for (const target of [15999,16000,16001]) {
    const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1');
    const ui = { photoFocus: { person: '1', top: 829, geometry }, expanded: ['S1|A1'], more: ['S1'], focus: 'origin', padding: '' };
    ui.padding = 'x'.repeat(target - JSON.stringify(f.envelope(ui)).length);
    const originalPadding = ui.padding;
    assert.equal(JSON.stringify(f.envelope(ui)).length, target);
    f.ctx.fitMusicPersonSourceGeometrySnapshot(ui);
    assert.equal(ui.padding, originalPadding); assert.deepEqual(ui.expanded, ['S1|A1']);
    assert(JSON.stringify(f.envelope(ui)).length <= 16000);
    assert.equal(ui.photoFocus.geometry.status, target <= 16000 ? 'measured' : 'budget');
  }
});
test('very large already-loaded source collections report budget omission without truncating gallery/viewer records', () => {
  const f = geometryFixture(300);
  f.images.forEach((image, index) => { image.src = 'https://photos.example.test/show/album/' + index + '/' + ('unique-' + index).repeat(22) + '.jpg'; });
  const before = f.images.map(image => image.src), geometry = f.ctx.captureMusicPersonSourceGeometry('1');
  assert.equal(geometry.status, 'budget'); assert.equal(geometry.g.length, 0);
  assert.equal(f.ctx.getMusicPersonSourceGeometryTargets().length, 300);
  assert.deepEqual(f.images.map(image => image.src), before);
  f.pending();
  const repeated = f.ctx.captureMusicPersonSourceGeometry('1', geometry);
  assert.equal(repeated.status, 'budget'); assert.equal(repeated.g.length, 0, 'second reload does not claim measured/matched0 while source remains unloaded');
  assert.equal(f.ctx.captureMusicPersonSourceGeometry('1', { ...geometry, p: 'other-person' }).status, 'measured', 'an unrelated person budget marker is never adopted');
});
test('an otherwise-valid full base checkpoint is retained even if no geometry status marker can fit', () => {
  const f = geometryFixture(), geometry = f.ctx.captureMusicPersonSourceGeometry('1');
  const ui = { photoFocus: { person: '1', top: 829 }, expanded: ['S1|A1'], padding: '' };
  ui.padding = 'x'.repeat(16000 - JSON.stringify(f.envelope(ui)).length);
  const before = JSON.stringify(f.envelope(ui)); ui.photoFocus.geometry = geometry;
  f.ctx.fitMusicPersonSourceGeometrySnapshot(ui);
  assert.equal(JSON.stringify(f.envelope(ui)), before);
  assert.equal(f.ctx.personPhotoFocusSession.sourceGeometryStatus, 'budget');
});


function readoutFixture({ animated = false, reduced = false, restored = null } = {}) {
  const d = dom(), timers = new Map(), animations = [], events = new AbortController(); let now = 0, serial = 0, owned = true;
  const window = d.node('window'), motion = d.node('motion'); motion.matches = reduced;
  Object.assign(d.document, { hidden: false, hasFocus: () => true, events: {}, addEventListener: window.addEventListener });
  const ctx = vm.createContext({ ...d, window, reducedMotion: motion, Number, Math, Promise,
    Date: { now: () => now }, isMusicPhotoFocusCurrent: () => owned,
    setTimeout(fn, delay) { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; }, clearTimeout(id) { timers.delete(id); } });
  ['createMusicReadoutPixels','animateMusicReadoutPixels','createMusicPersonPhotoReadoutRoot','createMusicPersonPhotoReadout'].forEach(name => load(ctx, name));
  const readoutRoot = ctx.createMusicPersonPhotoReadoutRoot(), root = d.node('section'); root.append(readoutRoot);
  if (animated) {
    const create = d.document.createElementNS;
    d.document.createElementNS = (namespace, tag) => {
      const node = create(namespace, tag); node.animate = (frames, options) => {
        let resolve; const result = { frames, options, canceled: false, finished: new Promise(done => { resolve = done; }), cancel() { this.canceled = true; }, resolve: () => resolve() };
        animations.push(result); return result;
      }; return node;
    };
  }
  const listen = (node, name, handler) => node.addEventListener(name, handler, { signal: events.signal });
  const session = { root }, controller = ctx.createMusicPersonPhotoReadout(session, listen, restored);
  const hook = name => readoutRoot.querySelector('[data-person-readout-' + name + ']');
  return { ...d, ctx, root: readoutRoot, window, motion, controller, timers, animations, hook, session,
    get now() { return now; }, setOwned(value) { owned = value; },
    advance(ms) { const end = now + ms; for (;;) { const next = [...timers].sort((a,b) => a[1].at - b[1].at)[0]; if (!next || next[1].at > end) break; now = next[1].at; timers.delete(next[0]); next[1].fn(); } now = end; },
    deadline: () => Math.min(...[...timers.values()].map(timer => timer.at)),
    async finishPhase() { const pending = animations.filter(animation => !animation.canceled); pending.forEach(animation => animation.resolve()); for(let i=0;i<8;i++) await Promise.resolve(); },
    close() { events.abort(); controller.dispose(); }
  };
}

test('Person readout builds exactly48 independent cells on every retained-root session and shares the exact Set phase', () => {
  const f = readoutFixture({ animated: true }), mask = f.root.querySelector('clipPath');
  assert.equal(mask.children.length, 48); assert.equal(mask.id, 'person-photo-readout-pixels');
  assert.equal(mask.children[47].getAttribute('x'), String(11/12)); assert.equal(mask.children[47].getAttribute('y'), '.75'.replace(/^\./,'0.'));
  f.controller.update('p1', [['Show','Authored Show'],['Venue','Real Venue']]); f.hook('next').events.click({});
  assert.equal(f.animations.length, 48);
  f.animations.forEach((animation, index) => {
    assert.equal(animation.options.duration, 70); assert.equal(animation.options.delay, ((index*17)%6)*5);
    assert.equal(animation.options.easing, 'steps(4, end)'); assert.equal(animation.frames[0].transform, 'scale(1)');
  });
  f.close(); f.ctx.createMusicReadoutPixels(mask); assert.equal(mask.children.length, 48);
  assert.equal(f.hook('text').hasAttribute('aria-busy'), false);
});

test('automatic Person fields start every1500ms without adding the pixel duration; photo change resets and cancels old work', async () => {
  const f = readoutFixture({ animated: true }); f.controller.update('p1', [['Show','Show A'],['Venue','Venue A'],['Band','Band A']]);
  assert.equal(f.deadline(), 1500); f.advance(1500); assert.equal(f.hook('text').dataset.pixelTransition, 'out');
  await f.finishPhase(); assert.equal(f.hook('label').textContent, 'Venue');
  await f.finishPhase(); assert.equal(f.deadline(), 3000);
  f.advance(1500); assert.equal(f.hook('text').hasAttribute('aria-busy'), true);
  const old = f.animations.slice(); f.controller.update('p2', [['Caption','Different photo'],['Show','Show B']]);
  assert.equal(f.hook('label').textContent, 'Caption'); assert.equal(f.hook('value').textContent, 'Different photo');
  assert.equal(f.controller.capture().index, 0); assert.equal(f.hook('text').hasAttribute('aria-busy'), false);
  await f.finishPhase(); assert.equal(f.hook('value').textContent, 'Different photo'); assert(old.every(animation => animation.canceled));
  f.close(); assert.equal(f.timers.size, 0);
});

test('missing facts hide readout, one fact never cycles, and restored field state is bounded', () => {
  const f = readoutFixture({ restored: { index: 99, paused: false } });
  f.controller.update('p1', []); assert.equal(f.root.hidden, true); assert.equal(f.timers.size, 0);
  f.controller.update('p2', [['Venue','Real Venue']]); assert.equal(f.root.hidden, false);
  assert.equal(f.hook('next').disabled, true); assert.equal(f.hook('play').disabled, true); assert.equal(f.timers.size, 0);
  f.close();
  const restored = readoutFixture({ restored: { index: 99, paused: true } });
  restored.controller.update('p1', [['Show','A'],['Venue','B']]); assert.equal(restored.hook('value').textContent, 'B');
  assert.equal(restored.controller.capture().index, 1); assert.equal(restored.timers.size, 0); restored.close();
});

test('manual field navigation pauses5s, Caption overflow has bounded5–15s dwell, and value arrows never navigate photos', () => {
  const f = readoutFixture(); f.controller.update('p1', [['Show','A'],['Venue','B']]);
  f.hook('next').events.click({}); assert.equal(f.hook('label').textContent, 'Venue'); assert.equal(f.deadline(), 5000);
  let stopped = 0, prevented = 0;
  f.root.events.keydown({ target: f.hook('next'), key: 'ArrowLeft', stopPropagation() { stopped++; }, preventDefault() { prevented++; } });
  assert.equal(f.hook('label').textContent, 'Show'); assert.equal(stopped, 1); assert.equal(prevented, 1);
  f.root.events.keydown({ target: f.hook('value'), key: 'ArrowRight', stopPropagation() { stopped++; }, preventDefault() { prevented++; } });
  assert.equal(stopped, 2); assert.equal(prevented, 1); assert.equal(f.hook('label').textContent, 'Show');
  f.root.events.keydown({ target: f.hook('value'), key: 'Escape', stopPropagation() { stopped++; } }); assert.equal(stopped, 2);
  f.hook('value').scrollHeight = 100; f.hook('value').clientHeight = 30;
  f.controller.update('p2', [['Caption','x'.repeat(1000)],['Show','A']]); assert.equal(f.deadline(), 15000);
  f.controller.update('p3', [['Caption','short'],['Show','A']]); assert.equal(f.deadline(), 5000);
  f.close();
});

test('Person readout pauses for visibility, blur, interaction and reduced motion with manual controls intact and complete cleanup', () => {
  const f = readoutFixture(); f.controller.update('p1', [['Show','A'],['Venue','B']]);
  f.document.hidden = true; f.document.events.visibilitychange(); assert.equal(f.timers.size, 0);
  f.document.hidden = false; f.document.events.visibilitychange(); assert.equal(f.deadline(), 1500);
  f.window.events.blur(); assert.equal(f.timers.size, 0); f.window.events.focus(); assert.equal(f.deadline(), 1500);
  f.hook('value').events.pointerdown(); assert.equal(f.timers.size, 0); f.window.events.pointerup(); assert.equal(f.deadline(), 5000);
  f.motion.matches = true; f.motion.events.change(); assert.equal(f.timers.size, 0);
  f.hook('next').events.click({}); assert.equal(f.hook('label').textContent, 'Venue'); assert.equal(f.timers.size, 0);
  f.hook('play').events.click({}); assert.equal(f.deadline(), 1500); assert.equal(f.controller.capture().paused, false);
  f.advance(1500); assert.equal(f.hook('label').textContent, 'Show'); assert.equal(f.animations.length, 0);
  f.close(); assert.equal(f.hook('next').events.click, undefined); assert.equal(f.window.events.focus, undefined);
  const stale = readoutFixture(); stale.controller.update('p1', [['Show','A'],['Venue','B']]); stale.setOwned(false); stale.advance(1500);
  assert.equal(stale.hook('label').textContent, 'Show'); assert.equal(stale.timers.size, 0); stale.close();
});

test('thumbnail rail centers fitting collections and clamps overflowing selection after changes and resize', () => {
  const d = dom(), ctx = vm.createContext({ Math }); load(ctx, 'alignMusicPersonPhotoFocusThumbs');
  const rail = d.node('nav'), button = d.node('button'); rail.append(button);
  rail.scrollWidth = 180; rail.clientWidth = 300; rail.getBoundingClientRect = () => ({left: 20}); button.getBoundingClientRect = () => ({left: 100});
  ctx.alignMusicPersonPhotoFocusThumbs(rail, 0); assert.equal(rail.scrollLeft, 0);
  rail.scrollWidth = 1000; rail.scrollLeft = 0; button.getBoundingClientRect = () => ({left: 900});
  ctx.alignMusicPersonPhotoFocusThumbs(rail, 0); assert.equal(rail.scrollLeft, 700);
  rail.scrollLeft = 0; button.getBoundingClientRect = () => ({left: 20}); ctx.alignMusicPersonPhotoFocusThumbs(rail, 0); assert.equal(rail.scrollLeft, 0);
  rail.clientWidth = 200; button.getBoundingClientRect = () => ({left: 700}); ctx.alignMusicPersonPhotoFocusThumbs(rail, 0); assert.equal(rail.scrollLeft, 608);
  rail.clientWidth = 1100; ctx.alignMusicPersonPhotoFocusThumbs(rail, 0); assert.equal(rail.scrollLeft, 0);
  const css = fs.readFileSync(path.join(__dirname, '../css/modules.css'),'utf8');
  assert.match(css, /person-photo-focus-thumbs button:first-child \{ margin-inline-start: auto;/);
  assert.match(css, /person-photo-focus-thumbs button:last-child \{ margin-inline-end: auto;/);
});


test('same-photo metadata shrinking clamps the field safely, including empty and newly populated facts', () => {
  const f = readoutFixture(); f.controller.update('p1', [['Show','A'],['Venue','B'],['Band','C']]);
  f.hook('previous').events.click({}); assert.equal(f.controller.capture().index, 2);
  f.controller.update('p1', [['Show','A']]); assert.equal(f.controller.capture().index, 0); assert.equal(f.hook('value').textContent, 'A');
  f.controller.update('p1', []); assert.equal(f.root.hidden, true); assert.equal(f.timers.size, 0);
  f.controller.update('p1', [['Venue','Only factual field']]); assert.equal(f.hook('label').textContent, 'Venue'); assert.equal(f.root.hidden, false); f.close();
});
