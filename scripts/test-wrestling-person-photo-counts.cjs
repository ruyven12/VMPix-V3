'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'modules', 'wrestling.js'), 'utf8');
function fn(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  const rest = source.slice(start);
  return rest.slice(0, rest.indexOf('\n}') + 2);
}
let cached;
const ctx = vm.createContext({
  Intl, Date, Number, Set, getWrestlingText: value => value == null ? '' : String(value),
  getHallOfChampionsPeopleArchiveRows: value => value.data || value,
  getHallOfChampionsPeopleArchiveDisplayName: record => record.name,
  getHallOfChampionsPeopleArchiveRouteId: record => record.routeId || record.slug,
  getHallOfChampionsPeopleArchiveInitial: value => value[0],
  getWrestlingPersonAliases: record => record.aliases || [],
  getHallOfChampionsPeopleArchiveCategory: record => record.category || '',
  formatHallOfChampionsPeopleArchiveCategory: value => value || '',
  getHallOfChampionsPeopleArchiveTeam: record => record.teams?.[0] || '',
  getHallOfChampionsPeopleArchivePortraitUrl: () => '', getHallOfChampionsPeopleArchiveUrlValue: () => '',
  getHallOfChampionsPeopleArchiveStorage: () => ({ setItem: (_key, value) => { cached = JSON.parse(value); } }),
  HALL_OF_CHAMPIONS_PEOPLE_ARCHIVE_CACHE_KEY: 'fixture',
  reportHallOfChampionsPeopleArchiveRecordIssue: (_message, error) => { throw error; }
});
vm.runInContext(['getWrestlingPersonPhotoCountState', 'getHallOfChampionsPeopleArchivePhotoCount',
  'formatHallOfChampionsArchiveRecordPhotoCount', 'getWrestlingPersonDossierPrototypePhotoCount',
  'normalizeHallOfChampionsPeopleArchiveDiscoveredTeam', 'normalizeHallOfChampionsPeopleArchiveRecords',
  'normalizeHallOfChampionsPeopleArchiveCachedRecords', 'writeHallOfChampionsPeopleArchiveCache'].map(fn).join('\n'), ctx);

const base = { id: 61, slug: 'alec-price', name: 'Alec Price', teams: ['Bustah and the Brain'] };
for (const [label, fields, expected] of [
  ['complete positive', { photo_count: 1234, photo_count_status: 'complete', photo_count_complete: true, photo_count_source: 'postgres_verified' }, '1,234'],
  ['verified zero', { photo_count: 0, photo_count_status: 'complete', photo_count_complete: true, photo_count_source: 'postgres_verified' }, '0'],
  ['partial positive', { photo_count: 0, photo_count_known: 1234, photo_count_known_status: 'partial', photo_count_status: 'partial', photo_count_source: 'postgres_partial' }, '1,234'],
  ['partial zero', { photo_count: 0, photo_count_known: 0, photo_count_known_status: 'partial', photo_count_status: 'partial' }, '\u2014'],
  ['unknown zero', { photo_count: 0, photo_count_status: 'unavailable', photo_count_source: 'none' }, '\u2014'],
  ['legacy zero without verification', { photo_count: 0 }, '\u2014'],
  ['contradictory incomplete state', { photo_count: 7, photo_count_status: 'complete', photo_count_complete: false }, '\u2014'],
  ['blank is not verified zero', { photo_count: ' ', photo_count_status: 'complete' }, '\u2014'],
  ['last-known-good separate from current subset', { photo_count: 900, photo_count_known: 120, photo_count_known_status: 'partial', photo_count_status: 'stale', photo_count_source: 'postgres_verified' }, '120'],
  ['invalidated subset', { photo_count: 900, photo_count_known: null, photo_count_known_status: 'stale', photo_count_status: 'stale' }, '\u2014'],
  ['legacy positive', { photo_count: 77 }, '77']
]) {
  test(`B5.2n ${label}: directory, team, dossier and cached display agree`, () => {
    const raw = { ...base, ...fields };
    assert.equal(ctx.getWrestlingPersonDossierPrototypePhotoCount(raw), expected);
    for (const payload of [{ data: [raw] }, { data: [raw], team: base.teams[0] }]) {
      const records = ctx.normalizeHallOfChampionsPeopleArchiveRecords(payload);
      assert.equal(records.length, 1);
      ctx.writeHallOfChampionsPeopleArchiveCache(records);
      const restored = ctx.normalizeHallOfChampionsPeopleArchiveCachedRecords(cached.records);
      for (const row of [records[0], restored[0]]) {
        assert.equal(row.photoCountPartial, fields.photo_count_known_status === 'partial' && fields.photo_count_known > 0);
        assert.equal(ctx.getWrestlingPersonDossierPrototypePhotoCount(row), expected);
        assert.equal(ctx.formatHallOfChampionsArchiveRecordPhotoCount(row.photoCount),
          expected === '\u2014' ? expected : `${expected} Photos`);
      }
    }
  });
}

test('both directory row renderers use the same photo-count formatter', () => {
  assert.equal((source.match(/formatHallOfChampionsArchiveRecordPhotoCount\(record\?\.photoCount\)/g) || []).length, 2);
  assert.match(source, /setWrestlingPersonDossierPrototypeStatusItem\(workspace, "photos", getWrestlingPersonDossierPrototypePhotoCount\(record\)\)/);
});
