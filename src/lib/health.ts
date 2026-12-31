/** Fixed, visible rules. No AI. Missing information never earns points. */
import { approvalState, composeBrief } from './brief.ts';
import { buildChecklist } from './checklist.ts';
import { estimate, estimateReport } from './estimate.ts';
import { analyseIntelligence } from './intelligence.ts';
import { managedQuestions } from './questions.ts';
import { scopeOf } from './scope.ts';
import type { Project } from './types.ts';

export function health(p: Project) {
  const rows = buildChecklist(p);
  const row = (k: string) => rows.find((r) => r.topic.key === k);
  const has = (k: string) => !!row(k)?.items.some((i) => i.status === 'confirmed' && !i.superseded);
  const items = p.items.filter((i) => !i.superseded && i.status !== 'missing');
  const count = (s: string) => items.filter((i) => i.status === s).length;
  const conflicts = count('conflicting');
  const changes = scopeOf(p).changes.filter((c) => c.type !== 'repeated' && c.type !== 'reworded');
  const open = changes.filter((c) => c.status === 'pending' || c.status === 'clarify');
  const q = managedQuestions(p);
  const critical = ['q:objective', 'q:features', 'q:acceptance'];
  const deps = analyseIntelligence(p).dependencies;
  const known = deps.filter((d) => d.mentioned).length;
  const share = (n: number, d: number) => (d ? n / d : 0);

  const core = ['objective', 'audience', 'features', 'timeline', 'acceptance'];
  const tech = ['technology', 'hosting', 'security'];
  const score = ([
    ['Requirement completeness', 20, share(core.filter(has).length, core.length), `${core.filter(has).length} of ${core.length} core topics confirmed.`],
    ['Scope clarity', 15, conflicts ? 0 : share(count('confirmed'), items.length), conflicts ? `${conflicts} conflicting requirement(s).` : `${count('confirmed')} of ${items.length} recorded requirements confirmed.`],
    ['Technical readiness', 10, share(tech.filter(has).length, tech.length), `${tech.filter(has).length} of 3 confirmed: technology, hosting, security.`],
    ['Timeline clarity', 10, has('timeline') ? 1 : 0, has('timeline') ? 'A timeline is confirmed.' : 'No confirmed timeline.'],
    ['Acceptance criteria', 15, has('acceptance') ? 1 : 0, has('acceptance') ? 'Acceptance criteria are confirmed.' : 'No confirmed acceptance criteria.'],
    ['Dependency readiness', 10, share(known, deps.length), deps.length ? `${known} of ${deps.length} detected dependencies are mentioned in the text.` : 'No dependency information, so no points.'],
    ['Client decision status', 20, open.length ? 0 : share(q.answered.length, q.answered.length + q.open.length), open.length ? `${open.length} scope change(s) undecided.` : `${q.answered.length} of ${q.answered.length + q.open.length} questions answered.`],
  ] as const).map(([name, max, part, why]) => ({ name, max, points: Math.round(max * part), why }));

  const ready = [
    ['Project objective is clear', has('objective')],
    ['Essential features are defined', has('features')],
    ['Critical requirements are confirmed', items.length > 0 && !count('unclear')],
    ['Major conflicts are resolved', items.length > 0 && !conflicts && !open.some((c) => c.classification === 'Potential conflict')],
    ['Dependencies are understood', has('features') && known === deps.length],
    ['Acceptance criteria are available', has('acceptance')],
    ['Critical client questions are answered', items.length > 0 && !q.open.some((x) => critical.includes(x.id))],
    ['No scope change is waiting for a decision', !open.length],
  ] as [string, boolean][];
  const reviewed = p.reviewed === composeBrief(p);
  const blockers = ready.filter(([, ok]) => !ok).map(([l]) => l);
  if (!reviewed) blockers.push('You have not reviewed the current brief');
  const state = !has('objective') || !has('features') || conflicts ? 'NOT READY' : blockers.length ? 'NEEDS CLARIFICATION' : 'READY FOR DEVELOPMENT';

  const risks: { area: string; severity: 'High' | 'Medium' | 'Low'; why: string; action: string }[] = [];
  const risk = (cond: unknown, area: string, severity: 'High' | 'Medium' | 'Low', why: string, action: string) => { if (cond) risks.push({ area, severity, why, action }); };
  const est = estimate(p);
  const secure = est.features.filter((f) => f.tags.includes('Security')).length;
  risk(open.length, 'Scope', 'High', `${open.length} scope change(s) undecided.`, 'Decide them in ScopeGuard.');
  risk(!scopeOf(p).baselines.length, 'Scope', 'Medium', 'No scope baseline yet.', 'Approve the brief, then set a baseline.');
  risk(secure, 'Technical', 'Medium', `${secure} feature(s) involve sign-in or payments.`, 'Plan a security review.');
  risk(!has('timeline'), 'Timeline', 'High', 'No confirmed timeline.', 'Ask the client for a date.');
  risk(est.risks.some((r) => r.includes('deadline')), 'Timeline', 'High', 'The estimate exceeds your deadline.', 'Reduce scope or move the date.');
  risk(!has('budget'), 'Budget', 'Medium', 'No confirmed budget.', 'Ask for a budget range.');
  risk(known < deps.length, 'Dependency', 'Medium', `${deps.length - known} dependency(ies) not mentioned.`, 'Confirm who provides each one.');
  risk(conflicts, 'Ambiguity', 'High', `${conflicts} conflicting requirement(s).`, 'Ask the client which is correct.');
  risk(count('unclear'), 'Ambiguity', 'Medium', `${count('unclear')} unclear requirement(s).`, 'Send the clarification questions.');

  const decisions = [
    ...changes.map((c) => ({ what: `Scope change ${c.status}: ${c.quote}`, evidence: c.quote, history: c.history })),
    ...items.filter((i) => i.statusByUser || i.textByUser).map((i) => ({ what: `Developer edited (${i.status}): ${i.text}`, evidence: i.quote ?? 'No client quote', history: [] as string[] })),
    ...(approvalState(p) === 'none' ? [] : [{ what: `Brief approval recorded by ${p.brief!.approval!.by} (${approvalState(p)})`, evidence: 'Recorded in this browser; not verified as the client', history: [p.brief!.approval!.at] }]),
  ];
  return { total: score.reduce((n, s) => n + s.points, 0), score, ready, reviewed, blockers, state, risks, decisions,
    pending: q.open.map((x) => x.text), approved: items.filter((i) => i.status === 'confirmed').map((i) => ({ text: i.text, quote: i.quote })),
    rejected: changes.filter((c) => c.status === 'rejected').map((c) => c.quote), unresolved: items.filter((i) => i.status === 'conflicting').map((i) => i.text) };
}

export function finalReport(p: Project) {
  const h = health(p), list = (l: string[]) => (l.length ? l.map((x) => `- ${x}`).join('\n') : '- None recorded');
  return [`BRIEFREADY FINAL REPORT: ${p.name}`, p.id.startsWith('demo') ? 'DEMO DATA. Not a real client or approval.' : '', `Readiness: ${h.state} (not client approval)`, `Health: ${h.total}/100`,
    list(h.score.map((s) => `${s.name}: ${s.points}/${s.max}. ${s.why}`)), 'BLOCKERS', list(h.blockers), 'RISKS', list(h.risks.map((r) => `${r.severity} ${r.area}: ${r.why} ${r.action}`)),
    'DECISIONS', list(h.decisions.map((d) => d.what)), 'PENDING QUESTIONS', list(h.pending), composeBrief(p), estimateReport(p)].filter(Boolean).join('\n\n');
}
