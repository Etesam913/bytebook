import { $createCodeNode, $isCodeNode } from '@lexical/code-core';
import {
  $isListNode,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListNode,
} from '@lexical/list';
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
} from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { $getNearestNodeOfType } from '@lexical/utils';
import {
  $createParagraphNode,
  type LexicalEditor,
  type RangeSelection,
} from 'lexical';
import type { BlockType } from '../editor-bridge';

export function $getBlockType(selection: RangeSelection): BlockType {
  const node = selection.anchor.getNode();
  const list = $getNearestNodeOfType(node, ListNode);
  if ($isListNode(list)) return list.getListType();

  const element = node.getTopLevelElementOrThrow();
  if ($isHeadingNode(element)) return element.getTag();
  if ($isQuoteNode(element)) return 'quote';
  if ($isCodeNode(element)) return 'code';
  return 'paragraph';
}

export function $setBlockType({
  editor,
  selection,
  block,
}: {
  editor: LexicalEditor;
  selection: RangeSelection;
  block: BlockType;
}) {
  switch (block) {
    case 'bullet':
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      break;
    case 'number':
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      break;
    case 'check':
      editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
      break;
    case 'paragraph':
      $setBlocksType(selection, $createParagraphNode);
      break;
    case 'quote':
      $setBlocksType(selection, $createQuoteNode);
      break;
    case 'code':
      $setBlocksType(selection, $createCodeNode);
      break;
    default:
      $setBlocksType(selection, () => $createHeadingNode(block));
  }
}
