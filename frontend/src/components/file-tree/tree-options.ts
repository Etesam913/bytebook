import type { FileTreeOptions } from '@pierre/trees';
import { FILE_TREE_ICONS } from './components/icons';
import { FILE_TREE_UNSAFE_CSS } from './styles';

// Shared by the canonical and filtered trees so both index rows the same way.
export const SHARED_TREE_OPTIONS = {
  // Keep every folder as its own row instead of merging single-child chains.
  flattenEmptyDirectories: false,
  stickyFolders: true,
  icons: FILE_TREE_ICONS,
  unsafeCSS: FILE_TREE_UNSAFE_CSS,
  composition: { contextMenu: { triggerMode: 'both' } },
} satisfies Partial<FileTreeOptions>;
