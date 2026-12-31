'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from './store';

const NAV = [
  ['/', 'Home'], ['/new', 'New request'], ['/projects', 'My projects'], ['/help', 'Help'],
] as const;
const MORE = [['/checklist', 'Checklist'], ['/briefs', 'Saved briefs'], ['/settings', 'Settings']] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { error } = useStore();
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  if (path === '/client') return <main className="mx-auto max-w-3xl p-4">{children}</main>;
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const title = [...NAV, ...MORE].find(([h]) => active(h))?.[1] ?? 'BriefReady';

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr] print:block">
      <a href="#content" className="sr-only z-40 rounded-md bg-white p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <aside id="menu" className={`${open ? 'block' : 'hidden'} fixed inset-x-0 top-16 bottom-0 z-20 overflow-y-auto bg-ink p-4 text-white lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden`}>
        <p className="hidden px-3 text-2xl font-bold lg:block">BriefReady</p>
        <p className="mb-6 hidden px-3 text-sm text-blue-200 lg:block">Nothing assumed. Nothing lost.</p>
        <nav aria-label="Main">
          {[...NAV, ...MORE].map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active(href) ? 'page' : undefined}
              className={`${href === MORE[0][0] ? 'mt-4 border-t border-white/20 pt-4 ' : ''}mb-1 block rounded-md px-3 py-2.5 ${active(href) ? 'bg-brand font-semibold' : 'text-blue-100 hover:bg-white/10'}`}>
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="print:hidden sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white px-4 lg:px-8">
          <button className="btn-quiet lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
            {open ? 'Close' : 'Menu'}
          </button>
          <p className="truncate font-semibold">{title}</p>
          <Link href="/new" className="btn ml-auto shrink-0">New request</Link>
        </header>
        <main id="content" tabIndex={-1} className="mx-auto max-w-5xl p-4 lg:p-8">
          {error && <p role="alert" className="note mb-4 border-missing">{error}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
