import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  ClearAuthSession,
  GetSyncStatus,
  SetAuthSession,
} from '@bindings/services/syncservice';
import { SYNC_AUTH_REQUIRED, SYNC_STATUS } from '@bindings/util/event-names';
import { useWailsEvent } from '@hooks/events';
import { type AuthSession, loadFirebaseAuth } from '@utils/auth';
import {
  getBackendResponseData,
  requireBackendResponseData,
} from '@utils/query';
import { queryKeys } from '@utils/query-keys';

// Refresh this long before the ID token expires so sync never sees an expired one.
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

const syncQueries = {
  status: queryOptions({
    queryKey: queryKeys.syncStatus(),
    queryFn: async () => requireBackendResponseData(GetSyncStatus()),
    // The backend pushes every change through the sync:status event.
    staleTime: Infinity,
  }),
};

export function useSyncStatusQuery() {
  return useQuery(syncQueries.status);
}

// Starts backend sync for a session, or stops it when the session is null.
function useSyncSessionMutation() {
  return useMutation({
    mutationFn: async (session: AuthSession | null) => {
      await getBackendResponseData(
        session
          ? SetAuthSession(session.uid, session.idToken, session.expiresAtMs)
          : ClearAuthSession()
      );
    },
  });
}

// Mounted once in App: keeps the backend sync engine's session in step with
// the signed-in user and mirrors its status into the query cache.
export function useSyncSession() {
  const queryClient = useQueryClient();
  const { mutate: setSyncSession } = useSyncSessionMutation();

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let isUnmounted = false;
    let hasSession = false;

    void loadFirebaseAuth().then(
      ({ subscribeToAuthSession, refreshIdToken }) => {
        if (isUnmounted) return;
        unsubscribe = subscribeToAuthSession((session) => {
          clearTimeout(refreshTimer);
          if (session) {
            const refreshIn =
              session.expiresAtMs - Date.now() - TOKEN_REFRESH_MARGIN_MS;
            refreshTimer = setTimeout(
              () => void refreshIdToken(),
              Math.max(refreshIn, 0)
            );
          }
          // Signed out at launch: the backend never had a session to clear.
          if (!session && !hasSession) return;
          hasSession = session !== null;
          setSyncSession(session);
        });
      }
    );

    return () => {
      isUnmounted = true;
      clearTimeout(refreshTimer);
      unsubscribe?.();
    };
  }, [setSyncSession]);

  useWailsEvent(SYNC_STATUS, (event) => {
    queryClient.setQueryData(queryKeys.syncStatus(), event.data);
  });

  // The backend found its token expired, e.g. after the machine slept through the refresh timer.
  useWailsEvent(SYNC_AUTH_REQUIRED, () => {
    void loadFirebaseAuth().then(({ refreshIdToken }) => refreshIdToken());
  });
}
