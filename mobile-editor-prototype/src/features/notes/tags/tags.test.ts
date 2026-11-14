import { expect, test } from 'bun:test';
import { uniqueTrimmed } from './tags';

// Cases ported from TestUniqueTrimmed in internal/util/map_test.go.
test.each([
  ['empty input', [], []],
  ['trims whitespace', ['  dev ', '\twork\n'], ['dev', 'work']],
  ['drops empty and blank tags', ['', '   ', 'dev'], ['dev']],
  ['removes duplicates after trimming', ['dev', ' dev', 'dev '], ['dev']],
  ['keeps tags that differ only by case', ['Work', 'work'], ['Work', 'work']],
  ['keeps first-seen order', ['b', 'a', 'b', 'c'], ['b', 'a', 'c']],
  ['keeps spaces inside a tag', [' two words '], ['two words']],
])('%s', (_name, input, expected) => {
  expect(uniqueTrimmed(input)).toEqual(expected);
});
