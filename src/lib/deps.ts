/** Dependencies between features. "Stated" comes from the client's words; "suggested" comes from a short rule list. No AI. */
import { blocking, commitmentFlags, sentences } from './commitment.ts';
import type { Project } from './types.ts';

const CAPS: [string, RegExp][] = [
  ['Registration', /\b(regist(er|ration)\w*|sign[- ]?up)\b/i], ['Login', /\b(log ?in|sign[- ]?in|authenticat\w*)\b/i], ['Dashboard', /\bdashboard\b/i],
  ['Cart', /\b(shopping )?cart\b/i], ['Checkout', /\bcheck[- ]?out\b/i], ['Online payment', /\b(online payments?|pay(ment)? gateway|pay online|payments?)\b/i],
  ['Order confirmation', /\border confirmation\b/i], ['Booking', /\b(bookings?|appointments?)\b(?! confirmation)/i], ['Booking confirmation', /\bbooking confirmation\b/i],
];
/** [dependent, prerequisite] */
const RULES = [['Login', 'Registration'], ['Dashboard', 'Login'], ['Checkout', 'Cart'], ['Online payment', 'Checkout'], ['Order confirmation', 'Online payment'], ['Booking confirmation', 'Booking']];
export interface Dep { from: string; to: string; stated: boolean; quote?: string }

const ruledOut = /\b(no|not|without|don[’']?t)\b/i;
export const capsIn = (s: string) => CAPS.filter(([, re]) => re.test(s)).map(([n]) => n);

export function dependencies(p: Project) {
  const split = (t: string[]) => t.flatMap(sentences).map((s) => s.text);
  const said = split([p.request, ...(p.replies ?? []).map((r) => r.text)]);
  // Your own unquoted requirements can show that a feature exists, but never count as the client's words.
  const lines = [...said, ...split(p.items.filter((i) => !i.superseded && i.status !== 'missing' && !i.quote).map((i) => i.text))];
  const present = new Set(lines.filter((s) => !ruledOut.test(s)).flatMap(capsIn));
  const found = new Map<string, Dep>();
  const add = (from: string, to: string, stated: boolean, quote?: string) => { if (from !== to && !found.has(`${from}>${to}`)) found.set(`${from}>${to}`, { from, to, stated, quote }); };
  for (const s of said) {
    if (ruledOut.test(s) || blocking(commitmentFlags(s, s)).length) continue;
    const lead = s.match(/^(after|once|before)\s+([^,]+),(.+)$/i);
    const mid = s.match(/^(.+?)\b(?:depends on|requires|needs|only after|after)\b(.+)$/i);
    const [dependent, needed] = lead ? (/before/i.test(lead[1]) ? [lead[2], lead[3]] : [lead[3], lead[2]]) : mid ? [mid[1], mid[2]] : ['', ''];
    for (const a of capsIn(dependent)) for (const b of capsIn(needed)) add(a, b, true, s);
  }
  for (const [a, b] of RULES) if (present.has(a) && present.has(b)) add(a, b, false);
  return [...found.values()];
}

/** Each loop once, as a list of names. */
export function cycles(links: { from: string; to: string }[]) {
  const out = new Map<string, string[]>(), done = new Set<string>();
  const walk = (n: string, path: string[]) => {
    const at = path.indexOf(n);
    if (at >= 0) { const loop = path.slice(at); out.set([...loop].sort().join(), loop); return; }
    if (done.has(n)) return;
    for (const l of links) if (l.from === n) walk(l.to, [...path, n]);
    done.add(n);
  };
  links.forEach((l) => walk(l.from, []));
  return [...out.values()];
}
/** Everything a node needs through another node, excluding what it needs directly. */
export function indirect(links: { from: string; to: string }[], start: string) {
  const direct = links.filter((l) => l.from === start).map((l) => l.to), seen = new Set(direct), queue = [...direct];
  for (let n = queue.shift(); n; n = queue.shift()) for (const l of links) if (l.from === n && !seen.has(l.to)) { seen.add(l.to); queue.push(l.to); }
  return [...seen].filter((x) => x !== start && !direct.includes(x));
}
