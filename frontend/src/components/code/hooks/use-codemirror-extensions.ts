import { useEffect, useState } from 'react';
import { vscodeDark, vscodeLight } from '@uiw/codemirror-theme-vscode';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import {
  bracketMatching,
  defaultHighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import { EditorState, Prec, type Extension } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
  tooltips,
} from '@codemirror/view';
import type { LexicalEditor } from 'lexical';
import type { Languages } from '@/types';
import { getCodemirrorKeymap } from '@utils/codemirror';
import { languageMeta } from '../language-meta';
import {
  getLoadedLanguageExtension,
  loadLanguageExtension,
} from '../language-extensions';

export const STATIC_CODEMIRROR_EXTENSIONS: Extension = [
  highlightSpecialChars(),
  history(),
  drawSelection(),
  dropCursor(),
  EditorState.allowMultipleSelections.of(true),
  indentOnInput(),
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  bracketMatching(),
  rectangularSelection(),
  highlightActiveLine(),
  keymap.of([...defaultKeymap, ...historyKeymap]),
  tooltips({
    parent: document.body,
  }),
  Prec.highest(
    EditorView.domEventHandlers({
      keydown(event) {
        if (event.key === 'Backspace' || event.key === 'Delete') {
          // Keep Lexical from deleting the selected decorator node.
          event.stopPropagation();
        }
        return false;
      },
    })
  ),
];

let vimExtensionPromise: Promise<Extension> | null = null;

function loadVimExtension(): Promise<Extension> {
  if (!vimExtensionPromise) {
    vimExtensionPromise = import('@replit/codemirror-vim').then((m) => m.vim());
  }
  return vimExtensionPromise;
}

export function useCodeMirrorDynamicExtensions({
  language,
  isDarkModeOn,
  isExpanded,
  isInNodeSelection,
  codeBlockShowLineNumbers,
  codeBlockLineWrapping,
  codeBlockVimMode,
  lexicalEditor,
  setSelected,
}: {
  language: Languages;
  isDarkModeOn: boolean;
  isExpanded: boolean;
  isInNodeSelection: boolean;
  codeBlockShowLineNumbers: boolean;
  codeBlockLineWrapping: boolean;
  codeBlockVimMode: boolean;
  lexicalEditor: LexicalEditor;
  setSelected: (selected: boolean) => void;
}): Extension[] {
  const [loadedLanguage, setLoadedLanguage] = useState<{
    language: Languages;
    extension: Extension;
  } | null>(() => {
    // Seed state synchronously when the grammar was preloaded (e.g. markdown paste)
    // so CodeMirror mounts with highlighting immediately without a follow-up dispatch.
    const preloaded = getLoadedLanguageExtension(language);
    return preloaded ? { language, extension: preloaded } : null;
  });
  const [vimExtension, setVimExtension] = useState<Extension | null>(null);

  // Lazily load the CodeMirror grammar for the active language.
  useEffect(() => {
    if (loadedLanguage?.language === language) return;
    const languageExtensionPromise = loadLanguageExtension(language);
    if (!languageExtensionPromise) return;
    let cancelled = false;
    void languageExtensionPromise.then((extension) => {
      if (!cancelled) setLoadedLanguage({ language, extension });
    });
    return () => {
      cancelled = true;
    };
  }, [language, loadedLanguage]);

  // Lazily load Vim keybindings only when Vim mode is enabled.
  useEffect(() => {
    if (!codeBlockVimMode) return;
    let cancelled = false;
    void loadVimExtension().then((ext) => {
      if (!cancelled) setVimExtension(ext);
    });
    return () => {
      cancelled = true;
    };
  }, [codeBlockVimMode]);

  const runCodeKeymap = getCodemirrorKeymap({
    isExpanded,
    lexicalEditor,
    setSelected,
  });

  return [
    isDarkModeOn ? vscodeDark : vscodeLight,
    indentUnit.of(' '.repeat(languageMeta[language].tabSize)),
    ...(codeBlockShowLineNumbers
      ? [lineNumbers(), highlightActiveLineGutter()]
      : []),
    EditorView.contentAttributes.of({
      'aria-label': `${languageMeta[language].label} code editor`,
    }),
    EditorView.editable.of(isInNodeSelection),
    ...(codeBlockLineWrapping ? [EditorView.lineWrapping] : []),
    ...(codeBlockVimMode && vimExtension ? [vimExtension] : []),
    runCodeKeymap,
    ...(loadedLanguage && loadedLanguage.language === language
      ? [loadedLanguage.extension]
      : []),
  ];
}
