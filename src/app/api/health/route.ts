import { rateLimitScope } from '@/lib/http';

export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ status: 'ok', rateLimitScope: rateLimitScope() });
}
