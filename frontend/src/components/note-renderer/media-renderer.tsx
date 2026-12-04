import { useState } from 'react';
import { TriangleWarning } from '@/icons/triangle-warning';
import { FilePath } from '@utils/path';
import { RouteFallback } from '@components/route-fallback';

export function MediaRenderer({
  filePath,
  kind,
}: {
  filePath: FilePath;
  kind: 'image' | 'video';
}) {
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const sharedProps = {
    className: 'w-full h-full object-contain',
    title: filePath.noteWithoutExtension,
    src: filePath.encodedFileUrl,
    style: { display: isLoading ? 'none' : 'block' },
    onError: () => {
      setIsError(true);
      setIsLoading(false);
    },
  };

  if (isError) {
    return (
      <div role="alert" className="w-full text-center my-auto">
        <div className="text-center text-sm h-full flex flex-col items-center justify-center gap-1">
          <TriangleWarning
            width="2rem"
            height="2rem"
            className="pointer-events-none mb-1"
          />
          <h3 className="pointer-events-none">Error: Could not load file</h3>
        </div>
      </div>
    );
  }

  return (
    <>
      {isLoading && (
        <RouteFallback
          height="2.625rem"
          width="2.625rem"
          className="mx-auto my-auto"
        />
      )}
      {kind === 'image' ? (
        <img
          {...sharedProps}
          alt={filePath.noteWithoutExtension}
          onLoad={() => setIsLoading(false)}
        />
      ) : (
        <video
          {...sharedProps}
          aria-label={filePath.noteWithoutExtension}
          controls
          preload="auto"
          onLoadedData={() => setIsLoading(false)}
        />
      )}
    </>
  );
}
