'use client';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import type { Project } from '@/lib/types';
import { useStore } from './store';
import { usedDemo } from '@/lib/brief';
import { Loading, PageHead } from './ui';

const TABS = [['', '1. Points'], ['/questions', '2. Questions'], ['/reply', '3. Client reply'], ['/brief', '4. Brief']];
const TOOLS = [['/trace', 'Source of each point'], ['/scope', 'Track changes'], ['/estimate', 'Time and cost'], ['/graph', 'Connections map'], ['/collab', 'Share with client'], ['/health', 'Project health']];

/** Shared loading, not-found and tab navigation for every project page. */
export function ProjectFrame({ children }: { children: (project: Project, save: (next: Project) => boolean) => ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const { projects, ready, save } = useStore();
  if (!ready) return <Loading />;
  const p = projects.find((x) => x.id === id);
  if (!p) return <><PageHead title="Project not found">It may have been deleted, or saved in another browser.</PageHead><Link className="btn" href="/projects">Back to My projects</Link></>;
  const base = `/projects/${p.id}`;
  const tab = ([sub, label]: string[]) => (
    <Link key={label} href={base + sub} aria-current={path === base + sub ? 'page' : undefined} className={path === base + sub ? 'btn' : 'btn-quiet'}>{label}</Link>
  );
  return (
    <>
      <div className="print:hidden">
        <PageHead title={p.name}>{p.demo ? 'Sample project. Results come from keyword rules, not AI.' : usedDemo(p) ? 'Includes demo-mode results from keyword rules, not AI.' : 'Saved in this browser.'}</PageHead>
        <nav aria-label="Project" className="mb-4 flex flex-wrap gap-2">
          {TABS.map(tab)}
          <details key={path} open={TOOLS.some(([sub]) => path === base + sub)} className="w-full">
            <summary className="cursor-pointer py-1 font-semibold text-brand">More tools</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {TOOLS.map(tab)}
              <Link href={`/checklist?project=${p.id}`} className="btn-quiet">Checklist</Link>
            </div>
          </details>
        </nav>
      </div>
      {children(p, (next) => save(projects.map((x) => (x.id === next.id ? next : x))))}
    </>
  );
}
