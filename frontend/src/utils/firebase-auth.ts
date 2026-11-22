import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import type { AuthSession, AuthUser } from './auth';

// Identity Platform web credentials; these are public identifiers, not secrets.
const firebaseConfig = {
  apiKey: 'AIzaSyByc7_lcJ6B4OxpywcfAToNW1B7d6TZ0II',
  authDomain: 'inner-radius-446219-f7.firebaseapp.com',
};

// initializeAuth (not getAuth) leaves out the popup/redirect code the webview can't use.
const auth = initializeAuth(initializeApp(firebaseConfig), {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

export function subscribeToAuthUser(
  onChange: (user: AuthUser | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    onChange(user ? { uid: user.uid, email: user.email } : null);
  });
}

// Fires on sign-in, on sign-out, and each time the ID token is refreshed.
export function subscribeToAuthSession(
  onChange: (session: AuthSession | null) => void
): () => void {
  return onIdTokenChanged(auth, (user) => {
    if (!user) {
      onChange(null);
      return;
    }
    void user.getIdTokenResult().then((result) => {
      onChange({
        uid: user.uid,
        idToken: result.token,
        expiresAtMs: Date.parse(result.expirationTime),
      });
    });
  });
}

// Forces a new ID token, which subscribeToAuthSession then reports.
export async function refreshIdToken() {
  await auth.currentUser?.getIdToken(true);
}

export async function signIn(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email, password);
}

export async function signUp(email: string, password: string) {
  await createUserWithEmailAndPassword(auth, email, password);
}

export async function sendPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email);
}

export async function signOutUser() {
  await signOut(auth);
}
