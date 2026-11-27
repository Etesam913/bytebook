import type { GetAllPaths } from '@bindings/services/filetreeservice';
import type { GetTags } from '@bindings/services/tagsservice';
import type {
  GetAllSavedSearches,
  FullTextSearch,
} from '@bindings/services/searchservice';
import type { GetProjectSettings } from '@bindings/services/settingsservice';
import type { OpenInNewWindow } from '@bindings/services/noteservice';
/**
 * Shared mock responses for e2e tests.
 * These provide consistent test data across test suites.
 */

/**
 * Mock response for FileTreeService.GetAllPaths — every path under notes/,
 * walk order (each directory immediately followed by its children), with
 * directories marked by a trailing slash. Feeds the sidebar file tree.
 */
export const MOCK_ALL_PATHS_RESPONSE = {
  success: true,
  message: '',
  data: [
    'Economics Notes/',
    'Economics Notes/Inflation.md',
    'Economics Notes/Market Equilibrium.md',
    'Economics Notes/Supply and Demand.md',
    'Research Notes/',
    'Research Notes/Quantum Physics.md',
  ],
} satisfies Awaited<ReturnType<typeof GetAllPaths>>;

export const MOCK_TAGS_RESPONSE = {
  success: true,
  message: '',
  data: ['economics', 'research', 'dev'],
} satisfies Awaited<ReturnType<typeof GetTags>>;

export const MOCK_SAVED_SEARCHES_RESPONSE = {
  success: true,
  message: '',
  data: [
    { name: 'My Research', query: 'research' },
    { name: 'Economics', query: 'economics' },
  ],
} satisfies Awaited<ReturnType<typeof GetAllSavedSearches>>;

export const MOCK_PROJECT_SETTINGS_RESPONSE = {
  success: true,
  message: '',
  data: {
    pinnedNotes: [
      'Economics Notes/Supply and Demand.md',
      'Research Notes/Quantum Physics.md',
    ],
    projectPath: '',
    appearance: {
      theme: 'light',
      accentColor: 'rgb(96, 165, 250)',
      noteWidth: 'fullWidth',
      uiFontFamily: 'ui-sans-serif',
      editorFontSize: 14,
      editorLineHeight: 2,
      editorFontFamily: '',
      showEmptyLinePlaceholder: true,
      showTableOfContentsByDefault: false,
      showFloatingToolbar: true,
      editorSpellCheck: true,
      editorAutoCorrect: true,
      showLastUpdated: true,
      sidebarOrder: ['files', 'pinned', 'recent', 'tags', 'savedSearches'],
      sidebarWidth: 320,
      sidebarVisibility: {
        hidePinned: false,
        hideRecent: false,
        hideTags: false,
        hideSavedSearches: false,
      },
    },
    code: {
      codeBlockVimMode: false,
      codeBlockFontFamily: '',
      codeBlockFontSize: 13,
      codeBlockLineWrapping: false,
      codeBlockShowLineNumbers: false,
      codeBlockDefaultLanguage: 'python',
    },
  },
} satisfies Awaited<ReturnType<typeof GetProjectSettings>>;

/** Generic success response for operations returning BackendResponseWithoutData */
export const MOCK_SUCCESS_RESPONSE = {
  success: true,
  message: '',
} satisfies Awaited<ReturnType<typeof OpenInNewWindow>>;

/**
 * Mock response for SearchService.FullTextSearch.
 * Uses the FullTextSearchPage format with results, hasMore, total.
 */
export const MOCK_FULL_TEXT_SEARCH_RESPONSE = {
  success: true,
  message: '',
  data: {
    results: [
      {
        type: 'note',
        folder: 'Economics Notes',
        name: 'Supply and Demand.md',
        tags: ['economics', 'basics'],
        lastUpdated: '2024-01-15T10:30:00Z',
        created: '2024-01-10T09:00:00Z',
        highlights: [
          {
            content: 'This is a <mark>search</mark> result highlight',
            isCode: false,
            highlightedTerm: 'search',
          },
        ],
      },
      {
        type: 'note',
        folder: 'Economics Notes',
        name: 'Inflation.md',
        tags: ['economics'],
        lastUpdated: '2024-01-14T15:00:00Z',
        created: '2024-01-11T10:00:00Z',
        highlights: [],
      },
      {
        type: 'note',
        folder: 'Research Notes',
        name: 'Quantum Physics.md',
        tags: ['research', 'physics'],
        lastUpdated: '2024-01-13T12:00:00Z',
        created: '2024-01-12T08:00:00Z',
        highlights: [],
      },
    ],
    hasMore: false,
    total: 3,
  },
} satisfies Awaited<ReturnType<typeof FullTextSearch>>;

export function ok<T>(data: T) {
  return { success: true, message: '', data };
}

export function fail(message: string) {
  return { success: false, message };
}

export function allPaths(paths: string[]) {
  return ok(paths);
}

export const SAMPLE_NOTE_MARKDOWN =
  '# Sample Note\n\nThis is sample markdown content.';
