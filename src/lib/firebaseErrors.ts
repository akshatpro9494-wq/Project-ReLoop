export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  _path: string | null,
): never {
  const code = error instanceof Error && 'code' in error ? String(error.code) : '';
  const message = code === 'permission-denied'
    ? 'Your account does not have permission for this action.'
    : code === 'unavailable'
      ? 'The database is currently unreachable. Check your connection and try again.'
      : `Could not complete the database ${operationType.toLowerCase()} operation.`;
  throw new Error(message, { cause: error });
}

export interface AuthErrorDetail {
  code: string;
  message: string;
  unauthorizedDomainHost?: string;
}

export function formatFirebaseAuthError(error: unknown): AuthErrorDetail {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : 'auth/unknown';

  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return {
      code,
      unauthorizedDomainHost: host,
      message: `Domain "${host}" is not authorized for Firebase Google Sign-In. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`,
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      code,
      message: 'Google Sign-In window was closed before completing authentication.',
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      message: 'Sign-In popup was blocked by the browser. Allow popups or try redirect sign-in.',
    };
  }
  return {
    code,
    message: error instanceof Error ? error.message : 'Unable to complete Google Sign-In.',
  };
}
