import { renderToStaticMarkup } from 'react-dom/server';
import { Folder } from './folder.tsx';
import { FolderOpen } from './folder-open.tsx';
import { Note } from './page.tsx';
import { ImageIcon } from './image.tsx';
import { VideoIcon } from './video.tsx';

export const noteIconMarkup = renderToStaticMarkup(<Note />);
export const folderIconMarkup = renderToStaticMarkup(<Folder />);

export const treeIconSprite = renderToStaticMarkup(
  <svg
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    width="0"
    height="0"
  >
    <symbol id="bytebook-tree-folder" viewBox="0 0 18 18">
      <g style={{ display: 'var(--tree-folder-closed, inline)' }}>
        <Folder width="18px" height="18px" />
      </g>
      <g style={{ display: 'var(--tree-folder-open, none)' }}>
        <FolderOpen width="18px" height="18px" />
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
