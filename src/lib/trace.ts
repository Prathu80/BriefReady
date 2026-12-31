import { sentences } from './commitment.ts';
import type { Project } from './types.ts';

export const sources = (p: Project) => [
  { id: 'original', label: 'Original request', text: p.request, at: p.createdAt },
  ...(p.replies ?? []).map((r, n) => ({ id: r.id, label: `Client reply ${n + 1}`, text: r.text, at: r.at })),
];

export type Use = 'used' | 'open' | 'replaced' | 'unused';

export function trace(p: Project) {
  const located = sources(p).map((s) => ({
    ...s,
    sentences: sentences(s.text).map((x) => {
      const refs = p.items.flatMap((i, n) =>
        i.quote && (i.source ?? 'original') === s.id && i.start !== undefined && i.start < x.end && i.end! > x.start ? [n] : []);
      const live = refs.filter((n) => !p.items[n].superseded);
      const use: Use = live.some((n) => p.items[n].status === 'confirmed') ? 'used'
        : live.length ? 'open' : refs.length ? 'replaced' : 'unused';
      return { ...x, refs, use };
    }),
  }));
  const current = p.items.map((item, n) => ({ item, n })).filter((e) => !e.item.superseded);
  return {
    sources: located,
    weak: current.filter((e) => e.item.status !== 'missing' && (!e.item.quote || (e.item.statusByUser && e.item.status === 'confirmed'))),
    modified: current.filter((e) => e.item.statusByUser || e.item.textByUser || e.item.note || e.item.resolved),
  };
}
