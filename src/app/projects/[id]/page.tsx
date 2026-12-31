'use client';
import { useState } from 'react';
import { ProjectFrame } from '@/components/ProjectFrame';
import { RequestForm } from '@/components/RequestForm';
import { Requirements } from '@/components/Requirements';
import { IntelligencePanel } from '@/components/Intelligence';
import Link from 'next/link';
import { scopeOf, scopeStats } from '@/lib/scope';
import { Coverage } from '@/components/ui';

export default function ProjectDetail() {
  const [editing, setEditing] = useState(false);
  return (
    <ProjectFrame>
      {(p, save) => (
        <>
          {p.replies?.length ? (
            <p className="note mb-4 border-brand">The original request is locked because client replies build on it. Add further changes as a new reply.</p>
          ) : (
            <button className="btn-quiet mb-4" onClick={() => setEditing(!editing)}>{editing ? 'Cancel editing' : 'Edit or re-analyse'}</button>
          )}
          {editing ? <RequestForm project={p} onDone={() => setEditing(false)} /> : (
            <>
              <div className="mb-4"><Coverage project={p} /></div>
              {scopeOf(p).baselines.length > 0 && (
                <Link href={`/projects/${p.id}/scope`} className="card mb-4 flex flex-wrap gap-4 p-4" aria-label="Scope changes summary">
                  {Object.entries(scopeStats(p)).filter(([k]) => /^(New|Modified|Removed|Unchanged|Pending)/.test(k)).map(([k, v]) => <span key={k}>{k}: <strong>{v}</strong></span>)}
                </Link>
              )}
              <IntelligencePanel project={p} save={save} />
              <Requirements key={p.analysis?.analysedAt ?? p.request} project={p} />
            </>
          )}
        </>
      )}
    </ProjectFrame>
  );
}
