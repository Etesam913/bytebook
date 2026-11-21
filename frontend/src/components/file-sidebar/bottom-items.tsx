import { useAtomValue } from 'jotai';
import { authUserAtom } from '@/atoms';
import { LoginButton } from '@components/buttons/login';
import { SettingsButton } from '@components/buttons/settings';

export function BottomItems() {
  // Hidden while the session is still restoring so it doesn't flash for signed-in users.
  const isLoggedOut = useAtomValue(authUserAtom) === null;
  return (
    <section className="pt-1.5 pb-2.5 flex flex-col gap-1 pl-2 pr-1 border-t border-zinc-200 dark:border-zinc-700">
      {isLoggedOut && <LoginButton />}
      <SettingsButton />
    </section>
  );
}
