import { test, expect } from '../utils/fixtures';
import { getEditor, mockNote, NOTE_URL } from '../utils/editor';
import { mockBinding } from '../utils/mock-binding';
import {
  MOCK_ALL_PATHS_RESPONSE,
  MOCK_PROJECT_SETTINGS_RESPONSE,
} from '../utils/mock-responses';
import { BINDINGS, SERVICE_FILES } from '../utils/service-files';

test.describe('Navigation', () => {
  test.beforeEach(async ({ context }) => {
    await mockNote(context, '# Economics research');
    await mockBinding(context, BINDINGS.ALL_PATHS, MOCK_ALL_PATHS_RESPONSE);

    await mockBinding(
      context,
      { file: SERVICE_FILES.SETTINGS_SERVICE, method: 'GetProjectSettings' },
      MOCK_PROJECT_SETTINGS_RESPONSE
    );
  });

  test('opens a note from its folder and restores note and folder history', async ({
    page,
  }) => {
    const editorRequests: string[] = [];
    page.on('request', (request) => {
      if (/chunk-(?:editor|index)\./.test(request.url()))
        editorRequests.push(request.url());
    });
    await page.goto('/');
    const sidebar = page.getByTestId('file-sidebar');
    await sidebar.getByRole('treeitem', { name: 'Economics Notes' }).click();
    await expect(page).toHaveURL('/notes/Economics%20Notes');
    if (process.env.PLAYWRIGHT_PRODUCTION === 'true')
      expect(editorRequests).toHaveLength(0);
    await sidebar
      .getByRole('treeitem', { name: 'Supply and Demand.md', exact: true })
      .click();
    await expect(getEditor(page)).toContainText('Economics research');
    if (process.env.PLAYWRIGHT_PRODUCTION === 'true')
      expect(editorRequests.length).toBeGreaterThan(0);
    await page.getByTestId('go-back-button').click();
    await expect(page).toHaveURL('/notes/Economics%20Notes');
    await page.getByTestId('go-back-button').click();
    await expect(page).toHaveURL('/');

    await page.getByTestId('go-forward-button').click();

    await expect(page).toHaveURL('/notes/Economics%20Notes');
    await page.getByTestId('go-forward-button').click();
    await expect(page).toHaveURL(NOTE_URL);
    await expect(getEditor(page)).toContainText('Economics research');
  });
});
