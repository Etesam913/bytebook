import {
  $applyNodeReplacement,
  DecoratorNode,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from 'lexical';
import type { JSX } from 'react';

export type FileDimensions = { width: number; height?: number };

type FilePayload = {
  alt: string;
  src: string;
  dimensions?: FileDimensions;
  key?: NodeKey;
};

// Matches the desktop FileNode's JSON so notes can move between the two.
type SerializedFileNode = Spread<
  { alt: string; src: string; dimensions?: FileDimensions },
  SerializedLexicalNode
>;

const DEFAULT_DIMENSIONS: FileDimensions = { width: 312 };

export class FileNode extends DecoratorNode<JSX.Element> {
  __src: string;
  __alt: string;
  __dimensions: FileDimensions;

  static getType() {
    return 'file';
  }

  static clone(node: FileNode) {
    return new FileNode({
      src: node.__src,
      alt: node.__alt,
      dimensions: node.__dimensions,
      key: node.__key,
    });
  }

  static importJSON({ alt, src, dimensions }: SerializedFileNode) {
    return $createFileNode({ alt, src, dimensions });
  }

  constructor({ src, alt, dimensions, key }: FilePayload) {
    super(key);
    this.__src = src;
    this.__alt = alt;
    this.__dimensions = dimensions ?? DEFAULT_DIMENSIONS;
  }

  exportJSON(): SerializedFileNode {
    return {
      alt: this.__alt,
      dimensions: this.__dimensions,
      src: this.__src,
      type: 'file',
      version: 1,
    };
  }

  createDOM() {
    return document.createElement('span');
  }

  updateDOM(): false {
    return false;
  }

  getSrc() {
    return this.__src;
  }

  getAltText() {
    return this.__alt;
  }

  getDimensions() {
    return this.__dimensions;
  }

  isInline() {
    return true;
  }

  decorate() {
    return (
      <img
        src={this.__src}
        alt={this.__alt}
        width={this.__dimensions.width}
        height={this.__dimensions.height}
        className="inline-block h-auto max-w-full rounded-md"
      />
    );
  }
}

export function $createFileNode(payload: FilePayload) {
  return $applyNodeReplacement(new FileNode(payload));
}

export function $isFileNode(
  node: LexicalNode | null | undefined
): node is FileNode {
  return node instanceof FileNode;
}
