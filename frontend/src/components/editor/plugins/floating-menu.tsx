import {
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
} from 'react';
import type { FloatingDataType } from '@/types';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { CLOSED_FLOATING_DATA } from '../utils/toolbar/toolbar';
import { FloatingLinkPreview } from './floating-link-preview';
import { FloatingTextFormatMenu } from './floating-text-format';
import { useFloatingPosition } from '../hooks/use-floating-position';

export function FloatingMenuPlugin({
  floatingData,
  setFloatingData,
  noteContainerRef,
  children,
}: {
  floatingData: FloatingDataType;
  setFloatingData: Dispatch<SetStateAction<FloatingDataType>>;
  noteContainerRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const {
    data: {
      appearance: { showFloatingToolbar },
    },
  } = useProjectSettingsQuery();
  const isTextFormatOpen =
    showFloatingToolbar &&
    floatingData.isOpen &&
    floatingData.type === 'text-format';
  const isLinkOpen =
    floatingData.isOpen &&
    (floatingData.type === 'link' || floatingData.type === 'link-preview');

  function closeMenu() {
    setFloatingData(CLOSED_FLOATING_DATA);
  }

  const textFormatPosition = useFloatingMenuPosition({
    floatingData,
    noteContainerRef,
    isOpen: isTextFormatOpen,
    closeMenu,
  });
  const linkPosition = useFloatingMenuPosition({
    floatingData,
    noteContainerRef,
    isOpen: isLinkOpen,
    closeMenu,
  });

  return (
    <>
      <FloatingTextFormatMenu isOpen={isTextFormatOpen} {...textFormatPosition}>
        {children}
      </FloatingTextFormatMenu>
      <FloatingLinkPreview
        floatingData={floatingData}
        setFloatingData={setFloatingData}
        noteContainerRef={noteContainerRef}
        closeMenu={closeMenu}
        {...linkPosition}
      />
    </>
  );
}

function useFloatingMenuPosition({
  floatingData,
  noteContainerRef,
  isOpen,
  closeMenu,
}: {
  floatingData: FloatingDataType;
  noteContainerRef: RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  closeMenu: () => void;
}) {
  const placement =
    floatingData.type === 'text-format' ||
    (floatingData.type === 'link' && !floatingData.linkNodeKey)
      ? 'top'
      : 'bottom';

  const floating = useFloatingPosition({
    isOpen,
    placement,
    offsetPx: 6,
    flip: true,
    shiftPadding: 8,
    strategy: 'absolute',
  });

  // Set reference element when menu opens or coordinates change.
  useEffect(() => {
    if (!isOpen) return;
    // Floating state stores coordinates relative to the note container.
    floating.setReference({
      getBoundingClientRect: () => {
        const noteContainerBounds =
          noteContainerRef.current?.getBoundingClientRect();
        const containerTop = noteContainerBounds?.top ?? 0;
        const containerLeft = noteContainerBounds?.left ?? 0;
        const scrollY = noteContainerRef.current?.scrollTop ?? 0;

        // Convert container-relative coordinates to viewport coordinates.
        const viewportLeft = floatingData.left + containerLeft;
        const viewportTop = floatingData.top + containerTop - scrollY;

        return {
          width: 0,
          height: 0,
          top: viewportTop,
          left: viewportLeft,
          right: viewportLeft,
          bottom: viewportTop,
        };
      },
    });
  }, [isOpen, floatingData.left, floatingData.top, noteContainerRef]);

  const handleEscape = floatingData.type !== 'link';
  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(event: MouseEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        floating.floatingRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (handleEscape && event.key === 'Escape') {
        closeMenu();
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleEscape]);

  return {
    floatingStyles: floating.floatingStyles,
    setFloating: floating.setFloating,
  };
}
