import { useNoteWriteEvent } from '@hooks/note-write';
import { useNoteMarkdownQuery } from '@hooks/note-markdown';
import { RouteFallback } from '@components/route-fallback';
import { navigate } from 'wouter/use-browser-location';
import { ROUTE_PATTERNS } from '@utils/routes';
import { useProjectSettingsQuery } from '@hooks/project-settings';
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
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDebouncedCallback } from '@hooks/debounce';
import {
  draggableBlockElementAtom,
  noteContainerRefAtom,
  previousMarkdownAtom,
} from './atoms';
import {
  draggedGhostElementAtom,
  isFileMaximizedAtom,
  isFullscreenAtom,
} from '@/atoms';
import type { FloatingDataType, Frontmatter } from '@/types';
import { isTableOfContentsVisible } from '@utils/project-settings';
import { cn } from '@utils/string-formatting';
import { BottomBar } from './bottom-bar';
import { createNoteComposer } from './editor-config';
import { CONTENT_EDITABLE_ID } from './utils/drag/constants';
import { CLOSED_FLOATING_DATA } from './utils/toolbar/toolbar';
import { NoteTitle } from './note-title';
import { AutosaveFlush } from './plugins/autosave-flush';
import { CodePlugin } from './plugins/code';
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { DraggableBlockPlugin } from './plugins/draggable-block';
import { EmptyLinePlaceholderPlugin } from './plugins/empty-line-placeholder';
import { FilesPlugin } from './plugins/file';
import { LinkedMentions } from './linked-mentions';
import { Tags } from './tags';
import { AutoLinkPlugin } from '@lexical/react/LexicalAutoLinkPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { LinkClickPlugin } from './plugins/link-click';
import { LINK_MATCHERS } from './utils/link';
import { SavePlugin } from './plugins/save';
import { Toolbar } from './toolbar';
import { MaximizeNoteButton } from '@components/buttons/maximize-note';
import {
  useToggleSidebarEvent,
  type SlideAnimationControls,
} from '@hooks/file-maximize';
import { getTransformers } from './transformers';
import { parseFrontMatter } from './utils/markdown/note-metadata';
import { noteHandleChange } from './utils/note-commands.ts';
import { useAutoScrollDuringDrag } from '@hooks/draggable';
import { useObserveNoteContainer } from './hooks/intersection-observer';
import { FilePath } from '@utils/path';
import { LazyTableUIPlugins } from './plugins/table/lazy-table-ui-plugins';

const TableOfContentsPlugin = lazy(() =>
  import('./plugins/table-of-contents').then((module) => ({
    default: module.TableOfContentsPlugin,
  }))
);

function loadComponentPickerPlugin() {
  return import('./plugins/component-picker').then((module) => ({
    default: module.ComponentPickerMenuPlugin,
  }));
}

function loadFilePickerPlugin() {
  return import('./plugins/file-picker').then((module) => ({
    default: module.FilePickerMenuPlugin,
  }));
}

const ComponentPickerMenuPlugin = lazy(loadComponentPickerPlugin);
const FilePickerMenuPlugin = lazy(loadFilePickerPlugin);

const LARGE_NOTE_THRESHOLD_BYTES = 512 * 1024;
const AUTOSAVE_DELAY_MS = 150;
const LARGE_NOTE_AUTOSAVE_DELAY_MS = 600;

export function NotesEditor({
  canReadFile,
  filePath,
  animationControls,
}: {
  canReadFile: boolean;
  filePath: FilePath;
  animationControls: SlideAnimationControls;
}) {
  const [openNote, setOpenNote] = useState<{
    filePath: FilePath;
    markdown: string;
  } | null>(null);
  const isSwitching = openNote?.filePath.fullPath !== filePath.fullPath;
  const shouldLoad = isSwitching && canReadFile;
  const query = useNoteMarkdownQuery(filePath, shouldLoad);

  const [toolbarElement, setToolbarElement] = useState<HTMLDivElement | null>(
    null
  );
  const isFileMaximized = useAtomValue(isFileMaximizedAtom);
  const isFullscreen = useAtomValue(isFullscreenAtom);
  useToggleSidebarEvent(animationControls);

  useEffect(() => {
    if (shouldLoad && query.isError)
      navigate(ROUTE_PATTERNS.NOT_FOUND_FALLBACK, { replace: true });
  }, [shouldLoad, query.isError]);

  // Keep the live editor if navigation returns to it before another note opens.
  if (shouldLoad && query.isSuccess && query.isFetchedAfterMount) {
    setOpenNote({ filePath, markdown: query.data });
  }

  return (
    <div className="flex h-full min-h-0 flex-col" aria-busy={isSwitching}>
      <div
        role="region"
        aria-label="Note toolbar"
        className={cn(
          'ml-[-4px] flex h-(--app-header-height) shrink-0 items-center gap-1.5 border-b border-b-zinc-200 px-2 dark:border-b-zinc-700',
          isFileMaximized && !isFullscreen && 'pl-[100px]'
        )}
      >
        <MaximizeNoteButton animationControls={animationControls} />
        <div className="contents" inert={isSwitching} ref={setToolbarElement} />
      </div>
      {openNote && toolbarElement ? (
        <div className="flex min-h-0 flex-1 flex-col" inert={isSwitching}>
          <LoadedNotesEditor
            key={openNote.filePath.fullPath}
            filePath={openNote.filePath}
            markdown={openNote.markdown}
            toolbarElement={toolbarElement}
          />
        </div>
      ) : (
        <RouteFallback height="1.75rem" width="1.75rem" />
      )}
    </div>
  );
}

function LoadedNotesEditor({
  filePath,
  markdown,
  toolbarElement,
}: {
  filePath: FilePath;
  markdown: string;
  toolbarElement: HTMLDivElement;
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

  const [{ composer, initialFrontmatter }] = useState(() => {
    const { content, frontMatter } = parseFrontMatter(markdown);
    return {
      composer: createNoteComposer(content, filePath.folder),
      initialFrontmatter: frontMatter,
    };
  });

  const setPreviousMarkdown = useSetAtom(previousMarkdownAtom);
  useEffect(() => {
    setPreviousMarkdown({ markdown });
  }, [markdown, setPreviousMarkdown]);

  const noteContainerRef = useRef<HTMLDivElement | null>(null);
  const [noteContainerElement, setNoteContainerElement] =
    useState<HTMLDivElement | null>(null);
  const observeNoteContainer = useObserveNoteContainer();
  const [hasFocusedEditor, setHasFocusedEditor] = useState(false);
  const [isFileMaximized, setIsFileMaximized] = useAtom(isFileMaximizedAtom);
  const [frontmatter, setFrontmatter] =
    useState<Frontmatter>(initialFrontmatter);

  useNoteWriteEvent({
    filePath,
    editor: composer[0],
    setFrontmatter,
    flushAutosave: autosave.flush,
  });

  const draggedGhostElement = useAtomValue(draggedGhostElementAtom);
  // Overflow container ref is used to handle the auto-scroll during drag
  const overflowContainerRef = useRef<HTMLDivElement | null>(null);
  useAutoScrollDuringDrag(overflowContainerRef, { threshold: 80, speed: 20 });
  const setDraggableBlockElement = useSetAtom(draggableBlockElementAtom);
  const [floatingData, setFloatingData] =
    useState<FloatingDataType>(CLOSED_FLOATING_DATA);

  const folder = filePath.folder;
  useEffect(() => {
    setNoteContainerRef(noteContainerRef);
    return () => setNoteContainerRef(null);
  }, [setNoteContainerRef]);

  return (
    <LexicalComposerContext value={composer}>
      {createPortal(
        <Toolbar
          noteContainerRef={noteContainerRef}
          noteContainerElement={noteContainerElement}
          filePath={filePath}
          floatingData={floatingData}
          setFloatingData={setFloatingData}
          frontmatter={frontmatter}
        />,
        toolbarElement
      )}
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
              if (!node) return;
              noteContainerRef.current = node;
              setNoteContainerElement(node);
              const stopObserving = observeNoteContainer(node);

              return () => {
                stopObserving();
                noteContainerRef.current = null;
                setNoteContainerElement(null);
              };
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
            {hasFocusedEditor && (
              <Suspense fallback={null}>
                <ComponentPickerMenuPlugin folder={folder} />
                <FilePickerMenuPlugin />
              </Suspense>
            )}
            <EmptyLinePlaceholderPlugin
              noteContainerElement={noteContainerElement}
            />
            <HorizontalRulePlugin />
            {isTableOfContentsVisible({
              frontmatter,
              projectSettings,
            }) && (
              <Suspense fallback={null}>
                <TableOfContentsPlugin isVisible />
              </Suspense>
            )}

            <RichTextPlugin
              placeholder={null}
              contentEditable={
                <div className="flex-1">
                  <ContentEditable
                    aria-label="Note content"
                    onPointerEnter={() => {
                      void loadComponentPickerPlugin();
                      void loadFilePickerPlugin();
                    }}
                    onFocus={() => setHasFocusedEditor(true)}
                    onContextMenu={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && isFileMaximized) {
                        setIsFileMaximized(false);
                      }
                      setDraggableBlockElement(null);
                    }}
                    id={CONTENT_EDITABLE_ID}
                    className="editor-content min-h-full"
                    spellCheck={projectSettings.appearance.editorSpellCheck}
                    autoCorrect={
                      projectSettings.appearance.editorAutoCorrect
                        ? 'on'
                        : 'off'
                    }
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
            <LazyTableUIPlugins
              anchorElem={noteContainerElement ?? document.body}
            />
            <SavePlugin filePath={filePath} setFrontmatter={setFrontmatter} />
            <FilesPlugin />
            <CodePlugin />
            <DraggableBlockPlugin
              overflowContainerRef={overflowContainerRef}
              filePath={filePath}
              noteContainerElement={noteContainerElement}
            />
            <AutoLinkPlugin matchers={LINK_MATCHERS} />
            <LinkClickPlugin />
          </div>
          <Tags filePath={filePath} />
          <LinkedMentions filePath={filePath} />
        </div>
      </div>
      <BottomBar frontmatter={frontmatter} filePath={filePath} />
    </LexicalComposerContext>
  );
}
