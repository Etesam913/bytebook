import type { TextMatchTransformer } from '@lexical/markdown';
import { $createTextNode, $isTextNode } from 'lexical';
import { WAILS_URL } from '@utils/general';
import { safeDecodeURIComponent } from '@utils/path';
import {
  notesUrlToPath,
  relativeLinkUrl,
  resolveLinkPath,
} from '@components/editor/utils/markdown/relative-links';
import {
  encodeLinkUrl,
  encodeLinkAltText,
  decodeLinkAltText,
  isInternalLink,
  unescapeUnderscore,
} from '@components/editor/utils/markdown/markdown-links';
import {
  $createLinkNode,
  $isAutoLinkNode,
  $isLinkNode,
  LinkNode,
} from '@lexical/link';

// Note links are written relative to the note, so the transformer is built per folder.
export function createLinkTransformer(
  noteFolder: string
): TextMatchTransformer {
  return {
    dependencies: [LinkNode],
    export: (node, _exportChildren, exportFormat) => {
      if (!$isLinkNode(node) || $isAutoLinkNode(node)) {
        return null;
      }
      const linkUrl = node.getURL();

      // In memory a note link is wails:/notes/<path>; on disk it is relative to the note.
      const internal = isInternalLink(linkUrl)
        ? notesUrlToPath(linkUrl.slice(WAILS_URL.length))
        : null;
      const encodedLinkUrl = internal
        ? relativeLinkUrl(noteFolder, internal.path) + internal.suffix
        : encodeLinkUrl(linkUrl);

      // Escape special markdown characters in the URL
      const altText = encodeLinkAltText(node.getTextContent());
      const linkContent = `[${altText}](${encodedLinkUrl})`;

      const firstChild = node.getFirstChild();
      // Add text styles only if link has single text node inside. If it's more
      // than one we ignore it as markdown does not support nested styles for links
      if (node.getChildrenSize() === 1) {
        if ($isTextNode(firstChild)) {
          return exportFormat(firstChild, linkContent);
        }
      }
      return linkContent;
    },
    importRegExp:
      /(?:\[([^[]+)\])(?:\((?:((?:[^()\\]|\\.)+?)(?:\s"((?:[^"]*\\")*[^"]*)"\s*)?)\))/,
    regExp:
      /(?:\[([^[]+)\])(?:\((?:((?:\\.|[^()])+?)(?:\s"((?:[^"]*\\")*[^"]*)"\s*)?)\))$/,
    replace: (textNode, match) => {
      let alt = match.at(1);
      const filePathOrSrc = match.at(2);

      if (!alt || !filePathOrSrc) {
        textNode.replace(textNode);
        return;
      }
      alt = decodeLinkAltText(alt);

      const internal = resolveLinkPath(noteFolder, filePathOrSrc);
      const url = internal
        ? `${WAILS_URL}/notes/${internal.path}${internal.suffix}`
        : unescapeUnderscore(safeDecodeURIComponent(filePathOrSrc));

      const linkNode = $createLinkNode(url);
      const linkTextNode = $createTextNode(alt);
      linkTextNode.setFormat(textNode.getFormat());
      linkNode.append(linkTextNode);
      textNode.replace(linkNode);
    },
    trigger: ')',
    type: 'text-match',
  };
}
