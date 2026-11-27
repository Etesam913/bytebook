import type { FileTree as PierreFileTree } from '@pierre/trees';
import { useEffect, useRef, type RefObject } from 'react';
import {
  captureFoldSnapshot,
  playFoldAnimation,
} from '../model/fold-animation';
import { getRenameInput, isDirectoryHandle } from '../model/model-utils';

// A folder the user is acting on, with its state from before they did.
type ArmedFolder = { path: string; wasExpanded: boolean };

// The folder row an event landed on, read from inside the tree's shadow root.
function getFolderPathFromEvent(event: Event): string | null {
  for (const target of event.composedPath()) {
    if (!(target instanceof HTMLElement)) continue;
    if (target.dataset.type !== 'item') continue;
    return target.dataset.itemType === 'folder'
      ? (target.dataset.itemPath ?? null)
      : null;
  }
  return null;
}

function startFold({
  model,
  armed,
  cancelRef,
}: {
  model: PierreFileTree;
  armed: ArmedFolder;
  cancelRef: RefObject<(() => void) | null>;
}) {
  cancelRef.current?.();
  cancelRef.current = null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (getRenameInput(model)) return;
  const snapshot = captureFoldSnapshot({ model, ...armed });
  if (!snapshot) return;
  // The tree re-renders in a microtask, so by the next frame the new rows
  // are in place and nothing has been painted yet.
  const frame = requestAnimationFrame(() => {
    cancelRef.current = playFoldAnimation(model, snapshot);
  });
  cancelRef.current = () => cancelAnimationFrame(frame);
}

// Animates the height of a folder's content when the user opens or closes it:
// by click, by arrow key, or by holding a drag over it. The handlers only note
// which folder the user is acting on; the animation starts when the model
// reports that folder toggled, which also covers the tree's own delayed
// open-on-drag-hover.
export function useTreeFoldAnimation(model: PierreFileTree) {
  const armedRef = useRef<ArmedFolder | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // The model notifies synchronously, before the tree re-renders, so the
    // outgoing rows can still be copied here.
    const unsubscribe = model.subscribe(() => {
      const armed = armedRef.current;
      if (!armed) return;
      const item = model.getItem(armed.path);
      if (!item || !isDirectoryHandle(item)) return;
      if (item.isExpanded() === armed.wasExpanded) return;
      armedRef.current = null;
      startFold({ model, armed, cancelRef });
    });
    return () => {
      unsubscribe();
      cancelRef.current?.();
    };
  }, [model]);

  function arm(path: string | null): ArmedFolder | null {
    const item = path ? model.getItem(path) : null;
    armedRef.current =
      path && item && isDirectoryHandle(item)
        ? { path, wasExpanded: item.isExpanded() }
        : null;
    return armedRef.current;
  }

  // Clicks and keys toggle within their own event; anything later is not the
  // user's doing (a route reveal, say) and should not animate.
  function armForEvent(path: string | null) {
    const armed = arm(path);
    if (!armed) return;
    setTimeout(() => {
      if (armedRef.current === armed) armedRef.current = null;
    });
  }

  function disarm() {
    armedRef.current = null;
  }

  return {
    onClickCapture: (event: React.MouseEvent) =>
      armForEvent(getFolderPathFromEvent(event.nativeEvent)),
    onKeyDownCapture: (event: React.KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      armForEvent(model.getFocusedPath());
    },
    // The tree opens a hovered folder after a delay, so stay armed until the
    // drag moves on or ends. Not disarmed on dragleave: it fires between rows
    // too, and a resting drag sends no further dragover to re-arm.
    onDragOver: (event: React.DragEvent) => {
      arm(getFolderPathFromEvent(event.nativeEvent));
    },
    onDrop: disarm,
    onDragEnd: disarm,
  };
}
