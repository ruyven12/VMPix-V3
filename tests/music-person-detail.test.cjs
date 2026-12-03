'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../modules/music.js'), 'utf8');
function load(ctx, name) {
  const start = source.search(new RegExp('^function ' + name + '\\(', 'm'));
  assert(start >= 0, name);
  const rest = source.slice(start), next = rest.slice(1).search(/\n(?:async )?function /);
  vm.runInContext(next < 0 ? rest : rest.slice(0, next + 1), ctx);
}
function identityFixture(rows = []) {
  const ctx = vm.createContext({
    Map, Set, Number, URL, musicPersonDetailArchiveRows: new Map(),
    normalizeMusicPersonId: value => String(value ?? '').trim().toLowerCase(),
    getMusicPeopleText: value => value == null ? '' : String(value),
    createMusicPeopleSlug: value => String(value || '').toLowerCase().replace(/\s+/g, '-'),
    getMusicPeopleIndexCollection: () => rows,
    getMusicPersonArchiveCacheKeys: row => [String(row.person_id || row.backend_record?.person_id), String(row.name || '').toLowerCase().replace(/\s+/g, '-')],
    getMusicPeoplePayloadRows: payload => Array.isArray(payload.data) ? payload.data : [],
  });
  ['isMusicPersonRouteAmbiguous', 'findMusicPersonById', 'getCachedMusicPersonDetailArchiveRow',
    'getMusicPersonDetailPayloadRows', 'isExactMusicPersonDetailPayloadRow', 'getMusicPersonDetailPayloadRow'].forEach(name => load(ctx, name));
  return ctx;
}
test('canonical homonyms resolve individually while ambiguous slugs never select a cached first person', () => {
  const rows = [{ person_id: 1, name: 'Alex Doe' }, { person_id: 2, name: 'Alex Doe' }], ctx = identityFixture(rows);
  ctx.musicPersonDetailArchiveRows.set('1', rows[0]);
  assert.equal(ctx.findMusicPersonById('alex-doe'), null);
  assert.equal(ctx.getCachedMusicPersonDetailArchiveRow('alex-doe'), null);
  assert.equal(ctx.getMusicPersonDetailPayloadRow({ data: [rows[0]] }, 'alex-doe', 'Alex Doe'), null);
  assert.equal(ctx.findMusicPersonById('2').person_id, 2);
  assert.equal(ctx.getMusicPersonDetailPayloadRow({ data: rows }, '2', 'Alex Doe').person_id, 2);
});
test('native Detail object extraction ignores nested bands/stats and explicit ID conflict defeats matching name', () => {
  const ctx = identityFixture([{ person_id: 1, name: 'Alex Doe' }]);
  const row = { person_id: 1, name: 'Alex Doe', bands: [{ name: 'Band' }], stats: { photo_count: 12 } };
  assert.equal(ctx.getMusicPersonDetailPayloadRow({ ok: true, data: row }, '1', 'Alex Doe'), row);
  assert.equal(ctx.getMusicPersonDetailPayloadRow({ data: [{ ...row, person_id: 2 }] }, '1', 'Alex Doe'), null);
  assert.throws(() => ctx.getMusicPersonDetailPayloadRow({ ok: false, data: row }, '1', 'Alex Doe'));
});
test('Detail cache never mutates the accepted atomic Index owner', () => {
  const ctx = identityFixture();
  Object.assign(ctx, { normalizeLiveMusicPeople: payload => payload.data,
    normalizeMusicPeopleIndexRow: row => row, isPublicMusicPeopleIndexRow: () => true,
    setMusicPeopleIndexCollection() { throw Error('Index mutation'); } });
  load(ctx, 'mergeMusicPersonDetailArchiveRow');
  const row = { person_id: 1, name: 'Person One' };
  assert.equal(ctx.mergeMusicPersonDetailArchiveRow(row), row);
  assert.equal(ctx.musicPersonDetailArchiveRows.get('1'), row);
  assert.equal(ctx.musicPersonDetailArchiveRows.size, 1);
});
test('known canonical ID uses existing native endpoint; unresolved legacy slug remains an ambiguity-safe search', () => {
  const ctx = identityFixture([{ person_id: 1, name: 'Person One' }]);
  Object.assign(ctx, { MUSIC_PEOPLE_INDEX_API_ROUTE: '/api/music/people/db', MUSIC_BANDS_INDEX_API_BASE_URL: 'https://fixture.invalid',
    MUSIC_PERSON_DETAIL_SEARCH_LIMIT: 100, getMusicPersonDetailSearchName: () => 'Person One' });
  load(ctx, 'getMusicPersonDetailApiUrl');
  assert.equal(ctx.getMusicPersonDetailApiUrl('1').pathname, '/api/music/people/db/1');
  assert.equal(ctx.getMusicPersonDetailApiUrl('person-one').pathname, '/api/music/people/db/1');
  assert.equal(ctx.getMusicPersonDetailApiUrl('missing').searchParams.get('archive'), 'cache');
  assert.equal(ctx.getMusicPersonDetailApiUrl('missing').searchParams.get('search'), 'person one');
});
test('error wins over uninitialized loading; legitimate shared preparation remains pending', () => {
  const ctx = vm.createContext({ normalizeMusicPersonId: String, findMusicPersonById: () => null,
    getCachedMusicPersonDetailArchiveRow: () => null, musicPersonDetailArchiveStates: new Map([['1', 'error']]),
    musicPeopleIndexRequest: null, musicPeopleIndexDataState: 'error', musicPeopleIndexLoaded: false,
    createMusicPersonDetailStateData: state => ({ state }) });
  load(ctx, 'getMusicPersonDetailData');
  assert.equal(ctx.getMusicPersonDetailData('1').state, 'error');
  ctx.musicPersonDetailArchiveStates.set('1', 'preparing'); ctx.musicPeopleIndexDataState = 'loading'; ctx.musicPeopleIndexRequest = {};
  assert.equal(ctx.getMusicPersonDetailData('1').state, 'loading');
});
test('verified-zero is authoritative; Shows never inherit Set count or bounded sample length', () => {
  const ctx = vm.createContext({ Map, Set, Number, normalizeMusicPeopleIndexRow: source => ({ ...source, instrumentNames: [], name: source.name }),
    getMusicPersonAssociatedBandItems: () => [], getMusicPersonTaggedShowRows: source => source.tagged_shows || [],
    getMusicPersonTaggedShowsFromMatchedPhotos: () => [], getMusicPersonTaggedShowPhotos: show => show.matched_photos || [],
    getMusicPersonTaggedShowAlbumId: photo => photo.album_id || '',
    getMusicPeopleText: value => value || '', getMusicPersonDisplayName: value => value,
    formatMusicPeopleNumber: String, getMusicPersonSeenValue: () => 'Pending',
    normalizeMusicPersonId: String, getMusicPersonInstrumentPills: () => [],
    collectMusicPeopleTextValues: value => value || [], uniqueMusicPeopleValues: value => [...new Set(value)] });
  load(ctx, 'getMusicPersonDetailViewData');
  const data = ctx.getMusicPersonDetailViewData({ name: 'Person', person_id: 1,
    photo_count_status: 'verified', verified_photo_count: 0, photo_count: 999, set_count: 7,
    matched_photos: [{ image_key: 'sample' }] }, '1');
  assert.equal(data.archiveRows.find(row => row.label === 'Verified photographs').value, '0');
  assert.equal(data.archiveRows.find(row => row.label === 'Archived sets').value, '7');
  assert(!data.archiveRows.some(row => row.label === 'Documented shows'));
  const unavailable = ctx.getMusicPersonDetailViewData({ name: 'Person', photo_count_status: 'unavailable',
    verified_photo_count: null, photo_count: 999 }, '1');
  assert.equal(unavailable.archiveRows.length, 0);
});
test('explicit mismatched album cannot borrow an associated band Set; Show linking remains separate', () => {
  const ctx = vm.createContext({ getMusicPersonTaggedShowMatchedShow: () => ({ id: 4 }),
    getMusicPersonTaggedShowAlbumId: show => show.album_id,
    getMusicShowSmugAlbums: () => [{ album_id: 'real' }],
    getMusicPersonTaggedShowAlbumKey: album => album.album_id,
    getMusicShowAlbumSetRoute: () => '/music/bands/verified/sets/010126' });
  load(ctx, 'getMusicPersonTaggedShowRoute');
  assert.equal(ctx.getMusicPersonTaggedShowRoute({ album_id: 'other' }, [{ name: 'Wrong band' }]), '');
  assert.equal(ctx.getMusicPersonTaggedShowRoute({ album_id: 'real' }), '/music/bands/verified/sets/010126');
});

function galleryFixture({ result = { isComplete: true, matchedPhotos: [] }, cached = null } = {}) {
  const opened = [], requests = [], cache = new Map(), ctx = vm.createContext({
    Map, Set, Number, v3RouteContext: {}, musicPersonTaggedShowHydrationToken: 7,
    musicPersonTaggedShowHydrationCache: cache,
    getMusicPersonTaggedShowHydrationContext: value => value,
    getMusicPersonTaggedLightboxPhotos: photos => photos,
    getMusicPersonTaggedShowHydrationCacheEntry: () => cached,
    getMusicPersonTaggedShowHydrationKey: () => 'person|show|album',
    getMusicPersonTaggedLightboxIndexForPhoto: (photos, item) => photos.findIndex(photo => photo.key === item.key),
    isMusicPersonTaggedShowHydrationCurrent: () => true,
    requestMusicPersonTaggedShowMatchedPhotos: async (...args) => { requests.push(args); return typeof result === 'function' ? result() : result; },
    openMusicPersonTaggedPhotoLightbox: (...args) => opened.push(args),
  });
  // This function is async, so use its explicit next declaration boundary.
  const a = source.indexOf('async function openMusicPersonTaggedPhotoLightboxFromThumb(');
  const b = source.indexOf('\nfunction openMusicPersonTaggedPhotoLightbox(', a);
  vm.runInContext(source.slice(a, b), ctx);
  const attrs = new Map();
  const trigger = { isConnected: true, closest: () => null, getAttribute: key => attrs.get(key),
    setAttribute: (key, value) => attrs.set(key, value), removeAttribute: key => attrs.delete(key) };
  const show = { personId: '1', personName: 'Person One', showId: 'show1', albumId: 'album1', expectedPhotoCount: 3 };
  return { ctx, opened, requests, trigger, show, cache };
}
test('first open uses a verified complete payload without provider calls or the top24 preview cache', async () => {
  const f = galleryFixture({ cached: { isComplete: true, allPhotos: [{ key: 'old' }] } });
  const photos = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  await f.ctx.openMusicPersonTaggedPhotoLightboxFromThumb(photos[1], photos, 1, f.trigger, { show: { ...f.show, photosComplete: true } });
  assert.equal(f.requests.length, 0); assert.equal(f.opened[0][0].length, 3); assert.equal(f.opened[0][1], 1);
});
test('incomplete first open awaits every page and preserves clicked identity after full-order change', async () => {
  const complete = [{ key: 'newest' }, { key: 'other' }, { key: 'clicked' }];
  const f = galleryFixture({ result: { isComplete: true, matchedPhotos: complete } });
  await f.ctx.openMusicPersonTaggedPhotoLightboxFromThumb({ key: 'clicked' }, [{ key: 'clicked' }], 0, f.trigger, { show: f.show, personName: "Person One" });
  assert.equal(f.requests.length, 1); assert.equal(f.requests[0][1].mode, 'all');
  assert.equal(f.opened[0][0], complete); assert.equal(f.opened[0][1], 2);
});
test('fewer matches than verified count and stale completion never open a falsely complete gallery', async () => {
  const short = galleryFixture({ result: { isComplete: true, matchedPhotos: [{ key: 'one' }] } });
  await short.ctx.openMusicPersonTaggedPhotoLightboxFromThumb({ key: 'one' }, [{ key: 'one' }], 0, short.trigger, { show: short.show, personName: "Person One" });
  assert.equal(short.opened.length, 0);
  let resolve; const stale = galleryFixture({ result: () => new Promise(done => { resolve = done; }) });
  const promise = stale.ctx.openMusicPersonTaggedPhotoLightboxFromThumb({ key: 'one' }, [{ key: 'one' }], 0, stale.trigger, { show: stale.show, personName: "Person One" });
  stale.ctx.v3RouteContext = {}; resolve({ isComplete: true, matchedPhotos: [{ key: 'one' }, { key: 'two' }, { key: 'three' }] });
  await promise; assert.equal(stale.opened.length, 0);
});

test('canonical ID outranks an alias collision, and excluded Index categories cannot render publicly', () => {
  const ctx = identityFixture([{ person_id: 1, name: 'Person One' }, { person_id: 2, name: '1' }]);
  ctx.musicPersonDetailArchiveRows.set('1', { person_id: 1, name: 'Person One' });
  assert.equal(ctx.isMusicPersonRouteAmbiguous('1'), false);
  assert.equal(ctx.getCachedMusicPersonDetailArchiveRow('1').person_id, 1);
  Object.assign(ctx, { findMusicPersonById: () => ({ person_id: 9, category: 'Friend' }),
    getCachedMusicPersonDetailArchiveRow: () => null, normalizeMusicPeopleIndexRow: row => row,
    isPublicMusicPeopleIndexRow: row => row.category !== 'Friend',
    createMusicPersonDetailStateData: state => ({ state }),
    getMusicPersonDetailViewData() { throw Error('Excluded presentation'); } });
  load(ctx, 'getMusicPersonDetailData');
  assert.equal(ctx.getMusicPersonDetailData('9').state, 'empty');
});

test('Person-only Band ambiguity is unlinked while the shared default retains its baseline fallback', () => {
  const rows = [{ band_id: 'one', name: 'Echo' }, { band_id: 'two', name: 'Echo' }];
  const ctx = vm.createContext({
    getMusicBandsIndexCollection: () => rows, musicBandIndexRows: [{ band_id: 'sample', name: 'Fallback' }],
    createBandSlug: value => String(value || '').toLowerCase(),
    getBandId: band => band.band_id, getBandDetailGeneral: band => band, getBandDetailName: band => band.name
  });
  load(ctx, 'findMusicBandByName');
  assert.equal(ctx.findMusicBandByName('Echo', true), null);
  assert.equal(ctx.findMusicBandByName('Echo').band_id, 'one');
  assert.equal(ctx.findMusicBandByName('Fallback').band_id, 'sample');
  assert.equal(ctx.findMusicBandByName('Fallback', true), null);
});
test('stable Show ID wins; a shared legacy date/key never selects the first Show', () => {
  const rows = [{ show_id: 17, show_key: 'same-day' }, { show_id: 18, show_key: 'same-day' }];
  const ctx = vm.createContext({ musicShowsSetsDataState: 'live',
    getMusicShowsIndexRows: () => rows, getMusicPeopleText: value => String(value ?? ''),
    getMusicShowRouteCode: row => row.show_key });
  load(ctx, 'getMusicPersonTaggedShowMatchedShow');
  assert.equal(ctx.getMusicPersonTaggedShowMatchedShow({ show_id: 18, show_key: 'same-day' }).show_id, 18);
  assert.equal(ctx.getMusicPersonTaggedShowMatchedShow({ show_key: 'same-day' }), null);
  assert.equal(ctx.getMusicPersonTaggedShowMatchedShow({ show_id: 'unknown' }), null);
  assert.equal(ctx.getMusicPersonTaggedShowMatchedShow({ show_id: 999, show_key: "same-day" }), null);
});
test('Detail request dedupes and its existing timeout owns body decoding as well as fetch', async () => {
  let resolveBody, wrappedDone = false, count = 0;
  const row = { person_id: 1, name: 'Person One' };
  const body = new Promise(resolve => { resolveBody = resolve; });
  const ctx = vm.createContext({ Promise, Map, AbortController,
    normalizeMusicPersonId: String, getCachedMusicPersonDetailArchiveRow: () => null,
    musicPersonDetailArchiveRequests: new Map(), musicPersonDetailArchiveStates: new Map(),
    MUSIC_PERSON_DETAIL_TIMEOUT_MS: 20000, getMusicPersonDetailApiUrl: () => 'https://fixture.invalid/person/1',
    fetch: async () => { count++; return { ok: true, json: () => body }; },
    withMusicRequestTimeout: (promise, controller, timeout) => {
      assert.equal(timeout, 20000);
      promise.then(() => { wrappedDone = true; }, () => {});
      return promise;
    },
    getMusicPersonDetailPayloadRows: payload => [payload.data],
    getMusicPeopleRelationshipReadiness: payload => {
      assert.equal(payload.data.length, 1); assert.equal(payload.data[0], row);
      return { status: 'ready', authoritative: true };
    },
    getMusicPersonDetailPayloadRow: payload => payload.data,
    getMusicPersonDetailSearchName: () => 'Person One',
    mergeMusicPersonDetailArchiveRow: value => value
  });
  load(ctx, 'requestMusicPersonDetailArchive');
  const request = ctx.requestMusicPersonDetailArchive('1');
  assert.equal(ctx.requestMusicPersonDetailArchive('1'), request);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(wrappedDone, false);
  assert.equal(ctx.musicPersonDetailArchiveStates.get('1'), 'loading');
  resolveBody({ ok: true, data: row });
  assert.equal(await request, row); assert.equal(count, 1);
  assert.equal(ctx.musicPersonDetailArchiveStates.get('1'), 'ready');
});

function motionFixture(options = {}) {
  let hidden = false, booting = false, failFocus = false, sequence = 0, now = 100;
  const frames = new Map(), attributes = new Map([['aria-hidden', 'true']]), values = new Map(), animations = [];
  const root = { parentElement: null, hasAttribute: key => key === 'data-v3-booting' && booting };
  const body = { closest: () => null };
  let visibilityChange, motionChange;
  const document = { body, activeElement: body, documentElement: root, hidden: false,
    addEventListener(name, callback) { if (name === 'visibilitychange') visibilityChange = callback; }, removeEventListener() {} };
  const heading = { focus() { if (!failFocus) document.activeElement = heading; }, closest: () => null };
  const parent = { parentElement: root, closest: () => hidden ? parent : null };
  const hero = { dataset: {}, style: { setProperty: (key, value) => values.set(key, value), removeProperty: key => values.delete(key) } };
  const effect = { shimmer: { setAttribute() {} } };
  const animate = (target, keyframes, timing) => {
    let resolve;
    const animation = { target, keyframes, timing, playState: 'running', finished: new Promise(done => { resolve = done; }),
      pause() { this.playState = 'paused'; }, play() { this.playState = 'running'; },
      cancel() { this.playState = 'idle'; }, finish() { this.playState = 'finished'; resolve(); } };
    animations.push(animation); return animation;
  };
  const note = { isConnected: true, parentElement: parent, dataset: { signatureId: '1' },
    _echoNoteEffect: effect, style: {}, getBoundingClientRect: () => ({ left: 100, top: 100, width: 128, height: 128 }),
    // The glyph is intentionally decorative; treating this as ownership must fail.
    closest: () => note, setAttribute: key => attributes.set(key, ''),
    removeAttribute: key => attributes.delete(key) };
  if (options.reveal) note.animate = (keyframes, timing) => animate('signature', keyframes, timing);
  const sections = ['resonance', 'legacy'].map(target => ({ target, animate: (keyframes, timing) => animate(target, keyframes, timing) }));
  let intersection, mutation;
  const ctx = vm.createContext({
    musicPersonIdentityMotion: null, musicPersonSelection: null, musicPersonFocusOwners: new WeakSet(),
    musicPersonIdentityRevealVisits: new Set(),
    v3RouteContext: { entry: 'first', ...options.context }, document, performance: { now: () => now },
    getRouteFromUrl: () => ({ name: 'person-detail' }), getComputedStyle: () => ({ visibility: 'visible' }),
    personDetail: { dataset: { personIdentity: '1' }, querySelector: selector =>
      selector === '[data-person-signature]' ? note : selector === '[data-person-note]' ? hero : heading,
      querySelectorAll: selector => selector === "[data-person-legacy]" ? sections.filter(section => section.target === "legacy") : sections },
    reducedMotion: { matches: false, addEventListener(name, callback) { motionChange = callback; }, removeEventListener() {} },
    IntersectionObserver: class { constructor(callback) { intersection = callback; } observe() {} disconnect() {} },
    MutationObserver: class { constructor(callback) { mutation = callback; } observe() {} disconnect() {} },
    requestAnimationFrame: callback => { const id = ++sequence; frames.set(id, callback); return id; },
    cancelAnimationFrame: id => frames.delete(id),
    advanceMusicPeopleSignatureShimmer() {},
  });
  load(ctx, 'createMusicPersonLegacyReveal'); load(ctx, 'createMusicPersonResonanceReveal'); load(ctx, 'startMusicPersonIdentityMotion');
  return { ctx, document, heading, hero, frames, attributes, animations, values,
    alpha: stage => Number(values.get('--person-identity-' + stage) ?? 1),
    hide(value) { hidden = value; mutation(); }, boot(value) { booting = value; mutation?.(); },
    fail(value) { failFocus = value; }, time(value) { now = value; },
    reduced(value) { ctx.reducedMotion.matches = value; motionChange(); },
    background(value) { document.hidden = value; visibilityChange(); },
    intersect(value) { intersection([{ isIntersecting: value }]); },
    start() { ctx.startMusicPersonIdentityMotion(); intersection([{ isIntersecting: true }]); },
    frame(value = now + 16) { now = value; const item = frames.entries().next().value; assert(item); frames.delete(item[0]); item[1](now); } };
}
test('decorative glyph ARIA does not block owned motion/focus; a hidden ancestor pauses it', () => {
  const f = motionFixture(); f.start();
  assert.equal(f.document.activeElement, f.heading);
  f.frame(); assert(f.attributes.has('data-signature-visible'));
  assert.equal(f.frames.size, 1);
  f.hide(true); assert.equal(f.frames.size, 0); assert(!f.attributes.has('data-signature-visible'));
  f.hide(false); assert.equal(f.frames.size, 1);
  f.ctx.musicPersonIdentityMotion.dispose(); assert.equal(f.frames.size, 0);
});
test('boot wake and successful focus, rather than an attempted focus, certify the owner', () => {
  const f = motionFixture(); f.boot(true); f.start();
  assert.equal(f.document.activeElement, f.document.body);
  assert.equal(f.frames.size, 0); assert(!f.ctx.musicPersonFocusOwners.has(f.ctx.v3RouteContext));
  f.fail(true); f.boot(false);
  assert(!f.ctx.musicPersonFocusOwners.has(f.ctx.v3RouteContext));
  f.fail(false); f.hide(false);
  assert.equal(f.document.activeElement, f.heading);
  assert(f.ctx.musicPersonFocusOwners.has(f.ctx.v3RouteContext));
  f.ctx.musicPersonIdentityMotion.dispose();
});

test('photo-only Legacy evidence splits one Show across explicit albums without invented contributor/location copy', () => {
  const photos = [{ image_key: 'a1', show_id: '17', album_id: 'A' }, { image_key: 'b1', show_id: '17', album_id: 'B' }];
  const ctx = vm.createContext({ Map, JSON, getMusicPersonMatchedPhotos: () => photos,
    getMusicPersonMatchedPhotoUrl: () => 'https://fixture.invalid/photo.jpg',
    compareMusicPersonMatchedPhotosByOriginalDate: () => 0, getMusicPeopleText: value => String(value ?? ''),
    getMusicPersonTaggedShowAlbumId: photo => photo.album_id,
    getMusicPersonShowDateParts: () => ({ month: 'Jan', day: '01', year: '2026' }),
    getMusicPersonTaggedShowVenue: () => '', getMusicPersonTaggedShowRoute: show => show.albumId,
    getMusicPersonTaggedShowSetCode: () => '', getMusicPersonTaggedShowMatchedShow: () => null,
    formatMusicPeopleCount: (count, label) => count + ' ' + label });
  load(ctx, 'getMusicPersonTaggedShowsFromMatchedPhotos');
  const groups = ctx.getMusicPersonTaggedShowsFromMatchedPhotos({});
  assert.equal(groups.length, 2);
  assert(groups.every(group => group.expanded === false));
  assert.equal(groups[0].showId, '17'); assert.equal(groups[1].showId, '17');
  assert.equal(groups[0].albumId, 'A'); assert.equal(groups[1].albumId, 'B');
  assert.equal(groups[0].thumbnails[0].image_key, 'a1'); assert.equal(groups[1].thumbnails[0].image_key, 'b1');
  assert.equal(groups[0].contributors, ''); assert.equal(groups[0].location, '');
});
test('reduced and no-WAAPI selections do not retain a future handoff that can replay', () => {
  for (const reduced of [true, false]) {
    let navigated = 0;
    const person = { personId: 'one' };
    const ctx = vm.createContext({ captureMusicPersonNoteOrigin:()=>null, musicPersonSelection: null, v3RouteContext: {}, reducedMotion: { matches: reduced },
      getRouteFromUrl: () => ({ name: 'music-people' }), getMusicPeopleSignatureDescriptor: () => ({ id: '1' }),
      performance: { now: () => 100 }, getMusicPeopleIndexCollection: () => [person],
      getMusicPeopleRouteId: row => row.personId, getMusicPersonRouteUrl: id => '/music/people/' + id,
      setActiveMusicPeopleRow() {}, navigateToRoute() { navigated++; } });
    load(ctx, 'enterMusicPersonNote');
    ctx.enterMusicPersonNote(person, { focus() {}, querySelector: () => ({ getBoundingClientRect: () => ({ width: 64 }) }) });
    assert.equal(navigated, 1); assert.equal(ctx.musicPersonSelection, null);
  }
});

test('People resume waits for an interactive owner and confirms source focus before settling', () => {
  let blocked = true, focusAllowed = false;
  const doc = { activeElement: { id: 'engine-back' }, documentElement: { hasAttribute: () => false },
    getElementById: () => focus };
  const focus = { disabled: false, closest: () => null, focus() { if (focusAllowed) doc.activeElement = focus; } };
  const ctx = vm.createContext({ document: doc, musicPeopleIndexRequest: null, musicPeopleIndexDataState: 'live',
    musicPeopleList: { clientHeight: 700, closest: () => blocked ? {} : null, contains: node => node === focus },
    musicPeopleIndex: { classList: { contains: () => true } }, getComputedStyle: () => ({ visibility: 'visible' }),
    v3Text: value => value });
  load(ctx, 'restoreMusicResumeState');
  assert.equal(ctx.restoreMusicResumeState({ name: 'music-people' }, { focus: 'person-echo-1' }), false);
  blocked = false;
  assert.equal(ctx.restoreMusicResumeState({ name: 'music-people' }, { focus: 'person-echo-1' }), false);
  focusAllowed = true;
  assert.equal(ctx.restoreMusicResumeState({ name: 'music-people' }, { focus: 'person-echo-1' }), true);
  assert.equal(doc.activeElement, focus);
});

test('authoritative zero suppresses real stale photo fallbacks while retaining authored Bands', () => {
  const photo = { image_key: 'stale', show_id: '17', album_id: 'A', thumbnail_url: 'https://fixture.invalid/stale.jpg' };
  const band = { name: 'Documented Band' };
  const ctx = vm.createContext({ Map, Set, Number, JSON,
    normalizeMusicPeopleIndexRow: source => ({ ...source, instrumentNames: [] }),
    getMusicPeopleText: value => value == null ? '' : String(value),
    getMusicPersonAssociatedBandItems: () => [band], getMusicPersonMatchedPhotoUrl: row => row.thumbnail_url,
    compareMusicPersonMatchedPhotosByOriginalDate: () => 0, getMusicPersonTaggedShowAlbumId: row => row.album_id,
    getMusicPersonShowDateParts: () => ({}), getMusicPersonTaggedShowVenue: () => '',
    getMusicPersonTaggedShowRoute: () => '', getMusicPersonTaggedShowSetCode: () => '',
    getMusicPersonTaggedShowMatchedShow: () => null, formatMusicPeopleCount: (count, label) => count + ' ' + label,
    formatMusicPeopleNumber: String, getMusicPersonSeenValue: () => 'Pending', normalizeMusicPersonId: String,
    getMusicPersonDisplayName: String, getMusicPersonInstrumentPills: () => [],
    collectMusicPeopleTextValues: value => value || [], uniqueMusicPeopleValues: value => [...new Set(value)] });
  ['getMusicPersonMatchedPhotos', 'getMusicPersonTaggedShowRows', 'getMusicPersonTaggedShowPhotos',
    'getMusicPersonTaggedShowsFromMatchedPhotos', 'getMusicPersonDetailViewData'].forEach(name => load(ctx, name));
  const poisoned = { person_id: 1, name: 'Person One', photo_count_status: 'verified',
    verified_photo_count: 0, photo_count: 999, matched_photos: [photo] };
  assert.equal(ctx.getMusicPersonTaggedShowsFromMatchedPhotos(poisoned).length, 1, 'fixture exercises the actual stale fallback');
  const result = ctx.getMusicPersonDetailViewData(poisoned, '1');
  assert.equal(result.taggedShows.length, 0); assert.equal(result.associatedBands[0], band);
  assert.equal(result.archiveRows.find(row => row.label === 'Verified photographs').value, '0');
});

function resonanceFixture(state = 'live') {
  const created = [], navigation = [];
  function node(tag) {
    const value = { tag, dataset: {}, children: [], hidden: false, listeners: {}, textContent: '',
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, handler) { this.listeners[name] = handler; },
      getAttribute(name) { return this[name] ?? null; },
      querySelectorAll() { return []; }, contains() { return false; } };
    Object.defineProperty(value, 'childNodes', { get() { return this.children; } });
    created.push(value); return value;
  }
  const ctx = vm.createContext({ document: { createElement: node }, musicBandsIndex: { dataset: { bandsDataState: state } },
    createMusicPersonAssociatedBand: band => Object.assign(node('article'), { band }),
    getMusicPersonControlId: (kind, key) => 'person-' + kind + '-1|' + key,
    getBandRouteUrl: id => '/music/bands/' + id,
    navigateToRoute: url => navigation.push(url) });
  load(ctx, 'createMusicPersonConnectionLink'); load(ctx, 'renderMusicPersonConnections');
  return { ctx, created, navigation, node };
}
test('Resonance directly renders every documented Band and preserves native stable-ID links without disclosures', () => {
  const f = resonanceFixture();
  const section = f.ctx.renderMusicPersonConnections({
    associatedBands: [{ name: 'First Band', bandId: 'first' }, { name: 'Second Band', bandId: 'second' }],
    get taggedShows() { throw Error('Resonance must not create Show or Venue sections'); }
  });
  assert.equal(section.hidden, false); assert.equal(section.children[0].textContent, 'Resonance');
  assert.equal(section.children[1].children.length, 2);
  assert(!f.created.some(node => ['details', 'summary'].includes(node.tag)));
  const links = f.created.filter(node => node.tag === 'a');
  assert.equal(links.length, 2); assert.equal(links[0].href, '/music/bands/first');
  assert(links.every(node => node.id.startsWith('person-connection-1|')));
});
test('Resonance hides without documented Bands and keeps optional Band recovery beside populated cards', () => {
  const f = resonanceFixture('error');
  const empty = f.ctx.renderMusicPersonConnections({ associatedBands: [] });
  assert.equal(empty.hidden, true);
  assert(!empty.children.some(node => node.className === 'person-band-status'));
  const populated = f.ctx.renderMusicPersonConnections({ associatedBands: [{ name: 'Authored Band' }] });
  assert.equal(populated.hidden, false);
  const status = populated.children.find(node => node.className === 'person-band-status');
  assert.equal(status.textContent, 'Band details are unavailable.');
  assert(status.children.some(node => node.tag === 'button' && node.textContent === 'Retry connections'));
});
test('retained Resonance wrapper follows late no-band/populated/no-band data without replacing identity or Legacy', () => {
  const f = resonanceFixture(), resonance = f.node('section'), legacy = f.node('section'), hero = {}, title = {};
  resonance.hidden = true;
  const copy = { querySelector(selector) { return selector === 'h3' ? title : selector === '.person-detail-pill-list' ? { replaceWith() {} } : null; } };
  const body = {};
  const root = { dataset: { personIdentity: '1' }, scrollTop: 145,
    querySelector(selector) { return ({ '[data-person-note]': hero, '.person-detail-copy': copy,
      '.person-detail-archive-data': { replaceChildren() {} }, '[data-person-resonance]': resonance,
      '[data-person-legacy]': legacy })[selector] || null; },
    querySelectorAll() { return []; }, replaceChildren() { throw Error('Identity replaced'); },
    append() { throw Error('Retained wrappers replaced'); } };
  Object.assign(f.ctx, { document: { ...f.ctx.document, activeElement: body, body }, personDetail: root, v3RouteContext: { entry: 'visit' },
    disconnectMusicPersonTaggedShowHydrationObserver() {}, musicPersonTaggedShowHydrationToken: 1,
    createMusicPersonPillList: () => f.node('div'), createMusicPersonArchiveBlock: () => f.node('dl'),
    createMusicPersonEmptyState: () => f.node('p'), rememberMusicPersonNoteOrigin() {}, hydrateMusicPersonTaggedShowPhotos() {},
    startMusicPersonIdentityMotion() {}, toggleMusicPersonShowCard() {} });
  load(f.ctx, 'renderMusicPersonDetail');
  const data = { state: 'ready', personId: '1', name: 'Person', aliases: [], taggedShows: [], associatedBands: [], archiveRows: [] };
  f.ctx.renderMusicPersonDetail(data); assert.equal(resonance.hidden, true);
  f.ctx.renderMusicPersonDetail({ ...data, associatedBands: [{ name: 'Late Band', bandId: 'late' }] });
  assert.equal(resonance.hidden, false); assert.equal(resonance.children[1].children.length, 1);
  f.ctx.renderMusicPersonDetail(data); assert.equal(resonance.hidden, true);
  assert.equal(root.scrollTop, 145);
});
test('direct Band links preserve modified clicks while ordinary activation uses the existing router', () => {
  const f = resonanceFixture();
  const link = f.ctx.createMusicPersonConnectionLink('Band Detail', '/music/bands/first', 'first');
  let prevented = 0;
  link.listeners.click({ button: 0, ctrlKey: true, preventDefault() { prevented++; } });
  assert.equal(prevented, 0); assert.equal(f.navigation.length, 0);
  link.listeners.click({ button: 0, preventDefault() { prevented++; } });
  assert.equal(prevented, 1); assert.equal(f.navigation[0], '/music/bands/first');
});

test('Person resume waits through covered-sweep and failed focus, restoring expansion before source focus', () => {
  let blocked = true, focusAllowed = false, expanded = false;
  const doc = { activeElement: { id: 'engine-back' }, documentElement: { hasAttribute: () => false },
    getElementById: () => focus };
  const focus = { disabled: false, closest: () => expanded ? null : {},
    focus() { if (focusAllowed) doc.activeElement = focus; } };
  const card = { dataset: { personShowId: 'S1', personShowAlbumId: 'A1' }, classList: { contains: () => expanded } };
  const ctx = vm.createContext({ document: doc, musicShowsSetsRequest: null,
    musicPeopleIndexDataState: 'live', musicShowsSetsDataState: 'live',
    musicBandsIndex: { dataset: { bandsDataState: 'live' } },
    musicPersonDetailArchiveRequests: new Map(), normalizeMusicPersonId: String,
    personDetail: { isConnected: true, clientHeight: 700, closest: () => blocked ? {} : null,
      contains: node => node === focus, querySelectorAll: selector => selector === '.person-legacy-show' ? [{ querySelectorAll: () => [card] }] : [] },
    getComputedStyle: () => ({ visibility: 'visible' }), v3Text: value => value || '',
    setMusicPersonLegacyShowExpanded(group, value) { expanded = value; } });
  load(ctx, 'restoreMusicResumeState');
  const route = { name: 'person-detail', personId: '1' }, ui = { focus: 'person-connection-1', expanded: ['S1|A1'] };
  assert.equal(ctx.restoreMusicResumeState(route, ui), false);
  blocked = false;
  assert.equal(ctx.restoreMusicResumeState(route, ui), false);
  assert.equal(expanded, true);
  focusAllowed = true;
  assert.equal(ctx.restoreMusicResumeState(route, ui), true);
  assert.equal(doc.activeElement, focus);
});

function legacyFixture() {
  const document = { activeElement: {}, body: {}, documentElement: { hasAttribute: () => false } };
  function matches(node, selector) {
    if (selector.includes(',')) return selector.split(',').some(part => matches(node, part.trim()));
    const parts = selector.split(/\s+/);
    if (parts.length > 1) {
      if (!matches(node, parts.pop())) return false;
      let ancestor = node.parentElement;
      while (parts.length) { const part = parts.pop(); while (ancestor && !matches(ancestor, part)) ancestor = ancestor.parentElement; if (!ancestor) return false; ancestor = ancestor.parentElement; }
      return true;
    }
    if (selector === '[hidden]') return node.hidden;
    if (selector.startsWith('.')) return selector.slice(1).split('.').every(name => node.className.split(/\s+/).includes(name));
    if (selector.startsWith('#')) return node.id === selector.slice(1);
    const attr = selector.match(/^\[data-([a-z-]+)\]$/);
    return attr ? Object.prototype.hasOwnProperty.call(node.dataset, attr[1].replace(/-([a-z])/g, (_, char) => char.toUpperCase())) : node.tag === selector;
  }
  function node(tag) {
    const value = { tag, className: '', id: '', dataset: {}, children: [], parentElement: null,
      hidden: false, textContent: '', attributes: {}, events: {}, isConnected: true, clientHeight: 700,
      append(...items) { items.forEach(item => { if (item && typeof item === 'object') { item.remove(); item.parentElement = this; } this.children.push(item); }); },
      replaceChildren(...items) { this.children.forEach(item => { if (item && typeof item === 'object') item.parentElement = null; }); this.children = []; this.append(...items); },
      remove() { if (this.parentElement) { this.parentElement.children = this.parentElement.children.filter(item => item !== this); this.parentElement = null; } },
      insertBefore(next, reference) { if (next === reference) return; next.remove(); next.parentElement = this; const index = reference ? this.children.indexOf(reference) : -1; if (index < 0) this.children.push(next); else this.children.splice(index, 0, next); },
      replaceWith(next) { if (!this.parentElement) return; const parent = this.parentElement, index = parent.children.indexOf(this); this.parentElement = null; next.parentElement = parent; parent.children.splice(index, 1, next); },
      querySelectorAll(selector) { const found = []; const visit = item => { if (!item || typeof item !== 'object') return; if (matches(item, selector)) found.push(item); item.children.forEach(visit); }; this.children.forEach(visit); return found; },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
      closest(selector) { for (let item = this; item; item = item.parentElement) if (matches(item, selector)) return item; return null; },
      contains(target) { return target === this || this.children.some(item => item && typeof item === 'object' && item.contains(target)); },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; if (name.startsWith('data-')) delete this.dataset[name.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase())]; },
      getAttribute(name) { return name === 'href' ? this.href : this.attributes[name] ?? null; },
      hasAttribute(name) { return name === 'href' ? !!this.href : name in this.attributes; },
      addEventListener(name, handler) { this.events[name] = handler; },
      removeEventListener(name, handler) { if (this.events[name] === handler) delete this.events[name]; },
      focus() { document.activeElement = this; }
    };
    value.classList = { contains: name => value.className.split(/\s+/).includes(name), toggle(name, enabled) {
      const names = new Set(value.className.split(/\s+/).filter(Boolean));
      if (enabled) names.add(name); else names.delete(name); value.className = [...names].join(' ');
    } };
    Object.defineProperty(value, 'childNodes', { get() { return this.children; } });
    return value;
  }
  const root = node('article'); root.scrollTop = 125;
  document.createElement = node; document.getElementById = id => id ? root.querySelector('#' + id) : null;
  document.activeElement = document.body;
  const ctx = vm.createContext({ document, Map, Set, Number, Array, Promise, v3RouteContext: { entry: 'fixture' },
    fetch() { throw Error("Unexpected direct network request"); },
    musicPersonIdentityMotion: null, personPhotoFocusSession: null, captureMusicPersonPhotoFocusState: () => null, fitMusicPersonSourceGeometrySnapshot: ui => ui, closeMusicPersonPhotoFocus() {}, reducedMotion: { matches: false },
    musicPersonTaggedShowHydrationToken: 7, musicPersonTaggedShowHydrationCache: new Map(),
    getRouteFromUrl: () => ({ name: 'person-detail', personId: '1' }),
    isMusicPersonTaggedShowHydrationCurrent: () => true, isLightboxVisible: () => false,
    getMusicPersonTaggedShowHydrationContext: card => ({ personId: card.dataset.personId, personName: card.dataset.personName, showId: card.dataset.personShowId, albumId: card.dataset.personShowAlbumId }),
    getMusicPersonTaggedShowHydrationKey: context => context.albumId,
    getMusicPersonMatchedPhotoUrl: photo => photo.thumbnail_url || 'https://fixture.invalid/photo.jpg',
    getMusicPersonMatchedPhotoLightboxUrl: photo => photo.large_url || 'https://fixture.invalid/large.jpg',
    getMusicPeopleText: value => String(value ?? ''),
    formatMusicPeopleCount: (count, label) => count + ' ' + label,
    getMusicPersonTaggedShowAlbumId: row => row.albumId || row.album_id,
    getMusicPersonTaggedLightboxPhotos: photos => photos,
    MUSIC_PERSON_TAGGED_SHOW_PREVIEW_LIMIT: 24,
    activeMusicPersonDetailId: '1', activeMusicPeopleId: '1',
    getMusicPersonControlId: (kind, key) => 'person-' + kind + '-1|' + key,
    getMusicVenueRouteUrl: venue => '/music/venues/' + venue.venue_id,
    getMusicPersonTaggedShowDateLabel: () => 'Sep 26, 2025',
    createMusicPersonTaggedThumb: (photo, options) => Object.assign(node('button'), { className: 'person-show-tagged-thumb', photo, options }),
    createMusicPersonTaggedPhotoState: () => node('p'), createMusicPersonEmptyState: () => node('p'),
    triggerMusicPersonShowCardHydration() {}, reportArchiveContentExpansion() {},
    navigateToRoute() {}
  });
  ['createMusicPersonConnectionLink', 'getMusicPersonStablePhotoKey', 'isMusicPersonCompletePhotoCollection',
    'getMusicPersonLegacyGalleryState', 'getMusicPersonLegacyInventory', 'renderMusicPersonLegacyPreview',
    'showMoreMusicPersonLegacyPhotos', 'getMusicPersonLegacyPhotoSummary', 'syncMusicPersonLegacyShowGroup',
    'setMusicPersonLegacyShowExpanded', 'toggleMusicPersonShowCard', 'createMusicPersonShowCard',
    'createMusicPersonLegacyShowGroup', 'updateMusicPersonLegacyShowMetadata'].forEach(name => load(ctx, name));
  const show = (album, keys) => ({ showId: 'S1', albumId: album, title: 'One Show', venue: 'Venue',
    venueId: 'mv_venue', location: 'City', detailRoute: '/music/shows/S1',
    expectedPhotoCount: keys.length, photosComplete: true, expanded: true,
    taggedPhotosLabel: keys.length + ' Tagged Photos', thumbnails: keys.map(key => ({ image_key: key })) });
  return { ctx, root, node, show };
}
test('Legacy shows start collapsed with one title trigger/action row while album galleries keep separate identities', () => {
  const f = legacyFixture(), rows = [f.show('A', ['a', 'shared']), f.show('B', ['b', 'shared'])];
  const group = f.ctx.createMusicPersonLegacyShowGroup(rows, 'Person'); f.root.append(group);
  const button = group.querySelector('[data-person-show-gallery-toggle]'), panel = group.querySelector('[data-person-show-gallery-panel]');
  assert.equal(button.querySelector('.person-legacy-show-name').textContent, 'One Show'); assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(panel.hidden, true); assert.equal(group.querySelectorAll('.person-show-summary').length, 0);
  assert.equal(group.querySelectorAll('.person-show-view').length, 0);
  assert.equal(group.querySelectorAll('.person-show-detail-link').length, 1);
  assert.equal(group.querySelectorAll('.person-show-venue-link').length, 1);
  assert.equal(group.querySelector('.person-legacy-show-count').textContent, '3 Photograph');
  const cards = group.querySelectorAll('.person-show-card');
  assert.deepEqual(cards.map(card => card.dataset.personShowAlbumId), ['A', 'B']);
  assert(cards.every(card => !card.classList.contains('is-expanded')));
  assert.equal(cards[0].querySelector('.person-show-expanded').children[0].children[0].options.show.albumId, 'A');
  assert.equal(cards[1].querySelector('.person-show-expanded').children[0].children[0].options.show.albumId, 'B');
  button.events.click({});
  assert.equal(panel.hidden, false); assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert(cards.every(card => card.classList.contains('is-expanded')));
  button.events.click({});
  assert.equal(panel.hidden, true); assert(cards.every(card => !card.classList.contains('is-expanded')));
});
test('Show photo summary refuses URL-only identities and incomplete unions without summing collection counts', () => {
  const f = legacyFixture();
  const urlOnly = { ...f.show('A', ['a']), thumbnails: [{ large_url: 'https://fixture.invalid/a.jpg' }] };
  assert.equal(f.ctx.getMusicPersonLegacyPhotoSummary([urlOnly]), 'Collection 1: 1 Verified Photograph');
  const partial = { ...f.show('A', ['a']), photosComplete: false, expectedPhotoCount: 100 };
  const unknown = { ...f.show('B', ['b']), photosComplete: false, expectedPhotoCount: null };
  const text = f.ctx.getMusicPersonLegacyPhotoSummary([partial, unknown]);
  assert.equal(text, 'Collection 1: 100 Verified Photograph · Collection 2: photograph total unavailable');
  const repeated = { ...f.show('A', ['a', 'a']), expectedPhotoCount: 2 };
  assert.equal(f.ctx.getMusicPersonLegacyPhotoSummary([repeated]), 'Collection 1: 2 Verified Photograph');
});
test('same-entry Legacy enrichment preserves expansion, fresh entry collapses, and one saved album restores the whole Show', () => {
  const f = legacyFixture(), rows = [f.show('A', ['a']), f.show('B', ['b'])];
  const hero = f.node('section'); hero.dataset.personNote = '';
  const copy = f.node('div'); copy.className = 'person-detail-copy';
  const name = f.node('h3'); const pills = f.node('div'); pills.className = 'person-detail-pill-list'; copy.append(name, pills);
  const archive = f.node('dl'); archive.className = 'person-detail-archive-data'; hero.append(copy, archive);
  const resonance = f.node('section'); resonance.dataset.personResonance = '';
  const legacy = f.node('section'); legacy.dataset.personLegacy = '';
  const group = f.ctx.createMusicPersonLegacyShowGroup(rows, 'Person'); legacy.append(group); f.root.append(hero, resonance, legacy);
  f.root.dataset.personIdentity = '1'; f.root.dataset.personEntry = 'visit-a';
  Object.assign(f.ctx, { personDetail: f.root, v3RouteContext: { entry: 'visit-a' }, musicPersonTaggedShowHydrationToken: 1,
    disconnectMusicPersonTaggedShowHydrationObserver() {}, startMusicPersonIdentityMotion() {},
    createMusicPersonPillList: () => Object.assign(f.node('div'), { className: 'person-detail-pill-list' }),
    createMusicPersonArchiveBlock: () => f.node('dl'),
    renderMusicPersonConnections: () => Object.assign(f.node('section'), { dataset: { personResonance: '' } }),
    rememberMusicPersonNoteOrigin() {}, hydrateMusicPersonTaggedShowPhotos() {},
    musicShowsSetsRequest: null, musicShowsSetsDataState: 'live', musicPeopleIndexDataState: 'live',
    musicBandsIndex: { dataset: { bandsDataState: 'live' } }, musicPersonDetailArchiveRequests: new Map(),
    normalizeMusicPersonId: String, v3Text: value => value || '', getComputedStyle: () => ({ visibility: 'visible' }) });
  load(f.ctx, 'renderMusicPersonDetail'); load(f.ctx, 'restoreMusicResumeState');
  const data = { state: 'ready', personId: '1', name: 'Person', aliases: [], archiveRows: [], taggedShows: rows };
  f.ctx.setMusicPersonLegacyShowExpanded(group, true);
  f.ctx.renderMusicPersonDetail(data);
  assert(group.classList.contains('is-expanded'));
  f.ctx.v3RouteContext = { entry: 'visit-b' };
  f.ctx.renderMusicPersonDetail(data);
  assert(!group.classList.contains('is-expanded'));
  const restored = f.ctx.restoreMusicResumeState({ name: 'person-detail', personId: '1' }, { expanded: ['S1|B'] });
  assert.equal(restored, true); assert(group.classList.contains('is-expanded'));
  assert(group.querySelectorAll('.person-show-card').every(card => card.classList.contains('is-expanded')));
  assert.equal(f.root.scrollTop, 125);
});
test('retained Person links activate their current canonical href after enrichment', () => {
  const f = resonanceFixture();
  const link = f.ctx.createMusicPersonConnectionLink('Show Detail', '/music/shows/old', 'S1');
  link.href = '/music/shows/current';
  link.listeners.click({ button: 0, preventDefault() {} });
  assert.equal(f.navigation[0], '/music/shows/current');
});

test('normalized native Show rows collapse even when source data or first-photo previews request expansion', () => {
  const f = legacyFixture();
  Object.assign(f.ctx, {
    getMusicPersonTaggedShowMatchedShow: () => null, getMusicPeopleCountValue: (...values) => values.find(Number.isFinite) || 0,
    getMusicPersonMatchedPhotoUrl: () => 'https://fixture.invalid/photo.jpg',
    compareMusicPersonMatchedPhotosByOriginalDate: () => 0,
    getMusicPersonTaggedPhotoIdentity: photo => photo.image_key,
    getMusicPersonShowDateParts: () => ({}), getMusicPersonTaggedShowVenue: () => '',
    getMusicPersonTaggedShowRoute: () => '', getMusicPersonTaggedShowSetCode: () => '',
    createMusicPeopleSlug: String
  });
  load(f.ctx, 'getMusicPersonTaggedShowPhotos'); load(f.ctx, 'normalizeMusicPersonTaggedShowRow');
  const row = f.ctx.normalizeMusicPersonTaggedShowRow({ show_id: 'S1', album_id: 'A', title: 'Show',
    expanded: true, tagged_photo_count: 1, matched_photos: [{ image_key: 'one' }] }, 0, [], true);
  assert.equal(row.expanded, false); assert.equal(row.photosComplete, true);
});

function photoKeys(count, prefix = 'p') { return Array.from({ length: count }, (_, i) => prefix + (i + 1)); }
function visibleLegacyThumbs(group) { return group.querySelectorAll('.person-show-tagged-thumb'); }
function prepareMore(f, rows) {
  const group = f.ctx.createMusicPersonLegacyShowGroup(rows, 'Person'); f.root.append(group);
  f.ctx.setMusicPersonLegacyShowExpanded(group, true);
  group.querySelector('[data-person-show-more]').focus(); return group;
}
test('complete19 Show has one full-summary toggle and four keyed previews; More reveals15 lazily without requests', async () => {
  const f = legacyFixture(), group = prepareMore(f, [f.show('A', photoKeys(19))]);
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = () => { throw Error('Complete DTO must not fetch'); };
  const button = group.querySelector('[data-person-show-gallery-toggle]'), more = group.querySelector('[data-person-show-more]');
  assert(button.querySelector('.person-legacy-show-name')); assert(button.querySelector('.person-legacy-show-meta'));
  assert(button.querySelector('.person-legacy-show-count'));
  assert.equal(button.getAttribute('aria-labelledby').split(' ').length, 3);
  const original = visibleLegacyThumbs(group); assert.equal(original.length, 4);
  assert.equal(more.textContent, 'Show More (15 Remaining)');
  assert.equal(await f.ctx.showMoreMusicPersonLegacyPhotos(group), true);
  const all = visibleLegacyThumbs(group); assert.equal(all.length, 19);
  original.forEach((node, i) => assert.equal(all[i], node));
  assert(all.slice(4).every(node => node.options.lazy === true));
  assert.equal(all[4].options.lightboxPhotos.length, 19);
  assert.equal(f.ctx.document.activeElement, all[4]); assert.equal(more.hidden, true);
});
test('Show-wide four budget deduplicates overlap and keeps owner-album lightboxes isolated', async () => {
  const f = legacyFixture(), group = prepareMore(f, [f.show('A', ['a1', 'shared', 'a3']), f.show('B', ['b1', 'shared', 'b3', 'b4'])]);
  const other = f.ctx.createMusicPersonLegacyShowGroup([{ ...f.show('C', photoKeys(9, 'c')), showId: 'S2' }], 'Person'); f.root.append(other);
  assert.equal(visibleLegacyThumbs(group).length, 4); assert.equal(visibleLegacyThumbs(other).length, 4);
  assert.equal(group.querySelector('[data-person-show-more]').textContent, 'Show More (2 Remaining)');
  await f.ctx.showMoreMusicPersonLegacyPhotos(group);
  const all = visibleLegacyThumbs(group); assert.equal(all.length, 6);
  assert.equal(all.filter(node => node.photo.image_key === 'shared').length, 1);
  const b = all.find(node => node.photo.image_key === 'b3');
  assert.equal(b.options.show.albumId, 'B'); assert.equal(b.options.lightboxPhotos.length, 4);
  assert.equal(visibleLegacyThumbs(other).length, 4);
});
test('normalized synthetic/malformed identities cannot certify totals or discard an unverifiable preview', () => {
  const f = legacyFixture();
  assert.equal(f.ctx.getMusicPersonStablePhotoKey({ imageKey: 'album-photo-1', analyticsImageKey: '' }), '');
  assert.equal(f.ctx.getMusicPersonStablePhotoKey({ image_key: {} }), '');
  assert.equal(f.ctx.getMusicPersonStablePhotoKey({ imageKey: false }), '');
  assert.equal(f.ctx.isMusicPersonCompletePhotoCollection([], { expectedPhotoCount: null,
    thumbnails: [{ imageKey: 'album-photo-1', analyticsImageKey: '', large_url: 'https://fixture.invalid/a.jpg' }] }), false);
  const row = { ...f.show('A', ['one']), thumbnails: [{ imageKey: 'album-photo-1', analyticsImageKey: '' }], photosComplete: true };
  const group = prepareMore(f, [row]);
  assert.equal(group.querySelector('[data-person-show-more]').textContent, 'Show More');
});
test('incomplete More uses complete personal caption pages, dedupes busy activation, and never includes other people', async () => {
  const f = legacyFixture(), partial = { ...f.show('A', photoKeys(4)), photosComplete: false, expectedPhotoCount: 19 };
  const group = prepareMore(f, [partial]), calls = [];
  const people = photoKeys(19).map(image_key => ({ image_key, caption: 'Person', thumbnail_url: 'https://fixture.invalid/' + image_key }));
  const others = photoKeys(21, 'other').map(image_key => ({ image_key, caption: 'Someone Else', thumbnail_url: 'https://fixture.invalid/' + image_key }));
  const pages = [{ photos: [...people.slice(0,10), ...others.slice(0,15)], hasMore: true, nextStart: 26 },
    { photos: [...people.slice(10), ...others.slice(15)], hasMore: false }];
  Object.assign(f.ctx, { MUSIC_SMUGMUG_ALBUM_PHOTOS_MAX_PAGES: 4, MUSIC_SMUGMUG_ALBUM_PHOTOS_PAGE_LIMIT: 25,
    musicPersonTaggedShowHydrationRequests: new Map(),
    enqueueMusicPersonTaggedShowHydration: task => Promise.resolve().then(task),
    getUniqueMusicAlbumPhotos: rows => [...new Map(rows.map(row => [row.image_key, row])).values()],
    compareMusicPersonMatchedPhotosByOriginalDate: () => 0,
    requestMusicSmugmugAlbumPhotosPage: async (album, limit, start) => { calls.push([album, limit, start]); return pages[start === 1 ? 0 : 1]; } });
  ['getMusicPersonCaptionNameParts', 'doesMusicPersonCaptionMatch', 'getMusicPersonTaggedPhotoIdentity'].forEach(name => load(f.ctx, name));
  const a = source.indexOf('async function requestMusicPersonTaggedShowMatchedPhotos('), b = source.indexOf('\nfunction setMusicPersonShowCardTaggedPhotoState', a);
  vm.runInContext(source.slice(a,b), f.ctx);
  let outcome; const fetchAll = f.ctx.requestMusicPersonTaggedShowMatchedPhotos;
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = (...args) => fetchAll(...args).then(result => { outcome = result; return result; }, error => { outcome = { message: error.message }; throw error; });
  const request = f.ctx.showMoreMusicPersonLegacyPhotos(group);
  assert.equal(f.ctx.showMoreMusicPersonLegacyPhotos(group), request);
  assert.equal(group.querySelector('[data-person-show-more]').getAttribute('aria-disabled'), 'true');
  assert.equal(await request, true, JSON.stringify({ calls, complete: outcome?.isComplete, count: outcome?.matchedPhotos?.length, error: outcome?.message }));
  assert.deepEqual(calls, [['A',25,1], ['A',25,26]]);
  assert.equal(visibleLegacyThumbs(group).length, 19);
  assert(f.ctx.getMusicPersonLegacyInventory(group).items.every(item => item.photo.caption === 'Person'));
  assert(visibleLegacyThumbs(group).every(node => !node._personLegacyPhotoKey.includes('other')));
});
test('More rejects missing known previews and preserves original four nodes with truthful Retry', async () => {
  const f = legacyFixture(), group = prepareMore(f, [{ ...f.show('A', photoKeys(4)), expectedPhotoCount: 19, photosComplete: false }]);
  const original = visibleLegacyThumbs(group);
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = async () => ({ isComplete: true, matchedPhotos: photoKeys(19, 'different').map(image_key => ({ image_key })) });
  assert.equal(await f.ctx.showMoreMusicPersonLegacyPhotos(group), false);
  assert.deepEqual(visibleLegacyThumbs(group), original);
  assert.equal(group.querySelector('[data-person-show-more]').textContent, 'Retry Show More');
  assert.equal(group._personGalleryState.request, null);
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = async () => ({ isComplete: true, matchedPhotos: photoKeys(19).map(image_key => ({ image_key })) });
  assert.equal(await f.ctx.showMoreMusicPersonLegacyPhotos(group), true);
  assert.equal(visibleLegacyThumbs(group).length, 19);
});
test('late More completion cannot steal focus after collapse and clears stale busy state for same-entry Back', async () => {
  const f = legacyFixture(), group = prepareMore(f, [{ ...f.show('A', photoKeys(4)), expectedPhotoCount: 19, photosComplete: false }]);
  let resolve;
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = () => new Promise(done => { resolve = done; });
  const first = f.ctx.showMoreMusicPersonLegacyPhotos(group);
  const owner = f.ctx.v3RouteContext;
  f.ctx.v3RouteContext = { entry: 'other' };
  resolve({ isComplete: true, matchedPhotos: photoKeys(19).map(image_key => ({ image_key })) });
  assert.equal(await first, false); assert.equal(group._personGalleryState.request, null);
  assert.equal(visibleLegacyThumbs(group).length, 4);
  f.ctx.v3RouteContext = owner;
  const second = f.ctx.showMoreMusicPersonLegacyPhotos(group);
  f.ctx.setMusicPersonLegacyShowExpanded(group, false);
  const header = group.querySelector('[data-person-show-gallery-toggle]'); header.focus();
  resolve({ isComplete: true, matchedPhotos: photoKeys(19).map(image_key => ({ image_key })) });
  assert.equal(await second, true);
  assert.equal(f.ctx.document.activeElement, header);
  assert.equal(group.querySelector('[data-person-show-gallery-panel]').hidden, true);
});
test('More state round-trips through Person snapshots while fresh entry resets to four', async () => {
  const f = legacyFixture(), group = prepareMore(f, [f.show('A', photoKeys(19))]);
  await f.ctx.showMoreMusicPersonLegacyPhotos(group);
  Object.assign(f.ctx, { personDetail: f.root, musicShowsSetsRequest: null, musicShowsSetsDataState: 'live',
    musicPeopleIndexDataState: 'live', musicBandsIndex: { dataset: { bandsDataState: 'live' } },
    musicPersonDetailArchiveRequests: new Map(), normalizeMusicPersonId: String, v3Text: value => value || '',
    getComputedStyle: () => ({ visibility: 'visible' }) });
  load(f.ctx, 'captureMusicResumeState'); load(f.ctx, 'restoreMusicResumeState');
  const ui = f.ctx.captureMusicResumeState({ name: 'person-detail' });
  assert.equal(ui.more[0], 'S1');
  f.ctx.v3RouteContext = { entry: 'fresh' }; f.ctx.renderMusicPersonLegacyPreview(group);
  assert.equal(visibleLegacyThumbs(group).length, 4);
  f.ctx.v3RouteContext = { entry: 'fixture' };
  assert.equal(f.ctx.restoreMusicResumeState({ name: 'person-detail', personId: '1' }, ui), true);
  assert.equal(visibleLegacyThumbs(group).length, 19);
});
test('added thumbnail lazy loading is assigned before its src rather than after construction', () => {
  const f = legacyFixture(); let loadingAtSrc;
  const create = f.ctx.document.createElement;
  f.ctx.document.createElement = tag => {
    const item = create(tag);
    if (tag === 'img') Object.defineProperty(item, 'src', { set() { loadingAtSrc = item.loading; } });
    return item;
  };
  Object.assign(f.ctx, { getMusicPersonTaggedPhotoIdentity: photo => photo.image_key,
    applyMusicGalleryImageLoading: image => { image.loading = 'eager'; }, createMusicPeopleSlug: String });
  load(f.ctx, 'createMusicPersonTaggedThumb');
  const photo = { image_key: 'one' };
  f.ctx.createMusicPersonTaggedThumb(photo, { lightboxPhotos: [photo], personId: '1', show: { showId: 'S1', albumId: 'A' }, lazy: true });
  assert.equal(loadingAtSrc, 'lazy');
  f.ctx.createMusicPersonTaggedThumb(photo, { lightboxPhotos: [photo], personId: '1', show: { showId: 'S1', albumId: 'A' } });
  assert.equal(loadingAtSrc, 'eager');
});

test('same-entry Back before old completion resets visual busy state and an old completion cannot clear newer work', async () => {
  const f = legacyFixture(), group = prepareMore(f, [{ ...f.show('A', photoKeys(4)), expectedPhotoCount: 19, photosComplete: false }]);
  const resolves = [];
  f.ctx.requestMusicPersonTaggedShowMatchedPhotos = () => new Promise(resolve => resolves.push(resolve));
  const first = f.ctx.showMoreMusicPersonLegacyPhotos(group);
  f.ctx.v3RouteContext = { entry: 'away' };
  f.ctx.v3RouteContext = { entry: 'fixture' };
  f.ctx.renderMusicPersonLegacyPreview(group);
  const more = group.querySelector('[data-person-show-more]');
  assert.equal(group._personGalleryState.request, null); assert.equal(more.getAttribute('aria-busy'), 'false');
  more.focus(); const second = f.ctx.showMoreMusicPersonLegacyPhotos(group);
  assert.notEqual(first, second);
  resolves[0]({ isComplete: true, matchedPhotos: photoKeys(19).map(image_key => ({ image_key })) });
  assert.equal(await first, false);
  assert.equal(group._personGalleryState.request, second);
  assert.equal(visibleLegacyThumbs(group).length, 4);
  resolves[1]({ isComplete: true, matchedPhotos: photoKeys(19).map(image_key => ({ image_key })) });
  assert.equal(await second, true); assert.equal(visibleLegacyThumbs(group).length, 19);
});


function archivePresentationFixture() {
  const f = legacyFixture();
  Object.assign(f.ctx, {
    musicArchiveTimestampDateFormatter: new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' })
  });
  ['getMusicArchiveTimestampDateParts', 'getMusicPersonArchiveDateParts', 'isValidMusicPersonArchiveDateParts',
    'formatMusicPersonArchiveDateParts', 'createMusicPersonArchiveBlock'].forEach(name => load(f.ctx, name));
  return f;
}
test('presentation orders Photographs, Sets, Shows and preserves zero while omitting missing statistics', () => {
  const f = archivePresentationFixture();
  const rows = [{ label: 'Documented shows', value: '2' }, { label: 'Verified photographs', value: '0' },
    { label: 'Archived sets', value: '7' }];
  const block = f.ctx.createMusicPersonArchiveBlock(rows);
  assert.deepEqual(block.children.map(row => row.querySelector('dt').textContent), ['Photographs', 'Sets', 'Shows']);
  assert.deepEqual(block.children.map(row => row.querySelector('dd').textContent), ['0', '7', '2']);
  assert.deepEqual(block.children.map(row => row.dataset.personStat), ['photographs', 'sets', 'shows']);
  const missing = f.ctx.createMusicPersonArchiveBlock([{ label: 'Verified photographs', value: '0' }]);
  assert.equal(missing.children.length, 1);
  assert.equal(missing.children[0].querySelector('dd').textContent, '0');
  assert.equal(f.ctx.createMusicPersonArchiveBlock([]).children.length, 0);
  assert.equal(rows[1].label, 'Verified photographs', 'authoritative source rows are not relabelled');
});
test('photography span displays both validated endpoints in month/day/year order', () => {
  const f = archivePresentationFixture();
  const block = f.ctx.createMusicPersonArchiveBlock([
    { label: 'First photographed', value: '03/17/2019' }, { label: 'Latest photographed', value: '09/27/2025' }
  ]);
  assert.equal(block.children.length, 1);
  assert.equal(block.children[0].dataset.personStat, 'span');
  assert.equal(block.querySelector('dt').textContent, 'Span of Photography:');
  assert.equal(block.querySelector('dd').textContent, '03/17/2019 \u2013 09/27/2025');
});
test('equal validated photography endpoints display one date', () => {
  const f = archivePresentationFixture();
  const block = f.ctx.createMusicPersonArchiveBlock([
    { label: 'First photographed', value: '3/7/2025' }, { label: 'Latest photographed', value: '03/07/2025' }
  ]);
  assert.equal(block.querySelector('dd').textContent, '03/07/2025');
});
test('photography span stays absent when either endpoint is missing or invalid', () => {
  const f = archivePresentationFixture();
  for (const [first, latest] of [[undefined, '09/27/2025'], ['03/17/2019', undefined],
    ['02/30/2025', '09/27/2025'], ['03/17/2019', '13/27/2025'], ['Pending', '09/27/2025'], ['09/27/2025', '03/17/2019']]) {
    const rows = [{ label: 'First photographed', value: first }, { label: 'Latest photographed', value: latest }];
    assert.equal(f.ctx.createMusicPersonArchiveBlock(rows).children.length, 0);
  }
});
test('loading and error Note states keep status/Retry semantics without an upper Back control', () => {
  const f = legacyFixture();
  Object.assign(f.ctx, { personDetail: f.root, musicPeopleIndexRequest: null });
  load(f.ctx, 'renderMusicPersonDetailState');
  f.ctx.renderMusicPersonDetailState({ state: 'loading' });
  assert.equal(f.root.children.length, 1);
  assert.equal(f.root.querySelector('.person-detail-state').getAttribute('role'), 'status');
  assert.equal(f.root.querySelector('h3').textContent, 'Tuning the Note');
  assert.equal(f.root.querySelector('.person-detail-back'), null);
  assert.equal(f.root.querySelector('button'), null);
  f.ctx.renderMusicPersonDetailState({ state: 'error', title: 'Unavailable', copy: 'Try again.' });
  assert.equal(f.root.children.length, 1);
  assert.equal(f.root.querySelector('.person-detail-back'), null);
  const retry = f.root.querySelector('[data-person-detail-retry]');
  assert.equal(retry.textContent, 'Retry'); assert.equal(retry.disabled, false);
});
test('ready Note has no upper Back and metadata enrichment retains the archive handoff wrapper', () => {
  const f = archivePresentationFixture();
  Object.assign(f.ctx, { personDetail: f.root,
    stopMusicPersonIdentityMotion() {}, startMusicPersonIdentityMotion() {},
    disconnectMusicPersonTaggedShowHydrationObserver() {}, rememberMusicPersonNoteOrigin() {}, hydrateMusicPersonTaggedShowPhotos() {},
    getMusicPeopleSignatureDescriptor: () => ({}),
    createMusicPeopleEchoNote: () => { const note = f.node('span'), svg = f.node('svg');
      svg.style = { setProperty() {} }; note.append(svg); return note; },
    createMusicPersonPillList: () => Object.assign(f.node('div'), { className: 'person-detail-pill-list' }),
    renderMusicPersonConnections: () => Object.assign(f.node('section'), { dataset: { personResonance: '' }, hidden: true })
  });
  load(f.ctx, 'renderMusicPersonDetail');
  const data = { state: 'ready', personId: '1', name: 'Person', aliases: [], taggedShows: [],
    archiveRows: [{ label: 'Verified photographs', value: '39' }] };
  f.ctx.renderMusicPersonDetail(data);
  const archive = f.root.querySelector('.person-detail-archive-data');
  assert(archive); assert.equal(f.root.querySelector('.person-detail-back'), null);
  f.ctx.renderMusicPersonDetail({ ...data, archiveRows: [{ label: 'Verified photographs', value: '40' }] });
  assert.equal(f.root.querySelector('.person-detail-archive-data'), archive);
  assert.equal(archive.querySelector('dd').textContent, '40');
  assert.equal(f.root.querySelector('.person-detail-back'), null);
});


test('Identity direct-entry staging waits for owned visibility and reveals the approved ordered opacity envelopes', () => {
  const f = motionFixture({ reveal: true }); f.boot(true); f.start();
  assert.equal(f.hero.dataset.personIdentityReveal, 'waiting');
  assert.equal(f.alpha('name'), 0); assert.equal(f.frames.size, 0);
  f.boot(false); f.frame(100); f.frame(220);
  assert(f.alpha('name') > 0); assert.equal(f.alpha('labels'), 0); assert.equal(f.alpha('photographs'), 0);
  f.frame(360); assert(f.alpha('labels') > 0); assert.equal(f.alpha('photographs'), 0);
  f.frame(480); assert.equal(f.alpha('name'), 1); assert(f.alpha('photographs') > 0); assert.equal(f.alpha('sets'), 0);
  f.frame(600); assert(f.alpha('sets') > 0); assert.equal(f.alpha('shows'), 0);
  f.frame(740); assert(f.alpha('shows') > 0); assert.equal(f.alpha('span'), 0);
  f.frame(920); assert(Math.abs(f.alpha('span') - .5) < 1e-9);
  f.frame(1100); assert.equal(f.hero.dataset.personIdentityReveal, undefined);
  assert.equal(f.alpha('span'), 1); assert.equal(f.animations.length, 0);
  f.ctx.musicPersonIdentityMotion.dispose();
});
test('Identity waits for the unchanged selected Signature flight before downstream section reveals', async () => {
  const f = motionFixture({ reveal: true });
  f.ctx.musicPersonSelection = { id: '1', rect: { left: 5, top: 10, width: 48, height: 48 }, at: 100 };
  f.start();
  assert.deepEqual(f.animations.map(animation => animation.target), ['signature']);
  assert(f.animations.every(animation => animation.timing.duration === 320));
  assert.equal(f.animations[0].timing.easing, 'cubic-bezier(.2,.7,.2,1)');
  f.frame(250); assert.equal(f.alpha('name'), 0);
  assert.equal(f.document.activeElement, f.document.body);
  f.time(420); f.animations[0].finish(); await Promise.resolve();
  assert.equal(f.document.activeElement, f.heading);
  assert.equal(f.hero.dataset.personIdentityReveal, 'revealing');
  f.frame(540); assert(f.alpha('name') > 0); assert.equal(f.alpha('labels'), 0);
  f.ctx.musicPersonIdentityMotion.dispose();
});
test('same-entry metadata renders keep the Identity phase; fresh entries and reload reveal while restored entries do not', () => {
  const f = motionFixture({ reveal: true }); f.start(); f.frame(100); f.frame(300);
  const owner = f.ctx.musicPersonIdentityMotion, before = [...f.values];
  f.ctx.startMusicPersonIdentityMotion();
  assert.equal(f.ctx.musicPersonIdentityMotion, owner); assert.deepEqual([...f.values], before);
  // Replaced pills/aliases/stat children inherit these unchanged variables from the retained hero.
  assert.equal(f.hero.dataset.personIdentityReveal, 'revealing');
  f.ctx.v3RouteContext = { entry: 'second' }; f.start();
  assert.notEqual(f.ctx.musicPersonIdentityMotion, owner); assert.equal(f.alpha('name'), 0);
  f.ctx.musicPersonIdentityMotion.dispose(); f.ctx.musicPersonIdentityMotion = null;
  f.start(); assert.equal(f.hero.dataset.personIdentityReveal, undefined, 'same served entry never replays');
  f.ctx.v3RouteContext = { entry: 'restored', snapshot: {}, isResume: true }; f.start();
  assert.equal(f.hero.dataset.personIdentityReveal, undefined);
  f.ctx.v3RouteContext = { entry: 'reload', navigationCause: 'reload', snapshot: {}, isResume: true, skipEntryAnimation: true }; f.start();
  assert.equal(f.hero.dataset.personIdentityReveal, 'revealing', 'refresh does not inherit the Shell skip flag');
  f.ctx.v3RouteContext = { entry: 'focus-reload', navigationCause: 'reload', snapshot: { ui: { open: true, photoFocus: { open: true } } }, isResume: true };
  f.start(); assert.equal(f.hero.dataset.personIdentityReveal, undefined, 'reload of an open Person Focus child restores its source immediately');
  assert.equal(f.alpha('name'), 1); assert.equal(f.alpha('span'), 1);
  f.ctx.musicPersonIdentityMotion.dispose();
});
test('Identity pauses while hidden, settles on Signature scroll-away, and cleans staging on disposal', () => {
  const f = motionFixture({ reveal: true }); f.start(); f.frame(100); f.frame(280);
  const before = f.alpha('name'); f.background(true); assert.equal(f.frames.size, 0);
  f.time(4000); f.background(false); f.frame(4000);
  assert.equal(f.alpha('name'), before, 'hidden time is not consumed');
  f.intersect(false); assert.equal(f.frames.size, 0);
  assert.equal(f.hero.dataset.personIdentityReveal, undefined); assert.equal(f.alpha('span'), 1);
  f.ctx.v3RouteContext = { entry: 'third' }; f.start();
  assert.equal(f.hero.dataset.personIdentityReveal, 'revealing');
  f.ctx.musicPersonIdentityMotion.dispose();
  assert.equal(f.hero.dataset.personIdentityReveal, undefined); assert.equal(f.values.size, 0); assert.equal(f.frames.size, 0);
});
test('reduced motion immediately settles Identity and returning to normal does not replay it', () => {
  const f = motionFixture({ reveal: true }); f.start(); f.frame(100); f.frame(280);
  assert(f.alpha('name') < 1);
  f.reduced(true); assert.equal(f.hero.dataset.personIdentityReveal, undefined);
  assert.equal(f.values.size, 0); assert.equal(f.frames.size, 0);
  f.reduced(false); assert.equal(f.hero.dataset.personIdentityReveal, undefined);
  f.ctx.musicPersonIdentityMotion.dispose();
});


function resonanceMotionFixture(options = {}) {
  const f = legacyFixture();
  let now = 100, ready = false, owned = true, intersection, resize, wakeCount = 0;
  const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const decorate = (node, box = rect(0, 0, 10, 10)) => {
    const values = new Map();
    node.style = { setProperty: (key, value) => values.set(key, value), getPropertyValue: key => values.get(key) || '',
      removeProperty: key => values.delete(key) };
    node.values = values; node.getBoundingClientRect = () => box;
    node.removeEventListener = (name, callback) => { if (node.events[name] === callback) delete node.events[name]; };
    node.prepend = (...items) => [...items].reverse().forEach(item => node.insertBefore(item, node.children[0]));
    node.classList.add = name => node.classList.toggle(name, true);
    node.classList.remove = name => node.classList.toggle(name, false);
    return node;
  };
  const create = f.ctx.document.createElement;
  f.ctx.document.createElement = tag => decorate(create(tag));
  const section = decorate(f.node('section'), rect(0, 400, 400, 400)); section.dataset.personResonance = ''; section.hidden = !!options.hidden;
  const heading = decorate(f.node('h4'), rect(0, 400, 400, 24)); section.append(heading); f.root.append(section);
  const note = decorate(f.node('span'), rect(100, 100, 128, 128));
  note.style.setProperty('--melody-signature-color', 'hsl(275 62% 76%)');
  const band = (key, index = 0) => {
    const card = decorate(f.node('article')); card.className = 'person-detail-band-card'; card.dataset.personBandKey = key; card.dataset.personBandName = key.replace(/^[^:]+:/, '');
    const logo = decorate(f.node('span'), rect(100 + index * (options.bandStep ?? 120), 450, 64, 64)); logo.className = 'person-detail-band-thumb';
    const name = f.node('span'); name.className = 'person-detail-band-name-pill'; name.textContent = key;
    card.append(logo, name); return card;
  };
  const cards = Array.from({ length: options.bands ?? 1 }, (_, index) => band(options.keys?.[index] || 'id:' + index, index)); section.append(...cards);
  Object.assign(f.ctx, { personDetail: f.root, musicPersonResonanceRevealVisits: new Set(), performance: { now: () => now },
    reducedMotion: { matches: false }, getComputedStyle: () => ({ color: 'hsl(275 62% 76%)' }),
    IntersectionObserver: class { constructor(callback) { intersection = callback; } observe() {} disconnect() {} },
    ResizeObserver: class { constructor(callback) { resize = callback; } observe() {} disconnect() {} }
  });
  load(f.ctx, 'createMusicPersonResonanceReveal');
  const controller = f.ctx.createMusicPersonResonanceReveal(note, 'entry|1', {
    immediate: !!options.immediate, owns: () => owned, ready: () => ready, wake: () => { wakeCount++; }
  });
  return { ...f, section, heading, note, cards, controller, band, decorate, rect,
    ready(value = true) { ready = value; controller.sync(); },
    owned(value) { owned = value; controller.sync(); },
    intersect(value) { intersection([{ isIntersecting: value }]); },
    advance(value) { now = value; controller.advance(now); },
    resize() { resize(); }, wakeCount: () => wakeCount,
    alpha(node, key) { return Number(node.values.get(key) ?? 1); }
  };
}
test('Resonance waits for Identity completion and viewport ownership, then pulse, heading, logos and text reveal in order', () => {
  const f = resonanceMotionFixture(); f.intersect(true);
  assert.equal(f.section.dataset.personResonanceReveal, 'waiting'); assert.equal(f.controller.active(), false);
  assert.equal(f.section.querySelector('.person-resonance-pulse'), null);
  f.ready(); const pulse = f.section.querySelector('.person-resonance-pulse');
  assert(pulse); assert.equal(pulse.getAttribute('aria-hidden'), 'true');
  assert.equal(pulse.style.color, 'hsl(275 62% 76%)');
  f.advance(100); f.advance(300);
  assert.equal(f.alpha(f.section, '--person-resonance-heading'), 0);
  assert.equal(f.alpha(f.cards[0], '--person-band-logo'), 0);
  assert(Math.abs(Number(pulse.style.opacity) - .65) < 1e-9);
  assert(Math.abs(Number.parseFloat(pulse.values.get('--person-pulse-y')) + 45) < 1e-9, 'pulse follows measured source and logo coordinates');
  f.advance(450); assert(f.alpha(f.section, '--person-resonance-heading') > 0); assert.equal(f.alpha(f.cards[0], '--person-band-logo'), 0);
  f.advance(500); assert(f.section.querySelector('.person-resonance-pulse'));
  f.advance(580); assert.equal(f.section.querySelector('.person-resonance-pulse'), null);
  f.advance(650); assert(Math.abs(f.alpha(f.cards[0], '--person-band-logo') - .5) < 1e-9); assert.equal(f.alpha(f.cards[0], '--person-band-text'), 0);
  f.advance(800); assert.equal(f.alpha(f.cards[0], '--person-band-text'), 0);
  f.advance(950); assert(Math.abs(f.alpha(f.cards[0], '--person-band-text') - .5) < 1e-9);
  f.advance(1100); assert.equal(f.section.dataset.personResonanceReveal, undefined);
  f.controller.dispose();
});
test('Resonance waits offscreen, pauses on ownership loss, and settles once scrolled away after starting', () => {
  const f = resonanceMotionFixture(); f.ready(); f.advance(2000);
  assert.equal(f.section.dataset.personResonanceReveal, 'waiting');
  f.intersect(true); f.advance(2000); f.advance(2200); f.advance(2300);
  const before = f.alpha(f.section, '--person-resonance-heading'); assert(before > 0);
  f.owned(false); f.advance(5000); assert.equal(f.alpha(f.section, '--person-resonance-heading'), before);
  f.owned(true); f.advance(5000); assert.equal(f.alpha(f.section, '--person-resonance-heading'), before);
  f.intersect(false); assert.equal(f.section.dataset.personResonanceReveal, undefined);
  assert.equal(f.alpha(f.cards[0], '--person-band-text'), 1);
  f.intersect(true); f.advance(7000);
  assert.equal(f.section.dataset.personResonanceReveal, undefined); assert.equal(f.section.querySelector('.person-resonance-pulse'), null);
  f.controller.dispose();
});
test('Resonance affiliations stagger independently and no-band sections skip the entire sequence', () => {
  const f = resonanceMotionFixture({ bands: 2, bandStep: 240 }); f.ready(); f.intersect(true);
  f.advance(100); f.advance(350);
  const pulse = f.section.querySelector('.person-resonance-pulse');
  [500, 610].forEach((time, index) => {
    f.advance(time);
    const target = f.cards[index].querySelector('.person-detail-band-thumb').getBoundingClientRect();
    const x = Number.parseFloat(pulse.values.get('--person-pulse-x'));
    const y = Number.parseFloat(pulse.values.get('--person-pulse-y')) + 400;
    assert.equal(x, target.left + target.width / 2, 'pulse reaches each actual separated logo center at its existing onset');
    assert.equal(y, target.top + target.height / 2);
    assert(Number(pulse.style.opacity) > 0);
    assert(x + 64 > target.left && x - 64 < target.right, 'unchanged128px stroke intersects the actual wrapper');
  });
  f.advance(650);
  assert(f.alpha(f.cards[0], '--person-band-logo') > f.alpha(f.cards[1], '--person-band-logo'));
  assert.equal(f.alpha(f.cards[0], '--person-band-text'), 0);
  f.advance(850); f.advance(1050);
  assert(f.alpha(f.cards[0], '--person-band-text') > f.alpha(f.cards[1], '--person-band-text'));
  f.advance(1250); assert.equal(f.section.dataset.personResonanceReveal, undefined); f.controller.dispose();
  const empty = resonanceMotionFixture({ bands: 0, hidden: true }); empty.ready(); empty.intersect(true);
  assert.equal(empty.controller.active(), false); assert.equal(empty.section.dataset.personResonanceReveal, undefined);
  assert.equal(empty.section.querySelector('.person-resonance-pulse'), null); empty.controller.dispose();
});
test('late Resonance child replacement preserves keyed phase and completed updates remain immediately visible', () => {
  const f = resonanceMotionFixture({ bands: 2 }); f.ready(); f.intersect(true); f.advance(100); f.advance(350);
  assert(f.section.querySelector('.person-resonance-pulse'));
  const replacement = [f.band('id:0'), f.band('id:1', 1)];
  const before = f.alpha(f.section, '--person-resonance-heading');
  f.section.replaceChildren(f.heading, ...replacement); f.controller.refresh();
  assert.equal(f.section.querySelector('.person-resonance-pulse'), null, 'obsolete measured pulse is discarded');
  assert.equal(f.alpha(f.section, '--person-resonance-heading'), before);
  for (const time of [600, 850, 1100, 1250]) f.advance(time);
  assert.equal(f.section.dataset.personResonanceReveal, undefined);
  const completed = f.band('id:0'); f.section.replaceChildren(f.heading, completed); f.controller.refresh();
  assert.equal(completed.values.size, 0); assert.equal(f.section.dataset.personResonanceReveal, undefined);
  f.controller.dispose();
});
test('Resonance keyboard focus, reduced/restored ownership and disposal expose content and remove temporary effects', () => {
  const f = resonanceMotionFixture(); f.ready(); f.intersect(true); f.advance(100); f.advance(300);
  f.section.events.focusin(); assert.equal(f.section.dataset.personResonanceReveal, undefined);
  assert.equal(f.section.querySelector('.person-resonance-pulse'), null); f.controller.dispose();
  const reduced = resonanceMotionFixture(); reduced.ready(); reduced.intersect(true);
  reduced.ctx.reducedMotion.matches = true; reduced.controller.sync();
  assert.equal(reduced.section.dataset.personResonanceReveal, undefined); reduced.controller.dispose();
  const restored = resonanceMotionFixture({ immediate: true }); restored.ready(); restored.intersect(true);
  assert.equal(restored.section.dataset.personResonanceReveal, undefined); restored.controller.dispose();
  const disposed = resonanceMotionFixture(); disposed.ready(); disposed.intersect(true); disposed.controller.dispose();
  disposed.intersect(true); assert.equal(disposed.section.dataset.personResonanceReveal, undefined);
  assert.equal(disposed.section.querySelector('.person-resonance-pulse'), null); assert.equal(disposed.wakeCount(), 1);
});
test('late logo load keeps the original lazy/onload handlers and never delays Resonance text', () => {
  const f = resonanceMotionFixture();
  Object.assign(f.ctx, { uniqueMusicPeopleValues: values => [...new Set(values)] });
  load(f.ctx, 'createMusicPersonAssociatedBand');
  const card = f.ctx.createMusicPersonAssociatedBand({ name: 'Band', initials: 'B', instruments: ['Guitar'], logoUrl: 'https://fixture.invalid/logo.png' });
  card.style = f.cards[0].style; card.values = f.cards[0].values; card.dataset.personBandKey = 'id:0';
  const logo = card.querySelector('.person-detail-band-thumb'); logo.getBoundingClientRect = f.cards[0].querySelector('.person-detail-band-thumb').getBoundingClientRect;
  const image = logo.querySelector('img'), onload = image.onload, onerror = image.onerror;
  let arrival = null;
  image.animate = (frames, timing) => { arrival = { frames, timing, playState: 'running', finished: new Promise(() => {}), cancel() { this.playState = 'idle'; } }; return arrival; };
  f.section.replaceChildren(f.heading, card); f.controller.refresh(); f.ready(); f.intersect(true);
  for (const time of [100, 350, 600, 850, 1100]) f.advance(time);
  assert.equal(f.section.dataset.personResonanceReveal, undefined); assert.equal(image.hidden, true);
  assert.equal(image.loading, 'lazy'); assert.equal(image.decoding, 'async');
  assert.equal(image.onload, onload); assert.equal(image.onerror, onerror);
  image.onload(); image.events.load(); assert.equal(image.hidden, false); assert(logo.classList.contains('has-logo'));
  assert.equal(arrival.timing.duration, 240); assert.equal(arrival.frames[0].opacity, 0); assert.equal(arrival.frames[1].opacity, 1);
  assert.equal(f.section.dataset.personResonanceReveal, undefined); f.controller.dispose();
});
test('the existing owner advances visible Resonance while an offscreen Signature remains paused', () => {
  let active = true, calls = 0, shimmer = 0;
  const f = motionFixture({ reveal: true });
  f.ctx.createMusicPersonResonanceReveal = () => ({ active: () => active, advance() { calls++; }, sync() {}, refresh() {}, dispose() {} });
  f.ctx.advanceMusicPeopleSignatureShimmer = () => { shimmer++; };
  f.start(); f.intersect(false); const before = shimmer; f.frame(200);
  assert.equal(shimmer, before); assert.equal(calls, 1); assert.equal(f.attributes.has('data-signature-visible'), false);
  active = false; f.frame(300); assert.equal(f.frames.size, 0); f.ctx.musicPersonIdentityMotion.dispose();
});


test('canonical Band enrichment preserves the uniquely authored affiliation phase and order', () => {
  const f = resonanceMotionFixture({ bands: 2, keys: ['name:Band', 'id:second'] });
  f.ready(); f.intersect(true); f.advance(100); f.advance(350); f.advance(600); f.advance(650);
  const before = f.alpha(f.cards[0], '--person-band-logo');
  const canonical = f.band('id:canonical'); canonical.dataset.personBandName = 'Band';
  f.section.replaceChildren(f.heading, canonical, f.cards[1]); f.controller.refresh();
  assert.equal(f.alpha(canonical, '--person-band-logo'), before);
  assert(f.alpha(canonical, '--person-band-logo') > f.alpha(f.cards[1], '--person-band-logo'));
  f.advance(850); assert(f.alpha(canonical, '--person-band-text') > f.alpha(f.cards[1], '--person-band-text'));
  f.controller.dispose();
});
test('selected-flight completion wakes visible Resonance after an early Signature scroll-away', async () => {
  let running = false, advances = 0;
  const f = motionFixture({ reveal: true });
  f.ctx.createMusicPersonResonanceReveal = (_note, _key, owner) => ({
    active: () => running, advance() { advances++; }, sync() { if (owner.ready()) running = true; }, refresh() {}, dispose() {}
  });
  f.ctx.musicPersonSelection = { id: '1', rect: { left: 5, top: 10, width: 48, height: 48 }, at: 100 };
  f.start(); f.intersect(false); assert.equal(f.frames.size, 0);
  f.time(420); f.animations[0].finish(); await Promise.resolve();
  assert.equal(f.hero.dataset.personIdentityReveal, undefined);
  assert.equal(f.frames.size, 1, 'completion schedules one bounded owner frame');
  f.frame(440); assert.equal(advances, 1);
  f.ctx.musicPersonIdentityMotion.dispose();
  const g = motionFixture({ reveal: true }); let legacyOwner, precedingBottom = 200;
  const query = g.ctx.personDetail.querySelector;
  g.ctx.personDetail.querySelector = selector => selector === '[data-person-resonance]' ? { hidden: false, getBoundingClientRect: () => ({ bottom: precedingBottom }) } : query(selector);
  g.ctx.personDetail.getBoundingClientRect = () => ({ top: 100 });
  g.ctx.createMusicPersonResonanceReveal = () => ({ active: () => false, done: () => false, sync() {}, advance() {}, refresh() {}, dispose() {} });
  g.ctx.createMusicPersonLegacyReveal = (_key, owner) => { legacyOwner = owner; return { active: () => false, sync() {}, advance() {}, refresh() {}, dispose() {} }; };
  g.start(); g.intersect(false);
  assert.equal(legacyOwner.ready(), false);
  precedingBottom = 50;
  assert.equal(legacyOwner.ready(), true, 'jumping past unseen Resonance cannot deadlock visible Legacy');
  g.ctx.musicPersonIdentityMotion.dispose();
});


test('served logo assets survive canonical enrichment and same-URL replacement without replaying late arrivals', async () => {
  const f = resonanceMotionFixture({ keys: ['id:canonical'] }), arrivals = [];
  const replaceAsset = (url, key = 'id:canonical') => {
    const card = f.band(key); card.dataset.personBandName = 'Band';
    const image = f.decorate(f.node('img')); image.className = 'person-detail-band-logo'; image.src = url;
    image.animate = (frames, timing) => {
      let resolve;
      const animation = { frames, timing, playState: 'running', finished: new Promise(done => { resolve = done; }),
        cancel() { this.playState = 'idle'; }, finish() { this.playState = 'finished'; resolve(); } };
      arrivals.push(animation); return animation;
    };
    card.querySelector('.person-detail-band-thumb').append(image);
    f.section.replaceChildren(f.heading, card); f.controller.refresh(); image.events.load();
    return image;
  };
  const first = 'https://fixture.invalid/first.png';
  replaceAsset(first, 'id:canonical');
  replaceAsset(first, 'name:Band');
  assert.equal(f.section.dataset.personResonanceReveal, 'waiting', 'canonical-to-name fallback occurs before the main reveal');
  f.ready(); f.intersect(true);
  for (const time of [100, 350, 600, 850, 1100]) f.advance(time);
  assert.equal(f.section.dataset.personResonanceReveal, undefined);
  replaceAsset(first, 'name:Band');
  assert.equal(arrivals.length, 0, 'same-name replacement stays fully revealed');
  replaceAsset(first);
  assert.equal(arrivals.length, 0, 'ID-to-name-to-ID round trip retains the completed logo asset and phase');
  const second = 'https://fixture.invalid/second.png'; replaceAsset(second);
  assert.equal(arrivals.length, 1); assert.equal(arrivals[0].timing.duration, 240);
  replaceAsset(second);
  assert.equal(arrivals[0].playState, 'idle');
  assert.equal(arrivals.length, 1, 'replacing an in-progress same-asset arrival deliberately settles it');
  const third = 'https://fixture.invalid/third.png'; replaceAsset(third);
  assert.equal(arrivals.length, 2, 'a genuinely new late source still arrives');
  arrivals[1].finish(); await Promise.resolve();
  replaceAsset(third);
  assert.equal(arrivals.length, 2, 'completed late arrival never replays on same-source replacement');
  assert.equal(f.section.dataset.personResonanceReveal, undefined);
  assert.equal(f.section.querySelector('.person-resonance-pulse'), null);
  f.controller.dispose();
});


function legacyMotionFixture(options = {}) {
  const f = legacyFixture(); let now = 100, ready = false, owned = true, intersection, wakeCount = 0;
  const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const decorate = (node, box = rect(0, 0, 100, 50)) => {
    node.values = new Map(); node.style = { setProperty: (key, value) => node.values.set(key, value), removeProperty: key => node.values.delete(key) };
    node.box = box; node.getBoundingClientRect = () => node.box;
    return node;
  };
  decorate(f.root, rect(0, 0, 400, 600));
  const thumb = f.ctx.createMusicPersonTaggedThumb;
  f.ctx.createMusicPersonTaggedThumb = (photo, data) => {
    const node = decorate(thumb(photo, data)), index = Number(photo.image_key.replace(/\D/g, '')) - 1;
    node.box = rect(index % 2 * 170, index < 4 ? 220 + Math.floor(index / 2) * 100 : 720 + Math.floor((index - 4) / 2) * 100, 150, 85);
    const image = decorate(f.node('img')); image.src = 'https://fixture.invalid/' + photo.image_key + '.jpg';
    image.complete = !(options.pending || []).includes(index); image.naturalWidth = image.complete && !(options.failed || []).includes(index) ? 150 : 0;
    node.append(image); return node;
  };
  const section = decorate(f.node('section')); section.dataset.personLegacy = '';
  const heading = decorate(f.node('h4'), rect(0, options.headingTop ?? 30, 400, 30));
  section.append(heading); f.root.replaceChildren(section);
  const groups = Array.from({ length: options.shows ?? 1 }, (_, index) => {
    const row = f.show('A' + index, photoKeys(options.photos ?? 8)); row.showId = 'S' + (index + 1);
    const group = f.ctx.createMusicPersonLegacyShowGroup([row], 'Person'); section.append(group);
    const button = group.querySelector('[data-person-show-gallery-toggle]');
    decorate(group, rect(0, 100 + index * (options.showStep ?? 700), 400, 500));
    decorate(button, rect(0, 100 + index * (options.showStep ?? 700), 400, 85));
    f.ctx.setMusicPersonLegacyShowExpanded(group, true);
    if (options.clipHeight !== undefined) {
      const panel = group.querySelector('[data-person-show-gallery-panel]'); panel.dataset.personLegacyExpansion = '';
      panel.getBoundingClientRect = () => rect(0, 220, 400, options.clipHeight);
    }
    return group;
  });
  let observer;
  Object.assign(f.ctx, { personDetail: f.root, musicPersonLegacyRevealVisits: new Map(),
    performance: { now: () => now }, reducedMotion: { matches: false },
    IntersectionObserver: class { constructor(callback) { intersection = callback; observer = this; } observe() {} unobserve() {} disconnect() {} }
  });
  load(f.ctx, 'createMusicPersonLegacyReveal'); load(f.ctx, 'settleMusicPersonLegacyExpansion');
  const controller = f.ctx.createMusicPersonLegacyReveal('entry|1', { owns: () => owned, ready: () => ready,
    immediate: !!options.immediate, wake: () => { wakeCount++; } });
  f.ctx.musicPersonIdentityMotion = { legacyRefresh: values => controller.refresh(values) };
  return { ...f, section, heading, groups, controller, decorate, rect,
    ready(value = true) { ready = value; controller.sync(); }, owned(value) { owned = value; controller.sync(); },
    advance(value) { now = value; controller.advance(value); },
    intersect(node, visible) { intersection([{ target: node, isIntersecting: visible }]); },
    alpha: node => Number(node.values.get('--person-legacy-opacity') ?? 1),
    wakeCount: () => wakeCount, clipHeight(value) { options.clipHeight = value; controller.refresh(); }
  };
}
test('Legacy heading and visible Show summaries wait for predecessors then use ordered bounded cohorts', () => {
  const f = legacyMotionFixture({ shows: 2, showStep: 180 });
  assert.equal(f.heading.dataset.personLegacyReveal, 'heading'); assert.equal(f.controller.active(), false);
  f.advance(1000); assert.equal(f.alpha(f.heading), 0);
  f.ready(); f.advance(1000); f.advance(1140);
  assert(Math.abs(f.alpha(f.heading) - .5) < 1e-9); assert.equal(f.alpha(f.groups[0]), 0);
  f.advance(1280); f.advance(1420);
  assert.equal(f.alpha(f.heading), 1); assert(f.alpha(f.groups[0]) > f.alpha(f.groups[1]));
  f.advance(1660); assert.equal(f.alpha(f.groups[0]), 1); assert.equal(f.alpha(f.groups[1]), 1);
  f.controller.dispose();
});
test('Legacy jump past an unseen heading reveals the later visible Show without stranding it', () => {
  const f = legacyMotionFixture({ shows: 2, headingTop: -200 });
  f.groups[0].querySelector('[data-person-show-gallery-toggle]').box.top = -150;
  f.groups[0].querySelector('[data-person-show-gallery-toggle]').box.bottom = -65;
  f.groups[1].querySelector('[data-person-show-gallery-toggle]').box = f.rect(0, 100, 400, 85);
  f.controller.refresh(); f.ready(); f.advance(100); f.advance(350); f.advance(380);
  assert.equal(f.alpha(f.heading), 1); assert.equal(f.alpha(f.groups[1]), 1);
  f.controller.dispose();
});
test('Legacy first-four photos require loaded visible assets and use80ms cohort spacing; More preserves existing paint', async () => {
  const f = legacyMotionFixture({ pending: [2, 3] }), group = f.groups[0];
  f.ready(); for (const time of [100, 350, 380, 630, 660, 800]) f.advance(time);
  let photos = group.querySelectorAll('.person-show-tagged-thumb');
  assert.equal(photos.length, 4); assert(f.alpha(photos[0]) > f.alpha(photos[1]));
  assert.equal(f.alpha(photos[2]), 0); assert.equal(f.alpha(photos[3]), 0);
  for (const time of [1050, 1300]) f.advance(time);
  assert.equal(f.alpha(photos[0]), 1); assert.equal(f.alpha(photos[1]), 1);
  const pending = photos[2].querySelector('img'); pending.complete = true; pending.naturalWidth = 150; pending.events.load();
  f.advance(1300); f.advance(1440); assert(f.alpha(photos[2]) > 0);
  group.querySelector('[data-person-show-more]').focus();
  await f.ctx.showMoreMusicPersonLegacyPhotos(group);
  photos = group.querySelectorAll('.person-show-tagged-thumb'); assert.equal(photos.length, 8);
  assert.equal(f.alpha(photos[0]), 1); assert.equal(f.alpha(photos[4]), 0, 'new offscreen photos wait');
  photos[4].box = f.rect(0, 450, 150, 85); f.intersect(photos[4], true);
  f.advance(1500); f.advance(1640); assert(f.alpha(photos[4]) > 0);
  f.controller.dispose();
  const clipped = legacyMotionFixture({ clipHeight: 0 }); clipped.ready();
  for (const time of [100, 350, 380, 630, 660, 800]) clipped.advance(time);
  const hiddenPhoto = clipped.groups[0].querySelector('.person-show-tagged-thumb');
  assert.equal(clipped.alpha(hiddenPhoto), 0, 'a viewport-inside photo cannot advance through a zero-height gallery clip');
  clipped.clipHeight(50); clipped.intersect(hiddenPhoto, true); clipped.advance(800); clipped.advance(940);
  assert(clipped.alpha(hiddenPhoto) > 0); clipped.controller.dispose();
});
test('Legacy same-key pending image replacement pauses current photo phase until its own load', () => {
  const f = legacyMotionFixture(), group = f.groups[0];
  f.ready(); for (const time of [100, 350, 380, 630, 660, 800]) f.advance(time);
  const old = group.querySelector('.person-show-tagged-thumb'), before = f.alpha(old);
  const next = f.ctx.createMusicPersonTaggedThumb(old.photo, old.options);
  next._personLegacyPhotoKey = old._personLegacyPhotoKey; next.dataset.personLegacyPhotoKey = old.dataset.personLegacyPhotoKey;
  const image = next.querySelector('img'); image.complete = false; image.naturalWidth = 0; old.replaceWith(next);
  f.controller.refresh(); f.advance(1050); f.advance(1300);
  assert.equal(f.alpha(next), before); assert.equal(typeof image.events.load, 'function');
  image.complete = true; image.naturalWidth = 150; image.events.load(); f.advance(1300); f.advance(1440);
  assert(f.alpha(next) > before); f.controller.dispose();
});
test('explicit Legacy interaction bypasses passive predecessors without changing their clock and errors expose existing alt', () => {
  const f = legacyMotionFixture({ pending: [0] }), group = f.groups[0];
  f.controller.refresh({ interactShow: 'S1' }); f.advance(100); f.advance(240);
  assert.equal(f.alpha(f.heading), 1); assert.equal(f.alpha(group), 1);
  const photos = group.querySelectorAll('.person-show-tagged-thumb');
  assert(f.alpha(photos[1]) > 0); assert.equal(f.alpha(photos[0]), 0);
  const image = photos[0].querySelector('img'), src = image.src; image.events.error();
  assert.equal(f.alpha(photos[0]), 1); assert.equal(image.src, src);
  f.controller.dispose();
  const cached = legacyMotionFixture({ failed: [0] });
  const fallback = cached.groups[0].querySelector('.person-show-tagged-thumb'), failed = fallback.querySelector('img');
  assert.equal(failed.complete, true); assert.equal(failed.naturalWidth, 0);
  assert.equal(cached.alpha(fallback), 1, 'already-complete failed image exposes existing alt without another error event');
  assert.equal(failed.src, 'https://fixture.invalid/p1.jpg'); cached.controller.dispose();
});
test('Legacy collapse freezes a partly revealed photo until hidden; reduced/restore/dispose settle safely', async () => {
  const f = legacyMotionFixture(), group = f.groups[0];
  f.ready(); for (const time of [100, 350, 380, 630, 660, 800]) f.advance(time);
  const photo = group.querySelector('.person-show-tagged-thumb'), before = f.alpha(photo);
  group._personLegacyExpansion = { expanded: false };
  f.intersect(photo, false); assert.equal(f.alpha(photo), before);
  group._personLegacyExpansion = null; f.controller.refresh({ closedShow: 'S1' }); assert.equal(f.alpha(photo), 1);
  f.ctx.reducedMotion.matches = true; f.controller.sync(); assert.equal(f.alpha(group), 1);
  const image = photo.querySelector('img'); f.controller.dispose(); assert.equal(image.events.load, undefined);
  const restored = legacyMotionFixture({ immediate: true }); assert.equal(restored.alpha(restored.heading), 1); restored.controller.dispose();
  const pending = legacyMotionFixture({ pending: [0, 1, 2, 3] }), unseen = pending.groups[0];
  pending.controller.refresh({ interactShow: 'S1' });
  unseen.querySelector('[data-person-show-more]').focus(); await pending.ctx.showMoreMusicPersonLegacyPhotos(unseen);
  let photos = unseen.querySelectorAll('.person-show-tagged-thumb');
  pending.controller.refresh({ closedShow: 'S1' });
  assert.equal(photos.length, 8); assert(photos.every(node => pending.alpha(node) === 0), 'unloaded first4 and unseen More are not marked served on quick collapse');
  const delayed = photos[0].querySelector('img'); delayed.complete = true; delayed.naturalWidth = 150; delayed.events.load();
  pending.advance(100); pending.advance(240); assert(pending.alpha(photos[0]) > 0 && pending.alpha(photos[0]) < 1);
  photos[4].box = pending.rect(0, 450, 150, 85); pending.intersect(photos[4], true);
  pending.advance(300); pending.advance(440); assert(pending.alpha(photos[4]) > 0);
  pending.controller.dispose();
});
function expansionFixture() {
  const f = legacyFixture(), group = f.ctx.createMusicPersonLegacyShowGroup([f.show('A', photoKeys(4))], 'Person'); f.root.append(group);
  const panel = group.querySelector('[data-person-show-gallery-panel]'), animations = [], resize = [];
  let height = 0, opacity = 0;
  Object.assign(f.ctx, { personDetail: f.root, reducedMotion: { matches: false }, getComputedStyle: () => ({ opacity: String(opacity) }),
    IntersectionObserver: class {}, ResizeObserver: class { constructor(callback) { this.callback = callback; this.nodes = []; resize.push(this); } observe(node) { this.nodes.push(node); } disconnect() {} } });
  panel.getBoundingClientRect = () => ({ height }); panel.scrollHeight = 360;
  panel.animate = (frames, timing) => {
    let resolve; const animation = { frames, timing, playState: 'running', finished: new Promise(done => { resolve = done; }),
      cancel() { this.playState = 'idle'; }, finish() { this.playState = 'finished'; resolve(); } };
    animations.push(animation); return animation;
  };
  load(f.ctx, 'settleMusicPersonLegacyExpansion'); load(f.ctx, 'retargetMusicPersonLegacyExpansion');
  return { ...f, group, panel, animations, resize, paint(h, alpha) { height = h; opacity = alpha; } };
}
test('Legacy user expansion reverses from current height and same-target enrichment preserves it; restore is immediate', async () => {
  const f = expansionFixture(), event = { type: 'click' };
  f.ctx.setMusicPersonLegacyShowExpanded(f.group, true, event);
  const first = f.group._personLegacyExpansion; assert.equal(first.animation.timing.duration, 260);
  assert.equal(first.animation.frames[1].height, '360px'); assert.equal(f.panel.hidden, false);
  f.ctx.setMusicPersonLegacyShowExpanded(f.group, true); assert.equal(f.group._personLegacyExpansion, first);
  f.paint(120, .4); f.ctx.setMusicPersonLegacyShowExpanded(f.group, false, event);
  const second = f.group._personLegacyExpansion;
  assert.equal(first.animation.playState, 'idle'); assert.equal(second.animation.frames[0].height, '120px');
  assert.equal(f.panel.hidden, false); assert.equal(f.panel.hasAttribute('inert'), true);
  second.animation.finish(); await Promise.resolve(); assert.equal(f.panel.hidden, true);
  f.ctx.setMusicPersonLegacyShowExpanded(f.group, true, event);
  f.ctx.setMusicPersonLegacyShowExpanded(f.group, true, null, { immediate: true });
  assert.equal(f.group._personLegacyExpansion, null); assert.equal(f.panel.hidden, false);
  assert.equal(f.root.scrollTop, 125);
});
test('Legacy More/resize retargets current height without replaying panel opacity and ignores stale completions', async () => {
  const f = expansionFixture(); f.ctx.setMusicPersonLegacyShowExpanded(f.group, true, { type: 'click' });
  const first = f.group._personLegacyExpansion.animation; f.paint(140, .65); f.panel.scrollHeight = 600;
  f.ctx.retargetMusicPersonLegacyExpansion(f.group);
  const current = f.group._personLegacyExpansion.animation;
  assert.equal(current.frames[0].height, '140px'); assert.equal(current.frames[0].opacity, .65); assert.equal(current.frames[1].height, '600px');
  first.finish(); await Promise.resolve(); assert.equal(f.group._personLegacyExpansion.animation, current);
  assert(f.resize[0].nodes.every(node => node.className.includes('person-show-card')), 'animated panel itself is never observed');
  f.paint(180, .8); f.panel.scrollHeight = 700; f.resize[0].callback();
  assert.equal(f.group._personLegacyExpansion.animation.frames[0].height, '180px');
  assert.equal(f.group._personLegacyExpansion.animation.frames[1].height, '700px');
  f.ctx.setMusicPersonLegacyShowExpanded(f.group, false, null, { immediate: true }); assert.equal(f.panel.hidden, true);
});
test('Legacy no-observer and reduced expansion fallbacks remain static', () => {
  for (const mode of ['reduced', 'noIO']) {
    const f = expansionFixture(); if (mode === 'reduced') f.ctx.reducedMotion.matches = true; else f.ctx.IntersectionObserver = undefined;
    f.ctx.setMusicPersonLegacyShowExpanded(f.group, true, { type: 'click' });
    assert.equal(f.animations.length, 0); assert.equal(f.panel.hidden, false);
    f.ctx.setMusicPersonLegacyShowExpanded(f.group, false, { type: 'click' }); assert.equal(f.panel.hidden, true);
  }
});


test('sequential Legacy image load callbacks share one80ms visible-ready queue before the next frame', () => {
  const f = legacyMotionFixture({ pending: [0, 1, 2, 3] }), group = f.groups[0];
  f.controller.refresh({ interactShow: 'S1' });
  const photos = group.querySelectorAll('.person-show-tagged-thumb');
  photos.forEach(photo => { const image = photo.querySelector('img'); image.complete = true; image.naturalWidth = 150; image.events.load(); });
  f.advance(100); f.advance(240);
  assert(Math.abs(f.alpha(photos[0]) - .5) < 1e-9);
  assert(f.alpha(photos[1]) > 0 && f.alpha(photos[1]) < f.alpha(photos[0]));
  assert.equal(f.alpha(photos[2]), 0); assert.equal(f.alpha(photos[3]), 0);
  f.advance(320); assert(f.alpha(photos[2]) > 0); assert.equal(f.alpha(photos[3]), 0);
  f.controller.dispose();
});
test('Legacy-only load and intersection wake keeps the queued RAF and active Identity/Resonance clocks untouched', () => {
  const f = motionFixture({ reveal: true }); let legacyOwner, resonanceSyncs = 0;
  f.ctx.createMusicPersonLegacyReveal = (_key, owner) => {
    legacyOwner = owner; return { active: () => false, sync() {}, advance() {}, refresh() {}, dispose() {} };
  };
  f.ctx.createMusicPersonResonanceReveal = () => ({
    active: () => true, done: () => false, sync() { resonanceSyncs++; }, advance() {}, refresh() {}, dispose() {}
  });
  f.start(); f.frame(100); f.frame(280);
  const before = f.alpha('name'), frameIds = [...f.frames.keys()], syncs = resonanceSyncs;
  f.time(300); legacyOwner.wake(); legacyOwner.wake();
  assert.deepEqual([...f.frames.keys()], frameIds);
  assert.equal(resonanceSyncs, syncs);
  f.frame(400);
  assert(f.alpha('name') > before, 'the full elapsed Identity interval is retained');
  assert(Math.abs(f.alpha('labels') - .5) < 1e-9);
  f.ctx.musicPersonIdentityMotion.dispose();
});


function noteReturnFixture(options = {}) {
  const frames=new Map(),animations=[],events={},motionEvents={},shellEvents={},visibilityEvents={};let clock=0,serial=0,restores=0,syncs=0;
  const document={hidden:false,activeElement:null};
  const matches=(node,selector)=>selector.split(',').some(part=>{const s=part.trim();if(s==='*')return true;if(s[0]==='.')return node.className.split(/\s+/).includes(s.slice(1));if(s[0]==='['){const name=s.slice(1,-1).split('=')[0];return node.hasAttribute(name);}return node.tag===s;});
  function node(tag){
    const n={tag,id:'',className:'',dataset:{},attributes:{},style:{},children:[],parentElement:null,isConnected:true,clientTop:0,clientHeight:714,scrollTop:0,scrollLeft:0,
      append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}},remove(){this.isConnected=false;if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);},
      setAttribute(k,v){if(k==='id')this.id=String(v);this.attributes[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v);},
      getAttribute(k){return k==='id'?this.id||null:this.attributes[k]??null;},hasAttribute(k){return k==='id'?!!this.id:k in this.attributes;},removeAttribute(k){delete this.attributes[k];if(k==='id')this.id='';},
      querySelectorAll(selector){const result=[];const visit=x=>{x.children.forEach(child=>{if(matches(child,selector))result.push(child);visit(child);});};visit(this);return result;},querySelector(selector){return this.querySelectorAll(selector)[0]||null;},
      cloneNode(deep){const copy=node(this.tag);copy.id=this.id;copy.className=this.className;copy.dataset={...this.dataset};copy.attributes={...this.attributes};copy.style={...this.style};if(deep)this.children.forEach(child=>copy.append(child.cloneNode(true)));return copy;},
      getBoundingClientRect(){return this.box||{left:0,top:0,right:0,bottom:0,width:0,height:0};},
      animate(keyframes,timing){let resolve;const a={node:this,keyframes,timing,canceled:false,finished:new Promise(done=>resolve=done),cancel(){this.canceled=true;},finish:()=>resolve()};animations.push(a);return a;}};
    return n;
  }
  document.createElement=node;document.addEventListener=(type,fn)=>{visibilityEvents[type]=fn;};
  const shell=node('div');shell.box={left:0,top:0,right:412,bottom:915,width:412,height:915};shell.addEventListener=(type,fn)=>{shellEvents[type]=fn;};
  const engine=node('div');engine.setAttribute('data-portfolio-engine','');engine.box={top:830};shell.append(engine);
  const detail=node('article');detail.box={left:8,top:100,right:404,bottom:814,width:396,height:714};detail.scrollTop=options.scrolled?1000:0;detail.setAttribute('aria-hidden','false');
  const hero=node('section');hero.setAttribute('data-person-note','');const resonance=node('section');resonance.setAttribute('data-person-resonance','');const legacy=node('section');legacy.setAttribute('data-person-legacy','');detail.append(hero,resonance,legacy);
  const note=node('span');note.dataset.signatureId='1';note.style.opacity='.72';note.box={left:150,top:options.scrolled?-900:150,right:262,bottom:options.scrolled?-788:262,width:112,height:112};note.setAttribute('data-person-signature','');hero.append(note);
  const svg=node('svg'),defs=node('defs'),glyph=node('g'),path=node('path'),gradient=node('linearGradient'),mask=node('mask'),use=node('use'),shine=node('rect');
  glyph.id='glyph-original';path.setAttribute('d','M10 20L30 40');path.setAttribute('stroke','#e1c596');glyph.append(path);gradient.id='gradient-original';mask.id='mask-original';use.setAttribute('href','#glyph-original');mask.append(use);defs.append(gradient,mask);shine.setAttribute('fill','url(#gradient-original)');shine.setAttribute('mask','url(#mask-original)');svg.append(defs,glyph,shine);note.append(svg);
  const list=node('div');list.box={left:8,top:100,right:404,bottom:814,width:396,height:714};list.scrollTop=12;list.scrollLeft=0;
  const scene=node('section');scene.setAttribute('data-music-people-echoes','');scene._echoRows=[{id:'1'}];list.append(scene);
  const button=node('button');button.id='music-people-echo-id-1';const target=node('span');target.setAttribute('data-signature-id','1');target.dataset.signatureId='1';target.box={left:45,top:250,right:109,bottom:314,width:64,height:64};const targetSvg=node('svg');targetSvg.box={...target.box};target.append(targetSvg);button.append(target);scene.append(button);
  const descriptor={version:1,id:'1',color:'#e1c596',role:'universal',seed:42};
  const ui={query:'',letter:'',category:'all',instrument:'all',mode:'score',focus:button.id};
  const snapshot={version:1,entry:'chorus-entry',url:'/music/people',ui,scroll:[{key:'[data-music-people-list]',top:12,left:0}]};
  const fingerprint=JSON.stringify(['id:1']),visit={entry:'chorus-entry',order:['id:1'],memory:{entry:'chorus-entry',slots:[{key:'id:1',ordinal:3,progress:.5,released:false}]}};
  const origin={sourceEntry:'chorus-entry',sourceUrl:'/music/people',control:button.id,id:'1',descriptor:JSON.stringify(descriptor),fingerprint,visit,key:'id:1',ordinal:3,width:380,
    ui:JSON.stringify(['','','all','all','score']),detailEntry:'detail-entry'};
  const slot={button,record:{key:'id:1',descriptor},ordinal:3,animation:{currentTime:500},duration:1000};
  const sourceContext={entry:'detail-entry',route:{name:'person-detail'}},destination={entry:'chorus-entry',route:{name:'music-people'},snapshot,pending:!!options.pending,uiReady:options.uiReady!==false};
  const history={state:{v3EntryId:'chorus-entry',v3Resume:snapshot}};
  const window={addEventListener(type,fn,{signal}={}){events[type]=fn;signal?.addEventListener('abort',()=>{if(events[type]===fn)delete events[type];});},visualViewport:null};
  const ctx=vm.createContext({Map,Set,JSON,Number,Math,Promise,AbortController,document,window,history,shell,personDetail:detail,musicPeopleList:list,
    v3RouteContext:sourceContext,v3ResumeSnapshots:new Map(),v3ResumeKey:(entry,url)=>entry+'|'+url,V3_RESUME_VERSION:1,
    musicPersonNoteOrigins:new Map([['detail-entry',origin]]),musicPersonNoteReturn:null,musicPersonNoteReturnSequence:0,musicPeopleEchoVisits:new Map([[JSON.stringify(['chorus-entry',fingerprint]),visit]]),
    musicPeopleIndexLoaded:true,musicPeopleIndexDataState:'live',musicPeopleIndexRequest:null,musicPeoplePresentationMode:'score',
    musicPeopleEchoController:{width:380,lanes:[{slots:[slot]}]},getMusicPeopleEchoPopulation:()=>[{key:'id:1',descriptor,person:{personId:'person-one'}}],
    reducedMotion:{matches:!!options.reduced,addEventListener(type,fn){motionEvents[type]=fn;}},getRouteFromUrl:()=>({name:'music-people',canonicalUrl:'/music/people'}),
    performance:{now:()=>clock},getComputedStyle:node=>({opacity:node.style.opacity||'1',color:'#e1c596'}),
    requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},cancelAnimationFrame:id=>frames.delete(id),syncMusicPeopleEchoes(){syncs++;}});
  ['getMusicPersonNotePopulationKey','getMusicPersonNoteUIKey','createMusicPersonNoteCarry','holdMusicPersonReturnTarget','isMusicPersonNoteReturnHeld','startMusicPersonNoteReturn'].forEach(name=>load(ctx,name));
  const restore=()=>{restores++;ctx.v3RouteContext=destination;document.activeElement=options.focus===false?{}:button;ctx.holdMusicPersonReturnTarget(target,button.id);};
  const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
  return {ctx,node,document,shell,detail,note,svg,hero,list,scene,button,target,descriptor,snapshot,visit,origin,slot,sourceContext,destination,history,animations,frames,events,motionEvents,shellEvents,visibilityEvents,
    start:(source={name:'person-detail'},targetRoute={name:'music-people',canonicalUrl:'/music/people'})=>ctx.startMusicPersonNoteReturn(source,targetRoute,history.state,restore),
    get restores(){return restores;},get syncs(){return syncs;},
    async finish(ms){animations.filter(a=>a.timing.duration===ms&&!a.canceled).forEach(a=>a.finish());await flush();},
    async frame(){clock+=16;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(clock));await flush();},flush};
}

test('Score note origin is read from the exact existing visit, binds slow verified Detail independently of flight age, and never invents Directory origins',()=>{
  const f=noteReturnFixture(),ctx=f.ctx;ctx.v3RouteContext={entry:'chorus-entry',url:'/music/people'};ctx.musicPeoplePresentationMode='score';
  ctx.activeMusicPeopleSearch='';ctx.activeMusicPeopleLetterFilter='';ctx.activeMusicPeopleCategoryFilter='all';ctx.activeMusicPeopleInstrumentFilter='all';
  ctx.getMusicPeopleSignatureDescriptor=()=>f.descriptor;ctx.musicPersonSelection=null;ctx.getRouteFromUrl=()=>({name:'music-people'});ctx.musicPeopleEchoController.lanes[0].slots[0].record.person={personId:'person-one'};
  ['captureMusicPersonNoteOrigin','rememberMusicPersonNoteOrigin'].forEach(name=>load(ctx,name));
  const receipt=ctx.captureMusicPersonNoteOrigin({personId:'person-one'},f.button);assert(receipt);assert.equal(receipt.visit,f.visit);assert.equal(receipt.ordinal,3);
  ctx.musicPeoplePresentationMode='directory';assert.equal(ctx.captureMusicPersonNoteOrigin({},f.button),null);ctx.musicPeoplePresentationMode='score';
  ctx.musicPersonSelection={origin:receipt,at:-100000};ctx.v3RouteContext={entry:'actual-detail-entry'};ctx.getRouteFromUrl=()=>({name:'person-detail'});ctx.getShellHistoryOrigin=()=>'/music/people';ctx.window.history={state:{fromPeopleIndex:true}};
  ctx.rememberMusicPersonNoteOrigin({});assert.equal(ctx.musicPersonNoteOrigins.get('actual-detail-entry').sourceEntry,'chorus-entry');
  ctx.getShellHistoryOrigin=()=>'/music/bands/trawl';ctx.v3RouteContext={entry:'other-detail-entry'};ctx.rememberMusicPersonNoteOrigin({});assert.equal(ctx.musicPersonNoteOrigins.has('other-detail-entry'),false);
});

test('return carry preserves exact glyph/color paint with unique SVG references and a bounded scrolled pose without scroll writes',()=>{
  const f=noteReturnFixture({scrolled:true}),oldTop=f.detail.scrollTop;assert.equal(f.start(),true);
  const layer=f.shell.querySelector('.music-person-note-return'),carry=layer.children[0];assert.equal(f.detail.scrollTop,oldTop);
  assert.equal(carry.style.top,'112px');assert.equal(carry.style.color,'#e1c596');assert.equal(carry.querySelector('path').getAttribute('d'),'M10 20L30 40');
  const ids=new Set(carry.querySelectorAll('*').map(node=>node.id).filter(Boolean));assert.equal(ids.size,3);assert(!ids.has('glyph-original'));
  assert(ids.has(carry.querySelector('use').getAttribute('href').slice(1)));
  for(const attr of ['fill','mask'])assert(ids.has(carry.querySelector('rect').getAttribute(attr).slice(5,-1)));
  assert.equal(f.note.style.visibility,'hidden');f.events.popstate();assert.equal(f.ctx.musicPersonNoteReturn,null);assert.equal(f.detail.scrollTop,oldTop);
});

test('reverse return uses160 departure then320 flight only after successful exact snapshot/focus/scroll/slot proof, releases hold into normal focus semantics',async()=>{
  const f=noteReturnFixture();const order=f.visit.order,slots=JSON.stringify(f.visit.memory.slots);assert.equal(f.start(),true);assert.equal(f.ctx.isMusicPersonNoteReturnHeld('chorus-entry'),true);
  await f.finish(160);assert.equal(f.restores,1);assert.equal(f.target.style.visibility,'hidden');assert.equal(f.animations.filter(a=>a.timing.duration===320).length,0);
  await f.frame();const flight=f.animations.find(a=>a.timing.duration===320);assert(flight);assert.equal(flight.timing.easing,'cubic-bezier(.2,.7,.2,1)');
  assert.equal(f.document.activeElement,f.button);assert.equal(f.visit.order,order);assert.equal(JSON.stringify(f.visit.memory.slots),slots);assert.equal(f.slot.animation.currentTime,500);
  await f.finish(320);assert.equal(f.ctx.musicPersonNoteReturn,null);assert.equal(f.target.style.visibility,'');assert.equal(f.restores,1);assert.equal(f.syncs,1);
});

test('Directory/other origin, absent proof, changed population and reduced motion retain standard Shell Back',()=>{
  for(const change of [f=>f.snapshot.ui.mode='directory',f=>f.ctx.musicPersonNoteOrigins.clear(),f=>f.ctx.musicPeopleEchoVisits.clear(),f=>f.ctx.reducedMotion.matches=true,f=>f.snapshot.ui.focus='other',f=>f.visit.memory.slots[0].released=true]){
    const f=noteReturnFixture();change(f);assert.equal(f.start(),false);assert.equal(f.restores,0);assert.equal(f.animations.length,0);
  }
  const other=noteReturnFixture();assert.equal(other.start({name:'person-detail'},{name:'band-detail',canonicalUrl:'/music/bands/trawl'}),false);
});

test('pending deadline or failed focus/scroll/slot proof never starts a fabricated return flight',async()=>{
  for(const change of [f=>f.destination.uiReady=false,f=>f.document.activeElement={},f=>f.list.scrollTop=99,f=>f.slot.animation.currentTime=700,f=>f.ctx.musicPeopleEchoController.width=300,f=>f.scene._echoRows=[]]){
    const f=noteReturnFixture();assert(f.start());await f.finish(160);change(f);
    if(f.scene._echoRows.length===0)f.ctx.getMusicPeopleEchoPopulation=()=>[];
    await f.frame();assert.equal(f.animations.filter(a=>a.timing.duration===320).length,0);assert.equal(f.ctx.musicPersonNoteReturn,null);assert.equal(f.target.style.visibility,'');assert.equal(f.restores,1);
  }
});

test('return interruptions, target replacement, repeated Engine Back and dynamic reduction clean every carry/hold without stale navigation',async()=>{
  const interrupted=noteReturnFixture();interrupted.start();interrupted.events.popstate();await interrupted.finish(160);assert.equal(interrupted.restores,0);assert.equal(interrupted.ctx.musicPersonNoteReturn,null);
  const f=noteReturnFixture();f.start();let prevented=0,stopped=0;f.shellEvents.click({target:{closest:()=>({})},preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});assert.equal(prevented,1);assert.equal(stopped,1);
  await f.finish(160);await f.frame();f.target.isConnected=false;const replacement=f.node('span');replacement.dataset.signatureId='1';f.ctx.holdMusicPersonReturnTarget(replacement,f.button.id);assert.equal(replacement.style.visibility,'hidden');await f.frame();
  assert.equal(f.ctx.musicPersonNoteReturn,null);assert.equal(replacement.style.visibility,'');assert.equal(f.restores,1);
  const reduced=noteReturnFixture();reduced.start();reduced.ctx.reducedMotion.matches=true;reduced.motionEvents.change();assert.equal(reduced.restores,1);assert.equal(reduced.ctx.musicPersonNoteReturn,null);assert.equal(reduced.syncs,1);
});


test('late documented-role changes invalidate the consumed-flight origin receipt and preserve standard Back fallback',()=>{
  const f=noteReturnFixture();f.ctx.musicPersonSelection=null;f.ctx.getRouteFromUrl=()=>({name:'person-detail'});
  let changed=false;f.ctx.getMusicPeopleSignatureDescriptor=()=>changed?{...f.descriptor,role:'guitar'}:f.descriptor;
  load(f.ctx,'rememberMusicPersonNoteOrigin');f.ctx.rememberMusicPersonNoteOrigin({});assert.equal(f.ctx.musicPersonNoteOrigins.get('detail-entry'),f.origin);
  changed=true;f.ctx.rememberMusicPersonNoteOrigin({});assert.equal(f.ctx.musicPersonNoteOrigins.has('detail-entry'),false);
});

test('a partially clipped Detail Signature keeps its exact measured carry pose and usable clip without a scroll jump',()=>{
  const f=noteReturnFixture();f.note.box={left:150,top:50,right:262,bottom:162,width:112,height:112};f.detail.scrollTop=85;
  assert.equal(f.start(),true);const layer=f.shell.querySelector('.music-person-note-return'),carry=layer.children[0];
  assert.equal(carry.style.top,'50px');assert.equal(carry.style.left,'150px');assert.equal(layer.style.clipPath,'inset(100px 0 101px 0)');assert.equal(f.detail.scrollTop,85);
  f.events.popstate();assert.equal(f.ctx.musicPersonNoteReturn,null);
});


test('unrelated adjacent Back never reads unmounted Person DOM and malformed/stale return memory falls back safely',()=>{
  const ctx=vm.createContext({personDetail:null});load(ctx,'startMusicPersonNoteReturn');
  assert.equal(ctx.startMusicPersonNoteReturn({name:'band-detail'},{name:'music-people'},null,()=>{}),false);
  assert.equal(ctx.startMusicPersonNoteReturn({name:'person-detail'},{name:'music-venues'},null,()=>{}),false);
  for(const change of [f=>f.origin.visit=null,f=>f.visit.memory.slots=null,f=>f.visit.memory.slots=[null],f=>f.snapshot.scroll={},f=>f.ctx.personDetail=null]){
    const f=noteReturnFixture();change(f);assert.equal(f.start(),false);assert.equal(f.animations.length,0);
  }
});


test('held Score visibility refresh makes only fully visible notes accessible and wakes the existing pending resume without moving lanes', () => {
  const controller = source.slice(source.indexOf('function startMusicPeopleEchoes() {'));
  const piece = (from, to) => { const start = controller.indexOf(from), end = controller.indexOf(to, start); assert(start >= 0 && end > start); return controller.slice(start, end); };
  const viewport = { left: 8, right: 404, top: 100, bottom: 814 };
  let held = true, owned = true, wakes = 0, plays = 0, pauses = 0;
  const document = { activeElement: null };
  const makeSlot = (id, bounds) => ({ accessible: null, captionVisible: false,
    button: { id, inert: true, tabIndex: -1, attributes: {}, getBoundingClientRect: () => bounds,
      setAttribute(key, value) { this.attributes[key] = value; }, toggleAttribute() {},
      focus() { if (!this.inert) document.activeElement = this; } },
    animation: { currentTime: 500, playState: 'paused', play() { plays++; this.playState = 'running'; }, pause() { pauses++; this.playState = 'paused'; } }
  });
  const visible = makeSlot('saved-note', { left: 45, right: 157, top: 250, bottom: 346 });
  const clipped = makeSlot('clipped-note', { left: -20, right: 92, top: 450, bottom: 546 });
  const below = makeSlot('below-note', { left: 45, right: 157, top: 780, bottom: 876 });
  const lane = { visible: false, running: false, node: { dataset: {} }, slots: [visible, clipped, below] };
  const session = { static: false, lanes: [lane], pendingResize: false };
  const context = { entry: 'chorus-entry', pending: true };
  const ctx = vm.createContext({ session, document, visit: { entry: 'chorus-entry' }, v3RouteContext: context,
    musicPersonNoteReturn: { origin: { control: 'saved-note' } },
    musicPeopleList: { clientLeft: 0, clientTop: 0, getBoundingClientRect: () => viewport },
    performance: { now: () => 100 }, musicPeopleTuningOpen: false, alive: () => true, busy: () => false,
    ownsView: () => owned, interacting: () => false, notePresentationActive: () => true,
    isMusicPersonNoteReturnHeld: () => held, pauseNoteEffect() {}, updateNoteEffect() {}, updateNameEffect() {},
    ensureTick() {}, recycle() { assert.fail('held lane must not recycle'); },
    notifyV3ResumeReady() { wakes++; visible.button.focus(); }
  });
  vm.runInContext(piece('  const setAccessible = ', '  const notePresentationActive = ') +
    piece('  const refreshAccess = ', '  function tick()') +
    piece('  session.sync = (schedule = true)', '  let laneObserver = null;'), ctx);
  session.sync();
  assert.equal(visible.button.inert, true); assert.equal(wakes, 0);
  // This is the real lane-observer sequence: update visibility, then session.sync().
  lane.visible = true; session.sync();
  assert.equal(visible.button.inert, false); assert.equal(visible.button.tabIndex, 0);
  assert.equal(visible.button.attributes['aria-hidden'], 'false');
  assert.equal(clipped.button.inert, true); assert.equal(below.button.inert, true);
  assert.equal(wakes, 1); assert.equal(document.activeElement, visible.button);
  assert.equal(lane.running, false); assert.equal(plays, 0); assert.equal(pauses, 0);
  assert.deepEqual(lane.slots.map(slot => slot.animation.currentTime), [500, 500, 500]);
  context.pending = false; session.sync(); assert.equal(wakes, 1);
  owned = false; context.pending = true; session.sync(); assert.equal(wakes, 1);
  owned = true; context.entry = 'another-entry'; session.sync(); assert.equal(wakes, 1);
  held = false; lane.visible = false; session.sync(); assert.equal(wakes, 1);
});


test('reverse flight lands on the actual depth-scaled SVG paint for smaller and larger notes without mutating its root or deck', async () => {
  for (const depth of [.96, 1.04]) {
    const f = noteReturnFixture(), root = { ...f.target.box }, memory = JSON.stringify(f.visit.memory), order = f.visit.order;
    const size = root.width * depth, inset = (root.width - size) / 2;
    const paint = { left: root.left + inset, top: root.top + inset, right: root.right - inset, bottom: root.bottom - inset, width: size, height: size };
    f.target.querySelector('svg').box = paint;
    assert(f.start()); await f.finish(160); await f.frame();
    const flight = f.animations.find(animation => animation.timing.duration === 320); assert(flight);
    const match = /^translate\(([^,]+)px,([^p]+)px\) scale\(([^)]+)\)$/.exec(flight.keyframes[1].transform); assert(match);
    const [, x, y, scale] = match.map(Number);
    const landed = { left: 206 + x - 112 * scale / 2, top: 206 + y - 112 * scale / 2, width: 112 * scale, height: 112 * scale };
    for (const key of ['left', 'top', 'width', 'height']) assert(Math.abs(landed[key] - paint[key]) < 1e-9, key + ' at depth ' + depth);
    assert.deepEqual(f.target.box, root); assert.equal(JSON.stringify(f.visit.memory), memory); assert.equal(f.visit.order, order);
    assert.equal(f.slot.animation.currentTime, 500); assert.equal(flight.timing.easing, 'cubic-bezier(.2,.7,.2,1)');
    await f.finish(320); assert.equal(f.target.style.visibility, ''); assert.deepEqual(f.target.box, root);
  }
});
