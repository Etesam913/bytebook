import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import {
  isToasterActivated,
  loadSonner,
  markToasterReady,
  registerToasterHost,
  subscribeToasterActivation,
} from '@utils/toast';

const SonnerToaster = lazy(() =>
  loadSonner().then((module) => ({ default: module.Toaster }))
);

function MountedToaster() {
  useEffect(() => {
    // Wait one frame so Sonner's Toaster subscribes to ToastState before flushing.
    const frame = requestAnimationFrame(() => {
      markToasterReady();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return <SonnerToaster richColors theme="system" />;
}

export function LazyToaster() {
  const activated = useSyncExternalStore(
    subscribeToasterActivation,
    isToasterActivated
  );

  useEffect(() => registerToasterHost(), []);

  if (!activated) return null;

  return (
    <Suspense fallback={null}>
      <MountedToaster />
    </Suspense>
  );
}
