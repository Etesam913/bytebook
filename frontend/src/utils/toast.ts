import type { ExternalToast, toast as SonnerToast } from 'sonner';

type SonnerModule = typeof import('sonner');

let sonnerPromise: Promise<SonnerModule> | null = null;
let toasterHostMounted = false;
let toasterReady = false;
let resolveToasterReady: (() => void) | null = null;
let toasterReadyPromise: Promise<void> | null = null;
const activationListeners = new Set<() => void>();
let toasterActivated = false;

export function registerToasterHost() {
  toasterHostMounted = true;
  return () => {
    toasterHostMounted = false;
    toasterReady = false;
    toasterReadyPromise = null;
    resolveToasterReady = null;
  };
}

export function markToasterReady() {
  toasterReady = true;
  resolveToasterReady?.();
  resolveToasterReady = null;
}

export function subscribeToasterActivation(listener: () => void) {
  activationListeners.add(listener);
  return () => {
    activationListeners.delete(listener);
  };
}

export function isToasterActivated() {
  return toasterActivated;
}

export function loadSonner(): Promise<SonnerModule> {
  if (!toasterActivated) {
    toasterActivated = true;
    for (const listener of activationListeners) {
      listener();
    }
  }
  sonnerPromise ??= import('sonner');
  return sonnerPromise;
}

function waitForToasterReady(): Promise<void> {
  if (!toasterHostMounted || toasterReady) {
    return Promise.resolve();
  }
  toasterReadyPromise ??= new Promise<void>((resolve) => {
    resolveToasterReady = resolve;
  });
  return toasterReadyPromise;
}

export async function loadToast(): Promise<typeof SonnerToast> {
  const [mod] = await Promise.all([loadSonner(), waitForToasterReady()]);
  return mod.toast;
}

// Keep lazy toast invocations ordered even if multiple fire before sonner loads.
let pendingChain: Promise<unknown> = Promise.resolve();

function enqueueToast(action: (sonnerToast: typeof SonnerToast) => void) {
  pendingChain = pendingChain
    .then(() => loadToast())
    .then(action)
    .catch(() => {});
}

export const toast = {
  error(
    message: Parameters<typeof SonnerToast.error>[0],
    data?: ExternalToast
  ) {
    enqueueToast((sonnerToast) => {
      sonnerToast.error(message, data);
    });
  },
  success(
    message: Parameters<typeof SonnerToast.success>[0],
    data?: ExternalToast
  ) {
    enqueueToast((sonnerToast) => {
      sonnerToast.success(message, data);
    });
  },
  message(
    message: Parameters<typeof SonnerToast.message>[0],
    data?: ExternalToast
  ) {
    enqueueToast((sonnerToast) => {
      sonnerToast.message(message, data);
    });
  },
  promise<T>(
    promise: Parameters<typeof SonnerToast.promise<T>>[0],
    data?: Parameters<typeof SonnerToast.promise<T>>[1]
  ) {
    enqueueToast((sonnerToast) => {
      sonnerToast.promise(promise, data);
    });
  },
};
