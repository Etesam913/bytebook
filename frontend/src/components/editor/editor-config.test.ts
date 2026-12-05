import { expect, it } from 'bun:test';
import { $createTextNode, $getRoot, $isParagraphNode } from 'lexical';
import { createNoteComposer } from './editor-config';

it('preserves edits when the note editor root reattaches', async () => {
  const [editor] = createNoteComposer('Original note', '');
  const root = document.createElement('div');
  editor.setRootElement(root);
  editor.setRootElement(null);
  editor.setRootElement(root);
  await Promise.resolve();

  editor.update(
    () => {
      const paragraph = $getRoot().getFirstChild();
      if ($isParagraphNode(paragraph))
        paragraph.append($createTextNode(' edited'));
    },
    { discrete: true }
  );
  editor.setRootElement(null);
  editor.setRootElement(root);
  await Promise.resolve();

  expect(root.textContent).toBe('Original note edited');
  editor.setRootElement(null);
});
