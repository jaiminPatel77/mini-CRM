/**
 * The user-facing reason from a failed API call. The API answers with RFC 9457 problem details (`detail`);
 * a few endpoints return `{ message }`.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const response = err as { status?: number; error?: { detail?: unknown; message?: unknown } | null } | null;
  if (response?.status === 429) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  const reason = response?.error?.detail ?? response?.error?.message;
  return typeof reason === 'string' && reason.trim() ? reason : fallback;
}
