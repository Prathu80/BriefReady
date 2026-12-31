import { AnalysisError } from './schema.ts';
import { extractWithGemini } from './gemini.ts';
import { demoExtract } from './demoExtract.ts';
import { locate, verify } from './verify.ts';
import type { AnalysisResult, AnalyzeInput } from './schema.ts';

export async function analyze(
  input: AnalyzeInput,
  env: Record<string, string | undefined> = process.env,
  fetcher: typeof fetch = fetch,
): Promise<AnalysisResult> {
  const demo = input.mode === 'demo';
  const source = demo
    ? { requirements: demoExtract(input.request), model: 'keyword rules (not AI)' }
    : await extractWithGemini(input.request, input.projectType, env, fetcher);
  const { items, discarded, downgraded } = verify(input.request, source.requirements);
  // If every point the model returned lacked evidence, the answer is unusable. Do not show it as "all missing".
  if (!demo && source.requirements.length && discarded === source.requirements.length)
    throw new AnalysisError('NO_EVIDENCE', 'Gemini’s points did not match the client’s words, so nothing was saved. Try again.', 502);
  return {
    items: demo ? items.map((i) => ({ ...i, confidence: null })) : items,
    analysis: { mode: input.mode, model: source.model, analysedAt: new Date().toISOString(), discarded, downgraded,
      considerations: 'considerations' in source ? source.considerations?.filter((c) => locate(input.request, c.quote)) : undefined },
  };
}
