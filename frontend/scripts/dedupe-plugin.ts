import { dedupePackages } from './plugins.ts';

export default dedupePackages([
  '@codemirror/state',
  '@codemirror/view',
  '@codemirror/language',
  '@codemirror/autocomplete',
  '@lezer/common',
]);
