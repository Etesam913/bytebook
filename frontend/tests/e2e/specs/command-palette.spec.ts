import * as EVENTS from '@bindings/util/event-names';
import { test, expect } from '../utils/fixtures';
import type { Page } from '@playwright/test';
import {
  mockBinding,
  getMockBindingCalls,
  updateMockBindingResponse,
} from '../utils/mock-binding';
import {
  MOCK_SAVED_SEARCHES_RESPONSE,
  MOCK_ALL_PATHS_RESPONSE,
  MOCK_PROJECT_SETTINGS_RESPONSE,
  MOCK_FULL_TEXT_SEARCH_RESPONSE,
} from '../utils/mock-responses';
import { BINDINGS, SERVICE_FILES } from '../utils/service-files';
import { setupWailsEvents, emitWailsEvent } from '../utils/wails-events';
import {
  mockNote,
  getEditor,
  reopenSavedNote,
  SAVE_NOTE_BINDING,
} from '../utils/editor';

const searchBinding = {
  file: SERVICE_FILES.SEARCH_SERVICE,
  method: 'FullTextSearch',
} as const;

async function openPalette(
  page: Page,
  event:
    | typeof EVENTS.QUICK_OPEN
    | typeof EVENTS.COMMAND_PALETTE_OPEN = EVENTS.QUICK_OPEN
) {
  const dialog = page.getByRole('dialog', {
    name:
      event === EVENTS.COMMAND_PALETTE_OPEN ? 'Command Palette' : 'Quick Open',
    exact: true,
  });
  await expect(page.getByTestId('file-sidebar')).toBeVisible();
  await emitWailsEvent({ page, eventName: event });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.beforeEach(async ({ context }) => {
  await setupWailsEvents(context);
  await mockBinding({
    context,
    identifier: BINDINGS.ALL_PATHS,
    response: MOCK_ALL_PATHS_RESPONSE,
  });
  await mockBinding({
    context,
    identifier: {
      file: SERVICE_FILES.SETTINGS_SERVICE,
      method: 'GetProjectSettings',
    },
    response: MOCK_PROJECT_SETTINGS_RESPONSE,
  });
  await mockBinding({
    context,
    identifier: searchBinding,
    response: MOCK_FULL_TEXT_SEARCH_RESPONSE,
  });
  await mockBinding({
    context,
    identifier: {
      file: SERVICE_FILES.SEARCH_SERVICE,
      method: 'GetAllSavedSearches',
    },
    response: MOCK_SAVED_SEARCHES_RESPONSE,
  });
  await mockNote(context, 'Current note');
  await mockBinding({
    context,
    identifier: SAVE_NOTE_BINDING,
    response: { success: true, message: '' },
  });
});

test('hands a search from the command palette to Quick Open while offline', async ({
  page,
}) => {
  await page.goto('/');
  const quickOpen = await openPalette(page);
  const input = page
    .getByRole('dialog', { name: /^(Quick Open|Command Palette)$/ })
    .getByRole('searchbox');
  const commands = page.getByRole('dialog', { name: 'Command Palette' });
  const query = '#work AND f:redis';

  // Deliver the browser's offline event while keeping the mocked local Wails bridge reachable.
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));

  await input.pressSequentially('> ');
  await expect(commands).toBeVisible();
  await input.press('Backspace');
  await expect(quickOpen).toBeVisible();
  await expect(input).toHaveValue('>');
  await input.pressSequentially(` ${query}`);
  await commands.getByRole('menuitem', { name: `Search “${query}”` }).click();

  await expect(quickOpen).toBeVisible();
  await expect(input).toHaveValue(query);
  await expect(input).toBeFocused();
  await expect
    .poll(
      async () =>
        (await getMockBindingCalls(page, searchBinding)).at(-1)?.[0]
          ?.searchQuery
    )
    .toBe(query);
  await quickOpen.getByRole('menuitem', { name: /Quantum Physics.md/ }).click();
  await expect(page).toHaveURL('/notes/Research%20Notes/Quantum%20Physics.md');
  await expect(getEditor(page)).toContainText('Current note');
});

test('recovers from a failed search and opens an indexed folder', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('file-sidebar')).toBeVisible();
  await updateMockBindingResponse({
    page,
    identifier: searchBinding,
    response: {
      success: false,
      message: 'Search failed',
    },
  });
  const dialog = await openPalette(page);

  await dialog.getByRole('searchbox').fill('r');

  await expect(dialog.getByText('Search is unavailable.')).toBeVisible();
  await dialog.getByRole('searchbox').press('Enter');
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL('/');

  await updateMockBindingResponse({
    page,
    identifier: searchBinding,
    response: {
      ...MOCK_FULL_TEXT_SEARCH_RESPONSE,
      data: {
        ...MOCK_FULL_TEXT_SEARCH_RESPONSE.data,
        results: [
          {
            type: 'folder',
            name: 'Research Notes',
            folder: '',
            tags: [],
            lastUpdated: '',
            created: '',
            highlights: [],
          },
          ...MOCK_FULL_TEXT_SEARCH_RESPONSE.data.results,
        ],
        total: 4,
      },
    },
  });
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(dialog.getByRole('menuitem')).toHaveCount(4);
  await expect(dialog.getByRole('menuitem').first()).toHaveText(
    /Research Notes/
  );
  await expect
    .poll(
      async () =>
        (await getMockBindingCalls(page, searchBinding)).at(-1)?.[0]
          ?.includeFolders
    )
    .toBe(true);
  await dialog.getByRole('menuitem').first().click();
  await expect(page).toHaveURL('/notes/Research%20Notes');
  await expect(
    page.getByRole('heading', { name: 'Research Notes', exact: true })
  ).toBeVisible();
});

test('creates a note from the palette, writes content, and reopens it', async ({
  page,
  context,
}) => {
  const addNote = {
    file: SERVICE_FILES.NOTE_SERVICE,
    method: 'AddNoteToFolder',
  } as const;
  await mockBinding({
    context,
    identifier: addNote,
    response: { success: true, message: '' },
  });
  await mockNote(context, '');
  await page.goto('/notes/Economics%20Notes/Inflation.md');
  await expect(getEditor(page)).toBeVisible();

  const palette = await openPalette(page, EVENTS.COMMAND_PALETTE_OPEN);
  const input = palette.getByRole('searchbox');
  await expect(input).toHaveValue('> ');

  await input.pressSequentially('new note');
  await palette
    .getByRole('menuitem', { name: 'New Note', exact: true })
    .click();
  await expect(palette).not.toBeVisible();

  // The palette creates beside the selected note through the tree's inline input.
  const nameInput = page.getByRole('textbox', { name: /^Rename Untitled/ });
  await nameInput.fill('Groceries');

  // The watcher may fire as soon as the mutation completes.
  await updateMockBindingResponse({
    page,
    identifier: BINDINGS.ALL_PATHS,
    response: {
      ...MOCK_ALL_PATHS_RESPONSE,
      data: [...MOCK_ALL_PATHS_RESPONSE.data, 'Economics Notes/Groceries.md'],
    },
  });
  await nameInput.press('Enter');

  await expect
    .poll(() => getMockBindingCalls(page, addNote))
    .toEqual([['Economics Notes', 'Groceries']]);
  await expect(page).toHaveURL('/notes/Economics%20Notes/Groceries.md');
  await getEditor(page).fill('A newly created note');

  await reopenSavedNote(page, 'A newly created note');

  await expect(getEditor(page)).toHaveText('A newly created note');
  await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue(
    'Groceries'
  );
});
