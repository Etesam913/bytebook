import { BookBookmark } from '@/icons/book-bookmark';
import { DialogErrorText } from '@components/dialog/dialog-error-text';
import { AppTextField } from '@components/input/text-field';
import { DialogSubmitButton } from '@hooks/dialogs';

export function SaveSearchDialogChildren({
  searchQuery,
  errorText,
}: {
  searchQuery: string;
  errorText: string;
}) {
  return (
    <>
      <fieldset className="flex flex-col">
        <AppTextField
          label="Search Name"
          id="search-name"
          name="search-name"
          placeholder="Grocery Lists"
          autoFocus
          autoCapitalize="off"
          autoComplete="off"
          spellCheck="false"
          type="text"
        />
        <div className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
          Query name: <span className="font-mono">{searchQuery}</span>
        </div>
        <DialogErrorText errorText={errorText} />
      </fieldset>
      <DialogSubmitButton>
        <span>Save Search</span>
        <BookBookmark height="1.25rem" width="1.25rem" />
      </DialogSubmitButton>
    </>
  );
}
