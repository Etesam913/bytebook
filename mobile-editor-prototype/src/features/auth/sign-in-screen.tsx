import { useState } from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { signIn } from './session';

const StyledSafeAreaView = withUniwind(SafeAreaView);
const inputClassName =
  'min-h-11 rounded-xl bg-zinc-200 px-3 text-base text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100';

// Accounts are created on the desktop app; mobile only logs in.
export function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    // On success the auth listener replaces this screen.
    setError(await signIn(email.trim(), password));
    setBusy(false);
  }

  return (
    <StyledSafeAreaView className="flex-1 justify-center gap-3 bg-zinc-50 px-5 dark:bg-zinc-900">
      <Text
        accessibilityRole="header"
        className="mb-2 text-4xl font-bold text-zinc-900 dark:text-zinc-50"
      >
        Log in
      </Text>
      <TextInput
        accessibilityLabel="Email"
        placeholder="Email"
        placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        value={email}
        onChangeText={setEmail}
        className={inputClassName}
      />
      <TextInput
        accessibilityLabel="Password"
        placeholder="Password"
        placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
        secureTextEntry
        textContentType="password"
        returnKeyType="go"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        className={inputClassName}
      />
      {error && (
        <Text
          accessibilityRole="alert"
          className="text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        onPress={submit}
        className="min-h-11 items-center justify-center rounded-xl bg-zinc-900 active:opacity-75 dark:bg-zinc-100"
      >
        <Text className="text-base font-semibold text-zinc-50 dark:text-zinc-900">
          {busy ? 'Logging in…' : 'Log in'}
        </Text>
      </Pressable>
    </StyledSafeAreaView>
  );
}
