import { Events as WailsEvents, Window } from '@wailsio/runtime';
import { useEffect, useRef } from 'react';
import { FILE_RENAME, FOLDER_RENAME } from '@bindings/util/event-names';
import type { PathRename } from '@utils/path';

/** Helper to do something when a wails event is emitted from the backend */
export function useWailsEvent<E extends WailsEvents.WailsEventName>(
  eventName: E,
  callback: (res: WailsEvents.WailsEvent<E>) => void
) {
  // Latest-ref pattern: callers commonly pass inline arrow functions, so the
  // `callback` identity changes every render. Holding it in a ref lets the
  // effect register the Wails listener once per `eventName` while still
  // dispatching to the freshest closure — avoiding a cleanup/re-register
  // churn that could drop events fired during the gap.
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    return WailsEvents.On(eventName, (res) => {
      callbackRef.current(res);
    });
  }, [eventName]);
}

// Reports folder and file renames in one shape. Paths are slashless, as sent by the watcher.
export function useRenameEvents(
  callback: (event: { renames: PathRename[]; isFolder: boolean }) => void
) {
  useWailsEvent(FOLDER_RENAME, (event) =>
    callback({
      renames: event.data.map((item) => ({
        oldPath: item.oldFolderPath,
        newPath: item.newFolderPath,
      })),
      isFolder: true,
    })
  );
  useWailsEvent(FILE_RENAME, (event) =>
    callback({
      renames: event.data.map((item) => ({
        oldPath: item.oldFilePath,
        newPath: item.newFilePath,
      })),
      isFolder: false,
    })
  );
}

/** Like useWailsEvent, but the callback only runs for events emitted by this window. */
export function useCurrentWindowWailsEvent<
  E extends WailsEvents.WailsEventName,
>(eventName: E, callback: (event: WailsEvents.WailsEvent<E>) => void) {
  useWailsEvent(eventName, (event) => {
    void (async () => {
      if (!(await isEventInCurrentWindow(event))) return;
      callback(event);
    })();
  });
}

// Returns true if the Wails event was emitted by the current window.
async function isEventInCurrentWindow(event: WailsEvents.WailsEvent) {
  return (await Window.Name()) === event.sender;
}
