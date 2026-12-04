import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useAtom, useAtomValue } from 'jotai';
import {
  type Dispatch,
  type DragEvent as ReactDragEvent,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { LexicalEditor } from 'lexical';

import { noteContainerRefAtom } from '../atoms';
import { draggedGhostElementAtom } from '@/atoms';
import { VerticalDots } from '@/icons/vertical-dots';
import { useDraggableBlock, useNodeDragEvents } from '../hooks/draggable-block';
import {
  handleDragStart,
  setHandlePosition,
  type DragAndDropCaretMotionValues,
} from '../utils/drag';
import type { FilePath } from '@utils/path';
import {
  type ScalarValue,
  useScalarEffect,
  useScalarValue,
} from '@utils/scalar-value';
import { cn } from '@utils/string-formatting';

function useDragAndDropCaret(): DragAndDropCaretMotionValues {
  const x = useScalarValue(0);
  const y = useScalarValue(0);
  const height = useScalarValue(20);
  const opacity = useScalarValue(0);
  return { x, y, height, opacity };
}

export function DraggableBlockPlugin({
  overflowContainerRef,
  filePath,
  noteContainerElement,
}: {
  overflowContainerRef: RefObject<HTMLDivElement | null>;
  filePath: FilePath;
  noteContainerElement: HTMLDivElement | null;
}) {
  const [editor] = useLexicalComposerContext();
  const draggableBlockElement = useDraggableBlock(overflowContainerRef);
  const noteContainerRef = useAtomValue(noteContainerRefAtom);

  const [isDragHandleShowing, setIsDragHandleShowing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragHandleY = useScalarValue(0);
  const targetLineY = useScalarValue(0);
  const dragAndDropCaretMotionValues = useDragAndDropCaret();

  useNodeDragEvents({
    editor,
    filePath,
    isEditorContentDragging: isDragging,
    noteContainerRef,
    targetLineYMotionValue: targetLineY,
    dragAndDropCaretMotionValues,
  });

  if (!noteContainerElement) return null;

  return createPortal(
    <>
      <DragHandle
        editor={editor}
        draggableBlockElement={draggableBlockElement}
        noteContainerElement={noteContainerElement}
        isShowing={isDragHandleShowing}
        setIsShowing={setIsDragHandleShowing}
        setIsDragging={setIsDragging}
        dragHandleY={dragHandleY}
        targetLineY={targetLineY}
      />
      <BlockTargetLine targetLineY={targetLineY} isVisible={isDragging} />
      <DragAndDropCaret motionValues={dragAndDropCaretMotionValues} />
    </>,
    noteContainerElement
  );
}

function DragHandle({
  editor,
  draggableBlockElement,
  noteContainerElement,
  isShowing,
  setIsShowing,
  setIsDragging,
  dragHandleY,
  targetLineY,
}: {
  editor: LexicalEditor;
  draggableBlockElement: HTMLElement | null;
  noteContainerElement: HTMLElement;
  isShowing: boolean;
  setIsShowing: Dispatch<SetStateAction<boolean>>;
  setIsDragging: Dispatch<SetStateAction<boolean>>;
  dragHandleY: ScalarValue;
  targetLineY: ScalarValue;
}) {
  const handleRef = useRef<HTMLDivElement>(null);
  const [draggedGhostElement, setDraggedGhostElement] = useAtom(
    draggedGhostElementAtom
  );

  useScalarEffect(dragHandleY, (y) => {
    if (handleRef.current) {
      handleRef.current.style.transform = `translate3d(-30px, ${y}px, 0)`;
    }
  });

  useEffect(() => {
    if (!handleRef.current) return;
    setHandlePosition({
      draggableBlockElement,
      handle: handleRef.current,
      noteContainer: noteContainerElement,
      setIsHandleShowing: setIsShowing,
      yMotionValue: dragHandleY,
    });
  }, [noteContainerElement, draggableBlockElement, dragHandleY, setIsShowing]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Drag to reorder block"
      draggable
      ref={handleRef}
      onDragStart={(e: ReactDragEvent<HTMLDivElement>) => {
        // Initialize target line position to match drag handle position so the
        // indicator doesn't flash in from y=0.
        targetLineY.set(dragHandleY.get());
        handleDragStart({
          e: e.nativeEvent,
          editor,
          setIsDragging,
          draggableBlockElement,
          setDraggedGhostElement,
          noteContainer: noteContainerElement,
        });
      }}
      onDragEnd={() => {
        setIsDragging(false);
        setDraggedGhostElement(null);
        draggedGhostElement?.remove();
      }}
      style={{ transform: `translate3d(-30px, ${dragHandleY.get()}px, 0)` }}
      className={cn(
        'draggable-block-menu text-zinc-500 dark:text-zinc-300 transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none',
        isShowing ? 'opacity-100' : 'opacity-0'
      )}
    >
      <VerticalDots height="15px" width="15px" />
    </div>
  );
}

function BlockTargetLine({
  targetLineY,
  isVisible,
}: {
  targetLineY: ScalarValue;
  isVisible: boolean;
}) {
  const lineRef = useRef<HTMLDivElement>(null);

  useScalarEffect(targetLineY, (y) => {
    if (lineRef.current) {
      lineRef.current.style.transform = `translate3d(0, ${y}px, 0)`;
    }
  });

  return (
    <div
      ref={lineRef}
      style={{ transform: `translate3d(0, ${targetLineY.get()}px, 0)` }}
      aria-hidden="true"
      id="target-line"
      className={cn(
        'absolute pointer-events-none bg-(--accent-color) w-full h-[3px] rounded-full left-0 top-0 will-change-transform transition-[transform,opacity] duration-100 ease-out motion-reduce:transition-none',
        isVisible ? 'opacity-100' : 'opacity-0'
      )}
    />
  );
}

function DragAndDropCaret({
  motionValues,
}: {
  motionValues: DragAndDropCaretMotionValues;
}) {
  const caretRef = useRef<HTMLDivElement>(null);

  const applyPosition = () => {
    if (!caretRef.current) return;
    caretRef.current.style.transform = `translate3d(${motionValues.x.get()}px, ${motionValues.y.get()}px, 0)`;
  };
  useScalarEffect(motionValues.x, applyPosition);
  useScalarEffect(motionValues.y, applyPosition);
  useScalarEffect(motionValues.height, (height) => {
    if (caretRef.current) {
      caretRef.current.style.height = `${height}px`;
    }
  });
  useScalarEffect(motionValues.opacity, (opacity) => {
    if (caretRef.current) {
      caretRef.current.style.opacity = String(opacity);
    }
  });

  return (
    <div
      ref={caretRef}
      aria-hidden
      id="file-tree-drop-caret"
      style={{
        transform: `translate3d(${motionValues.x.get()}px, ${motionValues.y.get()}px, 0)`,
        height: motionValues.height.get(),
        opacity: motionValues.opacity.get(),
        width: 2,
        left: 0,
        top: 0,
      }}
      className="absolute pointer-events-none z-5 rounded-sm bg-(--accent-color) will-change-transform"
    />
  );
}
