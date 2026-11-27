import { TagChips } from '@components/editor/bottom-bar/tag';
import { Dispatch, SetStateAction } from 'react';

/**
 * Renders the chips for tags that are currently applied (fully or partially)
 * to the selected notes. Tags that are only partially selected show a badge
 * with the count of notes that have them. Clicking a tag's delete button
 * clears it from the selection.
 */
export function SelectedTagsDisplay({
  selectedTagCounts,
  setSelectedTagCounts,
  totalSelectedNotes,
  setTagsCreatedButNotSaved,
}: {
  selectedTagCounts: Map<string, number>;
  setSelectedTagCounts: (
    action:
      | Map<string, number>
      | ((prev: Map<string, number>) => Map<string, number>)
  ) => void;
  totalSelectedNotes: number;
  setTagsCreatedButNotSaved: Dispatch<SetStateAction<string[]>>;
}) {
  const fullySelectedTags = Array.from(selectedTagCounts.entries())
    .filter(([, count]) => count > 0)
    .map(([tagName, count]) => ({
      tagName,
      count,
      isFullySelected: count === totalSelectedNotes && totalSelectedNotes > 0,
    }));

  /**
   * Clears a tag from the current selection (sets its count to 0) and also
   * removes it from the locally-created-but-not-yet-saved set if present.
   */
  const handleRemoveTag = (tagName: string) => {
    setSelectedTagCounts((prev) => {
      const next = new Map(prev);
      next.set(tagName, 0);
      return next;
    });
    setTagsCreatedButNotSaved((prev) => prev.filter((tag) => tag !== tagName));
  };

  return (
    <div className="space-y-2 not-has-[[role=row]]:hidden">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">Selected tags:</p>
      <TagChips
        animateLayout
        aria-label="Selected tags"
        tags={fullySelectedTags.map(({ tagName }) => tagName)}
        listClassName="relative min-h-6 text-sm"
        onRemove={handleRemoveTag}
        renderBadge={(tagName) => {
          const tag = fullySelectedTags.find((t) => t.tagName === tagName);
          if (!tag || tag.isFullySelected) return null;
          return (
            <span className="absolute -top-1 -right-1 bg-(--accent-color) text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
              <span aria-hidden="true">{tag.count}</span>
              <span className="sr-only">
                {`Applied to ${tag.count} of ${totalSelectedNotes} notes`}
              </span>
            </span>
          );
        }}
      />
    </div>
  );
}
