export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before finishing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Complete or close it first.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Google Sign-In. Check your connection and retry.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for assistance.';
    default:
      if (error instanceof Error && error.message.trim()) {
        return error.message;
      }
      return 'Could not complete sign-in. Please try again.';
  }
}

export function deriveDisplayName(displayName?: string | null, email?: string | null): string {
  const cleanName = (displayName ?? '').trim();
  if (cleanName) return cleanName;
  const cleanEmail = (email ?? '').trim();
  if (cleanEmail.includes('@')) {
    const local = cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .trim();
    if (local) {
      return local.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }
  return 'CipherPol User';
}
