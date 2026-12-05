import { createDOMRange } from '@lexical/selection';
import { $getNodeByKey, $isTextNode, type LexicalEditor } from 'lexical';
import type { MatchData } from './find';

const highlightName = 'note-find-match';

export function clearFindHighlight(editor: LexicalEditor) {
  CSS.highlights.delete(highlightName);
  editor.getRootElement()?.removeAttribute('data-find-active');
}

export function getMatchRange(editor: LexicalEditor, match: MatchData) {
  return editor.read(() => {
    const start = $getNodeByKey(match.nodeKey);
    const end = $getNodeByKey(match.endNodeKey);
    if (!$isTextNode(start) || !$isTextNode(end)) return null;
    return createDOMRange(editor, start, match.start, end, match.end + 1);
  });
}

export function highlightMatch(editor: LexicalEditor, match: MatchData) {
  const range = getMatchRange(editor, match);
  if (!range) {
    clearFindHighlight(editor);
    return;
  }

  // Paint the match without splitting text nodes, invalidating offsets or triggering autosave.
  CSS.highlights.set(highlightName, new Highlight(range));
  const start = range.startContainer.parentElement;
  // A distant match needs the real heights of the groups above it as well.
  editor.getRootElement()?.setAttribute('data-find-active', '');
  start?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const pane = editor
    .getRootElement()
    ?.closest<HTMLElement>('#note-editor-pane');
  if (!pane) return;
  const bounds = range.getBoundingClientRect();
  pane.scrollBy({
    top:
      bounds.top -
      pane.getBoundingClientRect().top +
      (bounds.height - pane.clientHeight) / 2,
  });
}
