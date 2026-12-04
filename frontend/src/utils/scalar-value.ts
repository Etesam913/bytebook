import { useEffect, useEffectEvent, useState } from 'react';

type Listener = (value: number) => void;

export type ScalarValue = {
  get: () => number;
  set: (next: number) => void;
  jump: (next: number) => void;
  on: (event: 'change', listener: Listener) => () => void;
  animateTo: (
    target: number,
    options?: { durationMs?: number; immediate?: boolean }
  ) => void;
};

// Lightweight numeric value with direct DOM listeners and cubic-bezier RAF tweening.
export function createScalarValue(initial: number): ScalarValue {
  let current = initial;
  let rafId: number | null = null;
  const listeners = new Set<Listener>();

  function cancelAnimation() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function emit(next: number) {
    current = next;
    for (const listener of listeners) {
      listener(next);
    }
  }

  return {
    get() {
      return current;
    },
    set(next: number) {
      cancelAnimation();
      if (next === current) return;
      emit(next);
    },
    jump(next: number) {
      cancelAnimation();
      emit(next);
    },
    on(_event: 'change', listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    animateTo(
      target: number,
      options?: { durationMs?: number; immediate?: boolean }
    ) {
      cancelAnimation();
      const durationMs = options?.durationMs ?? 260;
      const from = current;
      if (
        options?.immediate ||
        durationMs <= 0 ||
        Math.abs(target - from) < 1e-4 ||
        typeof requestAnimationFrame !== 'function'
      ) {
        emit(target);
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const progress = Math.min((now - startTime) / durationMs, 1);
        // Ease-out cubic matching the previous accordion transition curve.
        const eased = 1 - (1 - progress) ** 3;
        emit(from + (target - from) * eased);
        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          rafId = null;
        }
      };
      rafId = requestAnimationFrame(step);
    },
  };
}

export function useScalarValue(initial: number): ScalarValue {
  const [value] = useState(() => createScalarValue(initial));
  return value;
}

// Applies the current ScalarValue immediately and on every subsequent change.
export function useScalarEffect(
  value: ScalarValue,
  onValue: (next: number) => void
) {
  const handleValue = useEffectEvent(onValue);
  useEffect(() => {
    handleValue(value.get());
    return value.on('change', handleValue);
  }, [value]);
}
