import type { ReactCodeMirrorRef } from '@uiw/react-codemirror';

export type CodeMirrorViewState = {
  ranges: Array<{ anchor: number; head: number }>;
  mainIndex: number;
};

export type CodeMirrorRef = ReactCodeMirrorRef | null;
