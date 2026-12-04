import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { TooltipProps } from './tooltip-trigger';

const TooltipInner = lazy(() =>
  import('./tooltip-trigger').then((module) => ({
    default: module.TooltipInner,
  }))
);

let tooltipsActivated = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return tooltipsActivated;
}

function activateTooltips() {
  if (tooltipsActivated) return;
  tooltipsActivated = true;
  for (const listener of listeners) {
    listener();
  }
}

// Defers loading React Aria tooltip & overlay positioning until first hover/focus.
export function Tooltip(props: TooltipProps) {
  const isActivated = useSyncExternalStore(subscribe, getSnapshot);

  if (!isActivated) {
    return (
      <span
        className="contents"
        onPointerEnter={activateTooltips}
        onFocusCapture={activateTooltips}
      >
        {props.children}
      </span>
    );
  }

  return (
    <Suspense fallback={props.children}>
      <TooltipInner {...props} />
    </Suspense>
  );
}
