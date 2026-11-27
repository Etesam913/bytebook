import { useAtomValue, useSetAtom } from 'jotai/react';
import { Button } from 'react-aria-components/Button';
import {
  contextMenuDataAtom,
  dialogDataAtom,
  treeFilterQueryAtom,
} from '@/atoms';
import { useDeleteTagsMutation } from '@hooks/tags';
import { TagIcon } from '@/icons/tag';
import { TagSlash } from '@/icons/tag-slash';
import { handleContextMenuSelection } from '@utils/selection';
import { useSidebarSelectionRange } from '@components/file-sidebar/sidebar-list/use-sidebar-selection-range';
import { cn, getTagNameFromSelectionRange } from '@utils/string-formatting';
import { getContextMenuAnchorPosition, isContextMenuKey } from '@utils/mouse';
import { TagDialogChildren } from './tag-dialog-children';

export function TagAccordionButton({
  sidebarTagName,
}: {
  sidebarTagName: string;
}) {
  const { selectionRange, setSelectionRange } = useSidebarSelectionRange();
  const { mutateAsync: deleteTags } = useDeleteTagsMutation();

  const isSelected = selectionRange.has(`tag:${sidebarTagName}`);
  const setContextMenuData = useSetAtom(contextMenuDataAtom);
  const setDialogData = useSetAtom(dialogDataAtom);
  const treeFilterQuery = useAtomValue(treeFilterQueryAtom);
  const setTreeFilterQuery = useSetAtom(treeFilterQueryAtom);
  const isActive = treeFilterQuery === `#"${sidebarTagName}"`;

  function openContextMenu(x: number, y: number) {
    const newSelectionRange = handleContextMenuSelection({
      setSelectionRange,
      itemType: 'tag',
      itemName: sidebarTagName,
    });

    setContextMenuData({
      x,
      y,
      isShowing: true,
      targetId: null,
      items: [
        {
          label: (
            <span className="flex items-center gap-1.5">
              <TagSlash width="1rem" height="1rem" /> Delete{' '}
              {newSelectionRange.size > 1 ? 'Tags' : 'Tag'}
            </span>
          ),
          value: 'delete-tag',
          textValue: `Delete ${newSelectionRange.size > 1 ? 'Tags' : 'Tag'}`,
          onChange: () => {
            const tagsToDelete = Array.from(newSelectionRange).map((tag) =>
              getTagNameFromSelectionRange(tag)
            );

            setDialogData({
              isOpen: true,
              isPending: false,
              title: `Delete ${newSelectionRange.size > 1 ? 'Tags' : 'Tag'}`,
              children: () => (
                <TagDialogChildren tagsToDelete={newSelectionRange} />
              ),
              onSubmit: async () => {
                return deleteTags({ tagsToDelete });
              },
            });
          },
        },
      ],
    });
  }

  return (
    <Button
      aria-pressed={isActive}
      className={cn(
        'list-sidebar-item text-sm transition-none',
        isActive && 'bg-zinc-150 dark:bg-zinc-700',
        isSelected && 'bg-(--accent-color)! text-white'
      )}
      onPress={(e) => {
        if (e.metaKey || e.shiftKey) return;
        setTreeFilterQuery(`#"${sidebarTagName}"`);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (!isContextMenuKey(e)) return;
        e.preventDefault();
        e.stopPropagation();
        const pos = getContextMenuAnchorPosition(e);
        if (pos) openContextMenu(pos.x, pos.y);
      }}
    >
      <TagIcon
        height="1rem"
        width="1rem"
        strokeWidth={1.75}
        className="will-change-transform"
      />
      <span className="whitespace-nowrap text-ellipsis overflow-hidden">
        {sidebarTagName}
      </span>
    </Button>
  );
}
