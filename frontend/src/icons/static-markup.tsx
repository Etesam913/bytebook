import type { CSSProperties } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Folder } from './folder.tsx';
import { Note } from './page.tsx';
import { ImageIcon } from './image.tsx';
import { VideoIcon } from './video.tsx';

export const noteIconMarkup = renderToStaticMarkup(<Note />);
export const folderIconMarkup = renderToStaticMarkup(<Folder />);

// Each row sets --tree-folder-open (0 closed, 1 open); the front flap shrinks
// and leans to reveal the back. Geometry is CSS so it can transition per row.
const TREE_FOLDER_OPEN = 'var(--tree-folder-open, 0)';
const TREE_FOLDER_FLAP_STYLE: CSSProperties = {
  x: `calc(1.75px + ${TREE_FOLDER_OPEN} * 1px)`,
  y: `calc(5.75px + ${TREE_FOLDER_OPEN} * 2.75px)`,
  width: `calc(14.5px - ${TREE_FOLDER_OPEN} * 1.5px)`,
  height: `calc(9.5px - ${TREE_FOLDER_OPEN} * 2.75px)`,
  transform: `skewX(calc(${TREE_FOLDER_OPEN} * -15deg))`,
  transformOrigin: '0 15.25px',
  transitionProperty: 'x, y, width, height, transform',
  transitionDuration: 'var(--tree-folder-flap-duration, 0s)',
  transitionTimingFunction: 'ease-out',
};

export const treeIconSprite = renderToStaticMarkup(
  <svg
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    width="0"
    height="0"
  >
    <symbol id="bytebook-tree-folder" viewBox="0 0 18 18">
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      >
        <path d="M4.5,15.25h-.75c-1.105,0-2-.895-2-2V3.75c0-.552,.448-1,1-1h3.797c.288,0,.563,.125,.753,.342l2.325,2.658h4.625c1.105,0,2,.895,2,2v.75" />
        <rect rx="2" ry="2" style={TREE_FOLDER_FLAP_STYLE} />
      </g>
    </symbol>
    <symbol id="bytebook-tree-file" viewBox="0 0 18 18">
      <Note width="18px" height="18px" />
    </symbol>
    <symbol id="bytebook-tree-image" viewBox="0 0 18 18">
      <ImageIcon width="18px" height="18px" />
    </symbol>
    <symbol id="bytebook-tree-video" viewBox="0 0 18 18">
      <VideoIcon width="18px" height="18px" />
    </symbol>
  </svg>
);
