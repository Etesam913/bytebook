import { useAtomValue } from 'jotai';
import { getDefaultButtonVariants } from '@/animations';
import { authUserAtom } from '@/atoms';
import { RectLogout } from '@/icons/rect-logout';
import { MotionButton } from '@components/buttons';
import { useLogOutMutation } from '@hooks/auth';
import { useSyncStatusQuery } from '@hooks/sync';
import { getSyncStatusDisplay } from '@utils/sync';
import { SettingsRow } from './settings-row';

export function AccountRow() {
  const authUser = useAtomValue(authUserAtom);
  const { mutate: logOut, isPending } = useLogOutMutation();
  const { data: syncStatus } = useSyncStatusQuery();

  if (!authUser) return null;

  return (
    <SettingsRow
      title="Account"
      description={
        authUser.email ? `Signed in as ${authUser.email}` : 'Signed in'
      }
      status={getSyncStatusDisplay(syncStatus)?.detail ?? ''}
    >
      <MotionButton
        {...getDefaultButtonVariants({ disabled: isPending })}
        onPress={() => logOut()}
        isDisabled={isPending}
        aria-busy={isPending}
        className="h-fit w-fit px-3"
      >
        <RectLogout />
        Log out
      </MotionButton>
    </SettingsRow>
  );
}
