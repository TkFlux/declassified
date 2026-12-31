import type { Metadata } from 'next';
import { IBM_Plex_Sans, Libre_Baskerville } from 'next/font/google';
import Link from 'next/link';
import { isReadOnly } from '@/lib/mode';
import { BrandStamp } from '@/components/BrandStamp';
import './globals.css';

const sans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const display = Libre_Baskerville({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-display',
});

export const metadata: Metadata = {
  title: 'Declassified | Public Release Feed',
  description:
    'Continuous visual feed of U.S. declassified and public-release records from official sources.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const readOnly = isReadOnly();

  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="font-sans antialiased">
        <header className="sticky top-0 z-40 border-b border-rule bg-paper-50/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:py-3">
            <Link href="/" className="group flex items-center gap-3">
              <BrandStamp size={40} className="shrink-0" />
              <span className="flex flex-col leading-tight">
                <span className="font-display text-lg font-bold tracking-wide text-navy sm:text-2xl">
                  Declassified
                </span>
                <span className="stamp text-[0.6rem] text-navy-500 group-hover:text-navy sm:text-[0.65rem]">
                  Official sources feed
                </span>
              </span>
            </Link>
            <nav className="flex items-center gap-1 text-sm sm:gap-2">
              <Link
                href="/"
                className="rounded-md px-3 py-2 font-medium text-navy hover:bg-paper-200"
              >
                Feed
              </Link>
              <Link
                href="/#latest"
                className="hidden rounded-md px-3 py-2 font-medium text-navy hover:bg-paper-200 sm:inline-block"
              >
                Latest drops
              </Link>
              {!readOnly && (
                <Link
                  href="/drafts"
                  className="rounded-md px-3 py-2 font-medium text-navy hover:bg-paper-200"
                >
                  Draft queue
                </Link>
              )}
            </nav>
          </div>
          <div className="h-[3px] border-b border-navy/70 bg-paper-50" aria-hidden />
        </header>
        <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-[#5d6470]">
          <div className="rule-double mb-3 opacity-60" aria-hidden />
          Metadata and links only, no bulk PDF downloads. Official sources
          only. Not affiliated with the U.S. government.
        </footer>
      </body>
    </html>
  );
}
