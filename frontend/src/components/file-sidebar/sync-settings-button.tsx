import { useEffect, useRef, useState } from 'react';
import { easingFunctions } from '@/animations';
import { SYNC_STATUS } from '@bindings/util/event-names';
import { SettingsButton } from '@components/buttons/settings';
import { useWailsEvent } from '@hooks/events';
import { useSyncStatusQuery } from '@hooks/sync';
import { cn } from '@utils/string-formatting';
import { getSyncStatusDisplay } from '@utils/sync';

const SYNC_PULSE_DURATION_MS = 800;
const SYNC_PULSE_EASING = `cubic-bezier(${easingFunctions['ease-in-out-quad'].join(', ')})`;

export function SyncSettingsButton() {
  const { data: status, isError } = useSyncStatusQuery();
  const [showSyncPulse, setShowSyncPulse] = useState(false);
  const wasSyncing = useRef(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  useEffect(() => () => clearTimeout(pulseTimer.current), []);

  // A fast sync can start and finish before React renders the query update.
  useWailsEvent(SYNC_STATUS, ({ data }) => {
    const isSyncing = data.state === 'syncing';
    if (isSyncing && !wasSyncing.current) {
      clearTimeout(pulseTimer.current);
      setShowSyncPulse(true);
      pulseTimer.current = setTimeout(
        () => setShowSyncPulse(false),
        SYNC_PULSE_DURATION_MS
      );
    }
    wasSyncing.current = isSyncing;
  });

  const { detail, dotClass } = getSyncStatusDisplay(status) ?? {
    detail: isError ? 'Sync unavailable' : 'Starting sync…',
    dotClass: 'bg-zinc-400 dark:bg-zinc-500',
  };
  const isPulsing =
    status?.state === 'syncing' ||
    (status?.state === 'synced' && status.tooLarge === 0 && showSyncPulse);

  return (
    <>
      <SettingsButton
        tooltip={detail}
        endIndicator={
          <span
            aria-hidden="true"
            style={{ animationTimingFunction: SYNC_PULSE_EASING }}
            className={cn(
              'ml-auto mr-1.5 size-2.5 shrink-0 rounded-full',
              dotClass,
              isPulsing && 'motion-safe:animate-sync-dot'
            )}
          />
        }
      />
      <span role="status" className="sr-only">
        {detail}
      </span>
    </>
  );
}
