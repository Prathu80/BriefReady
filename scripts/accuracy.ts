/** Scores extraction against labelled requests. `npm run accuracy` = demo rules. `npm run accuracy -- live` = Gemini (needs GEMINI_API_KEY). */
import { analyze } from '../src/lib/analyze.ts';

type Status = 'confirmed' | 'unclear' | 'conflicting';
/** Each label: words that must appear in the evidence, the category group, and the expected classification. */
const CASES: [string, [RegExp, string[], Status][]][] = [
  ['The website must have a login system.', [[/login/i, ['features', 'functional'], 'confirmed']]],
  ['Maybe we can add online payment later.', [[/online payment/i, ['features', 'functional'], 'unclear']]],
  ['The project should launch in 30 days. We need delivery in 60 days.', [[/30 days/, ['deadline'], 'conflicting'], [/60 days/, ['deadline'], 'conflicting']]],
  ['Our budget is ₹50,000. No online payments are needed.', [[/50,000/, ['budget'], 'confirmed'], [/payment/i, ['features', 'functional', 'constraints'], 'confirmed']]],
  ['We need an Android app for students. If possible, it should work offline.', [[/android/i, ['technology', 'projectType'], 'confirmed'], [/offline/i, ['nonFunctional'], 'unclear']]],
  ['Please build a 5 page site. Keep it to one page if that is cheaper.', [[/5 page/i, ['requiredPages'], 'conflicting'], [/one page/i, ['requiredPages'], 'conflicting']]],
  ['Customers should be able to book a table. We might add reviews in the future.', [[/book/i, ['features', 'functional'], 'confirmed'], [/reviews/i, ['features', 'functional'], 'unclear']]],
  ['Staff must upload product photos. The design is subject to approval by our director.', [[/upload/i, ['features', 'functional'], 'confirmed'], [/director/i, ['responsibilities', 'dependencies', 'constraints', 'design'], 'unclear']]],
  ['We want a modern website quickly.', [[/quickly/i, ['deadline'], 'unclear'], [/modern/i, ['design'], 'unclear']]],
  ['The store needs a cart and UPI payments. Delivery must be before 1 March.', [[/cart/i, ['features', 'functional'], 'confirmed'], [/UPI/i, ['features', 'functional', 'constraints'], 'confirmed'], [/March/i, ['deadline'], 'confirmed']]],
];

const mode = process.argv[2] === 'live' ? 'live' : 'demo';
let found = 0, right = 0, total = 0, falseConfirmed = 0;
for (const [request, labels] of CASES) {
  const { items } = await analyze({ title: 'check', projectType: 'general', request, mode });
  for (const [words, categories, expected] of labels) {
    total++;
    const hits = items.filter((i) => i.quote && categories.includes(i.category) && words.test(i.quote));
    if (hits.length) found++;
    if (hits.some((i) => i.status === expected)) right++;
    if (expected !== 'confirmed' && hits.some((i) => i.status === 'confirmed')) falseConfirmed++;
    if (!hits.some((i) => i.status === expected)) console.log(`miss: "${request}" ${words} expected ${expected}, got ${hits.map((i) => i.status).join(',') || 'nothing'}`);
  }
  if (mode === 'live') await new Promise((r) => setTimeout(r, 5000)); // stay within free-tier limits
}
console.log(`\n${mode === 'live' ? 'Live Gemini' : 'Demo rules (not AI)'}: ${total} labelled points, ${found} found, ${right} classified as expected, ${falseConfirmed} wrongly Confirmed.`);
