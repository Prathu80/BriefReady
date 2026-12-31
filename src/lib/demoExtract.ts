/** Demo mode: keyword rules, not AI. Its output goes through the same checks as live results. */
import type { ModelRequirement } from './schema.ts';

const RULES: [string, RegExp][] = [
  ['objective', /(?<!\b(the|a|an|our|your) )\b(need|want|build|create|make|design)\b[^.!?;\n]*/i],
  ['projectType', /\b(mobile app|web app|android app|online store|website|app|portal|dashboard)\b/i],
  ['requiredPages', /\b(\d+|one|two|three|four|five)[- ]pages?\b|\b(home|about|contact|menu|pricing) page\b/gi],
  ['features', /\b(?:(?:no|without) )?(online ordering|booking|book (?:a|an) [a-z]+|login|sign[- ]?up|online payments?|upi payments?|upload(?: product)? photos?|payments?|log ?in|search|contact form|gallery|chat|notifications|blog|cart|reviews|attendance)\b/gi],
  ['design', /\b(modern|simple|clean|minimal|colou?rful|professional|brand colou?rs?)\b/i],
  ['technology', /\b(wordpress|react|next\.js|shopify|android|ios|flutter|node\.js|php|wix)\b/gi],
  ['nonFunctional', /\b(fast|secure|mobile[- ]friendly|responsive|offline)\b/gi],
  ['budget', /(₹|\brs\.? ?|\binr |\$|€)[\d,]+k?|\bbudget\b[^.!?;\n]*/gi],
  ['deadline', /\b(by|before) (\d{1,2}(st|nd|rd|th)? [a-z]+|next [a-z]+|end of [a-z]+|[a-z]+day)\b|\b(asap|quickly|soon|urgent(ly)?|(in|within) \d+ (days?|weeks?|months?))\b/gi],
  ['userRoles', /\b(admins?|customers?|students?|staff|members?|visitors?|teachers?|parents?)\b/gi],
  ['constraints', /[^.!?;\n]*\b(must|only|no|without|don[’']t|do not|does not)\b [^.!?;\n]*/gi],
  ['acceptance', /\b(done when|we will accept|success means)\b[^.!?\n]*/i],
  ['dependencies', /\b(once|after|depends on|waiting for)\b [^.!?;\n]*/i],
  ['contentAssets', /[^.!?;\n]*\b(logo|(photos?|images?)(?! galler)|content)\b[^.!?;\n]*/i],
  ['responsibilities', /[^.!?;\n]*\b(will (provide|send|approve|review)|approves?|approval (?:by|of|from))\b[^.!?;\n]*/i],
];

export function demoExtract(request: string): ModelRequirement[] {
  return RULES.flatMap(([category, rule]) => {
    const found = [...request.matchAll(new RegExp(rule.source, rule.global ? rule.flags : `${rule.flags}g`))];
    // "We do not need a mobile app" must not read as needing one.
    const wanted = ['objective', 'projectType', 'technology'].includes(category)
      ? found.filter((m) => !/\b(no|not|without|never|don[’']t|doesn[’']t)\b[^.!?;,\n]*$/i.test(request.slice(0, m.index))) : found;
    return (rule.global ? wanted : wanted.slice(0, 1)).map((m) => {
      const quote = m[0].trim();
      return {
        category, description: quote, quote, classification: 'confirmed' as const, confidence: 0,
        explanation: 'Matched by a keyword rule.', question: '',
      };
    });
  });
}
