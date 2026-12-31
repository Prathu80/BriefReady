/** Deterministic checks. The model proposes; only this file decides what stays Confirmed. */
import { CATEGORIES, type ModelRequirement, type Requirement } from './schema.ts';
import { blocking, commitmentFlags, findConflicts, scope, FLAG_LABEL, NEGATION, type Flag } from './commitment.ts';

const GENERIC = new Set('the and for with our their this that must should will would need needs needed want wants client project required requirement requirements website site page pages app application feature features user users deadline budget build include includes provide provided design'.split(' '));

/** Lower-cases, straightens quotes and collapses spaces, keeping a map back to original positions. */
function normalise(s: string) {
  let out = '';
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i].replace(/[‘’]/, "'").replace(/[“”]/, '"');
    if (/\s/.test(ch)) {
      if (out.endsWith(' ')) continue;
      out += ' ';
    } else out += ch.toLowerCase()[0];
    map.push(i);
  }
  return { out, map };
}

export function locate(source: string, quote: string): { start: number; end: number } | null {
  const needle = normalise(quote.trim()).out;
  if (needle.length < 2) return null;
  const { out, map } = normalise(source);
  const word = /[\p{L}\p{N}]/u;
  for (let at = out.indexOf(needle); at !== -1; at = out.indexOf(needle, at + 1)) {
    const before = out[at - 1] ?? ' ';
    const after = out[at + needle.length] ?? ' ';
    // A quote must not begin or end in the middle of a word.
    if ((word.test(before) && word.test(needle[0])) || (word.test(after) && word.test(needle.at(-1)!))) continue;
    return { start: map[at], end: map[at + needle.length - 1] + 1 };
  }
  return null;
}

const stems = (s: string) =>
  (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !GENERIC.has(w)).map((w) => w.slice(0, 4));

/** Why a point cannot be Confirmed, or null if nothing stands against it. */
export function doubt(description: string, quote: string, flags: Flag[], sentence: string): string | null {
  const hard = blocking(flags);
  if (hard.length) return `${hard.map((f) => FLAG_LABEL[f]).join(', ')}.`;
  if (flags.includes('negation') && !NEGATION.test(description.replace(/[‘’]/g, "'")))
    return 'The sentence contains a negative that the summary does not reflect.';
  const extra = (description.match(/\d+/g) ?? []).filter((n) => !quote.includes(n));
  if (extra.length) return 'The summary contains a number that the quoted words do not.';
  const words = stems(description);
  const known = new Set(stems(sentence));
  if (words.length && words.filter((w) => known.has(w)).length / words.length < 0.5)
    return 'The summary goes further than the client’s words.';
  return null;
}

const CAUTION = { confirmed: 0, unclear: 1, conflicting: 2, missing: 3 };

export function verify(source: string, proposed: ModelRequirement[]) {
  let discarded = 0;
  let downgraded = 0;
  const items: Requirement[] = [];
  const keys = new Map<Requirement, string>();

  const add = (category: string, start: number, end: number, text: string, status: Requirement['status'], explanation: string, confidence: number | null, question = '') => {
    const cat = CATEGORIES.find((x) => x.key === category)!;
    const around = scope(source, start, end);
    const quote = source.slice(start, end);
    const item: Requirement = {
      id: `R${items.length + 1}`, category, slot: cat.slot, status, text, quote, start, end,
      sentence: around.sentence, flags: commitmentFlags(around.clause, quote), explanation, confidence,
      question: status === 'confirmed' ? undefined : question || cat.ask,
    };
    items.push(item);
    return item;
  };

  for (const p of proposed) {
    const at = locate(source, p.quote);
    if (!CATEGORIES.some((x) => x.key === p.category) || !at) { discarded++; continue; } // no evidence, never shown
    // One entry per category and evidence; if the model repeats itself, keep the more cautious label.
    const twin = items.find((i) => i.category === p.category && i.start === at.start && i.end === at.end);
    if (twin) {
      if (CAUTION[p.classification] > CAUTION[twin.status]) {
        twin.status = p.classification;
        twin.question = p.question.trim() || CATEGORIES.find((x) => x.key === p.category)!.ask;
        twin.explanation = 'The same words were classified two ways, so the more cautious label was kept.';
      }
      continue;
    }
    const item = add(p.category, at.start, at.end, p.description, p.classification, p.explanation, p.confidence, p.question.trim());
    if (p.conflictKey) keys.set(item, p.conflictKey);
    const reason = doubt(item.text, item.quote!, item.flags!, scope(source, at.start, at.end).sentence);
    if (item.status === 'confirmed' && reason) {
      item.status = 'unclear';
      item.question = CATEGORIES.find((x) => x.key === p.category)!.ask;
      item.explanation = `Changed to Unclear by the app. ${reason}`;
      downgraded++;
    }
  }

  const markConflict = (group: Requirement[], id: string, topic: string) => {
    const said = [...new Set(group.map((i) => `“${i.sentence}”`))].join(' and ');
    for (const i of group) {
      if (i.status === 'confirmed') downgraded++;
      Object.assign(i, {
        status: 'conflicting', conflictId: id,
        explanation: `These statements about ${topic} disagree: ${said}.`,
        question: `Which is correct for ${topic}: ${said}?`,
      });
    }
  };

  // Rules find contradictions whether or not the model noticed them, and add any side it left out.
  findConflicts(source).forEach((c, n) => {
    const group = c.spans.flatMap((span) => {
      const same = items.filter((i) => i.category === c.category && i.start! < span.end && i.end! > span.start);
      return same.length ? same : [add(c.category, span.start, span.end, span.text, 'unclear', '', null)];
    });
    markConflict(group, `C${n + 1}`, c.topic);
  });

  // Model-reported conflicts count only when two separate pieces of evidence back them.
  const byKey = new Map<string, Requirement[]>();
  keys.forEach((k, item) => !item.conflictId && byKey.set(k, [...(byKey.get(k) ?? []), item]));
  [...byKey.values()].forEach((group, n) => {
    if (new Set(group.map((i) => i.start)).size > 1) markConflict(group, `M${n + 1}`, 'this point');
  });
  // A point whose quoted words contain a disputed statement cannot stay Confirmed.
  for (const i of items) {
    if (i.status === 'confirmed' && items.some((c) => c.status === 'conflicting' && c.conflictId && i.start! <= c.start! && i.end! >= c.end!)) {
      i.status = 'unclear';
      i.explanation = 'Changed to Unclear by the app. It includes a statement that conflicts with another.';
      downgraded++;
    }
  }

  for (const i of items) {
    if (i.status === 'conflicting' && !i.conflictId) {
      i.status = 'unclear';
      i.explanation = 'Reported as conflicting, but only one side has evidence.';
    }
    if (i.status !== 'confirmed') {
      if (i.confidence !== null) i.confidence = Math.min(i.confidence, 0.6);
      i.question ||= CATEGORIES.find((x) => x.key === i.category)!.ask;
    }
  }

  for (const cat of CATEGORIES) {
    // "Features" and "functional requirements" answer the same question, so one covers the other.
    const same = ['features', 'functional'].includes(cat.key) ? ['features', 'functional'] : [cat.key];
    if (items.some((i) => same.includes(i.category))) continue;
    items.push({
      id: `R${items.length + 1}`, category: cat.key, slot: cat.slot, status: 'missing',
      text: `${cat.label}: not stated`, confidence: null,
      explanation: 'No supported statement about this was found in the request.', question: cat.ask,
    });
  }
  return { items, discarded, downgraded };
}
