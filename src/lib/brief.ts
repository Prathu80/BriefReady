import { type BriefState, type Item, type Project, type Status } from './types.ts';
import { buildChecklist, DONE_WORDS } from './checklist.ts';
import { managedQuestions, numbered } from './questions.ts';

/** Items that still count; ones replaced by a client reply are kept only for tracing. */
export const active = (items: Item[]) => items.filter((i) => !i.superseded);
export const count = (items: Item[], s: Status) => active(items).filter((i) => i.status === s).length;

/** True if any part of the project came from keyword rules instead of AI. */
export const usedDemo = (p: Project) => p.analysis?.mode === 'demo' || !!p.replies?.some((r) => r.mode === 'demo');

export function stats(projects: Project[]) {
  const analysed = projects.filter((p) => p.items.length > 0);
  const items = analysed.flatMap((p) => p.items);
  return {
    analysed: analysed.length,
    confirmed: count(items, 'confirmed'),
    unclear: count(items, 'unclear'),
    missing: count(items, 'missing'),
    conflicting: count(items, 'conflicting'),
  };
}

/** Status of one decision: any conflict or doubt wins, then confirmed, else missing. */
export function slotStatus(items: Item[], slot: string): Status {
  const found = active(items).filter((i) => i.slot === slot);
  if (found.some((i) => i.status === 'conflicting')) return 'conflicting';
  if (found.some((i) => i.status === 'unclear')) return 'unclear';
  return found.some((i) => i.status === 'confirmed') ? 'confirmed' : 'missing';
}

const FROM_SLOT: Record<string, string> = {
  pages: 'requiredPages', features: 'features', content: 'contentAssets', deadline: 'deadline',
  done: 'acceptance', budget: 'budget', platform: 'technology', roles: 'responsibilities',
};
const categoryOf = (i: Item) => i.category ?? FROM_SLOT[i.slot ?? ''] ?? 'other';

export interface Section {
  id: string; title: string; body: string;
  /** Indexes into project.items that this section was built from. */
  refs: number[];
  custom?: boolean; edited?: boolean; changedSince?: boolean; removed?: boolean;
}

/** A user's decision is never presented as something the client wrote. */
export function describe(i: Item): string {
  if (i.statusByUser) return `${i.text} (marked ${i.status} by you)`;
  if (i.textByUser) return `${i.text} (edited by you${i.quote ? `; client wrote: “${i.quote}”` : ''})`;
  return i.quote && i.category ? `${i.text} (client wrote: “${i.quote}”)` : i.text;
}

export function generateSections(p: Project): Section[] {
  const entries = p.items.map((item, n) => ({ item, n })).filter((e) => !e.item.superseded);
  const checklist = buildChecklist(p);
  const out: Section[] = [];
  const add = (id: string, title: string, lines: string[], refs: number[] = [], empty = 'Not provided') =>
    out.push({ id, title, body: lines.length ? [...new Set(lines)].map((l) => `• ${l}`).join('\n') : empty, refs });

  const from = (id: string, title: string, cats: string[], filter: (i: Item) => boolean = () => true) => {
    const found = entries.filter((e) => cats.includes(categoryOf(e.item)) && filter(e.item));
    const ok = found.filter((e) => e.item.status === 'confirmed');
    const doubtful = found.filter((e) => e.item.status === 'unclear' || e.item.status === 'conflicting');
    const open = doubtful.filter((e) => !e.item.resolved);
    const lines = ok.map((e) => describe(e.item));
    if (open.length) lines.push(...open.map((e) => `Awaiting client confirmation: ${e.item.sentence ? `“${e.item.sentence}”` : e.item.text}`));
    const closed = doubtful.filter((e) => e.item.resolved);
    lines.push(...closed.map((e) => `Marked resolved by you, not confirmed: ${e.item.sentence ? `“${e.item.sentence}”` : e.item.text}`));
    add(id, title, lines, [...ok, ...open, ...closed].map((e) => e.n));
  };
  const listed = (id: string, title: string, status: Status) => {
    const found = entries.filter((e) => e.item.status === status);
    add(id, title, found.map((e) => `${e.item.sentence ? `“${e.item.sentence}”` : e.item.text}${e.item.resolved ? ' (you marked this resolved; label unchanged)' : ''}`), found.map((e) => e.n), 'None identified');
  };

  const overview = [`Project: ${p.name}`, `Category: ${p.type}`];
  if (p.replies?.length) overview.push(`Includes ${p.replies.length} client reply(ies)`);
  if (usedDemo(p)) overview.push('DEMO MODE: all or part of this was produced by simple keyword rules, not by AI');
  if (p.demo) overview.push('Sample project with an invented client request');
  add('overview', 'Project overview', overview);
  from('objective', 'Client objective', ['objective', 'projectType']);
  const excluded = (i: Item) => !!i.flags?.includes('negation');
  const inScope = entries.filter((e) => e.item.status === 'confirmed' && ['deliverables', 'requiredPages', 'features', 'functional', 'constraints'].includes(categoryOf(e.item)));
  add('scope', 'Project scope', inScope.map((e) => `${excluded(e.item) ? 'Excluded or restricted' : 'In scope'}: ${describe(e.item)}`), inScope.map((e) => e.n), 'Awaiting client confirmation');
  from('deliverables', 'Confirmed deliverables', ['deliverables', 'requiredPages', 'contentAssets'], (i) => i.status === 'confirmed');
  from('features', 'Confirmed features', ['features'], (i) => i.status === 'confirmed');
  from('functional', 'Functional requirements', ['functional']);
  from('nonFunctional', 'Non-functional requirements', ['nonFunctional']);
  from('design', 'Design expectations', ['design']);
  from('technology', 'Technology preferences', ['technology']);
  from('userRoles', 'User roles', ['userRoles']);
  from('budget', 'Budget', ['budget']);
  from('timeline', 'Timeline', ['deadline']);
  add('missing', 'Missing information', checklist.filter((r) => r.state === 'missing').map((r) => `${r.topic.label}: not provided`), [], 'None identified');
  listed('unclear', 'Unclear requirements', 'unclear');
  listed('conflicting', 'Conflicting requirements', 'conflicting');
  const questions = managedQuestions(p).open;
  out.push({ id: 'questions', title: 'Client clarification questions', body: questions.length ? numbered(questions) : 'None open', refs: [] });
  const deps = entries.filter((e) => categoryOf(e.item) === 'dependencies' && e.item.status === 'confirmed');
  const finishing = (i: Item) => DONE_WORDS.test(`${i.quote ?? ''} ${i.text}`);
  const duties = entries.filter((e) => categoryOf(e.item) === 'responsibilities' && e.item.status === 'confirmed' && !finishing(e.item));
  add('risks', 'Risks and dependencies', [
    ...duties.map((e) => `Responsibility: ${describe(e.item)}`),
    ...deps.map((e) => `Dependency: ${describe(e.item)}`),
    ...checklist.filter((r) => r.highRisk).map((r) => `Risk: ${r.topic.label} is ${r.state} and needs an answer before work starts`),
  ], [...deps, ...duties].map((e) => e.n), 'None identified from the information given');
  from('acceptance', 'Acceptance criteria', ['acceptance']);
  from('done', 'Definition of Done', ['responsibilities'], (i) => i.status !== 'confirmed' || finishing(i));
  return out;
}

/** Applies the user's edits, removals and custom sections to the generated draft. */
export function buildBrief(p: Project): Section[] {
  const state: BriefState = p.brief ?? { edits: {}, custom: [] };
  const sections = generateSections(p).map((s) => {
    const e = state.edits[s.id];
    if (!e) return s;
    const edited = e.body !== undefined;
    return { ...s, body: edited ? e.body! : s.body, edited, changedSince: edited && e.base !== s.body, removed: e.removed };
  });
  const custom = state.custom.map((c) => ({ ...c, refs: [], custom: true }));
  // A brief edited before sections existed is kept, not discarded.
  if (p.briefText) custom.push({ id: 'legacy', title: 'Your earlier edited brief', body: p.briefText, refs: [], custom: true });
  return [...sections, ...custom];
}

export const composeBrief = (p: Project) =>
  [`Project brief: ${p.name}`, ...buildBrief(p).filter((s) => !s.removed).map((s, n) => `\n${n + 1}. ${s.title}\n${s.body}`)].join('\n');

const state = (p: Project): BriefState => p.brief ?? { edits: {}, custom: [] };

export function editSection(p: Project, s: Section, body: string): Project {
  const b = state(p);
  if (s.id === 'legacy') return { ...p, briefText: body };
  if (s.custom) return { ...p, brief: { ...b, custom: b.custom.map((c) => (c.id === s.id ? { ...c, body } : c)) } };
  const generated = generateSections(p).find((g) => g.id === s.id)!.body;
  return { ...p, brief: { ...b, edits: { ...b.edits, [s.id]: { ...b.edits[s.id], body, base: generated } } } };
}

export function removeSection(p: Project, s: Section, removed: boolean): Project {
  const b = state(p);
  if (s.id === 'legacy') return { ...p, briefText: undefined };
  if (s.custom) return { ...p, brief: { ...b, custom: b.custom.filter((c) => c.id !== s.id) } };
  return { ...p, brief: { ...b, edits: { ...b.edits, [s.id]: { ...b.edits[s.id], removed } } } };
}

export function resetSection(p: Project, id: string): Project {
  const b = state(p);
  const { [id]: _gone, ...edits } = b.edits;
  return { ...p, brief: { ...b, edits } };
}

export function addSection(p: Project, title: string, body: string): Project {
  const b = state(p);
  return { ...p, brief: { ...b, custom: [...b.custom, { id: `s:${Date.now()}-${b.custom.length}`, title, body }] } };
}

/** The user's own record that the client agreed to this exact text. */
export const approve = (p: Project, by: string): Project =>
  ({ ...p, brief: { ...state(p), approval: { by, at: new Date().toISOString(), text: composeBrief(p) } } });
export const approvalState = (p: Project) =>
  !p.brief?.approval ? 'none' : p.brief.approval.text === composeBrief(p) ? 'current' : 'outdated';

