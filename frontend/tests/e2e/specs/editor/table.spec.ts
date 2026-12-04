import { test, expect } from '../../utils/fixtures';
import type { Page } from '@playwright/test';
import {
  getEditor,
  mockNote,
  NOTE_URL,
  reopenSavedNote,
  SAVE_NOTE_BINDING,
} from '../../utils/editor';
import { mockBinding } from '../../utils/mock-binding';
import {
  MOCK_PROJECT_SETTINGS_RESPONSE,
  MOCK_ALL_PATHS_RESPONSE,
} from '../../utils/mock-responses';
import { BINDINGS, SERVICE_FILES } from '../../utils/service-files';

async function openTableDialog(page: Page) {
  await page.goto(NOTE_URL);
  await getEditor(page).click();
  await page.keyboard.type('/table');
  await page.getByRole('option', { name: 'Table', exact: true }).click();
  return page.getByRole('dialog');
}

test('authors a table and reopens its saved content', async ({
  page,
  context,
}) => {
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

  // Start with an empty document for the table authoring workflow.
  await mockNote(context, '');
  await mockBinding({
    context,
    identifier: SAVE_NOTE_BINDING,
    response: { success: true, message: '' },
  });

  const dialog = await openTableDialog(page);
  await dialog.getByRole('button', { name: 'Create Table' }).click();
  await expect(dialog).not.toBeVisible();

  const editor = getEditor(page);
  const rows = editor.locator('table tr');
  const firstCell = rows.first().locator('td, th').first();
  await firstCell.click();
  await page.keyboard.type('Keep this cell');

  const cellActions = page.getByRole('button', {
    name: 'Table cell actions',
  });

  await cellActions.click();
  await page.getByRole('menuitem', { name: 'Insert row below' }).click();

  await expect(rows).toHaveCount(4);
  await expect(firstCell).toHaveText('Keep this cell');

  await firstCell.locator('p').fill('Saved table content');
  await reopenSavedNote(page, 'Saved table content');

  await expect(rows).toHaveCount(4);
  await expect(firstCell).toHaveText('Saved table content');
});
