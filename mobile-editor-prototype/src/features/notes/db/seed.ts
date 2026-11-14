import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  createEditor,
} from 'lexical';
import generatedNotes from '../generated-notes.json';

export const seedFolders = [
  { id: 'projects', name: 'Projects' },
  { id: 'reference', name: 'Reference' },
  { id: 'ideas', name: 'Ideas' },
  { id: 'archive', name: 'Archive' },
];

// Serialises one paragraph once, then swaps the text in for each note.
const TEXT_SLOT = '__NOTE_TEXT__';
let bodyTemplate: string | undefined;
function paragraphBody(text: string) {
  if (bodyTemplate === undefined) {
    const editor = createEditor();
    editor.update(
      () => {
        $getRoot().append(
          $createParagraphNode().append($createTextNode(TEXT_SLOT))
        );
      },
      { discrete: true }
    );
    bodyTemplate = JSON.stringify(editor.getEditorState().toJSON());
  }
  // A function replacement keeps `$` in the text from being interpreted.
  return bodyTemplate.replace(TEXT_SLOT, () =>
    JSON.stringify(text).slice(1, -1)
  );
}

export function seedNotes() {
  const samples = [
    {
      id: 'welcome',
      folderId: null,
      title: 'Welcome to Bytebook',
      text: 'Start a new note or open an example to try the editor.',
    },
    {
      id: 'release-notes',
      folderId: 'projects',
      title: 'Release notes',
      text: 'Draft the changelog and check the upgrade steps.',
    },
    {
      id: 'shell-notes',
      folderId: 'reference',
      title: 'Shell notes',
      text: 'Use rg --files to find a file by name.',
    },
    {
      id: 'meeting',
      folderId: 'projects',
      title: 'Project kickoff',
      text: 'Decide what to build first and agree on the next milestone.',
    },
  ];
  const newest = Date.UTC(2026, 0, samples.length);
  const day = 24 * 60 * 60_000;
  return [
    ...samples.map((sample, index) => ({
      ...sample,
      body: paragraphBody(sample.text),
      editedAt: Date.UTC(2026, 0, samples.length - index),
    })),
    // A stress-test folder, written by `bun run generate:notes`.
    ...generatedNotes.map(([title, text], index) => ({
      id: `archive-${index + 1}`,
      folderId: 'archive',
      title,
      text,
      body: paragraphBody(text),
      editedAt: newest - (samples.length + index) * day,
    })),
  ];
}
