import { useState } from 'react';
import { RouteFallback } from '@components/route-fallback';
import { useTagsForNotesQuery, useTagsQuery } from '@hooks/tags';
import { MotionButton } from '@components/buttons';
import { getDefaultButtonVariants } from '@/animations';
import { TagPlus } from '@/icons/tag-plus';
import { DialogErrorText } from '@components/dialog/dialog-error-text';
import { TagSearchInput } from './tag-search-input';
import { SelectedTagsDisplay } from './selected-tags-display';
import { TagSelectionList } from './tag-selection-list';
import {
  buildBaseTagCounts,
  createTagCountsKey,
  mergeTagCounts,
} from './tag-counts';

/**
 * Dialog body for editing tags across one or more selected notes. Renders the
 * search input, selection list, and currently-selected tag chips, and emits
 * the final add/remove tag lists through hidden form inputs so the parent
 * Dialog's Form action can submit them as FormData.
 */
export function EditTagDialogChildren({
  filePaths,
  errorText,
}: {
  filePaths: string[];
  errorText: string;
}) {
  const [tagsCreatedButNotSaved, setTagsCreatedButNotSaved] = useState<
    string[]
  >([]);
  const [searchTerm, setSearchTerm] = useState('');

  const {
    data: allTags,
    isLoading: areTagsLoading,
    isError: areTagsError,
    error: tagsError,
  } = useTagsQuery();

  const totalSelectedNotes = filePaths.length;

  const {
    data: tagsForSelectedNotes,
    isLoading: areTagsForSelectedNotesLoading,
    isError: areTagsForSelectedNotesError,
    error: tagsForSelectedNotesError,
  } = useTagsForNotesQuery(filePaths);

  const baseTagCounts = buildBaseTagCounts(tagsForSelectedNotes);
  const baseTagCountsKey = createTagCountsKey(baseTagCounts);

  const [tagCountState, setTagCountState] = useState<{
    baseKey: string;
    overrides: Map<string, number>;
  }>(() => ({
    baseKey: baseTagCountsKey,
    overrides: new Map<string, number>(),
  }));

  const currentOverrides =
    tagCountState.baseKey === baseTagCountsKey
      ? tagCountState.overrides
      : new Map<string, number>();

  const selectedTagCounts = mergeTagCounts(baseTagCounts, currentOverrides);

  /**
   * Updates the selected tag counts. Stores only the diff against the current
   * base counts (overrides) so that when the base data refetches, previously
   * stale user selections are cleanly discarded.
   */
  function setSelectedTagCounts(
    action:
      | Map<string, number>
      | ((prev: Map<string, number>) => Map<string, number>)
  ) {
    setTagCountState((prev) => {
      const prevOverrides =
        prev.baseKey === baseTagCountsKey
          ? prev.overrides
          : new Map<string, number>();
      const merged = mergeTagCounts(baseTagCounts, prevOverrides);

      const nextMap = typeof action === 'function' ? action(merged) : action;

      const nextOverrides = new Map<string, number>();
      nextMap.forEach((value, key) => {
        if (baseTagCounts.get(key) !== value) {
          nextOverrides.set(key, value);
        }
      });

      return {
        baseKey: baseTagCountsKey,
        overrides: nextOverrides,
      };
    });
  }

  /**
   * Records a newly-created tag locally (it doesn't exist in the backend yet)
   * and marks it as fully selected for all currently-selected notes.
   */
  const handleCreateTag = (tagName: string) => {
    setTagsCreatedButNotSaved((prev) => [...new Set([...prev, tagName])]);
    setSelectedTagCounts((prev) => {
      const next = new Map(prev);
      next.set(tagName, totalSelectedNotes);
      return next;
    });
    setSearchTerm('');
  };

  const allTagsInDialog = [
    ...new Set([...(allTags ?? []), ...tagsCreatedButNotSaved]),
  ];

  // Filter tags based on search term and sort alphabetically
  const displayedTags =
    allTagsInDialog
      ?.filter((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => a.localeCompare(b)) || [];

  // The onSubmit for the dialog needs to get data for all checkboxes that are
  // selected and not selected.
  const tagsToAddOrRemove = Array.from(selectedTagCounts.entries())
    .filter(([, count]) => count === 0 || count === totalSelectedNotes)
    .reduce(
      (acc, [tagName, count]) => ({
        tagNamesToRemove:
          count === 0
            ? [...acc.tagNamesToRemove, tagName]
            : acc.tagNamesToRemove,
        tagNamesToAdd:
          count === totalSelectedNotes
            ? [...acc.tagNamesToAdd, tagName]
            : acc.tagNamesToAdd,
      }),
      {
        tagNamesToRemove: [] as string[],
        tagNamesToAdd: [] as string[],
      }
    );

  const hasTagData = allTagsInDialog && allTagsInDialog.length > 0;
  const anyTagDataLoading = areTagsLoading || areTagsForSelectedNotesLoading;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2">
        {`Select tags to add to or remove from ${totalSelectedNotes} note(s)`}
      </legend>
      <input
        type="hidden"
        name="tag-names-to-add"
        value={JSON.stringify(tagsToAddOrRemove.tagNamesToAdd)}
      />
      <input
        type="hidden"
        name="tag-names-to-remove"
        value={JSON.stringify(tagsToAddOrRemove.tagNamesToRemove)}
      />

      <SelectedTagsDisplay
        selectedTagCounts={selectedTagCounts}
        setSelectedTagCounts={setSelectedTagCounts}
        totalSelectedNotes={totalSelectedNotes}
        setTagsCreatedButNotSaved={setTagsCreatedButNotSaved}
      />
      {(anyTagDataLoading || hasTagData) && (
        <div className="py-1.5">
          {anyTagDataLoading && <RouteFallback className="my-1" />}
          {hasTagData && (
            <>
              <TagSearchInput
                searchTerm={searchTerm}
                onSearchTermChange={setSearchTerm}
                onCreateTag={handleCreateTag}
                isLoading={areTagsLoading}
                hasError={areTagsError}
              />
              <TagSelectionList
                displayedTags={displayedTags}
                selectedTagCounts={selectedTagCounts}
                totalSelectedNotes={totalSelectedNotes}
                searchTerm={searchTerm}
                setSelectedTagCounts={setSelectedTagCounts}
                onCreateTag={handleCreateTag}
              />
            </>
          )}
        </div>
      )}
      {(areTagsError || areTagsForSelectedNotesError) && (
        <p role="alert" className="text-red-500 text-sm">
          {tagsError?.message || tagsForSelectedNotesError?.message}
        </p>
      )}
      <DialogErrorText errorText={errorText} />
      <MotionButton
        className="w-[calc(100%-4rem)] mx-auto text-center justify-center"
        type="submit"
        {...getDefaultButtonVariants()}
      >
        <span>Save</span>
        <TagPlus
          width="1.0625rem"
          height="1.0625rem"
          className="will-change-transform"
        />
      </MotionButton>
    </fieldset>
  );
}
