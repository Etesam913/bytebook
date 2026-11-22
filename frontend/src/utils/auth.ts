import { isRecord } from './validation';

export type AuthUser = { uid: string; email: string | null };

// What the backend sync engine needs to act as the signed-in user.
export type AuthSession = {
  uid: string;
  idToken: string;
  expiresAtMs: number;
};

export type AuthMode = 'log-in' | 'sign-up';

export const AUTH_DIALOG_TITLES: Record<AuthMode, string> = {
  'log-in': 'Log in',
  'sign-up': 'Sign up',
};

export const MIN_PASSWORD_LENGTH = 6;

// Firebase is loaded on demand to keep it out of the startup bundle.
export function loadFirebaseAuth() {
  return import('./firebase-auth');
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password',
  'auth/wrong-password': 'Incorrect email or password',
  'auth/user-not-found': 'Incorrect email or password',
  'auth/invalid-email': 'Please enter a valid email address',
  'auth/missing-email': 'Please enter your email',
  'auth/missing-password': 'Please enter your password',
  'auth/email-already-in-use': 'An account with this email already exists',
  'auth/weak-password': `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
  'auth/user-disabled': 'This account has been disabled',
  'auth/too-many-requests': 'Too many attempts. Please try again later',
  'auth/network-request-failed': 'Network error. Check your connection',
  'auth/operation-not-allowed':
    'Email and password sign-in is not enabled for this project',
};

// Maps a Firebase auth error to user-facing text.
export function getAuthErrorMessage(error: unknown): string {
  if (isRecord(error) && typeof error['code'] === 'string') {
    const message = AUTH_ERROR_MESSAGES[error['code']];
    if (message) return message;
  }
  return error instanceof Error ? error.message : 'An unknown error occurred';
}

// Returns an error message for invalid credentials, or null when they are valid.
export function validateCredentials({
  mode,
  email,
  password,
  confirmPassword,
}: {
  mode: AuthMode;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  if (!email) return 'Please enter your email';
  if (!password) return 'Please enter your password';
  if (mode === 'log-in') return null;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password !== confirmPassword) return 'Passwords do not match';
  return null;
}
