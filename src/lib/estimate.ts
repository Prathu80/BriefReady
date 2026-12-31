/** Smart Project Estimator: fixed planning rules, no AI and no market data. Every figure is an editable suggestion. */
import { z } from 'zod';
import { scopeOf } from './scope.ts';
import type { Project } from './types.ts';

export const LEVELS = ['Simple', 'Moderate', 'Complex', 'Very Complex'] as const;
export const ROLES = ['Frontend Developer', 'Backend Developer', 'AI Engineer', 'UI/UX Designer', 'QA Engineer', 'Project Manager'] as const;
type Role = (typeof ROLES)[number];
const HOURS = { Simple: [6, 2], Moderate: [12, 8], Complex: [20, 20], 'Very Complex': [28, 36] };

const num = z.number().finite().min(0).max(100000);
export const Plan = z.object({
  team: z.record(z.string(), z.number().int().min(0).max(20)),
  hoursPerDay: z.number().min(1).max(12), uncertainty: z.number().min(0).max(100),
  rate: num, deadline: num,
  overrides: z.record(z.string(), z.object({ level: z.enum(LEVELS).optional(), hours: num.optional() })),
  added: z.array(z.string().min(3).max(300)).max(50), removed: z.array(z.string()),
});
export type Plan = z.infer<typeof Plan>;
export const defaultPlan = (): Plan => ({ team: Object.fromEntries(ROLES.map((r) => [r, r === 'AI Engineer' ? 0 : 1])), hoursPerDay: 6, uncertainty: 30, rate: 0, deadline: 0, overrides: {}, added: [], removed: [] });
export const planOf = (p: { estimate?: unknown }) => Plan.safeParse(p.estimate).data ?? defaultPlan();

const NOT_WORK = /budget|deadline|timeline|content|done|acceptance|approv|role|responsib/i;
const NEGATED = /^\s*no\b|\bnot (needed|required)\b|\b(don[’']?t|do not) (need|want)\b/i;

/** The latest approved baseline if there is one, otherwise confirmed requirements. */
export function requirements(p: Project) {
  const base = scopeOf(p).baselines.at(-1);
  const list = base ? base.items : p.items.filter((i) => !i.superseded && i.status === 'confirmed')
    .map((i, n) => ({ id: i.id ?? `R${n}`, category: i.category ?? i.slot ?? 'features', text: i.text }));
  return { source: base ? `scope baseline version ${base.version}` : 'confirmed requirements', list: list.filter((r) => !NOT_WORK.test(r.category) && !NEGATED.test(r.text)) };
}

const RULES: [RegExp, number][] = [
  [/\b(payments?|checkout|real[- ]?time|chat(?!bot)|video call|offline|ai|chatbot|recommendation)\b/i, 3],
  [/\b(log ?in|sign ?(in|up)|accounts?|admin|booking|integrat\w*|dashboard|mobile app|android|ios|online (store|shop|order\w*)|search|tracking)\b/i, 2],
  [/\b(pages?|contact form|gallery|reviews?|about|mobile[- ]friendly|responsive|footer|logo)\b/i, 0],
];
export function analyse(text: string) {
  const hit = RULES.map(([re, l]) => [text.match(re)?.[0], l] as const).find(([m]) => m);
  const has = (re: RegExp) => re.test(text);
  const auth = has(/log ?in|sign ?(in|up)|account|admin/i), pay = has(/payment|checkout/i), ai = has(/\b(ai|chatbot|recommendation)\b/i);
  const external = pay || ai || has(/integrat|\bmaps?\b|\bsms\b|\bemail\b|whatsapp|third[- ]party/i);
  const tags = [external && 'API integration', (auth || pay || has(/booking|save|store|order|admin|contact form/i)) && 'Database', auth && 'Authentication', (auth || pay) && 'Security', external && 'External dependency'].filter(Boolean) as string[];
  return { level: LEVELS[hit?.[1] ?? 1], why: hit ? `Matched “${hit[0]}”.` : 'No known keyword, so Moderate is assumed.', tags, ai };
}

export function estimate(p: Project, plan: Plan = planOf(p)) {
  const req = requirements(p);
  const list = [...req.list.filter((r) => !plan.removed.includes(r.id)), ...plan.added.map((text, n) => ({ id: `A${n}`, category: 'features', text }))];
  const features = list.map((r) => {
    const a = analyse(r.text), o = plan.overrides[r.id] ?? {}, level = o.level ?? a.level;
    const pages = Math.min(Number(r.text.match(/\b(\d+)[- ]pages?\b/i)?.[1] ?? 1), 100) || 1;
    const [fe, be] = HOURS[level].map((h) => h * pages);
    const ai = a.ai ? 16 : 0;
    // An edited total is split in the same proportion as the suggestion.
    const k = o.hours === undefined ? 1 : o.hours / (fe + be + ai);
    return { id: r.id, text: r.text, ...a, level, why: o.level ? 'Level set by you.' : a.why, fe: fe * k, be: be * k, ai: ai * k, hours: (fe + be + ai) * k };
  });
  const sum = (k: 'fe' | 'be' | 'ai') => Math.round(features.reduce((n, f) => n + f[k], 0));
  const fe = sum('fe'), be = sum('be'), ai = sum('ai'), dev = fe + be + ai;
  const effort = {
    'UI/UX design': Math.round(fe * 0.2), Frontend: fe, Backend: be, 'AI integration': ai, Testing: Math.round(dev * 0.25),
    Deployment: dev ? 6 + 2 * features.filter((f) => f.tags.includes('External dependency')).length : 0, 'Project management': Math.round(dev * 0.1),
  };
  const total = Object.values(effort).reduce((a, b) => a + b, 0);
  const bottlenecks: string[] = [];
  const days = (hours: number, role: Role) => {
    if (!hours) return 0;
    const n = plan.team[role] ?? 0;
    if (!n) bottlenecks.push(`No ${role} in the team. Timing assumes one person covers ${hours} h.`);
    // Each extra person adds 80% of a person, to allow for coordination.
    return Math.ceil(hours / ((1 + 0.8 * Math.max(n - 1, 0)) * plan.hoursPerDay));
  };
  const phases: { name: string; start: number; days: number; after: string[]; critical: boolean }[] = [];
  const add = (name: string, d: number, after: string[]) => { if (d) phases.push({ name, days: d, after: after.filter((a) => phases.some((x) => x.name === a)), start: Math.max(0, ...phases.filter((x) => after.includes(x.name)).map((x) => x.start + x.days)), critical: false }); };
  add('Design', days(effort['UI/UX design'], 'UI/UX Designer'), []);
  add('Backend', days(be, 'Backend Developer'), ['Design']);
  add('Frontend', days(fe, 'Frontend Developer'), ['Design']);
  add('AI integration', days(ai, 'AI Engineer'), ['Design', 'Backend']);
  add('Testing', days(effort.Testing, 'QA Engineer'), ['Design', 'Backend', 'Frontend', 'AI integration']);
  add('Deployment', days(effort.Deployment, 'Backend Developer'), ['Testing']);
  const duration = Math.max(0, ...phases.map((x) => x.start + x.days));
  for (let c = phases.find((x) => x.start + x.days === duration); c;) { c.critical = true; const s: number = c.start; c = s ? phases.find((x) => x.start + x.days === s) : undefined; }
  const longest = [...phases].sort((a, b) => b.days - a.days)[0];
  if (longest) bottlenecks.push(`${longest.name} is the longest phase (${longest.days} working days).`);
  const range = (n: number): [number, number] => [Math.floor(n * (1 - plan.uncertainty / 100)), Math.ceil(n * (1 + plan.uncertainty / 100))];
  const complexity = LEVELS[Math.max(0, ...features.map((f) => LEVELS.indexOf(f.level)))];
  const unresolved = [...p.items.filter((i) => !i.superseded && i.status !== 'confirmed').map((i) => `${i.status}: ${i.text}`),
    ...scopeOf(p).changes.filter((c) => (c.status === 'pending' || c.status === 'clarify') && c.type !== 'repeated' && c.type !== 'reworded').map((c) => `scope change not decided: ${c.quote}`)];
  const risks = [
    ...features.filter((f) => f.tags.includes('External dependency')).map((f) => `Depends on an outside service: ${f.text}`),
    ...features.filter((f) => f.tags.includes('Security')).map((f) => `Needs security review: ${f.text}`),
    ...(unresolved.length ? [`${unresolved.length} unresolved points could change the estimate.`] : []),
    ...(plan.deadline && duration > plan.deadline ? [`Suggested ${duration} working days exceeds your ${plan.deadline}-day deadline.`] : []),
  ];
  const assumptions = [`Based on ${req.source}${plan.added.length || plan.removed.length ? ', with your additions and removals' : ''}.`, `${plan.hoursPerDay} working hours per person per day; ±${plan.uncertainty}% uncertainty.`, 'Hours come from fixed planning rules, not measured data or AI. Days are working days.'];
  return { features, effort, total, totalRange: range(total), phases, duration, durationRange: range(duration), complexity, bottlenecks: [...new Set(bottlenecks)], risks, unresolved, assumptions,
    cost: plan.rate ? range(total * plan.rate) : null, roles: ROLES.filter((r) => r !== 'AI Engineer' || ai > 0) };
}

export function estimateReport(p: Project, plan: Plan = planOf(p)) {
  const e = estimate(p, plan), block = (h: string, l: string[]) => `\n${h}\n${l.length ? l.map((x) => `- ${x}`).join('\n') : '- None recorded'}\n`;
  return `ESTIMATION REPORT: ${p.name}\nSuggestions only. Not a guaranteed delivery date or budget.\n\nComplexity: ${e.complexity}\nEffort: ${e.total} person-hours (range ${e.totalRange.join(' to ')})\nTimeline: ${e.duration} working days (range ${e.durationRange.join(' to ')})\n${e.cost ? `Cost at your rate: ${e.cost.join(' to ')}\n` : ''}`
    + block('Features', e.features.map((f) => `${f.text}: ${f.level}, ${Math.round(f.hours)} h. ${f.why}`))
    + block('Effort', Object.entries(e.effort).map(([k, v]) => `${k}: ${v} h`))
    + block('Team', e.roles.map((r) => `${r}: ${plan.team[r] ?? 0}`))
    + block('Phases and dependencies (milestone = end day)', e.phases.map((x) => `${x.name}: ends day ${x.start + x.days}${x.after.length ? `, after ${x.after.join(', ')}` : ''}${x.critical ? ' (critical)' : ''}`))
    + block('Bottlenecks', e.bottlenecks) + block('Risks', e.risks) + block('Assumptions', e.assumptions) + block('Unresolved requirements', e.unresolved);
}
