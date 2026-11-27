import { type ReactNode } from 'react';
import { Link } from 'wouter';
import { Note } from '@/icons/page';
import { createGhostElementFromHtmlElement } from '@utils/draggable';
import { Tooltip } from '@components/tooltip';

export function AccordionItem({
  to,
  itemName,
  onContextMenu,
  onKeyDown,
  icon,
  tooltipContent,
}: {
  to: string;
  itemName: string;
  onContextMenu?: (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLAnchorElement>) => void;
  icon?: ReactNode;
  tooltipContent?: ReactNode;
}) {
  const link = (
    <Link
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      draggable
      onDragStart={(e) => {
        const dragElement = e.currentTarget;
        const ghostElement = createGhostElementFromHtmlElement({
          element: dragElement,
          classNames: ['dragging'],
        });
        document.body.appendChild(ghostElement);
        e.dataTransfer.setDragImage(ghostElement, -25, -25);

        // Clean up the ghost element after the drag ends
        function handleDragEnd() {
          ghostElement.remove();
          dragElement.removeEventListener('dragend', handleDragEnd);
        }

        dragElement.addEventListener('dragend', handleDragEnd);
      }}
      className="flex min-w-0 max-w-full items-center gap-2 overflow-x-hidden rounded-md px-2 py-1"
      to={to}
    >
      {icon ?? (
        <Note
          className="min-w-4 will-change-transform"
          width="1rem"
          height="1rem"
        />
      )}
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-sm">
        {itemName}
      </span>
    </Link>
  );

  return (
    <div className="flex min-w-0 select-none items-center gap-2 overflow-hidden pr-1 text-zinc-600 dark:text-zinc-300">
      {tooltipContent ? (
        <Tooltip placement="right" content={tooltipContent}>
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </div>
  );
}
