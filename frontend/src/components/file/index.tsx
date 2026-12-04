import { useQuery } from '@tanstack/react-query';
import { type JSX, useEffect } from 'react';
import { AppMotionProvider } from '@components/motion-provider';
import { Loader } from '@/icons/loader';
import type { FileType } from '@components/editor/nodes/file';
import { fileTypeQuery } from '@components/file/file-node';
import { FileError } from './error';
import { Image } from './media/image';
import { Pdf } from './pdf';
import { Video } from './media/video';
import { FileDimensions } from '@components/editor/nodes/types';

function getFileUrlFromSrc(src: string): string {
  if (src.startsWith('wails://')) {
    const segments = src.split('/');
    if (segments.length < 3) {
      throw new Error(`Invalid wails:// URL: ${src}`);
    }
    return `/notes/${segments[1]}/${segments[2]}`;
  }
  return src;
}

export function File({
  src,
  dimensionsWrittenToNode,
  writeDimensionsToNode,
  title,
  nodeKey,
  setElementType,
}: {
  src: string;
  dimensionsWrittenToNode: FileDimensions;
  writeDimensionsToNode: (dimensions: FileDimensions) => void;
  title: string;
  nodeKey: string;
  setElementType: (elementType: FileType) => void;
}) {
  const { data: fileType, isLoading } = useQuery(fileTypeQuery(src));

  useEffect(() => {
    if (!fileType || isLoading) return;
    setElementType(fileType);
  }, [fileType, isLoading]);

  if (isLoading) {
    return (
      <span
        role="status"
        aria-label="Loading attachment…"
        className="inline-flex items-center justify-center px-1 my-4"
      >
        <Loader width="1.75rem" height="1.75rem" />
      </span>
    );
  }

  const fileUrl = getFileUrlFromSrc(src);

  let content: JSX.Element;

  if (fileType === 'video') {
    content = (
      <Video
        src={fileUrl}
        dimensionsWrittenToNode={dimensionsWrittenToNode}
        writeDimensionsToNode={writeDimensionsToNode}
        title={title}
        nodeKey={nodeKey}
      />
    );
  } else if (fileType === 'image') {
    content = (
      <Image
        src={fileUrl}
        alt={title}
        dimensionsWrittenToNode={dimensionsWrittenToNode}
        writeDimensionsToNode={writeDimensionsToNode}
        nodeKey={nodeKey}
      />
    );
  } else if (fileType === 'pdf') {
    content = <Pdf src={fileUrl} alt={title} nodeKey={nodeKey} />;
  } else {
    content = (
      <FileError src={fileUrl} nodeKey={nodeKey} type="unknown-attachment" />
    );
  }

  return <AppMotionProvider>{content}</AppMotionProvider>;
}
