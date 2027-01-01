'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyBadge } from '@/components/AgencyBadge';

type Draft = {
  id: number;
  record_id: string;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
  title: string;
  source_url: string;
  agency: string;
};

export default function DraftsPage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [status, setStatus] = useState('pending');
  const [error, setError] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/drafts?status=${status}`);
      const data = await res.json();
      if (data.readOnly) {
        setReadOnly(true);
        setDrafts([]);
        setLoaded(true);
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Failed');
      setReadOnly(false);
      setDrafts(data.drafts || []);
      setLoaded(true);
    } catch (e) {
      setError((e as Error).message);
      setLoaded(true);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setDraftStatus(
    id: number,
    next: 'approved' | 'rejected' | 'pending'
  ) {
    if (readOnly) return;
    const res = await fetch('/api/drafts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: next }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Update failed');
      return;
    }
    await load();
  }

  if (loaded && readOnly) {
    return (
      <div className="space-y-4">
        <section className="rounded-xl border border-rule bg-paper-50 p-6">
          <h1 className="font-display text-2xl font-bold text-navy">
            Page not available
          </h1>
          <p className="mt-2 text-sm text-[#4b5260]">
            This route is for local editing only. Browse the public feed instead.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-navy px-3 py-1.5 text-sm font-semibold text-paper-50 hover:bg-white"
          >
            Back to feed
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-rule bg-paper-50 p-4">
        <h1 className="font-display text-2xl font-bold text-navy">
          Draft for X approval queue
        </h1>
        <p className="mt-1 text-sm text-[#4b5260]">
          Drafts are stored locally for human review. This app never posts to X
          / Twitter. Copy approved text manually if you choose to publish.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {['pending', 'approved', 'rejected', 'all'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                status === s
                  ? 'bg-navy text-paper-50'
                  : 'border border-rule-strong text-navy hover:border-navy'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-md border border-stamp-red/40 bg-[#f8e8e4] px-3 py-2 text-sm text-stamp-red">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {drafts.map((d) => (
          <article
            key={d.id}
            className="rounded-xl border border-rule bg-paper-50 p-4"
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <AgencyBadge agency={d.agency} />
              <span className="stamp rounded border border-rule-strong px-2 py-0.5 text-[#4b5260]">
                {d.status}
              </span>
              <span className="text-xs text-navy0">#{d.id}</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-navy">
              {d.title}
            </h2>
            <pre className="mt-3 whitespace-pre-wrap rounded-md border border-rule bg-paper-100 p-3 text-sm text-navy">
              {d.text}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(d.text)}
                className="rounded-md border border-rule-strong px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy"
              >
                Copy text
              </button>
              {d.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => void setDraftStatus(d.id, 'approved')}
                  className="rounded-md bg-stamp-green/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stamp-green"
                >
                  Approve
                </button>
              )}
              {d.status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => void setDraftStatus(d.id, 'rejected')}
                  className="rounded-md bg-stamp-red/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stamp-red"
                >
                  Reject
                </button>
              )}
              <a
                href={d.source_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-md px-3 py-1.5 text-xs text-[#4b5260] underline hover:text-navy-600"
              >
                Source
              </a>
            </div>
          </article>
        ))}
        {drafts.length === 0 && loaded && (
          <p className="text-center text-[#5d6470]">
            No drafts in this filter. Use “Draft for X” on a feed card.
          </p>
        )}
      </div>
    </div>
  );
}
