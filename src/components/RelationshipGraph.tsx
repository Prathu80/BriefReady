'use client';
import cytoscape, { type Core } from 'cytoscape';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { analytics, buildGraph, KINDS, neighbours, validate } from '@/lib/graph';
import { indirect } from '@/lib/deps';
import type { Project } from '@/lib/types';

const COLOR = { statement: '#64748b', confirmed: '#15803d', unclear: '#b45309', missing: '#dc2626', conflicting: '#7e22ce', feature: '#1d4ed8', dependency: '#0e7490', question: '#be185d', acceptance: '#4d7c0f', approval: '#111827' };

export function RelationshipGraph({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const graph = useMemo(() => buildGraph(project), [project]);
  const [off, setOff] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [depsOnly, setDepsOnly] = useState(false);
  const checks = useMemo(() => validate(graph), [graph]);
  const links = useMemo(() => graph.edges.filter((e) => e.rel === 'depends on').map((e) => ({ from: e.source, to: e.target })), [graph]);
  const box = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const inDeps = new Set(links.flatMap((l) => [l.from, l.to]));
  const shown = graph.nodes.filter((n) => (depsOnly ? inDeps.has(n.id) : !off.includes(n.kind)));
  const query = useDeferredValue(search).trim().toLowerCase();
  const ids = shown.map((n) => n.id).join();
  const matches = query ? shown.filter((n) => n.label.toLowerCase().includes(query)) : shown;
  const node = graph.nodes.find((n) => n.id === selected);

  useEffect(() => {
    const has = new Set(ids.split(','));
    const c = cytoscape({
      container: box.current,
      elements: [
        ...graph.nodes.filter((n) => has.has(n.id)).map((n) => ({ data: { id: n.id, short: n.label.length > 30 ? `${n.label.slice(0, 29)}…` : n.label, color: COLOR[n.kind] } })),
        ...graph.edges.filter((e) => has.has(e.source) && has.has(e.target)).map((e) => ({ data: { ...e }, classes: e.suggested ? 'suggested' : '' })),
      ],
      style: [
        { selector: 'node', style: { 'background-color': 'data(color)', label: 'data(short)', color: '#0f172a', 'font-size': 10, 'text-wrap': 'wrap', 'text-max-width': '110px', 'text-valign': 'bottom', 'text-background-color': '#ffffff', 'text-background-opacity': 0.85, 'min-zoomed-font-size': 6 } },
        { selector: 'edge', style: { width: 1.5, 'line-color': '#94a3b8', 'target-arrow-color': '#94a3b8', 'target-arrow-shape': 'triangle', 'curve-style': 'bezier', label: 'data(rel)', 'font-size': 8, color: '#475569', 'min-zoomed-font-size': 8 } },
        { selector: '.suggested', style: { 'line-style': 'dashed' } },
        { selector: '.dim', style: { opacity: 0.12 } },
      ],
      // The force layout is slow on big graphs, so those use a grid.
      layout: depsOnly && has.size <= 250 ? { name: 'breadthfirst', directed: true } : has.size > 250 ? { name: 'grid' } : { name: 'cose', animate: false, nodeDimensionsIncludeLabels: true },
    });
    c.on('tap', 'node', (e) => setSelected(e.target.id()));
    c.on('tap', (e) => { if (e.target === c) setSelected(''); });
    cy.current = c;
    return () => { c.destroy(); cy.current = null; };
  }, [graph, ids, depsOnly]);

  useEffect(() => {
    const c = cy.current;
    if (!c) return;
    c.elements().removeClass('dim');
    const n = c.getElementById(selected);
    if (n.nonempty()) c.elements().not(n.closedNeighborhood()).addClass('dim');
  }, [selected, graph, ids, depsOnly]);

  const zoom = (f: number) => cy.current?.zoom({ level: cy.current.zoom() * f, renderedPosition: { x: cy.current.width() / 2, y: cy.current.height() / 2 } });
  const png = () => {
    const a = document.createElement('a');
    a.href = cy.current!.png({ full: true, bg: '#ffffff', maxWidth: 4000, maxHeight: 4000 });
    a.download = 'relationship-graph.png';
    a.click();
  };
  const label = (id: string) => graph.nodes.find((n) => n.id === id)?.label;

  return (
    <div className="space-y-4">
      <dl className="card grid grid-cols-2 gap-2 p-4 sm:grid-cols-3">
        {Object.entries(analytics(graph)).map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="text-2xl font-bold">{v}</dd></div>)}
      </dl>
      <div className="card space-y-3 p-4 print:hidden">
        <label className="block"><input type="checkbox" checked={depsOnly} onChange={() => setDepsOnly(!depsOnly)} /> Dependency view (arrows point to what is needed first)</label>
        <fieldset className="flex flex-wrap gap-3"><legend className="font-semibold">Show</legend>
          {KINDS.map((k) => <label key={k} style={{ color: COLOR[k] }}><input type="checkbox" checked={!off.includes(k)} onChange={() => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])} /> {k}</label>)}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className="btn-quiet" onClick={() => zoom(1.3)}>Zoom in</button><button className="btn-quiet" onClick={() => zoom(1 / 1.3)}>Zoom out</button>
          <button className="btn-quiet" onClick={() => cy.current?.fit(undefined, 20)}>Fit</button><button className="btn-quiet" onClick={png}>Save image</button>
          <button className="btn-quiet" onClick={() => window.print()}>Print report</button>
        </div>
        <div ref={box} className="h-[65vh] w-full rounded-md border border-line bg-white" aria-label="Relationship graph. The list below gives the same information." />
        <p className="text-muted">Drag to pan. Solid lines come from recorded evidence or your actions. Dashed lines are suggested by rules and not verified.</p>
        <label className="block">Search<input className="field" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <ul className="max-h-48 overflow-auto">{matches.slice(0, 100).map((n) => <li key={n.id}><button className="cursor-pointer text-left underline" aria-pressed={n.id === selected} onClick={() => { setSelected(n.id); cy.current?.center(cy.current.getElementById(n.id)); }}>{n.kind}: {n.label}</button></li>)}{matches.length > 100 && <li>{matches.length - 100} more. Search to narrow the list.</li>}</ul>
      </div>
      {node && (
        <section className="card p-4 print:hidden" aria-live="polite">
          <h2 className="font-semibold break-words">{node.label}</h2>
          <p>{node.kind}{node.unused && ', not used by any requirement'}{node.noEvidence && ', no supporting evidence'}{node.edited && ', edited by you'}</p>
          <ul>{neighbours(graph, node.id).map(({ edge, other }) => (
            <li key={edge.id} className="border-t border-line py-1">{edge.source === node.id ? edge.rel : `← ${edge.rel}`}{edge.suggested && ' (suggested by rules)'}{edge.quote && ` (client said: “${edge.quote}”)`}: <button className="cursor-pointer text-left underline" onClick={() => setSelected(other.id)}>{other.label}</button>
              {edge.suggested && <button className="btn-quiet ml-2" onClick={() => save({ ...project, verifiedLinks: [...(project.verifiedLinks ?? []), edge.id] })}>Mark verified</button>}
              {!edge.suggested && project.verifiedLinks?.includes(edge.id) && <button className="btn-quiet ml-2" onClick={() => save({ ...project, verifiedLinks: project.verifiedLinks!.filter((x) => x !== edge.id) })}>Undo verify</button>}
            </li>))}</ul>
          {indirect(links, node.id).length > 0 && <p>Also needs indirectly: {indirect(links, node.id).map(label).join(', ')}</p>}
          <Link className="underline" href={`/projects/${project.id}/trace${/^r\d/.test(node.id) ? `?item=${node.id.slice(1)}` : node.id.startsWith('s:') ? `?s=${encodeURIComponent(node.label)}` : ''}`}>See source evidence</Link>
        </section>
      )}
      <details className="card p-4 print:hidden"><summary className="cursor-pointer font-semibold">Graph checks</summary>
        {Object.entries(checks).map(([k, v]) => <div key={k}><p className="font-semibold">{k} ({v.length})</p><ul className="list-disc pl-5">{v.slice(0, 20).map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul></div>)}
      </details>
      <section className="hidden print:block"><h2 className="font-semibold">Relationships</h2>
        <ul>{graph.edges.map((e) => <li key={e.id}>{label(e.source)} → {e.rel}{e.suggested && ' (suggested)'} → {label(e.target)}</li>)}</ul>
        <h2 className="font-semibold">Unused statements</h2>
        <ul>{graph.nodes.filter((n) => n.unused).map((n) => <li key={n.id}>{n.label}</li>)}</ul>
      </section>
    </div>
  );
}
