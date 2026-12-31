/** Rule-based language analysis. Pure and deterministic: the same text always gives the same answer. */
export interface Span { start: number; end: number; text: string }

export const FLAG_LABEL = {
  tentative: 'Tentative wording', conditional: 'Conditional statement', optional: 'Optional',
  future: 'Future consideration', approval: 'Needs approval', preference: 'Preference, not a commitment',
  question: 'Asked as a question', vague: 'Vague wording', negation: 'Negative statement',
} as const;
export type Flag = keyof typeof FLAG_LABEL;

const RULES: [Flag, RegExp][] = [
  ['tentative', /\b(maybe|perhaps|might|may (be|add|need|want|also)|could|possibly|probably|ideally|shayad|kadachit|not (yet )?sure|unsure|undecided|thinking (of|about)|we'?ll see|let'?s see|if possible)\b/i],
  ['conditional', /\b(if(?! possible)|unless|depending on|depends on|provided that|in case)\b/i],
  ['optional', /\b(optional(ly)?|nice[- ]to[- ]have|not (mandatory|compulsory|essential))\b/i],
  ['future', /\b((?<!no )later|eventually|in (the )?future|future (requirement|phase|version)|phase (2|two)|next phase|down the line|some ?day)\b/i],
  ['approval', /\b(subject to|pending|awaiting|needs?|requires?) [\w ]{0,20}?approval\b|\bsubject to\b|\bto be (approved|decided|confirmed)\b/i],
  ['preference', /\b(preferably|prefer(s|red)?|would be (nice|good|great))\b/i],
];
export const VAGUE = /\b(modern|simple|asap|quickly|soon|nice|clean|good|professional|fast|easy|attractive|user[- ]friendly|some|few|etc)\b/i;
export const NEGATION = /\b(no(?! later)|not|never|without|don'?t|doesn'?t|won'?t|exclude[sd]?|excluding)\b/i;

// Hindi and Marathi. \b does not work in Devanagari, so word edges are spelled out; the nukta is ignored.
const deva = (words: string) => new RegExp(`(?<![\\p{L}\\p{M}])(${words})(?![\\p{L}\\p{M}])`, 'u');
const INDIC: [Flag, RegExp][] = [
  ['tentative', deva('शायद|संभवत[ःह]?|हो सकता है|हो सकती है|सोच रहे|तय नहीं|पक्का नहीं|पक्का कुछ नहीं|पैसे (बचे|उरले)|जमल्यास|कदाचित|बहुतेक|कदाचीत|विचार करत आहोत|ठरलेले? नाही|नक्की नाही')],
  ['conditional', deva('अगर|यदि|बशर्ते|पर निर्भर|जर|असल्यास|झाल्यास|अवलंबून')],
  ['optional', deva('वैकल्पिक|ऐच्छिक|पर्यायी|(जरूरी|अनिवार्य) नहीं|(आवश्यक|गरजेचे|अनिवार्य) नाही')],
  ['future', deva('बाद में|भविष्य में|आगे चलकर|अगले चरण|नंतर (पाहू|बघू|करू|जोडू)|भविष्यात|पुढील टप्प्यात|पुढे')],
  ['approval', deva('मंजूरी (के बाद|बाकी)|अनुमोदन|मंजुरी (नंतर|बाकी)|मान्यतेनंतर')],
  ['preference', deva('हो सके तो|अच्छा होगा|बेहतर होगा|शक्य असल्यास|चांगले होईल|शक्यतो')],
];
const INDIC_NOT = deva('नहीं|मत|बिना|नाही|नको|शिवाय');
const INDIC_VAGUE = deva('जल्दी|आधुनिक|आसान|अच्छा|सुंदर|लवकर|सोपे|चांगले|छान');
const plain = (s: string) => s.normalize('NFD').replace(/\u093C/g, '').normalize('NFC');
const straight = (s: string) => s.replace(/[‘’]/g, "'");

export function commitmentFlags(clause: string, quote = ''): Flag[] {
  // "Could you build…?" is a polite request, not a tentative one.
  const polite = /\b(can|could|would) you\b/i.test(clause);
  const text = straight(clause).replace(/\b(can|could|would) you\b/gi, '');
  const flags = RULES.filter(([, rule]) => rule.test(text)).map(([f]) => f);
  const indic = plain(text);
  for (const [f, rule] of INDIC) if (rule.test(indic) && !flags.includes(f)) flags.push(f);
  if (!polite && text.includes('?')) flags.push('question');
  if (VAGUE.test(quote) || INDIC_VAGUE.test(plain(quote))) flags.push('vague');
  if (NEGATION.test(text) || INDIC_NOT.test(indic)) flags.push('negation');
  return flags;
}

/** Every flag except negation stops a point being Confirmed: "No payments" is a clear decision. */
export const blocking = (flags: Flag[]) => flags.filter((f) => f !== 'negation');

/** Sentences end at punctuation followed by space, but not after common abbreviations or inside 1.5 and Next.js. */
export function sentences(source: string): Span[] {
  const out: Span[] = [];
  const end = /[.!?।॥]+(?=\s|$)|\n+/g;
  let from = 0;
  const push = (to: number) => {
    const raw = source.slice(from, to);
    const text = raw.trim();
    if (text) {
      const start = from + raw.indexOf(text);
      out.push({ start, end: start + text.length, text });
    }
    from = to;
  };
  for (const m of source.matchAll(end)) {
    if (m[0].startsWith('.') && /(\b(rs|approx|e\.g|i\.e|mr|mrs|dr|no|vs|st)|रु)$/i.test(source.slice(0, m.index))) continue;
    push(m.index + m[0].length);
  }
  push(source.length);
  return out;
}

/** Splits where a new, separately hedged idea starts, so "login, and maybe a blog" keeps login firm. */
export function clauses(s: Span): Span[] {
  const cut = /;|,(?=\s*(but|and maybe|and perhaps|maybe|perhaps|and possibly|though)\b)|,(?=\s*(लेकिन|मगर|पण|परंतु|शायद|कदाचित))|\s(?=(but\b|लेकिन |मगर |पण |परंतु ))/gi;
  const points = [0, ...[...s.text.matchAll(cut)].map((m) => m.index + m[0].length), s.text.length];
  return points.slice(1).map((to, i) => ({ start: s.start + points[i], end: s.start + to, text: s.text.slice(points[i], to) }))
    .filter((c) => c.text.trim());
}

// Only a sentence that is nothing but a qualifier refers backwards; "Maybe a blog." is a new idea.
const FOLLOW_ON = /^(but |though )?((maybe|perhaps|possibly)( later| not)?|(that|this|it)('?s| is| would be) (optional|for later|not confirmed)|only if .+|if possible|optional|later|(we are |we're )?not sure( yet| about (that|this|it))?|subject to .+|(शायद|कदाचित) ?(बाद में|नंतर)?|बाद में|नंतर पाहू)[.!?।]*$/i;

/** The words that decide how committed the quoted text is. */
export function scope(source: string, start: number, end: number) {
  const all = sentences(source);
  const hit = all.flatMap(clauses).filter((c) => c.start < end && c.end > start);
  const sentence = all.filter((s) => s.start < end && s.end > start);
  const next = sentence.length ? all[all.indexOf(sentence.at(-1)!) + 1] : undefined;
  // A short "Maybe later." qualifies the statement before it.
  const followOn = next && next.text.length <= 45 && FOLLOW_ON.test(straight(next.text)) ? next.text : '';
  return {
    clause: [...hit.map((c) => c.text.trim()), followOn].filter(Boolean).join(' '),
    sentence: [...sentence.map((s) => s.text), followOn].filter(Boolean).join(' '),
  };
}

export interface Conflict { category: string; topic: string; spans: Span[] }

const WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = (s: string) => WORDS[s.toLowerCase()] ?? Number(s.replace(/,/g, ''));
const N = '(\\d+|a|one|two|three|four|five|six|seven|eight|nine|ten)';
const UNIT: Record<string, number> = { day: 1, week: 7, month: 30 };
const DELIVERY = /\b(launch|deliver\w*|deadline|ready|go(es)? live|live|finish\w*|complet\w*|due|we need (it|this|the (site|website|app)))\b/i;
const PHASED = /\b(beta|phase|prototype|draft|mock-?up|mvp|first version|demo)\b/i;
const FEATURES: [string, RegExp][] = [
  ['online payment', /\b(online )?payments?\b/i], ['login', /\b(log ?in|sign[- ]?in)\b/i], ['blog', /\bblog\b/i],
  ['chat', /\bchat\b/i], ['online ordering', /\b(online )?order(ing|s)?\b/i], ['booking', /\bbooking\b/i],
  ['notifications', /\bnotifications?\b/i], ['search', /\bsearch\b/i],
];

function timeValue(s: string): string | null {
  const d = s.match(new RegExp(`\\b(?:in|within) ${N} (day|week|month)s?\\b`, 'i'));
  if (d) return `${num(d[1]) * UNIT[d[2].toLowerCase()]} days`;
  const date = s.match(/\b(\d{1,2})(?:st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*/i);
  return date ? `${date[1]} ${date[2].toLowerCase()}` : null;
}

/** Statements that give different answers to the same question. */
export function findConflicts(source: string): Conflict[] {
  const all = sentences(source);
  const out: Conflict[] = [];
  const differing = (category: string, topic: string, value: (s: string) => string | null) => {
    const found = all.map((s) => ({ s, v: value(s.text) })).filter((x) => x.v !== null);
    if (new Set(found.map((x) => x.v)).size > 1) out.push({ category, topic, spans: found.map((x) => x.s) });
  };
  differing('deadline', 'deadline', (s) => (DELIVERY.test(s) && !PHASED.test(s) ? timeValue(s) : null));
  differing('budget', 'budget', (s) => {
    if (!/\b(budget|cost|pay|spend|price)\b/i.test(s) || PHASED.test(s)) return null;
    const m = [...s.matchAll(/(?:₹|\brs\.? ?|\binr ?|\$|€)\s?([\d,]+)(k)?/gi)].map((x) => num(x[1]) * (x[2] ? 1000 : 1));
    return m.length ? m.join('-') : null;
  });

  const pages = [...source.matchAll(/\b(\d+|one|single|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/gi)];
  if (new Set(pages.map((m) => (m[1].toLowerCase() === 'single' ? 1 : num(m[1])))).size > 1) {
    const spans = all.filter((s) => pages.some((m) => m.index >= s.start && m.index < s.end));
    out.push({ category: 'requiredPages', topic: 'page count', spans });
  }

  for (const [topic, word] of FEATURES) {
    const yes: Span[] = [];
    const no: Span[] = [];
    for (const c of all.flatMap(clauses)) {
      const at = straight(c.text).search(word);
      if (at < 0) continue;
      const before = straight(c.text).slice(Math.max(0, at - 30), at);
      const after = straight(c.text).slice(at, at + 45);
      const negated = /\b(no|without|don'?t (need|want)|not (need|want)(ed|ing)?|do not (need|want))\b[^,]{0,20}$/i.test(before)
        || /\b(is|are)(n'?t| not) (needed|required|wanted)\b/i.test(after);
      if (blocking(commitmentFlags(c.text)).length) continue; // tentative mentions do not contradict anything
      (negated ? no : yes).push(c);
    }
    if (yes.length && no.length) out.push({ category: 'features', topic, spans: [...no, ...yes] });
  }
  const both = (category: string, topic: string, a: RegExp, b: RegExp) => {
    const firm = all.filter((s) => !blocking(commitmentFlags(s.text)).length);
    const x = firm.filter((s) => a.test(s.text)), y = firm.filter((s) => b.test(s.text) && !x.includes(s));
    if (x.length && y.length) out.push({ category, topic, spans: [...x, ...y] });
  };
  both('design', 'design style', /\b(minimal(ist)?|simple|plain) (design|look|style|and clean)\b|\bkeep it (minimal|simple|plain)\b/i, /\b(flashy|very colou?rful|lots of (colou?rs|animations?)|heavy animations?)\b/i);
  both('technology', 'target platform', /\b(android only|only (for |on )?android)\b/i, /\b(ios|iphones?)\b/i);
  for (const verb of ['add', 'edit', 'delete', 'upload', 'post'])
    both('constraints', `who can ${verb}`, new RegExp(`\\bonly (the )?(admin|owner|manager|teacher|staff)s?\\b.*\\b${verb}\\b`, 'i'), new RegExp(`\\b(customers|students|users|parents|anyone|everyone)\\b.*\\bcan\\b.*\\b${verb}\\b`, 'i'));
  return out;
}
