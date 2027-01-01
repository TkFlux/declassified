import { NextRequest, NextResponse } from 'next/server';
import { ensureRecordsLoaded } from '@/lib/json-store';
import { isReadOnly } from '@/lib/mode';
import { buildFeed, type FeedQuery } from '@/lib/feed-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const query: FeedQuery = {
      q: sp.get('q') || undefined,
      agency: sp.get('agency') || 'all',
      download: (sp.get('download') || 'all') as FeedQuery['download'],
      sort: sp.get('sort') === 'added' ? 'added' : 'published',
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      drop: sp.get('drop') || undefined,
      group: sp.get('group') !== '0',
      limit: Number(sp.get('limit') || 24),
      offset: Number(sp.get('offset') || 0),
    };
    const all = await ensureRecordsLoaded();
    const result = buildFeed(all, query);
    return NextResponse.json({ ...result, archiveTotal: all.length, readOnly: isReadOnly() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
