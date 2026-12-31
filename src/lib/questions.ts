import { buildChecklist, PRIORITIES, TOPICS, type Priority } from './checklist.ts';
import { CATEGORIES } from './schema.ts';
import { blocking, commitmentFlags } from './commitment.ts';
import type { Project } from './types.ts';

export interface Question {
  id: string; text: string; reason: string; related: string; priority: Priority;
  options: string[]; custom?: boolean;
}
export interface Saved extends Question {
  /** Generated wording at the time of editing, to notice later changes. */
  base?: string;
  deleted?: boolean; answered?: boolean; answer?: string;
}
export type QuestionState = Record<string, Saved>;
export type Managed = Saved & { changed?: boolean };

/** Gemini's own question, when live analysis wrote one that says more than the standard wording. */
const fromAI = (p: Project, i?: Project['items'][number]) =>
  p.analysis?.mode === 'live' && i?.question?.trim() && !CATEGORIES.some((c) => c.ask === i.question) ? i.question.trim() : '';

export function generateQuestions(p: Project): Question[] {
  if (!p.request.trim()) return [];
  const used = new Set<unknown>();
  const out: Question[] = [];
  for (const r of buildChecklist(p)) {
    r.items.forEach((i) => used.add(i));
    if (r.state === 'covered') continue;
    const open = r.items.filter((i) => !i.resolved && i.status !== 'confirmed');
    const clash = open.find((i) => i.status === 'conflicting');
    const said = open[0]?.sentence ?? open[0]?.quote ?? r.evidence[0];
    if (clash?.question && out.some((q) => q.text === clash.question)) continue;
    const later = said && blocking(commitmentFlags(said)).some((f) => ['tentative', 'optional', 'future', 'preference'].includes(f));
    const followUp = later ? 'Is this required in the first version, or something for later?' : r.topic.ask;
    out.push({
      id: `q:${r.topic.key}`, related: r.topic.label, priority: r.priority, options: r.topic.options ?? [],
      text: clash?.question ?? ((!later && r.state === 'incomplete' && fromAI(p, open[0])) || (r.state === 'incomplete' && said ? `You wrote “${said}” ${followUp}` : r.topic.ask)),
      reason: r.state === 'conflicting' ? 'Two statements disagree, so only one can be built.'
        : r.state === 'incomplete' ? `This was mentioned but is not settled. ${r.topic.reason}` : r.topic.reason,
    });
  }
  // Open points that no checklist topic covers (for example, unclear deliverables).
  for (const i of p.items) {
    if (i.superseded || used.has(i) || !i.quote || i.resolved || i.status === 'confirmed' || i.status === 'missing') continue;
    const text = `You wrote “${i.sentence ?? i.quote}” ${fromAI(p, i) || 'Can you say exactly what you need here?'}`;
    if (out.some((q) => q.text.includes(i.sentence ?? i.quote!))) continue;
    out.push({ id: `i:${i.category}:${i.start}`, related: i.text.slice(0, 60), priority: i.status === 'conflicting' ? 'high' : 'medium', options: [], text, reason: 'The wording is not specific enough to plan from.' });
  }
  return out;
}

const order = (id: string) => {
  const n = TOPICS.findIndex((t) => `q:${t.key}` === id);
  return n < 0 ? TOPICS.length : n;
};

/** Merges generated questions with the user's edits, answers, deletions and custom questions. */
export function managedQuestions(p: Project) {
  const state = p.questionState ?? {};
  const generated = generateQuestions(p);
  const merged: Managed[] = generated.map((q) => {
    const s = state[q.id];
    if (!s) return q;
    const edited = s.base !== undefined;
    return { ...q, ...(edited ? { text: s.text, priority: s.priority } : {}), base: s.base, deleted: s.deleted, answered: s.answered, answer: s.answer, changed: edited && s.base !== q.text };
  });
  // Custom questions, and answered ones whose gap has since closed, stay on the list.
  for (const s of Object.values(state)) if ((s.custom || s.answered) && !merged.some((q) => q.id === s.id)) merged.push(s);
  merged.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || order(a.id) - order(b.id));
  return {
    open: merged.filter((q) => !q.deleted && !q.answered),
    answered: merged.filter((q) => !q.deleted && q.answered),
    deleted: merged.filter((q) => q.deleted),
  };
}

export function setQuestion(p: Project, q: Managed, patch: Partial<Saved>): Project {
  const { changed: _changed, ...current } = q;
  const next: Saved = { ...current, ...patch };
  if ((patch.text !== undefined || patch.priority !== undefined) && !q.custom) next.base = q.base ?? q.text;
  return { ...p, questionState: { ...p.questionState, [q.id]: next } };
}

export const numbered = (qs: Question[]) => qs.map((q, n) => `${n + 1}. ${q.text}`).join('\n');

/** Client-facing text: no internal priorities or reasons. */
export function report(p: Project): string {
  const { open, answered } = managedQuestions(p);
  const lines = [`Clarification report: ${p.name}`, ''];
  if (p.analysis?.mode === 'demo') lines.push('Note: prepared in demo mode using keyword rules, not AI.', '');
  const agreed = p.items.filter((i) => i.status === 'confirmed');
  // A sentence that also holds an open point is not repeated as understood; only the agreed words are.
  const unsettled = new Set(p.items.filter((i) => i.status !== 'confirmed' && i.sentence).map((i) => i.sentence));
  const understood = new Set(agreed.map((i) =>
    i.statusByUser || i.textByUser || !i.quote ? `- ${i.text} (our note, please check)`
      : `- You wrote: “${i.sentence && !unsettled.has(i.sentence) ? i.sentence : i.quote}”`));
  if (understood.size) lines.push('What we have understood', ...understood, '');
  const block = (title: string, qs: Question[], from: number) => qs.length
    ? [title, ...qs.map((q, n) => `${from + n}. ${q.text}${q.options.length ? `\n   Options: ${q.options.join(' / ')}` : ''}`), ''] : [];
  const top = open.slice(0, 5);
  lines.push(...block('Please answer these first', top, 1), ...block('Other questions', open.slice(5), top.length + 1));
  if (answered.length) lines.push('Answers we have recorded', ...answered.map((q) => `- ${q.text}\n  Answer: ${q.answer || '(marked answered, no text)'}`));
  if (!open.length) lines.push('There are no open questions.');
  return lines.join('\n').trim();
}
