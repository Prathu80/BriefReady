/** Makes REAL requests to Gemini with the server's key. Never prints the key. */
import { analyze } from '../src/lib/analyze.ts';
import { apiTarget, DEFAULT_MODEL } from '../src/lib/gemini.ts';

const env = process.env, key = env.GEMINI_API_KEY?.trim(), model = env.GEMINI_MODEL || DEFAULT_MODEL;
const stop = (m: string): never => { console.log(`FAILED: ${m}`); process.exit(1); };
if (!key) stop('GEMINI_API_KEY is not set. Put it in .env.local.');
try {
  const meta = await fetch(apiTarget(env).replace(':generateContent', ''), { headers: { 'x-goog-api-key': key! }, signal: AbortSignal.timeout(15000) });
  if (!meta.ok) stop(`model lookup for ${model} returned HTTP ${meta.status} (400, 401, 403: key or access; 404: model name; 429: quota).`);
  console.log(`1/2 passed: the key is accepted and ${model} exists.`);
  // A model can be listed and still refuse to generate, so a real analysis is also needed.
  const r = await analyze({ title: 'Check', projectType: 'website', mode: 'live', request: 'We need a bakery website with a contact form. Maybe add online ordering later.' });
  console.log(`2/2 passed: real analysis returned ${r.items.filter((i) => i.quote).length} evidence-backed points from ${r.analysis.model}.`);
} catch (e: any) {
  stop(e.code ? `${e.code}: ${e.message}` : `could not reach Gemini (${e.name}).`);
}
