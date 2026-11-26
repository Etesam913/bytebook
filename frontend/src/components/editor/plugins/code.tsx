import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $createNodeSelection,
  $insertNodes,
  $setSelection,
  COMMAND_PRIORITY_EDITOR,
  type LexicalCommand,
  createCommand,
} from 'lexical';
import { useEffect } from 'react';
import { $createCodeNode, CodeNode, type CodePayload } from '../nodes/code';

export const INSERT_CODE_COMMAND: LexicalCommand<CodePayload> = createCommand(
  'INSERT_CODE_COMMAND'
);

export function CodePlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (!editor.hasNodes([CodeNode])) {
      throw new Error('CodePlugin: CodeNode not registered on editor');
    }

    return editor.registerCommand<CodePayload>(
      INSERT_CODE_COMMAND,
      (payload) => {
        const codeNode = $createCodeNode(payload);
        $insertNodes([codeNode]);
        // Select the new block so it can be moved or deleted right away.
        const selection = $createNodeSelection();
        selection.add(codeNode.getKey());
        $setSelection(selection);
        return true;
      },
      COMMAND_PRIORITY_EDITOR
    );
  }, [editor]);

  return null;
}
