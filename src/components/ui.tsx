'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useStore } from './store';
import { slotStatus, count, usedDemo } from '@/lib/brief';
import { analyseIntelligence } from '@/lib/intelligence';
import { demoProject } from '@/lib/demo';
import { SLOTS, type Project, type Status } from '@/lib/types';

export const LABEL: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing', conflicting: 'Conflicting' };
const TONE: Record<Status, string> = {
  confirmed: 'bg-green-50 text-confirmed', unclear: 'bg-amber-50 text-unclear', missing: 'bg-red-50 text-missing', conflicting: 'bg-purple-50 text-conflict',
};
const FILL: Record<Status, string> = { confirmed: 'bg-confirmed', unclear: 'bg-unclear', missing: 'bg-red-200', conflicting: 'bg-conflict' };

export const Badge = ({ status }: { status: Status }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${TONE[status]}`}>{LABEL[status]}</span>
);

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      {children && <p className="mt-1 max-w-2xl text-muted">{children}</p>}
    </div>
  );
}

/** One cell per core decision, so gaps are visible at a glance. */
export function Coverage({ project }: { project: Project }) {
  if (!project.items.length) return <p className="text-sm text-muted">Awaiting analysis</p>;
  const urgent = analyseIntelligence(project).risks.filter((r) => r.priority === 'Critical' || r.priority === 'High').length;
  const settled = SLOTS.filter((s) => slotStatus(project.items, s.key) === 'confirmed').length;
  return (
    <div>
      <div className="flex gap-1" aria-hidden>
        {SLOTS.map((s) => {
          const st = slotStatus(project.items, s.key);
          return <span key={s.key} title={`${s.label}: ${LABEL[st]}`} className={`h-2 flex-1 rounded-sm ${FILL[st]}`} />;
        })}
      </div>
      <p className="mt-1 text-sm text-muted">
        {settled} of {SLOTS.length} decisions settled, {count(project.items, 'unclear')} unclear{count(project.items, 'conflicting') > 0 && `, ${count(project.items, 'conflicting')} conflicting`}
        {urgent > 0 && `, ${urgent} high-priority risk(s)`}
      </p>
    </div>
  );
}

export function ProjectList({ projects, onDelete, onRename }: {
  projects: Project[]; onDelete?: (p: Project) => void; onRename?: (p: Project, name: string) => void;
}) {
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  return (
    <ul className="card divide-y divide-line">
      {projects.map((p) => (
        <li key={p.id} className="grid items-center gap-3 p-4 sm:grid-cols-[1fr_14rem_auto]">
          <div className="min-w-0">
            <Link href={`/projects/${p.id}`} className="font-semibold text-brand underline-offset-4 hover:underline">{p.name}</Link>
            <p className="truncate text-sm text-muted">{p.demo ? 'Sample, not AI · ' : usedDemo(p) ? 'Demo mode, not AI · ' : ''}{new Date(p.createdAt).toLocaleDateString()}</p>
          </div>
          <Coverage project={p} />
          {onDelete && (
            <div className="flex flex-wrap gap-2">
              {onRename && <button className="btn-quiet" onClick={() => setRenaming({ id: p.id, name: p.name })}>Rename</button>}
              <button className="btn-quiet" onClick={() => onDelete(p)}>Delete</button>
            </div>
          )}
          {renaming?.id === p.id && (
            <div className="flex flex-wrap items-end gap-2 sm:col-span-3">
              <label className="grow">New name<input className="field" maxLength={80} value={renaming.name} onChange={(e) => setRenaming({ id: p.id, name: e.target.value })} /></label>
              <button className="btn" disabled={!renaming.name.trim()} onClick={() => { onRename!(p, renaming.name.trim()); setRenaming(null); }}>Save name</button>
              <button className="btn-quiet" onClick={() => setRenaming(null)}>Cancel</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  const { projects, save } = useStore();
  return (
    <div className="card p-8 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link href="/new" className="btn">Add a request</Link>
        {!projects.some((p) => p.demo) && (
          <button className="btn-quiet" onClick={() => save([demoProject(), ...projects])}>Load sample project</button>
        )}
      </div>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [msg, setMsg] = useState(label);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Copied');
    } catch {
      setMsg('Copy failed. Select the text instead');
    }
    setTimeout(() => setMsg(label), 2500);
  };
  return <button className="btn-quiet" onClick={copy} aria-live="polite">{msg}</button>;
}

export const Loading = () => (
  <div role="status" className="animate-pulse space-y-3">
    <span className="sr-only">Loading</span>
    <div className="h-8 w-48 rounded bg-line" /><div className="h-32 rounded-lg bg-line" />
  </div>
);
