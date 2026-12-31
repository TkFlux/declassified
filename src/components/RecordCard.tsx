'use client';

import { useState } from 'react';
import { AgencyBadge } from './AgencyBadge';
import { DocPreview } from './DocPreview';
import { formatDate } from './format';
import type { FeedRecord } from '@/lib/feed-query';

export type RecordCardData = FeedRecord;

function pursueLabel(sourceUrl: string): string {
  if (/dvidshub\.net\/video\//.test(sourceUrl)) return 'PURSUE video';
  if (/dvidshub\.net\/audio\//.test(sourceUrl)) return 'PURSUE audio';
  return 'PURSUE record';
}

export function RecordCard({
  record,
  onDrafted,
  draftsEnabled = true,
  badge,
}: {
  record: RecordCardData;
  onDrafted?: () => void;
  draftsEnabled?: boolean;
  /** Optional small note, e.g. "Final" for a lone final part. */
  badge?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const isPursue = record.agency === 'PURSUE';
  const hasFile = Boolean(record.download_url);
  const official = record.download_url || record.source_url;

  async function draftForX() {
    if (!draftsEnabled) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId: record.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setMsg('Draft queued for approval');
      onDrafted?.();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-rule bg-paper-50 shadow-card transition hover:border-rule-strong">
      <DocPreview
        thumbnail={record.thumbnail_url}
        agency={record.agency}
        label={isPursue ? pursueLabel(record.source_url) : undefined}
      />
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <AgencyBadge agency={record.agency} />
          {badge && (
            <span className="stamp rounded-sm border border-rule-strong px-1.5 py-0.5 text-navy-600">
              {badge}
            </span>
          )}
          <span className="text-xs text-[#5d6470]">
            {record.published_at ? formatDate(record.published_at) : 'Date unknown'}
          </span>
        </div>
        <h2 className="font-display text-base font-bold leading-snug text-navy sm:text-lg">
          {record.title}
        </h2>
        <p className="line-clamp-2 text-sm text-[#4b5260]">{record.summary}</p>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <a
            href={official}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[40px] items-center rounded-md bg-navy px-3 py-2 text-xs font-semibold text-paper-50 hover:bg-navy-600"
          >
            {hasFile
              ? 'Official download'
              : /dvidshub\.net\/(video|audio)\//.test(record.source_url)
                ? 'Official media (DVIDS)'
                : 'Official source'}
          </a>
          {hasFile && record.source_url && record.source_url !== record.download_url && (
            <a
              href={record.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center rounded-md border border-rule-strong px-3 py-2 text-xs font-semibold text-navy hover:border-navy"
            >
              Source page
            </a>
          )}
          {draftsEnabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={draftForX}
              className="inline-flex min-h-[40px] items-center rounded-md border border-rule-strong px-3 py-2 text-xs font-semibold text-navy hover:border-navy disabled:opacity-50"
            >
              {busy ? 'Drafting…' : 'Draft for X'}
            </button>
          ) : null}
        </div>
        {msg && <p className="text-xs text-[#5d6470]">{msg}</p>}
      </div>
    </article>
  );
}
