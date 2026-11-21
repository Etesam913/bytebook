import type { TextMatchTransformer } from '@lexical/markdown';
import { $createFileNode, $isFileNode, FileNode } from '../nodes/file';
import {
  addQueryParam,
  getQueryParamValue,
  removeQueryParam,
} from '@components/editor/utils/markdown/query-params';
import {
  escapeFileContentForMarkdown,
  unescapeFileContentFromMarkdown,
} from '@components/editor/utils/markdown/markdown-links';
import {
  notesUrlToPath,
  relativeLinkUrl,
  resolveLinkPath,
} from '@components/editor/utils/markdown/relative-links';

const srcRegex = /\/notes\/([^/]+)\/([^/]+)\//;

/** Updates image src when location pathname changes, should revisit this */
function updateSrc(nodeSrc: string) {
  // If it is coming from file-server update url if the folder name or note title changes
  if (!nodeSrc.includes('localhost')) {
    return nodeSrc;
  }
  const urlSplit = location.pathname.split('/');
  const currentFolder = urlSplit.at(1);

  return nodeSrc.replace(srcRegex, `/notes/${currentFolder}/`);
}

function parseDimension(value: string | null) {
  const parsed = Number(value);
  return value && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

// Splits markdown alt text like "cat?width=200&height=100" into the alt and its dimensions.
function parseAltText(alt: string) {
  const width = parseDimension(getQueryParamValue(alt, 'width'));
  const height = parseDimension(getQueryParamValue(alt, 'height'));

  let altText = removeQueryParam(alt, 'width');
  altText = removeQueryParam(altText, 'height');
  // An alt that held only query params leaves a bare "?" behind
  altText = altText.replace(/^\?+$/, '').trim();

  return {
    altText: unescapeFileContentFromMarkdown(altText),
    // Plain markdown images have no width; FileNode falls back to its default size
    dimensions: width === undefined ? undefined : { width, height },
  };
}

// Local file paths are written relative to the note, so the transformer is built per folder.
export function createFileTransformer(
  noteFolder: string
): TextMatchTransformer {
  return {
    dependencies: [FileNode],
    export: (node) => {
      let filePathOrSrc = '';
      let altText = '';
      if (!$isFileNode(node)) {
        return null;
      }

      filePathOrSrc = updateSrc(node.getSrc());
      const { width, height } = node.getDimensions();
      altText = addQueryParam(node.getAltText(), 'width', String(width));
      if (height) {
        altText = addQueryParam(altText, 'height', String(height));
      }

      // Local files are stored relative to the note and percent-encoded, like links.
      const internal = notesUrlToPath(filePathOrSrc);
      const target = internal
        ? relativeLinkUrl(noteFolder, internal.path) + internal.suffix
        : escapeFileContentForMarkdown(filePathOrSrc);
      return `![${escapeFileContentForMarkdown(altText)}](${target})`;
    },
    importRegExp: /!(?:\[((?:[^\]\\]|\\.)*)\])(?:\(((?:[^()\\]|\\.)+)\))/,
    regExp: /!(?:\[((?:[^\]\\]|\\.)*)\])(?:\(((?:[^()\\]|\\.)+)\))$/,
    replace: (textNode, match) => {
      const alt = match.at(1) ?? '';
      const filePathOrSrc = match.at(2);
      if (!filePathOrSrc) {
        return;
      }

      const { altText, dimensions } = parseAltText(alt);
      const rawSrc = unescapeFileContentFromMarkdown(filePathOrSrc);
      // On disk the path is relative to the note; in memory it is /notes/<path>.
      const internal = resolveLinkPath(noteFolder, rawSrc);
      const nodeToCreate = $createFileNode({
        alt: altText,
        src: internal ? `/notes/${internal.path}${internal.suffix}` : rawSrc,
        dimensions,
      });
      textNode.replace(nodeToCreate);
    },
    type: 'text-match',
    trigger: ')',
  };
}
