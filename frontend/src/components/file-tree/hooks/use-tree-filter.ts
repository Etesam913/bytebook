import { useQueryClient } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { treeFilterQueryAtom } from '@/atoms';
import { useWailsEvent } from '@hooks/events';
import { useDebouncedValue } from '@hooks/debounce';
import { useTreeFilterPathsQuery } from '@hooks/search';
import { SEARCH_INDEX_UPDATE } from '@bindings/util/event-names';
import { queryKeys } from '@utils/query-keys';

const FILTER_DEBOUNCE_MS = 150;

/**
 * Resolves the tree search bar's query through the backend search index, so
 * every query gets the full filter syntax (#tag, f:, type:, …) plus fuzzy
 * filename and content matching — the same semantics as the search sidebar.
 */
export function useTreeFilter() {
  const [searchValue, setSearchValue] = useAtom(treeFilterQueryAtom);
  const isFilterMode = searchValue.trim().length > 0;

  const debouncedValue = useDebouncedValue(searchValue, FILTER_DEBOUNCE_MS);
  const pathsQuery = useTreeFilterPathsQuery({
    searchQuery: debouncedValue,
    enabled: debouncedValue.trim().length > 0,
  });

  const queryClient = useQueryClient();

  useWailsEvent(SEARCH_INDEX_UPDATE, () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.treeFilterPathsAll(),
    });
  });

  return {
    searchValue,
    onSearchChange: setSearchValue,
    isFilterMode,
    filteredPaths: pathsQuery.data?.paths,
    isSorted: pathsQuery.data?.isSorted ?? false,
    isFilterLoading: pathsQuery.isPending,
  };
}
