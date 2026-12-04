import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  TableOfContentsPlugin as LexicalTableOfContentsPlugin,
  type TableOfContentsEntry,
} from '@lexical/react/LexicalTableOfContentsPlugin';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { AppMotionProvider } from '@components/motion-provider';
import { $getNodeByKey, SKIP_SCROLL_INTO_VIEW_TAG } from 'lexical';
import { useId } from 'react';
import { Button } from 'react-aria-components/Button';
import { easingFunctions } from '@/animations';

function getPadding(level: string) {
  switch (level) {
    case '1':
      return 'pl-1';
    case '2':
      return 'pl-5';
    case '3':
      return 'pl-9';
    case '4':
      return 'pl-[3.25rem]';
    case '5':
      return 'pl-[4.25rem]';
    case '6':
      return 'pl-[5.25rem]';
    default:
      return 'pl-0';
  }
}

function TableOfContentsElement({
  content,
}: {
  content: TableOfContentsEntry[];
}) {
  const [editor] = useLexicalComposerContext();
  const reduceMotion = useReducedMotion();
  const headingId = useId();

  // Move the caret to the heading so keyboard focus follows the jump.
  function jumpToHeading(key: string) {
    editor.update(
      () => {
        $getNodeByKey(key)?.selectStart();
      },
      {
        // We scroll ourselves so the heading lands at the top, not just in view.
        tag: SKIP_SCROLL_INTO_VIEW_TAG,
        onUpdate: () => {
          editor.getRootElement()?.focus({ preventScroll: true });
          editor.getElementByKey(key)?.scrollIntoView({
            behavior: reduceMotion ? 'instant' : 'smooth',
          });
        },
      }
    );
  }

  return (
    <nav
      aria-labelledby={headingId}
      className="border border-zinc-200 dark:border-zinc-600 rounded-md px-3 pb-2 pt-1 mb-3 text-base/10"
    >
      <h2 id={headingId}>Table of Contents</h2>
      {content.length > 0 ? (
        <ul>
          {content.map(([key, title, tag]) => {
            const level = tag[tag.length - 1];
            return (
              <li key={key} className={getPadding(level ?? 'h1')}>
                <Button
                  onPress={() => jumpToHeading(key)}
                  className="toc-list-item group flex text-left text-(--accent-color) outline-none rounded-sm focus-visible:ring-2 focus-visible:ring-(--accent-color) cursor-pointer"
                >
                  <span className="underline decoration-2 underline-offset-2 group-hover:filter group-hover:brightness-90 dark:group-hover:brightness-125">
                    {title}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
          No headings found. Add headings to your document to generate a table
          of contents.
        </p>
      )}
    </nav>
  );
}

export function TableOfContentsPlugin({ isVisible }: { isVisible: boolean }) {
  const reduceMotion = useReducedMotion();

  return (
    <AppMotionProvider>
      <AnimatePresence initial={false}>
        {isVisible && (
          <m.div
            // The target stays 'auto', so heading edits resize without replaying.
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.25, ease: easingFunctions['ease-out-cubic'] }
            }
            className="overflow-hidden shrink-0"
          >
            <LexicalTableOfContentsPlugin>
              {(tableOfContentsArray) => (
                <TableOfContentsElement
                  content={tableOfContentsArray.filter(
                    ([, title]) => title.trim().length > 0
                  )}
                />
              )}
            </LexicalTableOfContentsPlugin>
          </m.div>
        )}
      </AnimatePresence>
    </AppMotionProvider>
  );
}
