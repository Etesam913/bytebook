import '@/test/setup';
import { describe, it, expect } from 'bun:test';
import { timeSince } from './bottom-bar';

const BASE = new Date(0);

describe('timeSince', () => {
  it.each([
    { name: 'years', deltaMs: 2 * 31536000 * 1000, expected: '2 years' },
    { name: 'one month', deltaMs: 2592000 * 1000, expected: '1 month' },
    { name: 'seconds', deltaMs: 45 * 1000, expected: '45 seconds' },
    { name: 'one second', deltaMs: 1000, expected: '1 second' },
    { name: 'a future date', deltaMs: -3000, expected: '0 seconds' },
  ])('returns $expected for $name', ({ deltaMs, expected }) => {
    const later = new Date(BASE.getTime() + deltaMs);

    const result = timeSince(BASE, later);

    expect(result).toBe(expected);
  });
});
