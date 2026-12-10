import { describe, it, expect } from 'bun:test';
import { easingFunctions } from '@/animations';

describe('easingFunctions', () => {
  it('exposes the standard cubic-bezier presets', () => {
    expect(easingFunctions['ease-in-quad']).toEqual([0.55, 0.085, 0.68, 0.53]);
    expect(easingFunctions['ease-out-cubic']).toEqual([0.215, 0.61, 0.355, 1]);
    expect(easingFunctions['ease-in-out-expo']).toEqual([1, 0, 0, 1]);
  });

  it.each(Object.entries(easingFunctions))(
    'defines "%s" as a valid 4-number cubic bezier curve',
    (_name, value) => {
      expect(Array.isArray(value)).toBe(true);
      if (Array.isArray(value)) {
        expect(value).toHaveLength(4);
        for (const n of value) {
          expect(typeof n).toBe('number');
        }
      }
    }
  );
});
