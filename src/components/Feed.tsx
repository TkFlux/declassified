'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RecordCard } from './RecordCard';
import { CollectionCard } from './CollectionCard';
import { formatDay } from './format';
import type { DropBucket, FeedItem } from '@/lib/feed-query';

type FeedResponse = {
  items: FeedItem[];
  total: number;
  recordTotal: number;
  limit: number;
  offset: number;
  agencyCounts: Record<string, number>;
  agencyTotal: number;
  drops: DropBucket[];
  collectionCount: number;
  archiveTotal: number;
  readOnly?: boolean;
  error?: string;
};

type Filters = {
  q: string;
  agency: string;
  sort: 'published' | 'added';
  from: string;
  to: string;
  drop: string;
  download: 'all' | 'available' | 'page-only';
  group: boolean;
};

const DEFAULTS: Filters = {
  q: '',
  agency: 'all',
  sort: 'published',
  from: '',
  to: '',
  drop: '',
  download: 'all',
  group: true,
};

const AGENCY_ORDER = ['FBI', 'PURSUE', 'NDC', 'CIA', 'NARA'];

function readFilters(search: string): Filters {
  const sp = new URLSearchParams(search);
  const sort = sp.get('sort') === 'added' ? 'added' : 'published';
  const dl = sp.get('download');
  return {
    q: sp.get('q') || '',
    agency: sp.get('agency') || 'all',
    sort,
    from: sp.get('from') || '',
    to: sp.get('to') || '',
    drop: sp.get('drop') || '',
    download: dl === 'available' || dl === 'page-only' ? dl : 'all',
    group: sp.get('group') !== '0',
  };
}

function toParams(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set('q', f.q.trim());
  if (f.agency !== 'all') sp.set('agency', f.agency);
  if (f.sort !== 'published') sp.set('sort', f.sort);
  if (f.from) sp.set('from', f.from);
  if (f.to) sp.set('to', f.to);
  if (f.drop) sp.set('drop', f.drop);
  if (f.download !== 'all') sp.set('download', f.download);
  if (!f.group) sp.set('group', '0');
  return sp;
}

function agencyLabel(a: string): string {
  return a === 'PURSUE' ? 'PURSUE' : a;
}

const PAGE = 24;

export function Feed() {
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [searchText, setSearchText] = useState('');
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<FeedResponse | null>(null);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const reqId = useRef(0);

  // Read filters from the URL on first load and on back/forward navigation.
  useEffect(() => {
    const apply = () => {
      const f = readFilters(window.location.search);
      setFilters(f);
      setSearchText(f.q);
      if (f.from || f.to || f.download !== 'all' || !f.group) setMoreOpen(true);
    };
    apply();
    setReady(true);
    window.addEventListener('popstate', apply);
    return () => window.removeEventListener('popstate', apply);
  }, []);

  const update = useCallback((patch: Partial<Filters>) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      const qs = toParams(next).toString();
      const url = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', url);
      return next;
    });
  }, []);

  // Debounce typing into the search box before it hits the URL and the API.
  useEffect(() => {
    if (!ready || searchText === filters.q) return;
    const t = setTimeout(() => update({ q: searchText }), 300);
    return () => clearTimeout(t);
  }, [searchText, filters.q, ready, update]);

  const fetchPage = useCallback(
    async (f: Filters, offset: number, append: boolean) => {
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      try {
        const sp = toParams(f);
        sp.set('limit', String(PAGE));
        sp.set('offset', String(offset));
        const res = await fetch(`/api/feed?${sp}`);
        const json = (await res.json()) as FeedResponse;
        if (!res.ok) throw new Error(json.error || 'Failed to load');
        if (id !== reqId.current) return;
        setData(json);
        setItems((prev) => (append ? [...prev, ...json.items] : json.items));
      } catch (e) {
        if (id === reqId.current) setError((e as Error).message);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!ready) return;
    void fetchPage(filters, 0, false);
  }, [filters, ready, fetchPage]);

  const agencies = useMemo(() => {
    const counts = data?.agencyCounts || {};
    const keys = new Set([...AGENCY_ORDER, ...Object.keys(counts)]);
    return [...keys]
      .filter((k) => counts[k] || AGENCY_ORDER.includes(k) || k === filters.agency)
      .sort((a, b) => {
        const ia = AGENCY_ORDER.indexOf(a);
        const ib = AGENCY_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
      });
  }, [data, filters.agency]);

  const active =
    Boolean(filters.q.trim()) ||
    filters.agency !== 'all' ||
    filters.sort !== 'published' ||
    Boolean(filters.from || filters.to || filters.drop) ||
    filters.download !== 'all' ||
    !filters.group;

  const drops = data?.drops || [];
  const shownDrops = drops.slice(0, 8);
  const hasMore = data ? items.length < data.total : false;
  const readOnly = data?.readOnly ?? true;

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
      on
        ? 'border-navy bg-navy text-paper-50'
        : 'border-rule-strong bg-paper-50 text-navy hover:border-navy'
    }`;

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="px-1 pt-1 sm:pt-2">
        <p className="stamp text-navy-500">Declassified and public release records</p>
        <h1 className="mt-1 font-display text-2xl font-bold leading-tight text-navy sm:text-4xl">
          The public release feed
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4b5260] sm:text-base">
          Newly posted files from the FBI Vault, the Department of War PURSUE releases,
          the CIA Reading Room, the National Archives and the National Declassification
          Center, checked every Monday and Thursday.
          {data ? ` ${data.archiveTotal.toLocaleString('en-US')} records in the archive.` : ''}
        </p>
      </section>

      <section id="latest" className="scroll-mt-24 rounded-lg border border-rule bg-paper-50 p-3 shadow-card sm:p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy">Latest drops</h2>
          {filters.drop && (
            <button
              type="button"
              onClick={() => update({ drop: '' })}
              className="inline-flex min-h-[36px] items-center px-1 text-xs font-semibold text-navy underline"
            >
              Show all dates
            </button>
          )}
        </div>
        <div className="rule-double my-2 opacity-70" aria-hidden />
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-8">
          {shownDrops.length === 0 && (
            <div className="h-[74px] w-full animate-pulse rounded-md bg-paper-200 sm:col-span-4" />
          )}
          {shownDrops.map((d, i) => {
            const on = filters.drop === d.date;
            const agenciesText = Object.entries(d.agencies)
              .sort((a, b) => b[1] - a[1])
              .map(([a, n]) => `${a} ${n}`)
              .join(', ');
            return (
              <button
                key={d.date}
                type="button"
                aria-pressed={on}
                onClick={() => update({ drop: on ? '' : d.date, sort: on ? filters.sort : 'added' })}
                className={`flex min-h-[74px] w-[132px] shrink-0 flex-col items-start rounded-md border px-3 py-2 text-left transition sm:w-auto ${
                  on ? 'border-navy bg-navy text-paper-50' : 'border-rule bg-paper-100 hover:border-navy'
                }`}
              >
                <span className={`stamp text-[0.6rem] ${on ? 'text-paper-200' : 'text-navy-500'}`}>
                  {i === 0 ? 'Latest' : formatDay(d.date, true).split(',')[1]?.trim() || ''}
                </span>
                <span className={`font-display text-base font-bold ${on ? 'text-paper-50' : 'text-navy'}`}>
                  {formatDay(d.date)}
                </span>
                <span className={`text-xs ${on ? 'text-paper-200' : 'text-[#4b5260]'}`}>
                  {d.count} new {d.count === 1 ? 'file' : 'files'}
                </span>
                <span className={`mt-0.5 line-clamp-1 text-[0.65rem] ${on ? 'text-paper-300' : 'text-[#6b7180]'}`}>
                  {agenciesText}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-label="Filters"
        className="sticky top-[60px] z-30 -mx-3 border-y border-rule bg-paper-50/95 px-3 py-2 backdrop-blur sm:top-[76px] sm:mx-0 sm:rounded-lg sm:border sm:px-4 sm:py-3 sm:shadow-card"
      >
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search titles and summaries</span>
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search records"
              className="min-h-[44px] w-full rounded-md border border-rule-strong bg-white/70 px-3 py-2 text-base text-navy placeholder:text-[#8a8f99] sm:text-sm"
            />
          </label>
          <label className="shrink-0">
            <span className="sr-only">Sort</span>
            <select
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value === 'added' ? 'added' : 'published' })}
              className="min-h-[44px] rounded-md border border-rule-strong bg-white/70 px-2 py-2 text-sm text-navy"
            >
              <option value="published">Newest published</option>
              <option value="added">Newest added</option>
            </select>
          </label>
        </div>

        <div className="no-scrollbar -mx-3 mt-2 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            aria-pressed={filters.agency === 'all'}
            onClick={() => update({ agency: 'all' })}
            className={chip(filters.agency === 'all')}
          >
            All
            <span className="text-xs opacity-75">{data ? data.agencyTotal.toLocaleString('en-US') : ''}</span>
          </button>
          {agencies.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={filters.agency === a}
              onClick={() => update({ agency: filters.agency === a ? 'all' : a })}
              className={chip(filters.agency === a)}
            >
              {agencyLabel(a)}
              <span className="text-xs opacity-75">
                {data ? (data.agencyCounts[a] || 0).toLocaleString('en-US') : ''}
              </span>
            </button>
          ))}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={chip(moreOpen && Boolean(filters.from || filters.to || filters.download !== 'all' || !filters.group))}
          >
            More filters
          </button>
        </div>

        {moreOpen && (
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-rule pt-2 sm:grid-cols-4">
            <label className="text-xs font-medium text-[#4b5260]">
              Published from
              <input
                type="date"
                value={filters.from}
                onChange={(e) => update({ from: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-md border border-rule-strong bg-white/70 px-2 py-1.5 text-sm text-navy"
              />
            </label>
            <label className="text-xs font-medium text-[#4b5260]">
              Published to
              <input
                type="date"
                value={filters.to}
                onChange={(e) => update({ to: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-md border border-rule-strong bg-white/70 px-2 py-1.5 text-sm text-navy"
              />
            </label>
            <label className="text-xs font-medium text-[#4b5260]">
              Files
              <select
                value={filters.download}
                onChange={(e) =>
                  update({ download: e.target.value as Filters['download'] })
                }
                className="mt-1 min-h-[40px] w-full rounded-md border border-rule-strong bg-white/70 px-2 py-1.5 text-sm text-navy"
              >
                <option value="all">All records</option>
                <option value="available">Download available</option>
                <option value="page-only">Page only</option>
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm text-navy">
              <input
                type="checkbox"
                checked={filters.group}
                onChange={(e) => update({ group: e.target.checked })}
                className="h-5 w-5 accent-navy"
              />
              Group multi-part files
            </label>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5d6470]">
          <span>
            {!data && loading
              ? 'Loading…'
              : data
                ? `${data.total.toLocaleString('en-US')} ${filters.group ? (data.total === 1 ? 'card' : 'cards') : data.total === 1 ? 'record' : 'records'} · ${data.recordTotal.toLocaleString('en-US')} files`
                : ''}
          </span>
          {filters.drop && (
            <button
              type="button"
              onClick={() => update({ drop: '' })}
              className="inline-flex min-h-[36px] items-center rounded-full border border-navy/40 bg-navy-50 px-3 py-1 font-medium text-navy"
            >
              Added {formatDay(filters.drop, true)} ×
            </button>
          )}
          {active && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                update(DEFAULTS);
              }}
              className="inline-flex min-h-[36px] items-center px-1 font-semibold text-navy underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="rounded-md border border-stamp-red/40 bg-[#f8e8e4] px-3 py-2 text-sm text-stamp-red">
          {error}
        </div>
      )}

      <section className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) =>
          it.kind === 'collection' ? (
            <CollectionCard key={it.key} collection={it} />
          ) : (
            <RecordCard key={it.key} record={it.record} draftsEnabled={!readOnly} />
          )
        )}
        {loading && items.length === 0 &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-lg border border-rule bg-paper-200" />
          ))}
      </section>

      {!loading && data && items.length === 0 && (
        <p className="py-8 text-center text-[#5d6470]">No records match these filters.</p>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchPage(filters, items.length, true)}
            className="min-h-[44px] rounded-md border border-navy px-5 py-2 text-sm font-semibold text-navy hover:bg-navy hover:text-paper-50 disabled:opacity-50"
          >
            {loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}
