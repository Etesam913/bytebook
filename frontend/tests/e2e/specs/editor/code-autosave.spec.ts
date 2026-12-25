import type { Page } from '@playwright/test';
import { FILE_DELETE, FILE_RENAME } from '@bindings/util/event-names';
import { expect, test } from '../../utils/fixtures';
import {
  getEditor,
  lastSavedMarkdownMatching,
  mockNote,
  NOTE_URL,
  SAVE_NOTE_BINDING,
} from '../../utils/editor';
import { getMockBindingCalls, mockBinding } from '../../utils/mock-binding';
import {
  MOCK_ALL_PATHS_RESPONSE,
  MOCK_SUCCESS_RESPONSE,
} from '../../utils/mock-responses';
import { BINDINGS } from '../../utils/service-files';
import { emitWailsEvent } from '../../utils/wails-events';

const NOTE = '```python\nprint("saved")\n```\n\nText after the code';

// Timers stay paused, so only the flush on unmount can save the edit.
async function typeWithoutSaving(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.goto(NOTE_URL);
  const line = getEditor(page).locator('.cm-line');
  await line.click();
  await expect(getEditor(page).locator('.cm-focused')).toBeVisible();
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.type('edited');
  await expect(line).toContainText('edited');
  expect(await getMockBindingCalls(page, SAVE_NOTE_BINDING)).toHaveLength(0);
}

test.beforeEach(async ({ context }) => {
  await mockBinding({
    context,
    identifier: BINDINGS.ALL_PATHS,
    response: MOCK_ALL_PATHS_RESPONSE,
  });
  await mockBinding({
    context,
    identifier: SAVE_NOTE_BINDING,
    response: MOCK_SUCCESS_RESPONSE,
  });
  await mockNote(context, NOTE);
});

test('saves a code edit when leaving the note right after typing', async ({
  page,
}) => {
  await typeWithoutSaving(page);

  await page.getByRole('treeitem', { name: 'Inflation.md' }).click();

  await lastSavedMarkdownMatching(page, ['edited', 'Text after the code']);
});

test('does not recreate a deleted note from its last code edit', async ({
  page,
}) => {
  await typeWithoutSaving(page);

  await emitWailsEvent({
    page,
    eventName: FILE_DELETE,
    data: [{ filePath: 'Economics Notes/Supply and Demand.md' }],
  });
  await expect(getEditor(page)).toBeHidden();
  await page.clock.runFor(1000);

  expect(await getMockBindingCalls(page, SAVE_NOTE_BINDING)).toHaveLength(0);
});

test('saves the last code edit of a renamed note under its new name', async ({
  page,
}) => {
  await typeWithoutSaving(page);

  await emitWailsEvent({
    page,
    eventName: FILE_RENAME,
    data: [
      {
        oldFilePath: 'Economics Notes/Supply and Demand.md',
        newFilePath: 'Economics Notes/Elasticity.md',
      },
    ],
  });

  await lastSavedMarkdownMatching(page, ['edited']);
  const calls = await getMockBindingCalls(page, SAVE_NOTE_BINDING);
  expect(calls.map(([request]) => request.noteTitle)).toEqual(['Elasticity']);
});
