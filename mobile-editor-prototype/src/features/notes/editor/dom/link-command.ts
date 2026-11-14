import { $createLinkNode, $toggleLink, LinkNode } from '@lexical/link';
import { $getNearestNodeOfType } from '@lexical/utils';
import {
  $createTextNode,
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  type LexicalEditor,
  type RangeSelection,
} from 'lexical';

const linkAttributes = { target: '_blank', rel: 'noopener noreferrer' };

function normalizeLink(value: string) {
  if (!value || /\s/.test(value)) return null;
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`
    );
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function editLink(
  editor: LexicalEditor,
  lastSelection: RangeSelection | null
) {
  const target = editor.getEditorState().read(() => {
    const current = $getSelection();
    const selection = $isRangeSelection(current) ? current : lastSelection;
    if (
      !selection ||
      !$getNodeByKey(selection.anchor.key) ||
      !$getNodeByKey(selection.focus.key)
    ) {
      return null;
    }
    const link = $getNearestNodeOfType(selection.anchor.getNode(), LinkNode);
    return { selection: selection.clone(), url: link?.getURL() ?? '' };
  });
  if (!target) return;

  let value = window.prompt('Enter a link URL', target.url);
  while (value?.trim()) {
    const label = value.trim();
    const url = normalizeLink(label);
    if (url) {
      editor.update(() => {
        const { selection } = target;
        if (
          !$getNodeByKey(selection.anchor.key) ||
          !$getNodeByKey(selection.focus.key)
        )
          return;
        $setSelection(selection);
        if (
          selection.isCollapsed() &&
          !$getNearestNodeOfType(selection.anchor.getNode(), LinkNode)
        ) {
          const link = $createLinkNode(url, linkAttributes);
          link.append($createTextNode(label));
          selection.insertNodes([link]);
          link.selectNext();
        } else {
          $toggleLink(url, linkAttributes);
        }
      });
      return;
    }
    value = window.prompt('Enter a valid HTTP or HTTPS URL', value);
  }
}
