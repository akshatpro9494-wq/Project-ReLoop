import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAiClassify } from '../../server/handlers/classify.ts';
import { checkSingleInstanceRateLimit, createRequestId } from '../../server/security/rateLimit.ts';

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if ('body' in req && (req as IncomingMessage & { body?: unknown }).body !== undefined) {
    return (req as IncomingMessage & { body?: unknown }).body;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 6 * 1024 * 1024) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, requestId: createRequestId(), message: 'Method Not Allowed' }));
    return;
  }

  const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || 'unknown';
  const rate = checkSingleInstanceRateLimit(`ai:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    res.statusCode = 429;
    res.end(JSON.stringify({ ok: false, requestId: createRequestId(), message: 'Too many requests. Please wait a minute.' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await handleAiClassify(body);
    res.statusCode = result.status;
    res.end(JSON.stringify(result.body));
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, requestId: createRequestId(), message: 'Invalid JSON request body.' }));
  }
}
