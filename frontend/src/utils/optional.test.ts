import { expect, it } from 'bun:test';
import { omitUndefined } from './optional';

it('omits explicit undefined while preserving other values and the input', () => {
  const input = { missing: undefined, disabled: false, count: 0, value: null };

  const result = omitUndefined(input);

  expect(result).toEqual({ disabled: false, count: 0, value: null });
  expect(Object.hasOwn(result, 'missing')).toBe(false);
  expect(Object.hasOwn(input, 'missing')).toBe(true);
});
