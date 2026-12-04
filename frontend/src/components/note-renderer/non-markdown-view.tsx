import type { SlideAnimationControls } from '@hooks/file-maximize';
import { AppMotionProvider } from '@components/motion-provider';
import { FileBan } from '@/icons/file-ban';
import { IMAGE_FILE_EXTENSIONS, VIDEO_FILE_EXTENSIONS } from '@/types';
import { FilePath } from '@utils/path';
import { MediaRenderer } from './media-renderer';
import { NonMarkdownToolbar } from './non-markdown-toolbar';

export function NonMarkdownView({
  filePath,
  animationControls,
}: {
  filePath: FilePath;
  animationControls: SlideAnimationControls;
}) {
  const { extension } = filePath;
  const toolbar = (
    <NonMarkdownToolbar
      animationControls={animationControls}
      filePath={filePath}
    />
  );

  if (extension && IMAGE_FILE_EXTENSIONS.includes(extension)) {
    return (
      <AppMotionProvider>
        {toolbar}
        <MediaRenderer
          key={filePath.fullPath}
          filePath={filePath}
          kind="image"
        />
      </AppMotionProvider>
    );
  }

  if (extension && VIDEO_FILE_EXTENSIONS.includes(extension)) {
    return (
      <AppMotionProvider>
        {toolbar}
        <div className="w-full min-h-0 min-w-0 flex-1 flex flex-col items-center justify-center bg-black">
          <MediaRenderer
            key={filePath.fullPath}
            filePath={filePath}
            kind="video"
          />
        </div>
      </AppMotionProvider>
    );
  }

  return (
    <AppMotionProvider>
      {toolbar}
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <FileBan width="3rem" height="3rem" />
        <h1 className="text-2xl font-bold">This file type is not supported.</h1>
      </div>
    </AppMotionProvider>
  );
}
