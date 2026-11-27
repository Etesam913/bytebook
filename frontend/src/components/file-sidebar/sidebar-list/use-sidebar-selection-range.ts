import { useAtom } from 'jotai/react';
import { sidebarSelectionAtom } from '@/atoms';
import type { SetSelectionUpdater } from '@utils/selection';

// The sidebar selection set plus an updater that leaves the anchor untouched.
export function useSidebarSelectionRange() {
  const [sidebarSelection, setSidebarSelection] = useAtom(sidebarSelectionAtom);
  const setSelectionRange: SetSelectionUpdater = (updater) => {
    setSidebarSelection((prev) => ({
      ...prev,
      selections: updater(prev.selections),
    }));
  };

  return { selectionRange: sidebarSelection.selections, setSelectionRange };
}
