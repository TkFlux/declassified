import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fbiVaultFolder,
  groupKey,
  groupRecords,
  normalizeTitle,
  partInfo,
  romanToInt,
} from '../src/lib/collections';
import { buildFeed, buildDrops, centralDay } from '../src/lib/feed-query';
import type { RecordRow } from '../src/lib/types';

function rec(p: Partial<RecordRow> & { id: string; source_url: string }): RecordRow {
  return {
    title: 'Untitled',
    summary: '',
    agency: 'FBI',
    source: 'fbi-vault',
    download_url: null,
    thumbnail_url: null,
    published_at: '2026-12-01T18:00:00.000Z',
    collected_at: '2026-12-01T18:00:00.000Z',
    raw_meta: null,
    ...p,
  } as RecordRow;
}

const vb = (n: number, extra = '') =>
  rec({
    id: `vb${n}${extra}`,
    title: 'Operation Vulgar Betrayal',
    source_url: `https://vault.fbi.gov/operation-vulgar-betrayal/operation-vulgar-betrayal-part-${n}${extra}/view`,
    published_at: `2026-12-${String(10 + (n % 15)).padStart(2, '0')}T18:00:00.000Z`,
    first_seen: '2026-12-24T15:15:33.947Z',
  });

test('fbiVaultFolder reads the subject folder only for nested Vault URLs', () => {
  assert.equal(
    fbiVaultFolder('https://vault.fbi.gov/operation-vulgar-betrayal/operation-vulgar-betrayal-part-16.pdf/view'),
    'operation-vulgar-betrayal'
  );
  assert.equal(fbiVaultFolder('https://vault.fbi.gov/solo'), null);
  assert.equal(fbiVaultFolder('https://www.war.gov/medialink/ufo/x.pdf'), null);
});

test('part labels: part numbers, sub-parts, sections, final, main page', () => {
  assert.equal(partInfo(vb(3)).label, 'Part 3');
  assert.equal(
    partInfo(rec({ id: 'a', source_url: 'https://vault.fbi.gov/operation-vulgar-betrayal/operation-vulgar-betrayal-part-16.pdf/view' })).label,
    'Part 16'
  );
  assert.equal(
    partInfo(rec({ id: 'b', source_url: 'https://vault.fbi.gov/veterans-of-the-abraham-lincoln-brigade/veterans-of-the-abraham-lincoln-brigade-part-40-1/view' })).label,
    'Part 40.1'
  );
  assert.equal(
    partInfo(rec({ id: 'c', source_url: 'https://vault.fbi.gov/veterans-of-the-abraham-lincoln-brigade/veterans-of-the-abraham-lincoln-brigade-part-42-final/view' })).label,
    'Part 42 (final)'
  );
  assert.equal(
    partInfo(rec({ id: 'd', source_url: 'https://vault.fbi.gov/frank-palermo/frank-palermo-section-04-final/view' })).label,
    'Section 4 (final)'
  );
  assert.equal(
    partInfo(rec({ id: 'e', source_url: 'https://vault.fbi.gov/nicholas-berg/nicholas-berg-final/view' })).label,
    'Final'
  );
  assert.equal(
    partInfo(rec({ id: 'f', source_url: 'https://vault.fbi.gov/paul-vario/paul-vario/view' })).label,
    'Main page'
  );
  assert.equal(
    partInfo(rec({ id: 'g', source_url: 'https://vault.fbi.gov/Waco-Branch-Davidian-Compound-Audio/Waco-Branch-Davidian-Compound-Audio-Part-18/view' })).label,
    'Part 18'
  );
  // A year after the part number is not a sub-part.
  assert.equal(
    partInfo(
      rec({
        id: 'h',
        agency: 'PURSUE',
        title: 'NASA-UAP-D016, Preliminary Gemini 4 Crew Debriefing, Part I, 1965',
        source_url: 'https://www.war.gov/medialink/ufo/061226/release_03/documents/NASA-UAP-D016_Preliminary-Gemini-4-Crew-Debriefing_Part1_1965.pdf',
      })
    ).label,
    'Part 1'
  );
  assert.equal(romanToInt('II'), 2);
  assert.equal(romanToInt('IV'), 4);
});

test('multi-part FBI files group into one collection ordered by part number', () => {
  const rows = [vb(16, '.pdf'), vb(2), vb(10), vb(1), rec({ id: 'solo', title: 'Solo file', source_url: 'https://vault.fbi.gov/solo-file/solo-file-part-01/view' })];
  const groups = groupRecords(rows);
  assert.equal(groups.length, 2);
  const c = groups[0];
  assert.equal(c.kind, 'collection');
  if (c.kind !== 'collection') return;
  assert.equal(c.title, 'Operation Vulgar Betrayal');
  assert.deepEqual(c.records.map((r) => partInfo(r).label), ['Part 1', 'Part 2', 'Part 10', 'Part 16']);
  assert.equal(groups[1].kind, 'record');
});

test('normalized titles group non-Vault parts, but look-alike titles without part markers stay separate', () => {
  const a = rec({ id: 'p1', agency: 'PURSUE', title: 'DOW-UAP-PR171, General Samford Press Conference, Part 1, Washington, D.C., 1952', source_url: 'https://www.war.gov/a1.pdf' });
  const b = rec({ id: 'p2', agency: 'PURSUE', title: 'DOW-UAP-PR172, General Samford Press Conference, Part 2, Washington, D.C., 1952', source_url: 'https://www.war.gov/a2.pdf' });
  assert.equal(groupKey(a), groupKey(b));
  const s1 = rec({ id: 's1', agency: 'PURSUE', title: 'FAA-UAP-D002, SkyWatch Incident Report, Atlantic Ocean, 2016', source_url: 'https://www.war.gov/s1.pdf' });
  const s2 = rec({ id: 's2', agency: 'PURSUE', title: 'FAA-UAP-D003, SkyWatch Incident Report, Atlantic Ocean, 2016', source_url: 'https://www.war.gov/s2.pdf' });
  assert.equal(groupKey(s1), null);
  assert.equal(normalizeTitle(s2.title).hadMarker, false);
  const groups = groupRecords([a, s1, b, s2]);
  assert.equal(groups.filter((g) => g.kind === 'collection').length, 1);
  assert.equal(groups.length, 3);
});

test('feed groups collections, counts files, and paginates cards', () => {
  const rows: RecordRow[] = [];
  for (let i = 1; i <= 16; i++) rows.push(vb(i));
  rows.push(rec({ id: 'x', title: 'Other', source_url: 'https://vault.fbi.gov/other/other-final/view', published_at: '2026-12-30T18:00:00.000Z' }));
  const feed = buildFeed(rows, { limit: 10 });
  assert.equal(feed.total, 2);
  assert.equal(feed.recordTotal, 17);
  const c = feed.items.find((i) => i.kind === 'collection');
  assert.ok(c && c.kind === 'collection');
  if (c && c.kind === 'collection') {
    assert.equal(c.partCount, 16);
    assert.equal(c.parts[0].part.label, 'Part 1');
  }
  assert.equal(feed.items[0].kind, 'record');
  const flat = buildFeed(rows, { group: false });
  assert.equal(flat.total, 17);
});

test('feed search keeps a whole collection when one part matches, and agency counts ignore the agency filter', () => {
  const rows = [vb(1), vb(2), rec({ id: 'c1', agency: 'CIA', title: 'Aquiline', source_url: 'https://www.cia.gov/readingroom/collection/aquiline' })];
  const feed = buildFeed(rows, { q: 'vulgar betrayal part-2' });
  assert.equal(feed.recordTotal, 1);
  assert.equal(feed.items.length, 1);
  const c = feed.items[0];
  if (c.kind === 'collection') {
    assert.equal(c.partCount, 2);
    assert.equal(c.matchingCount, 1);
  } else assert.fail('expected collection');
  const cia = buildFeed(rows, { agency: 'CIA' });
  assert.equal(cia.recordTotal, 1);
  assert.equal(cia.agencyCounts.FBI, 2);
  assert.equal(cia.agencyTotal, 3);
});

test('drops bucket by Central-time day of first_seen and can filter the feed', () => {
  assert.equal(centralDay('2026-09-09T03:30:19.000Z'), '2026-09-08');
  const rows = [
    { ...vb(1), first_seen: '2026-12-24T15:15:33.947Z' },
    rec({ id: 'old', title: 'Old', source_url: 'https://vault.fbi.gov/old/old-part-01/view', first_seen: '2026-12-21T15:00:00.000Z' }),
  ];
  const drops = buildDrops(rows);
  assert.deepEqual(drops.map((d) => [d.date, d.count]), [['2026-12-24', 1], ['2026-12-21', 1]]);
  const feed = buildFeed(rows, { drop: '2026-12-21' });
  assert.equal(feed.recordTotal, 1);
});

test('sort by newest added uses first_seen, and date range filters on published day', () => {
  const a = rec({ id: 'a', title: 'A', source_url: 'https://vault.fbi.gov/a/a-part-01/view', published_at: '2026-01-01T18:00:00.000Z', first_seen: '2026-12-24T15:00:00.000Z' });
  const b = rec({ id: 'b', title: 'B', source_url: 'https://vault.fbi.gov/b/b-part-01/view', published_at: '2026-12-01T18:00:00.000Z', first_seen: '2026-10-01T15:00:00.000Z' });
  const pub = buildFeed([a, b], {});
  assert.equal(pub.items[0].kind === 'record' && pub.items[0].record.id, 'b');
  const added = buildFeed([a, b], { sort: 'added' });
  assert.equal(added.items[0].kind === 'record' && added.items[0].record.id, 'a');
  const range = buildFeed([a, b], { from: '2026-11-01', to: '2026-12-31' });
  assert.equal(range.recordTotal, 1);
});
