import type { SidebarPanelKey } from '@utils/sidebar-panels';
import type { ComponentType, Dispatch, ReactNode, SetStateAction } from 'react';
import {
  AppearanceProjectSettingsJson,
  CodeProjectSettingsJson,
  ProjectSettingsJson,
} from '@bindings/config/models';
import { RangeSelection } from 'lexical';
import type { HeadingTagType } from '@lexical/rich-text';

// Supported image file extensions that can be displayed as inline attachments in notes.
export const IMAGE_FILE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];

// Supported video file extensions that can be embedded as inline attachments in notes.
export const VIDEO_FILE_EXTENSIONS = ['mov', 'mp4', 'm4v', 'webm'];

export type EditorBlockTypes =
  | HeadingTagType
  | 'paragraph'
  | 'quote'
  | 'ol'
  | 'ul'
  | 'check'
  | 'table'
  | 'code-block'
  | undefined;
export type EditorBlockAction =
  | Exclude<EditorBlockTypes, undefined | 'code-block'>
  | 'attachment';

// Icons draw in currentColor, so callers only size and position them.
export type IconProps = {
  width?: string | number;
  height?: string | number;
  className?: string;
  strokeWidth?: number;
};

export type DropdownItem<Value extends string = string> = {
  value: Value;
  label: ReactNode;
  onChange?: () => void;
};

type FloatingDataTypeBase<
  T extends null | 'link' | 'link-preview' | 'text-format',
> = {
  isOpen: boolean;
  top: number;
  left: number;
  type: T;
  previousUrl?: string | undefined;
  linkNodeKey?: string | undefined;
  previousSelection: T extends 'link' ? RangeSelection | null : null;
};

export type FloatingDataType =
  | FloatingDataTypeBase<'link'>
  | FloatingDataTypeBase<'link-preview'>
  | FloatingDataTypeBase<'text-format'>
  | FloatingDataTypeBase<null>;

export type DialogDataType = {
  isOpen: boolean;
  title: string;
  children: ((errorText: string, isPending: boolean) => ReactNode) | null;
  dialogClassName?: string;
  onSubmit:
    | ((
        formData: FormData,
        setErrorText: Dispatch<SetStateAction<string>>
      ) => Promise<boolean>)
    | null;
  onClose?: () => void;
  isPending: boolean;
};

export type BackendQueryDataType = {
  isLoading: boolean;
  message: string;
};

export type SidebarVisibility = {
  hidePinned: boolean;
  hideRecent: boolean;
  hideTags: boolean;
  hideSavedSearches: boolean;
};

type AppearanceSettings = Omit<
  AppearanceProjectSettingsJson,
  'theme' | 'noteWidth' | 'sidebarVisibility' | 'sidebarOrder'
> & {
  theme: 'light' | 'dark' | 'system';
  noteWidth: 'fullWidth' | 'readability';
  editorFontSize: number;
  editorLineHeight: number;
  showEmptyLinePlaceholder: boolean;
  showTableOfContentsByDefault: boolean;
  sidebarVisibility: SidebarVisibility;
  sidebarOrder: SidebarPanelKey[];
};

type CodeSettings = Omit<
  CodeProjectSettingsJson,
  'codeBlockDefaultLanguage'
> & {
  codeBlockDefaultLanguage: Languages;
};

export type ProjectSettings = Omit<
  ProjectSettingsJson,
  'pinnedNotes' | 'appearance' | 'code'
> & {
  pinnedNotes: Set<string>;
  appearance: AppearanceSettings;
  code: CodeSettings;
};

export type ContextMenuData = {
  isShowing: boolean;
  items: DropdownItem[];
  x: number;
  y: number;
  targetId: string | null;
  selectionCount?: number;
};

// Enum-like constant mapping language display keys to their canonical string values used throughout the app.
export const LANGUAGES = {
  PYTHON: 'python',
  GO: 'go',
  JAVASCRIPT: 'javascript',
  JAVA: 'java',
  TEXT: 'text',
} as const;

export type Languages = (typeof LANGUAGES)[keyof typeof LANGUAGES];
// Set membership validates strings arriving from persisted settings and Markdown.
export const allLanguagesSet: ReadonlySet<string> = new Set(
  Object.values(LANGUAGES)
);

export function isLanguage(value: unknown): value is Languages {
  return typeof value === 'string' && allLanguagesSet.has(value);
}

export type RawFrontmatter = Partial<Record<string, string | string[]>>;

export type Frontmatter = {
  folder?: string;
  note?: string;
  lastUpdated?: string;
  createdDate?: string;
  tags?: string[];
  showTableOfContents?: string;
  pinnedNote?: string;
  // Allow additional properties for extensibility
} & RawFrontmatter;

export type SidebarContentType = 'pinned-note' | 'tag' | 'saved-search';

export type TrashRestoreInfo =
  import('@bindings/notes/trash/models').TrashRestoreInfo;

export type SidebarReorderOptions = {
  visibleOrder: SidebarPanelKey[];
  isSaving: boolean;
  layoutVersion: number;
  onPrepareReorder: () => void;
  onReorderEnd: () => void;
  onMovePanel: (key: SidebarPanelKey, direction: number) => void;
};

export type NotePaletteCommand = {
  id:
    | 'open-in-new-window'
    | 'find-in-note'
    | 'rename-note'
    | 'edit-tags'
    | 'pin-note'
    | 'unpin-note'
    | 'show-table-of-contents'
    | 'hide-table-of-contents'
    | 'reveal-in-finder';
  label: string;
  icon: ComponentType<IconProps>;
  keywords: string;
  shortcut?: string;
};

export type PaletteItem = {
  isDisabled?: boolean;
  id: string;
  label: string;
  description: string;
  excerpt?: string | undefined;
  action:
    | { kind: 'open-path'; path: import('@utils/path').FileOrFolderPath }
    | { kind: 'command'; icon: ComponentType<IconProps>; run: () => void };
};
