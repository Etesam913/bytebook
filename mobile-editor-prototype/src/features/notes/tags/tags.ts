// The field filters the tag list and offers to create what was typed.
export const TAG_SEARCH_PROMPT = 'Search or create a tag';

// The desktop tag rule (UniqueTrimmed in internal/util/map.go): trimmed,
// non-empty, and unique by exact case, in first-seen order.
export function uniqueTrimmed(tags: string[]) {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}
