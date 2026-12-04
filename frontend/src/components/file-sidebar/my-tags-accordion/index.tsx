import { lazy } from 'react';
import { useTagsQuery } from '@hooks/tags';
import { TagIcon } from '@/icons/tag';
import { SidebarAccordionPanel } from '../sidebar-accordion-panel';

const MyTagsAccordionContent = lazy(() =>
  import('./content').then((module) => ({
    default: module.MyTagsAccordionContent,
  }))
);

export function MyTagsAccordion() {
  const { data: tags } = useTagsQuery();
  const hasTags = tags && tags.length > 0;

  return (
    <SidebarAccordionPanel
      panelKey="tags"
      trigger={{
        'data-testid': 'tags-accordion',
        icon: (
          <TagIcon
            width="1.125rem"
            height="1.125rem"
            strokeWidth={1.75}
            className="will-change-transform"
          />
        ),
        title: (
          <>
            Tags{' '}
            {hasTags && <span className="tracking-wider">({tags.length})</span>}
          </>
        ),
      }}
    >
      {() => <MyTagsAccordionContent />}
    </SidebarAccordionPanel>
  );
}
