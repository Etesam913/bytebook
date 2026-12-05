import { LinkNode } from '@lexical/link';
import {
  createCommand,
  type EditorConfig,
  type LexicalCommand,
  type LexicalNodeReplacement,
} from 'lexical';
import { folderIconMarkup, noteIconMarkup } from '@/icons/static-markup';
import { isInternalLink } from '@components/editor/utils/markdown/markdown-links';

export const OPEN_LINK_EDITOR_COMMAND: LexicalCommand<void> = createCommand(
  'OPEN_LINK_EDITOR_COMMAND'
);

// Reuse each SVG as a mask so every note link needs only its anchor and text.
const noteIcon = `url("data:image/svg+xml,${encodeURIComponent(noteIconMarkup)}")`;
const folderIcon = `url("data:image/svg+xml,${encodeURIComponent(folderIconMarkup)}")`;

// Both the live editor and the detached drag preview render internal links.
export function setLinkIconStyles(container: HTMLElement) {
  container.style.setProperty('--note-link-icon', noteIcon);
  container.style.setProperty('--folder-link-icon', folderIcon);
}

/**
 * Upstream LinkNode plus Bytebook's note links: `wails:` URLs pass
 * sanitization and render with a page icon. Registered through node
 * replacement so every upstream $createLinkNode call yields this class.
 */
export class BytebookLinkNode extends LinkNode {
  $config() {
    return this.config('bytebook-link', { extends: LinkNode });
  }

  sanitizeUrl(url: string): string {
    return isInternalLink(url) ? url : super.sanitizeUrl(url);
  }

  createDOM(config: EditorConfig) {
    const element = super.createDOM(config);
    if (isInternalLink(this.__url)) {
      element.classList.add(INTERNAL_LINK_CLASS);
      if (isInternalFolderLink(this.__url))
        element.classList.add('link-folder');
    }
    return element;
  }

  updateDOM(
    prevNode: this,
    anchor: HTMLAnchorElement | HTMLSpanElement,
    config: EditorConfig
  ): boolean {
    // Recreate the anchor when the URL changes so the icon follows it.
    return (
      super.updateDOM(prevNode, anchor, config) || prevNode.__url !== this.__url
    );
  }
}

const INTERNAL_LINK_CLASS = 'link-internal';

// Folder links carry a trailing slash before any #fragment.
function isInternalFolderLink(url: string) {
  return (url.split('#', 1)[0] ?? '').endsWith('/');
}

export const linkNodeReplacement: LexicalNodeReplacement = {
  replace: LinkNode,
  with: (node) => {
    const link = node as LinkNode;
    return new BytebookLinkNode(link.__url, {
      rel: link.__rel,
      target: link.__target,
      title: link.__title,
    });
  },
  withKlass: BytebookLinkNode,
};
