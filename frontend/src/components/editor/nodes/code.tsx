import type {
  EditorConfig,
  LexicalEditor,
  LexicalNode,
  NodeKey,
  SerializedLexicalNode,
  Spread,
} from 'lexical';
import { $applyNodeReplacement, DecoratorNode } from 'lexical';
import { lazy, Suspense, type JSX } from 'react';
import type { Languages } from '@/types';

const Code = lazy(() =>
  import('@components/code').then((module) => ({ default: module.Code }))
);

export interface CodePayload {
  id: string;
  key?: NodeKey | undefined;
  language: Languages;
  code: string;
  isCreatedNow?: boolean | undefined;
}

type SerializedCodeNode = Spread<
  {
    id: string;
    language: Languages;
    code: string;
  },
  SerializedLexicalNode
>;

export class CodeNode extends DecoratorNode<JSX.Element> {
  __id: string;
  __language: Languages;
  __code: string;
  // If a user creates the new code block via ```{language} or /{language} then __isCreatedNow is set to true`
  __isCreatedNow: boolean;

  static getType(): string {
    return 'code-block';
  }

  static clone(node: CodeNode): CodeNode {
    return new CodeNode({
      id: node.__id,
      language: node.__language,
      code: node.__code,
      isCreatedNow: node.__isCreatedNow,
      key: node.__key,
    });
  }

  static importJSON(serializedNode: SerializedCodeNode): CodeNode {
    const { id, language, code } = serializedNode;
    const node = $createCodeNode({
      id,
      language,
      code,
    });
    return node;
  }

  isInline(): false {
    return false;
  }

  constructor({
    id,
    language,
    code,
    isCreatedNow = false,
    key,
  }: {
    id: string;
    language: Languages;
    code: string;
    isCreatedNow?: boolean | undefined;
    key?: NodeKey | undefined;
  }) {
    super(key);

    this.__id = id;
    this.__language = language;
    this.__code = code;
    this.__isCreatedNow = isCreatedNow;
  }

  exportJSON(): SerializedCodeNode {
    return {
      id: this.getId(),
      language: this.getLanguage(),
      code: this.getCode(),
      type: 'code-block',
      version: 1,
    };
  }

  // View
  createDOM(config: EditorConfig): HTMLElement {
    const element = document.createElement('div');
    const theme = config.theme;
    const className = theme.image;
    if (className !== undefined) {
      element.className = className;
    }
    return element;
  }

  updateDOM(): false {
    return false;
  }

  getLanguage(): Languages {
    return this.__language;
  }

  getCode(): string {
    return this.__code;
  }

  getIsCreatedNow(): boolean {
    return this.__isCreatedNow;
  }

  getId(): string {
    return this.__id;
  }

  setCode(code: string, editor: LexicalEditor): void {
    // Commit now: an edit flushed on unmount must reach the autosave listener before it is removed.
    editor.update(
      () => {
        // The block itself may have been deleted while the edit was pending.
        if (!this.isAttached()) return;
        this.getWritable().__code = code;
      },
      { discrete: true }
    );
  }

  decorate(_editor: LexicalEditor): JSX.Element {
    return (
      <Suspense fallback={null}>
        <Code
          code={this.getCode()}
          setCode={(value: string) => this.setCode(value, _editor)}
          language={this.getLanguage()}
          nodeKey={this.getKey()}
          isCreatedNow={this.getIsCreatedNow()}
        />
      </Suspense>
    );
  }
}

export function $createCodeNode({
  id,
  language,
  code,
  isCreatedNow,
}: CodePayload): CodeNode {
  return $applyNodeReplacement(
    new CodeNode({
      id,
      language,
      code,
      isCreatedNow,
    })
  );
}

export function $isCodeNode(
  node: LexicalNode | null | undefined
): node is CodeNode {
  return node instanceof CodeNode;
}
