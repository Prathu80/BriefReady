'use client';
import { useMemo, useState } from 'react';
import { analyseIntelligence } from '@/lib/intelligence';
import { decideSuggestion, undoSuggestion } from '@/lib/suggestions';
import type { Project } from '@/lib/types';

export function IntelligencePanel({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const [wording, setWording] = useState<Record<string, string>>({});
  const x = useMemo(() => analyseIntelligence(project), [project]);
  const box = (title: string, count: number, note: string, children: React.ReactNode) => (
    <details className="card mb-3 p-4" open={title === 'Risks'}>
      <summary className="cursor-pointer text-lg font-semibold">{title} ({count})</summary>
      <p className="mb-2 text-sm text-muted">{note}</p>
      {count ? <ul className="divide-y divide-line">{children}</ul> : <p className="text-muted">None found by the current checks.</p>}
    </details>
  );
  return (
    <section aria-label="Project intelligence" className="mb-6">
      <h2 className="mb-2 text-xl font-semibold">Project intelligence</h2>
      {box('Risks', x.risks.length, 'Priority comes from the rule shown, not from AI.', x.risks.map((r, n) => (
        <li key={n} className="py-2 break-words">
          <strong className={r.priority === 'Critical' || r.priority === 'High' ? 'text-missing' : 'text-unclear'}>{r.priority}</strong> · {r.type}: {r.title}
          <span className="block text-sm text-muted">Why: {r.rule}{r.quotes.map((q) => ` “${q}”`)}</span>
        </li>
      )))}
      {box('Suggested considerations', x.considerations.length, 'Not client requirements. Ask before adding any of these.', x.considerations.map((c) => (
        <li key={c.title} className="py-2 break-words">
          <strong>{c.title}</strong> <span className="text-sm text-brand">{c.from === 'AI' ? 'AI suggestion' : 'Rule suggestion'}</span>
          <span className="block">Ask: {c.question}</span>
          <span className="block text-sm text-muted">{c.why} Prompted by “{c.quote}”</span>
          {project.suggestions?.[c.title]?.decision === 'accepted' ? <span className="block text-sm">Added by you as an unclear requirement.</span>
            : project.suggestions?.[c.title]?.decision === 'rejected' ? <button className="btn-quiet" onClick={() => save(undoSuggestion(project, c.title))}>Rejected. Undo</button>
            : <span className="block space-y-1">
              {project.suggestions?.[c.title] && <span className="block text-sm">Marked to ask the client. Copy the question above; it is not sent automatically.</span>}
              <input className="field" aria-label={`Wording for ${c.title}`} value={wording[c.title] ?? c.title} onChange={(e) => setWording({ ...wording, [c.title]: e.target.value })} />
              {([['accepted', 'Accept'], ['clarify', 'Ask to clarify'], ['rejected', 'Reject']] as const).map(([d, l]) => <button key={d} className="btn-quiet mr-2" onClick={() => save(decideSuggestion(project, c, d, wording[c.title]))}>{l}</button>)}
            </span>}
        </li>
      )))}
      {box('Dependencies', x.dependencies.length, 'What a requested feature usually relies on.', x.dependencies.map((d, n) => (
        <li key={n} className="py-2 break-words">
          {d.feature} → <strong>{d.needs}</strong> <span className="text-sm text-muted">({d.mentioned ? 'mentioned in the text' : 'not mentioned'}). {d.why}</span>
        </li>
      )))}
    </section>
  );
}
