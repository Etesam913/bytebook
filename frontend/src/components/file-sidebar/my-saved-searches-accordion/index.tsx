import { SidebarList } from '@components/file-sidebar/sidebar-list';
import { useSavedSearchesQuery } from '@hooks/search';

import { SavedSearchAccordionButton } from './saved-search-accordion-button';
import { Box2Search } from '@/icons/box-2-search';
import { SavedSearch } from '@bindings/search/models';
import { SidebarAccordionPanel } from '../sidebar-accordion-panel';

export function MySavedSearchesAccordion() {
  const {
    data: savedSearches = [],
    isError,
    isLoading,
    refetch,
  } = useSavedSearchesQuery();
  const hasSavedSearches = savedSearches.length > 0;

  return (
    <SidebarAccordionPanel
      panelKey="savedSearches"
      trigger={{
        'data-testid': 'saved-searches-accordion',
        icon: (
          <Box2Search
            height="1.1875rem"
            width="1.1875rem"
            className="will-change-transform"
          />
        ),
        title: (
          <>
            Saved Searches{' '}
            {hasSavedSearches && (
              <span className="tracking-wider">({savedSearches.length})</span>
            )}
          </>
        ),
      }}
    >
      <SidebarList<SavedSearch>
        errorState={{
          isError,
          message: 'Something went wrong when fetching your saved searches',
          onRetry: () => void refetch(),
        }}
        isLoading={isLoading}
        emptyElement={
          <li className="text-left list-none text-zinc-500 dark:text-zinc-300 text-xs">
            No saved searches yet
          </li>
        }
        contentType="saved-search"
        dataItemToKey={(search) => search.name}
        dataItemToSelectionRangeEntry={(search) => search.name}
        renderItem={({ dataItem: savedSearch }) => (
          <SavedSearchAccordionButton savedSearch={savedSearch} />
        )}
        data={savedSearches}
      />
    </SidebarAccordionPanel>
  );
}
