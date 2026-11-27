import { queryOptions } from '@tanstack/react-query';
import { IMAGE_FILE_EXTENSIONS, VIDEO_FILE_EXTENSIONS } from '@/types';
import { queryKeys } from '@utils/query-keys';
import type { FileType } from '../editor/nodes/file';

/*
 * Asynchronously checks the type of content at a given URL.
 *
 * This function sends a HEAD request to the specified URL to retrieve the content type
 * without downloading the entire content. It then determines if the content is an image,
 * video, or other type based on the "Content-Type" header in the response.
 *
 * Example:
 * checkURLType("https://example.com/image.jpg").then(type => console.log(type)); // "Image"
 */
async function checkURLType(url: string) {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    const contentType = response.headers.get('Content-Type');
    if (contentType) {
      if (contentType.startsWith('image/')) {
        return 'image';
      }
      if (contentType.startsWith('video/')) {
        return 'video';
      }
      return 'unknown';
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

function isRemoteHttpUrl(src: string) {
  const url = URL.parse(src, document.baseURI);
  if (!url || url.origin === window.location.origin) return false;
  return url.protocol === 'http:' || url.protocol === 'https:';
}

export function fileTypeQuery(src: string) {
  const type = getFileElementTypeFromExtension(src);
  const needsRemoteHead = type === 'unknown' && isRemoteHttpUrl(src);

  return queryOptions({
    queryKey: queryKeys.file(src),
    networkMode: needsRemoteHead ? 'online' : 'always',
    queryFn: () => (type === 'unknown' ? checkURLType(src) : type),
  });
}

/*
 * Determines the type of file based on its extension. This function does not make a HEAD request to the file.
 *
 * Returns the type of the file, which can be 'image', 'video', 'pdf', or 'unknown'.
 */
function getFileElementTypeFromExtension(fileName: string): FileType {
  // Check if the file extension matches any of the image file extensions
  const shouldCreateImage = IMAGE_FILE_EXTENSIONS.some((extension) =>
    fileName.endsWith(`.${extension}`)
  );
  if (shouldCreateImage) {
    return 'image';
  }

  // Check if the file extension matches any of the video file extensions
  const shouldCreateVideo = VIDEO_FILE_EXTENSIONS.some((extension) =>
    fileName.endsWith(`.${extension}`)
  );

  if (shouldCreateVideo) {
    return 'video';
  }
  const shouldCreatePdf = fileName.endsWith('.pdf');

  // Return 'pdf' if the file is a PDF document
  if (shouldCreatePdf) {
    return 'pdf';
  }

  return 'unknown';
}
