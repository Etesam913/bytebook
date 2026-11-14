// The desktop tag rule (UniqueTrimmed in internal/util/map.go): trimmed,
// non-empty, and unique by exact case, in first-seen order.
export function uniqueTrimmed(tags: string[]) {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}
