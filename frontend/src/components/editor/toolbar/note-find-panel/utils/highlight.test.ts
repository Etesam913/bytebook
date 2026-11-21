import assert from 'node:assert/strict';
import '@/test/setup';
import { afterEach, expect, it } from 'bun:test';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  createEditor,
} from 'lexical';
import { performSearch } from './find';
import { getMatchRange } from './highlight';

const editor = createEditor({
  onError(error) {
    throw error;
  },
});
afterEach(() => editor.setRootElement(null));

it('keeps repeated match offsets valid across inline code and formatting boundaries', () => {
  editor.setRootElement(document.createElement('div'));
  editor.update(
    () => {
      $getRoot()
        .clear()
        .append(
          $createParagraphNode().append(
            $createTextNode('fer '.repeat(72)).toggleFormat('code'),
            $createTextNode('f').toggleFormat('bold'),
            $createTextNode('e').toggleFormat('italic'),
            $createTextNode('r after').toggleFormat('highlight')
          )
        );
    },
    { discrete: true }
  );
  const matches = performSearch(editor, 'fer');
  const state = editor.getEditorState();
  const lastCodeMatch = matches[71];
  const mixedMatch = matches[72];
  assert(lastCodeMatch && mixedMatch);

  const code = getMatchRange(editor, lastCodeMatch);
  const mixed = getMatchRange(editor, mixedMatch);
  const previous = getMatchRange(editor, lastCodeMatch);

  expect(code?.toString()).toBe('fer');
  expect(code?.startContainer.parentElement?.closest('code')).toBeTruthy();
  expect(code?.startOffset).toBe(71 * 4);
  expect(mixed?.toString()).toBe('fer');
  expect(mixed?.startContainer.parentElement?.closest('strong')).toBeTruthy();
  expect(mixed?.endContainer.parentElement?.closest('mark')).toBeTruthy();
  expect(previous?.startContainer).toBe(code?.startContainer);
  expect(previous?.startOffset).toBe(code?.startOffset);
  expect(editor.getEditorState()).toBe(state);
});
