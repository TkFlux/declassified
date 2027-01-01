const STYLES: Record<string, string> = {
  FBI: 'border-navy/40 bg-navy-50 text-navy',
  PURSUE: 'border-[#8a6a2f]/40 bg-[#f3ead3] text-[#6b4f1d]',
  CIA: 'border-[#2f5d50]/40 bg-[#e4efe9] text-[#234a3f]',
  NARA: 'border-[#7a3b3b]/35 bg-[#f4e6e1] text-[#6e3333]',
  NDC: 'border-[#4b4f7a]/35 bg-[#e8e8f2] text-[#3d4068]',
  OTHER: 'border-rule-strong bg-paper-200 text-navy',
};

export const AGENCY_NAMES: Record<string, string> = {
  FBI: 'FBI Vault',
  PURSUE: 'Dept. of War PURSUE',
  CIA: 'CIA Reading Room',
  NARA: 'National Archives',
  NDC: 'National Declassification Center',
};

export function AgencyBadge({ agency }: { agency: string }) {
  const cls = STYLES[agency] || STYLES.OTHER;
  return (
    <span
      className={`stamp inline-flex items-center rounded-sm border px-2 py-0.5 ${cls}`}
    >
      {agency}
    </span>
  );
}
