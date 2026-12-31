/** Carries an accepted client answer to the Client reply tab. Nothing is applied until you review it there. */
import { managedQuestions } from './questions.ts';
import type { Project } from './types.ts';

const plain = (s: string) => s.replace(/^\s*\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();
export const alreadyApplied = (p: Project, text: string) => (p.replies ?? []).some((r) => plain(r.text) === plain(text));

/** Numbered the way the reply reader expects when the question is still open. The client's words are unchanged. */
export function answerDraft(p: Project, answer: { text: string; question?: string }) {
  const n = managedQuestions(p).open.findIndex((q) => q.id === answer.question);
  return n < 0 ? answer.text : `${n + 1}. ${answer.text}`;
}
export const answerKey = (projectId: string) => `briefready-answer-${projectId}`;
