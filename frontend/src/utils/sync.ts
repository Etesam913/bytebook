// Mirrors the state names in internal/cloudsync/engine.go.
type SyncStatus = {
  state: string;
  done: number;
  total: number;
  tooLarge: number;
  message: string;
};

// Turns the backend's sync status into the line shown in Settings.
// Returns an empty string when there is nothing to show.
export function getSyncStatusText(status: SyncStatus | undefined): string {
  if (!status) return '';
  switch (status.state) {
    case 'syncing':
      return status.total > 0
        ? `Syncing ${status.done.toLocaleString()} of ${status.total.toLocaleString()} notes`
        : 'Syncing';
    case 'synced': {
      if (status.tooLarge === 0) return 'Notes synced';
      const noun = status.tooLarge === 1 ? 'note is' : 'notes are';
      return `Notes synced. ${status.tooLarge.toLocaleString()} ${noun} too large to sync`;
    }
    case 'error':
      return status.message || 'Sync failed';
    case 'auth-required':
      return 'Sign-in expired. Reconnecting';
    default:
      return '';
  }
}
