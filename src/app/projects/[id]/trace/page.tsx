'use client';
import { useEffect, useState } from 'react';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Badge } from '@/components/ui';
import { trace, type Use } from '@/lib/trace';
import type { Item, Project } from '@/lib/types';

const USE: Record<Use, [string, string]> = {
  used: ['Used in brief', 'border-confirmed'], open: ['Listed as an open point', 'border-unclear'],
  replaced: ['Replaced by a later reply', 'border-brand'], unused: ['Not used', 'border-slate-400'],
};

function View({ project }: { project: Project }) {
  const [picked, setPicked] = useState<number | null>(null);
  const { sources, weak, modified } = trace(project);
  const select = (n: number) => {
    setPicked(n);
    setTimeout(() => document.querySelector('[data-hit="true"]')?.scrollIntoView({ block: 'center' }), 50);
  };
  useEffect(() => {
    const n = new URLSearchParams(location.search).get('item');
    if (n !== null && project.items[Number(n)]) select(Number(n));
    const s = new URLSearchParams(location.search).get('s');
    if (s) setTimeout(() => {
      const li = [...document.querySelectorAll('li.note')].find((e) => e.querySelector('p')?.textContent === s);
      li?.classList.add('!bg-amber-100'); li?.scrollIntoView({ block: 'center' });
    }, 50);
  }, []); // only on first load
  const chosen: Item | undefined = picked === null ? undefined : project.items[picked];
  const name = (n: number) => project.items[n].id ?? `R${n + 1}`;
  const list = (title: string, rows: { item: Item; n: number }[], none: string) => (
    <section className="mb-6" aria-label={title}>
      <h2 className="mb-2 text-xl font-semibold">{title} ({rows.length})</h2>
      {rows.length ? (
        <ul className="card divide-y divide-line">
          {rows.map(({ item, n }) => (
            <li key={n} className="flex flex-wrap items-center gap-2 p-3">
              <Badge status={item.status} /><span className="mr-auto break-words">{name(n)} {item.text}</span>
              <button className="btn-quiet" onClick={() => select(n)}>Show source</button>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">{none}</p>}
    </section>
  );
  return (
    <>
      {chosen && (
        <p role="status" className="note mb-4 border-brand break-words">
          <strong>{name(picked!)}:</strong> {chosen.text}. {chosen.quote ? `Evidence: “${chosen.quote}”` : 'No source quotation exists for this item.'}
        </p>
      )}
      {sources.map((s) => (
        <section key={s.id} className="mb-6" aria-label={s.label}>
          <h2 className="mb-2 text-xl font-semibold">{s.label}</h2>
          <p className="mb-2 text-sm text-muted">{s.sentences.filter((x) => x.use === 'used').length} of {s.sentences.length} sentences support confirmed points; {s.sentences.filter((x) => x.use === 'unused').length} not used.</p>
          <ul className="space-y-2">
            {s.sentences.map((x) => {
              const hit = picked !== null && x.refs.includes(picked);
              return (
                <li key={x.start} data-hit={hit} className={`note ${USE[x.use][1]} ${hit ? '!bg-amber-100' : ''}`}>
                  <p className="break-words">{x.text}</p>
                  <p className="text-sm text-muted">{USE[x.use][0]}
                    {x.refs.map((n) => <button key={n} className="ml-2 text-brand underline" onClick={() => select(n)}>{name(n)}</button>)}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {list('Requirements without sufficient evidence', weak, 'Every stated requirement has a quotation.')}
      {list('Manually modified requirements', modified, 'You have not changed any requirement.')}
    </>
  );
}

export default function Trace() {
  return <ProjectFrame>{(p) => <View project={p} />}</ProjectFrame>;
}
