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
import {
  getMockBindingCalls,
  mockBinding,
  updateMockBindingResponse,
} from '../../utils/mock-binding';
import {
  MOCK_ALL_PATHS_RESPONSE,
  MOCK_SUCCESS_RESPONSE,
} from '../../utils/mock-responses';
import { BINDINGS, SERVICE_FILES } from '../../utils/service-files';
import { emitWailsEvent } from '../../utils/wails-events';

const NOTE = '```python\nprint("saved")\n```\n\nText after the code';

// Timers only run when a test advances them, so the edit's own 300 ms delay cannot save it.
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

// Loading a note needs a few timer turns. Stay well inside the edit's 300 ms delay.
async function finishOpeningNextNote(page: Page) {
  let elapsed = 0;
  await expect(async () => {
    if (elapsed < 100) {
      elapsed += 10;
      await page.clock.runFor(10);
    }
    await expect(getEditor(page)).toHaveText('Next note', { timeout: 100 });
  }).toPass();
}

async function mockNextNote(page: Page) {
  await updateMockBindingResponse({
    page,
    identifier: { file: SERVICE_FILES.NOTE_SERVICE, method: 'GetNoteMarkdown' },
    response: { success: true, message: '', data: 'Next note' },
  });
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
  await mockNextNote(page);

  await page.getByRole('treeitem', { name: 'Inflation.md' }).click();
  await finishOpeningNextNote(page);

  const calls = await getMockBindingCalls(page, SAVE_NOTE_BINDING);
  expect(calls.map(([request]) => request.noteTitle)).toEqual([
    'Supply and Demand',
  ]);
  await lastSavedMarkdownMatching(page, ['edited', 'Text after the code']);
});

test('saves the last code edit of a renamed note under its new name', async ({
  page,
}) => {
  await typeWithoutSaving(page);
  await mockNextNote(page);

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
  await finishOpeningNextNote(page);

  const calls = await getMockBindingCalls(page, SAVE_NOTE_BINDING);
  expect(calls.map(([request]) => request.noteTitle)).toEqual(['Elasticity']);
  await lastSavedMarkdownMatching(page, ['edited', 'Text after the code']);
});

// The folder view opens either way. Only the deletion may drop the edit.
for (const { name, deletedNote, savedNotes } of [
  {
    name: 'does not recreate a deleted note from its last code edit',
    deletedNote: 'Economics Notes/Supply and Demand.md',
    savedNotes: [],
  },
  {
    name: 'saves the last code edit when another note was deleted',
    deletedNote: 'Economics Notes/Inflation.md',
    savedNotes: ['Supply and Demand'],
  },
]) {
  test(name, async ({ page }) => {
    await typeWithoutSaving(page);

    await emitWailsEvent({
      page,
      eventName: FILE_DELETE,
      data: [{ filePath: deletedNote }],
    });
    if (savedNotes.length > 0) {
      await page.getByRole('treeitem', { name: 'Economics Notes' }).click();
    }
    await expect(page).toHaveURL('/notes/Economics%20Notes');
    await expect(getEditor(page)).toBeHidden();
    await page.clock.runFor(1000);

    const calls = await getMockBindingCalls(page, SAVE_NOTE_BINDING);
    expect(calls.map(([request]) => request.noteTitle)).toEqual(savedNotes);
  });
}
