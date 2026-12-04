import type { ComponentProps, ReactNode, Ref } from 'react';
import { AnimatePresence, useIsPresent, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { AppMotionProvider } from '@components/motion-provider';
import {
  CollectionRendererContext,
  DefaultCollectionRenderer,
  type CollectionRenderer,
} from 'react-aria-components/CollectionBuilder';
import { Button } from 'react-aria-components/Button';
import {
  Tag,
  TagGroup,
  type TagGroupProps,
  TagList,
} from 'react-aria-components/TagGroup';
import { cn } from '@utils/string-formatting';
import { Xmark } from '@/icons/xmark';

function AnimatedTagRow({
  children,
  ref,
}: {
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const isPresent = useIsPresent();
  return (
    <m.div
      ref={ref}
      inert={!isPresent}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </m.div>
  );
}

// TagList builds its collection separately from the DOM. Track exits where
// React Aria renders the keyed rows so removals still update its focus model.
const animatedTagRenderer: CollectionRenderer = {
  ...DefaultCollectionRenderer,
  CollectionRoot({
    collection,
  }: ComponentProps<CollectionRenderer['CollectionRoot']>) {
    return (
      <AnimatePresence initial={false} mode="popLayout">
        {Array.from(collection, (node) => (
          <AnimatedTagRow key={node.key}>{node.render?.(node)}</AnimatedTagRow>
        ))}
      </AnimatePresence>
    );
  },
};

/** Keyboard-navigable chip list. Pass onRemove to show remove buttons and enable Backspace/Delete. */
export function TagChips({
  tags,
  onRemove,
  listClassName,
  renderBadge,
  animateLayout = false,
  ...props
}: Omit<TagGroupProps, 'children' | 'onRemove'> & {
  tags: string[];
  onRemove?: (tagName: string) => void;
  listClassName?: string;
  renderBadge?: (tagName: string) => ReactNode;
  animateLayout?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const group = (
    <TagGroup
      {...props}
      {...(onRemove
        ? {
            onRemove: (keys: Set<import('react-aria-components').Key>) =>
              keys.forEach((key) => onRemove(String(key))),
          }
        : {})}
    >
      <TagList
        items={tags.map((id) => ({ id }))}
        className={cn('flex flex-wrap gap-1.5', listClassName)}
      >
        {(item) => (
          <Tag
            id={item.id}
            textValue={item.id}
            className={({ isFocusVisible }) =>
              cn(
                'relative flex shrink-0 items-center gap-1.5 bg-zinc-100 dark:bg-zinc-700 px-1.5 py-0.5 rounded-full border border-zinc-200 dark:border-zinc-600 whitespace-nowrap outline-none',
                isFocusVisible && 'ring-2 ring-(--accent-color)'
              )
            }
          >
            {({ allowsRemoving }) => (
              <>
                <span>{item.id}</span>
                {allowsRemoving && (
                  <Button
                    slot="remove"
                    aria-label={`Remove tag ${item.id}`}
                    className="flex items-center outline-none rounded-full focus-visible:ring-2 focus-visible:ring-(--accent-color)"
                  >
                    <Xmark width="0.75rem" height="0.75rem" />
                  </Button>
                )}
                {renderBadge?.(item.id)}
              </>
            )}
          </Tag>
        )}
      </TagList>
    </TagGroup>
  );

  if (!animateLayout || reduceMotion) return group;
  return (
    <AppMotionProvider>
      <CollectionRendererContext.Provider value={animatedTagRenderer}>
        {group}
      </CollectionRendererContext.Provider>
    </AppMotionProvider>
  );
}
