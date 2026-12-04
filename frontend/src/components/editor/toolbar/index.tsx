import { useNotePaletteCommands } from '../hooks/palette-commands';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useAtom } from 'jotai/react';
import { type TextFormatType } from 'lexical';
import {
  lazy,
  Suspense,
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { isToolbarDisabledAtom } from '../atoms';
import { SEARCH_NOTE } from '@bindings/util/event-names';
import { useAttachmentsMutation } from '@hooks/attachments';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { useNoteWriteEvent } from '@hooks/note-write';
import { useCreateTableDialog } from '@hooks/table-dialog';
import type { EditorBlockTypes, FloatingDataType, Frontmatter } from '@/types';
import type { FilePath } from '@utils/path';
import { ToolbarButtons } from '@components/buttons/toolbar';
import { Dropdown } from '@components/dropdown';
import { useToolbarEvents } from '../hooks/toolbar';
import {
  blockTypesDropdownItems,
  changeSelectedBlocksType,
} from '../utils/toolbar/toolbar';
import { SettingsDropdown } from './settings-dropdown';

const FloatingMenuPlugin = lazy(() =>
  import('../plugins/floating-menu').then((module) => ({
    default: module.FloatingMenuPlugin,
  }))
);

const NoteFindPanel = lazy(() =>
  import('./note-find-panel/index').then((module) => ({
    default: module.NoteFindPanel,
  }))
);

export function Toolbar({
  filePath,
  floatingData,
  setFloatingData,
  noteContainerRef,
  noteContainerElement,
  frontmatter,
  setFrontmatter,
}: {
  filePath: FilePath;
  floatingData: FloatingDataType;
  setFloatingData: Dispatch<SetStateAction<FloatingDataType>>;
  noteContainerRef: RefObject<HTMLDivElement | null>;
  noteContainerElement: HTMLDivElement | null;
  frontmatter: Frontmatter;
  setFrontmatter: Dispatch<SetStateAction<Frontmatter>>;
}) {
  const [editor] = useLexicalComposerContext();
  const [disabled, setDisabled] = useAtom(isToolbarDisabledAtom);
  const [currentBlockType, setCurrentBlockType] =
    useState<EditorBlockTypes>('paragraph');
  const [currentSelectionFormat, setCurrentSelectionFormat] = useState<
    TextFormatType[]
  >([]);

  const [isNodeSelection, setIsNodeSelection] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [canUndo, setCanUndo] = useState(false);

  const { insertAttachmentsMutation } = useAttachmentsMutation({
    folder: filePath.folder,
    editor,
  });

  const openCreateTableDialog = useCreateTableDialog();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [hasOpenedSearch, setHasOpenedSearch] = useState(false);
  const [hasOpenedFloatingMenu, setHasOpenedFloatingMenu] = useState(false);

  if (isSearchOpen && !hasOpenedSearch) {
    setHasOpenedSearch(true);
  }
  if (floatingData.isOpen && !hasOpenedFloatingMenu) {
    setHasOpenedFloatingMenu(true);
  }
  useCurrentWindowWailsEvent(SEARCH_NOTE, () => {
    setIsSearchOpen((prev) => !prev);
  });
  useNotePaletteCommands({
    filePath,
    frontmatter,
    openFind: () => {
      setIsSearchOpen(true);
      document.getElementById('note-find-input')?.focus();
    },
  });

  useToolbarEvents({
    editor,
    setDisabled,
    setCurrentSelectionFormat,
    setCurrentBlockType,
    setCanUndo,
    setCanRedo,
    setIsNodeSelection,
    setFloatingData,
    noteContainerRef,
    noteFolder: filePath.folder,
  });

  useNoteWriteEvent({ filePath, editor, setFrontmatter });

  const FloatingPlugin =
    noteContainerElement && hasOpenedFloatingMenu
      ? createPortal(
          <Suspense fallback={null}>
            <FloatingMenuPlugin
              floatingData={floatingData}
              setFloatingData={setFloatingData}
              noteContainerRef={noteContainerRef}
            >
              <ToolbarButtons
                canUndo={canUndo}
                canRedo={canRedo}
                variant="floating"
                disabled={disabled}
                isNodeSelection={isNodeSelection}
                currentBlockType={currentBlockType}
                setCurrentBlockType={setCurrentBlockType}
                currentSelectionFormat={currentSelectionFormat}
                setCurrentSelectionFormat={setCurrentSelectionFormat}
              />
            </FloatingMenuPlugin>
          </Suspense>,
          noteContainerElement
        )
      : null;

  return (
    <>
      {FloatingPlugin}
      {hasOpenedSearch && (
        <Suspense fallback={null}>
          <NoteFindPanel
            isSearchOpen={isSearchOpen}
            setIsSearchOpen={setIsSearchOpen}
          />
        </Suspense>
      )}
      <Dropdown
        value={currentBlockType}
        onChange={({ value }) =>
          changeSelectedBlocksType({
            editor,
            newBlockType: value,
            insertAttachmentsMutation,
            openCreateTableDialog,
          })
        }
        items={blockTypesDropdownItems}
        buttonClassName="w-48"
        disabled={disabled}
        disabledTooltipContent="Click note text to format"
        aria-label="Select block type"
        id="block-type-dropdown"
      />
      <ToolbarButtons
        canUndo={canUndo}
        canRedo={canRedo}
        disabled={disabled}
        isNodeSelection={isNodeSelection}
        currentBlockType={currentBlockType}
        setCurrentBlockType={setCurrentBlockType}
        currentSelectionFormat={currentSelectionFormat}
        setCurrentSelectionFormat={setCurrentSelectionFormat}
        variant="toolbar"
      />
      <SettingsDropdown filePath={filePath} frontmatter={frontmatter} />
    </>
  );
}
