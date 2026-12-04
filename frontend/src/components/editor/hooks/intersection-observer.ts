import { useSetAtom } from 'jotai';
import {
  noteIntersectionObserverAtom,
  noteSeenFileNodeKeysAtom,
} from '../atoms';

export function useObserveNoteContainer() {
  const setNoteIntersectionObserver = useSetAtom(noteIntersectionObserverAtom);
  const setSeenFileNodeKeys = useSetAtom(noteSeenFileNodeKeysAtom);

  return function observeNoteContainer(noteContainer: HTMLDivElement) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const nodeKey = entry.target.getAttribute('data-node-key');
          if (!nodeKey) return;
          setSeenFileNodeKeys((prev) => {
            if (prev.has(nodeKey)) return prev;
            return new Set([...prev, nodeKey]);
          });
        });
      },
      {
        root: noteContainer,
        rootMargin: '0px 0px 100px 0px',
        threshold: 0.3,
      }
    );
    setNoteIntersectionObserver(observer);

    return () => {
      observer.disconnect();
      observer.takeRecords();
      setNoteIntersectionObserver(null);
      setSeenFileNodeKeys(new Set());
    };
  };
}
