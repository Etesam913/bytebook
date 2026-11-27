import { SettingsRow } from './settings-row';
import { MotionButton } from '@components/buttons';
import { getDefaultButtonVariants } from '@/animations';
import { useRegenerateSearchIndexMutation } from '@hooks/search';
import { SearchContent2 } from '@/icons/search-content-2';
import { Loader } from '@/icons/loader';
import { cn } from '@utils/string-formatting';
import { Tooltip } from '@components/tooltip';

export function SearchPage() {
  const { mutate: regenerateSearchIndex, isPending } =
    useRegenerateSearchIndexMutation();

  return (
    <SettingsRow
      title="Search Index"
      description="Regenerate the search index to manually update search results."
    >
      <div>
        <Tooltip
          content={
            isPending
              ? 'Regenerating search index...'
              : 'Regenerate search index'
          }
        >
          {/* isPending stays focusable (unlike isDisabled) so the tooltip still opens */}
          <MotionButton
            className={cn(
              'text-center w-44',
              isPending && 'flex items-center justify-center'
            )}
            {...getDefaultButtonVariants({ disabled: isPending })}
            isPending={isPending}
            aria-label={
              isPending ? 'Regenerating search index' : 'Regenerate Index'
            }
            onPress={() => {
              regenerateSearchIndex();
            }}
          >
            {isPending ? (
              <Loader width="1.25rem" height="1.25rem" />
            ) : (
              <>
                <SearchContent2 width="1.25rem" height="1.25rem" />
                Regenerate Index
              </>
            )}
          </MotionButton>
        </Tooltip>
      </div>
    </SettingsRow>
  );
}
