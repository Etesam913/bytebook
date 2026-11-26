import { describe, expect, it } from 'bun:test';
import { getSyncStatusDisplay } from './sync';

const base = { state: 'off', done: 0, total: 0, tooLarge: 0, message: '' };

describe('getSyncStatusDisplay', () => {
  it.each([
    { name: 'no status yet', status: undefined, expected: undefined },
    { name: 'sync turned off', status: base, expected: undefined },
    {
      name: 'a sync with no known total',
      status: { ...base, state: 'syncing' },
      expected: 'Syncing',
    },
    {
      name: 'a sync in progress',
      status: { ...base, state: 'syncing', done: 1200, total: 4000 },
      expected: `Syncing ${(1200).toLocaleString()} of ${(4000).toLocaleString()} notes`,
    },
    {
      name: 'a finished sync',
      status: { ...base, state: 'synced' },
      expected: 'Notes synced',
    },
    {
      name: 'a finished sync that skipped one note',
      status: { ...base, state: 'synced', tooLarge: 1 },
      expected: 'Notes synced. 1 note is too large to sync',
    },
    {
      name: 'a finished sync that skipped several notes',
      status: { ...base, state: 'synced', tooLarge: 3 },
      expected: 'Notes synced. 3 notes are too large to sync',
    },
    {
      name: 'an error with a message',
      status: {
        ...base,
        state: 'error',
        message: 'Could not reach the server',
      },
      expected: 'Could not reach the server',
    },
    {
      name: 'an error without a message',
      status: { ...base, state: 'error' },
      expected: 'Sync failed',
    },
    {
      name: 'an expired sign-in',
      status: { ...base, state: 'auth-required' },
      expected: 'Sign-in expired. Reconnecting',
    },
  ])('formats $name', ({ status, expected }) => {
    const display = getSyncStatusDisplay(status);

    expect(display?.detail).toBe(expected);
  });
});
