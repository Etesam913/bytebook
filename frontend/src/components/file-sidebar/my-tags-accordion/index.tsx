import { useTagsQuery } from '@hooks/tags';
import { TagIcon } from '@/icons/tag';
import { SidebarList } from '@components/file-sidebar/sidebar-list';
import { TagAccordionButton } from './tag-accordion-button';
import { SidebarAccordionPanel } from '../sidebar-accordion-panel';

export function MyTagsAccordion() {
  const { data: tags, isError, isLoading, refetch } = useTagsQuery();
  const hasTags = tags && tags?.length > 0;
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
      <SidebarList<string>
        errorState={{
          isError,
          message: 'Something went wrong when fetching your tags',
          onRetry: () => void refetch(),
        }}
        isLoading={isLoading}
        emptyElement={
          <li className="text-left list-none text-zinc-500 dark:text-zinc-300 text-xs">
            Type #tagName in a note to create a tag
          </li>
        }
        contentType="tag"
        dataItemToKey={(tagName) => tagName}
        dataItemToSelectionRangeEntry={(tagName) => tagName}
        renderItem={({ dataItem: sidebarTagName }) => (
          <TagAccordionButton sidebarTagName={sidebarTagName} />
        )}
        data={tags ?? null}
      />
    </SidebarAccordionPanel>
  );
}
