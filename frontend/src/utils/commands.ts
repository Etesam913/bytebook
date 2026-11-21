import { $getNodeByKey } from 'lexical';

// Removes the Lexical decorator node with the given key from the editor and returns true on success.
export function removeDecoratorNode(nodeKey: string) {
  const node = $getNodeByKey(nodeKey);
  if (node) {
    node.remove();
    return true;
  }
  return false;
}
