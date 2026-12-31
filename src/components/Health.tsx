'use client';
import Link from 'next/link';
import { composeBrief } from '@/lib/brief';
import { finalReport, health } from '@/lib/health';
import type { Project } from '@/lib/types';
import { CopyButton } from './ui';

const GROUPS = [['Understand', [['', 'Requirements'], ['/questions', 'Questions'], ['/trace', 'Two-way trace'], ['/graph', 'Relationship graph']]], ['Plan', [['/brief', 'Brief'], ['/scope', 'ScopeGuard'], ['/estimate', 'Estimator']]], ['Collaborate', [['/reply', 'Client reply'], ['/collab', 'Client workspace']]]] as const;
const Items = ({ title, list }: { title: string; list: string[] }) => <details className="border-t border-line py-1"><summary className="cursor-pointer">{title} ({list.length})</summary><ul className="list-disc pl-5">{list.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul></details>;

export function Health({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const h = health(project);
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([finalReport(project)], { type: 'text/plain;charset=utf-8' }));
    a.download = 'briefready-report.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="space-y-4">
      {project.id.startsWith('demo') && <p className="note border-unclear">Demo data analysed by keyword rules, not AI. Any approval or client reply here is simulated.</p>}
      <section className="card p-4"><h2 className="text-xl font-bold">{h.state}</h2>
        <p className="text-3xl font-bold">{h.total}<span className="text-base">/100 health</span></p>
        <p className="text-muted">Readiness is not client approval.</p>
        <ul>{h.ready.map(([l, ok]) => <li key={l}>{ok ? '✓ Met' : '✗ Not met'}: {l}</li>)}</ul>
        <label className="mt-2 block"><input type="checkbox" checked={h.reviewed} onChange={(e) => save({ ...project, reviewed: e.target.checked ? composeBrief(project) : undefined })} /> I have reviewed the current brief</label>
      </section>
      <nav aria-label="Project tools" className="grid gap-3 sm:grid-cols-3">{GROUPS.map(([g, links]) => <div key={g} className="card p-4"><h2 className="font-semibold">{g}</h2>{links.map(([href, l]) => <Link key={l} className="block py-1 underline" href={`/projects/${project.id}${href}`}>{l}</Link>)}</div>)}</nav>
      <section className="card p-4"><h2 className="font-semibold">Why this score</h2>
        {h.score.map((s) => <div key={s.name} className="mt-2"><p>{s.name}: {s.points}/{s.max}. {s.why}</p><div className="h-2 bg-slate-100" aria-hidden><div className="h-2 bg-brand" style={{ width: `${(s.points / s.max) * 100}%` }} /></div></div>)}
      </section>
      <section className="card p-4"><h2 className="font-semibold">Risk radar</h2>
        {['Scope', 'Technical', 'Timeline', 'Budget', 'Dependency', 'Ambiguity'].map((area) => {
          const found = h.risks.filter((r) => r.area === area);
          return <div key={area} className="border-t border-line py-2"><h3 className="font-semibold">{area}</h3>{found.length ? found.map((r) => <p key={r.why}><strong className={r.severity === 'High' ? 'text-red-700' : 'text-amber-800'}>{r.severity}</strong>: {r.why} {r.action}</p>) : <p className="text-muted">None detected by these rules.</p>}</div>;
        })}
      </section>
      <section className="card p-4"><h2 className="font-semibold">Decision tracker</h2>
        {h.decisions.length ? h.decisions.map((d, i) => <div key={i} className="border-t border-line py-1"><p className="break-words">{d.what}</p><p className="text-muted break-words">Evidence: {d.evidence}{d.history.length > 0 && `. History: ${d.history.join('; ')}`}</p></div>) : <p className="text-muted">No decisions recorded yet.</p>}
        <Items title="Pending questions" list={h.pending} />
        <Items title="Confirmed requirements" list={h.approved.map((a) => (a.quote ? `${a.text} (client: “${a.quote}”)` : a.text))} />
        <Items title="Rejected suggestions" list={h.rejected} />
        <Items title="Unresolved conflicts" list={h.unresolved} />
        <p className="text-muted">Answers from a client link are listed in the Client workspace.</p>
      </section>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={download}>Download final report</button><CopyButton label="Copy final report" text={finalReport(project)} /></div>
    </div>
  );
}
