import type { DOMProps } from 'expo/dom';
import type { EditorAction, EditorSelectionState } from '../editor-bridge';

export type GetWebViewOptions = (options: {
  selection: EditorSelectionState;
  sendCommand: (action: EditorAction) => void;
}) => DOMProps | undefined;

export const getWebViewOptions: GetWebViewOptions = () => undefined;
