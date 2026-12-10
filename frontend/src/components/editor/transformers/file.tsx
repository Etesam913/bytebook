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

// Existing notes may store dimensions after other fields, e.g. cat?mode=dark&width=200.
const trailingQueryFields = /\?[^?&=\s]+=[^?\s]*$/;

function parseDimension(value: string | undefined) {
  if (!value || !/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) return undefined;
  const size = Number(value);
  return Number.isFinite(size) && size > 0 ? size : undefined;
}

function parseAltText(alt: string) {
  const suffix = /([?&])width=([^?&\s]+)(?:&height=([^?&\s]+))?$/.exec(alt);
  if (suffix) {
    const caption = alt.slice(0, suffix.index);
    const width = parseDimension(suffix[2]);
    const height = parseDimension(suffix[3]);
    const hasQuery = suffix[1] === '?' || trailingQueryFields.test(caption);
    if (
      hasQuery &&
      width !== undefined &&
      (suffix[3] === undefined || height !== undefined)
    ) {
      return {
        altText: unescapeFileContentFromMarkdown(caption),
        dimensions: { width, height },
      };
    }
  }
  return {
    altText: unescapeFileContentFromMarkdown(alt),
    dimensions: undefined,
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
      const caption = node.getAltText();
      const separator = trailingQueryFields.test(caption) ? '&' : '?';
      let altText = `${caption}${separator}width=${width}`;
      if (height) altText += `&height=${height}`;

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
