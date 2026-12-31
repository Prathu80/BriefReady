/** ScopeGuard: compares new client instructions with a frozen baseline. Never edits a baseline. */
import { z } from 'zod';
import { approvalState } from './brief.ts';
import { blocking, clauses, commitmentFlags, sentences } from './commitment.ts';
import { analyseIntelligence } from './intelligence.ts';
import type { Requirement } from './schema.ts';
import { missingFrom, opposes, parse, related } from './match.ts';
import type { Project } from './types.ts';

export const STATUSES = ['pending', 'accepted', 'rejected', 'clarify'] as const;
export const STATUS_LABEL = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', clarify: 'Needs clarification' };
const BaseItem = z.object({ id: z.string(), category: z.string(), text: z.string(), quote: z.string() });
export const Change = z.object({
  id: z.string(), baseline: z.number(), at: z.string(), mode: z.enum(['live', 'demo']), request: z.string(), quote: z.string(), category: z.string(),
  type: z.enum(['new', 'removed', 'modified', 'expanded', 'reduced', 'contradiction', 'repeated', 'reworded']),
  difference: z.string().optional(),
  classification: z.enum(['No scope change', 'Minor modification', 'New feature', 'Major scope expansion', 'Requirement removal', 'Potential conflict']),
  reason: z.string(), before: z.array(BaseItem),
  impact: z.record(z.string(), z.string()), question: z.string(), action: z.string(),
  status: z.enum(STATUSES), comments: z.array(z.string()), history: z.array(z.string()),
});
export type Change = z.infer<typeof Change>;
export interface Baseline { version: number; at: string; by: string; items: z.infer<typeof BaseItem>[] }
export interface Scope { baselines: Baseline[]; changes: Change[] }
export const scopeOf = (p: Project): Scope => p.scope ?? { baselines: [], changes: [] };

/** Only an approved, unchanged brief can become a baseline. Earlier versions are kept. */
export function createBaseline(p: Project, now = new Date().toISOString()): Project {
  if (approvalState(p) !== 'current') return p;
  const s = scopeOf(p);
  const items = p.items.filter((i) => !i.superseded && i.status === 'confirmed')
    .map((i, n) => ({ id: `B${n + 1}`, category: i.category ?? i.slot ?? 'features', text: i.text, quote: i.quote ?? '' }));
  return { ...p, scope: { ...s, baselines: [...s.baselines, { version: s.baselines.length + 1, at: now, by: p.brief!.approval!.by, items }] } };
}

export const SAME = ['repeated', 'reworded'];
const NUM: Record<string, number> = { one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** The measurable value in a statement, so "30 days" can be compared with "6 weeks". */
function value(s: string): [kind: string, n: number] | null {
  const t = s.toLowerCase().replace(/,(?=\d)/g, '');
  const money = t.match(/(?:₹|\brs\.? ?|\binr ?|\$|€)\s?(\d+)(k)?/) ?? t.match(/\bbudget\D{0,20}(\d{3,})(k)?/);
  if (money) return ['budget', Number(money[1]) * (money[2] ? 1000 : 1)];
  const time = t.match(/(\d+) ?(day|week|month)s?/);
  if (time) return ['deadline', Number(time[1]) * ({ day: 1, week: 7, month: 30 }[time[2] as 'day'])];
  const pages = t.match(/\b(\d+|one|single|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/);
  return pages ? ['requiredPages', NUM[pages[1]] ?? Number(pages[1])] : null;
}
const REMOVE = /\b(remove|drop|skip|cancel|delete the|no longer|don[’']?t (need|want)|do not (need|want)|not (needed|required)|^no)\b/i;
const HEAVY = /\b(payments?|log ?in|accounts?|android|ios|mobile app|online (store|order\w*|shop)|chat|integrat\w+|multi[- ]?language|admin panel|delivery tracking)\b/i;

export function compare(p: Project, request: string, analysed: Requirement[], mode: 'live' | 'demo', now = new Date().toISOString()): Change[] {
  const base = scopeOf(p).baselines.at(-1);
  if (!base) return [];
  const out: Change[] = [];
  for (const clause of sentences(request).flatMap(clauses)) {
    const quote = clause.text.trim();
    const said = parse(quote);
    if (!said.raw.size && !said.concepts.length && !value(quote)) continue;
    const found = analysed.find((i) => i.quote && i.status !== 'missing' && (quote.includes(i.quote) || i.quote.includes(quote)));
    const v = value(quote);
    const category = v?.[0] ?? found?.category ?? 'features';
    const before = base.items.filter((i) => (v ? value(i.quote || i.text)?.[0] === v[0] : related(`${i.text} ${i.quote}`, quote)));
    const tentative = blocking(commitmentFlags(quote, quote)).length > 0;
    const removes = REMOVE.test(quote);
    const wasRuledOut = before.some((i) => REMOVE.test(i.quote) || /^(no|without)\b/i.test(i.quote));
    const old = parse(before.map((i) => `${i.text} ${i.quote}`).join('. '));
    const added = [...said.concepts.filter((c) => !old.concepts.includes(c)), ...missingFrom(said.detail, old.detail)];
    const dropped = missingFrom(old.detail, said.detail);
    const narrows = /\b(only|just|simpler|fewer)\b/i.test(quote);
    const heavy = HEAVY.test(quote) || said.concepts.some((c) => ['sign-in', 'payment', 'chat', 'mobile app'].includes(c));
    const newHeavy = before.length ? said.concepts.some((c) => !old.concepts.includes(c)) && heavy : heavy;

    let type: Change['type'], classification: Change['classification'], reason: string;
    if (removes && before.length && !wasRuledOut && said.detail.size && dropped.length && !missingFrom(said.detail, old.detail).length) [type, classification, reason] = ['reduced', 'Minor modification', 'It withdraws one detail of an approved requirement, not all of it.'];
    else if (removes && before.length && !wasRuledOut) [type, classification, reason] = ['removed', 'Requirement removal', 'It withdraws something in the approved scope.'];
    else if (removes) [type, classification, reason] = ['repeated', 'No scope change', 'It rules out something that is not in the approved scope or was already ruled out.'];
    else if (wasRuledOut) [type, classification, reason] = ['contradiction', 'Potential conflict', 'The approved scope ruled this out.'];
    else if (before.some((i) => opposes(`${i.quote || i.text}`, quote))) [type, classification, reason] = ['contradiction', 'Potential conflict', 'It asks for the opposite of an approved statement.'];
    else if (v && before.length) {
      const was = value(before[0].quote || before[0].text)![1];
      if (was === v[1]) [type, classification, reason] = ['repeated', 'No scope change', 'The value matches the approved one.'];
      else if (v[0] === 'deadline') [type, classification, reason] = ['modified', v[1] < was ? 'Potential conflict' : 'Minor modification', v[1] < was ? `The time shrinks from ${was} to ${v[1]} days.` : `The time grows from ${was} to ${v[1]} days.`];
      else if (v[0] === 'budget') [type, classification, reason] = ['modified', v[1] < was ? 'Potential conflict' : 'Minor modification', `The budget changes from ${was} to ${v[1]}.`];
      else [type, classification, reason] = v[1] > was ? ['expanded', 'Major scope expansion', `Pages increase from ${was} to ${v[1]}.`] : ['reduced', 'Minor modification', `Pages decrease from ${was} to ${v[1]}.`];
    } else if (before.length) {
      if (!missingFrom(said.raw, old.raw).length && !narrows) [type, classification, reason] = ['repeated', 'No scope change', 'It restates the approved scope.'];
      else if (narrows && !added.length) [type, classification, reason] = ['reduced', 'Minor modification', 'It narrows an approved requirement.'];
      else if (!added.length) [type, classification, reason] = ['reworded', 'No scope change', 'Same subject in different words, with nothing added.'];
      else if (!newHeavy && (dropped.length || /\binstead\b/i.test(quote))) [type, classification, reason] = ['modified', 'Minor modification', 'Some details are replaced by others.'];
      else [type, classification, reason] = ['expanded', newHeavy ? 'Major scope expansion' : 'Minor modification', 'It adds detail to an approved requirement.'];
    } else if (found || /\b(add|also|need|want|include|should|must|can)\b/i.test(quote))
      [type, classification, reason] = ['new', heavy ? 'Major scope expansion' : 'New feature', heavy ? 'Not in the approved scope, and it involves accounts, money, another platform or an integration.' : 'Nothing in the approved scope covers it.'];
    else continue; // greetings and small talk
    if (tentative && !SAME.includes(type)) reason += ' The wording is tentative, so confirm before acting.';

    const same = SAME.includes(type);
    const difference = !before.length ? 'No matching approved statement.' : [added.length && `Added: ${added.join(', ')}`, dropped.length && `Not mentioned now: ${dropped.join(', ')}`].filter(Boolean).join('. ') || 'No difference in detail found.';
    const level = same ? 'None expected' : classification === 'Major scope expansion' ? 'High' : classification === 'Minor modification' ? 'Low' : 'Medium';
    const needs = analyseIntelligence({ ...p, request: quote, replies: [], items: [], analysis: undefined }).dependencies.map((d) => d.needs);
    out.push(Change.parse({
      id: `${now}-${out.length}`, baseline: base.version, at: now, mode, request, quote, category, type, classification, reason, before, difference,
      impact: {
        'Development effort': level, 'Technical complexity': heavy && !same && !removes ? 'High' : level === 'High' ? 'Medium' : level,
        Timeline: same ? 'None expected' : removes || type === 'reduced' ? 'May shorten' : level === 'Low' ? 'Small or no delay' : 'May delay delivery',
        Budget: same ? 'None expected' : removes || type === 'reduced' ? 'May reduce cost' : level === 'Low' ? 'Small or no extra cost' : 'May need extra budget',
        Dependencies: needs.length && !removes ? needs.join(', ') : 'None identified',
        'Existing functionality': before.length && !same ? `Review: ${before.map((i) => i.text).join('; ')}` : 'None identified',
        Testing: same ? 'None expected' : removes ? 'Retest what depended on it' : 'Test the change and retest related features',
      },
      question: same ? '' : removes ? `Please confirm that “${quote}” removes this from the agreed scope.` : `Should “${quote}” be part of this project, and are the time and cost effects acceptable?`,
      action: same ? 'No action needed.' : classification === 'Potential conflict' ? 'Ask the client before changing anything.' : level === 'High' ? 'Re-estimate and get written approval.' : 'Confirm with the client, then record a decision.',
      status: 'pending', comments: [], history: [`${now}: detected`],
    }));
  }
  return out;
}

export const addChanges = (p: Project, changes: Change[]): Project => ({ ...p, scope: { ...scopeOf(p), changes: [...scopeOf(p).changes, ...changes] } });
export function decide(p: Project, id: string, patch: { status?: Change['status']; comment?: string }, now = new Date().toISOString()): Project {
  const s = scopeOf(p);
  return { ...p, scope: { ...s, changes: s.changes.map((c) => c.id !== id ? c : {
    ...c, status: patch.status ?? c.status, comments: patch.comment ? [...c.comments, patch.comment] : c.comments,
    history: [...c.history, `${now}: ${patch.status ? STATUS_LABEL[patch.status] : `comment “${patch.comment}”`}`],
  }) } };
}

/** Accepted changes not yet in a baseline. */
export const unapplied = (p: Project) => scopeOf(p).changes.filter((c) => c.status === 'accepted' && !SAME.includes(c.type) && c.baseline === scopeOf(p).baselines.at(-1)?.version);
export function newVersion(p: Project, by: string, now = new Date().toISOString()): Project {
  const s = scopeOf(p), last = s.baselines.at(-1), accepted = unapplied(p);
  if (!last || !accepted.length || !by.trim()) return p;
  let items = [...last.items];
  for (const c of accepted) {
    // A replacement drops what it supersedes; an expansion keeps it.
    if (['removed', 'modified', 'reduced', 'contradiction'].includes(c.type)) items = items.filter((i) => !c.before.some((b) => b.id === i.id));
    if (c.type !== 'removed') items.push({ id: `B${s.baselines.length + 1}-${items.length + 1}`, category: c.category, text: c.quote, quote: c.quote });
  }
  return { ...p, scope: { ...s, baselines: [...s.baselines, { version: last.version + 1, at: now, by: by.trim(), items }] } };
}

export function scopeStats(p: Project) {
  const { baselines, changes } = scopeOf(p);
  const real = changes.filter((c) => !SAME.includes(c.type));
  return {
    'Original requirements': baselines[0]?.items.length ?? 0,
    'New requirements': real.filter((c) => c.type === 'new').length,
    'Modified requirements': real.filter((c) => ['modified', 'expanded', 'reduced'].includes(c.type)).length,
    'Removed requirements': real.filter((c) => c.type === 'removed').length,
    'Unchanged requirements': changes.length - real.length,
    'Pending changes': real.filter((c) => c.status === 'pending' || c.status === 'clarify').length,
    'Approved changes': real.filter((c) => c.status === 'accepted').length,
    'Rejected changes': real.filter((c) => c.status === 'rejected').length,
  };
}

export function report(p: Project): string {
  const { baselines, changes } = scopeOf(p);
  const first = baselines[0];
  if (!first) return '';
  return [
    `Scope change report: ${p.name}`, 'Impact estimates are suggestions from rules, not guaranteed outcomes.',
    `\nOriginal scope (version 1, approved by ${first.by})`, ...first.items.map((i) => `• ${i.text}`),
    ...changes.flatMap((c, n) => [
      `\nChange ${n + 1}: ${c.classification} (${STATUS_LABEL[c.status]})${c.mode === 'demo' ? ' [demo mode, not AI]' : ''}`,
      `New request: “${c.quote}”`, `Detected: ${c.type}. ${c.reason}`, ...(c.difference ? [`Difference: ${c.difference}`] : []), ...c.before.map((b) => `Approved: ${b.text}${b.quote ? ` (“${b.quote}”)` : ''}`),
      ...Object.entries(c.impact).map(([k, v]) => `${k}: ${v}`), ...(c.question ? [`Ask: ${c.question}`] : []), `Suggested action: ${c.action}`, ...c.comments.map((m) => `Comment: ${m}`),
    ]),
  ].join('\n');
}
