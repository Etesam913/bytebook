import { lazy, Suspense } from 'react';
import { useAtomValue } from 'jotai';
import { authUserAtom } from '@/atoms';
import { LoginButton } from '@components/buttons/login';
import { SettingsButton } from '@components/buttons/settings';

const SyncSettingsButton = lazy(() =>
  import('./sync-settings-button').then((module) => ({
    default: module.SyncSettingsButton,
  }))
);

export function BottomItems() {
  const authUser = useAtomValue(authUserAtom);
  return (
    <footer className="pt-1.5 pb-2.5 flex flex-col gap-1 pl-2 pr-1 border-t border-zinc-200 dark:border-zinc-700">
      {authUser === null && <LoginButton />}
      {authUser ? (
        <Suspense fallback={<SettingsButton />}>
          <SyncSettingsButton />
        </Suspense>
      ) : (
        <SettingsButton />
      )}
    </footer>
  );
}
