import { FilePath } from '@utils/path';
import { lazy, Suspense, type ReactNode } from 'react';
import { RouteFallback } from '@components/route-fallback';
import { useSlideAnimationControls } from '@hooks/file-maximize';

const NotesEditor = lazy(() =>
  import('@components/editor').then((module) => ({
    default: module.NotesEditor,
  }))
);

const NonMarkdownView = lazy(() =>
  import('./non-markdown-view').then((module) => ({
    default: module.NonMarkdownView,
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
  const { ref: containerRef, controls: animationControls } =
    useSlideAnimationControls();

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
  } else {
    content = (
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <RouteFallback height="1.75rem" width="1.75rem" />
          </div>
        }
      >
        <NonMarkdownView
          filePath={filePath}
          animationControls={animationControls}
        />
      </Suspense>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-0 min-w-0 flex flex-1 flex-col"
    >
      {content}
    </div>
  );
}
