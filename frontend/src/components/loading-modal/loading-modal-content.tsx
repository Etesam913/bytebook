import { useAtomValue } from 'jotai';
import { Dialog as AriaDialog, Heading } from 'react-aria-components/Dialog';
import { backendQueryAtom } from '@/atoms';
import { Loader } from '@/icons/loader';
import { AppModal } from '@components/modal';

export function LoadingModalContent() {
  const backendQuery = useAtomValue(backendQueryAtom);

  return (
    <AppModal isOpen={backendQuery.isLoading} isKeyboardDismissDisabled>
      <AriaDialog
        aria-busy="true"
        className="bg-zinc-50 dark:bg-zinc-800 px-4 py-5 max-w-[80vw] w-80 rounded-lg shadow-2xl border-[1.25px] border-zinc-300 dark:border-zinc-700 outline-none"
      >
        <div className="flex flex-col items-center gap-3 text-center text-balance">
          <Loader height="1.5rem" width="1.5rem" />
          <Heading level={2} slot="title">
            {backendQuery.message}
          </Heading>
        </div>
      </AriaDialog>
    </AppModal>
  );
}
