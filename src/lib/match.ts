/** Rule-based meaning matching: a hand-written synonym list plus word overlap. Not AI. */
const CONCEPTS: [string, RegExp][] = [
  ['sign-in', /\b(sign(ing)?[- ]?(in|into|up)|log(ging)?[- ]?(in|into|on)|login|authenticat\w*|register\w*|registration)\b( (to |into )?((their|an|the) )?accounts?)?|\b(user |customer )?accounts?\b/g],
  ['payment', /\b(pay(ing|ments?)?( online)?|online payments?|check[- ]?out)\b/g],
  ['gallery', /\b((photo|image|picture)s? )?galler(y|ies)\b|\bphoto albums?\b/g],
  ['contact form', /\b(contact|enquiry|inquiry) forms?\b|\bget in touch form\b/g],
  ['search', /\bsearch(ing)?( (bar|box|function\w*))?\b/g],
  ['chat', /\b(live )?chat( ?box|bot)?\b|\bmessaging\b/g],
  ['notification', /\b(notifications?|alerts?|reminders?)\b/g],
  ['admin area', /\badmin(istrator)? (panel|dashboard|area|portal)\b|\bback[- ]?office\b/g],
  ['mobile app', /\b(mobile|android|ios|phone) app(lication)?s?\b/g],
  ['blog', /\b(blog|news)( (section|page))?\b/g],
];
const STOP = new Set('needed needs wanted keep retain still same the and for with our their its this that also add need want will should must can could please now only just not longer remove drop skip cancel more make have has website site app page user customer client visitor member them instead change project include able let allow using use via through feature option section shall into way online you are off well'.split(' '));
const stem = (w: string) => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1').replace(/our$/, 'or').replace(/is(e|ed|ation)$/, 'iz$1');
const tokens = (s: string) => new Map((s.match(/[a-z]{3,}/g) ?? []).map((w) => [stem(w), w] as const).filter(([k, w]) => !STOP.has(k) && !STOP.has(w)));
/** One letter different in a long word counts as a spelling slip. */
const near = (a: string, b: string) => {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (a[i] === b[i]) i++;
  return [a.slice(i + 1) === b.slice(i + 1), a.slice(i + 1) === b.slice(i), a.slice(i) === b.slice(i + 1)].some(Boolean);
};
export const missingFrom = (a: Map<string, string>, b: Map<string, string>) => [...a].filter(([k]) => ![...b.keys()].some((x) => near(k, x))).map(([, w]) => w);

export function parse(s: string) {
  let rest = s.toLowerCase().replace(/e-mail/g, 'email');
  const concepts: string[] = [];
  for (const [name, re] of CONCEPTS) { const next = rest.replace(re, ' '); if (next !== rest) concepts.push(name); rest = next; }
  return { concepts, detail: tokens(rest), raw: tokens(s.toLowerCase()) };
}
/** Shared concept, or at least half of the shorter statement's words. */
export function related(a: string, b: string) {
  const x = parse(a), y = parse(b);
  if (x.concepts.some((c) => y.concepts.includes(c))) return true;
  if (x.concepts.length || y.concepts.length) return false;
  const small = Math.min(x.raw.size, y.raw.size);
  return small > 0 && (x.raw.size - missingFrom(x.raw, y.raw).length) / small >= 0.5;
}
const OPPOSITES: [RegExp, RegExp][] = [
  [/\bpublic\b/i, /\bprivate\b/i], [/\bfree\b/i, /\bpaid\b|\bsubscription\b/i], [/\bmandatory\b|\brequired\b/i, /\boptional\b/i],
  [/\boffline\b/i, /\bonline only\b/i], [/\b(sign|log)[- ]?in\b|\blogin\b|\baccounts?\b/i, /\b(without|no) (signing|logging|sign|log|login|account)|\bguest\b/i],
];
export const opposes = (a: string, b: string) => OPPOSITES.some(([x, y]) => (x.test(a) && !y.test(a) && y.test(b)) || (y.test(a) && x.test(b) && !y.test(b)));
