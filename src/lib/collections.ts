/**
 * Collection grouping for multi-part releases.
 *
 * FBI Vault multi-part files live under one folder per subject, e.g.
 *   https://vault.fbi.gov/operation-vulgar-betrayal/operation-vulgar-betrayal-part-03/view
 * so the folder is the primary grouping key. Records outside the Vault fall back
 * to a normalized title (part / section / volume markers removed), and only when
 * the title itself carries a part marker.
 *
 * Pure functions, no I/O, safe for client and server.
 */

export type GroupableRecord = {
  id: string;
  title: string;
  agency: string;
  source_url: string;
  published_at: string | null;
  collected_at?: string;
  first_seen?: string;
};

export type PartInfo = {
  /** Numeric part / section number when one can be read from the URL or title. */
  number: number | null;
  /** Sub-number for slugs like part-40-1. */
  sub: number | null;
  final: boolean;
  /** Human label, e.g. "Part 3", "Section 4 (final)", "Final", "Main page". */
  label: string;
  kind: 'part' | 'section' | 'volume' | 'final' | 'main' | 'other';
};

export type CollectionGroup<T extends GroupableRecord> = {
  kind: 'collection';
  key: string;
  title: string;
  agency: string;
  records: T[];
};

export type SingleGroup<T extends GroupableRecord> = {
  kind: 'record';
  key: string;
  record: T;
};

export type Group<T extends GroupableRecord> = CollectionGroup<T> | SingleGroup<T>;

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** FBI Vault folder slug (first path segment) when the URL points inside a folder. */
export function fbiVaultFolder(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/(^|\.)vault\.fbi\.gov$/i.test(u.hostname)) return null;
  const segs = u.pathname.split('/').filter(Boolean);
  // Top-level pages such as /solo or /vault are not subject folders.
  if (segs.length < 2) return null;
  return safeDecode(segs[0]).toLowerCase();
}

/** Last meaningful path segment of an FBI Vault URL (skips view / at_download / file). */
export function fbiVaultLeaf(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return '';
  }
  const segs = u.pathname
    .split('/')
    .filter(Boolean)
    .map((s) => safeDecode(s))
    .filter((s) => !/^(view|at_download|file)$/i.test(s));
  return (segs[segs.length - 1] || '').replace(/\.pdf$/i, '');
}

const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };

export function romanToInt(s: string): number | null {
  const t = s.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(t)) return null;
  let total = 0;
  for (let i = 0; i < t.length; i++) {
    const cur = ROMAN[t[i]];
    const next = ROMAN[t[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total || null;
}

const MARKER = /(^|[\s_\-,.(])(part|section|vol|volume|pt)[\s_\-.]*(\d+)(?:[-_.](\d+))?(?=$|[\s_\-,.)]|[a-z])/i;
const ROMAN_MARKER = /(^|[\s_\-,.(])(part|vol|volume)[\s_\-.]+([ivxlcdm]+)(?=$|[\s_\-,.)])/i;

function parseMarker(text: string): { kind: PartInfo['kind']; number: number; sub: number | null } | null {
  const m = text.match(MARKER);
  if (m) {
    const word = m[2].toLowerCase();
    const kind = word === 'section' ? 'section' : word === 'vol' || word === 'volume' ? 'volume' : 'part';
    // A trailing "-1" is a sub-part (part-40-1); "_1965" is a year, not a sub-part.
    const sub = m[4] && Number(m[4]) < 100 ? Number(m[4]) : null;
    return { kind, number: Number(m[3]), sub };
  }
  const r = text.match(ROMAN_MARKER);
  if (r) {
    const n = romanToInt(r[3]);
    if (n) {
      const word = r[2].toLowerCase();
      return { kind: word === 'part' ? 'part' : 'volume', number: n, sub: null };
    }
  }
  return null;
}

/** Work out the part label for a record from its URL slug, falling back to its title. */
export function partInfo(record: Pick<GroupableRecord, 'title' | 'source_url'>): PartInfo {
  const leaf = fbiVaultLeaf(record.source_url);
  const folder = fbiVaultFolder(record.source_url);
  const candidates = [leaf, record.title].filter(Boolean);
  let marker: ReturnType<typeof parseMarker> = null;
  for (const c of candidates) {
    marker = parseMarker(c.replace(/\.pdf$/i, ''));
    if (marker) break;
  }
  const final = candidates.some((c) => /(^|[\s_\-.])final($|[\s_\-.])/i.test(c));
  if (marker) {
    const word = marker.kind === 'section' ? 'Section' : marker.kind === 'volume' ? 'Volume' : 'Part';
    const num = marker.sub !== null ? `${marker.number}.${marker.sub}` : String(marker.number);
    return {
      number: marker.number,
      sub: marker.sub,
      final,
      kind: marker.kind,
      label: `${word} ${num}${final ? ' (final)' : ''}`,
    };
  }
  if (final) return { number: null, sub: null, final: true, kind: 'final', label: 'Final' };
  if (folder && leaf && leaf.toLowerCase() === folder) {
    return { number: null, sub: null, final: false, kind: 'main', label: 'Main page' };
  }
  if (!folder) {
    const id = record.title.match(/^\s*([A-Za-z]{2,6}-UAP-[A-Za-z]{0,3}\d+[A-Za-z]?)\s*,/);
    return { number: null, sub: null, final: false, kind: 'other', label: id ? id[1].toUpperCase() : record.title };
  }
  const pretty = leaf ? leaf.replace(/[-_]+/g, ' ').trim() : record.title;
  return { number: null, sub: null, final: false, kind: 'other', label: pretty || record.title };
}

/** Title with part / section / volume / final markers removed, lowercased. */
export function normalizeTitle(title: string): { base: string; hadMarker: boolean } {
  let t = title.toLowerCase();
  const before = t;
  // Drop a leading catalog ID such as "DOW-UAP-PR171," so sibling parts share a base.
  t = t.replace(/^\s*[a-z]{2,6}-uap-[a-z]{0,3}\d+[a-z]?\s*,\s*/i, '');
  t = t.replace(/[,\s(\-]*\b(part|section|vol\.?|volume|pt\.?)\s*(\d+|[ivxlcdm]+)\b(\s*\(final\))?/gi, ' ');
  t = t.replace(/[,\s(\-]*\(?\bfinal\b\)?/gi, ' ');
  t = t.replace(/[^a-z0-9]+/g, ' ').trim();
  const hadMarker =
    /[,\s(\-]*\b(part|section|vol\.?|volume|pt\.?)\s*(\d+|[ivxlcdm]+)\b/i.test(before) ||
    /\bfinal\b/i.test(before);
  return { base: t, hadMarker };
}

/** Grouping key for a record, or null when it should stay a single card. */
export function groupKey(record: GroupableRecord): string | null {
  const folder = fbiVaultFolder(record.source_url);
  if (folder) return `fbi:${folder}`;
  if (/vault\.fbi\.gov/i.test(record.source_url)) return null;
  const { base, hadMarker } = normalizeTitle(record.title);
  if (!hadMarker || base.length < 4) return null;
  return `title:${record.agency.toLowerCase()}:${base}`;
}

function partSortValue(p: PartInfo): [number, number, number] {
  if (p.kind === 'main') return [0, 0, 0];
  if (p.number !== null) return [1, p.number, p.sub ?? 0];
  if (p.kind === 'final') return [3, 0, 0];
  return [2, 0, 0];
}

/** Parts in reading order: main page, then part numbers ascending, then final. */
export function sortParts<T extends GroupableRecord>(records: T[]): T[] {
  return [...records].sort((a, b) => {
    const pa = partSortValue(partInfo(a));
    const pb = partSortValue(partInfo(b));
    for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
    const da = a.published_at || a.collected_at || '';
    const db = b.published_at || b.collected_at || '';
    return da.localeCompare(db) || a.id.localeCompare(b.id);
  });
}

function pickTitle<T extends GroupableRecord>(records: T[]): string {
  // Prefer a title without "FBI Vault:" prefixes; otherwise the most common title.
  const counts = new Map<string, number>();
  for (const r of records) counts.set(r.title, (counts.get(r.title) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Group records into collections and singles. A collection needs 2+ records.
 * Output order follows the first appearance of each group in the input.
 */
export function groupRecords<T extends GroupableRecord>(records: T[]): Group<T>[] {
  const buckets = new Map<string, T[]>();
  for (const r of records) {
    const k = groupKey(r);
    if (!k) continue;
    const list = buckets.get(k);
    if (list) list.push(r);
    else buckets.set(k, [r]);
  }
  const out: Group<T>[] = [];
  const emitted = new Set<string>();
  for (const r of records) {
    const k = groupKey(r);
    const members = k ? buckets.get(k) : undefined;
    if (k && members && members.length >= 2) {
      if (emitted.has(k)) continue;
      emitted.add(k);
      out.push({
        kind: 'collection',
        key: k,
        title: pickTitle(members),
        agency: members[0].agency,
        records: sortParts(members),
      });
    } else {
      out.push({ kind: 'record', key: `id:${r.id}`, record: r });
    }
  }
  return out;
}
