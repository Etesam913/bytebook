import { describe, expect, test } from 'bun:test';
import { parseTokens, type SearchToken } from './tokens';

function token(text: string, overrides: Partial<SearchToken> = {}) {
  return {
    text,
    isExact: false,
    isNegated: false,
    operator: 'AND',
    ...overrides,
  };
}

// Cases ported from internal/search/tokens_test.go.
describe('parseTokens', () => {
  const cases: [string, string, SearchToken[]][] = [
    ['empty input', '', []],
    ['unquoted words', 'hello world', [token('hello'), token('world')]],
    ['quoted text', '"hello world"', [token('hello world', { isExact: true })]],
    [
      'quoted operators are literals',
      'term1 OR "AND" AND term2',
      [
        token('term1', { operator: 'OR' }),
        token('AND', { isExact: true }),
        token('term2'),
      ],
    ],
    [
      'symbol and lowercase operators',
      'a || b && c or d',
      [
        token('a', { operator: 'OR' }),
        token('b'),
        token('c', { operator: 'OR' }),
        token('d'),
      ],
    ],
    [
      'empty quotes are kept and an unclosed quote is dropped',
      'f:readme "exact phrase" "" "unclosed quote',
      [
        token('f:readme'),
        token('exact phrase', { isExact: true }),
        token('', { isExact: true }),
      ],
    ],
    [
      'a prefix stays attached to its quoted value',
      `f:"etesam's"`,
      [token("f:etesam's", { isExact: true })],
    ],
    [
      'negated unquoted term',
      '-hello world',
      [token('hello', { isNegated: true }), token('world')],
    ],
    [
      'negated quoted phrase',
      '-"exact phrase"',
      [token('exact phrase', { isExact: true, isNegated: true })],
    ],
    ['negated tag prefix', '-#todo', [token('#todo', { isNegated: true })]],
    ['bare dash is ignored', '- hello', [token('hello')]],
    ['a dash inside a word is literal', 'foo-bar', [token('foo-bar')]],
    ['a leading operator is ignored', 'OR hello', [token('hello')]],
  ];

  test.each(cases)('%s', (_name, input, expected) => {
    expect(parseTokens(input)).toEqual(expected);
  });
});
