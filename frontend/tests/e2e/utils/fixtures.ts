import { test as base } from '@playwright/test';
import { mockBinding } from './mock-binding';
import { MOCK_PROJECT_SETTINGS_RESPONSE, ok } from './mock-responses';
import { BINDINGS } from './service-files';

export const test = base.extend<{ app: void }>({
  app: [
    async ({ context }, use) => {
      await mockBinding({
        context,
        identifier: BINDINGS.ALL_PATHS,
        response: ok([]),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.PROJECT_SETTINGS,
        response: MOCK_PROJECT_SETTINGS_RESPONSE,
      });
      await mockBinding({
        context,
        identifier: BINDINGS.FONT_FAMILIES,
        response: ok([]),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.TAGS,
        response: ok([]),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.TAGS_FOR_NOTES,
        response: ok({}),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.SAVED_SEARCHES,
        response: ok([]),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.LINKED_MENTIONS,
        response: ok([]),
      });
      await mockBinding({
        context,
        identifier: BINDINGS.FULL_TEXT_SEARCH,
        response: ok({ results: [], total: 0, hasMore: false }),
      });

      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
