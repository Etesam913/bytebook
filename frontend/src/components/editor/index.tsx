import { useNoteMarkdownQuery } from '@hooks/note-markdown';
import { RouteFallback } from '@components/route-fallback';
import { navigate } from 'wouter/use-browser-location';
import { routeUrls } from '@utils/routes';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import type { LegacyAnimationControls } from 'motion/react';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { LexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef, useState } from 'react';
import { useDebouncedCallback } from '@hooks/debounce';
import {
  draggableBlockElementAtom,
  draggedGhostElementAtom,
  noteContainerRefAtom,
} from './atoms';
import { isFileMaximizedAtom } from '@/atoms';
import type { FloatingDataType, Frontmatter } from '@/types';
import { isTableOfContentsVisible } from '@utils/project-settings';
import { cn } from '@utils/string-formatting';
import { BottomBar } from './bottom-bar';
import { createNoteComposer } from './editor-config';
import { NoteTitle } from './note-title';
import { AutosaveFlush } from './plugins/autosave-flush';
import { CodePlugin } from './plugins/code';
import { ComponentPickerMenuPlugin } from './plugins/component-picker';
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { DraggableBlockPlugin } from './plugins/draggable-block';
import { EmptyLinePlaceholderPlugin } from './plugins/empty-line-placeholder';
import { FilesPlugin } from './plugins/file';
import { FilePickerMenuPlugin } from './plugins/file-picker';
import { FocusPlugin } from './plugins/focus';
import { LinkedMentions } from './linked-mentions';
import { Tags } from './tags';
import { AutoLinkPlugin } from '@lexical/react/LexicalAutoLinkPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { LinkClickPlugin } from './plugins/link-click';
import { LINK_MATCHERS } from './utils/link';
import { SavePlugin } from './plugins/save';
import { TableOfContentsPlugin } from './plugins/table-of-contents';
import { Toolbar } from './toolbar';
import { getTransformers } from './transformers';
import { noteHandleChange } from './utils/note-commands.ts';
import { useAutoScrollDuringDrag } from '@hooks/draggable';
import { useNoteIntersectionObserver } from './hooks/intersection-observer';
import { FilePath } from '@utils/path';
import type { PlaceholderLineData } from './types';
import { TableHoverActionsPlugin } from './plugins/table/table-hover-actions';
import { TableActionMenuPlugin } from './plugins/table/table-actions-menu';

const LARGE_NOTE_THRESHOLD_BYTES = 512 * 1024;
const AUTOSAVE_DELAY_MS = 150;
const LARGE_NOTE_AUTOSAVE_DELAY_MS = 600;

export function NotesEditor({
  filePath,
  animationControls,
}: {
  filePath: FilePath;
  animationControls: LegacyAnimationControls;
}) {
  const query = useNoteMarkdownQuery(filePath);
  useEffect(() => {
    if (query.isError) navigate(routeUrls.notFoundFallback());
  }, [query.isError]);

  if (query.data === undefined || !query.isFetchedAfterMount || query.isError) {
    return <RouteFallback height="1.75rem" width="1.75rem" />;
  }
  return (
    <LoadedNotesEditor
      filePath={filePath}
      animationControls={animationControls}
      markdown={query.data}
    />
  );
}

function LoadedNotesEditor({
  filePath,
  animationControls,
  markdown,
}: {
  filePath: FilePath;
  animationControls: LegacyAnimationControls;
  markdown: string;
}) {
  const projectSettings = useProjectSettingsQuery().data;
  const setNoteContainerRef = useSetAtom(noteContainerRefAtom);
  // UTF-8 uses at least one byte per UTF-16 code unit. Skip encoding notes already over the limit.
  const isLargeNote =
    markdown.length >= LARGE_NOTE_THRESHOLD_BYTES ||
    new Blob([markdown]).size >= LARGE_NOTE_THRESHOLD_BYTES;
  // Coalesce typing pauses before sending multi-chunk saves to the desktop bridge.
  const autosave = useDebouncedCallback(
    noteHandleChange,
    isLargeNote ? LARGE_NOTE_AUTOSAVE_DELAY_MS : AUTOSAVE_DELAY_MS
  );

  const [composer] = useState(createNoteComposer);
  const noteContainerRef = useRef<HTMLDivElement | null>(null);
  const [editorAnchorElem, setEditorAnchorElem] = useState<HTMLElement | null>(
    null
  );
  const [isFileMaximized, setIsFileMaximized] = useAtom(isFileMaximizedAtom);
  const [frontmatter, setFrontmatter] = useState<Frontmatter>({});

  const draggedGhostElement = useAtomValue(draggedGhostElementAtom);
  // Overflow container ref is used to handle the auto-scroll during drag
  const overflowContainerRef = useRef<HTMLDivElement | null>(null);
  useAutoScrollDuringDrag(overflowContainerRef, { threshold: 80, speed: 20 });
  const setDraggableBlockElement = useSetAtom(draggableBlockElementAtom);
  const [floatingData, setFloatingData] = useState<FloatingDataType>({
    isOpen: false,
    left: 0,
    top: 0,
    type: null,
    previousSelection: null,
  });
  const [placeholderLineData, setPlaceholderLineData] =
    useState<PlaceholderLineData>({
      show: false,
      position: { top: 0, left: 0 },
      parentKey: null,
    });

  const folder = filePath.folder;
  useEffect(() => {
    setNoteContainerRef(noteContainerRef);
    return () => setNoteContainerRef(null);
  }, [setNoteContainerRef]);
  useNoteIntersectionObserver(noteContainerRef);

  return (
    <LexicalComposerContext value={composer}>
      <div className="flex h-full min-h-0 flex-col">
        <Toolbar
          markdown={markdown}
          overflowContainerRef={overflowContainerRef}
          noteContainerRef={noteContainerRef}
          animationControls={animationControls}
          filePath={filePath}
          floatingData={floatingData}
          setFloatingData={setFloatingData}
          frontmatter={frontmatter}
          setFrontmatter={setFrontmatter}
          setPlaceholderLineData={setPlaceholderLineData}
        />
        <div
          ref={overflowContainerRef}
          id="note-editor-pane"
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-none flex flex-col @container"
        >
          <div
            style={{
              scrollbarGutter: 'stable',
            }}
            className={cn(
              'py-6 pl-10 pr-6 @md:px-10 @lg:px-14 flex flex-col w-full min-w-72 flex-1',
              projectSettings.appearance.noteWidth === 'readability' &&
                'max-w-225 mx-auto'
            )}
          >
            <div
              ref={(node) => {
                noteContainerRef.current = node;
                setEditorAnchorElem(node);
              }}
              id="note-container"
              data-file-drop-target
              className="relative flex flex-col w-full flex-1"
              style={{
                fontFamily:
                  projectSettings.appearance.editorFontFamily ||
                  'var(--editor-default-font-family)',
              }}
            >
              <NoteTitle filePath={filePath} />
              <ComponentPickerMenuPlugin folder={folder} />
              <FilePickerMenuPlugin />
              <EmptyLinePlaceholderPlugin
                noteContainerRef={noteContainerRef}
                placeholderLineData={placeholderLineData}
                setPlaceholderLineData={setPlaceholderLineData}
              />
              <HorizontalRulePlugin />
              <TableOfContentsPlugin
                isVisible={isTableOfContentsVisible({
                  frontmatter,
                  projectSettings,
                })}
              />

              <RichTextPlugin
                placeholder={null}
                contentEditable={
                  <div className="flex-1">
                    <ContentEditable
                      onContextMenu={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && isFileMaximized) {
                          setIsFileMaximized(false);
                        }
                        setDraggableBlockElement(null);
                      }}
                      id="content-editable-editor"
                      className="editor-content min-h-full"
                      spellCheck
                      autoCorrect="on"
                      onClick={(e) => {
                        // Clicks should not propagate to the editor when something is being dragged
                        if (draggedGhostElement) {
                          e.stopPropagation();
                        }
                      }}
                    />
                  </div>
                }
                ErrorBoundary={LexicalErrorBoundary}
              />
              <OnChangePlugin
                ignoreSelectionChange
                onChange={(_, editor, tags) => autosave(editor, tags)}
              />
              <AutosaveFlush autosave={autosave} filePath={filePath} />
              <MarkdownShortcutPlugin transformers={getTransformers(folder)} />
              <ListPlugin />
              <LinkPlugin />
              <CheckListPlugin />
              <TabIndentationPlugin />
              <HistoryPlugin />
              <TablePlugin hasHorizontalScroll />
              <TableActionMenuPlugin
                anchorElem={editorAnchorElem ?? document.body}
              />
              <TableHoverActionsPlugin
                anchorElem={editorAnchorElem ?? document.body}
              />
              <SavePlugin filePath={filePath} setFrontmatter={setFrontmatter} />
              <FilesPlugin />
              <CodePlugin />
              <DraggableBlockPlugin
                overflowContainerRef={overflowContainerRef}
                filePath={filePath}
              />
              <FocusPlugin />
              <AutoLinkPlugin matchers={LINK_MATCHERS} />
              <LinkClickPlugin />
            </div>
            <Tags filePath={filePath} />
            <LinkedMentions filePath={filePath} />
          </div>
        </div>
        <BottomBar frontmatter={frontmatter} filePath={filePath} />
      </div>
    </LexicalComposerContext>
  );
}
