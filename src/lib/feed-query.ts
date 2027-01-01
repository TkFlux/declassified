/**
 * Feed assembly: filtering, sorting, collection grouping, agency facets and
 * "latest drops" buckets. Pure functions over record rows, no I/O.
 */
import type { RecordRow } from './types';
import { groupRecords, partInfo, type PartInfo } from './collections';

export const FEED_TZ = 'America/Chicago';

export type FeedSort = 'published' | 'added';

export type FeedQuery = {
  q?: string;
  agency?: string;
  download?: 'all' | 'available' | 'page-only';
  sort?: FeedSort;
  /** Inclusive YYYY-MM-DD bounds on the published date (falls back to collected). */
  from?: string;
  to?: string;
  /** Refresh bucket (YYYY-MM-DD, Central time) the record was first seen in. */
  drop?: string;
  /** Group multi-part files into collections (default true). */
  group?: boolean;
  limit?: number;
  offset?: number;
};

export type FeedRecord = {
  id: string;
  title: string;
  summary: string;
  agency: string;
  source: string;
  source_url: string;
  download_url: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  collected_at: string;
  first_seen?: string;
};

export type FeedPart = FeedRecord & { part: PartInfo };

export type FeedItem =
  | { kind: 'record'; key: string; record: FeedRecord }
  | {
      kind: 'collection';
      key: string;
      title: string;
      agency: string;
      partCount: number;
      publishedFrom: string | null;
      publishedTo: string | null;
      addedLatest: string | null;
      thumbnail_url: string | null;
      downloadCount: number;
      /** Parts that match the active filters (equals partCount unless filters narrowed them). */
      matchingCount: number;
      parts: FeedPart[];
    };

export type DropBucket = {
  date: string;
  count: number;
  agencies: Record<string, number>;
};

const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: FEED_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar day (YYYY-MM-DD) in Central time for an ISO timestamp. */
export function centralDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const m = iso.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  }
  return dayFmt.format(d);
}

export function addedAt(r: Pick<RecordRow, 'first_seen' | 'collected_at'>): string {
  return r.first_seen || r.collected_at || '';
}

/**
 * Date used for "newest published". Records without a published date (some CIA,
 * NARA and NDC pages) fall back to when they were first archived, not
 * collected_at, which crawls refresh and which would float them to the top.
 */
export function publishedAt(r: Pick<RecordRow, 'published_at' | 'collected_at' | 'first_seen'>): string {
  return r.published_at || r.first_seen || r.collected_at || '';
}

export function toFeedRecord(r: RecordRow): FeedRecord {
  const out: FeedRecord = {
    id: r.id,
    title: r.title,
    summary: r.summary,
    agency: r.agency,
    source: r.source,
    source_url: r.source_url,
    download_url: r.download_url ?? null,
    thumbnail_url: r.thumbnail_url ?? null,
    published_at: r.published_at ?? null,
    collected_at: r.collected_at,
  };
  if (r.first_seen) out.first_seen = r.first_seen;
  return out;
}

function textMatch(row: RecordRow, q: string): boolean {
  const needle = q.toLowerCase().trim();
  if (!needle) return true;
  const hay = `${row.title} ${row.summary} ${row.agency} ${row.source} ${row.source_url} ${row.download_url || ''}`.toLowerCase();
  if (hay.includes(needle)) return true;
  const terms = needle.split(/\s+/).filter(Boolean);
  return terms.length > 0 && terms.every((t) => hay.includes(t));
}

function isDay(s: string | undefined): s is string {
  return Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s));
}

/** Filters other than agency, so agency chip counts reflect the rest of the query. */
function matchesExceptAgency(row: RecordRow, f: FeedQuery): boolean {
  if (f.q && !textMatch(row, f.q)) return false;
  if (f.download === 'available' && !row.download_url) return false;
  if (f.download === 'page-only' && row.download_url) return false;
  if (isDay(f.from) || isDay(f.to)) {
    const day = centralDay(publishedAt(row));
    if (!day) return false;
    if (isDay(f.from) && day < f.from) return false;
    if (isDay(f.to) && day > f.to) return false;
  }
  if (isDay(f.drop) && centralDay(addedAt(row)) !== f.drop) return false;
  return true;
}

function agencyMatch(row: RecordRow, agency?: string): boolean {
  if (!agency || agency === 'all') return true;
  return row.agency.toUpperCase() === agency.toUpperCase();
}

function sortKey(r: RecordRow, sort: FeedSort): string {
  return sort === 'added' ? addedAt(r) : publishedAt(r);
}

export function buildDrops(rows: RecordRow[], max = 12): DropBucket[] {
  const map = new Map<string, DropBucket>();
  for (const r of rows) {
    const day = centralDay(addedAt(r));
    if (!day) continue;
    let b = map.get(day);
    if (!b) {
      b = { date: day, count: 0, agencies: {} };
      map.set(day, b);
    }
    b.count++;
    b.agencies[r.agency] = (b.agencies[r.agency] || 0) + 1;
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, max);
}

export type FeedResult = {
  items: FeedItem[];
  /** Number of cards (collections count once) matching the query. */
  total: number;
  /** Number of individual records matching the query. */
  recordTotal: number;
  limit: number;
  offset: number;
  agencyCounts: Record<string, number>;
  agencyTotal: number;
  drops: DropBucket[];
  collectionCount: number;
};

export function buildFeed(all: RecordRow[], query: FeedQuery = {}): FeedResult {
  const sort: FeedSort = query.sort === 'added' ? 'added' : 'published';
  const limit = Math.min(Math.max(query.limit ?? 24, 1), 60);
  const offset = Math.max(query.offset ?? 0, 0);
  const group = query.group !== false;

  const base = all.filter((r) => matchesExceptAgency(r, query));
  const agencyCounts: Record<string, number> = {};
  for (const r of base) agencyCounts[r.agency] = (agencyCounts[r.agency] || 0) + 1;
  const matched = base.filter((r) => agencyMatch(r, query.agency));
  const matchedIds = new Set(matched.map((r) => r.id));

  // Group over the full archive so a collection keeps all its parts even when a
  // filter only matches some of them; then keep groups with at least one match.
  const groups = group ? groupRecords(all) : all.map((r) => ({ kind: 'record' as const, key: `id:${r.id}`, record: r }));

  type Scored = { item: FeedItem; sort: string; added: string };
  const scored: Scored[] = [];
  let collectionCount = 0;

  for (const g of groups) {
    if (g.kind === 'record') {
      if (!matchedIds.has(g.record.id)) continue;
      scored.push({
        item: { kind: 'record', key: g.key, record: toFeedRecord(g.record) },
        sort: sortKey(g.record, sort),
        added: addedAt(g.record),
      });
      continue;
    }
    const matching = g.records.filter((r) => matchedIds.has(r.id));
    if (!matching.length) continue;
    collectionCount++;
    const pubs = g.records.map((r) => r.published_at).filter((d): d is string => Boolean(d)).sort();
    const added = g.records.map(addedAt).sort();
    const thumb = g.records.find((r) => r.thumbnail_url)?.thumbnail_url ?? null;
    const bestSort = g.records.map((r) => sortKey(r, sort)).sort().pop() || '';
    scored.push({
      item: {
        kind: 'collection',
        key: g.key,
        title: g.title,
        agency: g.agency,
        partCount: g.records.length,
        publishedFrom: pubs[0] ?? null,
        publishedTo: pubs[pubs.length - 1] ?? null,
        addedLatest: added[added.length - 1] ?? null,
        thumbnail_url: thumb,
        downloadCount: g.records.filter((r) => r.download_url).length,
        matchingCount: matching.length,
        parts: g.records.map((r) => ({ ...toFeedRecord(r), part: partInfo(r) })),
      },
      sort: bestSort,
      added: added[added.length - 1] || '',
    });
  }

  scored.sort((a, b) => b.sort.localeCompare(a.sort) || b.added.localeCompare(a.added) || a.item.key.localeCompare(b.item.key));

  return {
    items: scored.slice(offset, offset + limit).map((s) => s.item),
    total: scored.length,
    recordTotal: matched.length,
    limit,
    offset,
    agencyCounts,
    agencyTotal: base.length,
    drops: buildDrops(all),
    collectionCount,
  };
}
