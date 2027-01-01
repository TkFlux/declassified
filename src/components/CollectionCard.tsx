'use client';

import { useId, useState } from 'react';
import { AgencyBadge } from './AgencyBadge';
import { DocPreview } from './DocPreview';
import { formatDate, formatRange } from './format';
import type { FeedItem } from '@/lib/feed-query';

export type CollectionItem = Extract<FeedItem, { kind: 'collection' }>;

export function CollectionCard({
  collection,
}: {
  collection: CollectionItem;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const c = collection;
  const folder = c.key.startsWith('fbi:')
    ? `https://vault.fbi.gov/${c.key.slice(4)}`
    : null;
  const partial = c.matchingCount < c.partCount;

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-rule bg-paper-50 shadow-card transition hover:border-rule-strong">
      <div className="relative">
        <DocPreview thumbnail={c.thumbnail_url} agency={c.agency} compact />
        {/* Stacked sheets behind the preview hint that this is a multi-part set. */}
        <div className="stamp absolute left-3 top-3 rounded-sm bg-navy px-2 py-1 text-paper-50 shadow">
          Collection
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <AgencyBadge agency={c.agency} />
          <span className="text-xs text-[#5d6470]">
            {formatRange(c.publishedFrom, c.publishedTo)}
          </span>
        </div>
        <h2 className="font-display text-base font-bold leading-snug text-navy sm:text-lg">
          {c.title}
        </h2>
        <p className="text-sm text-[#4b5260]">
          {c.partCount} files in this set
          {partial ? `, ${c.matchingCount} matching your filters` : ''}
          {c.downloadCount ? `. ${c.downloadCount} with a direct download` : ''}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-navy px-3 py-2 text-xs font-semibold text-paper-50 hover:bg-navy-600"
          >
            {open ? 'Hide parts' : `Show ${c.partCount} parts`}
            <span aria-hidden className={`transition ${open ? 'rotate-180' : ''}`}>
              ▾
            </span>
          </button>
          {folder && (
            <a
              href={folder}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center rounded-md border border-rule-strong px-3 py-2 text-xs font-semibold text-navy hover:border-navy"
            >
              FBI Vault folder
            </a>
          )}
        </div>

        {open && (
          <ol id={listId} className="mt-1 divide-y divide-rule rounded-md border border-rule bg-paper-100">
            {c.parts.map((p) => {
              const href = p.download_url || p.source_url;
              const showTitle = p.part.kind === 'other' || p.title !== c.title;
              return (
                <li key={p.id}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[44px] items-center justify-between gap-3 px-3 py-1.5 text-sm text-navy hover:bg-paper-200"
                  >
                    <span className="min-w-0">
                      <span className="font-medium">{p.part.label}</span>
                      {showTitle && (
                        <span className="block truncate text-xs text-[#5d6470]">{p.title}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-[#5d6470]">
                      {p.published_at ? formatDate(p.published_at) : ''}
                      {p.download_url ? ' · PDF' : ''}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}
