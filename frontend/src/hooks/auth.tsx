import { useMutation } from '@tanstack/react-query';
import { getAuthErrorMessage, loadFirebaseAuth } from '@utils/auth';
import { QueryError } from '@utils/query';

// Errors are rethrown as QueryError so the global mutation handler toasts them.
export function useLogOutMutation() {
  return useMutation({
    mutationFn: async () => {
      try {
        const { signOutUser } = await loadFirebaseAuth();
        await signOutUser();
      } catch (error) {
        throw new QueryError(getAuthErrorMessage(error));
      }
    },
  });
}

// The dialog shows the result inline, so failures skip the global toast.
export function usePasswordResetMutation() {
  return useMutation({
    meta: { inlineError: true },
    mutationFn: async (email: string) => {
      try {
        const { sendPasswordReset } = await loadFirebaseAuth();
        await sendPasswordReset(email);
      } catch (error) {
        throw new QueryError(getAuthErrorMessage(error));
      }
    },
  });
}
