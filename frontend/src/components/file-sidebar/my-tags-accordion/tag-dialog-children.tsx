import { TagSlash } from '@/icons/tag-slash';
import { getTagNameFromSelectionRange } from '@utils/string-formatting';
import { DialogSubmitButton } from '@components/dialog/dialog-submit-button';

export function TagDialogChildren({
  tagsToDelete,
}: {
  tagsToDelete: Set<string>;
}) {
  return (
    <>
      <div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Are you sure you want to{' '}
          <span className="text-red-500">
            delete{' '}
            {tagsToDelete.size > 1
              ? `the selected
						${tagsToDelete.size} tags`
              : `"${getTagNameFromSelectionRange(Array.from(tagsToDelete.keys())[0] ?? '')}"`}
            ?{' '}
          </span>{' '}
          {tagsToDelete.size > 1 ? 'These tags' : 'This tag'} will be removed
          from all notes.{' '}
        </p>
      </div>
      <DialogSubmitButton>
        <TagSlash />{' '}
        <span>Delete {tagsToDelete.size > 1 ? 'Tags' : 'Tag'}</span>
      </DialogSubmitButton>
    </>
  );
}
