/** Adaptive checklist. Deterministic: built from the request text and the user's current requirement labels. */
import { blocking, commitmentFlags, sentences } from './commitment.ts';
import type { Item, Project, ProjectType } from './types.ts';

export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type State = 'covered' | 'incomplete' | 'conflicting' | 'missing';
export const PRIORITIES: Priority[] = ['critical', 'high', 'medium', 'low'];

interface Topic {
  key: string; label: string;
  /** Importance for [website, webapp, mobile, ecommerce, design, general]: 0 not applicable, 1 low, 2 medium, 3 high, 4 critical. */
  rank: number[];
  categories: string[];
  words?: RegExp;
  ask: string; reason: string; options?: string[];
  sensitive?: boolean;
}
/** A responsibility only defines "done" if it is about approval or handover, not e.g. sending a logo. */
export const DONE_WORDS = /\b(done when|finished when|hand ?over|sign[- ]?off|final delivery includes|approv\w*|definition of done)\b/i;
const TYPES: ProjectType[] = ['website', 'webapp', 'mobile', 'ecommerce', 'design', 'general'];

export const TOPICS: Topic[] = [
  { key: 'objective', label: 'Project objective', rank: [4, 4, 4, 4, 4, 4], categories: ['objective'], words: /\b(goal|objective|purpose|so that|in order to)\b/i,
    ask: 'What is the main result you want from this project?', reason: 'Every scope decision depends on the goal.' },
  { key: 'audience', label: 'Target audience', rank: [3, 3, 3, 3, 3, 2], categories: ['userRoles'], words: /\b(audience|target (users|customers)|customers?|students?|visitors?|clients|members|patients|parents)\b/i,
    ask: 'Who will mainly use it?', reason: 'The audience shapes content, design and features.', options: ['General public', 'Existing customers', 'Internal team', 'Businesses'] },
  { key: 'pages', label: 'Pages or screens', rank: [4, 3, 3, 3, 0, 1], categories: ['requiredPages'], words: /\b(pages?|screens?)\b/i,
    ask: 'Which pages or screens do you need?', reason: 'The number of pages drives effort and timeline.', options: ['Home', 'About', 'Services or products', 'Contact'] },
  { key: 'features', label: 'Features', rank: [3, 4, 4, 4, 0, 4], categories: ['features', 'functional'], words: /\b(should|must|can|able to|need to) (add|see|view|track|upload|book|order|search|manage|mark|send|get|download|pay|create|edit)\b|\b(cart|reports?|booking|attendance)\b/i,
    ask: 'What must people be able to do? Please list the must-have actions.', reason: 'Features define what has to be built.' },
  { key: 'content', label: 'Content and assets', rank: [3, 2, 2, 3, 3, 1], categories: ['contentAssets'], words: /\b(content|logo|photos?|images?|product (details|list|catalogue)|text for)\b/i,
    ask: 'Who will provide the text, images and logo, and by when?', reason: 'Late content is a common cause of delay.', options: ['We will provide everything', 'You create it', 'Shared'] },
  { key: 'design', label: 'Design', rank: [2, 2, 2, 2, 4, 1], categories: ['design'], words: /\b(design|colou?rs?|brand(ing)?|theme|look and feel|modern|minimal)\b/i,
    ask: 'Can you share two or three examples of the look you want, and any brand colours?', reason: 'Words like “modern” mean different things to different people.' },
  { key: 'authentication', label: 'Authentication', rank: [0, 3, 3, 2, 0, 1], categories: [], sensitive: true, words: /\b(log ?in|sign[- ]?(in|up)|register|accounts?|password|otp|authentication)\b/i,
    ask: 'Do users need accounts? If so, how should they sign in?', reason: 'Accounts affect security, data storage and effort.', options: ['No accounts', 'Email and password', 'Mobile OTP', 'Google sign-in'] },
  { key: 'payment', label: 'Payment', rank: [0, 1, 1, 4, 0, 0], categories: [], sensitive: true, words: /\b(payments?|pay online|upi|razorpay|stripe|checkout|cash on delivery)\b/i,
    ask: 'Will money be taken through the product? Which payment methods?', reason: 'Payments need a provider account, testing and refund rules.', options: ['No online payment', 'UPI and cards', 'Cash on delivery', 'Both online and cash'] },
  { key: 'integrations', label: 'Integrations', rank: [1, 2, 2, 2, 0, 2], categories: [], words: /\b(integrat\w+|api|whatsapp|google (maps|sheets|analytics)|third[- ]party|sms|email notifications?|erp|crm)\b/i,
    ask: 'Must it connect with any other service or existing system?', reason: 'Each connection adds setup, access and testing.', options: ['None', 'WhatsApp', 'Maps', 'Existing software'] },
  { key: 'technology', label: 'Technology', rank: [1, 2, 3, 2, 1, 3], categories: ['technology', 'constraints'], words: /\b(wordpress|react|next\.js|shopify|flutter|android|ios|node(\.js)?|php|python|java|wix)\b/i,
    ask: 'Are there platforms or technologies we must use?', reason: 'The platform changes cost, skills and maintenance.', options: ['No preference', 'Android only', 'Android and iOS', 'Existing platform'] },
  { key: 'hosting', label: 'Hosting and publishing', rank: [2, 2, 2, 2, 0, 1], categories: [], words: /\b(hosting|domain|server|deploy\w*|play ?store|app ?store|cloud)\b/i,
    ask: 'Who provides the domain, hosting or store account, and who pays for it?', reason: 'Without these the finished work cannot go live.', options: ['We already have them', 'Please set them up', 'Not sure'] },
  { key: 'security', label: 'Security and privacy', rank: [1, 3, 3, 3, 0, 2], categories: [], sensitive: true, words: /\b(secur\w+|privacy|encrypt\w*|data protection|confidential|backup)\b/i,
    ask: 'What personal or sensitive data will be stored, and who may see it?', reason: 'Personal data brings legal and security duties.', options: ['No personal data', 'Names and contacts', 'Payment or ID details'] },
  { key: 'budget', label: 'Budget', rank: [3, 3, 3, 3, 3, 3], categories: ['budget'], words: /(₹|\brs\.? ?\d|\$\d|\bbudget\b)/i,
    ask: 'What budget range should we plan within?', reason: 'The budget decides how much scope is realistic.', options: ['Under ₹25,000', '₹25,000–75,000', 'Above ₹75,000'] },
  { key: 'timeline', label: 'Timeline', rank: [4, 3, 3, 4, 3, 3], categories: ['deadline'], words: /\b(deadline|by \d{1,2} \w+|(in|within) \d+ (days?|weeks?|months?)|(launch|ready|deliver\w*|finish\w*) (by|before) \w+|launch date|asap|urgent)\b/i,
    ask: 'What date must it be ready, and is that date fixed?', reason: 'A date is needed to plan and to say what fits.', options: ['Within 2 weeks', 'Within 1 month', '1–3 months', 'Flexible'] },
  { key: 'roles', label: 'User roles', rank: [0, 3, 3, 3, 0, 2], categories: [], words: /\b(admins?|teachers?|staff|managers?|owners?|roles?|students should|customers can)\b/i,
    ask: 'Which types of user are there, and what can each one do?', reason: 'Each role needs its own screens and permissions.', options: ['One type of user', 'Users and admin', 'Three or more'] },
  { key: 'maintenance', label: 'Maintenance', rank: [1, 2, 2, 2, 0, 1], categories: [], words: /\b(maint\w+|support|updates? after|warranty|amc)\b/i,
    ask: 'Who will maintain it after delivery, and for how long should support last?', reason: 'Ongoing work should be agreed and priced separately.', options: ['No support', '1 month', '6 months', 'Yearly'] },
  { key: 'acceptance', label: 'Acceptance criteria', rank: [3, 3, 3, 3, 3, 3], categories: ['acceptance'], words: /\b(accept\w*|success means|must pass)\b/i,
    ask: 'Which checks will you use to approve the work? Name two or three.', reason: 'Agreed checks prevent disputes at handover.' },
  { key: 'done', label: 'Definition of Done', rank: [2, 2, 2, 2, 2, 2], categories: ['responsibilities'], words: /\b(done when|finished when|hand ?over|sign[- ]?off|final delivery includes|approves?)\b/i,
    ask: 'What must be handed over before the project counts as finished, and who signs off?', reason: 'It marks where the agreed work ends.', options: ['Live site or app', 'Source files', 'Training', 'Written sign-off'] },
];

export interface Result {
  topic: Topic; state: State; priority: Priority; essential: boolean; highRisk: boolean;
  evidence: string[];
  /** Requirement items behind this result, so each is asked about only once. */
  items: Item[];
}

const LEVEL: Record<number, Priority> = { 1: 'low', 2: 'medium', 3: 'high', 4: 'critical' };

export function buildChecklist(project: Pick<Project, 'type' | 'request' | 'items' | 'replies'>): Result[] {
  const col = Math.max(0, TYPES.indexOf(project.type));
  const stated = project.items.filter((i) => !i.superseded).filter((i) => i.quote || i.statusByUser || i.textByUser).filter((i) => i.status !== 'missing' || i.resolved);
  const parts = [project.request, ...(project.replies ?? []).map((r) => r.text)].flatMap(sentences);
  const everything = [project.request, ...(project.replies ?? []).map((r) => r.text)].join(' ');
  const selling = /\b(sell|selling|shop|store|order(s|ing)?|booking|fees?)\b/i.test(everything);
  const signing = /\b(log ?in|sign[- ]?(in|up)|accounts?|admin)\b/i.test(everything);

  return TOPICS.flatMap((topic): Result[] => {
    // Topics backed by extraction categories use them alone, so one statement does not leak into unrelated topics.
    const items = stated.filter((i) => (!i.category && i.slot === topic.key) || (topic.categories.length
      ? topic.categories.includes(i.category ?? '')
      : !!topic.words?.test(`${i.sentence ?? i.quote ?? ''} ${i.textByUser ? i.text : ''}`)));
    if (topic.key === 'done') for (let n = items.length - 1; n >= 0; n--)
      if (items[n].status === 'confirmed' && !DONE_WORDS.test(`${items[n].quote ?? ''} ${items[n].text}`)) items.splice(n, 1);
    const said = topic.words ? parts.filter((s) => topic.words!.test(s.text)).map((s) => s.text) : [];
    let rank = topic.rank[col];
    if (topic.key === 'payment' && selling) rank = Math.max(rank, 3);
    if ((topic.key === 'authentication' || topic.key === 'roles') && signing) rank = Math.max(rank, 3);
    if (rank === 0 && (items.length || said.length)) rank = 2; // the client raised it, so it applies
    if (rank === 0) return [];

    const open = items.filter((i) => !i.resolved && i.status !== 'confirmed');
    let state: State;
    if (open.some((i) => i.status === 'conflicting')) state = 'conflicting';
    else if (open.length) state = 'incomplete';
    else if (items.length) state = 'covered';
    else if (said.length) state = said.some((s) => !blocking(commitmentFlags(s, s)).length) ? 'covered' : 'incomplete';
    else state = 'missing';

    let level = rank;
    if (state === 'conflicting') level = rank >= 3 ? 4 : 3;
    if (state === 'incomplete') level = topic.sensitive && rank >= 2 ? 4 : Math.max(rank, 2);
    const priority = LEVEL[level];
    return [{
      topic, state, priority, essential: rank >= 3, items,
      highRisk: state !== 'covered' && state !== 'missing' && (level >= 3 || !!topic.sensitive),
      evidence: [...new Set([...items.map((i) => i.sentence ?? i.quote ?? i.text), ...said])],
    }];
  });
}
