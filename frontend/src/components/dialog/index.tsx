import { lazy, Suspense, useState } from 'react';
import { useAtomValue } from 'jotai';
import { dialogDataAtom } from '@/atoms';

const DialogModal = lazy(() =>
  import('./dialog-modal').then((module) => ({
    default: module.DialogModal,
  }))
);

export function Dialog() {
  const isOpen = useAtomValue(dialogDataAtom).isOpen;
  const [hasOpened, setHasOpened] = useState(false);

  if (isOpen && !hasOpened) {
    setHasOpened(true);
  }

  if (!isOpen && !hasOpened) return null;

  return (
    <Suspense fallback={null}>
      <DialogModal />
    </Suspense>
  );
}
