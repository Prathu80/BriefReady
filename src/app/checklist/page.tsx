'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Chip } from '@/components/Questions';
import { useStore } from '@/components/store';
import { Badge, Loading, PageHead } from '@/components/ui';
import { slotStatus } from '@/lib/brief';
import { buildChecklist, PRIORITIES, type State } from '@/lib/checklist';
import { managedQuestions } from '@/lib/questions';
import { PROJECT_TYPES, SLOTS, type ProjectType } from '@/lib/types';

const STATE: Record<State, string> = { covered: 'Supplied', incomplete: 'Incomplete', conflicting: 'Conflicting', missing: 'Missing' };

export default function Checklist() {
  const { projects, ready } = useStore();
  const [id, setId] = useState('');
  const [type, setType] = useState<ProjectType>('website');
  useEffect(() => setId(new URLSearchParams(location.search).get('project') ?? ''), []);
  if (!ready) return <Loading />;
  const current = projects.find((p) => p.id === id);
  const rows = buildChecklist(current ?? { type, request: '', items: [] })
    .sort((a, b) => Number(a.state === 'covered') - Number(b.state === 'covered') || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  const gaps = rows.filter((r) => r.state !== 'covered');
  const summary = current ? [
    ['Missing essential', gaps.filter((r) => r.state === 'missing' && r.essential).length],
    ['Missing optional', gaps.filter((r) => r.state === 'missing' && !r.essential).length],
    ['Incomplete', gaps.filter((r) => r.state === 'incomplete').length],
    ['Conflicting', gaps.filter((r) => r.state === 'conflicting').length],
    ['Unanswered questions', managedQuestions(current).open.length],
    ['High-risk uncertainties', gaps.filter((r) => r.highRisk).length],
  ] as const : [];

  return (
    <>
      <PageHead title="Requirement checklist">Adapts to the project category and to what the client has already said.</PageHead>
      <div className="mb-4 flex flex-wrap gap-4">
        <label className="font-semibold">Project
          <select className="field" value={current ? id : ''} onChange={(e) => setId(e.target.value)}>
            <option value="">Blank checklist</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {!current && (
          <label className="font-semibold">Category
            <select className="field" value={type} onChange={(e) => setType(e.target.value as ProjectType)}>
              {Object.entries(PROJECT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
      </div>
      {current && (
        <>
          <dl className="card mb-4 grid grid-cols-2 md:grid-cols-3">
            {summary.map(([label, n]) => <div key={label} className="flex flex-col-reverse justify-end p-3"><dt className="text-muted">{label}</dt><dd className="text-3xl font-bold">{n}</dd></div>)}
          </dl>
          <Link className="btn mb-4" href={`/projects/${current.id}/questions`}>Open client questions</Link>
        </>
      )}
      <ul className="card divide-y divide-line">
        {rows.map((r) => (
          <li key={r.topic.key} className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">{r.topic.label}</h2>
              {current && <span className="text-sm font-semibold">{STATE[r.state]}</span>}
              {(!current || r.state !== 'covered') && <Chip p={r.priority} />}
            </div>
            <p className="text-muted">{r.topic.ask}</p>
            {current && r.evidence.length > 0 && <p className="text-sm break-words">Client said: {r.evidence.map((e) => `“${e}”`).join(' ')}</p>}
          </li>
        ))}
      </ul>
      {current && current.items.length > 0 && (
        <details className="card mt-4 p-4">
          <summary className="cursor-pointer font-semibold">Eight core decisions</summary>
          <ul>{SLOTS.map((s) => <li key={s.key} className="flex justify-between gap-3 py-1">{s.label}<Badge status={slotStatus(current.items, s.key)} /></li>)}</ul>
        </details>
      )}
    </>
  );
}
