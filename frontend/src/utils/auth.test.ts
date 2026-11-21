import { describe, expect, it } from 'bun:test';
import { getAuthErrorMessage, validateCredentials } from './auth';

describe('getAuthErrorMessage', () => {
  it.each([
    {
      name: 'a known Firebase error code',
      error: { code: 'auth/invalid-credential' },
      expected: 'Incorrect email or password',
    },
    {
      name: 'an unknown error code',
      error: Object.assign(new Error('Boom'), { code: 'auth/other' }),
      expected: 'Boom',
    },
    {
      name: 'a non-error value',
      error: 'nope',
      expected: 'An unknown error occurred',
    },
  ])('returns "$expected" for $name', ({ error, expected }) => {
    const result = getAuthErrorMessage(error);

    expect(result).toBe(expected);
  });
});

describe('validateCredentials', () => {
  const valid = {
    email: 'a@b.co',
    password: 'secret1',
    confirmPassword: 'secret1',
  };

  it.each([
    { name: 'a valid sign up', input: { mode: 'sign-up', ...valid } },
    {
      name: 'a log in with a short, unconfirmed password',
      input: { mode: 'log-in', ...valid, password: 'abc', confirmPassword: '' },
    },
  ] as const)('accepts $name', ({ input }) => {
    const result = validateCredentials(input);

    expect(result).toBeNull();
  });

  it.each([
    {
      name: 'a missing email',
      input: { mode: 'log-in', ...valid, email: '' },
      expected: 'Please enter your email',
    },
    {
      name: 'a missing password',
      input: { mode: 'log-in', ...valid, password: '' },
      expected: 'Please enter your password',
    },
    {
      name: 'a short sign up password',
      input: { mode: 'sign-up', ...valid, password: 'abc' },
      expected: 'Password must be at least 6 characters',
    },
    {
      name: 'a mismatched sign up confirmation',
      input: { mode: 'sign-up', ...valid, confirmPassword: 'other' },
      expected: 'Passwords do not match',
    },
  ] as const)('rejects $name', ({ input, expected }) => {
    const result = validateCredentials(input);

    expect(result).toBe(expected);
  });
});
