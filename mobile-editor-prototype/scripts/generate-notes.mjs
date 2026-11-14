// Writes the 10,000 sample notes that fill the "Archive" folder.
// Run with `bun run generate:notes`; output is deterministic.
import { writeFileSync } from 'node:fs';

const COUNT = 10_000;
const OUTPUT = new URL(
  '../src/features/notes/generated-notes.json',
  import.meta.url
);

const topics = [
  'Search index',
  'File watcher',
  'Code blocks',
  'Sidebar',
  'Markdown export',
  'Attachments',
  'Tags',
  'Saved searches',
  'Keyboard shortcuts',
  'Sync',
  'Onboarding',
  'Table of contents',
  'Link previews',
  'Theme',
  'Release checklist',
  'Kernel launcher',
];
const kinds = [
  'meeting notes',
  'bug triage',
  'design review',
  'retro',
  'spike',
  'todo',
  'ideas',
  'benchmarks',
  'questions',
  'follow-ups',
];
const openers = [
  'Check whether',
  'Write up how',
  'Decide if',
  'Measure how often',
  'Ask why',
  'Confirm that',
  'Sketch how',
  'Find out when',
];
const subjects = [
  'the editor',
  'the file tree',
  'a large folder',
  'the search query',
  'an empty note',
  'the first launch',
  'a renamed folder',
  'the code runner',
];
const endings = [
  'stays responsive under load.',
  'handles a trailing slash.',
  'recovers after a restart.',
  'keeps its scroll position.',
  'needs a loading state.',
  'matches the desktop app.',
  'can be covered by a test.',
  'is worth shipping this week.',
];

// Mulberry32: a small seeded generator, so reruns produce the same file.
let seed = 0x5eed;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (items) => items[Math.floor(random() * items.length)];

const notes = Array.from({ length: COUNT }, (_, index) => [
  `${pick(topics)} ${pick(kinds)} #${index + 1}`,
  `${pick(openers)} ${pick(subjects)} ${pick(endings)}`,
]);

// One [title, text] pair per line keeps the file small and diffable.
writeFileSync(
  OUTPUT,
  `[\n${notes.map((note) => `  ${JSON.stringify(note)}`).join(',\n')}\n]\n`
);
console.log(`Wrote ${notes.length} notes to ${OUTPUT.pathname}`);
