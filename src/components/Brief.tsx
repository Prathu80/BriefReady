'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addSection, approvalState, approve, buildBrief, composeBrief, editSection, removeSection, resetSection, type Section } from '@/lib/brief';
import type { Project } from '@/lib/types';
import { CopyButton } from './ui';

type Save = (next: Project) => boolean;

function Editor({ project, s, save }: { project: Project; s: Section; save: Save }) {
  const [before, setBefore] = useState<Project | null>(null);
  return (
    <section className="card p-4" aria-label={s.title}>
      <h3 className="text-lg font-semibold">{s.title}</h3>
      {s.edited && <p className="text-sm text-brand">Edited by you</p>}
      {s.changedSince && <p role="status" className="note my-1 border-unclear text-sm">The project changed after you edited this section. Reset it to see the new draft.</p>}
      {before ? (
        <label className="block text-sm">Text of {s.title} (saves as you type)
          <textarea className="field min-h-40" value={s.body} onChange={(e) => save(editSection(project, s, e.target.value))} />
        </label>
      ) : <p className="mt-1 whitespace-pre-wrap break-words">{s.body}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {before ? (
          <>
            <button className="btn" onClick={() => setBefore(null)}>Save changes</button>
            <button className="btn-quiet" onClick={() => { save(before); setBefore(null); }}>Cancel</button>
          </>
        ) : <button className="btn-quiet" onClick={() => setBefore(project)}>Edit</button>}
        {s.edited && !before && <button className="btn-quiet" onClick={() => confirm('Discard your text for this section?') && save(resetSection(project, s.id))}>Reset</button>}
        <button className="btn-quiet" onClick={() => (!s.custom || confirm(`Delete “${s.title}”?`)) && save(removeSection(project, s, true))}>Remove</button>
      </div>
      {s.refs.length > 0 && (
        <p className="mt-2 text-sm">Sources{s.edited && ' of the original draft'}:{' '}
          {s.refs.map((n) => <Link key={n} className="mr-2 text-brand underline" href={`/projects/${project.id}/trace?item=${n}`}>{project.items[n].id ?? `R${n + 1}`}</Link>)}
        </p>
      )}
    </section>
  );
}

export function Brief({ project, save }: { project: Project; save: Save }) {
  const [preview, setPreview] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [by, setBy] = useState('');
  const all = buildBrief(project);
  const shown = all.filter((s) => !s.removed);
  const removed = all.filter((s) => s.removed);
  const approval = approvalState(project);
  const print = () => {
    const old = document.title;
    document.title = `${project.name} - project brief`; // suggested PDF file name
    window.print();
    document.title = old;
  };
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <button className="btn-quiet" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview'}</button>
        <CopyButton label="Copy complete brief" text={composeBrief(project)} />
        <button className="btn" onClick={print}>Export as PDF</button>
      </div>
      {approval !== 'none' && (
        <p className={`note mb-4 print:hidden ${approval === 'current' ? 'border-confirmed' : 'border-unclear'}`}>
          {approval === 'current' ? 'You recorded client approval of this version' : 'The brief changed after the recorded approval'}: {project.brief!.approval!.by}, {new Date(project.brief!.approval!.at).toLocaleString()}.
        </p>
      )}
      <div className={`${preview ? '' : 'hidden'} print:block`}>
        <article aria-label="Brief preview" className="card p-6 print:border-0 print:p-0 print:shadow-none">
          <h2 className="mb-1 text-2xl font-bold">Project brief: {project.name}</h2>
          {approval === 'current' && <p className="text-sm">Approval recorded: {project.brief!.approval!.by}, {new Date(project.brief!.approval!.at).toLocaleDateString()}</p>}
          {shown.map((s, n) => (
            <section key={s.id} className="mt-4">
              <h3 className="font-bold break-after-avoid">{n + 1}. {s.title}</h3>
              <p className="whitespace-pre-wrap break-words">{s.body}</p>
            </section>
          ))}
        </article>
      </div>
      {!preview && (
        <div className="space-y-3 print:hidden">
          {shown.map((s) => <Editor key={s.id} project={project} s={s} save={save} />)}
          {removed.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">Removed:
              {removed.map((s) => <button key={s.id} className="btn-quiet" onClick={() => save(removeSection(project, s, false))}>Restore {s.title}</button>)}
            </div>
          )}
          <div className="card space-y-2 p-4">
            <h3 className="font-semibold">Add a custom section</h3>
            <label className="block">Section title<input className="field" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
            <label className="block">Section text<textarea className="field" value={body} onChange={(e) => setBody(e.target.value)} /></label>
            <button className="btn" disabled={!title.trim() || !body.trim()} onClick={() => { if (save(addSection(project, title.trim(), body.trim()))) { setTitle(''); setBody(''); } }}>Add section</button>
          </div>
          <div className="card space-y-2 p-4">
            <h3 className="font-semibold">Record client approval</h3>
            <p className="text-sm text-muted">This is your own note that the client agreed to the text as it is now. It is not a signature.</p>
            <label className="block">Approved by<input className="field max-w-sm" value={by} maxLength={80} onChange={(e) => setBy(e.target.value)} /></label>
            <button className="btn" disabled={!by.trim()} onClick={() => { save(approve(project, by.trim())); setBy(''); }}>Record approval</button>
          </div>
        </div>
      )}
    </>
  );
}
