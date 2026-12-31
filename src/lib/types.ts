import type { QuestionState } from './questions.ts';
import type { Flag } from './commitment.ts';
export type Status = 'confirmed' | 'unclear' | 'missing' | 'conflicting';
export const PROJECT_TYPES = {
  website: 'Website', webapp: 'Web application', mobile: 'Mobile app', ecommerce: 'E-commerce store', design: 'Design work', general: 'General',
} as const;
export type ProjectType = keyof typeof PROJECT_TYPES;

export const SLOTS = [
  { key: 'pages', label: 'Pages or screens', ask: 'Which pages or screens do you need?' },
  { key: 'features', label: 'Features', ask: 'What should people be able to do?' },
  { key: 'content', label: 'Content and assets', ask: 'Who provides the text, images and logo, and by when?' },
  { key: 'deadline', label: 'Deadline', ask: 'What date must this be ready?' },
  { key: 'done', label: 'Definition of done', ask: 'What must be true for you to accept the work?' },
  { key: 'budget', label: 'Budget', ask: 'What budget range should we plan for?' },
  { key: 'platform', label: 'Platform and constraints', ask: 'Are there platforms or tools we must use?' },
  { key: 'roles', label: 'Responsibilities', ask: 'Who reviews and approves the work?' },
] as const;

export type SlotKey = (typeof SLOTS)[number]['key'];

export interface Item {
  /** Core checklist decision this answers, if any. */
  slot: SlotKey | null;
  status: Status;
  text: string;
  /** Exact words from the request. Absent for missing items. */
  quote?: string;
  question?: string;
  /* Set by the extraction engine; absent on the hand-written demo project. */
  id?: string;
  category?: string;
  /** The model's self-rating from 0 to 1, not a measured probability. */
  confidence?: number | null;
  explanation?: string;
  /** Character offsets of the quote in the request. */
  start?: number;
  end?: number;
  sentence?: string;
  flags?: Flag[];
  conflictId?: string;
  /* Manual management. */
  note?: string;
  resolved?: boolean;
  /** Which text the quote is in: 'original' (default) or a reply id. */
  source?: string;
  /** Replaced by a later reply. Kept for tracing, ignored everywhere else. */
  superseded?: boolean;
  statusByUser?: boolean;
  textByUser?: boolean;
  /** Set when you added this from a suggestion. It is not client evidence. */
  suggestion?: { title: string; from: 'rule' | 'AI'; promptedBy: string; acceptedAt: string };
}

export interface Analysis {
  mode: 'live' | 'demo';
  model: string;
  analysedAt: string;
  discarded: number;
  downgraded: number;
  /** AI ideas the client did not ask for. Never requirements. */
  considerations?: { title: string; why: string; question: string; quote: string }[];
}

export interface BriefState {
  edits: Record<string, { body?: string; base?: string; removed?: boolean }>;
  custom: { id: string; title: string; body: string }[];
  approval?: { by: string; at: string; text: string };
}
export interface Reply { id: string; text: string; at: string; mode: 'live' | 'demo' }
export interface ChangeEntry { at: string; source: string; previous: string; updated: string; reason: string }

export interface Project {
  id: string;
  name: string;
  type: ProjectType;
  request: string;
  createdAt: string;
  /** Empty until the request has been analysed. */
  items: Item[];
  briefText?: string;
  demo?: boolean;
  analysis?: Analysis;
  /** Earlier versions of items, newest last, for undo. */
  history?: Item[][];
  /** Requirements changed after the brief was hand-edited. */
  brief?: BriefState;
  replies?: Reply[];
  changes?: ChangeEntry[];
  updatedAt?: string;
  questionState?: QuestionState;
  scope?: import('./scope.ts').Scope;
  estimate?: import('./estimate.ts').Plan;
  verifiedLinks?: string[];
  suggestions?: Record<string, { decision: import('./suggestions.ts').Decision; at: string }>;
  share?: { token: string; key: string };
  reviewed?: string;
}
