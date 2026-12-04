import {
  useProjectSettingsQuery,
  useUpdateProjectSettingsMutation,
} from '@hooks/project-settings';
import { type ScalarValue } from '@utils/scalar-value';
import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'react';
import { useMove } from 'react-aria/useMove';
import { noteContainerRefAtom } from '@components/editor/atoms';
import { MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH } from '@utils/general';
import { cn } from '@utils/string-formatting';

const KEYBOARD_STEP = 16;

function useSidebarResizePreview() {
  const noteContainerRef = useAtomValue(noteContainerRefAtom);
  const [isDragged, setIsDragged] = useState(false);

  const cleanupRef = useRef<(() => void) | null>(null);

  function finishResize() {
    cleanupRef.current?.();
    cleanupRef.current = null;
    setIsDragged(false);
  }

  function startResize() {
    cleanupRef.current?.();
    const content =
      noteContainerRef?.current?.closest<HTMLElement>('#note-editor-pane');
    // Capture the border box before the first sidebar update, including scrollbars.
    content?.style.setProperty(
      '--sidebar-resize-content-width',
      `${content.getBoundingClientRect().width}px`
    );
    document.body.classList.add('bb-force-grabbing');
    if (content) document.body.classList.add('bb-sidebar-resizing');
    setIsDragged(true);
    window.addEventListener('blur', finishResize);

    cleanupRef.current = () => {
      window.removeEventListener('blur', finishResize);
      document.body.classList.remove(
        'bb-force-grabbing',
        'bb-sidebar-resizing'
      );
      content?.style.removeProperty('--sidebar-resize-content-width');
    };
  }

  useEffect(() => () => cleanupRef.current?.(), []);

  return { isDragged, startResize, finishResize };
}

export function Spacer({ width }: { width: ScalarValue }) {
  const { isDragged, startResize, finishResize } = useSidebarResizePreview();

  const { data: projectSettings, isSuccess: settingsLoaded } =
    useProjectSettingsQuery();
  const { mutate: updateSettings } = useUpdateProjectSettingsMutation();

  function saveWidth() {
    finishResize();
    const sidebarWidth = width.get();
    if (
      !settingsLoaded ||
      sidebarWidth === projectSettings.appearance.sidebarWidth
    )
      return;
    updateSettings({
      newProjectSettings: {
        ...projectSettings,
        appearance: { ...projectSettings.appearance, sidebarWidth },
      },
    });
  }

  const separatorRef = useRef<HTMLDivElement>(null);
  // Width changes bypass React renders, so update aria-valuenow directly.
  useEffect(
    () =>
      width.on('change', (next) => {
        separatorRef.current?.setAttribute(
          'aria-valuenow',
          String(Math.round(next))
        );
      }),
    [width]
  );

  const { moveProps } = useMove({
    onMoveStart: (e) => {
      if (e.pointerType === 'keyboard') return;
      startResize();
    },
    onMove: (e) => {
      const delta =
        e.pointerType === 'keyboard'
          ? Math.sign(e.deltaX) * KEYBOARD_STEP
          : e.deltaX;
      width.set(
        Math.max(
          Math.min(width.get() + delta, MAX_SIDEBAR_WIDTH),
          MIN_SIDEBAR_WIDTH
        )
      );
    },
    onMoveEnd: saveWidth,
  });

  return (
    <div
      ref={separatorRef}
      {...moveProps}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-valuemin={MIN_SIDEBAR_WIDTH}
      aria-valuemax={MAX_SIDEBAR_WIDTH}
      aria-valuenow={Math.round(width.get())}
      tabIndex={0}
      className={cn(
        'w-1.5 shrink-0 border-l outline-none focus-visible:border-l-(--accent-color)! focus-visible:border-l-2',
        isDragged
          ? 'border-(--accent-color) border-l-3 pointer-events-none'
          : 'border-l-zinc-200 dark:border-l-zinc-700 hover:border-l-(--accent-color)! hover:border-l-2 hover:cursor-grab'
      )}
    />
  );
}
