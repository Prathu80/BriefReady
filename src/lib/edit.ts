/** Manual management of requirements, as pure functions. */
import type { Item, Project, Status } from './types.ts';

export type Patch = Partial<Pick<Item, 'status' | 'text' | 'note' | 'resolved'>>;

/** Why a change is not allowed, or null. A missing item needs real content before it can be confirmed. */
export function refuse(item: Item, patch: Patch): string | null {
  const text = (patch.text ?? item.text).trim();
  if (!text) return 'The description cannot be empty.';
  if (patch.status === 'confirmed' && !item.quote && !item.textByUser && text === item.text)
    return 'Write what was agreed in the description, save it, then mark it Confirmed.';
  return null;
}

const summary = (i: Item) => `${i.status}: ${i.text}${i.note ? ` (note: ${i.note})` : ''}${i.resolved ? ' (resolved)' : ''}`;

export function updateItem(p: Project, index: number, patch: Patch): Project {
  const old = p.items[index];
  if (!old || refuse(old, patch)) return p;
  const next: Item = { ...old, ...patch };
  if (patch.status && patch.status !== old.status) next.statusByUser = true;
  if (patch.text !== undefined && patch.text.trim() !== old.text) next.textByUser = true;
  if (JSON.stringify(next) === JSON.stringify(old)) return p;
  return {
    ...p, items: p.items.map((i, n) => (n === index ? next : i)),
    history: [...(p.history ?? []), p.items].slice(-15),
    changes: [...(p.changes ?? []), {
      at: new Date().toISOString(), source: 'Manual edit', reason: 'Changed by you',
      previous: summary(old), updated: summary(next),
    }],
  };
}

export function undo(p: Project): Project {
  const last = p.history?.at(-1);
  return last ? {
    ...p, items: last, history: p.history!.slice(0, -1),
    changes: [...(p.changes ?? []), { at: new Date().toISOString(), source: 'Undo', previous: 'Latest version', updated: 'Previous version restored', reason: 'Undone by you' }],
  } : p;
}

const LABEL: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing', conflicting: 'Conflicting' };
const same = (a: Item, b: Item) => a.category === b.category && a.start === b.start && a.end === b.end;

/** After re-analysing an unchanged request: keep the user's work and explain any label that differs. */
function carry(before: Item[], after: Item[]): Item[] {
  const merged = after.map((item) => {
    const old = before.find((o) => same(o, item));
    if (!old) return item;
    if (old.statusByUser || old.textByUser || old.note || old.resolved) {
      return {
        ...item, note: old.note, resolved: old.resolved, statusByUser: old.statusByUser, textByUser: old.textByUser,
        status: old.statusByUser ? old.status : item.status, text: old.textByUser ? old.text : item.text,
      };
    }
    return old.status === item.status ? item
      : { ...item, explanation: `${item.explanation} The previous analysis said ${LABEL[old.status]}.` };
  });
  // Never drop something the user worked on just because this run did not find it again.
  const lost = before.filter((o) => (o.statusByUser || o.textByUser || o.note || o.resolved) && !after.some((i) => same(o, i)));
  return [...merged, ...lost.map((o) => ({ ...o, id: `${o.id}-kept` }))];
}

/** Re-analysis must not drop requirements you added from suggestions. */
export const carryOver = (before: Item[], after: Item[]): Item[] => [...carry(before, after).filter((i) => !i.suggestion), ...before.filter((i) => i.suggestion)];
