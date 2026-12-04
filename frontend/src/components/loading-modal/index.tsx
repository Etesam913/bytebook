import { lazy, Suspense, useState } from 'react';
import { useAtomValue } from 'jotai';
import { backendQueryAtom } from '@/atoms';

const LoadingModalContent = lazy(() =>
  import('./loading-modal-content').then((module) => ({
    default: module.LoadingModalContent,
  }))
);

export function LoadingModal() {
  const isLoading = useAtomValue(backendQueryAtom).isLoading;
  const [hasLoaded, setHasLoaded] = useState(false);

  if (isLoading && !hasLoaded) {
    setHasLoaded(true);
  }

  if (!isLoading && !hasLoaded) return null;

  return (
    <Suspense fallback={null}>
      <LoadingModalContent />
    </Suspense>
  );
}
