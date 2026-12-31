/** Compares a client's reply with what is already known. Nothing changes until the user accepts it. */
import { describe } from './brief.ts';
import { commitmentFlags } from './commitment.ts';
import { CATEGORIES, type Requirement } from './schema.ts';
import { managedQuestions, setQuestion, type Managed } from './questions.ts';
import type { Item, Project } from './types.ts';

export type Kind = 'resolves' | 'confirms' | 'conflict' | 'new' | 'unclear';
export const KIND_LABEL: Record<Kind, string> = {
  resolves: 'Fills a gap', confirms: 'Settles an open point', conflict: 'Conflicts with what was confirmed',
  new: 'New information', unclear: 'Still not settled',
};
export interface Change { key: string; kind: Kind; item: Item; replaces: number[]; conflictsWith: number[]; reason: string; questionId?: string }

const SINGLE = ['deadline', 'budget', 'requiredPages'];
const TOPIC_CATEGORY: Record<string, string> = {
  objective: 'objective', audience: 'userRoles', pages: 'requiredPages', features: 'features', content: 'contentAssets',
  design: 'design', authentication: 'features', payment: 'features', integrations: 'features', technology: 'technology',
  hosting: 'constraints', security: 'nonFunctional', budget: 'budget', timeline: 'deadline', roles: 'userRoles',
  maintenance: 'constraints', acceptance: 'acceptance', done: 'responsibilities',
};
const NUMBER: Record<string, string> = { single: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
const values = (s = '') => (s.toLowerCase().replace(/,(?=\d)/g, '').match(/\d+|\b(single|one|two|three|four|five|six|seven|eight|nine|ten)\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\b(day|week|month)/g) ?? [])
  .map((v) => NUMBER[v] ?? v.slice(0, 5)).sort().join('|');
const words = (s = '') => new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !['with', 'need', 'want', 'will', 'website', 'page', 'pages', 'also', 'that', 'this'].includes(w)).map((w) => w.slice(0, 5)));
const overlap = (a?: string, b?: string) => [...words(a)].some((w) => words(b).has(w));

/** "1. One page" answers question 1 of the list that was copied to the client. */
function numberedAnswers(p: Project, reply: string) {
  const open = managedQuestions(p).open;
  return [...reply.matchAll(/^[ \t]*(\d{1,2})[.)][ \t]+(.+?)[ \t]*$/gm)].flatMap((m) => {
    const q = open[Number(m[1]) - 1];
    if (!q) return [];
    const start = m.index + m[0].indexOf(m[2], m[1].length + 1);
    return [{ q, text: m[2], start, end: start + m[2].length }];
  });
}

export function proposeChanges(p: Project, reply: string, analysed: Requirement[], replyId: string): Change[] {
  const found: (Item & { questionId?: string })[] = analysed.filter((i) => i.quote && i.status !== 'missing').map((i) => ({ ...i, source: replyId }));
  for (const a of numberedAnswers(p, reply)) {
    const topic = a.q.id.startsWith('q:') ? a.q.id.slice(2) : '';
    const category = TOPIC_CATEGORY[topic];
    if (!category) continue;
    const inside = found.filter((i) => i.start! >= a.start && i.end! <= a.end);
    const match = inside.find((i) => i.category === category);
    if (match) { match.questionId = a.q.id; continue; }
    // A short answer such as "1. No" only makes sense together with its question.
    const flags = commitmentFlags(a.text, a.text);
    const cat = CATEGORIES.find((c) => c.key === category)!;
    const firm = !flags.some((f) => f !== 'negation');
    found.push({
      id: `A${found.length + 1}`, category, slot: cat.slot, status: firm ? 'confirmed' : 'unclear',
      text: `${a.q.related}: ${a.text}`, quote: a.text, sentence: a.text, start: a.start, end: a.end, flags, source: replyId,
      confidence: null, questionId: a.q.id, question: firm ? undefined : cat.ask,
      explanation: `Answer to the question “${a.q.text}”`,
    });
  }

  const out: Change[] = [];
  found.forEach((item, n) => {
    const same = ['features', 'functional'].includes(item.category!) ? ['features', 'functional'] : [item.category!];
    const known = p.items.map((i, index) => ({ i, index })).filter((e) => !e.i.superseded && same.includes(e.i.category ?? ''));
    const gaps = known.filter((e) => e.i.status === 'missing' && !e.i.quote).map((e) => e.index);
    const stated = known.filter((e) => e.i.status !== 'missing' || e.i.quote);
    const single = SINGLE.includes(item.category!);
    const related = stated.filter((e) => single || overlap(e.i.sentence ?? e.i.text, item.sentence));
    const open = related.filter((e) => e.i.status !== 'confirmed');
    const settled = related.filter((e) => e.i.status === 'confirmed');
    const negated = (i: Item) => !!i.flags?.includes('negation');
    const clash = settled.filter((e) => (single ? values(e.i.quote) !== values(item.quote) : negated(e.i) !== negated(item)));
    const change = (kind: Kind, reason: string, replaces: number[], conflictsWith: number[] = []) =>
      out.push({ key: `${n}`, kind, item, replaces, conflictsWith, reason, questionId: item.questionId });

    if (item.status === 'conflicting') change('conflict', 'The reply itself contains statements that disagree.', gaps);
    else if (clash.length) change('conflict', `The reply disagrees with “${clash[0].i.sentence ?? clash[0].i.text}”.`, [...gaps, ...open.map((e) => e.index)], clash.map((e) => e.index));
    else if (item.status === 'unclear') change('unclear', 'The reply is tentative or vague, so it cannot be confirmed.', gaps);
    else if (open.length) change('confirms', 'The client gave a clear answer to an open point.', [...gaps, ...open.map((e) => e.index)]);
    else if (settled.length) return; // repeats what is already confirmed
    else change(gaps.length ? 'resolves' : 'new', gaps.length ? 'This information was missing before.' : 'The reply adds something not mentioned before.', gaps);
  });
  return out;
}

export function applyReply(p: Project, reply: { id: string; text: string; mode: 'live' | 'demo' }, accepted: Change[], now = new Date().toISOString()): Project {
  let items: Item[] = p.items.map((i) => ({ ...i }));
  const log = [...(p.changes ?? [])];
  const source = `Client reply ${(p.replies?.length ?? 0) + 1}`;
  for (const c of accepted) {
    const before = [...c.replaces, ...c.conflictsWith].map((n) => p.items[n]).filter((i) => i.status !== 'missing' || i.quote);
    const item: Item = { ...c.item, id: `${reply.id}-${c.item.id}` };
    delete (item as { questionId?: string }).questionId;
    if (c.kind === 'conflict') {
      const said = [...c.conflictsWith.map((n) => p.items[n].sentence ?? p.items[n].text), item.sentence].map((s) => `“${s}”`).join(' and ');
      const clash = { status: 'conflicting' as const, question: `Which is correct: ${said}?`, explanation: `These statements disagree: ${said}.`, conflictId: `${reply.id}-${c.key}` };
      Object.assign(item, clash);
      c.conflictsWith.forEach((n) => Object.assign(items[n], clash));
    }
    c.replaces.forEach((n) => { items[n].superseded = true; });
    items.push(item);
    log.push({ at: now, source, previous: before.length ? before.map((i) => `${i.status}: ${i.text}`).join('; ') : 'Not provided', updated: `${item.status}: ${describe(item)}`, reason: c.reason });
  }
  let next: Project = {
    ...p, items, changes: log, replies: [...(p.replies ?? []), { ...reply, at: now }],
    history: [...(p.history ?? []), p.items].slice(-15),
  };
  const open = managedQuestions(p).open;
  for (const c of accepted) {
    const q: Managed | undefined = open.find((x) => x.id === c.questionId);
    if (q && c.item.status === 'confirmed' && c.kind !== 'conflict') next = setQuestion(next, q, { answered: true, answer: c.item.quote });
  }
  return next;
}

