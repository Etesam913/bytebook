import type { TextMatchTransformer } from '@lexical/markdown';
import { $createFileNode, $isFileNode, FileNode } from '../nodes/file';
import {
  addQueryParam,
  escapeFileContentForMarkdown,
  getQueryParamValue,
  removeQueryParam,
  unescapeFileContentFromMarkdown,
} from './markdown-links';

function parseDimension(value: string | null) {
  const parsed = Number(value);
  return value && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

// Dimensions travel as query params on the alt text: ![alt?width=312](src)
export const FILE_TRANSFORMER: TextMatchTransformer = {
  dependencies: [FileNode],
  export: (node) => {
    if (!$isFileNode(node)) return null;

    const { width, height } = node.getDimensions();
    let alt = addQueryParam({
      value: node.getAltText(),
      name: 'width',
      paramValue: String(width),
    });
    if (height) {
      alt = addQueryParam({
        value: alt,
        name: 'height',
        paramValue: String(height),
      });
    }
    return `![${escapeFileContentForMarkdown(alt)}](${escapeFileContentForMarkdown(node.getSrc())})`;
  },
  importRegExp: /!(?:\[((?:[^\]\\]|\\.)*)\])(?:\(((?:[^()\\]|\\.)+)\))/,
  regExp: /!(?:\[((?:[^\]\\]|\\.)*)\])(?:\(((?:[^()\\]|\\.)+)\))$/,
  replace: (textNode, match) => {
    const alt = match.at(1) ?? '';
    const src = match.at(2);
    if (!src) return;

    const width = parseDimension(getQueryParamValue(alt, 'width'));
    const height = parseDimension(getQueryParamValue(alt, 'height'));
    const cleanAlt = removeQueryParam(removeQueryParam(alt, 'width'), 'height')
      .replace(/^\?+$/, '')
      .trim();

    textNode.replace(
      $createFileNode({
        alt: unescapeFileContentFromMarkdown(cleanAlt),
        src: unescapeFileContentFromMarkdown(src),
        // Plain Markdown images have no width; FileNode falls back to its default.
        dimensions: width === undefined ? undefined : { width, height },
      })
    );
  },
  trigger: ')',
  type: 'text-match',
};
