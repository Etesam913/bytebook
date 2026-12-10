import { expect, type BrowserContext, type Page } from '@playwright/test';
import { getMockBindingCalls, mockBinding } from './mock-binding';
import { SERVICE_FILES } from './service-files';

export const NOTE_URL = '/notes/Economics%20Notes/Supply%20and%20Demand.md';

export const SAVE_NOTE_BINDING = {
  file: SERVICE_FILES.NOTE_SERVICE,
  method: 'SetNoteMarkdown',
} as const;

export function getEditor(page: Page) {
  return page.locator('#content-editable-editor');
}

export async function mockNoteMarkdown(
  context: BrowserContext,
  markdown: string
) {
  await mockBinding({
    context,
    identifier: {
      file: SERVICE_FILES.NOTE_SERVICE,
      method: 'GetNoteMarkdown',
    },
    response: {
      success: true,
      message: '',
      data: markdown,
    },
  });
}

export async function mockNote(context: BrowserContext, markdown: string) {
  await mockBinding({
    context,
    identifier: { file: SERVICE_FILES.NOTE_SERVICE, method: 'DoesNoteExist' },
    response: true,
  });

  await mockNoteMarkdown(context, markdown);
}

// Feed the actual autosave payload back through the mocked read boundary.
// This verifies frontend save/load integration, not persistence in the Go backend.
export async function reopenSavedNote(
  page: Page,
  expectedContent: string | string[]
) {
  const markers = Array.isArray(expectedContent)
    ? expectedContent
    : [expectedContent];

  const markdown = await lastSavedMarkdownMatching(page, markers);
  await mockBinding({
    context: page.context(),
    identifier: {
      file: SERVICE_FILES.NOTE_SERVICE,
      method: 'GetNoteMarkdown',
    },
    response: { success: true, message: '', data: markdown },
  });

  await page.reload();
  await expect(getEditor(page)).toBeVisible();
  return markdown;
}

export async function lastSavedMarkdownMatching(page: Page, markers: string[]) {
  let markdown: string | undefined;

  await expect(async () => {
    const call = (await getMockBindingCalls(page, SAVE_NOTE_BINDING)).at(-1);
    markdown = call?.[0].markdown;
    expect(typeof markdown).toBe('string');
    for (const marker of markers)
      expect(markdown).toEqual(expect.stringContaining(marker));
  }).toPass();
  if (typeof markdown !== 'string') throw new Error('Missing saved markdown');
  return markdown;
}
