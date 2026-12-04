import { SidebarList } from '@components/file-sidebar/sidebar-list';
import { useSavedSearchesQuery } from '@hooks/search';
import { SavedSearch } from '@bindings/search/models';
import { SavedSearchAccordionButton } from './saved-search-accordion-button';

export function MySavedSearchesAccordionContent() {
  const {
    data: savedSearches = [],
    isError,
    isLoading,
    refetch,
  } = useSavedSearchesQuery();

  return (
    <SidebarList<SavedSearch>
      errorState={{
        isError,
        message: 'Something went wrong when fetching your saved searches',
        onRetry: () => void refetch(),
      }}
      isLoading={isLoading}
      emptyElement={
        <p className="text-left text-zinc-500 dark:text-zinc-300 text-xs">
          No saved searches yet
        </p>
      }
      contentType="saved-search"
      dataItemToKey={(search) => search.name}
      dataItemToSelectionRangeEntry={(search) => search.name}
      renderItem={({ dataItem: savedSearch }) => (
        <SavedSearchAccordionButton savedSearch={savedSearch} />
      )}
      data={savedSearches}
    />
  );
}
