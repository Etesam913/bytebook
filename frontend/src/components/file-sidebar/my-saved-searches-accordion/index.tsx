import { lazy } from 'react';
import { useSavedSearchesQuery } from '@hooks/search';
import { Box2Search } from '@/icons/box-2-search';
import { SidebarAccordionPanel } from '../sidebar-accordion-panel';

const MySavedSearchesAccordionContent = lazy(() =>
  import('./content').then((module) => ({
    default: module.MySavedSearchesAccordionContent,
  }))
);

export function MySavedSearchesAccordion() {
  const { data: savedSearches = [] } = useSavedSearchesQuery();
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
      {() => <MySavedSearchesAccordionContent />}
    </SidebarAccordionPanel>
  );
}
