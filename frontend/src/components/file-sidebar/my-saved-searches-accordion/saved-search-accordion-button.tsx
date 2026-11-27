import { useAtomValue, useSetAtom } from 'jotai/react';
import { Button } from 'react-aria-components/Button';
import {
  contextMenuDataAtom,
  dialogDataAtom,
  focusTreeFilterInputAtom,
  treeFilterQueryAtom,
} from '@/atoms';
import { Magnifier } from '@/icons/magnifier';
import { handleContextMenuSelection } from '@utils/selection';
import { useSidebarSelectionRange } from '@components/file-sidebar/sidebar-list/use-sidebar-selection-range';
import { cn } from '@utils/string-formatting';
import { SavedSearch } from '@bindings/search/models';
import { MagnifierSlash } from '@/icons/magnifier-slash';
import { SavedSearchDialogChildren } from './saved-search-dialog-children';
import { useDeleteSavedSearchMutation } from '@hooks/search';
import { Tooltip } from '@components/tooltip';
import { getContextMenuAnchorPosition, isContextMenuKey } from '@utils/mouse';

export function SavedSearchAccordionButton({
  savedSearch,
}: {
  savedSearch: SavedSearch;
}) {
  const { selectionRange, setSelectionRange } = useSidebarSelectionRange();
  const { mutateAsync: deleteSavedSearch } = useDeleteSavedSearchMutation();

  const isSelected = selectionRange.has(`saved-search:${savedSearch.name}`);
  const setContextMenuData = useSetAtom(contextMenuDataAtom);
  const setDialogData = useSetAtom(dialogDataAtom);
  const treeFilterQuery = useAtomValue(treeFilterQueryAtom);
  const setTreeFilterQuery = useSetAtom(treeFilterQueryAtom);
  const focusTreeFilterInput = useSetAtom(focusTreeFilterInputAtom);
  const isActive = savedSearch.query === treeFilterQuery;

  function openContextMenu(x: number, y: number) {
    const newSelectionRange = handleContextMenuSelection({
      setSelectionRange,
      itemType: 'saved-search',
      itemName: savedSearch.name,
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
              <MagnifierSlash width="1.125rem" height="1.125rem" />
              Delete {newSelectionRange.size > 1 ? 'Searches' : 'Search'}
            </span>
          ),
          value: 'delete-saved-search',
          textValue: `Delete ${newSelectionRange.size > 1 ? 'Searches' : 'Search'}`,
          onChange: () => {
            setDialogData({
              isOpen: true,
              isPending: false,
              title: `Delete ${newSelectionRange.size > 1 ? 'Saved Searches' : 'Saved Search'}`,
              children: () => (
                <SavedSearchDialogChildren
                  searchesToDelete={newSelectionRange}
                />
              ),
              onSubmit: async () => {
                // Delete the selected searches
                const searchNames = Array.from(newSelectionRange)
                  .filter((item) => item.startsWith('saved-search:'))
                  .map((item) => item.replace('saved-search:', ''));

                try {
                  // Delete each selected search
                  for (const searchName of searchNames) {
                    await deleteSavedSearch({ name: searchName });
                  }
                  return true;
                } catch (error) {
                  console.error('Failed to delete saved searches:', error);
                  return false;
                }
              },
            });
          },
        },
      ],
    });
  }

  return (
    <Tooltip content={savedSearch.query} placement="right">
      <Button
        aria-pressed={isActive}
        className={cn(
          'list-sidebar-item text-sm transition-none',
          isActive && 'bg-zinc-150 dark:bg-zinc-700',
          isSelected && 'bg-(--accent-color)! text-white'
        )}
        onPress={(e) => {
          if (e.metaKey || e.shiftKey) return;
          setTreeFilterQuery(savedSearch.query);
          focusTreeFilterInput();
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
        <Magnifier
          height="0.875rem"
          width="0.875rem"
          className="will-change-transform"
        />
        <span className="whitespace-nowrap text-ellipsis overflow-hidden">
          {savedSearch.name}
        </span>
      </Button>
    </Tooltip>
  );
}
