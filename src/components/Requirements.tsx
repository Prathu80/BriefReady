'use client';
import Link from 'next/link';
import { useState } from 'react';
import { managedQuestions, numbered } from '@/lib/questions';
import { CATEGORIES } from '@/lib/schema';
import { FLAG_LABEL } from '@/lib/commitment';
import { refuse, undo, updateItem, type Patch } from '@/lib/edit';
import { count } from '@/lib/brief';
import { kindOf, needsHuman } from '@/lib/intelligence';
import { sources } from '@/lib/trace';
import type { Item, Project, Status } from '@/lib/types';
import { useStore } from './store';
import { Badge, CopyButton, LABEL } from './ui';

const ORDER: Status[] = ['conflicting', 'unclear', 'confirmed', 'missing'];
const PANEL: Record<Status, string> = {
  confirmed: 'Confirmed requirements', unclear: 'Unclear requirements',
  missing: 'Missing information', conflicting: 'Conflicting information',
};
const label = (key?: string) => CATEGORIES.find((c) => c.key === key)?.label;

function Card({ item, onChange, onShow }: { item: Item; onChange: (p: Patch) => void; onShow: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [note, setNote] = useState(item.note ?? '');
  const [problem, setProblem] = useState('');
  const apply = (patch: Patch) => {
    const no = refuse(item, patch);
    setProblem(no ?? '');
    if (!no) onChange(patch);
    return !no;
  };
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge status={item.status} />
        <span className="text-sm text-muted">{[item.id, label(item.category), item.quote && `${kindOf(item)}, explicit`].filter(Boolean).join(' · ')}</span>
        {needsHuman(item) && <span className="text-sm font-semibold text-unclear">Needs human check</span>}
        {item.resolved && <span className="rounded-full border border-line px-2 text-sm">Resolved</span>}
        {(item.statusByUser || item.textByUser) && <span className="text-sm text-brand">Changed by you</span>}
      </div>
      <p className="mt-2 font-semibold break-words">{item.text}</p>
      {item.quote && <p className="break-words text-muted">Evidence: “{item.sentence ?? item.quote}”</p>}
      {item.question && !item.resolved && item.status !== 'confirmed' && <p>Ask: {item.question}</p>}
      {item.note && <p className="note mt-1 border-brand">Note: {item.note}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="text-sm">Classification{' '}
          <select className="rounded-md border border-slate-400 bg-white p-1.5" value={item.status} onChange={(e) => apply({ status: e.target.value as Status })}>
            {ORDER.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
          </select>
        </label>
        <button className="btn-quiet" aria-expanded={editing} onClick={() => { setText(item.text); setNote(item.note ?? ''); setEditing(!editing); }}>Edit and add note</button>
        <button className="btn-quiet" onClick={() => apply({ resolved: !item.resolved })}>{item.resolved ? 'Reopen' : 'Mark resolved'}</button>
        {item.quote && <button className="btn-quiet" onClick={onShow}>Show in request</button>}
      </div>
      {editing && (
        <div className="mt-2 space-y-2">
          <label className="block">Description<textarea className="field" value={text} maxLength={400} onChange={(e) => setText(e.target.value)} /></label>
          <label className="block">Note<textarea className="field" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} /></label>
          <button className="btn" onClick={() => apply({ text: text.trim(), note: note.trim() }) && setEditing(false)}>Save changes</button>
        </div>
      )}
      {problem && <p role="alert" className="mt-2 text-missing">{problem}</p>}
      {item.explanation && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-brand">How this was classified</summary>
          <p className="mt-1">{item.explanation}{item.statusByUser && ` You changed it to ${LABEL[item.status]}.`}</p>
          {item.confidence != null && <p>Model’s self-rated confidence: {Math.round(item.confidence * 100)}%. The label does not depend on it alone.</p>}
          {item.start !== undefined && <p>Evidence at characters {item.start + 1} to {item.end}</p>}
        </details>
      )}
    </li>
  );
}

export function Requirements({ project }: { project: Project }) {
  const { projects, save } = useStore();
  const [picked, setPicked] = useState<Item>();
  const { items, analysis, request } = project;
  const store = (next: Project) => next !== project && save(projects.map((p) => (p.id === next.id ? next : p)));

  const shown = sources(project).find((s) => s.id === (picked?.source ?? 'original'))!;
  let a = picked?.start, b = picked?.end;
  if (picked?.quote && a === undefined && request.includes(picked.quote)) {
    a = request.indexOf(picked.quote);
    b = a + picked.quote.length;
  }
  const show = (i: Item) => {
    setPicked(i);
    const el = document.getElementById('original');
    el?.focus();
    el?.scrollIntoView({ block: 'center' });
  };
  // One warning per sentence and wording type, however many requirements came from it.
  const warnings = [...new Map(items.filter((i) => !i.superseded && !i.resolved && i.flags?.some((f) => f !== 'negation'))
    .map((i) => [`${i.sentence}|${i.flags!.join()}`, i])).values()];
  const questions = numbered(managedQuestions(project).open);

  return (
    <>
      <h2 className="mb-2 text-xl font-semibold">{shown.label}</h2>
      <p className="card mb-4 p-4 whitespace-pre-wrap break-words" id="original" tabIndex={-1}>
        {a === undefined ? shown.text : <>{shown.text.slice(0, a)}<mark className="bg-amber-200">{shown.text.slice(a, b)}</mark>{shown.text.slice(b)}</>}
      </p>
      {analysis && (
        <p className={`note mb-4 ${analysis.mode === 'demo' ? 'border-unclear' : 'border-confirmed'}`}>
          <strong>{analysis.mode === 'demo' ? 'Demo mode: keyword rules, not AI.' : `Live AI analysis by ${analysis.model}.`}</strong>
          {analysis.downgraded > 0 && ` The app’s checks lowered ${analysis.downgraded} point(s) from Confirmed.`}
          {analysis.discarded > 0 && ` ${analysis.discarded} unsupported point(s) were removed.`}
        </p>
      )}
      {warnings.length > 0 && (
        <section className="note mb-4 border-unclear" aria-label="Commitment Check warnings">
          <h2 className="font-semibold">Commitment Check: {warnings.length} warning(s)</h2>
          <ul className="list-disc pl-5">
            {warnings.map((i, n) => (
              <li key={n} className="break-words"><strong>{i.flags!.filter((f) => f !== 'negation').map((f) => FLAG_LABEL[f]).join(', ')}:</strong> “{i.sentence}”</li>
            ))}
          </ul>
        </section>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ORDER.map((s) => <a key={s} href={`#panel-${s}`} className="btn-quiet">{LABEL[s]} {count(items, s)}</a>)}
        <button className="btn-quiet ml-auto disabled:opacity-50" disabled={!project.history?.length} onClick={() => store(undo(project))}>Undo last change</button>
      </div>
      {ORDER.map((s) => (
        <section key={s} id={`panel-${s}`} aria-label={PANEL[s]} className="mb-6 scroll-mt-20">
          <h2 className="mb-2 text-lg font-semibold">{PANEL[s]} ({count(items, s)})</h2>
          {count(items, s) === 0 ? <p className="text-muted">None.</p> : (
            <ul className="card divide-y divide-line">
              {items.map((i, n) => i.status === s && !i.superseded && (
                <Card key={`${i.id ?? n}-${i.text}-${i.note}`} item={i} onChange={(patch) => store(updateItem(project, n, patch))} onShow={() => show(i)} />
              ))}
            </ul>
          )}
        </section>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Link className="btn" href={`/projects/${project.id}/questions`}>Manage client questions</Link>
        {questions && <CopyButton label="Copy all questions" text={questions} />}
      </div>
    </>
  );
}
