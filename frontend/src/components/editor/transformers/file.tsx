import type { TextMatchTransformer } from '@lexical/markdown';
import { $createFileNode, $isFileNode, FileNode } from '../nodes/file';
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

// Dimensions are stored as a query string after the first "?" in the alt text.
function splitAltQuery(alt: string) {
  const index = alt.indexOf('?');
  if (index === -1) return { base: alt, params: new URLSearchParams() };
  return {
    base: alt.slice(0, index),
    params: new URLSearchParams(alt.slice(index + 1)),
  };
}

function joinAltQuery(base: string, params: URLSearchParams) {
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

// Splits markdown alt text like "cat?width=200&height=100" into the alt and its dimensions.
function parseAltText(alt: string) {
  const { base, params } = splitAltQuery(alt);
  const width = parseDimension(params.get('width'));
  const height = parseDimension(params.get('height'));
  params.delete('width');
  params.delete('height');
  const altText = joinAltQuery(base, params).trim();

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
      if (!$isFileNode(node)) {
        return null;
      }

      const filePathOrSrc = updateSrc(node.getSrc());
      const { width, height } = node.getDimensions();
      const { base, params } = splitAltQuery(node.getAltText());
      params.set('width', String(width));
      if (height) params.set('height', String(height));
      const altText = joinAltQuery(base, params);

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
