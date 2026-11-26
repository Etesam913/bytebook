import { useEffect } from 'react';
import { useAtom } from 'jotai';
import { isFileMaximizedAtom } from '@/atoms';
import { Ufo } from '@/icons/ufo';

export function NotFound({ kind }: { kind: 'note' | 'folder' }) {
  const [isFileMaximized, setIsFileMaximized] = useAtom(isFileMaximizedAtom);

  useEffect(() => {
    setIsFileMaximized(false);
  }, [isFileMaximized, setIsFileMaximized]);

  return (
    <section className="flex flex-col items-center justify-center h-full flex-1 gap-3 pb-16 px-3 text-center">
      <Ufo width="3rem" height="3rem" />
      <h1 className="text-2xl font-bold">
        {`Sorry, but this ${kind} does not exist.`}
      </h1>
    </section>
  );
}
