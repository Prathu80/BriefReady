import type { Project } from './types.ts';

export const KEY = 'briefready.projects.v1';
export const DRAFT_KEY = 'briefready.draft';
/** Everything that can hold client text in this browser. */
export const ALL_KEYS = [KEY, `${KEY}.backup`, DRAFT_KEY];

/** Drops anything that does not look like a project, so bad data cannot crash a page. */
export function parseProjects(raw: string | null): Project[] {
  if (!raw) return [];
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('Saved data is not a list');
  return data.filter(
    (p): p is Project =>
      !!p && typeof p.id === 'string' && typeof p.name === 'string' &&
      typeof p.request === 'string' && Array.isArray(p.items),
  );
}
