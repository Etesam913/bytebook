import { lazy, Suspense } from 'react';
import {
  useProjectSettingsQuery,
  useProjectSettingsSync,
} from '@hooks/project-settings';
import { useAtomValue, useSetAtom } from 'jotai/react';
import { LazyToaster } from '@components/toaster';
import { Route, Switch } from 'wouter';
import { contextMenuDataAtom, isFileMaximizedAtom } from '@/atoms';
import { ContextMenu } from '@components/context-menu';
import { CommandPalette } from '@components/command-palette';
import { Dialog } from '@components/dialog';
import { FileSidebar } from '@components/file-sidebar';
import { LoadingModal } from '@components/loading-modal';
import { useTagEvents } from '@hooks/tags';
import { useThemeSetting } from '@hooks/theme';
import { disableBackspaceNavigation, ROUTE_PATTERNS } from '@utils/routes';
import { useZoom, useFullscreen } from '@hooks/resize';
import {
  useHistoryNavigationEvents,
  useRecordRecentItem,
  useRestoreLastVisitedOnLaunch,
  useSyncFileMaximizedWithRoute,
  useSyncRouteWithRenames,
  useSyncRouteWithDeletions,
} from '@hooks/route-sync';
import { EditorWrapper } from '@components/editor-wrapper';
import { RouteDebugView } from '@components/route-debug-view';
import { isRegularMouseClick } from '@utils/mouse';
import { isE2ETestEnvironment } from '@utils/e2e';
import { useSavedSearchUpdates } from '@hooks/search';
import { useAllPathsInvalidation } from '@hooks/all-paths';
import { useSyncSession } from '@hooks/sync';
import { useFileMenuEvents, useNoteMenuEvents } from '@hooks/menu-events';

disableBackspaceNavigation();

const NotFound = lazy(() =>
  import('@components/not-found').then((module) => ({
    default: module.NotFound,
  }))
);

// Root application component that sets up global event listeners, routing, sidebar, and modal/context-menu overlays.
function App() {
  const isFileMaximized = useAtomValue(isFileMaximizedAtom);
  const setContextMenuData = useSetAtom(contextMenuDataAtom);
  const { isPending: settingsPending } = useProjectSettingsQuery();

  useTagEvents();
  useSavedSearchUpdates();
  useAllPathsInvalidation();
  useThemeSetting();
  useProjectSettingsSync();
  useZoom();
  useFullscreen();
  useHistoryNavigationEvents();
  useFileMenuEvents();
  useNoteMenuEvents();
  useRecordRecentItem();
  useRestoreLastVisitedOnLaunch();
  useSyncFileMaximizedWithRoute();
  useSyncRouteWithRenames();
  useSyncRouteWithDeletions();
  useSyncSession();

  // Mount the layout at its saved dimensions instead of flashing the defaults.
  if (settingsPending) return null;

  return (
    <div
      id="App"
      className="flex h-full w-full min-w-0 overflow-hidden relative"
      onClick={(e) => {
        if (isRegularMouseClick(e.nativeEvent)) {
          setContextMenuData((prev) => ({ ...prev, isShowing: false }));
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-zinc-50 dark:focus:bg-zinc-800 focus:rounded-md focus:shadow-md focus:text-sm"
      >
        Skip to main content
      </a>
      <ContextMenu />
      <Dialog />
      <CommandPalette />
      <LoadingModal />
      <LazyToaster />
      {import.meta.env.DEV && !isE2ETestEnvironment() && <RouteDebugView />}
      <div className={isFileMaximized ? 'hidden' : 'contents'}>
        <FileSidebar />
      </div>
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 min-w-0 h-full outline-none"
      >
        <Switch>
          <Route path={ROUTE_PATTERNS.ROOT} />
          <Route path={ROUTE_PATTERNS.NOTES}>
            <EditorWrapper />
          </Route>

          <Route path={ROUTE_PATTERNS.CATCH_ALL}>
            <Suspense fallback={null}>
              <NotFound kind="note" />
            </Suspense>
          </Route>
        </Switch>
      </main>
    </div>
  );
}

export default App;
