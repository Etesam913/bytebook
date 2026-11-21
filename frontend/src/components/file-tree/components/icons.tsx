import type { FileTreeIconConfig } from '@pierre/trees';
import { treeIconSprite } from '@/icons/static-markup';
import { IMAGE_FILE_EXTENSIONS, VIDEO_FILE_EXTENSIONS } from '@/types';

// Pierre renders SVG symbols inside its shadow root, so reuse the app icons
// as markup and inherit the folder state from each row through CSS variables.
export const FILE_TREE_ICONS: FileTreeIconConfig = {
  set: 'none',
  colored: false,
  spriteSheet: treeIconSprite,
  byFileExtension: Object.fromEntries<{ name: string; viewBox: string }>([
    ...IMAGE_FILE_EXTENSIONS.map(
      (extension) =>
        [
          extension,
          { name: 'bytebook-tree-image', viewBox: '0 0 18 18' },
        ] as const
    ),
    ...VIDEO_FILE_EXTENSIONS.map(
      (extension) =>
        [
          extension,
          { name: 'bytebook-tree-video', viewBox: '0 0 18 18' },
        ] as const
    ),
  ]),
  remap: {
    'file-tree-icon-chevron': {
      name: 'bytebook-tree-folder',
      viewBox: '0 0 18 18',
    },
    'file-tree-icon-file': {
      name: 'bytebook-tree-file',
      viewBox: '0 0 18 18',
    },
  },
};
