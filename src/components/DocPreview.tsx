'use client';

import { useState } from 'react';
import { BrandStamp } from './BrandStamp';
import { AGENCY_NAMES } from './AgencyBadge';

const TINTS: Record<string, string> = {
  FBI: 'from-[#f3ecdc] to-[#e7dcc4]',
  PURSUE: 'from-[#f4eedd] to-[#e9dec2]',
  CIA: 'from-[#edf0e6] to-[#dde3d2]',
  NARA: 'from-[#f4ebe4] to-[#e8d9cd]',
  NDC: 'from-[#ecebf0] to-[#dcdbe6]',
};

/**
 * Card preview. Shows the official thumbnail when the source provides one,
 * otherwise a branded paper placeholder for the agency. No remote rendering.
 */
export function DocPreview({
  thumbnail,
  agency,
  label,
  compact = false,
}: {
  thumbnail: string | null;
  agency: string;
  label?: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const h = compact ? 'h-28 sm:h-36' : 'h-32 sm:h-40';
  if (thumbnail && !failed) {
    return (
      <div className={`relative ${h} w-full overflow-hidden border-b border-rule bg-paper-200`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      </div>
    );
  }
  const tint = TINTS[agency] || 'from-paper-200 to-paper-300';
  return (
    <div
      className={`relative flex ${h} w-full items-center justify-center overflow-hidden border-b border-rule bg-gradient-to-br ${tint}`}
      aria-hidden
    >
      {/* Faint ruled lines to suggest a typed page. */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, transparent 0 13px, rgba(29,47,79,0.10) 13px 14px)',
          backgroundPosition: '0 10px',
        }}
      />
      <div className="absolute left-3 top-3 h-1.5 w-16 rounded-sm bg-navy/15" />
      <div className="absolute left-3 top-6 h-1.5 w-10 rounded-sm bg-navy/10" />
      <BrandStamp size={compact ? 52 : 64} className="relative text-navy/70" />
      <div className="stamp absolute bottom-2 right-3 rounded-sm border border-navy/30 bg-paper-50/70 px-1.5 py-0.5 text-[0.6rem] text-navy/80">
        {label || AGENCY_NAMES[agency] || agency}
      </div>
    </div>
  );
}
