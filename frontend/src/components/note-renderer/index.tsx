import { motion, useAnimationControls } from 'motion/react';
import { FileBan } from '@/icons/file-ban';
import { IMAGE_FILE_EXTENSIONS, VIDEO_FILE_EXTENSIONS } from '@/types';
import { FilePath } from '@utils/path';
import { lazy, Suspense, type ReactNode } from 'react';
import { RouteFallback } from '@components/route-fallback';
import { MediaRenderer } from './media-renderer';
import { NonMarkdownToolbar } from '@components/note-renderer/non-markdown-toolbar';

const NotesEditor = lazy(() =>
  import('@components/editor').then((module) => ({
    default: module.NotesEditor,
  }))
);

export function NoteRenderer({
  filePath,
  canReadFile,
}: {
  filePath: FilePath;
  canReadFile: boolean;
}) {
  const { extension } = filePath;
  const animationControls = useAnimationControls();

  const toolbar = (
    <NonMarkdownToolbar
      animationControls={animationControls}
      filePath={filePath}
    />
  );

  let content: ReactNode;
  if (extension === 'pdf') {
    content = (
      <iframe
        title={filePath.note}
        src={`${filePath.encodedFileUrl}?embed`}
        className="w-full h-full min-w-0 flex-1"
      />
    );
  } else if (extension === 'md') {
    content = (
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <RouteFallback height="1.75rem" width="1.75rem" />
          </div>
        }
      >
        <NotesEditor
          canReadFile={canReadFile}
          filePath={filePath}
          animationControls={animationControls}
        />
      </Suspense>
    );
  } else if (extension && IMAGE_FILE_EXTENSIONS.includes(extension)) {
    content = (
      <>
        {toolbar}
        <MediaRenderer
          key={filePath.fullPath}
          filePath={filePath}
          kind="image"
        />
      </>
    );
  } else if (extension && VIDEO_FILE_EXTENSIONS.includes(extension)) {
    content = (
      <>
        {toolbar}
        <div className="w-full min-h-0 min-w-0 flex-1 flex flex-col items-center justify-center bg-black">
          <MediaRenderer
            key={filePath.fullPath}
            filePath={filePath}
            kind="video"
          />
        </div>
      </>
    );
  } else {
    content = (
      <>
        {toolbar}
        <div className="flex flex-1 flex-col items-center justify-center gap-2">
          <FileBan width="3rem" height="3rem" />
          <h1 className="text-2xl font-bold">
            This file type is not supported.
          </h1>
        </div>
      </>
    );
  }

  return (
    <motion.div
      className="w-full h-full min-h-0 min-w-0 flex flex-1 flex-col"
      animate={animationControls}
    >
      {content}
    </motion.div>
  );
}
