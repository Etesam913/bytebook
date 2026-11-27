import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { REDO_COMMAND, type TextFormatType, UNDO_COMMAND } from 'lexical';
import {
  type Dispatch,
  type ReactElement,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Button } from 'react-aria-components/Button';
import { ToggleButton } from 'react-aria-components/ToggleButton';
import { Toolbar } from 'react-aria-components/Toolbar';
import { ListCheckbox } from '@/icons/list-checkbox';
import { OrderedList } from '@/icons/ordered-list';
import { Redo } from '@/icons/redo';
import { TextBold } from '@/icons/text-bold';
import { TextItalic } from '@/icons/text-italic';
import { TextStrikethrough } from '@/icons/text-strikethrough';
import { Undo } from '@/icons/undo';
import { UnorderedList } from '@/icons/unordered-list';
import type { EditorBlockTypes } from '@/types';
import { cn } from '@utils/string-formatting';
import {
  handleToolbarBlockElementClick,
  handleToolbarTextFormattingClick,
} from '@components/editor/utils/toolbar/toolbar';
import { Link } from '@/icons/link';
import { OPEN_LINK_EDITOR_COMMAND } from '@components/editor/nodes/link';
import { Tooltip } from '@components/tooltip';

const DISABLED_FORMATTING_MESSAGE = 'Click inside note text to format';

const buttonClasses =
  'p-1.5 rounded-md relative z-10 outline-none focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-650 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent-color) hover:bg-zinc-100 dark:hover:bg-zinc-650 aria-disabled:opacity-50 aria-disabled:cursor-not-allowed bg-transparent border-0';

type ToggleItem = {
  icon: ReactNode;
  key: TextFormatType | 'ul' | 'ol' | 'check';
  tooltip: string;
  shortcut?: string;
  isSelected: boolean;
  onToggle: () => void;
};

type ActionItem = {
  icon: ReactNode;
  key: string;
  tooltip: string;
  shortcut?: string;
  onPress: () => void;
  isDisabled?: boolean;
};

export function ToolbarButtons({
  canUndo,
  canRedo,
  isNodeSelection,
  disabled,
  currentBlockType,
  setCurrentBlockType,
  currentSelectionFormat,
  setCurrentSelectionFormat,
  variant,
}: {
  canUndo: boolean;
  canRedo: boolean;
  isNodeSelection: boolean;
  disabled: boolean;
  currentBlockType: EditorBlockTypes;
  setCurrentBlockType: Dispatch<SetStateAction<EditorBlockTypes>>;
  currentSelectionFormat: TextFormatType[];
  setCurrentSelectionFormat: Dispatch<SetStateAction<TextFormatType[]>>;
  // 'toolbar' adds undo/redo; 'floating' adds the link action.
  variant: 'toolbar' | 'floating';
}) {
  const [editor] = useLexicalComposerContext();

  const undoRedoActions: ActionItem[] = [
    {
      icon: <Undo />,
      key: 'undo',
      tooltip: 'Undo',
      shortcut: '⌘Z',
      onPress: () => editor.dispatchCommand(UNDO_COMMAND, undefined),
      isDisabled: !canUndo || isNodeSelection,
    },
    {
      icon: <Redo />,
      key: 'redo',
      tooltip: 'Redo',
      shortcut: '⌘⇧Z',
      onPress: () => editor.dispatchCommand(REDO_COMMAND, undefined),
      isDisabled: !canRedo || isNodeSelection,
    },
  ];

  const textFormatItems: ToggleItem[] = (
    [
      { icon: <TextBold />, key: 'bold', tooltip: 'Bold', shortcut: '⌘B' },
      {
        icon: <TextItalic />,
        key: 'italic',
        tooltip: 'Italic',
        shortcut: '⌘I',
      },
      {
        icon: <TextStrikethrough />,
        key: 'strikethrough',
        tooltip: 'Strikethrough',
        shortcut: '⌘⇧X',
      },
    ] as const satisfies readonly {
      icon: ReactNode;
      key: TextFormatType;
      tooltip: string;
      shortcut: string;
    }[]
  ).map(({ icon, key, tooltip, shortcut }) => ({
    icon,
    key,
    tooltip,
    shortcut,
    isSelected: currentSelectionFormat.includes(key),
    onToggle: () =>
      handleToolbarTextFormattingClick({
        editor,
        currentSelectionFormat,
        setCurrentSelectionFormat,
        textFormat: key,
      }),
  }));

  const blockTypeItems: ToggleItem[] = (
    [
      { icon: <UnorderedList />, key: 'ul', tooltip: 'Bullet List' },
      { icon: <OrderedList />, key: 'ol', tooltip: 'Numbered List' },
      { icon: <ListCheckbox />, key: 'check', tooltip: 'Checklist' },
    ] as const
  ).map(({ icon, key, tooltip }) => ({
    icon,
    key,
    tooltip,
    isSelected: key === currentBlockType,
    onToggle: () =>
      handleToolbarBlockElementClick({
        editor,
        block: key,
        currentBlockType,
        setCurrentBlockType,
      }),
  }));

  const linkAction: ActionItem = {
    icon: <Link />,
    key: 'link',
    tooltip: 'Insert Link',
    shortcut: '⌘K',
    onPress: () => {
      editor.dispatchCommand(OPEN_LINK_EDITOR_COMMAND, undefined);
    },
  };

  // Tooltip and aria-label are the same for action and toggle buttons.
  // Buttons use aria-disabled (not isDisabled) so they stay focusable and the tooltip explains why.
  function renderWithTooltip({
    item,
    renderButton,
  }: {
    item: { key: string; tooltip: string; shortcut?: string };
    renderButton: (ariaLabel: string) => ReactElement;
  }) {
    const { key, tooltip, shortcut } = item;

    return (
      <Tooltip
        key={key}
        content={
          disabled ? `${tooltip} — ${DISABLED_FORMATTING_MESSAGE}` : tooltip
        }
        shortcut={shortcut}
        delay={{ open: 450 }}
      >
        {renderButton(shortcut ? `${tooltip} (${shortcut})` : tooltip)}
      </Tooltip>
    );
  }

  function renderAction(item: ActionItem) {
    const isDisabled = disabled || (item.isDisabled ?? false);

    return renderWithTooltip({
      item,
      renderButton: (ariaLabel) => (
        <Button
          onPress={() => {
            if (!isDisabled) item.onPress();
          }}
          aria-disabled={isDisabled}
          aria-label={ariaLabel}
          className={buttonClasses}
        >
          {item.icon}
        </Button>
      ),
    });
  }

  function renderToggle(item: ToggleItem) {
    return renderWithTooltip({
      item,
      renderButton: (ariaLabel) => (
        <ToggleButton
          isSelected={item.isSelected && !disabled}
          onChange={() => {
            if (!disabled) item.onToggle();
          }}
          aria-disabled={disabled}
          aria-label={ariaLabel}
          className={({ isSelected }) =>
            cn(buttonClasses, isSelected && 'button-invert')
          }
        >
          {item.icon}
        </ToggleButton>
      ),
    });
  }

  return (
    <Toolbar
      aria-label="Editor formatting"
      className="flex overflow-hidden items-center gap-[0.15rem]"
    >
      {variant === 'toolbar' && undoRedoActions.map(renderAction)}
      {textFormatItems.map(renderToggle)}
      {blockTypeItems.map(renderToggle)}
      {variant === 'floating' && renderAction(linkAction)}
    </Toolbar>
  );
}
