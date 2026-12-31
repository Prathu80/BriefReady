/** Rules on top of extraction. No extra API calls, and nothing here ever becomes a confirmed requirement. */
import { z } from 'zod';
import { sentences } from './commitment.ts';
import { locate } from './verify.ts';
import type { Item, Project } from './types.ts';

const Priority = z.enum(['Critical', 'High', 'Medium', 'Low']);
export const Intelligence = z.object({
  considerations: z.array(z.object({ title: z.string(), why: z.string(), quote: z.string(), question: z.string(), from: z.enum(['rule', 'AI']) })),
  dependencies: z.array(z.object({ feature: z.string(), needs: z.string(), why: z.string(), quote: z.string(), mentioned: z.boolean() })),
  risks: z.array(z.object({ type: z.enum(['Technical', 'Business', 'Timeline', 'Budget', 'Scope', 'Security']), priority: Priority, title: z.string(), rule: z.string(), quotes: z.array(z.string()) })),
});
export type Intelligence = z.infer<typeof Intelligence>;
type Risk = Intelligence['risks'][number];

type Need = [name: string, mentioned: RegExp, why: string];
const TRIGGERS: [feature: string, found: RegExp, needs: Need[]][] = [
  ['Online ordering', /\b(order(ing)?( products| food)? online|online (order\w*|store|shop)|sell\b[^.]*\bonline)\b/i, [
    ['Cart', /\bcart\b/i, 'Buyers collect items before ordering.'], ['Checkout', /\bcheckout\b/i, 'Order details have to be captured.'],
    ['Payment method', /\b(pay\w*|upi|cash on delivery)\b/i, 'An order needs an agreed way to pay.'], ['Order confirmation', /\bconfirmation\b/i, 'Buyers expect proof of the order.'],
    ['Delivery information', /\b(deliver(y)? (address|area|charges?)|shipping)\b/i, 'Goods must reach the buyer.'], ['Order tracking', /\btrack(ing)?\b/i, 'Buyers may ask where the order is.']]],
  ['Online payment', /\b(online (fee )?payments?|pay online|upi)\b/i, [
    ['Payment gateway', /\b(gateway|razorpay|stripe|paytm|phonepe)\b/i, 'Money is processed by a provider account.'],
    ['Checkout step', /\bcheckout\b/i, 'Payment needs a place in the flow.'], ['Refund rules', /\brefunds?\b/i, 'Failed or disputed payments need handling.']]],
  ['Login', /\b(log ?in|sign[- ]?(in|up)|accounts?)\b/i, [
    ['Password recovery', /\b(forgot|reset|recover\w*|otp)\b/i, 'People lose access.'], ['Roles and permissions', /\b(roles?|permissions?|admin)\b/i, 'Decides who sees what.']]],
  ['Booking', /\b(booking|appointments?|reservations?|book a)\b/i, [
    ['Availability calendar', /\b(calendar|slots?|availability)\b/i, 'Prevents double booking.'], ['Cancellation rules', /\bcancel\w*\b/i, 'Plans change.'],
    ['Booking confirmation', /\bconfirmation\b/i, 'Both sides need a record.']]],
  ['File upload', /\bupload\w*\b/i, [['Allowed types and size limits', /\b(size|mb|format|types?)\b/i, 'Controls storage and safety.']]],
  ['Offline use', /\boffline\b/i, [['Data sync', /\bsync\w*\b/i, 'Offline changes must merge later.']]],
  ['Notifications', /\b(notifications?|reminders?)\b/i, [['Delivery channel', /\b(sms|email|whatsapp|push)\b/i, 'Each channel has its own cost and setup.']]],
];

/** True when the match is ruled out, as in "No payments". */
const ruledOut = (sentence: string, at: number) => /\b(no|not|without|don[’']?t)\b[^,;]{0,25}$/i.test(sentence.slice(0, at));

const KIND: Record<string, string> = {
  objective: 'Business objective', projectType: 'Business objective', features: 'Functional', functional: 'Functional', requiredPages: 'Functional',
  nonFunctional: 'Non-functional', design: 'User expectation', userRoles: 'User expectation', technology: 'Technical', constraints: 'Business constraint',
  budget: 'Business constraint', deadline: 'Business constraint', dependencies: 'Dependency', deliverables: 'Deliverable', contentAssets: 'Dependency',
  acceptance: 'Acceptance criteria', responsibilities: 'Responsibility',
};
export const kindOf = (i: Item) => KIND[i.category ?? ''] ?? 'Requirement';
export const needsHuman = (i: Item) => !i.resolved && (i.status !== 'confirmed' || (i.confidence != null && i.confidence < 0.7));

export function analyseIntelligence(p: Project): Intelligence {
  const texts = [p.request, ...(p.replies ?? []).map((r) => r.text)];
  const all = texts.join('\n');
  const parts = texts.flatMap(sentences).map((s) => s.text);
  const considerations: Intelligence['considerations'] = [];
  const dependencies: Intelligence['dependencies'] = [];
  const used: string[] = [];

  for (const [feature, found, needs] of TRIGGERS) {
    const quote = parts.find((s) => { const m = found.exec(s); return m && !ruledOut(s, m.index); });
    if (!quote) continue;
    used.push(feature);
    for (const [name, mentioned, why] of needs) {
      const has = mentioned.test(all);
      dependencies.push({ feature, needs: name, why, quote, mentioned: has });
      if (!has && !considerations.some((c) => c.title === name))
        considerations.push({ title: name, why, quote, from: 'rule', question: `Do you need ${name.toLowerCase()} as part of ${feature.toLowerCase()}?` });
    }
  }
  for (const c of p.analysis?.considerations ?? [])
    if (locate(all, c.quote) && !considerations.some((x) => x.title.toLowerCase() === c.title.toLowerCase())) considerations.push({ ...c, from: 'AI' });

  const items = p.items.filter((i) => !i.superseded && !i.resolved);
  const risks: Risk[] = [];
  const add = (type: Risk['type'], priority: Risk['priority'], title: string, rule: string, quotes: (string | undefined)[] = []) =>
    risks.push({ type, priority, title, rule, quotes: [...new Set(quotes.filter((q): q is string => !!q))] });
  if (items.length) {
    const of = (...c: string[]) => items.filter((i) => c.includes(i.category ?? '') && i.status !== 'missing');
    const said = (list: Item[]) => list.map((i) => i.sentence ?? i.quote);
    const clash = (i: Item) => i.status === 'conflicting';
    for (const [cats, type, priority] of [[['deadline'], 'Timeline', 'Critical'], [['budget'], 'Budget', 'Critical'], [['requiredPages', 'features', 'design', 'technology', 'constraints'], 'Scope', 'High']] as const) {
      const found = of(...cats).filter(clash);
      if (found.length) add(type, priority, 'Statements contradict each other', 'A conflict must be settled before estimating.', said(found));
    }
    if (!of('deadline').length) add('Timeline', 'Medium', 'No deadline given', 'The work cannot be planned without a date.');
    if (!of('budget').length) add('Budget', 'Medium', 'No budget given', 'Scope cannot be sized without a budget.');
    const rushed = of('deadline').filter((i) => /\b(asap|urgent(ly)?|quickly|soon|[1-9] days|1[0-4] days|[12] weeks?)\b/i.test(i.quote ?? ''));
    if (rushed.length) add('Timeline', 'High', 'Short or vague timing', 'Urgent wording or two weeks or less.', said(rushed));
    const tentative = of('features', 'functional').filter((i) => i.status === 'unclear');
    if (tentative.length) add('Scope', 'Medium', 'Features not committed', 'Tentative features can grow the scope later.', said(tentative));
    if (!of('acceptance').length) add('Business', 'High', 'No acceptance criteria', 'Handover can be disputed without agreed checks.');
    const sensitive: string[] = used.filter((f) => f === 'Online payment' || f === 'Login');
    if (sensitive.length && !/\b(secur\w*|encrypt\w*|privacy)\b/i.test(all))
      add('Security', 'High', `${sensitive.join(' and ')} without stated security needs`, 'Money or account data is involved.', dependencies.filter((d) => sensitive.includes(d.feature)).map((d) => d.quote));
    const hard = parts.filter((s) => /\b(offline|integrat\w+|existing (system|software)|old \w*\s?computers?|real[- ]time)\b/i.test(s));
    if (hard.length) add('Technical', 'Medium', 'Needs early technical checking', 'Offline, integration, legacy or real-time work.', hard);
  }
  const order = Priority.options;
  risks.sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority));
  return Intelligence.parse({ considerations, dependencies, risks });
}
