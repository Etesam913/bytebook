import type { Status } from '@bindings/cloudsync/models';

const WARNING_DOT_CLASS = 'bg-amber-500';

export function getSyncStatusDisplay(status: Status | undefined) {
  if (!status) return null;

  switch (status.state) {
    case 'syncing':
      return {
        detail:
          status.total > 0
            ? `Syncing ${status.done.toLocaleString()} of ${status.total.toLocaleString()} notes`
            : 'Syncing',
        dotClass: 'bg-sky-500',
      };
    case 'synced': {
      if (status.tooLarge === 0) {
        return {
          detail: 'Notes synced',
          dotClass: 'bg-emerald-500',
        };
      }
      const noun = status.tooLarge === 1 ? 'note is' : 'notes are';
      return {
        detail: `Notes synced. ${status.tooLarge.toLocaleString()} ${noun} too large to sync`,
        dotClass: WARNING_DOT_CLASS,
      };
    }
    case 'error':
      return {
        detail: status.message || 'Sync failed',
        dotClass: WARNING_DOT_CLASS,
      };
    case 'auth-required':
      return {
        detail: 'Sign-in expired. Reconnecting',
        dotClass: WARNING_DOT_CLASS,
      };
    default:
      return null;
  }
}
