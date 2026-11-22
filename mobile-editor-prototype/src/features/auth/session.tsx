import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { auth } from './firebase';
import { SignInScreen } from './sign-in-screen';

type Auth = { uid: string; signOut: () => void };

const AuthContext = createContext<Auth | null>(null);

// Same wording as the desktop's AUTH_ERROR_MESSAGES.
const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password',
  'auth/invalid-email': 'Please enter a valid email address',
  'auth/user-disabled': 'This account has been disabled',
  'auth/too-many-requests': 'Too many attempts. Please try again later',
  'auth/network-request-failed': 'Network error. Check your connection',
};

// Returns an error message, or null once signed in.
export async function signIn(email: string, password: string) {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return null;
  } catch (error) {
    const code = (error as { code?: string }).code ?? '';
    return ERROR_MESSAGES[code] ?? 'Couldn’t log in. Please try again';
  }
}

// Renders the app only while signed in; otherwise the log-in screen.
export function AuthGate({ children }: { children: ReactNode }) {
  // undefined until Firebase has read the stored session.
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useEffect(
    () => onAuthStateChanged(auth, (user) => setUid(user?.uid ?? null)),
    []
  );

  if (uid === undefined) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator accessibilityLabel="Loading" />
      </View>
    );
  }
  if (uid === null) return <SignInScreen />;
  return (
    <AuthContext value={{ uid, signOut: () => void signOut(auth) }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('AuthGate is missing');
  return value;
}
