'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { AnalysisResult, AnalyzeInput, MAX_CHARS } from '@/lib/schema';
import { SAMPLES } from '@/lib/samples';
import { PROJECT_TYPES, type Project, type ProjectType } from '@/lib/types';
import { carryOver } from '@/lib/edit';
import { DRAFT_KEY } from '@/lib/storage';
import { useStore } from './store';

export function RequestForm({ project, onDone }: { project?: Project; onDone: (id: string) => void }) {
  const { projects, save } = useStore();
  const [title, setTitle] = useState(project?.name ?? '');
  const [type, setType] = useState<ProjectType>(project?.type ?? 'website');
  const [request, setRequest] = useState(project?.request ?? '');
  const [live, setLive] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; offerDemo: boolean } | null>(null);

  // Unsent input for a new project survives refresh and navigation.
  useEffect(() => {
    if (project) return;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
      if (d) { setTitle(d.title); setType(d.type); setRequest(d.request); }
    } catch { /* an unreadable draft is ignored */ }
  }, [project]);
  const draft = (patch: object) => {
    if (project) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, type, request, ...patch })); } catch { /* storage full */ }
  };

  useEffect(() => {
    fetch('/api/analyze').then((r) => r.json()).then((d) => setLive(Boolean(d.liveAvailable))).catch(() => setLive(null));
  }, []);

  const overwriteOk = () =>
    !project?.items.length || confirm('This re-runs the classification and replaces brief edits. Manual changes are kept if the request text is unchanged. Continue?');

  const store = (extra: Pick<Project, 'items' | 'analysis'>) => {
    const next: Project = {
      ...project, // keep brief edits, change log and questions
      id: project?.id ?? crypto.randomUUID(), createdAt: project?.createdAt ?? new Date().toISOString(),
      name: title.trim(), type, request: request.trim(), ...extra,
    };
    if (project && project.request === next.request && next.items.length) next.items = carryOver(project.items, next.items);
    const list = project ? projects.map((p) => (p.id === next.id ? next : p)) : [next, ...projects];
    if (!save(list)) return;
    if (!project) localStorage.removeItem(DRAFT_KEY);
    onDone(next.id);
  };

  const validate = (mode: 'live' | 'demo') => {
    const input = AnalyzeInput.safeParse({ title, projectType: type, request, mode });
    if (input.success) return input.data;
    setProblem({ message: input.error.issues[0].message, offerDemo: false });
  };

  const run = async (mode: 'live' | 'demo') => {
    const input = validate(mode);
    if (!input || !overwriteOk()) return;
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        signal: AbortSignal.timeout(65_000),
      });
      const data = await res.json();
      if (!res.ok) {
        setProblem({ message: data.error?.message ?? 'Analysis failed. Try again.', offerDemo: mode === 'live' && data.error?.code !== 'INVALID' });
      } else {
        const result = AnalysisResult.parse(data);
        store({ items: result.items, analysis: result.analysis });
      }
    } catch {
      setProblem({ message: 'No usable answer from the server. Check your connection and try again.', offerDemo: false });
    }
    setBusy(false);
  };

  const submit = (e: FormEvent) => { e.preventDefault(); run('live'); };
  const saveOnly = () => validate('demo') && overwriteOk() && store({ items: [] });

  return (
    <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
      {live === false && (
        <p className="note border-unclear">Live AI is not configured on this server. You can run demo mode, which uses keyword rules and is not AI.</p>
      )}
      <fieldset disabled={busy} className="space-y-4">
        {!project && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Try a sample:</span>
            {SAMPLES.map((s) => (
              <button type="button" key={s.title} className="btn-quiet" onClick={() => { setTitle(s.title); setType(s.type); setRequest(s.request); setProblem(null); draft(s); }}>{s.title}</button>
            ))}
          </div>
        )}
        <label className="block font-semibold">Project title
          <input className="field" value={title} maxLength={80} onChange={(e) => { setTitle(e.target.value); draft({ title: e.target.value }); }} />
        </label>
        <label className="block font-semibold">Project category
          <select className="field" value={type} onChange={(e) => { setType(e.target.value as ProjectType); draft({ type: e.target.value }); }}>
            {Object.entries(PROJECT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block font-semibold">Client request
          <textarea className="field min-h-48" value={request} onChange={(e) => { setRequest(e.target.value); draft({ request: e.target.value }); }} placeholder="Paste the client’s message" />
        </label>
        <p className={`text-sm ${request.length > MAX_CHARS ? 'text-missing' : 'text-muted'}`}>
          {request.length} of {MAX_CHARS} characters. Analysing sends this text to the server{live ? ' and to Google Gemini' : ''}. Leave out personal or confidential details.
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="btn">{busy ? 'Analysing…' : 'Analyse request'}</button>
          {live === false && <button type="button" className="btn-quiet" onClick={() => run('demo')}>Run demo mode (not AI)</button>}
          <button type="button" className="btn-quiet" onClick={saveOnly}>Save without analysing</button>
          <button type="button" className="btn-quiet" onClick={() => { setRequest(''); setProblem(null); draft({ request: '' }); }}>Clear request</button>
        </div>
      </fieldset>
      {busy && <p role="status" className="animate-pulse text-muted">Reading the request. This can take up to a minute.</p>}
      {problem && (
        <div role="alert" className="note border-missing">
          <p>{problem.message}</p>
          {problem.offerDemo && <button type="button" className="btn-quiet mt-2" onClick={() => run('demo')}>Use demo mode instead</button>}
        </div>
      )}
    </form>
  );
}
