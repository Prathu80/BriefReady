'use client';
import { useState } from 'react';
import { PRIORITIES, type Priority } from '@/lib/checklist';
import { managedQuestions, numbered, report, setQuestion, type Managed, type Saved } from '@/lib/questions';
import type { Project } from '@/lib/types';
import { useStore } from './store';
import { CopyButton } from './ui';

export const TONE: Record<Priority, string> = {
  critical: 'bg-red-100 text-missing', high: 'bg-amber-100 text-unclear', medium: 'bg-blue-50 text-brand', low: 'bg-slate-100 text-muted',
};
export const Chip = ({ p }: { p: Priority }) => <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold capitalize ${TONE[p]}`}>{p}</span>;

function Card({ q, onPatch }: { q: Managed; onPatch: (patch: Partial<Saved>) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(q.text);
  const [priority, setPriority] = useState(q.priority);
  const [answer, setAnswer] = useState(q.answer ?? '');
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-2"><Chip p={q.priority} /><span className="text-sm text-muted">{q.related}{q.custom && ' · added by you'}</span></div>
      <p className="mt-2 font-semibold break-words">{q.text}</p>
      <p className="text-sm text-muted">Why ask: {q.reason}</p>
      {q.options.length > 0 && <p className="text-sm">Options: {q.options.join(' / ')}</p>}
      {q.changed && <p className="note mt-1 border-unclear text-sm">The request or its labels changed since you edited this. Check the wording.</p>}
      {q.answered && <p className="note mt-1 border-confirmed">Answer: {q.answer || 'No text recorded'}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <CopyButton text={q.text} />
        <button className="btn-quiet" aria-expanded={editing} onClick={() => { setText(q.text); setPriority(q.priority); setEditing(!editing); }}>Edit</button>
        <button className="btn-quiet" onClick={() => onPatch({ deleted: true })}>Delete</button>
        {q.answered && <button className="btn-quiet" onClick={() => onPatch({ answered: false })}>Reopen</button>}
      </div>
      {editing && (
        <div className="mt-2 space-y-2">
          <label className="block">Question text<textarea className="field" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} /></label>
          <label className="block">Priority
            <select className="field max-w-xs capitalize" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <button className="btn" disabled={!text.trim()} onClick={() => { onPatch({ text: text.trim(), priority }); setEditing(false); }}>Save question</button>
        </div>
      )}
      {!q.answered && (
        <details className="mt-2">
          <summary className="cursor-pointer text-brand">Record the answer</summary>
          <label className="block">Client’s answer (optional)<textarea className="field" value={answer} maxLength={1000} onChange={(e) => setAnswer(e.target.value)} /></label>
          <button className="btn-quiet mt-2" onClick={() => onPatch({ answered: true, answer: answer.trim() })}>Mark as answered</button>
        </details>
      )}
    </li>
  );
}

export function Questions({ project }: { project: Project }) {
  const { projects, save } = useStore();
  const [all, setAll] = useState(false);
  const [custom, setCustom] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const { open, answered, deleted } = managedQuestions(project);
  const store = (next: Project) => save(projects.map((p) => (p.id === next.id ? next : p)));
  const patch = (q: Managed) => (change: Partial<Saved>) => store(setQuestion(project, q, change));
  const add = () => {
    const q: Saved = { id: `c:${crypto.randomUUID()}`, text: custom.trim(), reason: 'Added by you.', related: 'Custom question', priority, options: [], custom: true };
    if (store(setQuestion(project, q, {}))) setCustom('');
  };
  const list = (qs: Managed[]) => (
    <ul className="card divide-y divide-line">{qs.map((q) => <Card key={`${q.id}-${q.text}-${q.answered}`} q={q} onPatch={patch(q)} />)}</ul>
  );
  const text = report(project);
  return (
    <>
      <div className="print:hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{all ? `All open questions (${open.length})` : 'Top 5 questions'}</h2>
          {open.length > 0 && <CopyButton label="Copy all questions" text={numbered(open)} />}
        </div>
        {open.length ? list(all ? open : open.slice(0, 5)) : <p className="card p-4">No open questions. You can still add your own below.</p>}
        {open.length > 5 && <button className="btn-quiet mt-3" onClick={() => setAll(!all)}>{all ? 'Show top 5 only' : `Show all ${open.length}`}</button>}
        <div className="card mt-6 space-y-2 p-4">
          <label className="block font-semibold">Add your own question<textarea className="field" value={custom} maxLength={500} onChange={(e) => setCustom(e.target.value)} /></label>
          <label className="block">Priority of new question
            <select className="field max-w-xs capitalize" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <button className="btn" disabled={!custom.trim()} onClick={add}>Add question</button>
        </div>
        {answered.length > 0 && <><h2 className="mt-6 mb-2 text-xl font-semibold">Answered ({answered.length})</h2>{list(answered)}<p className="mt-1 text-sm text-muted">Recording an answer does not change a requirement’s label.</p></>}
        {deleted.length > 0 && (
          <button className="btn-quiet mt-3" onClick={() => store(deleted.reduce((p, q) => setQuestion(p, q, { deleted: false }), project))}>Restore {deleted.length} deleted</button>
        )}
      </div>
      <section aria-label="Client clarification report" className="card mt-6 p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
          <h2 className="mr-auto text-xl font-semibold">Client clarification report</h2>
          <CopyButton label="Copy report" text={text} />
          <button className="btn-quiet" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
        <pre className="font-sans whitespace-pre-wrap break-words">{text}</pre>
      </section>
    </>
  );
}
