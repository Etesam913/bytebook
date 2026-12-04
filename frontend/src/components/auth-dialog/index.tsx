import { useSetAtom } from 'jotai';
import { useState } from 'react';
import { Button } from 'react-aria-components/Button';
import { getDefaultButtonVariants } from '@/animations';
import { dialogDataAtom } from '@/atoms';
import { Loader } from '@/icons/loader';
import { MotionButton } from '@components/buttons';
import { DialogErrorText } from '@components/dialog/dialog-error-text';
import { AppTextField } from '@components/input/text-field';
import { usePasswordResetMutation } from '@hooks/auth';
import {
  AUTH_DIALOG_TITLES,
  type AuthMode,
  MIN_PASSWORD_LENGTH,
} from '@utils/auth';
import { cn } from '@utils/string-formatting';

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;

const textButtonStyles =
  'text-zinc-500 dark:text-zinc-300 hover:underline rounded outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color) disabled:opacity-50';

function ForgotPassword({ email }: { email: string }) {
  const {
    mutate: sendPasswordReset,
    isPending,
    isSuccess,
    error,
    variables: sentToEmail,
  } = usePasswordResetMutation();

  return (
    <div className="flex flex-col gap-1 items-start text-sm">
      <Button
        onPress={() => sendPasswordReset(email.trim())}
        isDisabled={isPending}
        className={textButtonStyles}
      >
        Forgot password?
      </Button>
      <p role="alert" className="text-red-500 empty:absolute">
        {error?.message}
      </p>
      <p
        role="status"
        className="text-zinc-600 dark:text-zinc-400 empty:absolute"
      >
        {isSuccess && `Password reset email sent to ${sentToEmail}`}
      </p>
    </div>
  );
}

export function AuthDialogChildren({
  errorText,
  isPending,
}: {
  errorText: string;
  isPending: boolean;
}) {
  const [mode, setMode] = useState<AuthMode>('log-in');
  const [email, setEmail] = useState('');
  const setDialogData = useSetAtom(dialogDataAtom);
  const isSignUp = mode === 'sign-up';

  const switchMode = () => {
    const nextMode = isSignUp ? 'log-in' : 'sign-up';
    setMode(nextMode);
    setDialogData((prev) => ({ ...prev, title: AUTH_DIALOG_TITLES[nextMode] }));
  };

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="auth-mode" value={mode} />
      <AppTextField
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={setEmail}
        placeholder="you@example.com"
        isRequired
        autoFocus
        autoCapitalize="off"
        autoComplete="email"
        spellCheck="false"
        maxLength={MAX_EMAIL_LENGTH}
      />
      <AppTextField
        label="Password"
        name="password"
        type="password"
        isRequired
        {...(isSignUp && {
          description: `At least ${MIN_PASSWORD_LENGTH} characters`,
        })}
        autoComplete={isSignUp ? 'new-password' : 'current-password'}
        maxLength={MAX_PASSWORD_LENGTH}
      />
      {isSignUp ? (
        <AppTextField
          label="Confirm password"
          name="confirm-password"
          type="password"
          isRequired
          autoComplete="new-password"
          maxLength={MAX_PASSWORD_LENGTH}
        />
      ) : (
        <ForgotPassword email={email} />
      )}
      <DialogErrorText errorText={errorText} />

      <MotionButton
        {...getDefaultButtonVariants({
          disabled: isPending,
          whileHover: 1.05,
          whileTap: 0.95,
          whileFocus: 1.05,
        })}
        className="mt-1 w-full text-center justify-center"
        type="submit"
        isDisabled={isPending}
        aria-busy={isPending}
        aria-label={AUTH_DIALOG_TITLES[mode]}
      >
        {isPending ? (
          <Loader className="my-0.5" />
        ) : (
          <span>{AUTH_DIALOG_TITLES[mode]}</span>
        )}
      </MotionButton>
      <Button
        onPress={switchMode}
        className={cn(textButtonStyles, 'text-sm mx-auto')}
      >
        {isSignUp
          ? 'Already have an account? Log in'
          : 'Looking to sign up instead?'}
      </Button>
    </div>
  );
}
