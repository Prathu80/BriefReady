'use client';
import { useState } from 'react';
import { useStore } from '@/components/store';
import { Empty, Loading, PageHead, ProjectList } from '@/components/ui';

export default function Projects() {
  const { projects, ready, save } = useStore();
  const [q, setQ] = useState('');
  if (!ready) return <Loading />;
  const shown = projects.filter((p) => `${p.name} ${p.request}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHead title="My projects">Every request saved in this browser.</PageHead>
      {!projects.length ? <Empty title="No projects yet">Saved requests appear here.</Empty> : (
        <>
          <label className="mb-4 block font-semibold">Search projects
            <input type="search" className="field max-w-sm" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {shown.length ? (
            <ProjectList projects={shown} onRename={(p, name) => save(projects.map((x) => (x.id === p.id ? { ...x, name } : x)))} onDelete={(p) => confirm(`Delete “${p.name}”?`) && save(projects.filter((x) => x.id !== p.id))} />
          ) : <p className="text-muted">No project matches that search.</p>}
        </>
      )}
    </>
  );
}
