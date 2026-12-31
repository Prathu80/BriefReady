/** Realistic requests run through demo extraction plus the real rules. This does not measure Gemini. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { AnalysisResult } from '../src/lib/schema.ts';

type Expect = [category: string, quotePart: string, status: string];
const CASES: [request: string, expected: Expect[]][] = [
  ['Maybe we can add online payment later.', [['features', 'payment', 'unclear']]],
  ['The website must have a login system.', [['features', 'login', 'confirmed']]],
  ['The project should launch in 30 days. We need delivery in 60 days.', [['deadline', '30 days', 'conflicting'], ['deadline', '60 days', 'conflicting']]],
  ['Build a modern website quickly.', [['design', 'modern', 'unclear'], ['deadline', 'quickly', 'unclear']]],
  ['Maybe we pay approx. Rs. 40,000 for the booking page.', [['budget', '40,000', 'unclear']]],
  ['We would prefer a gallery, preferably with captions.', [['features', 'gallery', 'unclear']]],
  ['Online payment. Maybe later.', [['features', 'payment', 'unclear']]],
  ['The store needs a cart and login, but a blog is optional.', [['features', 'login', 'confirmed'], ['features', 'blog', 'unclear']]],
  ['Chat is required, subject to approval from our director.', [['features', 'Chat', 'unclear']]],
  ['We might need notifications.', [['features', 'notifications', 'unclear']]],
  ['Perhaps a contact form. We are not sure about reviews.', [['features', 'contact form', 'unclear'], ['features', 'reviews', 'unclear']]],
  ['Include search if possible.', [['features', 'search', 'unclear']]],
  ['We do not need payments. Customers can pay online through payment links.', [['features', 'payments', 'conflicting']]],
  ['Our budget is ₹40,000. We can spend ₹60,000 on this.', [['budget', '40,000', 'conflicting'], ['budget', '60,000', 'conflicting']]],
  ['Need a 5-page site. Keep it to one page.', [['requiredPages', '5-page', 'conflicting']]],
  ['Delivery by 10 March. The launch is by 25 March.', [['deadline', '10 March', 'conflicting'], ['deadline', '25 March', 'conflicting']]],
  ['Could you make us a website with a booking system?', [['features', 'booking', 'confirmed']]],
  ['Deliver the beta in 2 weeks and finish the project in 6 weeks.', [['deadline', '2 weeks', 'confirmed']]],
  ['The app must work offline. No chat. Deliver within 45 days.', [['nonFunctional', 'offline', 'confirmed'], ['deadline', '45 days', 'confirmed']]],
  ['Login is needed, and maybe a blog.', [['features', 'Login', 'confirmed'], ['features', 'blog', 'unclear']]],
  ['We need a gallery. Maybe a blog.', [['features', 'gallery', 'confirmed'], ['features', 'blog', 'unclear']]],
  ['We need it no later than 12 April.', [['objective', 'need', 'confirmed']]],
];

for (const [request, expected] of CASES) {
  test(request, async () => {
    const input = { title: 't', projectType: 'website' as const, request, mode: 'demo' as const };
    const first = await analyze(input, {});
    AnalysisResult.parse(first);
    for (const [category, part, status] of expected) {
      const found = first.items.filter((i) => i.category === category && i.quote?.toLowerCase().includes(part.toLowerCase()));
      assert.ok(found.length, `nothing for ${category} "${part}"`);
      for (const i of found) assert.equal(i.status, status, `${category} "${i.quote}": ${i.explanation}`);
    }
    for (const i of first.items) if (i.quote) assert.equal(request.slice(i.start, i.end), i.quote);
    assert.deepEqual((await analyze(input, {})).items, first.items, 'same input, same result');
  });
}
