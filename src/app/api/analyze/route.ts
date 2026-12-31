import { CHAIN_ERROR, clientId, limiter, PROXY_ERROR, readJson } from '@/lib/http';
import { analyze } from '@/lib/analyze';
import { AnalysisError, AnalyzeInput, MAX_CHARS } from '@/lib/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// In memory, per server process. A multi-instance deployment needs a shared store.
const requests = limiter(120, 600), live = limiter(10, 30);

const fail = (code: string, message: string, status: number) => Response.json({ error: { code, message } }, { status });

export function GET() {
  return Response.json({ liveAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()) });
}

export async function POST(req: Request) {
  const busy = () => fail('RATE_LIMITED', 'Too many analyses in one minute. Wait a moment and try again.', 429);
  const client = clientId(req);
  if (client === '') return fail('INVALID', CHAIN_ERROR, 400);
  if (client === null) return fail('CONFIG', PROXY_ERROR, 500);
  if (requests(client)) return busy();
  const read = await readJson(req, MAX_CHARS * 6 + 2000);
  if (!read.ok) return read.status === 413
    ? fail('TOO_LONG', `The request is too long. The limit is ${MAX_CHARS} characters.`, 413)
    : fail('INVALID', 'The request could not be read. Reload the page and try again.', read.status);
  const body = read.data;
  const input = AnalyzeInput.safeParse(body);
  if (!input.success) return fail('INVALID', input.error.issues[0].message, 400);
  if (input.data.mode === 'live' && live(client)) return busy();
  try {
    return Response.json(await analyze(input.data));
  } catch (e) {
    if (e instanceof AnalysisError) return fail(e.code, e.message, e.status);
    console.error('Analysis failed:', e instanceof Error ? e.name : 'unknown'); // never log request text
    return fail('SERVER', 'Something went wrong while analysing. Try again.', 500);
  }
}
