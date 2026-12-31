/** One project through every module, offline (demo mode, not AI). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { approve, composeBrief } from '../src/lib/brief.ts';
import { estimate } from '../src/lib/estimate.ts';
import { health } from '../src/lib/health.ts';
import { buildGraph, validate } from '../src/lib/graph.ts';
import { analyseIntelligence } from '../src/lib/intelligence.ts';
import { managedQuestions } from '../src/lib/questions.ts';
import { SAMPLES } from '../src/lib/samples.ts';
import { addChanges, compare, createBaseline, scopeStats } from '../src/lib/scope.ts';
import { decideSuggestion } from '../src/lib/suggestions.ts';
import { trace } from '../src/lib/trace.ts';
import type { Project } from '../src/lib/types.ts';

test('every sample survives the whole workflow', async () => {
  for (const s of SAMPLES) {
    const r = await analyze({ title: s.title, projectType: s.type, mode: 'demo', request: s.request });
    let p: Project = { id: 'i', name: s.title, type: s.type, createdAt: '2026-12-31', request: s.request, items: r.items, analysis: r.analysis };
    for (const i of p.items) if (i.quote) assert.ok(s.request.includes(i.quote), `${s.title}: ${i.quote}`);
    assert.ok(managedQuestions(p).open.length > 0, s.title);
    const idea = analyseIntelligence(p).considerations[0];
    if (idea) p = decideSuggestion(p, idea, 'accepted');
    p = createBaseline(approve(p, 'Client'));
    assert.equal(p.scope?.baselines.length, 1, s.title);
    p = addChanges(p, compare(p, 'Please also add a blog section.', [], 'demo'));
    assert.equal(scopeStats(p)['New requirements'], 1, s.title);
    assert.ok(composeBrief(p).length > 100);
    assert.ok(estimate(p) && health(p), s.title);
    assert.ok(trace(p).sources.length && validate(buildGraph(p)));
  }
});
