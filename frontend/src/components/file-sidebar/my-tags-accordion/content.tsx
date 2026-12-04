import { useTagsQuery } from '@hooks/tags';
import { SidebarList } from '@components/file-sidebar/sidebar-list';
import { TagAccordionButton } from './tag-accordion-button';

export function MyTagsAccordionContent() {
  const { data: tags, isError, isLoading, refetch } = useTagsQuery();

  return (
    <SidebarList<string>
      errorState={{
        isError,
        message: 'Something went wrong when fetching your tags',
        onRetry: () => void refetch(),
      }}
      isLoading={isLoading}
      emptyElement={
        <p className="text-left text-zinc-500 dark:text-zinc-300 text-xs">
          Type #tagName in a note to create a tag
        </p>
      }
      contentType="tag"
      dataItemToKey={(tagName) => tagName}
      dataItemToSelectionRangeEntry={(tagName) => tagName}
      renderItem={({ dataItem: sidebarTagName }) => (
        <TagAccordionButton sidebarTagName={sidebarTagName} />
      )}
      data={tags ?? null}
    />
  );
}
