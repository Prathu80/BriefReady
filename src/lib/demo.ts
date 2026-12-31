import { demoExtract } from './demoExtract.ts';
import { verify } from './verify.ts';
import type { Project } from './types.ts';

export const SAMPLE_REQUEST =
  'We need a modern website for our tuition classes quickly. Parents should see reviews and there should be a contact form. It must be mobile friendly. Maybe online payment later. We want 5 pages, but keep it to one page if that’s cheaper. Budget is ₹25,000. We need it in 30 days. Delivery in 60 days is also fine. We will send the logo and photos next week.';

export const SAMPLE_REPLY =
  'We have decided on 5 pages. The final delivery is in 30 days. No online payment is needed. The principal will approve the design.';

/** The sample project is made by the same keyword rules and checks as demo mode. Nothing here comes from AI. */
export function demoProject(): Project {
  const now = new Date().toISOString();
  const { items, discarded, downgraded } = verify(SAMPLE_REQUEST, demoExtract(SAMPLE_REQUEST));
  return {
    id: 'demo-sample', name: 'Tuition classes website (sample)', type: 'website', demo: true, createdAt: now,
    request: SAMPLE_REQUEST,
    items: items.map((i) => ({ ...i, confidence: null })),
    analysis: { mode: 'demo', model: 'keyword rules (not AI)', analysedAt: now, discarded, downgraded },
  };
}
