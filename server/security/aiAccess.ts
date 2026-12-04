import { createRemoteJWKSet, jwtVerify } from 'jose';
import { checkSingleInstanceRateLimit } from './rateLimit.ts';

const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export function isAiConfigured() {
  return Boolean(process.env.RELOOP_ENABLE_AI === 'true' && process.env.VITE_FIREBASE_PROJECT_ID && process.env.GEMINI_API_KEY?.trim());
}

export async function authorizeItemAssistant(authorization: string | undefined) {
  if (!isAiConfigured()) return { status: 503, message: 'Item suggestions are currently unavailable.' };
  const token = authorization?.match(/^Bearer ([\w.-]{1,4096})$/)?.[1];
  if (!token) return { status: 401, message: 'Sign in to request item suggestions.' };
  const project = process.env.VITE_FIREBASE_PROJECT_ID!;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${project}`,
      audience: project,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub', 'auth_time'],
    });
    if (payload.email_verified !== true || !payload.sub) return { status: 403, message: 'A verified account is required.' };
    if (!checkSingleInstanceRateLimit(`ai:${payload.sub}`, 10, 60_000).allowed) {
      return { status: 429, message: 'Item suggestion limit reached. Try again in a minute.' };
    }
    return null;
  } catch {
    return { status: 401, message: 'Sign in again to request item suggestions.' };
  }
}
