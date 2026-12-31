/** Relationship graph built only from the project's own analysis. Nothing is hardcoded and no AI is called. */
import { approvalState } from './brief.ts';
import { buildChecklist } from './checklist.ts';
import { cycles, dependencies as featureDeps } from './deps.ts';
import { analyseIntelligence } from './intelligence.ts';
import { managedQuestions } from './questions.ts';
import { trace } from './trace.ts';
import type { Item, Project } from './types.ts';

export const KINDS = ['statement', 'confirmed', 'unclear', 'missing', 'conflicting', 'feature', 'dependency', 'question', 'acceptance', 'approval'] as const;
export type Kind = (typeof KINDS)[number];
export interface GNode { id: string; kind: Kind; label: string; unused?: boolean; noEvidence?: boolean; edited?: boolean }
export interface GEdge { id: string; source: string; target: string; rel: string; suggested: boolean; quote?: string }

const slug = (s: string) => s.toLowerCase().replace(/\W+/g, '-');

export function buildGraph(p: Project) {
  const nodes = new Map<string, GNode>(), edges = new Map<string, GEdge>();
  const node = (n: GNode) => { if (!nodes.has(n.id)) nodes.set(n.id, n); return n.id; };
  const link = (source: string, target: string, rel: string, suggested = false) => {
    const id = `${source}>${rel}>${target}`;
    if (source !== target) edges.set(id, { id, source, target, rel, suggested: suggested && !p.verifiedLinks?.includes(id) });
  };
  const live = p.items.map((item, n) => ({ item, id: `r${n}` })).filter((e) => !e.item.superseded);
  const idOf = new Map<Item, string>(live.map((e) => [e.item, e.id]));
  for (const { item: i, id } of live) node({
    id, label: i.text, kind: i.category === 'acceptance' && i.status === 'confirmed' ? 'acceptance' : i.status,
    noEvidence: i.status !== 'missing' && !i.quote, edited: !!(i.statusByUser || i.textByUser),
  });

  for (const s of trace(p).sources) s.sentences.forEach((x, n) => {
    const sid = node({ id: `s:${s.id}:${n}`, kind: 'statement', label: x.text, unused: x.use === 'unused' });
    for (const r of x.refs) if (nodes.has(`r${r}`)) link(`r${r}`, sid, 'extracted from');
  });

  const state = managedQuestions(p);
  const questions = [...state.open, ...state.answered];
  for (const q of questions) node({ id: q.id, kind: 'question', label: q.text });
  for (const row of buildChecklist(p)) for (const i of row.items)
    if (i.status !== 'confirmed' && !i.resolved && idOf.has(i) && nodes.has(`q:${row.topic.key}`)) link(idOf.get(i)!, `q:${row.topic.key}`, 'requires clarification');
  for (const { item: i, id } of live) {
    const q = `i:${i.category}:${i.start}`;
    if (nodes.has(q)) link(id, q, 'requires clarification');
    for (const o of live) if (i.conflictId && o.item.conflictId === i.conflictId && id < o.id) link(id, o.id, 'conflicts with');
  }

  const deps = featureDeps(p);
  const cap = (name: string) => node({ id: `f:${slug(name)}`, kind: 'feature', label: name });
  for (const d of deps) {
    link(cap(d.from), cap(d.to), 'depends on', !d.stated);
    const e = edges.get(`f:${slug(d.from)}>depends on>f:${slug(d.to)}`);
    if (e) e.quote = d.quote;
  }

  const { dependencies } = analyseIntelligence(p);
  for (const d of dependencies) {
    const f = node({ id: `f:${slug(d.feature)}`, kind: 'feature', label: d.feature });
    // A need that is itself a detected feature joins its node, which forms chains.
    const own = `f:${slug(d.needs)}`;
    const t = nodes.has(own) || dependencies.some((x) => `f:${slug(x.feature)}` === own) ? own : node({ id: `d:${slug(d.needs)}`, kind: 'dependency', label: d.needs + (d.mentioned ? '' : ' (not mentioned)') });
    if (!edges.has(`${f}>depends on>${t}`)) link(f, t, 'depends on', true);
    for (const { item: i, id } of live) if (i.status === 'confirmed' && i.quote && d.quote.includes(i.quote)) link(id, f, 'implemented by', true);
  }

  // Shared wording is only a hint, so these links stay suggested until the user verifies them.
  const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{5,}/g) ?? []);
  for (const a of live) if (nodes.get(a.id)!.kind === 'acceptance') for (const r of live)
    if (r !== a && r.item.status === 'confirmed' && r.item.category !== 'acceptance' && [...words(a.item.text)].some((w) => words(r.item.text).has(w))) link(r.id, a.id, 'validated by', true);

  if (approvalState(p) === 'current') {
    const ap = node({ id: 'approval', kind: 'approval', label: `Approved by ${p.brief!.approval!.by}` });
    for (const { item, id } of live) if (item.status === 'confirmed') link(id, ap, 'approved by');
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
export type Graph = ReturnType<typeof buildGraph>;

export const neighbours = (g: Graph, id: string) => g.edges.filter((e) => e.source === id || e.target === id)
  .map((e) => ({ edge: e, other: g.nodes.find((n) => n.id === (e.source === id ? e.target : e.source))! }));

export function validate(g: Graph) {
  const name = (id: string) => g.nodes.find((n) => n.id === id)!.label;
  const deps = g.edges.filter((e) => e.rel === 'depends on');
  const linked = new Set(g.edges.filter((e) => !['extracted from', 'approved by'].includes(e.rel)).flatMap((e) => [e.source, e.target]));
  const req = g.nodes.filter((n) => /^r\d/.test(n.id));
  return {
    'Circular dependencies': cycles(deps.map((e) => ({ from: e.source, to: e.target }))).map((c) => [...c, c[0]].map(name).join(' → ')),
    'Requirements with no relationships': req.filter((n) => !linked.has(n.id)).map((n) => n.label),
    'Requirements with no source sentence': req.filter((n) => !g.edges.some((e) => e.source === n.id && e.rel === 'extracted from')).map((n) => n.label),
    'Dependencies not backed by client wording': deps.filter((e) => e.suggested).map((e) => `${name(e.source)} → ${name(e.target)}`),
    'Prerequisites not mentioned': g.nodes.filter((n) => n.label.endsWith('(not mentioned)')).map((n) => n.label),
  };
}

export function analytics(g: Graph) {
  const req = g.nodes.filter((n) => /^r\d/.test(n.id));
  const linked = new Set(g.edges.filter((e) => e.rel !== 'extracted from').flatMap((e) => [e.source, e.target]));
  return {
    'Total requirements': req.length,
    'Connected requirements': req.filter((n) => linked.has(n.id)).length,
    'Unresolved nodes': req.filter((n) => ['unclear', 'missing', 'conflicting'].includes(n.kind)).length,
    'Missing dependencies': g.nodes.filter((n) => n.label.endsWith('(not mentioned)')).length,
    'Conflicting relationships': g.edges.filter((e) => e.rel === 'conflicts with').length,
    'Without source evidence': req.filter((n) => n.noEvidence).length,
    'Unused statements': g.nodes.filter((n) => n.unused).length,
    'Manually edited': req.filter((n) => n.edited).length,
    'Unverified links': g.edges.filter((e) => e.suggested).length,
  };
}
