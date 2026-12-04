import { describe, expect, it, mock } from 'bun:test';
import { createStore } from 'jotai';
import { isFileMaximizedAtom } from '@/atoms';
import {
  toggleFileMaximized,
  type SlideAnimationControls,
} from './file-maximize';

describe('toggleFileMaximized', () => {
  it('toggles the current state and animates in the matching direction', () => {
    const store = createStore();
    const slideX = mock<(from: number) => void>(() => {});
    const controls: SlideAnimationControls = { slideX };

    toggleFileMaximized(store, controls);
    expect(store.get(isFileMaximizedAtom)).toBe(true);
    expect(slideX.mock.calls[0]?.[0]).toBe(50);

    toggleFileMaximized(store, controls);
    expect(store.get(isFileMaximizedAtom)).toBe(false);
    expect(slideX.mock.calls[1]?.[0]).toBe(-40);
  });
});
