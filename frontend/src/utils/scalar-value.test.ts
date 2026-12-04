import { describe, expect, it, mock } from 'bun:test';
import { createScalarValue } from './scalar-value';

describe('createScalarValue', () => {
  it('stores and notifies listeners on value changes', () => {
    const value = createScalarValue(1);
    const onChange = mock<(next: number) => void>(() => {});
    const unsubscribe = value.on('change', onChange);

    value.set(2.5);
    value.set(2.5);
    unsubscribe();
    value.set(4);

    expect(value.get()).toBe(4);
    expect(onChange.mock.calls).toEqual([[2.5]]);
  });

  it('jumps immediately when animateTo is called with immediate=true', () => {
    const value = createScalarValue(0);
    const onChange = mock<(next: number) => void>(() => {});
    value.on('change', onChange);

    value.animateTo(1.5, { immediate: true });

    expect(value.get()).toBe(1.5);
    expect(onChange.mock.calls).toEqual([[1.5]]);
  });
});
