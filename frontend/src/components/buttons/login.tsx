import { Button } from 'react-aria-components/Button';
import { User } from '@/icons/user';
import { useOpenAuthDialog } from '@hooks/dialogs';

export function LoginButton() {
  const openAuthDialog = useOpenAuthDialog();
  return (
    <Button
      onPress={openAuthDialog}
      className="flex gap-1 items-center hover:bg-zinc-100 dark:hover:bg-zinc-650 p-1 pl-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color)"
    >
      <User /> Log in / Sign up
    </Button>
  );
}
