/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

import type { JSX } from 'react';

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import {
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableCellNode,
  $isTableSelection,
  getTableElement,
  getTableObserverFromTableElement,
  TableCellNode,
  TableObserver,
} from '@lexical/table';
import { mergeRegister } from '@lexical/utils';
import {
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_CRITICAL,
  getDOMSelection,
  SELECTION_CHANGE_COMMAND,
} from 'lexical';
import { ReactPortal, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Key } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import { MenuTrigger } from 'react-aria-components/Menu';
import { ChevronDown } from '@/icons/chevron-down';
import { TableColNewLeft2 } from '@/icons/table-col-new-left-2';
import { TableColNewRight2 } from '@/icons/table-col-new-right-2';
import { TableColsMerge } from '@/icons/table-cols-merge';
import { TableColsMinus2 } from '@/icons/table-cols-minus-2';
import { TableRowNewBottom2 } from '@/icons/table-row-new-bottom-2';
import { TableRowNewTop2 } from '@/icons/table-row-new-top-2';
import { TableRowsMinus2 } from '@/icons/table-rows-minus-2';
import { Trash } from '@/icons/trash';
import type { IconProps } from '@/types';
import { AppMenu, AppMenuItem, AppMenuPopover } from '@components/menu';
import { cn } from '@utils/string-formatting';
import { TABLE_SCROLLABLE_WRAPPER_CLASS } from '../../editor-config';
import { MAX_TABLE_COLUMNS, MAX_TABLE_ROWS } from '../../utils/table/table';
import {
  $canUnmerge,
  $tableActions,
  isTableAction,
} from '../../utils/table/table-actions';

// `needs` names the insert limit that hides the item once the table is full.
const TABLE_MENU_ITEMS: {
  id: string;
  Icon: (props: IconProps) => JSX.Element;
  label: string;
  iconSize: string;
  gap: 'gap-2' | 'gap-3';
  needs?: 'row' | 'column';
}[] = [
  {
    id: 'insert-row-above',
    Icon: TableRowNewTop2,
    label: 'Insert row above',
    iconSize: '0.875rem',
    gap: 'gap-3',
    needs: 'row',
  },
  {
    id: 'insert-row-below',
    Icon: TableRowNewBottom2,
    label: 'Insert row below',
    iconSize: '0.875rem',
    gap: 'gap-3',
    needs: 'row',
  },
  {
    id: 'insert-column-left',
    Icon: TableColNewLeft2,
    label: 'Insert column left',
    iconSize: '0.875rem',
    gap: 'gap-3',
    needs: 'column',
  },
  {
    id: 'insert-column-right',
    Icon: TableColNewRight2,
    label: 'Insert column right',
    iconSize: '0.875rem',
    gap: 'gap-3',
    needs: 'column',
  },
  {
    id: 'delete-column',
    Icon: TableColsMinus2,
    label: 'Delete column',
    iconSize: '1.125rem',
    gap: 'gap-2',
  },
  {
    id: 'delete-row',
    Icon: TableRowsMinus2,
    label: 'Delete row',
    iconSize: '1.125rem',
    gap: 'gap-2',
  },
  {
    id: 'delete-table',
    Icon: Trash,
    label: 'Delete table',
    iconSize: '1.125rem',
    gap: 'gap-2',
  },
];

function TableCellActionMenuContainer({
  anchorElem,
}: {
  anchorElem: HTMLElement;
}): JSX.Element {
  const [editor] = useLexicalComposerContext();

  const menuButtonRef = useRef<HTMLDivElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [tableCellNode, setTableMenuCellNode] = useState<TableCellNode | null>(
    null
  );

  const [canMergeCells, setCanMergeCells] = useState(false);
  const [canUnmergeCell, setCanUnmergeCell] = useState(false);
  const [rowCount, setRowCount] = useState(0);
  const [columnCount, setColumnCount] = useState(0);

  useEffect(() => {
    if (!tableCellNode) return;
    const updateCounts = () => {
      editor.getEditorState().read(() => {
        const cell = $getNodeByKey(tableCellNode.getKey());
        if (!$isTableCellNode(cell) || !cell.isAttached()) {
          setTableMenuCellNode(null);
          return;
        }
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
        setRowCount(tableNode.getChildrenSize());
        setColumnCount(tableNode.getColumnCount());
      });
    };

    updateCounts();
    return editor.registerMutationListener(
      TableCellNode,
      (nodeMutations) => {
        const nodeUpdated =
          nodeMutations.get(tableCellNode.getKey()) === 'updated';

        if (nodeUpdated) {
          editor.getEditorState().read(() => {
            setTableMenuCellNode(tableCellNode.getLatest());
          });
        }
        updateCounts();
      },
      { skipInitialization: true }
    );
  }, [editor, tableCellNode]);

  // Selection changes while the menu is closed, so recompute when it opens
  function handleOpenChange(open: boolean) {
    if (open) {
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if ($isTableSelection(selection)) {
          const { fromX, toX, fromY, toY } = selection.getShape();
          setCanMergeCells(toX > fromX || toY > fromY);
        } else {
          setCanMergeCells(false);
        }
        setCanUnmergeCell($canUnmerge());
      });
    }
    setIsMenuOpen(open);
  }

  const checkTableCellOverflow = (
    tableCellParentNodeDOM: HTMLElement
  ): boolean => {
    const scrollableContainer = tableCellParentNodeDOM.closest(
      `.${TABLE_SCROLLABLE_WRAPPER_CLASS}`
    );
    if (scrollableContainer) {
      const containerRect = (
        scrollableContainer as HTMLElement
      ).getBoundingClientRect();
      const cellRect = tableCellParentNodeDOM.getBoundingClientRect();

      const actionButtonRight = cellRect.right - 5;
      const actionButtonLeft = actionButtonRight - 28;

      if (
        actionButtonRight > containerRect.right ||
        actionButtonLeft < containerRect.left
      ) {
        return true;
      }
    }
    return false;
  };

  const $moveMenu = () => {
    const menu = menuButtonRef.current;
    const selection = $getSelection();
    const nativeSelection = getDOMSelection(editor._window);
    const activeElement = document.activeElement;

    function disable() {
      if (menu) {
        menu.classList.remove('table-cell-action-button-container--active');
        menu.classList.add('table-cell-action-button-container--inactive');
      }
      setTableMenuCellNode(null);
    }

    if (selection == null || menu == null) {
      return disable();
    }

    const rootElement = editor.getRootElement();
    let tableObserver: TableObserver | null = null;
    let tableCellParentNodeDOM: HTMLElement | null = null;

    if (
      $isRangeSelection(selection) &&
      rootElement !== null &&
      nativeSelection !== null &&
      rootElement.contains(nativeSelection.anchorNode)
    ) {
      const tableCellNodeFromSelection = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode()
      );

      if (tableCellNodeFromSelection == null) {
        return disable();
      }

      tableCellParentNodeDOM = editor.getElementByKey(
        tableCellNodeFromSelection.getKey()
      );

      if (
        tableCellParentNodeDOM == null ||
        !tableCellNodeFromSelection.isAttached()
      ) {
        return disable();
      }

      if (checkTableCellOverflow(tableCellParentNodeDOM)) {
        return disable();
      }

      const tableNode = $getTableNodeFromLexicalNodeOrThrow(
        tableCellNodeFromSelection
      );
      const tableElement = getTableElement(
        tableNode,
        editor.getElementByKey(tableNode.getKey())
      );

      if (tableElement === null) {
        throw new Error(
          'TableActionMenu: Expected to find tableElement in DOM'
        );
      }

      tableObserver = getTableObserverFromTableElement(tableElement);
      setTableMenuCellNode(tableCellNodeFromSelection);
    } else if ($isTableSelection(selection)) {
      const anchorNode = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode()
      );
      if (!$isTableCellNode(anchorNode)) {
        throw new Error('TableSelection anchorNode must be a TableCellNode');
      }
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(anchorNode);
      const tableElement = getTableElement(
        tableNode,
        editor.getElementByKey(tableNode.getKey())
      );
      if (tableElement === null) {
        throw new Error(
          'TableActionMenu: Expected to find tableElement in DOM'
        );
      }
      tableObserver = getTableObserverFromTableElement(tableElement);
      tableCellParentNodeDOM = editor.getElementByKey(anchorNode.getKey());

      if (tableCellParentNodeDOM === null) {
        return disable();
      }

      if (checkTableCellOverflow(tableCellParentNodeDOM)) {
        return disable();
      }
    } else if (!activeElement) {
      return disable();
    }

    if (tableObserver === null || tableCellParentNodeDOM === null) {
      return disable();
    }

    const enabled = !tableObserver || !tableObserver.isSelecting;
    menu.classList.toggle(
      'table-cell-action-button-container--active',
      enabled
    );
    menu.classList.toggle(
      'table-cell-action-button-container--inactive',
      !enabled
    );
    if (enabled) {
      const tableCellRect = tableCellParentNodeDOM.getBoundingClientRect();
      const anchorRect = anchorElem.getBoundingClientRect();
      const top = tableCellRect.top - anchorRect.top;
      const left = tableCellRect.right - anchorRect.left;
      menu.style.transform = `translate(${left}px, ${top}px)`;
    }
  };

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined = undefined;
    const callback = () => {
      timeoutId = undefined;
      editor.getEditorState().read($moveMenu);
    };
    const delayedCallback = () => {
      if (timeoutId === undefined) {
        timeoutId = setTimeout(callback, 0);
      }
      return false;
    };

    window.addEventListener('scroll', delayedCallback, true);
    window.addEventListener('resize', delayedCallback);

    return mergeRegister(
      editor.registerUpdateListener(delayedCallback),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        delayedCallback,
        COMMAND_PRIORITY_CRITICAL
      ),
      editor.registerRootListener((rootElement, prevRootElement) => {
        if (prevRootElement) {
          prevRootElement.removeEventListener('pointerup', delayedCallback);
        }
        if (rootElement) {
          rootElement.addEventListener('pointerup', delayedCallback);
          delayedCallback();
        }
      }),
      () => clearTimeout(timeoutId),
      () => {
        window.removeEventListener('scroll', delayedCallback, true);
        window.removeEventListener('resize', delayedCallback);
      }
    );
  }, [editor, $moveMenu]);

  const prevTableCellDOM = useRef(tableCellNode);

  useEffect(() => {
    if (prevTableCellDOM.current !== tableCellNode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsMenuOpen(false);
    }

    prevTableCellDOM.current = tableCellNode;
  }, [prevTableCellDOM, tableCellNode]);

  const canInsertRow = rowCount < MAX_TABLE_ROWS;
  const canInsertColumn = columnCount < MAX_TABLE_COLUMNS;

  const visibleMenuItems = TABLE_MENU_ITEMS.filter(({ needs }) => {
    if (needs === 'row') return canInsertRow;
    if (needs === 'column') return canInsertColumn;
    return true;
  });

  function handleAction(key: Key) {
    const action = isTableAction(key) ? $tableActions[key] : undefined;
    if (action && tableCellNode) {
      editor.update(() => action(tableCellNode));
    }
    setIsMenuOpen(false);
  }

  return (
    <div className="table-cell-action-button-container" ref={menuButtonRef}>
      {tableCellNode != null && (
        <MenuTrigger isOpen={isMenuOpen} onOpenChange={handleOpenChange}>
          <Button
            aria-label="Table cell actions"
            className="table-cell-action-button"
            onPress={(e) => {
              // Stop propagation like the original
              e.continuePropagation();
            }}
          >
            <ChevronDown />
          </Button>
          <AppMenuPopover className="w-56">
            <AppMenu onAction={handleAction}>
              {canMergeCells && (
                <AppMenuItem id="merge-cells" textValue="Merge cells">
                  <span className="flex items-center gap-2 px-1 py-0.5">
                    <TableColsMerge
                      className="shrink-0 -translate-x-0.5"
                      width="1.125rem"
                      height="1.125rem"
                    />
                    Merge cells
                  </span>
                </AppMenuItem>
              )}
              {canUnmergeCell && (
                <AppMenuItem id="unmerge-cells" textValue="Unmerge cells">
                  <span className="text">Unmerge cells</span>
                </AppMenuItem>
              )}
              {visibleMenuItems.map(({ id, Icon, label, iconSize, gap }) => (
                <AppMenuItem key={id} id={id} textValue={label}>
                  <span className={cn('flex items-center px-1 py-0.5', gap)}>
                    <Icon
                      className="shrink-0"
                      width={iconSize}
                      height={iconSize}
                    />
                    {label}
                  </span>
                </AppMenuItem>
              ))}
            </AppMenu>
          </AppMenuPopover>
        </MenuTrigger>
      )}
    </div>
  );
}

export function TableActionMenuPlugin({
  anchorElem = document.body,
}: {
  anchorElem?: HTMLElement;
}): null | ReactPortal {
  const isEditable = useLexicalEditable();

  return createPortal(
    isEditable ? (
      <TableCellActionMenuContainer anchorElem={anchorElem} />
    ) : null,
    anchorElem
  );
}
