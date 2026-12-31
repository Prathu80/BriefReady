import { z } from 'zod';
import type { SlotKey } from './types.ts';

interface Category { key: string; label: string; slot: SlotKey | null; ask: string }
const c = (key: string, label: string, slot: SlotKey | null, ask: string): Category => ({ key, label, slot, ask });

export const CATEGORIES: Category[] = [
  c('objective', 'Project objective', null, 'What should this project achieve for you?'),
  c('projectType', 'Project type', null, 'Is this a website, an app or something else?'),
  c('deliverables', 'Deliverables', null, 'What exactly should be handed over at the end?'),
  c('requiredPages', 'Required pages', 'pages', 'Which pages or screens do you need?'),
  c('features', 'Features', 'features', 'What should people be able to do?'),
  c('functional', 'Functional requirements', 'features', 'How should the main actions behave?'),
  c('nonFunctional', 'Non-functional requirements', null, 'Any needs for speed, security, devices or accessibility?'),
  c('design', 'Design expectations', null, 'Can you share examples of the look you want?'),
  c('technology', 'Technology preferences', 'platform', 'Are there platforms or tools we must use?'),
  c('budget', 'Budget', 'budget', 'What budget range should we plan for?'),
  c('deadline', 'Deadline', 'deadline', 'What date must this be ready?'),
  c('userRoles', 'User roles', null, 'Who will use it, and what can each type of user do?'),
  c('constraints', 'Constraints', 'platform', 'Is there anything we must or must not do?'),
  c('acceptance', 'Acceptance criteria', 'done', 'What must be true for you to accept the work?'),
  c('dependencies', 'Dependencies', null, 'Does the work depend on anything or anyone else?'),
  c('contentAssets', 'Content and assets', 'content', 'Who provides the text, images and logo, and by when?'),
  c('responsibilities', 'Responsibilities', 'roles', 'Who reviews and approves the work?'),
];

export const MAX_CHARS = Number(process.env.NEXT_PUBLIC_MAX_REQUEST_CHARS) || 5000;

export const AnalyzeInput = z.object({
  title: z.string().trim().min(1, 'Enter a project title.').max(80, 'Keep the title under 80 characters.'),
  projectType: z.enum(['website', 'webapp', 'mobile', 'ecommerce', 'design', 'general']),
  request: z.string().trim()
    .min(10, 'Paste the client request (at least 10 characters).')
    .max(MAX_CHARS, `The request is too long. The limit is ${MAX_CHARS} characters.`),
  mode: z.enum(['live', 'demo']),
});
export type AnalyzeInput = z.infer<typeof AnalyzeInput>;

/** What the model must return. Gaps are computed by the app, so "missing" is not an option here. */
export const ModelResponse = z.object({
  requirements: z.array(z.object({
    category: z.enum(CATEGORIES.map((x) => x.key) as [string, ...string[]]),
    description: z.string().min(1).max(400),
    quote: z.string().describe('Copied exactly, character for character, from the request'),
    classification: z.enum(['confirmed', 'unclear', 'conflicting']),
    conflictKey: z.string().max(40).optional().describe('Same short label on statements that contradict each other'),
    confidence: z.number().min(0).max(1),
    explanation: z.string().max(400),
    question: z.string().max(300).describe('Question for the client if unclear, otherwise empty'),
  })).max(60),
  considerations: z.array(z.object({
    title: z.string().max(60), why: z.string().max(200), question: z.string().max(200),
    quote: z.string().describe('Exact words from the request that prompted this'),
  })).max(8).default([]),
});
export type ModelRequirement = z.infer<typeof ModelResponse>['requirements'][number];

export const Requirement = z.object({
  id: z.string(),
  category: z.string(),
  slot: z.enum(['pages', 'features', 'content', 'deadline', 'done', 'budget', 'platform', 'roles']).nullable(),
  status: z.enum(['confirmed', 'unclear', 'missing', 'conflicting']),
  sentence: z.string().optional(),
  flags: z.array(z.enum(['tentative', 'conditional', 'optional', 'future', 'approval', 'preference', 'question', 'vague', 'negation'])).optional(),
  conflictId: z.string().optional(),
  text: z.string(),
  quote: z.string().optional(),
  start: z.number().optional(),
  end: z.number().optional(),
  confidence: z.number().nullable(),
  explanation: z.string(),
  question: z.string().optional(),
});
export type Requirement = z.infer<typeof Requirement>;

export const AnalysisResult = z.object({
  items: z.array(Requirement),
  analysis: z.object({
    mode: z.enum(['live', 'demo']), model: z.string(), analysedAt: z.string(),
    discarded: z.number(), downgraded: z.number(),
    considerations: z.array(z.object({ title: z.string(), why: z.string(), question: z.string(), quote: z.string() })).optional(),
  }),
});
export type AnalysisResult = z.infer<typeof AnalysisResult>;

export class AnalysisError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
