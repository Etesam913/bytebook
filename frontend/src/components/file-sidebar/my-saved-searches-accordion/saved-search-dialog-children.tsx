import { MagnifierSlash } from '@/icons/magnifier-slash';
import { DialogSubmitButton } from '@components/dialog/dialog-submit-button';

export function SavedSearchDialogChildren({
  searchesToDelete,
}: {
  searchesToDelete: Set<string>;
}) {
  const searchNames = Array.from(searchesToDelete)
    .filter((item) => item.startsWith('saved-search:'))
    .map((item) => item.replace('saved-search:', ''));

  return (
    <>
      <div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Are you sure you want to{' '}
          <span className="text-red-500">
            delete the{' '}
            {searchesToDelete.size > 1
              ? `${searchesToDelete.size} selected saved searches`
              : `"${searchNames[0] || 'this search'}"`}
            ?{' '}
          </span>{' '}
          {searchesToDelete.size > 1 ? 'These searches' : 'This search'} will be
          permanently removed.{' '}
        </p>
      </div>
      <DialogSubmitButton>
        <MagnifierSlash />{' '}
        <span>Delete {searchesToDelete.size > 1 ? 'Searches' : 'Search'}</span>
      </DialogSubmitButton>
    </>
  );
}
