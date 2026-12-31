/** Reviewing a suggestion. Accepting never creates a confirmed requirement or a client quotation. */
import type { Project } from './types.ts';

export type Decision = 'accepted' | 'rejected' | 'clarify';
export interface Suggestion { title: string; question: string; quote: string; from: 'rule' | 'AI' }

export function decideSuggestion(p: Project, s: Suggestion, decision: Decision, text = s.title, now = new Date().toISOString()): Project {
  if (p.suggestions?.[s.title]?.decision === 'accepted') return p;
  const wording = text.trim() || s.title;
  const next = { ...p, suggestions: { ...p.suggestions, [s.title]: { decision, at: now } } };
  if (decision !== 'accepted') return next;
  return { ...next, items: [...p.items, {
    slot: null, category: 'features', status: 'unclear' as const, text: wording, confidence: null, question: s.question,
    explanation: `Added by you from a ${s.from} suggestion. The client has not confirmed it.`,
    suggestion: { title: s.title, from: s.from, promptedBy: s.quote, acceptedAt: now },
  }] };
}
export function undoSuggestion(p: Project, title: string): Project {
  const { [title]: old, ...rest } = p.suggestions ?? {};
  return old && old.decision !== 'accepted' ? { ...p, suggestions: rest } : p;
}
