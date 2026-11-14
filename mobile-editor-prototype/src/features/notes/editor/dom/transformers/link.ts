import {
  $createLinkNode,
  $isAutoLinkNode,
  $isLinkNode,
  LinkNode,
} from '@lexical/link';
import type { TextMatchTransformer } from '@lexical/markdown';
import { $createTextNode, $isTextNode } from 'lexical';
import { linkAttributes } from '../link-command';
import {
  decodeLinkAltText,
  encodeLinkAltText,
  encodeLinkUrl,
  safeDecodeURIComponent,
  unescapeUnderscore,
} from './markdown-links';

const INTERNAL_PREFIX = '/notes/';

// Decodes first so an already-encoded segment is not encoded twice.
function encodeInternalPath(path: string) {
  return path
    .split('/')
    .map((segment) => encodeLinkUrl(safeDecodeURIComponent(segment)))
    .join('/');
}

function decodeInternalPath(path: string) {
  return path.split('/').map(safeDecodeURIComponent).join('/');
}

export const LINK: TextMatchTransformer = {
  dependencies: [LinkNode],
  export: (node, _exportChildren, exportFormat) => {
    if (!$isLinkNode(node) || $isAutoLinkNode(node)) return null;

    const url = node.getURL();
    const encodedUrl = url.startsWith(INTERNAL_PREFIX)
      ? encodeInternalPath(url)
      : encodeLinkUrl(url);
    const content = `[${encodeLinkAltText(node.getTextContent())}](${encodedUrl})`;

    // Markdown has no nested link styles, so only a lone text child keeps its format.
    const firstChild = node.getFirstChild();
    return node.getChildrenSize() === 1 && $isTextNode(firstChild)
      ? exportFormat(firstChild, content)
      : content;
  },
  importRegExp:
    /(?:\[([^[]+)\])(?:\((?:((?:[^()\\]|\\.)+?)(?:\s"((?:[^"]*\\")*[^"]*)"\s*)?)\))/,
  regExp:
    /(?:\[([^[]+)\])(?:\((?:((?:\\.|[^()])+?)(?:\s"((?:[^"]*\\")*[^"]*)"\s*)?)\))$/,
  replace: (textNode, match) => {
    const alt = match.at(1);
    const target = match.at(2);
    if (!alt || !target) return;

    const url = target.startsWith(INTERNAL_PREFIX)
      ? decodeInternalPath(target)
      : unescapeUnderscore(safeDecodeURIComponent(target));

    const linkNode = $createLinkNode(url, linkAttributes);
    const linkTextNode = $createTextNode(decodeLinkAltText(alt));
    linkTextNode.setFormat(textNode.getFormat());
    linkNode.append(linkTextNode);
    textNode.replace(linkNode);
  },
  trigger: ')',
  type: 'text-match',
};
