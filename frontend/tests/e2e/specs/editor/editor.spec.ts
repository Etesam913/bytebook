import { FILE_WRITE } from '@bindings/util/event-names';
import type { Page } from '@playwright/test';
import { expect, test } from '../../utils/fixtures';
import {
  getEditor,
  lastSavedMarkdownMatching,
  mockNote,
  NOTE_URL,
  reopenSavedNote,
  SAVE_NOTE_BINDING,
} from '../../utils/editor';
import {
  mockBinding,
  updateMockBindingResponse,
} from '../../utils/mock-binding';
import { emitWailsEvent } from '../../utils/wails-events';
import {
  MOCK_ALL_PATHS_RESPONSE,
  MOCK_FULL_TEXT_SEARCH_RESPONSE,
  MOCK_PROJECT_SETTINGS_RESPONSE,
  MOCK_SUCCESS_RESPONSE,
} from '../../utils/mock-responses';
import { BINDINGS, SERVICE_FILES } from '../../utils/service-files';

test('authors a formatted note with a linked note and reopens its saved content', async ({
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
  await mockBinding({
    context,
    identifier: {
      file: SERVICE_FILES.SEARCH_SERVICE,
      method: 'FullTextSearch',
    },
    response: MOCK_FULL_TEXT_SEARCH_RESPONSE,
  });
  await mockBinding({
    context,
    identifier: SAVE_NOTE_BINDING,
    response: MOCK_SUCCESS_RESPONSE,
  });
  await mockNote(context, '');
  await page.goto(NOTE_URL);
  const editor = getEditor(page);

  await editor.click();
  await page.keyboard.type('/heading 1');
  await page.getByRole('option', { name: 'Heading 1', exact: true }).click();

  await page.keyboard.type('Project plan');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Implementation notes');
  await editor.press('Enter');
  await page.keyboard.type('@inflation');
  await page.getByRole('option').filter({ hasText: 'Inflation.md' }).click();

  await expect(
    editor.getByRole('link', { name: 'Inflation.md' })
  ).toBeVisible();

  await editor
    .getByText('Implementation notes', { exact: true })
    .click({ clickCount: 3 });

  await page
    .getByTestId('floating-toolbar')
    .getByRole('button', { name: 'Bold (⌘B)', exact: true })
    .click();

  await expect(editor.locator('strong')).toContainText('Implementation notes');

  const markdown = await reopenSavedNote(page, [
    '# Project plan',
    '**Implementation notes**',
    'Inflation.md',
  ]);

  expect(markdown).toContain('# Project plan');
  expect(markdown).toContain('**Implementation notes**');
  await expect(
    editor.getByRole('heading', { name: 'Project plan', level: 1 })
  ).toBeVisible();
  await expect(editor.locator('strong')).toContainText('Implementation notes');
  await expect(
    editor.getByRole('link', { name: 'Inflation.md' })
  ).toBeVisible();
});

test('keeps the latest edit when switching between two windows on the same note', async ({
  page: first,
  context,
}) => {
  await mockNote(context, 'Draft');
  await mockBinding({
    context,
    identifier: SAVE_NOTE_BINDING,
    response: MOCK_SUCCESS_RESPONSE,
  });
  const second = await context.newPage();
  for (const page of [first, second]) {
    await page.goto(NOTE_URL);
    await expect(getEditor(page)).toHaveText('Draft');
  }

  async function deliverWrite(page: Page, markdown: string) {
    await updateMockBindingResponse({
      page,
      identifier: {
        file: SERVICE_FILES.NOTE_SERVICE,
        method: 'GetNoteMarkdown',
      },
      response: { success: true, message: '', data: markdown },
    });
    await emitWailsEvent({
      page,
      eventName: FILE_WRITE,
      data: [
        {
          filePath: 'Economics Notes/Supply and Demand.md',
          markdown,
          contentHash: '',
        },
      ],
    });
  }

  await getEditor(first).fill('First revision');
  const firstSave = await lastSavedMarkdownMatching(first, ['First revision']);

  // Deliver the first save while the second window's edit is still debounced.
  await second.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await second.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
  await getEditor(second).fill('Final revision');
  await deliverWrite(second, firstSave);
  await second.clock.runFor(1000);

  const secondSave = await lastSavedMarkdownMatching(second, [
    'Final revision',
  ]);
  await deliverWrite(first, secondSave);
  await expect(getEditor(first)).toHaveText('Final revision');
  await expect(getEditor(second)).toHaveText('Final revision');
});
