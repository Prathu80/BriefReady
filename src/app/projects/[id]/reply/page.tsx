'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Badge } from '@/components/ui';
import { alreadyApplied, answerKey } from '@/lib/answer';
import { SAMPLE_REPLY } from '@/lib/demo';
import { applyReply, KIND_LABEL, proposeChanges, type Change } from '@/lib/reply';
import { AnalysisResult, MAX_CHARS } from '@/lib/schema';
import type { Project } from '@/lib/types';

function View({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');
  const [review, setReview] = useState<{ changes: Change[]; off: string[]; id: string; mode: 'live' | 'demo'; text: string } | null>(null);

  useEffect(() => {
    try {
      const draft = sessionStorage.getItem(answerKey(project.id));
      if (draft) { setText(draft); sessionStorage.removeItem(answerKey(project.id)); }
    } catch { /* storage blocked: the box stays empty */ }
  }, [project.id]);

  const analyse = async (mode: 'live' | 'demo') => {
    const reply = text.trim();
    setDone('');
    if (alreadyApplied(project, reply)) return setProblem('This reply is already saved to the project.');
    if (reply.length < 10) return setProblem('Paste the client’s reply (at least 10 characters).');
    if (reply.length > MAX_CHARS) return setProblem(`The reply is too long. The limit is ${MAX_CHARS} characters.`);
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: project.name, projectType: project.type, request: reply, mode }),
        signal: AbortSignal.timeout(65_000),
      });
      const data = await res.json();
      if (!res.ok) setProblem(`${data.error?.message ?? 'Analysis failed.'}${mode === 'live' ? ' You can use demo mode instead.' : ''}`);
      else {
        const id = `r${(project.replies?.length ?? 0) + 1}`;
        setReview({ changes: proposeChanges(project, reply, AnalysisResult.parse(data).items, id), off: [], id, mode, text: reply });
      }
    } catch {
      setProblem('No usable answer from the server. Check your connection and try again.');
    }
    setBusy(false);
  };

  const apply = () => {
    const accepted = review!.changes.filter((c) => !review!.off.includes(c.key));
    if (!save(applyReply(project, { id: review!.id, text: review!.text, mode: review!.mode }, accepted))) return;
    setDone(`Reply saved with ${accepted.length} change(s).`);
    setReview(null);
    setText('');
  };

  if (!project.items.length) return <p className="card p-4">Analyse the original request first, then add the client’s reply.</p>;
  return (
    <>
      <div className="card space-y-3 p-4">
        <label className="block font-semibold">Client’s reply
          <textarea className="field min-h-40" value={text} disabled={busy} onChange={(e) => { setText(e.target.value); setReview(null); }} />
        </label>
        <p className="text-sm text-muted">Numbered answers (“1. …”) are matched to the open questions in the order shown on the Questions tab. The original request is kept unchanged.</p>
        <div className="flex flex-wrap gap-2">
          {project.demo && <button className="btn-quiet" disabled={busy} onClick={() => { setText(SAMPLE_REPLY); setReview(null); }}>Use sample reply</button>}
          <button className="btn" disabled={busy} onClick={() => analyse('live')}>{busy ? 'Analysing…' : 'Analyse reply'}</button>
          <button className="btn-quiet" disabled={busy} onClick={() => analyse('demo')}>Analyse in demo mode (not AI)</button>
        </div>
        {problem && <p role="alert" className="note border-missing">{problem}</p>}
      </div>
      {done && <p role="status" className="note mt-4 border-confirmed">{done} <Link className="text-brand underline" href={`/projects/${project.id}/brief`}>See the updated brief</Link></p>}
      {review && (
        <section aria-label="Proposed changes" className="mt-4">
          <h2 className="mb-2 text-xl font-semibold">Proposed changes ({review.changes.length})</h2>
          {review.changes.length === 0 && <p className="mb-2 text-muted">Nothing new was found. You can still save the reply to the record.</p>}
          <ul className="card divide-y divide-line">
            {review.changes.map((c) => (
              <li key={c.key} className="p-4">
                <label className="flex gap-3">
                  <input type="checkbox" className="mt-1 size-5 shrink-0" checked={!review.off.includes(c.key)}
                    onChange={(e) => setReview({ ...review, off: e.target.checked ? review.off.filter((k) => k !== c.key) : [...review.off, c.key] })} />
                  <span className="min-w-0 break-words">
                    <strong>{KIND_LABEL[c.kind]}</strong> <Badge status={c.kind === 'conflict' ? 'conflicting' : c.item.status} />
                    <span className="block">{c.item.text}</span>
                    <span className="block text-sm text-muted">From the reply: “{c.item.quote}”. {c.reason}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button className="btn mt-3" onClick={apply}>Save reply and apply selected changes</button>
        </section>
      )}
      <section aria-label="Change history" className="mt-8">
        <h2 className="mb-2 text-xl font-semibold">Change history ({project.changes?.length ?? 0})</h2>
        {!project.changes?.length ? <p className="text-muted">No changes yet.</p> : (
          <ol className="space-y-2">
            {[...project.changes].reverse().map((c, n) => (
              <li key={n} className="card p-3 text-sm break-words">
                <p className="font-semibold">{c.source} · {new Date(c.at).toLocaleString()}</p>
                <p><span className="text-muted">Previous:</span> {c.previous}</p>
                <p><span className="text-muted">Updated:</span> {c.updated}</p>
                <p><span className="text-muted">Reason:</span> {c.reason}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

export default function ReplyPage() {
  return <ProjectFrame>{(p, save) => <View project={p} save={save} />}</ProjectFrame>;
}
