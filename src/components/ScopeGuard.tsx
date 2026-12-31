'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addChanges, compare, createBaseline, decide, newVersion, report, scopeOf, scopeStats, STATUSES, STATUS_LABEL, unapplied } from '@/lib/scope';
import { approvalState } from '@/lib/brief';
import { AnalysisResult, MAX_CHARS } from '@/lib/schema';
import type { Project } from '@/lib/types';
import { CopyButton } from './ui';

export function ScopeGuard({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [by, setBy] = useState('');
  const [comment, setComment] = useState<Record<string, string>>({});
  const { baselines, changes } = scopeOf(project);
  const base = baselines.at(-1);

  if (!base) return (
    <div className="card p-4">
      <p className="mb-3">A baseline freezes the approved scope. {approvalState(project) === 'current' ? 'The brief is approved and ready.' : 'First record client approval on the Brief tab.'}</p>
      {approvalState(project) === 'current'
        ? <button className="btn" onClick={() => save(createBaseline(project))}>Set original scope baseline</button>
        : <Link className="btn" href={`/projects/${project.id}/brief`}>Go to Brief</Link>}
    </div>
  );

  const run = async (mode: 'live' | 'demo') => {
    const request = text.trim();
    if (request.length < 10 || request.length > MAX_CHARS) return setMsg(`Paste 10 to ${MAX_CHARS} characters.`);
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: project.name, projectType: project.type, request, mode }), signal: AbortSignal.timeout(65_000) });
      const data = await res.json();
      if (!res.ok) setMsg(`${data.error?.message ?? 'Comparison failed.'} You can use demo mode.`);
      else {
        const found = compare(project, request, AnalysisResult.parse(data).items, mode);
        if (save(addChanges(project, found))) { setMsg(`${found.length} statement(s) compared with version ${base.version}.`); setText(''); }
      }
    } catch { setMsg('No usable answer from the server. Try again or use demo mode.'); }
    setBusy(false);
  };

  return (
    <>
      <dl className="card mb-4 grid grid-cols-2 md:grid-cols-3 print:hidden">
        {Object.entries(scopeStats(project)).map(([k, v]) => <div key={k} className="p-3"><dt className="text-muted">{k}</dt><dd className="text-3xl font-bold">{v}</dd></div>)}
      </dl>
      <details className="card mb-4 p-4 print:hidden">
        <summary className="cursor-pointer font-semibold">Approved baselines ({baselines.length})</summary>
        {baselines.map((b) => (
          <div key={b.version} className="mt-3">
            <p className="font-semibold">Version {b.version}, {b.by}, {new Date(b.at).toLocaleString()}</p>
            <ul className="list-disc pl-5">{b.items.map((i) => <li key={i.id} className="break-words">{i.text}{i.quote && <span className="text-muted"> “{i.quote}”</span>}</li>)}</ul>
          </div>
        ))}
      </details>
      <div className="card mb-4 space-y-3 p-4 print:hidden">
        <label className="block font-semibold">Updated client instructions
          <textarea className="field min-h-32" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy} onClick={() => run('live')}>{busy ? 'Comparing…' : 'Compare with scope'}</button>
          <button className="btn-quiet" disabled={busy} onClick={() => run('demo')}>Compare in demo mode (not AI)</button>
        </div>
        <p className="text-sm text-muted">Matching uses rules, not AI. It can miss rewordings or skip short instructions, so check the list against the client’s message.</p>
        {msg && <p role="status" className="note border-brand">{msg}</p>}
      </div>
      {changes.length > 0 && (
        <>
          <div className="mb-3 flex flex-wrap gap-2 print:hidden">
            <CopyButton label="Copy change report" text={report(project)} />
            <button className="btn-quiet" onClick={() => window.print()}>Print report or save as PDF</button>
          </div>
          <pre className="hidden whitespace-pre-wrap font-sans print:block">{report(project)}</pre>
          <ul className="space-y-3 print:hidden" aria-label="Scope changes">
            {[...changes].reverse().map((c) => (
              <li key={c.id} className="card p-4 break-words">
                <p className="font-semibold">{c.classification} ({c.type}) · {STATUS_LABEL[c.status]}</p>
                <p>Updated: “{c.quote}”</p>
                <p className="text-sm text-muted">{c.reason} Compared with version {c.baseline}{c.mode === 'demo' ? ', demo mode, not AI' : ''}.</p>
                {c.difference && <p className="text-sm">{c.difference}</p>}
                {c.before.map((b) => <p key={b.id} className="text-sm">Original: {b.text}{b.quote && <span className="text-muted"> (evidence: “{b.quote}”)</span>}</p>)}
                <details className="text-sm">
                  <summary className="cursor-pointer text-brand">Suggested impact and history</summary>
                  <p className="text-muted">Estimates are suggestions, not guaranteed outcomes.</p>
                  {Object.entries(c.impact).map(([k, v]) => <p key={k}>{k}: {v}</p>)}
                  {c.question && <p>Ask: {c.question}</p>}
                  <p>Suggested action: {c.action}</p>
                  {c.history.map((h, n) => <p key={n} className="text-muted">{h}</p>)}
                </details>
                {c.comments.map((m, n) => <p key={n} className="note mt-1 border-brand text-sm">{m}</p>)}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {STATUSES.map((s) => <button key={s} className={c.status === s ? 'btn' : 'btn-quiet'} aria-pressed={c.status === s} onClick={() => save(decide(project, c.id, { status: s }))}>{{ pending: 'Pending', accepted: 'Accept', rejected: 'Reject', clarify: 'Ask to clarify' }[s]}</button>)}
                </div>
                <label className="mt-2 block text-sm">Comment<input className="field" maxLength={300} value={comment[c.id] ?? ''} onChange={(e) => setComment({ ...comment, [c.id]: e.target.value })} /></label>
                <button className="btn-quiet mt-1" disabled={!comment[c.id]?.trim()} onClick={() => { if (save(decide(project, c.id, { comment: comment[c.id].trim() }))) setComment({ ...comment, [c.id]: '' }); }}>Add comment</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {unapplied(project).length > 0 && (
        <div className="card mt-4 space-y-2 p-4 print:hidden">
          <p>{unapplied(project).length} accepted change(s) are not in the baseline. Version {base.version} stays as it is until you create a new one.</p>
          <label className="block">Approved by<input className="field max-w-sm" value={by} onChange={(e) => setBy(e.target.value)} /></label>
          <button className="btn" disabled={!by.trim()} onClick={() => { if (confirm('Create a new baseline version?')) save(newVersion(project, by)); }}>Create version {base.version + 1}</button>
        </div>
      )}
    </>
  );
}
