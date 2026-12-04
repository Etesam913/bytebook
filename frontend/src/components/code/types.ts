import type { EditorView } from '@codemirror/view';

export type CodeMirrorViewState = {
  ranges: Array<{ anchor: number; head: number }>;
  mainIndex: number;
};

export type CodeMirrorRef = { view: EditorView } | null;
